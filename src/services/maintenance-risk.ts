import type { PNode } from '@/types/pnode';

export type RiskLevel = 'low' | 'medium' | 'high' | 'critical';

export interface RiskIndicator {
  type: 'status' | 'uptime' | 'latency' | 'storage' | 'health';
  severity: 'low' | 'medium' | 'high';
  description: string;
}

export interface MaintenanceRisk {
  nodeId: string;
  /** Points added up from the indicators, 0-100. This is not a probability. */
  score: number;
  level: RiskLevel;
  indicators: RiskIndicator[];
  recommendations: string[];
}

const POINTS = { high: 40, medium: 20, low: 10 };

const ADVICE: Record<RiskIndicator['type'], string> = {
  status: 'Check that the node process is running and can reach the network',
  uptime: 'Read the logs to see why the node restarted',
  latency: 'Check the network route and the load on the machine',
  storage: 'Add storage before the node is full',
  health: 'Look at uptime and latency first, they drive this score',
};

/** Point out nodes that need care now, using fixed rules. */
export function assessRisk(node: PNode): MaintenanceRisk {
  const indicators: RiskIndicator[] = [];
  const { latency, uptimeSeconds } = node.metrics;
  const { usagePercent } = node.storage;

  if (node.status !== 'online') {
    indicators.push({
      type: 'status',
      severity: node.status === 'offline' ? 'high' : 'medium',
      description: `The node is ${node.status}`,
    });
  }
  if (node.status !== 'offline' && uptimeSeconds > 0 && uptimeSeconds < 86_400) {
    indicators.push({ type: 'uptime', severity: 'medium', description: 'Restarted in the last 24 hours' });
  }
  if (latency !== null && latency > 200) {
    indicators.push({
      type: 'latency',
      severity: latency > 500 ? 'high' : latency > 300 ? 'medium' : 'low',
      description: `Slow to answer: ${Math.round(latency)}ms`,
    });
  }
  if (usagePercent > 85) {
    indicators.push({
      type: 'storage',
      severity: usagePercent > 95 ? 'high' : 'medium',
      description: `Storage is ${usagePercent.toFixed(1)}% full`,
    });
  }
  if (node.health.total < 50) {
    indicators.push({ type: 'health', severity: 'medium', description: `Health score is ${node.health.total} out of 100` });
  }

  const score = Math.min(100, indicators.reduce((sum, i) => sum + POINTS[i.severity], 0));
  const level: RiskLevel = score >= 60 ? 'critical' : score >= 40 ? 'high' : score >= 20 ? 'medium' : 'low';
  return { nodeId: node.id, score, level, indicators, recommendations: indicators.map((i) => ADVICE[i.type]) };
}
