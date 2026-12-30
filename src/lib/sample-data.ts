// Made-up nodes, shown only when live data cannot be reached.
// Addresses come from ranges reserved for documentation (RFC 5737), so none of
// them belong to a real operator. The same numbers appear on every visit.
import type { NetworkPoint, NodeCheck, Pod } from '@/types/pnode';

const CITIES: Array<[string, string, number, number]> = [
  ['Germany', 'Frankfurt', 50.11, 8.68],
  ['United States', 'Dallas', 32.78, -96.8],
  ['France', 'Paris', 48.86, 2.35],
  ['Finland', 'Helsinki', 60.17, 24.94],
  ['Singapore', 'Singapore', 1.35, 103.82],
  ['United Kingdom', 'London', 51.51, -0.13],
  ['Nigeria', 'Lagos', 6.52, 3.38],
  ['Brazil', 'Sao Paulo', -23.55, -46.63],
  ['Japan', 'Tokyo', 35.68, 139.69],
  ['Canada', 'Montreal', 45.5, -73.57],
];
const RANGES = ['192.0.2', '198.51.100', '203.0.113'];
const COUNT = 48;
const DAY = 86_400;
const GB = 1024 ** 3;

// Small seeded generator (mulberry32) so the sample never changes.
function seeded(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSamplePods(now: number): Pod[] {
  const random = seeded(7);
  const nowSeconds = Math.floor(now / 1000);

  return Array.from({ length: COUNT }, (_, i) => {
    const kind = i % 12 === 5 ? 'offline' : i % 12 === 9 ? 'unstable' : 'online';
    const [country, city, lat, lon] = CITIES[Math.floor(random() * CITIES.length)];
    const committed = Math.round(100 + random() * 900) * GB;
    // Two nodes nearly full and two very slow ones, so every rule has a case.
    const usage = i === 3 ? 96.4 : i === 18 ? 91.8 : 2 + random() * 78;
    const slow = i === 7 ? 780 : i === 30 ? 540 : 0;
    const age = kind === 'offline' ? 3600 + random() * 40_000 : kind === 'unstable' ? 200 + random() * 200 : random() * 40;
    const longRunning = random() < 0.7;

    return {
      pubkey: `SampleNode${String(i + 1).padStart(2, '0')}`,
      address: `${RANGES[i % 3]}.${10 + i}:9001`,
      is_public: random() < 0.6,
      last_seen_timestamp: Math.floor(nowSeconds - age),
      rpc_port: 6000,
      storage_committed: committed,
      storage_used: Math.round((committed * usage) / 100),
      storage_usage_percent: usage,
      uptime: kind === 'offline' ? 0 : Math.round((longRunning ? 7 + random() * 60 : 0.3 + random() * 6) * DAY),
      version: random() < 0.8 ? '1.4.3' : '1.4.2',
      credits: Math.round(kind === 'offline' ? random() * 9000 : 20_000 + random() * 60_000),
      latency_ms: kind === 'offline' ? null : slow || Math.round(25 + random() * 160),
      geo: { country, city, lat: lat + (random() - 0.5), lon: lon + (random() - 0.5) },
      is_seed: false,
    };
  });
}

/** 24 hourly points for the network charts. */
export function createSampleHistory(now: number, current: NetworkPoint): NetworkPoint[] {
  const random = seeded(11);
  return Array.from({ length: 24 }, (_, i) => {
    const last = i === 23;
    return {
      timestamp: Math.floor(now / 1000) - (23 - i) * 3600,
      total_nodes: current.total_nodes - Math.floor((23 - i) / 8),
      online_nodes: last ? current.online_nodes : current.online_nodes - 2 + Math.floor(random() * 3),
      total_storage: current.total_storage * (1 - (23 - i) * 0.002),
      avg_health: last ? current.avg_health : (current.avg_health ?? 0) - 2 + random() * 3,
      avg_latency: last ? current.avg_latency : (current.avg_latency ?? 0) - 10 + random() * 20,
    };
  });
}

/** 48 half-hourly checks for one node. */
export function createSampleChecks(now: number, pod: Pod): NodeCheck[] {
  const index = Number(pod.pubkey?.replace(/\D/g, '')) || 1;
  const random = seeded(100 + index);
  const nowSeconds = Math.floor(now / 1000);
  const base = pod.latency_ms ?? 90;
  return Array.from({ length: 48 }, (_, i) => {
    const timestamp = nowSeconds - (47 - i) * 1800;
    const online = timestamp <= (pod.last_seen_timestamp ?? 0) + 600 && random() > 0.02;
    return {
      timestamp,
      status: online ? 'online' : 'offline',
      latency_ms: online ? Math.round(base * (0.85 + random() * 0.3)) : null,
    };
  });
}
