import { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { ScrollArea } from '@/components/ui/scroll-area';
import { AlertTriangle, CheckCircle, Clock, XCircle, Zap } from 'lucide-react';
import type { PNode } from '@/types/pnode';
import { calculateSLA, SLA_TARGETS, SLAStatus, summariseSLA } from '@/services/sla';
import { formatDuration, formatLatency } from '@/lib/format';

const STATUS = {
  met: { label: 'Met', icon: CheckCircle, text: 'text-green-500', badge: 'bg-green-600' },
  warning: { label: 'Warning', icon: AlertTriangle, text: 'text-yellow-500', badge: 'bg-yellow-600' },
  breached: { label: 'Breached', icon: XCircle, text: 'text-red-500', badge: 'bg-red-600' },
} as const;
const WORST_FIRST: SLAStatus[] = ['breached', 'warning', 'met'];

export function NetworkSLAPanel({ nodes }: { nodes: PNode[] }) {
  const results = useMemo(
    () =>
      nodes
        .map((node) => ({ node, sla: calculateSLA(node) }))
        .sort((a, b) => WORST_FIRST.indexOf(a.sla.status) - WORST_FIRST.indexOf(b.sla.status)),
    [nodes],
  );
  const summary = summariseSLA(results.map((r) => r.sla));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3 md:gap-4">
        {(['met', 'warning', 'breached'] as const).map((status) => {
          const { label, icon: Icon, text } = STATUS[status];
          return (
            <Card key={status}>
              <CardContent className="p-3 md:p-4">
                <div className="flex items-center gap-2 mb-2">
                  <Icon className={`h-4 w-4 ${text}`} />
                  <span className="text-xs md:text-sm text-muted-foreground">{label}</span>
                </div>
                <div className="text-xl md:text-2xl font-bold">{summary[status]}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm md:text-base font-medium">Nodes that meet every target</CardTitle>
          <CardDescription>
            Targets: no restart in the last 7 days, and an answer within {SLA_TARGETS.latency}ms. They are set by this
            site, not by Xandeum.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <span className="text-2xl md:text-3xl font-bold">{summary.metPercent.toFixed(1)}%</span>
          <Progress value={summary.metPercent} className="h-2" />
          <p className="text-xs text-muted-foreground">{summary.met} of {summary.total} nodes</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm md:text-base font-medium">Every node</CardTitle>
        </CardHeader>
        <CardContent>
          <ScrollArea className="h-64 md:h-96">
            <div className="space-y-3 pr-3">
              {results.map(({ node, sla }) => (
                <div key={node.id} className="p-3 border rounded-lg space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs md:text-sm truncate">{node.ip}</span>
                    <Badge className={`${STATUS[sla.status].badge} text-white text-xs`}>{STATUS[sla.status].label}</Badge>
                  </div>
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs">
                    <span className="flex items-center gap-1">
                      <Clock className="h-3 w-3 text-muted-foreground" />
                      <span className="text-muted-foreground">Running for</span>
                      {formatDuration(node.metrics.uptimeSeconds)}
                    </span>
                    <span className="flex items-center gap-1">
                      <Zap className="h-3 w-3 text-muted-foreground" />
                      <span className="text-muted-foreground">Latency</span>
                      {formatLatency(sla.latency)}
                    </span>
                  </div>
                  {sla.violations.map((v) => (
                    <p key={v.type} className="text-xs text-muted-foreground">{v.description}</p>
                  ))}
                </div>
              ))}
            </div>
          </ScrollArea>
        </CardContent>
      </Card>
    </div>
  );
}
