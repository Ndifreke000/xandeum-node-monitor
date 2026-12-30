import type { PNode } from '@/types/pnode';
import { averageLatency, isMuchSlower } from '@/services/anomaly-detection';
import { formatLatency } from '@/lib/format';

export type AlertType = 'node_down' | 'high_latency' | 'slow_vs_network' | 'storage_full' | 'low_health';
export type AlertSeverity = 'minor' | 'major' | 'critical';

export interface AlertRule {
  id: string;
  name: string;
  type: AlertType;
  threshold?: number;
  severity: AlertSeverity;
  enabled: boolean;
  cooldown: number; // minutes before the same node can trigger the rule again
}

export interface AlertNotification {
  id: string;
  ruleId: string;
  nodeId: string;
  type: AlertType;
  severity: AlertSeverity;
  title: string;
  message: string;
  timestamp: string;
  telegram: 'sent' | 'failed' | 'off';
}

export const DEFAULT_RULES: AlertRule[] = [
  { id: 'node-down', name: 'Node offline', type: 'node_down', severity: 'critical', enabled: true, cooldown: 30 },
  { id: 'high-latency', name: 'Latency above 500ms', type: 'high_latency', threshold: 500, severity: 'major', enabled: true, cooldown: 60 },
  { id: 'slow-vs-network', name: 'More than 2.5 times slower than average', type: 'slow_vs_network', severity: 'major', enabled: true, cooldown: 60 },
  { id: 'storage-full', name: 'Storage more than 90% full', type: 'storage_full', threshold: 90, severity: 'major', enabled: true, cooldown: 120 },
  { id: 'low-health', name: 'Health score below 50', type: 'low_health', threshold: 50, severity: 'minor', enabled: true, cooldown: 60 },
];

export function ruleMatches(rule: AlertRule, node: PNode, networkAverage: number | null): boolean {
  const { latency } = node.metrics;
  switch (rule.type) {
    case 'node_down':
      return node.status === 'offline';
    case 'high_latency':
      return latency !== null && latency > rule.threshold!;
    case 'slow_vs_network':
      return latency !== null && isMuchSlower(latency, networkAverage);
    case 'storage_full':
      return node.storage.usagePercent > rule.threshold!;
    case 'low_health':
      // An offline node already has its own alert. An online node with an unknown
      // latency falls below 50 just by restarting, which is not a fault.
      if (node.status === 'offline' || (node.status === 'online' && latency === null)) return false;
      return node.health.total < rule.threshold!;
  }
}

function describe(rule: AlertRule, node: PNode, average: number | null): string {
  switch (rule.type) {
    case 'node_down':
      return `${node.ip} was last seen ${new Date(node.metrics.lastSeen).toLocaleString()}.`;
    case 'high_latency':
      return `${node.ip} answers in ${formatLatency(node.metrics.latency)}. The limit is ${rule.threshold}ms.`;
    case 'slow_vs_network':
      return `${node.ip} answers in ${formatLatency(node.metrics.latency)}. The network average is ${formatLatency(average)}.`;
    case 'storage_full':
      return `${node.ip} has used ${node.storage.usagePercent.toFixed(1)}% of its storage.`;
    case 'low_health':
      return `${node.ip} has a health score of ${node.health.total} out of 100.`;
  }
}

/**
 * Check every enabled rule against every node. `lastFired` holds the time each
 * rule last fired for each node, and is updated here so repeats wait for the cooldown.
 */
export function evaluateAlerts(
  rules: AlertRule[],
  nodes: PNode[],
  lastFired: Map<string, number>,
  now: number,
  watched: ReadonlySet<string> = new Set(),
): AlertNotification[] {
  // The average always uses the whole network, even when only some nodes are watched
  const average = averageLatency(nodes);
  const scope = watched.size > 0 ? nodes.filter((node) => watched.has(node.id)) : nodes;
  const alerts: AlertNotification[] = [];

  for (const rule of rules) {
    if (!rule.enabled) continue;
    for (const node of scope) {
      if (!ruleMatches(rule, node, average)) continue;
      const key = `${rule.id}:${node.id}`;
      const last = lastFired.get(key);
      if (last !== undefined && now - last < rule.cooldown * 60_000) continue;
      lastFired.set(key, now);
      alerts.push({
        id: `${key}:${now}`,
        ruleId: rule.id,
        nodeId: node.id,
        type: rule.type,
        severity: rule.severity,
        title: rule.name,
        message: describe(rule, node, average),
        timestamp: new Date(now).toISOString(),
        telegram: 'off',
      });
    }
  }
  return alerts;
}
