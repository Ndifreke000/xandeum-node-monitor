import type { NetworkPoint, NodeCheck, PNode } from '@/types/pnode';
import { averageKnown } from '@/lib/format';

const MAX_POINTS = 480; // four hours at one check every 30 seconds

export function toNetworkPoint(nodes: PNode[], now: number): NetworkPoint {
  return {
    timestamp: Math.floor(now / 1000),
    total_nodes: nodes.length,
    online_nodes: nodes.filter((n) => n.status === 'online').length,
    total_storage: nodes.reduce((sum, n) => sum + n.storage.used, 0),
    avg_health: averageKnown(nodes.map((n) => n.health.total)) ?? 0,
    avg_latency: averageKnown(nodes.map((n) => n.metrics.latency)),
  };
}

/** Remembers what this browser tab has seen. Nothing is stored on disk. */
export class SessionHistory {
  points: NetworkPoint[] = [];
  private checks = new Map<string, NodeCheck[]>();

  record(nodes: PNode[], now: number) {
    this.points = [...this.points, toNetworkPoint(nodes, now)].slice(-MAX_POINTS);
    for (const node of nodes) {
      const list = this.checks.get(node.id) ?? [];
      list.push({
        timestamp: Math.floor(now / 1000),
        latency_ms: node.metrics.latency,
        status: node.status,
      });
      if (list.length > MAX_POINTS) list.shift();
      this.checks.set(node.id, list);
    }
  }

  /** Oldest first. */
  forNode(id: string): NodeCheck[] {
    return [...(this.checks.get(id) ?? [])];
  }
}
