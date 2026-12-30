import type { PNode } from '@/types/pnode';

export interface Suggestion {
  id: string;
  nodeId: string;
  priority: 'high' | 'medium' | 'low';
  title: string;
  reason: string;
  steps: string[];
}

/** "1.4.3-devnet.2026..." becomes "1.4.3" */
export const baseVersion = (version?: string) => version?.split('-')[0];

export function compareVersions(a: string, b: string): number {
  const left = a.split('.').map(Number);
  const right = b.split('.').map(Number);
  for (let i = 0; i < Math.max(left.length, right.length); i++) {
    const diff = (left[i] || 0) - (right[i] || 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function majorityVersion(nodes: PNode[]): string | undefined {
  const counts = new Map<string, number>();
  for (const node of nodes) {
    const version = baseVersion(node.version);
    if (version) counts.set(version, (counts.get(version) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

/** Advice from fixed rules. No model is involved and no gain is promised. */
export function suggestFor(node: PNode, nodes: PNode[]): Suggestion[] {
  const found: Suggestion[] = [];
  const add = (key: string, rest: Omit<Suggestion, 'id' | 'nodeId'>) =>
    found.push({ id: `${key}:${node.id}`, nodeId: node.id, ...rest });

  if (node.status === 'offline') {
    add('offline', {
      priority: 'high',
      title: 'Bring the node back online',
      reason: `Last seen ${new Date(node.metrics.lastSeen).toLocaleString()}`,
      steps: ['Check that the machine and the node process are running', 'Check the firewall and the internet connection'],
    });
  }
  if (node.storage.usagePercent > 80) {
    add('storage', {
      priority: node.storage.usagePercent > 90 ? 'high' : 'medium',
      title: 'Commit more storage',
      reason: `${node.storage.usagePercent.toFixed(1)}% of the committed space is used`,
      steps: ['Add disk space', 'Raise the committed storage in the node settings'],
    });
  }
  const { latency } = node.metrics;
  if (latency !== null && latency > 200) {
    add('latency', {
      priority: latency > 500 ? 'high' : 'medium',
      title: 'Reduce latency',
      reason: `The node answers in ${Math.round(latency)}ms, over the 200ms target`,
      steps: ['Check the load on the machine', 'Compare with other nodes in the same city', 'Ask the host about network routes'],
    });
  }
  const majority = majorityVersion(nodes);
  const own = baseVersion(node.version);
  if (majority && own && compareVersions(own, majority) < 0) {
    add('version', {
      priority: 'medium',
      title: 'Update the node software',
      reason: `Runs ${own}. Most of the network runs ${majority}`,
      steps: ['Read the release notes', `Update to ${majority} or newer`],
    });
  }
  const { country } = node.geo ?? {};
  const located = nodes.filter((n) => n.geo);
  const share = country ? located.filter((n) => n.geo!.country === country).length / located.length : 0;
  if (located.length >= 20 && share > 0.4) {
    add('region', {
      priority: 'low',
      title: 'Consider another country for the next node',
      reason: `${Math.round(share * 100)}% of located nodes are in ${country}`,
      steps: ['Choose a country with fewer nodes, so one outage affects less of the network'],
    });
  }
  return found;
}
