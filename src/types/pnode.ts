export type PNodeStatus = 'online' | 'unstable' | 'offline';

export interface PNodeMetrics {
  latency: number | null; // ms to open a TCP connection, null when unknown
  uptime: number; // time since last restart as a share of 7 days, 0-100
  uptimeSeconds: number; // time since last restart
  lastSeen: string; // ISO timestamp
}

export interface PNodeHealthScore {
  total: number; // 0-100
  availability: number; // 0-100
  stability: number; // 0-100
  responsiveness: number | null; // 0-100, null when latency is unknown
}

export interface PNodeStorage {
  used: number; // bytes
  committed: number; // bytes
  usagePercent: number; // 0-100
}

export interface GeoData {
  lat: number;
  lon: number;
  country: string;
  city: string;
}

export interface PNode {
  id: string;
  ip: string; // address with port, as the network reports it
  status: PNodeStatus;
  metrics: PNodeMetrics;
  health: PNodeHealthScore;
  storage: PNodeStorage;
  version?: string;
  credits: number | null; // null when the credits service did not answer
  rank: number;
  isPublic: boolean;
  isSeed: boolean;
  geo?: GeoData;
}

/** One node as the API returns it. */
export interface Pod {
  address?: string | null;
  pubkey?: string | null;
  is_public?: boolean | null;
  last_seen_timestamp?: number | null; // unix seconds
  rpc_port?: number | null;
  storage_committed?: number | null;
  storage_usage_percent?: number | null; // 0-100
  storage_used?: number | null;
  uptime?: number | null; // seconds
  version?: string | null;
  credits?: number | null;
  latency_ms?: number | null;
  geo?: GeoData | null;
  is_seed?: boolean;
}

/** The result of one check of one node. */
export interface NodeCheck {
  timestamp: number; // unix seconds
  latency_ms: number | null;
  status: string | null;
}

/** The whole network at one moment. */
export interface NetworkPoint {
  timestamp: number; // unix seconds
  total_nodes: number;
  online_nodes: number;
  total_storage: number;
  avg_health?: number;
  avg_latency?: number | null;
}
