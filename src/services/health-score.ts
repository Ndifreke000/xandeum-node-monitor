import type { PNode, PNodeHealthScore, PNodeStatus } from '@/types/pnode';

export interface HealthScoreBreakdown {
  overall: number;
  grade: string;
  components: {
    uptime: { score: number; weight: number; value: number };
    health: { score: number; weight: number; value: number };
    storage: { score: number; weight: number; value: number };
    latency: { score: number | null; weight: number; value: number | null };
    contribution: { score: number | null; weight: number; value: number | null };
  };
}

export interface HealthScoreWeights {
  uptime: number;
  health: number;
  storage: number;
  latency: number;
  contribution: number;
}

const DEFAULT_WEIGHTS: HealthScoreWeights = {
  uptime: 0.30,      // 30%
  health: 0.25,      // 25%
  storage: 0.20,     // 20%
  latency: 0.15,     // 15%
  contribution: 0.10 // 10%
};

/**
 * Basic health of one node: how long it has been up (40%), whether it was seen
 * recently (35%) and how fast it answers (25%). When the latency is unknown,
 * the other two parts share its weight instead of counting it as a zero.
 */
export function calculateNodeHealth(
  status: PNodeStatus,
  uptime: number,
  latency: number | null
): PNodeHealthScore {
  const availability = Math.min(100, Math.max(0, uptime));
  const stability = status === 'online' ? 100 : status === 'unstable' ? 50 : 0;
  // 0ms scores 100 and 1000ms or more scores 0
  const responsiveness = latency === null ? null : Math.max(0, 100 - latency / 10);

  const total = responsiveness === null
    ? (availability * 0.4 + stability * 0.35) / 0.75
    : availability * 0.4 + stability * 0.35 + responsiveness * 0.25;

  return {
    total: Math.round(total),
    availability: Math.round(availability),
    stability,
    responsiveness: responsiveness === null ? null : Math.round(responsiveness)
  };
}

/**
 * Composite score from 0 to 100 with a letter grade. An unknown latency or
 * credit count is left out and the other weights are scaled up to fill the gap.
 */
export function calculateHealthScore(
  node: PNode,
  weights: HealthScoreWeights = DEFAULT_WEIGHTS
): HealthScoreBreakdown {
  // 1. Uptime Score (0-100)
  const uptimeValue = node.metrics.uptime;
  const uptimeScore = Math.min(100, uptimeValue);

  // 2. Health Score (0-100)
  const healthValue = node.health?.total || 0;
  const healthScore = Math.min(100, healthValue);

  // 3. Storage Reliability Score (0-100)
  const storageUsed = node.storage?.used || 0;
  const storageCommitted = node.storage?.committed || 1;
  const storageUtilization = (storageUsed / storageCommitted) * 100;
  // 40-90% full scores 100. Emptier or fuller nodes score less.
  let storageScore = 100;
  if (storageUtilization < 40) {
    storageScore = 50 + (storageUtilization / 40) * 50; // Underutilized
  } else if (storageUtilization > 90) {
    storageScore = Math.max(0, 100 - ((storageUtilization - 90) / 10) * 50); // Overutilized
  }

  // 4. Latency Performance Score (0-100)
  const latencyValue = node.metrics.latency;
  const latencyScore = latencyValue === null ? null : scoreLatency(latencyValue);

  // 5. Network Contribution Score (0-100)
  // Based on credits earned and storage provided
  const credits = node.credits;
  const storageGB = (storageCommitted / (1024 * 1024 * 1024)) || 0;
  // Normalize: 100+ credits = 50 points, 100+ GB = 50 points
  const creditScore = credits === null ? null : Math.min(50, (credits / 100) * 50);
  const storageContribution = Math.min(50, (storageGB / 100) * 50);
  const contributionScore = creditScore === null ? null : creditScore + storageContribution;

  // Weighted average over the parts that are known
  const parts: Array<[number | null, number]> = [
    [uptimeScore, weights.uptime],
    [healthScore, weights.health],
    [storageScore, weights.storage],
    [latencyScore, weights.latency],
    [contributionScore, weights.contribution]
  ];
  const known = parts.filter((part): part is [number, number] => part[0] !== null);
  const totalWeight = known.reduce((sum, [, weight]) => sum + weight, 0);
  const overall = Math.round(known.reduce((sum, [score, weight]) => sum + score * weight, 0) / totalWeight);
  const grade = getGrade(overall);

  return {
    overall,
    grade,
    components: {
      uptime: { score: Math.round(uptimeScore), weight: weights.uptime, value: uptimeValue },
      health: { score: Math.round(healthScore), weight: weights.health, value: healthValue },
      storage: { score: Math.round(storageScore), weight: weights.storage, value: storageUtilization },
      latency: { score: latencyScore === null ? null : Math.round(latencyScore), weight: weights.latency, value: latencyValue },
      contribution: { score: contributionScore === null ? null : Math.round(contributionScore), weight: weights.contribution, value: credits }
    }
  };
}

function getGrade(score: number): string {
  if (score >= 95) return 'A+';
  if (score >= 90) return 'A';
  if (score >= 85) return 'A-';
  if (score >= 80) return 'B+';
  if (score >= 75) return 'B';
  if (score >= 70) return 'B-';
  if (score >= 65) return 'C+';
  if (score >= 60) return 'C';
  if (score >= 55) return 'C-';
  if (score >= 50) return 'D';
  return 'F';
}

function scoreLatency(ms: number): number {
  // <50ms = 100, 50-100ms = 90-100, 100-200ms = 70-90, >200ms = <70
  if (ms <= 50) return 100;
  if (ms <= 100) return 90 + ((100 - ms) / 50) * 10;
  if (ms <= 200) return 70 + ((200 - ms) / 100) * 20;
  return Math.max(0, 70 - ((ms - 200) / 100) * 10);
}

export function getScoreColor(score: number): string {
  if (score >= 90) return 'text-emerald-500';
  if (score >= 80) return 'text-green-500';
  if (score >= 70) return 'text-yellow-500';
  if (score >= 60) return 'text-orange-500';
  return 'text-red-500';
}

export function getScoreBgColor(score: number): string {
  if (score >= 90) return 'bg-emerald-500/10 border-emerald-500/20';
  if (score >= 80) return 'bg-green-500/10 border-green-500/20';
  if (score >= 70) return 'bg-yellow-500/10 border-yellow-500/20';
  if (score >= 60) return 'bg-orange-500/10 border-orange-500/20';
  return 'bg-red-500/10 border-red-500/20';
}
