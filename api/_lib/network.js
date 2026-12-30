// Reads the Xandeum network and returns one list of storage nodes (pNodes).
// Browsers cannot do this themselves: the nodes speak plain HTTP, send no CORS
// headers, and use port 6000, which browsers (and Node's fetch) refuse to open.
// That is why node:http is used here.
import http from 'node:http';
import net from 'node:net';

// Public nodes that answer the "get-pods-with-stats" call. Any one of them
// returns the full list. Checked on 29 December 2026.
export const SEEDS = [
  '62.171.135.107',
  '62.171.138.27',
  '144.126.159.237',
  '209.126.5.34',
];

const RPC_PORT = 6000;
const RPC_TIMEOUT = 10_000;
const CREDITS_URL = 'https://podcredits.xandeum.network/api/pods-credits';
const GEO_URL = 'http://ip-api.com/batch?fields=status,country,city,lat,lon,query';
const CACHE_MS = 25_000;

const knownPeers = new Set();
const geoCache = new Map();
let lastCredits = new Map();
let cached = null;
let pending = null;

export const hostOf = (address = '') => String(address).split(':')[0];

async function getJson(url, options = {}, timeout = 8000) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

export function readPods(reply) {
  const pods = Array.isArray(reply?.result) ? reply.result : reply?.result?.pods;
  if (!Array.isArray(pods) || pods.length === 0) throw new Error('empty node list');
  const seen = new Set();
  return pods.filter((pod) => {
    const key = pod.pubkey || pod.address;
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function askNode(host) {
  return new Promise((resolve, reject) => {
    const request = http.request(
      {
        host,
        port: RPC_PORT,
        path: '/rpc',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(RPC_TIMEOUT),
      },
      (response) => {
        let body = '';
        response.setEncoding('utf8');
        response.on('data', (chunk) => (body += chunk));
        response.on('error', reject);
        response.on('end', () => {
          try {
            resolve(readPods(JSON.parse(body)));
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    request.on('error', reject);
    request.end(JSON.stringify({ jsonrpc: '2.0', method: 'get-pods-with-stats', id: 1 }));
  });
}

function seedHosts() {
  const extra = (process.env.PRPC_SEEDS || '').split(',').map((s) => s.trim()).filter(Boolean);
  return [...new Set([...extra, ...SEEDS])];
}

// Ask every seed at once and keep the first good answer. If all are gone,
// try public nodes learned from earlier answers.
async function fetchPods(ask = askNode) {
  try {
    return await Promise.any(seedHosts().map(ask));
  } catch {
    const peers = [...knownPeers].slice(0, 40);
    if (peers.length === 0) throw new Error('No Xandeum node answered');
    try {
      return await Promise.any(peers.map(ask));
    } catch {
      throw new Error('No Xandeum node answered');
    }
  }
}

export function readCredits(reply) {
  const rows = Array.isArray(reply) ? reply : reply?.pods_credits;
  if (!Array.isArray(rows)) throw new Error('unexpected credits format');
  return new Map(rows.map((row) => [row.pod_id ?? row.pubkey, row.credits]));
}

// Time to open a TCP connection. A refused connection still proves the host is
// up and gives a round trip time.
function connectOnce(host, port, timeout) {
  return new Promise((resolve) => {
    const start = performance.now();
    const socket = net.connect({ host, port });
    const finish = (known) => {
      socket.destroy();
      resolve(known ? Math.max(1, Math.round(performance.now() - start)) : null);
    };
    socket.setTimeout(timeout, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', (error) => finish(error.code === 'ECONNREFUSED'));
  });
}

// When the first packet is lost, the system sends it again after one second. That
// second is not the node's fault, so each try stops before it and starts afresh.
// No answer in three tries means "unknown".
export async function measureLatency(host, port, connect = connectOnce) {
  for (let i = 0; i < 3; i++) {
    const latency = await connect(host, port, 950);
    if (latency !== null) return latency;
  }
  return null;
}

async function loadGeo(hosts) {
  const missing = hosts.filter((host) => net.isIP(host) && !geoCache.has(host));
  for (let i = 0; i < missing.length; i += 100) {
    const rows = await getJson(GEO_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(missing.slice(i, i + 100)),
    });
    for (const row of rows) {
      if (row.status !== 'success') continue;
      geoCache.set(row.query, { lat: row.lat, lon: row.lon, country: row.country, city: row.city });
    }
  }
}

// The credits service fails at times. The last good answer is better than none.
async function loadCredits() {
  try {
    lastCredits = await getJson(CREDITS_URL).then(readCredits);
  } catch (error) {
    console.warn('Credits not available:', error.message);
  }
  return lastCredits;
}

async function load() {
  const pods = await fetchPods();
  for (const pod of pods) if (pod.is_public) knownPeers.add(hostOf(pod.address));

  // These three are extras. If one fails the node list is still returned.
  const [credits, latencies] = await Promise.all([
    loadCredits(),
    Promise.all(pods.map((pod) => measureLatency(hostOf(pod.address), pod.rpc_port || RPC_PORT))),
    loadGeo(pods.map((pod) => hostOf(pod.address))).catch(() => {}),
  ]);

  const seeds = new Set(seedHosts());
  return {
    total_count: pods.length,
    fetched_at: new Date().toISOString(),
    pods: pods.map((pod, i) => ({
      ...pod,
      credits: credits.get(pod.pubkey) ?? null,
      latency_ms: latencies[i],
      geo: geoCache.get(hostOf(pod.address)) ?? null,
      is_seed: seeds.has(hostOf(pod.address)),
    })),
  };
}

export async function getNetwork() {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.data;
  pending ??= load()
    .then((data) => {
      cached = { at: Date.now(), data };
      return data;
    })
    .finally(() => {
      pending = null;
    });
  return pending;
}
