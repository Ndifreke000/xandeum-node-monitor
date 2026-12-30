import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Activity, ChevronsUpDown, FileCode, Search } from 'lucide-react';
import { Header } from '@/components/Header';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { NodeIdentity } from '@/components/NodeIdentity';
import { HealthScoreBadge } from '@/components/HealthScoreBadge';
import { NodePerformanceSignals } from '@/components/NodePerformanceSignals';
import { SLAReportCard } from '@/components/SLAReportCard';
import { StorageAnalysis } from '@/components/StorageAnalysis';
import { SuggestionsPanel } from '@/components/SuggestionsPanel';
import { EmptyState } from '@/components/EmptyState';
import { useNetwork, useNodeHistory } from '@/hooks/useNetwork';
import { calculateHealthScore } from '@/services/health-score';
import { shortId } from '@/lib/format';

/** The node inspector. The chosen node is in the address bar, so the page can be shared. */
export default function BlockNodeEDA() {
  const { nodes, isLoading } = useNetwork();
  const [params, setParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const nodeId = params.get('node') ?? '';
  const node = nodes.find((n) => n.id === nodeId);
  const { data: checks = [] } = useNodeHistory(node?.id);

  const selectNode = (id: string) => {
    setParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('node', id);
      return next;
    });
    setOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header onSelectNode={(n) => selectNode(n.id)} />

      <div className="w-full px-3 md:px-6 py-4 pb-0">
        <Button asChild variant="ghost" size="sm" className="gap-2 -ml-2">
          <Link to="/">
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
        </Button>
      </div>

      <main className="flex-1 w-full px-3 md:px-6 py-4 md:py-6 space-y-4 md:space-y-6">
        <Card className="border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-background p-4 md:p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-2 text-2xl md:text-3xl font-bold tracking-tight">
                <Activity className="h-6 w-6 text-primary" />
                Node Inspector
              </h1>
              <p className="mt-2 text-sm md:text-base text-muted-foreground">
                Health, latency, storage and suggestions for one node. Updates every 30 seconds.
              </p>
            </div>
            <Badge variant="secondary" className="whitespace-nowrap">{nodes.length} nodes</Badge>
          </div>

          <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" role="combobox" aria-expanded={open} className="w-full justify-between h-11">
                <span className="truncate">{node ? node.ip : 'Select a node to inspect...'}</span>
                <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[min(400px,calc(100vw-24px))] p-0" align="start">
              <Command>
                <CommandInput placeholder="Search by IP or ID..." />
                <CommandList>
                  <CommandEmpty>No node found.</CommandEmpty>
                  <CommandGroup>
                    {nodes.map((n) => (
                      <CommandItem key={n.id} value={`${n.ip} ${n.id}`} onSelect={() => selectNode(n.id)}>
                        <div className="flex flex-col min-w-0">
                          <span className="font-medium">{n.ip}</span>
                          <span className="text-xs text-muted-foreground truncate">{shortId(n.id, 30)}</span>
                        </div>
                        <span className="ml-auto text-xs text-muted-foreground capitalize">{n.status}</span>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
        </Card>

        {node ? (
          <>
            <NodeIdentity node={node} />
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 items-start">
              <HealthScoreBadge score={calculateHealthScore(node)} showBreakdown />
              <SLAReportCard node={node} checks={checks} />
              <NodePerformanceSignals node={node} checks={checks} />
              <StorageAnalysis storage={node.storage} />
            </div>
            <SuggestionsPanel nodes={nodes} node={node} />
            <Card className="p-4 md:p-6">
              <h2 className="text-base md:text-lg font-semibold flex items-center gap-2 mb-4">
                <FileCode className="h-5 w-5 text-muted-foreground" />
                Data for this node
              </h2>
              <pre className="bg-muted/50 rounded-lg p-3 md:p-4 max-h-96 overflow-auto text-xs font-mono text-muted-foreground whitespace-pre-wrap break-all">
                {JSON.stringify(node, null, 2)}
              </pre>
            </Card>
          </>
        ) : (
          <EmptyState
            icon={<Search className="h-12 w-12 text-muted-foreground" />}
            title={isLoading ? 'Loading nodes...' : nodeId ? 'That node is not in the network now' : 'Select a node to inspect'}
            description={
              isLoading
                ? 'Asking the network for its nodes.'
                : 'Choose a node from the list above to see its health, latency and storage.'
            }
            isLoading={isLoading}
          />
        )}
      </main>
    </div>
  );
}
