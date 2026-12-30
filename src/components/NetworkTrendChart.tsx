import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { AreaChart, Area, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Activity } from 'lucide-react';
import { format } from 'date-fns';
import { useNetworkHistory } from '@/hooks/useNetwork';
import { averageKnown } from '@/lib/format';
import { ModeBadge } from './ModeBadge';

const tooltipStyle = {
  backgroundColor: 'hsl(var(--background))',
  border: '1px solid hsl(var(--border))',
  borderRadius: '8px',
  fontSize: '12px',
};

export function NetworkTrendChart() {
  const { data: history = [] } = useNetworkHistory();
  // The server stores node counts and storage only. Health comes from this tab.
  const points = history.filter((p) => p.avg_health !== undefined);

  if (points.length < 2) {
    return (
      <p className="text-sm text-muted-foreground py-4">
        Trends build up while this page is open. The chart appears after two checks, and a check runs every 30 seconds.
      </p>
    );
  }

  const data = points.map((p) => ({
    time: format(new Date(p.timestamp * 1000), 'HH:mm'),
    health: Math.round(p.avg_health! * 10) / 10,
    online: p.online_nodes,
    latency: p.avg_latency == null ? null : Math.round(p.avg_latency),
  }));
  const averageHealth = averageKnown(data.map((d) => d.health))!;
  const latencies = data.map((d) => d.latency).filter((l): l is number => l !== null);
  const span = `${format(new Date(points[0].timestamp * 1000), 'MMM d, HH:mm')} to ${format(new Date(points[points.length - 1].timestamp * 1000), 'HH:mm')}`;

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-base md:text-lg">
            <Activity className="h-5 w-5" />
            Network Trends
            <ModeBadge />
          </CardTitle>
          <span className="text-xs text-muted-foreground">{span}</span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-3 gap-2 md:gap-3">
          <div className="p-2 md:p-3 bg-green-500/10 rounded-lg border border-green-500/20">
            <div className="text-xs text-muted-foreground mb-1">Avg Health</div>
            <div className="text-lg md:text-xl font-bold text-green-500">{averageHealth.toFixed(1)}</div>
          </div>
          <div className="p-2 md:p-3 bg-blue-500/10 rounded-lg border border-blue-500/20">
            <div className="text-xs text-muted-foreground mb-1">Peak Online</div>
            <div className="text-lg md:text-xl font-bold text-blue-500">{Math.max(...data.map((d) => d.online))}</div>
          </div>
          <div className="p-2 md:p-3 bg-purple-500/10 rounded-lg border border-purple-500/20">
            <div className="text-xs text-muted-foreground mb-1">Best Avg Latency</div>
            <div className="text-lg md:text-xl font-bold text-purple-500">
              {latencies.length ? `${Math.min(...latencies)}ms` : 'Unknown'}
            </div>
          </div>
        </div>

        <div>
          <h4 className="text-xs md:text-sm font-medium mb-2">Average health score</h4>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={data}>
              <defs>
                <linearGradient id="healthGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
              <XAxis dataKey="time" tick={{ fontSize: 10 }} interval="preserveStartEnd" minTickGap={30} />
              <YAxis tick={{ fontSize: 10 }} domain={[0, 100]} width={36} />
              <Tooltip contentStyle={tooltipStyle} />
              <Area type="monotone" dataKey="health" stroke="#10b981" strokeWidth={2} fill="url(#healthGradient)" name="Health" isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>

        <div>
          <h4 className="text-xs md:text-sm font-medium mb-2">Online nodes and average latency</h4>
          <ResponsiveContainer width="100%" height={200}>
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" opacity={0.1} />
              <XAxis dataKey="time" tick={{ fontSize: 10 }} interval="preserveStartEnd" minTickGap={30} />
              <YAxis yAxisId="left" tick={{ fontSize: 10 }} width={36} allowDecimals={false} />
              <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 10 }} width={44} unit="ms" />
              <Tooltip contentStyle={tooltipStyle} />
              <Legend wrapperStyle={{ fontSize: '12px' }} />
              <Line yAxisId="left" type="monotone" dataKey="online" stroke="#3b82f6" strokeWidth={2} dot={false} name="Online nodes" isAnimationActive={false} />
              <Line yAxisId="right" type="monotone" dataKey="latency" stroke="#8b5cf6" strokeWidth={2} dot={false} name="Avg latency (ms)" isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </CardContent>
    </Card>
  );
}
