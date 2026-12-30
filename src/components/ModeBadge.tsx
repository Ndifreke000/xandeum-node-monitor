import { useNetwork } from '@/hooks/useNetwork';
import { cn } from '@/lib/utils';

const MODES = {
  live: ['Live', 'text-green-600 dark:text-green-400 bg-green-500/10 border-green-500/20', 'bg-green-500 animate-pulse'],
  stale: ['Paused', 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20', 'bg-amber-500'],
  sample: ['Sample', 'text-amber-600 dark:text-amber-400 bg-amber-500/10 border-amber-500/20', 'bg-amber-500'],
} as const;

/** Says whether the numbers next to it are live, old or made up. */
export function ModeBadge({ className }: { className?: string }) {
  const { mode } = useNetwork();
  if (!mode) return null;
  const [label, colors, dot] = MODES[mode];
  return (
    <span className={cn('inline-flex items-center gap-1.5 px-1.5 py-0.5 rounded border text-[10px] font-bold uppercase whitespace-nowrap', colors, className)}>
      <span className={cn('w-1.5 h-1.5 rounded-full', dot)} />
      {label}
    </span>
  );
}
