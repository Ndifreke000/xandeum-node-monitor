import { FlaskConical, RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useNetwork } from '@/hooks/useNetwork';

/** Shown on every page while the numbers are not live. */
export function DataNotice() {
  const { mode, updatedAt, refetch, isFetching, sampleRequested } = useNetwork();
  if (mode !== 'sample' && mode !== 'stale') return null;

  const Icon = mode === 'sample' ? FlaskConical : WifiOff;
  return (
    <div role="status" className="border-t border-amber-500/30 bg-amber-100 dark:bg-amber-950 text-amber-950 dark:text-amber-100">
      <div className="flex items-center gap-3 px-3 md:px-6 py-2">
        <Icon className="h-4 w-4 flex-shrink-0" />
        <p className="flex-1 text-xs md:text-sm">
          {mode === 'sample' ? (
            <>
              <strong>Sample data.</strong>{' '}
              {sampleRequested
                ? 'You asked for the sample. These nodes are made up. Press Retry for live data.'
                : 'The live network could not be reached, so these nodes are made up to show how the site works.'}
            </>
          ) : (
            <>
              <strong>Live data paused.</strong> The network is not answering. These numbers are from{' '}
              {updatedAt?.toLocaleTimeString()}.
            </>
          )}
        </p>
        <Button
          size="sm"
          variant="outline"
          className="h-8 gap-2 flex-shrink-0 bg-transparent border-amber-700/50 dark:border-amber-300/50 hover:bg-amber-200 hover:text-amber-950 dark:hover:bg-amber-900 dark:hover:text-amber-50"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          <RefreshCw className={`h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
          {isFetching ? 'Trying...' : 'Retry'}
        </Button>
      </div>
    </div>
  );
}
