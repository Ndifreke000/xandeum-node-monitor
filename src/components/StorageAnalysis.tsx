import type { PNode } from '@/types/pnode';
import { Card } from '@/components/ui/card';
import { Database } from 'lucide-react';
import { ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { formatBytes } from '@/lib/format';

export function StorageAnalysis({ storage }: { storage: PNode['storage'] }) {
  const { used, committed, usagePercent } = storage;
  const free = Math.max(0, committed - used);
  const rows = [
    ['Committed', committed],
    ['Used', used],
    ['Free', free],
  ] as const;

  return (
    <Card className="p-4 md:p-6 space-y-6">
      <div>
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Database className="h-5 w-5 text-blue-500" />
          Storage
        </h2>
        <p className="text-sm text-muted-foreground">Space the node promised to the network, and how much is in use</p>
      </div>
      <div className="flex flex-col sm:flex-row items-center gap-6">
        <div className="w-44 h-44 relative flex-shrink-0">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={[{ value: used }, { value: free || (used ? 0 : 1) }]} innerRadius={60} outerRadius={80} startAngle={90} endAngle={-270} dataKey="value" stroke="none" isAnimationActive={false}>
                <Cell fill="hsl(var(--primary))" />
                <Cell fill="hsl(var(--muted))" />
              </Pie>
            </PieChart>
          </ResponsiveContainer>
          <div className="absolute inset-0 flex items-center justify-center flex-col pointer-events-none">
            <span className="font-bold text-xl">{usagePercent.toFixed(usagePercent < 1 ? 2 : 1)}%</span>
            <span className="text-xs text-muted-foreground">used</span>
          </div>
        </div>
        <dl className="w-full space-y-3 text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between">
              <dt>{label}</dt>
              <dd className="font-mono">{formatBytes(value)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Card>
  );
}
