import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { NodeCheck } from '@/types/pnode';
import { formatLatency } from '@/lib/format';
import { cn } from '@/lib/utils';

const COLORS: Record<string, string> = {
  online: 'bg-emerald-500 border-emerald-600',
  unstable: 'bg-amber-500 border-amber-600',
  offline: 'bg-rose-500 border-rose-600',
};

/** One square for each recorded check, oldest first. */
export function CheckHistory({ checks }: { checks: NodeCheck[] }) {
  const recent = checks.slice(-60);
  if (recent.length === 0) return <p className="text-sm text-muted-foreground">No checks recorded yet.</p>;

  const online = recent.filter((c) => c.status === 'online').length;
  const time = (check: NodeCheck) => new Date(check.timestamp * 1000).toLocaleString();

  return (
    <div className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Online in {online} of the last {recent.length} {recent.length === 1 ? 'check' : 'checks'}
      </p>
      <div className="flex flex-wrap gap-1.5">
        <TooltipProvider>
          {recent.map((check, i) => (
            <Tooltip key={`${check.timestamp}-${i}`}>
              <TooltipTrigger asChild>
                <div className={cn('w-3.5 h-3.5 rounded-sm border', COLORS[check.status ?? ''] ?? 'bg-muted')} />
              </TooltipTrigger>
              <TooltipContent side="top" className="text-xs">
                <div>{time(check)}</div>
                <div className="capitalize">
                  {check.status}, latency {formatLatency(check.latency_ms).toLowerCase()}
                </div>
              </TooltipContent>
            </Tooltip>
          ))}
        </TooltipProvider>
      </div>
      <div className="flex justify-between text-[10px] text-muted-foreground">
        <span>{time(recent[0])}</span>
        <span>{time(recent[recent.length - 1])}</span>
      </div>
    </div>
  );
}
