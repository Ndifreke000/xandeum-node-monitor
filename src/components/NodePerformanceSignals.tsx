import { Card } from '@/components/ui/card';
import { Zap } from 'lucide-react';
import type { NodeCheck, PNode } from '@/types/pnode';
import { formatLatency } from '@/lib/format';
import { CheckHistory } from './CheckHistory';
import { LatencyChart } from './LatencyChart';

/** Value below which `share` of the sorted numbers fall. */
export function percentile(sorted: number[], share: number): number | null {
  if (sorted.length === 0) return null;
  return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * share) - 1)];
}

export function NodePerformanceSignals({ node, checks }: { node: PNode; checks: NodeCheck[] }) {
  const latencies = checks
    .map((c) => c.latency_ms)
    .filter((l): l is number => l !== null)
    .sort((a, b) => a - b);

  const stats = [
    { label: 'Now', value: node.metrics.latency },
    { label: 'Median', value: percentile(latencies, 0.5) },
    { label: 'Slowest 5%', value: percentile(latencies, 0.95) },
  ];

  return (
    <Card className="p-4 md:p-6 space-y-6">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Zap className="h-5 w-5 text-orange-500" />
          Performance
        </h2>
        <p className="text-sm text-muted-foreground">Latency is the time to open a connection, from where the data is collected.</p>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {stats.map(({ label, value }) => (
          <div key={label} className="p-3 bg-secondary/30 rounded-lg text-center">
            <div className="text-xs text-muted-foreground mb-1">{label}</div>
            <div className="font-mono font-bold">{formatLatency(value)}</div>
          </div>
        ))}
      </div>
      <LatencyChart checks={checks} />
      <CheckHistory checks={checks} />
    </Card>
  );
}
