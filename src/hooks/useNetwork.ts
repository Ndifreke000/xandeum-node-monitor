import { useCallback } from 'react';
import { useQuery } from '@tanstack/react-query';
import { prpcService } from '@/services/prpc';
import type { PNode } from '@/types/pnode';

const NO_NODES: PNode[] = [];

/** The one place every page gets its nodes from. Refreshes every 30 seconds. */
export function useNetwork() {
  const query = useQuery({
    queryKey: ['network'],
    queryFn: () => prpcService.getNetwork(),
    refetchInterval: 30_000,
    staleTime: 20_000,
    retry: false,
  });
  const { refetch: fetchAgain } = query;
  const refetch = useCallback(() => {
    prpcService.stopSample();
    return fetchAgain();
  }, [fetchAgain]);
  return {
    nodes: query.data?.nodes ?? NO_NODES,
    mode: query.data?.mode ?? null,
    updatedAt: query.data ? new Date(query.data.updatedAt) : null,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    sampleRequested: prpcService.sampleRequested,
    refetch,
  };
}

export function useNetworkHistory() {
  const { nodes, updatedAt } = useNetwork();
  return useQuery({
    queryKey: ['network-history', updatedAt?.getTime()],
    queryFn: () => prpcService.getNetworkHistory(nodes),
    enabled: nodes.length > 0,
    placeholderData: (previous) => previous,
  });
}

export function useNodeHistory(nodeId?: string) {
  const { updatedAt } = useNetwork();
  return useQuery({
    queryKey: ['node-history', nodeId, updatedAt?.getTime()],
    queryFn: () => prpcService.getNodeHistory(nodeId!),
    enabled: Boolean(nodeId) && updatedAt !== null,
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[1] === nodeId ? previous : undefined,
  });
}
