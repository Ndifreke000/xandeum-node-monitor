import { useEffect, useRef, useSyncExternalStore } from 'react';
import { alertsService } from '@/services/alerts';
import { useToast } from '@/hooks/use-toast';
import { useBookmarks } from './useBookmarks';
import { useNetwork } from './useNetwork';

/** Checks the rules each time new data arrives. Mounted once, in App. */
export function useAlertMonitor() {
  const { nodes, mode, updatedAt } = useNetwork();
  const { watched } = useBookmarks();
  const { toast } = useToast();
  const lastMode = useRef(mode);

  useEffect(() => {
    if (nodes.length === 0 || mode === 'stale') return;
    if (lastMode.current === 'sample' && mode === 'live') alertsService.reset();
    lastMode.current = mode;

    void alertsService.check(nodes, watched, mode === 'live').then((alerts) => {
      if (alerts.length === 0) return;
      const count = new Set(alerts.map((a) => a.nodeId)).size;
      toast({
        title: `${alerts.length} new ${alerts.length === 1 ? 'alert' : 'alerts'}${mode === 'sample' ? ' (sample data)' : ''}`,
        description: `${count} ${count === 1 ? 'node needs' : 'nodes need'} attention. See Advanced, then Alerts.`,
      });
    });
    // updatedAt changes with every refresh, nodes and mode change with it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [updatedAt?.getTime(), watched]);
}

export function useAlertState() {
  return {
    rules: useSyncExternalStore(alertsService.subscribe, alertsService.getRules),
    history: useSyncExternalStore(alertsService.subscribe, alertsService.getHistory),
    telegram: useSyncExternalStore(alertsService.subscribe, alertsService.getTelegram),
  };
}
