import { podToNode } from '@/lib/pods';
import type { PNode, Pod } from '@/types/pnode';

export const NOW = Date.UTC(2026, 0, 1);
export const GB = 1024 ** 3;

/** A healthy node: up for a month, seen 10 seconds ago, 50ms away, half full. */
export function makePod(change: Partial<Pod> = {}): Pod {
  return {
    pubkey: 'node-a',
    address: '192.0.2.1:9001',
    is_public: true,
    last_seen_timestamp: NOW / 1000 - 10,
    storage_committed: 200 * GB,
    storage_used: 100 * GB,
    storage_usage_percent: 50,
    uptime: 30 * 86_400,
    version: '1.4.3-devnet.1',
    credits: 1000,
    latency_ms: 50,
    geo: { country: 'Germany', city: 'Berlin', lat: 52.5, lon: 13.4 },
    ...change,
  };
}

export const makeNode = (change: Partial<Pod> = {}): PNode => podToNode(makePod(change), NOW);
