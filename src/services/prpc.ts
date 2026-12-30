import type { NetworkPoint, NodeCheck, PNode, Pod } from '@/types/pnode';
import { podsToNodes } from '@/lib/pods';
import { createSampleChecks, createSampleHistory, createSamplePods } from '@/lib/sample-data';
import { SessionHistory, toNetworkPoint } from './history';

// The Rust server, when one is configured. It also stores history.
const SERVER_URL = (import.meta.env?.VITE_API_URL || '').replace(/\/$/, '');
// The small function that ships with the site.
const BUILT_IN_URL = '/api';

export type DataMode = 'live' | 'stale' | 'sample';

export interface NetworkData {
  nodes: PNode[];
  /** live: just fetched. stale: the last good answer. sample: made-up nodes. */
  mode: DataMode;
  updatedAt: number;
}

async function fetchJson(url: string, timeout: number) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.json();
}

export class PRPCService {
  private history = new SessionHistory();
  private lastPods: { pods: Pod[]; at: number } | null = null;
  private samplePods: Pod[] = [];
  private activeUrl: string | null = null;

  constructor(
    private urls: string[] = [SERVER_URL, BUILT_IN_URL].filter(Boolean),
    private forceSample = false,
  ) {}

  /** True when the visitor asked for sample data with ?sample in the address. */
  get sampleRequested() {
    return this.forceSample;
  }

  stopSample() {
    this.forceSample = false;
  }

  private async fetchPods(): Promise<Pod[]> {
    // Start with the address that worked last time.
    const order = [...this.urls].sort((a, b) => Number(b === this.activeUrl) - Number(a === this.activeUrl));
    let failure: unknown = new Error('No data address is set');
    for (const url of order) {
      try {
        const data = await fetchJson(`${url}/pods`, url === BUILT_IN_URL ? 28_000 : 10_000);
        if (!Array.isArray(data?.pods) || data.pods.length === 0) throw new Error(data?.error || 'empty node list');
        this.activeUrl = url;
        return data.pods;
      } catch (error) {
        failure = error;
      }
    }
    throw failure;
  }

  /** Never throws. Falls back to the last good answer, then to sample data. */
  async getNetwork(): Promise<NetworkData> {
    const now = Date.now();
    if (!this.forceSample) {
      try {
        const pods = await this.fetchPods();
        const at = Date.now();
        const nodes = podsToNodes(pods, at);
        this.lastPods = { pods, at };
        this.history.record(nodes, at);
        return { nodes, mode: 'live', updatedAt: at };
      } catch (error) {
        console.warn('Live data not available:', error);
      }
      if (this.lastPods) {
        const { pods, at } = this.lastPods;
        // Judge status as of the last answer: the nodes did not go down, the feed did.
        return { nodes: podsToNodes(pods, at), mode: 'stale', updatedAt: at };
      }
    }
    this.samplePods = createSamplePods(now);
    return { nodes: podsToNodes(this.samplePods, now), mode: 'sample', updatedAt: now };
  }

  private get hasServer() {
    return this.activeUrl !== null && this.activeUrl !== BUILT_IN_URL;
  }

  /** Checks for one node, oldest first. */
  async getNodeHistory(id: string): Promise<NodeCheck[]> {
    if (!this.lastPods) {
      const pod = this.samplePods.find((p) => p.pubkey === id);
      return pod ? createSampleChecks(Date.now(), pod) : [];
    }
    if (this.hasServer) {
      try {
        const rows = await fetchJson(`${this.activeUrl}/node/${encodeURIComponent(id)}/history`, 8_000);
        if (Array.isArray(rows) && rows.length > 0) return rows.reverse();
      } catch (error) {
        console.warn('Stored history not available:', error);
      }
    }
    return this.history.forNode(id);
  }

  /** Points for the network charts, oldest first. */
  async getNetworkHistory(nodes: PNode[]): Promise<NetworkPoint[]> {
    if (!this.lastPods) return createSampleHistory(Date.now(), toNetworkPoint(nodes, Date.now()));
    if (this.hasServer) {
      try {
        const rows = await fetchJson(`${this.activeUrl}/history`, 8_000);
        const seen = this.history.points;
        // This tab's own points also hold health and latency, so they win where both exist
        if (Array.isArray(rows)) {
          const start = seen[0]?.timestamp ?? Infinity;
          return [...rows.reverse().filter((row: NetworkPoint) => row.timestamp < start), ...seen];
        }
      } catch (error) {
        console.warn('Stored history not available:', error);
      }
    }
    return this.history.points;
  }
}

const wantsSample =
  typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('sample');

export const prpcService = new PRPCService(undefined, wantsSample);
