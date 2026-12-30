import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { AlertCircle, CheckCircle2, ShieldCheck } from 'lucide-react';
import type { NodeCheck, PNode } from '@/types/pnode';
import { calculateSLA, SLA_TARGETS } from '@/services/sla';
import { formatLatency } from '@/lib/format';

const LABELS = {
  met: ['Targets met', 'border-emerald-500 text-emerald-600 dark:text-emerald-400'],
  warning: ['Warning', 'border-amber-500 text-amber-600 dark:text-amber-400'],
  breached: ['Breached', 'border-rose-500 text-rose-600 dark:text-rose-400'],
} as const;

/** One node against the uptime and latency targets. */
export function SLAReportCard({ node, checks }: { node: PNode; checks: NodeCheck[] }) {
  const sla = calculateSLA(node, checks);
  const [label, color] = LABELS[sla.status];

  return (
    <Card className="p-4 md:p-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <ShieldCheck className="h-5 w-5 text-emerald-500" />
          Uptime and Latency Targets
        </h2>
        <Badge variant="outline" className={color}>{label}</Badge>
      </div>

      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span>Uptime</span>
          <span className="font-mono">{sla.uptime.toFixed(1)}% <span className="text-muted-foreground">/ {SLA_TARGETS.uptime}%</span></span>
        </div>
        <Progress value={sla.uptime} className="h-2" />
        <p className="text-xs text-muted-foreground">
          {sla.uptimeBasis === 'checks'
            ? `Share of the last ${sla.checkCount} checks the node was online.`
            : 'Time since the last restart, as a share of 7 days.'}
        </p>
      </div>

      <div className="flex justify-between text-sm">
        <span>Latency</span>
        <span className="font-mono">{formatLatency(sla.latency)} <span className="text-muted-foreground">/ {SLA_TARGETS.latency}ms</span></span>
      </div>

      <ul className="space-y-1.5 text-sm pt-4 border-t">
        {sla.violations.length === 0 ? (
          <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-emerald-500" />No target is missed</li>
        ) : (
          sla.violations.map((v) => (
            <li key={v.type} className="flex items-start gap-2">
              <AlertCircle className={`h-4 w-4 mt-0.5 flex-shrink-0 ${v.severity === 'critical' ? 'text-rose-500' : 'text-amber-500'}`} />
              {v.description}
            </li>
          ))
        )}
      </ul>
    </Card>
  );
}
