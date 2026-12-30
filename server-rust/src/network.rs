//! Reads the Xandeum network. The same steps as `api/_lib/network.js`.

use futures::future::{join_all, select_ok};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::time::{Duration, Instant};
use tokio::net::TcpStream;

/// Public nodes that answer `get-pods-with-stats`. Checked on 29 December 2026.
const SEEDS: [&str; 4] = [
    "62.171.135.107",
    "62.171.138.27",
    "144.126.159.237",
    "209.126.5.34",
];
const RPC_PORT: u16 = 6000;
const CREDITS_URL: &str = "https://podcredits.xandeum.network/api/pods-credits";
const GEO_URL: &str = "http://ip-api.com/batch?fields=status,country,city,lat,lon,query";

type Error = Box<dyn std::error::Error + Send + Sync>;

#[derive(Clone, Serialize, Deserialize, Debug, PartialEq)]
pub struct Geo {
    pub lat: f64,
    pub lon: f64,
    pub country: String,
    pub city: String,
}

/// One storage node. The first ten fields come from the network. This server adds the rest.
#[derive(Clone, Serialize, Deserialize, Debug, Default)]
pub struct Pod {
    pub address: Option<String>,
    pub is_public: Option<bool>,
    pub last_seen_timestamp: Option<i64>,
    pub pubkey: Option<String>,
    pub rpc_port: Option<u16>,
    pub storage_committed: Option<i64>,
    pub storage_usage_percent: Option<f64>,
    pub storage_used: Option<i64>,
    pub uptime: Option<i64>,
    pub version: Option<String>,
    #[serde(default)]
    pub credits: Option<i64>,
    #[serde(default)]
    pub latency_ms: Option<i64>,
    #[serde(default)]
    pub geo: Option<Geo>,
    #[serde(default)]
    pub is_seed: bool,
}

impl Pod {
    pub fn host(&self) -> &str {
        let address = self.address.as_deref().unwrap_or("");
        address.split(':').next().unwrap_or("")
    }

    /// The same limits as the website: 2 minutes for online, 10 for unstable.
    pub fn status(&self, now: i64) -> &'static str {
        match now - self.last_seen_timestamp.unwrap_or(0) {
            age if age < 120 => "online",
            age if age < 600 => "unstable",
            _ => "offline",
        }
    }
}

/// Accepts `result: [...]` and `result: { pods: [...] }`, and drops repeated nodes.
pub fn read_pods(reply: &Value) -> Result<Vec<Pod>, Error> {
    let result = &reply["result"];
    let list = if result.is_array() { result } else { &result["pods"] };
    let mut pods: Vec<Pod> = serde_json::from_value(list.clone())?;
    let mut seen = HashSet::new();
    pods.retain(|pod| {
        let key = pod.pubkey.clone().or_else(|| pod.address.clone());
        key.is_some_and(|key| seen.insert(key))
    });
    if pods.is_empty() {
        return Err("empty node list".into());
    }
    Ok(pods)
}

pub fn read_credits(reply: &Value) -> HashMap<String, i64> {
    let rows = reply["pods_credits"].as_array().cloned().unwrap_or_default();
    rows.iter()
        .filter_map(|row| Some((row["pod_id"].as_str()?.to_string(), row["credits"].as_i64()?)))
        .collect()
}

/// Time to open a TCP connection. A refused connection still proves the host is
/// up and gives a round trip time.
///
/// When the first packet is lost, the system sends it again after one second. That
/// second is not the node's fault, so each try stops before it and starts afresh.
/// No answer in three tries means "unknown".
async fn measure_latency(host: &str, port: u16) -> Option<i64> {
    for _ in 0..3 {
        let start = Instant::now();
        let connect = TcpStream::connect((host, port));
        let answered = match tokio::time::timeout(Duration::from_millis(950), connect).await {
            Ok(Ok(_)) => true,
            Ok(Err(error)) => error.kind() == std::io::ErrorKind::ConnectionRefused,
            Err(_) => false,
        };
        if answered {
            return Some((start.elapsed().as_millis() as i64).max(1));
        }
    }
    None
}

pub struct Network {
    client: reqwest::Client,
    seeds: Vec<String>,
    /// Public nodes learned from earlier answers. Used when every seed is gone.
    peers: Vec<String>,
    geo: HashMap<String, Geo>,
    /// The last good answer, used when the credits service fails.
    credits: HashMap<String, i64>,
}

impl Network {
    pub fn new(extra_seeds: &str) -> Self {
        let mut seeds: Vec<String> = Vec::new();
        for seed in extra_seeds.split(',').map(str::trim).chain(SEEDS) {
            if !seed.is_empty() && !seeds.iter().any(|known| known == seed) {
                seeds.push(seed.to_string());
            }
        }
        Self {
            client: reqwest::Client::builder()
                .timeout(Duration::from_secs(10))
                .build()
                .expect("Failed to create the HTTP client"),
            seeds,
            peers: Vec::new(),
            geo: HashMap::new(),
            credits: HashMap::new(),
        }
    }

    async fn ask(&self, host: &str) -> Result<Vec<Pod>, Error> {
        let reply: Value = self
            .client
            .post(format!("http://{host}:{RPC_PORT}/rpc"))
            .json(&json!({ "jsonrpc": "2.0", "method": "get-pods-with-stats", "id": 1 }))
            .send()
            .await?
            .json()
            .await?;
        read_pods(&reply)
    }

    /// Ask every host at once and keep the first good answer.
    async fn ask_any(&self, hosts: &[String]) -> Result<Vec<Pod>, Error> {
        if hosts.is_empty() {
            return Err("No Xandeum node answered".into());
        }
        let calls = hosts.iter().map(|host| Box::pin(self.ask(host)));
        select_ok(calls)
            .await
            .map(|(pods, _)| pods)
            .map_err(|_| "No Xandeum node answered".into())
    }

    async fn fetch_credits(&self) -> Result<HashMap<String, i64>, Error> {
        let reply: Value = self.client.get(CREDITS_URL).send().await?.json().await?;
        Ok(read_credits(&reply))
    }

    async fn load_geo(&mut self, pods: &[Pod]) -> Result<(), Error> {
        let missing: Vec<&str> = pods
            .iter()
            .map(Pod::host)
            .filter(|host| host.parse::<std::net::IpAddr>().is_ok() && !self.geo.contains_key(*host))
            .collect();
        for group in missing.chunks(100) {
            let rows: Vec<Value> = self.client.post(GEO_URL).json(group).send().await?.json().await?;
            for row in rows.iter().filter(|row| row["status"] == "success") {
                if let (Some(host), Ok(geo)) = (row["query"].as_str(), Geo::deserialize(row)) {
                    self.geo.insert(host.to_string(), geo);
                }
            }
        }
        Ok(())
    }

    /// The full node list. Credits, latency and location are extras: when one
    /// of them fails, the list is still returned without it.
    pub async fn load(&mut self) -> Result<Vec<Pod>, Error> {
        let mut pods = match self.ask_any(&self.seeds).await {
            Ok(pods) => pods,
            Err(_) => self.ask_any(&self.peers).await?,
        };
        self.peers = pods
            .iter()
            .filter(|pod| pod.is_public == Some(true))
            .map(|pod| pod.host().to_string())
            .take(40)
            .collect();

        if let Err(error) = self.load_geo(&pods).await {
            eprintln!("Locations not available: {error}");
        }
        let checks = pods
            .iter()
            .map(|pod| measure_latency(pod.host(), pod.rpc_port.filter(|port| *port > 0).unwrap_or(RPC_PORT)));
        let (credits, latencies) = tokio::join!(self.fetch_credits(), join_all(checks));
        match credits {
            Ok(credits) => self.credits = credits,
            Err(error) => eprintln!("Credits not available: {error}"),
        }

        for (pod, latency) in pods.iter_mut().zip(latencies) {
            pod.latency_ms = latency;
            pod.credits = pod.pubkey.as_ref().and_then(|key| self.credits.get(key).copied());
            pod.geo = self.geo.get(pod.host()).cloned();
            pod.is_seed = self.seeds.iter().any(|seed| seed == pod.host());
        }
        Ok(pods)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_both_reply_shapes_and_drops_repeats() {
        let pod = json!({ "pubkey": "a", "address": "192.0.2.1:9001", "uptime": null });
        for reply in [json!({ "result": [pod, pod] }), json!({ "result": { "pods": [pod, pod] } })] {
            let pods = read_pods(&reply).unwrap();
            assert_eq!(pods.len(), 1);
            assert_eq!(pods[0].host(), "192.0.2.1");
        }
        assert!(read_pods(&json!({ "error": "no" })).is_err());
        assert!(read_pods(&json!({ "result": { "pods": [] } })).is_err());
    }

    #[test]
    fn reads_credits() {
        let credits = read_credits(&json!({ "pods_credits": [{ "pod_id": "a", "credits": 7 }] }));
        assert_eq!(credits.get("a"), Some(&7));
    }

    #[test]
    fn status_depends_on_last_seen() {
        let seen = |last| Pod { last_seen_timestamp: last, ..Pod::default() };
        assert_eq!(seen(Some(1000)).status(1060), "online");
        assert_eq!(seen(Some(1000)).status(1300), "unstable");
        assert_eq!(seen(Some(1000)).status(5000), "offline");
        assert_eq!(seen(None).status(5000), "offline");
    }

    #[test]
    fn extra_seeds_come_first() {
        let network = Network::new(" 192.0.2.9, ,62.171.138.27");
        assert_eq!(network.seeds[0], "192.0.2.9");
        assert_eq!(network.seeds.len(), SEEDS.len() + 1);
    }
}
