//! Optional server. The website works without it. Run it to keep a history
//! of the network while nobody has the site open.

mod db;
mod network;

use axum::extract::{Path, State};
use axum::http::StatusCode;
use axum::response::{IntoResponse, Response};
use axum::routing::get;
use axum::{Json, Router};
use network::{Network, Pod};
use serde::Serialize;
use serde_json::json;
use sqlx::SqlitePool;
use std::sync::Arc;
use std::time::{Duration, SystemTime, UNIX_EPOCH};
use tokio::sync::RwLock;
use tower_http::cors::CorsLayer;

const REFRESH: Duration = Duration::from_secs(30);
/// Older data than this is not served as current.
const MAX_AGE_SECONDS: i64 = 120;

struct App {
    pool: SqlitePool,
    /// Time of the last good answer from the network, and its nodes.
    latest: RwLock<(i64, Vec<Pod>)>,
}

fn now() -> i64 {
    SystemTime::now().duration_since(UNIX_EPOCH).expect("The clock is before 1970").as_secs() as i64
}

#[tokio::main]
async fn main() {
    let setting = |name: &str, fallback: &str| std::env::var(name).unwrap_or_else(|_| fallback.to_string());
    let pool = db::open(&setting("DATABASE_URL", "sqlite:xandeum.db")).await.expect("Failed to open the database");
    let app = Arc::new(App { pool, latest: RwLock::new((0, Vec::new())) });

    tokio::spawn(refresh_forever(app.clone(), Network::new(&setting("PRPC_SEEDS", ""))));

    let router = Router::new()
        .route("/pods", get(get_pods))
        .route("/node/{id}", get(get_node))
        .route("/node/{id}/history", get(get_node_history))
        .route("/history", get(get_history))
        .route("/health", get(get_health))
        .layer(CorsLayer::permissive())
        .with_state(app);

    let address = format!("0.0.0.0:{}", setting("PORT", "3001"));
    let listener = tokio::net::TcpListener::bind(&address).await.expect("Failed to open the port");
    println!("Listening on {address}");
    axum::serve(listener, router).await.expect("The server stopped");
}

async fn refresh_forever(app: Arc<App>, mut network: Network) {
    let mut timer = tokio::time::interval(REFRESH);
    timer.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Delay);
    loop {
        timer.tick().await;
        match network.load().await {
            Ok(pods) => {
                let time = now();
                println!("{} nodes", pods.len());
                if let Err(error) = db::save(&app.pool, &pods, time).await {
                    eprintln!("Failed to save the checks: {error}");
                }
                *app.latest.write().await = (time, pods);
            }
            Err(error) => eprintln!("Refresh failed: {error}"),
        }
    }
}

fn failure(status: StatusCode, message: impl ToString) -> Response {
    (status, Json(json!({ "error": message.to_string() }))).into_response()
}

fn stored<T: Serialize>(rows: Result<Vec<T>, sqlx::Error>) -> Response {
    match rows {
        Ok(rows) => Json(rows).into_response(),
        Err(error) => failure(StatusCode::INTERNAL_SERVER_ERROR, error),
    }
}

async fn get_pods(State(app): State<Arc<App>>) -> Response {
    let (time, pods) = &*app.latest.read().await;
    if now() - time > MAX_AGE_SECONDS {
        return failure(StatusCode::SERVICE_UNAVAILABLE, "No Xandeum node has answered lately");
    }
    Json(json!({ "total_count": pods.len(), "fetched_at": time, "pods": pods })).into_response()
}

async fn get_node(State(app): State<Arc<App>>, Path(id): Path<String>) -> Response {
    let (_, pods) = &*app.latest.read().await;
    match pods.iter().find(|pod| pod.pubkey.as_deref() == Some(&id)) {
        Some(pod) => Json(pod).into_response(),
        None => failure(StatusCode::NOT_FOUND, "Node not found"),
    }
}

async fn get_node_history(State(app): State<Arc<App>>, Path(id): Path<String>) -> Response {
    stored(db::node_history(&app.pool, &id, 100).await)
}

async fn get_history(State(app): State<Arc<App>>) -> Response {
    stored(db::network_history(&app.pool, 100).await)
}

async fn get_health(State(app): State<Arc<App>>) -> Response {
    let (time, pods) = &*app.latest.read().await;
    Json(json!({ "ok": now() - time <= MAX_AGE_SECONDS, "last_refresh": time, "nodes": pods.len() })).into_response()
}
