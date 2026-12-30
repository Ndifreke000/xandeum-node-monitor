import type { NodeCheck } from '@/types/pnode';
import { LineChart, Line, XAxis, YAxis, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { format } from 'date-fns';
import { averageKnown } from '@/lib/format';
import { SLA_TARGETS } from '@/services/sla';

export function LatencyChart({ checks }: { checks: NodeCheck[] }) {
  const known = checks.filter((c) => c.latency_ms !== null);
  if (known.length < 2) {
    return (
      <p className="text-sm text-muted-foreground">
        {known.length === 0 && checks.length > 0
          ? 'This node does not answer connection tests, so its latency is unknown.'
          : 'The chart appears after two checks. A check runs every 30 seconds.'}
      </p>
    );
  }
  const data = checks.map((c) => ({ latency: c.latency_ms, time: new Date(c.timestamp * 1000) }));
  const average = Math.round(averageKnown(checks.map((c) => c.latency_ms))!);
  const highest = Math.max(...known.map((c) => c.latency_ms!));

  return (
    <div className="space-y-4">
      <div className="flex gap-6 text-sm">
        <div>
          <span className="text-muted-foreground">Average</span>
          <span className="ml-2 font-mono">{average}ms</span>
        </div>
        <div>
          <span className="text-muted-foreground">Highest</span>
          <span className="ml-2 font-mono">{highest}ms</span>
        </div>
      </div>
      <div className="h-48">
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={data} margin={{ top: 5, right: 5, bottom: 5, left: 0 }}>
            <XAxis
              dataKey="time"
              tickFormatter={(t: Date) => format(t, 'HH:mm')}
              tick={{ fontSize: 11 }}
              stroke="hsl(var(--muted-foreground))"
              tickLine={false}
              axisLine={false}
              interval="preserveStartEnd"
              minTickGap={40}
            />
            <YAxis
              tick={{ fontSize: 11 }}
              stroke="hsl(var(--muted-foreground))"
              tickLine={false}
              axisLine={false}
              width={52}
              tickFormatter={(v) => `${v}ms`}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: 'hsl(var(--card))',
                border: '1px solid hsl(var(--border))',
                borderRadius: '6px',
                fontSize: '12px',
              }}
              labelFormatter={(t: Date) => format(t, 'MMM d, HH:mm:ss')}
              formatter={(value: number) => [`${value}ms`, 'Latency']}
            />
            <ReferenceLine y={SLA_TARGETS.latency} stroke="hsl(var(--status-unstable))" strokeDasharray="3 3" strokeOpacity={0.6} />
            <Line type="monotone" dataKey="latency" stroke="hsl(var(--chart-1))" strokeWidth={1.5} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          </LineChart>
        </ResponsiveContainer>
      </div>
      <p className="text-xs text-muted-foreground">The dashed line is the {SLA_TARGETS.latency}ms target.</p>
    </div>
  );
}
