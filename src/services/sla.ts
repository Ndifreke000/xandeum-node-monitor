import type { NodeCheck, PNode } from '@/types/pnode';
import { averageKnown } from '@/lib/format';

export const SLA_TARGETS = { uptime: 99.9, latency: 200 };
/** Fewer checks than this say too little about uptime. */
export const MIN_CHECKS = 20;

export type SLAStatus = 'met' | 'warning' | 'breached';

export interface SLAViolation {
  type: 'offline' | 'uptime' | 'latency';
  severity: 'major' | 'critical';
  description: string;
}

export interface SLAResult {
  nodeId: string;
  status: SLAStatus;
  uptime: number;
  /** checks: share of checks answered. running: time since restart, over 7 days. */
  uptimeBasis: 'checks' | 'running';
  latency: number | null;
  checkCount: number;
  violations: SLAViolation[];
}

/** Compare one node with the uptime and latency targets. */
export function calculateSLA(node: PNode, checks: NodeCheck[] = []): SLAResult {
  const enough = checks.length >= MIN_CHECKS;
  const uptime = enough
    ? (checks.filter((c) => c.status === 'online').length / checks.length) * 100
    : node.metrics.uptime;
  const latency = (enough ? averageKnown(checks.map((c) => c.latency_ms)) : null) ?? node.metrics.latency;
  const violations: SLAViolation[] = [];

  if (node.status === 'offline') {
    violations.push({ type: 'offline', severity: 'critical', description: 'The node is offline' });
  }
  if (uptime < SLA_TARGETS.uptime) {
    violations.push({
      type: 'uptime',
      severity: enough && uptime < 95 ? 'critical' : 'major',
      description: enough
        ? `Answered ${uptime.toFixed(1)}% of checks. The target is ${SLA_TARGETS.uptime}%`
        : 'Restarted within the last 7 days',
    });
  }
  if (latency !== null && latency > SLA_TARGETS.latency) {
    violations.push({
      type: 'latency',
      severity: latency > 500 ? 'critical' : 'major',
      description: `Latency of ${Math.round(latency)}ms. The target is ${SLA_TARGETS.latency}ms`,
    });
  }

  const status: SLAStatus =
    violations.length === 0 ? 'met' : violations.some((v) => v.severity === 'critical') ? 'breached' : 'warning';

  return {
    nodeId: node.id,
    status,
    uptime,
    uptimeBasis: enough ? 'checks' : 'running',
    latency,
    checkCount: checks.length,
    violations,
  };
}

export function summariseSLA(results: SLAResult[]) {
  const count = (status: SLAStatus) => results.filter((r) => r.status === status).length;
  const met = count('met');
  return {
    met,
    warning: count('warning'),
    breached: count('breached'),
    total: results.length,
    metPercent: results.length > 0 ? (met / results.length) * 100 : 0,
  };
}
