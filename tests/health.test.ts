import { describe, expect, it } from 'vitest';
import { statusFromAge, podsToNodes } from '@/lib/pods';
import { calculateHealthScore, calculateNodeHealth } from '@/services/health-score';
import { calculateSLA, summariseSLA } from '@/services/sla';
import { assessRisk } from '@/services/maintenance-risk';
import { GB, makeNode, makePod, NOW } from './helpers';

describe('status', () => {
  it('depends on the time since the node was last seen', () => {
    expect(statusFromAge(119_999)).toBe('online');
    expect(statusFromAge(120_000)).toBe('unstable');
    expect(statusFromAge(600_000)).toBe('offline');
    expect(makeNode({ last_seen_timestamp: null }).status).toBe('offline');
  });
});

describe('basic health', () => {
  it('weighs uptime 40%, status 35% and latency 25%', () => {
    expect(calculateNodeHealth('online', 100, 0).total).toBe(100);
    expect(calculateNodeHealth('online', 50, 200).total).toBe(75); // 20 + 35 + 20
    expect(calculateNodeHealth('unstable', 100, 1000).total).toBe(58); // 40 + 17.5 + 0
    expect(calculateNodeHealth('offline', 0, null).total).toBe(0);
  });

  it('leaves an unknown latency out instead of scoring it', () => {
    const health = calculateNodeHealth('online', 100, null);
    expect(health.total).toBe(100);
    expect(health.responsiveness).toBeNull();
  });
});

describe('composite score', () => {
  it('gives a healthy node full marks', () => {
    const score = calculateHealthScore(makeNode({ latency_ms: 20 }));
    expect(score.overall).toBe(100);
    expect(score.grade).toBe('A+');
  });

  it('drops when a node restarts, slows down or fills up', () => {
    const good = calculateHealthScore(makeNode()).overall;
    expect(calculateHealthScore(makeNode({ uptime: 3600 })).overall).toBeLessThan(good);
    expect(calculateHealthScore(makeNode({ latency_ms: 700 })).overall).toBeLessThan(good);
    expect(calculateHealthScore(makeNode({ storage_used: 198 * GB })).overall).toBeLessThan(good);
  });

  it('still works when latency is unknown', () => {
    const score = calculateHealthScore(makeNode({ latency_ms: null }));
    expect(score.components.latency.score).toBeNull();
    expect(score.overall).toBe(100);
  });
});

describe('unknown credits', () => {
  it('are not shown or scored as zero', () => {
    const node = makeNode({ credits: null });
    expect(node.credits).toBeNull();
    expect(calculateHealthScore(node).overall).toBe(calculateHealthScore(makeNode()).overall);
  });
});

describe('ranking', () => {
  it('ranks by credits and drops repeated nodes', () => {
    const pods = [
      makePod({ pubkey: 'low', credits: 1 }),
      makePod({ pubkey: 'high', credits: 9 }),
      makePod({ pubkey: 'low', credits: 1 }),
    ];
    expect(podsToNodes(pods, NOW).map((n) => [n.id, n.rank])).toEqual([['high', 1], ['low', 2]]);
  });
});

describe('uptime and latency targets', () => {
  it('uses the time since restart until there are 20 checks', () => {
    expect(calculateSLA(makeNode()).status).toBe('met');
    expect(calculateSLA(makeNode({ uptime: 86_400 }))).toMatchObject({ status: 'warning', uptimeBasis: 'running' });
  });

  it('uses the share of checks answered once there are enough', () => {
    const checks = Array.from({ length: 20 }, (_, i) => ({
      timestamp: i,
      status: i < 2 ? 'offline' : 'online',
      latency_ms: i < 2 ? null : 100,
    }));
    const sla = calculateSLA(makeNode(), checks);
    expect(sla).toMatchObject({ status: 'breached', uptimeBasis: 'checks', uptime: 90, latency: 100 });
  });

  it('counts each status', () => {
    const results = [makeNode(), makeNode({ latency_ms: 300 }), makeNode({ latency_ms: 900 })].map((n) => calculateSLA(n));
    expect(summariseSLA(results)).toMatchObject({ met: 1, warning: 1, breached: 1, total: 3 });
    expect(summariseSLA([]).metPercent).toBe(0);
  });
});

describe('maintenance risk', () => {
  it('is empty for a healthy node and adds up for a poor one', () => {
    expect(assessRisk(makeNode()).indicators).toEqual([]);
    const risk = assessRisk(makeNode({ latency_ms: 600, storage_usage_percent: 97 }));
    expect(risk).toMatchObject({ score: 80, level: 'critical' });
    expect(risk.indicators.map((i) => i.type)).toEqual(['latency', 'storage']);
  });
});
