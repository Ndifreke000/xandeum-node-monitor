import { useState, useEffect, useCallback } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { 
  Play, 
  Pause, 
  RotateCcw, 
  AlertTriangle,
  CheckCircle,
  XCircle,
  Network
} from 'lucide-react';
import type { PNode } from '@/types/pnode';
import { shortId } from '@/lib/format';
import { createSimulation, playRound, SimNode, SimRound } from '@/services/consensus-sim';

interface ConsensusSimulatorProps {
  nodes: PNode[];
}

export function ConsensusSimulator({ nodes }: ConsensusSimulatorProps) {
  const [isRunning, setIsRunning] = useState(false);
  const [simulationSpeed, setSimulationSpeed] = useState(1);
  const [failureRate, setFailureRate] = useState(0);
  const [showConnections, setShowConnections] = useState(true);
  const [history, setHistory] = useState<SimRound[]>([]);
  const [simulationNodes, setSimulationNodes] = useState<SimNode[]>([]);
  const currentRound = history[history.length - 1]?.round ?? 0;

  // Take twelve node names from the network. Refreshing the data does not restart it.
  const names = nodes.slice(0, 12).map((node) => shortId(node.id, 8)).sort().join('|');
  const reset = useCallback(() => {
    setIsRunning(false);
    setHistory([]);
    setSimulationNodes(names ? createSimulation(names.split('|')) : []);
  }, [names]);
  useEffect(reset, [reset]);

  useEffect(() => {
    if (!isRunning) return;
    const timer = setTimeout(() => {
      const { nodes: next, result } = playRound(simulationNodes, currentRound + 1, failureRate);
      setSimulationNodes(next);
      setHistory((previous) => [...previous, result].slice(-50));
    }, 2000 / simulationSpeed);
    return () => clearTimeout(timer);
  }, [isRunning, simulationNodes, currentRound, failureRate, simulationSpeed]);

  const getNodeColor = (node: SimNode) =>
    node.status === 'failed' ? '#ef4444' : node.isLeader ? '#3b82f6' : node.vote === false ? '#f59e0b' : '#10b981';

  const failed = simulationNodes.filter((n) => n.status === 'failed').length;
  const stats = {
    active: simulationNodes.length - failed,
    failed,
    total: simulationNodes.length,
    successRate: history.length > 0 ? (history.filter((r) => r.committed).length / history.length) * 100 : null,
  };

  if (nodes.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Network className="h-5 w-5" />
            Consensus Simulator
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Network className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>Waiting for network data...</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2">
            <Network className="h-5 w-5" />
            Consensus Simulator
            <Badge variant="outline" className="ml-2">
              Simulation
            </Badge>
          </CardTitle>
          <div className="flex items-center gap-2">
            <Button
              variant={isRunning ? "destructive" : "default"}
              size="sm"
              onClick={() => setIsRunning(!isRunning)}
              className="gap-2"
            >
              {isRunning ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
              {isRunning ? 'Pause' : 'Start'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={reset}
              className="gap-2"
            >
              <RotateCcw className="h-4 w-4" />
              Reset
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-3">
          <div className="bg-muted/50 rounded-lg p-2 md:p-3">
            <div className="text-[10px] md:text-xs text-muted-foreground mb-1">Round</div>
            <div className="text-xl md:text-2xl font-bold">{currentRound}</div>
          </div>
          <div className="bg-muted/50 rounded-lg p-2 md:p-3">
            <div className="text-[10px] md:text-xs text-muted-foreground mb-1">Active Nodes</div>
            <div className="text-xl md:text-2xl font-bold text-green-500">{stats.active}/{stats.total}</div>
          </div>
          <div className="bg-muted/50 rounded-lg p-2 md:p-3">
            <div className="text-[10px] md:text-xs text-muted-foreground mb-1">Failed Nodes</div>
            <div className="text-xl md:text-2xl font-bold text-red-500">{stats.failed}</div>
          </div>
          <div className="bg-muted/50 rounded-lg p-2 md:p-3">
            <div className="text-[10px] md:text-xs text-muted-foreground mb-1">Rounds Agreed</div>
            <div className="text-xl md:text-2xl font-bold text-blue-500">{stats.successRate === null ? '-' : `${stats.successRate.toFixed(0)}%`}</div>
          </div>
        </div>

        {/* Controls */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4 p-3 md:p-4 bg-muted/30 rounded-lg">
          <div className="space-y-2">
            <Label className="text-[10px] md:text-xs">Simulation Speed: {simulationSpeed}x</Label>
            <Slider
              value={[simulationSpeed]}
              onValueChange={([value]) => setSimulationSpeed(value)}
              min={0.5}
              max={3}
              step={0.5}
              className="w-full"
            />
          </div>
          <div className="space-y-2">
            <Label className="text-[10px] md:text-xs">Chance a node fails each round: {failureRate}%</Label>
            <Slider
              value={[failureRate]}
              onValueChange={([value]) => setFailureRate(value)}
              min={0}
              max={30}
              step={5}
              className="w-full"
            />
          </div>
          <div className="flex items-center justify-between">
            <Label htmlFor="connections" className="text-[10px] md:text-xs">Show Connections</Label>
            <Switch
              id="connections"
              checked={showConnections}
              onCheckedChange={setShowConnections}
            />
          </div>
        </div>

        {/* Visualization */}
        <div className="relative bg-black/5 dark:bg-white/5 rounded-lg overflow-hidden" style={{ height: '250px', minHeight: '250px' }}>
          <svg width="100%" height="100%" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid meet">
            {/* Connections */}
            {showConnections && simulationNodes.map(node => 
              node.connections.map(connId => {
                const targetNode = simulationNodes.find(n => n.id === connId);
                if (!targetNode || node.status === 'failed' || targetNode.status === 'failed') return null;
                
                return (
                  <line
                    key={`${node.id}-${connId}`}
                    x1={node.x}
                    y1={node.y}
                    x2={targetNode.x}
                    y2={targetNode.y}
                    stroke="currentColor"
                    strokeWidth="1"
                    opacity="0.2"
                    className="text-muted-foreground"
                  />
                );
              })
            )}

            {/* Nodes */}
            {simulationNodes.map(node => (
              <g key={node.id}>
                {/* Leader ring */}
                {node.isLeader && (
                  <circle
                    cx={node.x}
                    cy={node.y}
                    r="18"
                    fill="none"
                    stroke={getNodeColor(node)}
                    strokeWidth="2"
                    opacity="0.5"
                  >
                    <animate
                      attributeName="r"
                      from="18"
                      to="24"
                      dur="1s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      from="0.5"
                      to="0"
                      dur="1s"
                      repeatCount="indefinite"
                    />
                  </circle>
                )}

                {/* Node circle */}
                <circle
                  cx={node.x}
                  cy={node.y}
                  r="12"
                  fill={getNodeColor(node)}
                  stroke="white"
                  strokeWidth="2"
                  opacity={node.status === 'failed' ? 0.3 : 1}
                />

                {/* Node label */}
                <text
                  x={node.x}
                  y={node.y + 25}
                  textAnchor="middle"
                  className="text-[8px] fill-current"
                  opacity="0.7"
                >
                  {node.id}
                </text>
              </g>
            ))}
          </svg>

          {/* Legend */}
          <div className="absolute bottom-2 left-2 bg-background/90 backdrop-blur-sm rounded-lg p-1.5 md:p-2 text-[10px] md:text-xs space-y-0.5 md:space-y-1">
            <div className="flex items-center gap-1.5 md:gap-2">
              <div className="w-2 h-2 md:w-3 md:h-3 rounded-full bg-green-500 flex-shrink-0" />
              <span>Voted yes</span>
            </div>
            <div className="flex items-center gap-1.5 md:gap-2">
              <div className="w-2 h-2 md:w-3 md:h-3 rounded-full bg-blue-500 flex-shrink-0" />
              <span>Leader</span>
            </div>
            <div className="flex items-center gap-1.5 md:gap-2">
              <div className="w-2 h-2 md:w-3 md:h-3 rounded-full bg-yellow-500 flex-shrink-0" />
              <span>Voted no</span>
            </div>
            <div className="flex items-center gap-1.5 md:gap-2">
              <div className="w-2 h-2 md:w-3 md:h-3 rounded-full bg-red-500 flex-shrink-0" />
              <span>Failed</span>
            </div>
          </div>
        </div>

        {/* Recent Consensus Rounds */}
        <div className="space-y-2">
          <h4 className="text-xs md:text-sm font-medium">Recent Consensus Rounds</h4>
          <div className="space-y-1 max-h-32 overflow-y-auto">
            {history.slice(-10).reverse().map((round) => (
              <div
                key={round.round}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 p-2 bg-muted/30 rounded text-xs"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <Badge variant="outline" className="text-[10px] md:text-xs">
                    Round {round.round}
                  </Badge>
                  <span className="text-muted-foreground text-[10px] md:text-xs truncate">
                    Leader: {round.leader}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground text-[10px] md:text-xs">
                    {round.yes} yes, {round.needed} needed
                  </span>
                  {round.committed ? (
                    <CheckCircle className="h-3 w-3 md:h-4 md:w-4 text-green-500 flex-shrink-0" />
                  ) : (
                    <XCircle className="h-3 w-3 md:h-4 md:w-4 text-red-500 flex-shrink-0" />
                  )}
                </div>
              </div>
            ))}
            {history.length === 0 && (
              <div className="text-center py-4 text-muted-foreground text-[10px] md:text-xs">
                No consensus rounds yet. Click Start to begin simulation.
              </div>
            )}
          </div>
        </div>

        {/* Info */}
        <div className="bg-blue-500/10 border border-blue-500/20 rounded-lg p-2 md:p-3">
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-3 w-3 md:h-4 md:w-4 text-blue-500 mt-0.5 flex-shrink-0" />
            <div className="text-[10px] md:text-xs space-y-1">
              <p className="font-medium text-blue-500">How it works:</p>
              <p className="text-muted-foreground">
                A teaching model that runs only in your browser. It borrows twelve node names and does not talk to
                the network or copy Xandeum's own protocol. A leader proposes, every working node votes, and more than
                two thirds of all nodes must say yes. If they do not, another node leads the next round. A failed node
                comes back after two rounds.
              </p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
