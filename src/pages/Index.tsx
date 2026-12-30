import { useState, useCallback } from 'react';
import { Header } from '@/components/Header';
import { HeroSection } from '@/components/HeroSection';
import { NetworkStats } from '@/components/NetworkStats';
import { NetworkInsights } from '@/components/NetworkInsights';
import { NetworkTrendChart } from '@/components/NetworkTrendChart';
import { PNodeGrid } from '@/components/PNodeGrid';
import { PNodeDetail } from '@/components/PNodeDetail';
import { PNode } from '@/types/pnode';
import { useToast } from '@/hooks/use-toast';
import { useNetwork } from '@/hooks/useNetwork';
import { useNodeFilters } from '@/hooks/useNodeFilters';
import GlobeVisualization from '@/components/GlobeVisualization';
import { HistoricalCharts } from '@/components/HistoricalCharts';
import { Leaderboard } from '@/components/Leaderboard';
import { ComparisonModal } from '@/components/ComparisonModal';
import { NodeFilterPanel } from '@/components/NodeFilterPanel';
import { EarningsCalculator } from '@/components/EarningsCalculator';
import { EmptyState } from '@/components/EmptyState';
import { CollapsibleSection } from '@/components/CollapsibleSection';
import { 
  NetworkStatsSkeleton, 
  NetworkInsightsSkeleton, 
  LeaderboardSkeleton
} from '@/components/LoadingSkeleton';
import { Server } from 'lucide-react';

const Index = () => {
  const [selected, setSelectedNode] = useState<PNode | null>(null);
  const [compareBase, setCompareBase] = useState<PNode | null>(null);
  const [compareNode, setCompareNode] = useState<PNode | null>(null);
  const { toast } = useToast();
  
  const { nodes, isLoading } = useNetwork();

  // Follow the node through refreshes. Close the panel if it is gone.
  const selectedNode = selected && (nodes.find((n) => n.id === selected.id) ?? null);

  // Initialize filter system
  const {
    filters,
    filteredNodes,
    filterOptions,
    updateFilter,
    applyPreset,
    resetFilters,
    hasActiveFilters,
    activePreset,
    presets
  } = useNodeFilters(nodes);

  const handleSelectNode = useCallback((node: PNode) => {
    setSelectedNode(node);
  }, []);

  const handleCloseDetail = useCallback(() => {
    setSelectedNode(null);
  }, []);

  // The first press picks a node, the second opens the comparison
  const handleCompareNode = useCallback((node: PNode) => {
    if (compareBase && compareBase.id !== node.id) {
      setCompareNode(node);
      return;
    }
    setCompareBase(node);
    toast({ title: `${node.ip} chosen`, description: 'Now press Compare on a second node.', duration: 3000 });
  }, [compareBase, toast]);

  const handleHeroSearch = useCallback((query: string) => {
    updateFilter('search', query);
    // Scroll to node registry
    document.getElementById('node-registry')?.scrollIntoView({ behavior: 'smooth' });
  }, [updateFilter]);

  const handleQuickFilter = useCallback((preset: string) => {
    applyPreset(preset);
    // Scroll to node registry
    document.getElementById('node-registry')?.scrollIntoView({ behavior: 'smooth' });
  }, [applyPreset]);

  // Loading state with skeletons
  if (isLoading && nodes.length === 0) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header onSelectNode={handleSelectNode} />
        <main className="flex-1 p-3 md:p-6 space-y-4 md:space-y-6">
          <EmptyState
            icon={<Server className="h-12 w-12 text-muted-foreground" />}
            title="Finding pNodes..."
            description="Asking the Xandeum network for its list of storage nodes. This can take up to half a minute."
            isLoading={true}
          />
          <NetworkStatsSkeleton />
          <NetworkInsightsSkeleton />
          <LeaderboardSkeleton />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header onSelectNode={handleSelectNode} />

      <main className="flex-1 flex relative">
        <div className={`flex-1 min-w-0 p-3 md:p-6 space-y-4 md:space-y-6 transition-all ${selectedNode ? 'lg:mr-[480px]' : ''}`}>
          {/* HERO SECTION - Clear CTA and Search */}
          <HeroSection 
            nodes={nodes} 
            onSearch={handleHeroSearch}
            onQuickFilter={handleQuickFilter}
          />

          {/* CRITICAL: Network Stats - Always visible */}
          <NetworkStats nodes={nodes} />

          {/* HIGH PRIORITY: Network Insights - Always visible */}
          <NetworkInsights nodes={nodes} />

          {/* Visual Wow Factor - 3D Globe */}
          <div className="mb-4 md:mb-6">
            <GlobeVisualization nodes={nodes} />
          </div>

          {/* HIGH PRIORITY: Top Performers - Always visible */}
          <Leaderboard nodes={nodes} onSelectNode={handleSelectNode} />

          {/* MEDIUM: Collapsible Advanced Sections */}
          <div className="space-y-4">
            {/* 24h Trends - Collapsible */}
            <CollapsibleSection
              title="Network Trends"
              description="Average health, online nodes and latency over time"
              defaultOpen={false}
            >
              <NetworkTrendChart />
            </CollapsibleSection>

            {/* Earnings Calculator - Collapsible */}
            <CollapsibleSection
              title="STOINC Earnings Calculator"
              description="Try your own costs and rates. The starting values are examples"
              defaultOpen={false}
            >
              <EarningsCalculator nodes={nodes} />
            </CollapsibleSection>

            {/* Historical Charts - Collapsible */}
            <CollapsibleSection
              title="Nodes and Storage Over Time"
              description="Number of nodes, storage used, and changes since you opened the page"
              defaultOpen={false}
            >
              <HistoricalCharts nodes={nodes} />
            </CollapsibleSection>
          </div>

          {/* Node Registry with Filters */}
          <div id="node-registry" className="border-t-2 border-border/60 pt-6 scroll-mt-20">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
              <div>
                <h2 className="text-lg font-medium">pNode Registry</h2>
                <span className="text-sm text-muted-foreground">
                  {filteredNodes.length} of {nodes.length} Nodes
                  {hasActiveFilters && ' (filtered)'}
                </span>
              </div>
              <NodeFilterPanel
                filters={filters}
                filterOptions={filterOptions}
                onUpdateFilter={updateFilter}
                onApplyPreset={applyPreset}
                onReset={resetFilters}
                hasActiveFilters={hasActiveFilters}
                activePreset={activePreset}
                presets={presets}
                resultCount={filteredNodes.length}
                totalCount={nodes.length}
              />
            </div>

            <PNodeGrid
                nodes={filteredNodes}
                onSelectNode={handleSelectNode}
                onCompareNode={handleCompareNode}
                selectedNodeId={selectedNode?.id}
              />
          </div>
        </div>

        {selectedNode && (
          <div className="fixed inset-0 lg:inset-auto lg:right-0 lg:top-14 lg:bottom-0 lg:w-[480px] shadow-2xl z-50 bg-background/95 backdrop-blur-sm lg:backdrop-blur-none">
            <PNodeDetail key={selectedNode.id} node={selectedNode} onClose={handleCloseDetail} />
          </div>
        )}

        {compareBase && compareNode && (
          <ComparisonModal
            nodeA={compareBase}
            nodeB={compareNode}
            isOpen
            onClose={() => {
              setCompareBase(null);
              setCompareNode(null);
            }}
          />
        )}
      </main>
    </div>
  );
};

export default Index;
