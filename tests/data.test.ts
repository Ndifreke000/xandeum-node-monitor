import { afterEach, describe, expect, it, vi } from 'vitest';
import { PRPCService } from '@/services/prpc';
import { createSamplePods } from '@/lib/sample-data';
import { podsToNodes } from '@/lib/pods';
import { DEFAULT_RULES, evaluateAlerts } from '@/lib/alert-rules';
import { DEFAULT_FILTERS, filterNodes } from '@/hooks/useNodeFilters';
import { createSimulation, playRound, quorum } from '@/services/consensus-sim';
import { hostOf, measureLatency, readCredits, readPods } from '../api/_lib/network.js';
import { makeNode, makePod, NOW } from './helpers';

afterEach(() => vi.unstubAllGlobals());

const reply = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 502, json: async () => body });
const live = () => reply({ pods: [makePod({ last_seen_timestamp: Date.now() / 1000 })] });

describe('data modes', () => {
  it('uses live data when an address answers, trying the next one if needed', async () => {
    const fetch = vi.fn(async (url: string) => (url.startsWith('/api') ? live() : reply({}, false)));
    vi.stubGlobal('fetch', fetch);
    const service = new PRPCService(['http://server', '/api']);
    expect((await service.getNetwork()).mode).toBe('live');
    await service.getNetwork();
    // The address that worked is asked first the second time
    expect(fetch.mock.calls.map(([url]) => url)).toEqual(['http://server/pods', '/api/pods', '/api/pods']);
  });

  it('shows sample data when nothing answers, then live data once it does', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', async () => { throw new Error('offline'); });
    const service = new PRPCService(['/api']);
    const sample = await service.getNetwork();
    expect(sample.mode).toBe('sample');
    expect(sample.nodes.every((n) => n.id.startsWith('SampleNode'))).toBe(true);

    vi.stubGlobal('fetch', async () => live());
    expect((await service.getNetwork()).mode).toBe('live');
  });

  it('never replaces real nodes with sample nodes', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('fetch', async () => live());
    const service = new PRPCService(['/api']);
    const first = await service.getNetwork();
    vi.stubGlobal('fetch', async () => reply({ error: 'No Xandeum node answered' }, false));
    const second = await service.getNetwork();
    expect(second.mode).toBe('stale');
    expect(second.updatedAt).toBe(first.updatedAt);
    expect(second.nodes).toEqual(first.nodes);
  });
});

describe('sample data', () => {
  const nodes = podsToNodes(createSamplePods(NOW), NOW);

  it('uses only addresses reserved for documentation', () => {
    expect(nodes).toHaveLength(48);
    for (const node of nodes) expect(node.ip).toMatch(/^(192\.0\.2|198\.51\.100|203\.0\.113)\./);
  });

  it('has a case for every alert rule except low health, and every status', () => {
    const rules = new Set(evaluateAlerts(DEFAULT_RULES, nodes, new Map(), NOW).map((a) => a.ruleId));
    for (const id of ['node-down', 'high-latency', 'slow-vs-network', 'storage-full']) expect(rules).toContain(id);
    expect(new Set(nodes.map((n) => n.status)).size).toBe(3);
  });
});

describe('reading the network replies', () => {
  it('accepts both shapes and drops repeated nodes', () => {
    const pods = [makePod(), makePod(), makePod({ pubkey: 'b' })];
    expect(readPods({ result: pods })).toHaveLength(2);
    expect(readPods({ result: { pods } })).toHaveLength(2);
    expect(() => readPods({ error: 'no' })).toThrow();
    expect(() => readPods({ result: { pods: [] } })).toThrow();
  });

  it('reads credits and hosts', () => {
    expect(readCredits({ pods_credits: [{ pod_id: 'a', credits: 7 }] }).get('a')).toBe(7);
    expect(() => readCredits({})).toThrow();
    expect(hostOf('192.0.2.1:9001')).toBe('192.0.2.1');
  });
});

describe('latency', () => {
  it('starts afresh after a lost packet, so the wait is not counted', async () => {
    const connect = vi.fn().mockResolvedValueOnce(null).mockResolvedValueOnce(270);
    expect(await measureLatency('192.0.2.1', 6000, connect)).toBe(270);
  });

  it('is unknown after three tries without an answer', async () => {
    const connect = vi.fn().mockResolvedValue(null);
    expect(await measureLatency('192.0.2.1', 6000, connect)).toBeNull();
    expect(connect).toHaveBeenCalledTimes(3);
  });
});

describe('filters', () => {
  const nodes = [
    makeNode({ pubkey: 'a', latency_ms: 40 }),
    makeNode({ pubkey: 'b', latency_ms: null, address: '198.51.100.7:9001', geo: null }),
    makeNode({ pubkey: 'c', latency_ms: 400, last_seen_timestamp: 0 }),
  ];
  const ids = (change: object) => filterNodes(nodes, { ...DEFAULT_FILTERS, ...change }).map((n) => n.id);

  it('searches by address, id and place', () => {
    expect(ids({ search: '198.51' })).toEqual(['b']);
    expect(ids({ search: 'berlin' }).sort()).toEqual(['a', 'c']);
  });

  it('filters by status and latency, and sorts unknown latency last', () => {
    expect(ids({ status: ['offline'] })).toEqual(['c']);
    expect(ids({ latencyMax: 100 })).toEqual(['a']);
    expect(ids({ sortBy: 'latency', sortOrder: 'asc' })).toEqual(['a', 'c', 'b']);
    expect(ids({ sortBy: 'latency', sortOrder: 'desc' })).toEqual(['c', 'a', 'b']);
  });
});

describe('consensus simulator', () => {
  const start = createSimulation(['a', 'b', 'c', 'd', 'e', 'f']);

  it('needs more than two thirds of all nodes', () => {
    expect([3, 6, 12].map(quorum)).toEqual([3, 5, 9]);
  });

  it('agrees when everyone votes yes and keeps the leader', () => {
    const { nodes, result } = playRound(start, 1, 0, () => 0);
    expect(result).toMatchObject({ leader: 'a', yes: 6, committed: true });
    expect(nodes.find((n) => n.isLeader)?.id).toBe('a');
  });

  it('picks another leader after a failed vote', () => {
    const { nodes, result } = playRound(start, 1, 0, () => 0.95);
    expect(result).toMatchObject({ yes: 1, committed: false });
    expect(nodes.find((n) => n.isLeader)?.id).not.toBe('a');
  });

  it('brings failed nodes back after two rounds', () => {
    let state = playRound(start, 1, 100, () => 0).nodes;
    expect(state.every((n) => n.status === 'failed')).toBe(true);
    for (const round of [2, 3]) state = playRound(state, round, 0, () => 0).nodes;
    expect(state.every((n) => n.status === 'failed')).toBe(true);
    expect(playRound(state, 4, 0, () => 0).nodes.every((n) => n.status === 'active')).toBe(true);
  });
});
