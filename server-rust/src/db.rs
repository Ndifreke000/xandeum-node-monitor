//! Keeps 7 days of checks in SQLite, for the charts.

use crate::network::Pod;
use serde::Serialize;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePool, SqlitePoolOptions};
use std::str::FromStr;

const KEEP_SECONDS: i64 = 7 * 24 * 60 * 60;

#[derive(sqlx::FromRow, Serialize)]
pub struct NetworkPoint {
    pub timestamp: i64,
    pub total_nodes: i64,
    pub online_nodes: i64,
    pub total_storage: i64,
}

#[derive(sqlx::FromRow, Serialize)]
pub struct NodeCheck {
    pub timestamp: i64,
    pub latency_ms: Option<i64>,
    pub status: Option<String>,
}

pub async fn open(url: &str) -> Result<SqlitePool, sqlx::Error> {
    let options = SqliteConnectOptions::from_str(url)?.create_if_missing(true);
    let pool = SqlitePoolOptions::new().max_connections(4).connect_with(options).await?;
    for statement in [
        "CREATE TABLE IF NOT EXISTS metrics (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            timestamp INTEGER NOT NULL,
            total_nodes INTEGER,
            online_nodes INTEGER,
            total_storage INTEGER
        )",
        "CREATE TABLE IF NOT EXISTS node_checks (
            pubkey TEXT NOT NULL,
            timestamp INTEGER NOT NULL,
            latency_ms INTEGER,
            status TEXT
        )",
        "CREATE INDEX IF NOT EXISTS idx_node_checks ON node_checks(pubkey, timestamp)",
    ] {
        sqlx::query(statement).execute(&pool).await?;
    }
    Ok(pool)
}

pub async fn save(pool: &SqlitePool, pods: &[Pod], now: i64) -> Result<(), sqlx::Error> {
    let online = pods.iter().filter(|pod| pod.status(now) == "online").count() as i64;
    let storage: i64 = pods.iter().filter_map(|pod| pod.storage_used).sum();

    let mut tx = pool.begin().await?;
    sqlx::query("INSERT INTO metrics (timestamp, total_nodes, online_nodes, total_storage) VALUES (?, ?, ?, ?)")
        .bind(now)
        .bind(pods.len() as i64)
        .bind(online)
        .bind(storage)
        .execute(&mut *tx)
        .await?;
    for pod in pods {
        let Some(pubkey) = &pod.pubkey else { continue };
        sqlx::query("INSERT INTO node_checks (pubkey, timestamp, latency_ms, status) VALUES (?, ?, ?, ?)")
            .bind(pubkey)
            .bind(now)
            .bind(pod.latency_ms)
            .bind(pod.status(now))
            .execute(&mut *tx)
            .await?;
    }
    for table in ["DELETE FROM metrics WHERE timestamp < ?", "DELETE FROM node_checks WHERE timestamp < ?"] {
        sqlx::query(table).bind(now - KEEP_SECONDS).execute(&mut *tx).await?;
    }
    tx.commit().await
}

/// Newest first.
pub async fn network_history(pool: &SqlitePool, limit: i64) -> Result<Vec<NetworkPoint>, sqlx::Error> {
    sqlx::query_as("SELECT timestamp, total_nodes, online_nodes, total_storage FROM metrics ORDER BY timestamp DESC LIMIT ?")
        .bind(limit)
        .fetch_all(pool)
        .await
}

/// Newest first.
pub async fn node_history(pool: &SqlitePool, pubkey: &str, limit: i64) -> Result<Vec<NodeCheck>, sqlx::Error> {
    sqlx::query_as("SELECT timestamp, latency_ms, status FROM node_checks WHERE pubkey = ? ORDER BY timestamp DESC LIMIT ?")
        .bind(pubkey)
        .bind(limit)
        .fetch_all(pool)
        .await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    async fn stores_checks_and_forgets_old_ones() {
        let file = std::env::temp_dir().join(format!("xandeum-test-{}.db", std::process::id()));
        let pool = open(&format!("sqlite:{}", file.display())).await.unwrap();
        let pod = |seen| Pod {
            pubkey: Some("a".into()),
            last_seen_timestamp: Some(seen),
            storage_used: Some(5),
            latency_ms: Some(80),
            ..Pod::default()
        };

        let later = 1000 + KEEP_SECONDS + 1;
        save(&pool, &[pod(1000)], 1000).await.unwrap();
        save(&pool, &[pod(1000)], later).await.unwrap();

        let network = network_history(&pool, 10).await.unwrap();
        assert_eq!(network.len(), 1);
        assert_eq!((network[0].timestamp, network[0].online_nodes, network[0].total_storage), (later, 0, 5));
        let checks = node_history(&pool, "a", 10).await.unwrap();
        assert_eq!(checks.len(), 1);
        assert_eq!(checks[0].status.as_deref(), Some("offline"));
        assert_eq!(checks[0].latency_ms, Some(80));

        pool.close().await;
        std::fs::remove_file(file).unwrap();
    }
}
