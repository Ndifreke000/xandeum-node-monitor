import { describe, expect, it } from 'vitest';
import { DEFAULT_RULES, evaluateAlerts } from '@/lib/alert-rules';
import type { PNode } from '@/types/pnode';
import { makeNode, NOW } from './helpers';

const fired = (nodes: PNode[]) =>
  evaluateAlerts(DEFAULT_RULES, nodes, new Map(), NOW).map((a) => `${a.nodeId} ${a.ruleId}`).sort();
const others = Array.from({ length: 9 }, (_, i) => makeNode({ pubkey: `ok-${i}` }));

describe('alert rules', () => {
  it('stays quiet for healthy nodes', () => {
    expect(fired(others)).toEqual([]);
  });

  it('reports an offline node once, not also for its low health', () => {
    expect(fired([...others, makeNode({ last_seen_timestamp: NOW / 1000 - 3600, uptime: 0, latency_ms: null })])).toEqual([
      'node-a node-down',
    ]);
  });

  it('reports a node more than 2.5 times slower than the average', () => {
    // average (9 * 50 + 300) / 10 = 75, so the limit is 187.5
    expect(fired([...others, makeNode({ latency_ms: 300 })])).toEqual(['node-a slow-vs-network']);
    expect(fired([...others, makeNode({ latency_ms: 120 })])).toEqual([]);
  });

  it('reports high latency above 500ms, not at 500ms', () => {
    const slow = (latency_ms: number) => [makeNode({ latency_ms })];
    expect(fired(slow(500))).toEqual([]);
    expect(fired(slow(501))).toEqual(['node-a high-latency']);
  });

  it('reads storage as a percent from 0 to 100', () => {
    expect(fired([makeNode({ storage_usage_percent: 0.95 })])).toEqual([]);
    expect(fired([makeNode({ storage_usage_percent: 95 })])).toEqual(['node-a storage-full']);
  });

  it('says nothing about latency when it is unknown', () => {
    expect(fired([...others, makeNode({ latency_ms: null })])).toEqual([]);
  });
});

describe('low health', () => {
  const restarted = { uptime: 3600 };

  it('ignores an online node that only restarted and has no known latency', () => {
    const node = makeNode({ ...restarted, latency_ms: null });
    expect(node.health.total).toBeLessThan(50);
    expect(fired([node])).toEqual([]);
  });

  it('reports a node that restarted and is slow or unstable', () => {
    expect(fired([makeNode({ ...restarted, latency_ms: 450 })])).toEqual(['node-a low-health']);
    expect(fired([makeNode({ ...restarted, latency_ms: null, last_seen_timestamp: NOW / 1000 - 300 })])).toEqual(['node-a low-health']);
  });
});

describe('alert repeats and scope', () => {
  const down = makeNode({ pubkey: 'down', last_seen_timestamp: NOW / 1000 - 3600 });

  it('waits for the cooldown before repeating', () => {
    const last = new Map<string, number>();
    const at = (minutes: number) => evaluateAlerts(DEFAULT_RULES, [down], last, NOW + minutes * 60_000).length;
    expect([at(0), at(1), at(29), at(30)]).toEqual([1, 0, 0, 1]);
  });

  it('checks only starred nodes when there are any', () => {
    const run = (watched: string[]) => evaluateAlerts(DEFAULT_RULES, [down, ...others], new Map(), NOW, new Set(watched)).length;
    expect(run([])).toBe(1);
    expect(run(['ok-1'])).toBe(0);
    expect(run(['down'])).toBe(1);
  });

  it('skips rules that are switched off', () => {
    const rules = DEFAULT_RULES.map((rule) => ({ ...rule, enabled: false }));
    expect(evaluateAlerts(rules, [down], new Map(), NOW)).toEqual([]);
  });
});
