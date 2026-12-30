import { useMemo } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Header } from '@/components/Header';
import { AlertsPanel } from '@/components/AlertsPanel';
import { ConsensusSimulator } from '@/components/ConsensusSimulator';
import { NetworkSLAPanel } from '@/components/NetworkSLAPanel';
import { SuggestionsPanel } from '@/components/SuggestionsPanel';
import { EmptyState } from '@/components/EmptyState';
import { useNetwork } from '@/hooks/useNetwork';
import { calculateSLA, summariseSLA } from '@/services/sla';
import { ArrowLeft, Shield, Bell, Lightbulb, TrendingUp, CheckCircle, AlertTriangle, Network, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function AdvancedFeatures() {
  const navigate = useNavigate();
  const { nodes, isLoading } = useNetwork();
  const sla = useMemo(() => summariseSLA(nodes.map((node) => calculateSLA(node))), [nodes]);

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <div className="w-full px-3 md:px-6 py-4 pb-0">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate('/')}
          className="gap-2 -ml-2"
        >
          <ArrowLeft className="h-4 w-4" />
          <span className="hidden sm:inline">Back to Dashboard</span>
          <span className="sm:hidden">Back</span>
        </Button>
      </div>

      <main className="flex-1 w-full px-3 md:px-6 py-4 md:py-6 space-y-4 md:space-y-6">
        {/* Hero Section */}
        <Card className="border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-background">
          <div className="p-4 md:p-6">
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Zap className="h-6 w-6 text-primary" />
                  <h1 className="text-2xl md:text-3xl font-bold tracking-tight">Advanced Features</h1>
                </div>
                <p className="text-sm md:text-base text-muted-foreground">
                  Uptime and latency targets, alerts, suggestions, and a consensus simulator
                </p>
              </div>
            </div>

            {/* Quick Stats */}
            {isLoading ? (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[...Array(4)].map((_, i) => (
                  <div key={i} className="h-20 bg-muted/50 rounded-lg animate-pulse" />
                ))}
              </div>
            ) : (
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                <div className="p-3 bg-background/50 rounded-lg border">
                  <div className="flex items-center gap-2 mb-1">
                    <Shield className="h-4 w-4 text-blue-500" />
                    <span className="text-xs text-muted-foreground">Total Nodes</span>
                  </div>
                  <div className="text-2xl font-bold">{nodes.length}</div>
                </div>

                <div className="p-3 bg-background/50 rounded-lg border">
                  <div className="flex items-center gap-2 mb-1">
                    <CheckCircle className="h-4 w-4 text-green-500" />
                    <span className="text-xs text-muted-foreground">Targets Met</span>
                  </div>
                  <div className="text-2xl font-bold text-green-500">
                    {sla.met}
                  </div>
                </div>

                <div className="p-3 bg-background/50 rounded-lg border">
                  <div className="flex items-center gap-2 mb-1">
                    <AlertTriangle className="h-4 w-4 text-yellow-500" />
                    <span className="text-xs text-muted-foreground">Warnings</span>
                  </div>
                  <div className="text-2xl font-bold text-yellow-500">
                    {sla.warning}
                  </div>
                </div>

                <div className="p-3 bg-background/50 rounded-lg border">
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingUp className="h-4 w-4 text-purple-500" />
                    <span className="text-xs text-muted-foreground">Share Met</span>
                  </div>
                  <div className="text-2xl font-bold text-purple-500">
                    {sla.metPercent.toFixed(1)}%
                  </div>
                </div>
              </div>
            )}
          </div>
        </Card>

        {isLoading && nodes.length === 0 ? (
          <EmptyState
            icon={<Zap className="h-12 w-12 text-muted-foreground" />}
            title="Loading..."
            description="Asking the network for its nodes."
            isLoading={true}
          />
        ) : (
          <Tabs defaultValue="alerts" className="w-full">
            <TabsList className="grid w-full h-auto grid-cols-2 md:grid-cols-4 gap-1">
              <TabsTrigger value="alerts" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm">
                <Bell className="h-3 w-3 md:h-4 md:w-4" />
                Alerts
              </TabsTrigger>
              <TabsTrigger value="sla" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm">
                <Shield className="h-3 w-3 md:h-4 md:w-4" />
                Targets
              </TabsTrigger>
              <TabsTrigger value="suggestions" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm">
                <Lightbulb className="h-3 w-3 md:h-4 md:w-4" />
                Suggestions
              </TabsTrigger>
              <TabsTrigger value="consensus" className="flex items-center gap-1 md:gap-2 text-xs md:text-sm">
                <Network className="h-3 w-3 md:h-4 md:w-4" />
                Consensus
              </TabsTrigger>
            </TabsList>

            <TabsContent value="alerts">
              <AlertsPanel />
            </TabsContent>

            <TabsContent value="sla">
              <NetworkSLAPanel nodes={nodes} />
            </TabsContent>

            <TabsContent value="suggestions">
              <SuggestionsPanel nodes={nodes} />
            </TabsContent>

            <TabsContent value="consensus">
              <ConsensusSimulator nodes={nodes} />
            </TabsContent>
          </Tabs>
        )}
      </main>
    </div>
  );
}
