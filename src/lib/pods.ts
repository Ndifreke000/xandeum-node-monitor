import type { PNode, PNodeStatus, Pod } from '@/types/pnode';
import { calculateNodeHealth } from '@/services/health-score';

const WEEK_SECONDS = 7 * 24 * 60 * 60;

/** Under 2 minutes since last seen is online, under 10 is unstable, else offline. */
export function statusFromAge(ageMs: number): PNodeStatus {
  if (ageMs < 120_000) return 'online';
  if (ageMs < 600_000) return 'unstable';
  return 'offline';
}

export function podToNode(pod: Pod, now: number): PNode {
  // A node with no "last seen" time was never confirmed, so it is not online.
  const lastSeen = pod.last_seen_timestamp ? pod.last_seen_timestamp * 1000 : 0;
  const status = statusFromAge(now - lastSeen);
  const uptimeSeconds = pod.uptime ?? 0;
  const uptime = Math.min(100, (uptimeSeconds / WEEK_SECONDS) * 100);
  const latency = pod.latency_ms ?? null;

  return {
    id: pod.pubkey || `pod_${pod.address || 'unknown'}`,
    ip: pod.address || 'unknown',
    status,
    metrics: { latency, uptime, uptimeSeconds, lastSeen: new Date(lastSeen).toISOString() },
    health: calculateNodeHealth(status, uptime, latency),
    storage: {
      used: pod.storage_used ?? 0,
      committed: pod.storage_committed ?? 0,
      usagePercent: pod.storage_usage_percent ?? 0,
    },
    version: pod.version && pod.version !== 'unknown' ? pod.version : undefined,
    credits: pod.credits ?? null,
    rank: 0,
    isPublic: pod.is_public ?? false,
    isSeed: pod.is_seed ?? false,
    geo: pod.geo ?? undefined,
  };
}

/** Convert, remove duplicates, and rank by credits. */
export function podsToNodes(pods: Pod[], now: number): PNode[] {
  const byId = new Map<string, PNode>();
  for (const pod of pods) {
    const node = podToNode(pod, now);
    if (!byId.has(node.id)) byId.set(node.id, node);
  }
  return [...byId.values()]
    .sort((a, b) => (b.credits ?? -1) - (a.credits ?? -1) || b.health.total - a.health.total)
    .map((node, index) => ({ ...node, rank: index + 1 }));
}
