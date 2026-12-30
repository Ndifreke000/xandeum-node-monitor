import { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Progress } from '@/components/ui/progress';
import { AlertTriangle, CheckCircle, Clock, Wrench } from 'lucide-react';
import type { PNode } from '@/types/pnode';
import { assessRisk, RiskLevel } from '@/services/maintenance-risk';

const LEVEL_COLORS: Record<RiskLevel, string> = {
  critical: 'bg-red-500',
  high: 'bg-orange-500',
  medium: 'bg-yellow-500',
  low: 'bg-green-500',
};

export function MaintenanceDashboard({ nodes }: { nodes: PNode[] }) {
  const risks = useMemo(
    () =>
      nodes
        .map((node) => ({ node, risk: assessRisk(node) }))
        .filter(({ risk }) => risk.indicators.length > 0)
        .sort((a, b) => b.risk.score - a.risk.score),
    [nodes],
  );
  const count = (level: RiskLevel) => risks.filter(({ risk }) => risk.level === level).length;

  const stats = [
    { label: 'Critical', value: count('critical'), icon: AlertTriangle, color: 'text-red-500' },
    { label: 'High', value: count('high'), icon: AlertTriangle, color: 'text-orange-500' },
    { label: 'Medium', value: count('medium'), icon: Clock, color: 'text-yellow-500' },
    { label: 'No findings', value: nodes.length - risks.length, icon: CheckCircle, color: 'text-green-500' },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        {stats.map(({ label, value, icon: Icon, color }) => (
          <Card key={label}>
            <CardContent className="p-3 md:p-4">
              <div className="flex items-center gap-2 mb-2">
                <Icon className={`h-4 w-4 ${color}`} />
                <span className="text-xs md:text-sm text-muted-foreground">{label}</span>
              </div>
              <div className={`text-xl md:text-2xl font-bold ${color}`}>{value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-sm md:text-base font-medium flex items-center gap-2">
            <Wrench className="h-4 w-4 md:h-5 md:w-5" />
            Nodes to look at
          </CardTitle>
          <CardDescription>
            The risk score adds points for each warning sign. It is not a forecast of when a node will fail.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {risks.length === 0 ? (
            <div className="text-center py-8">
              <CheckCircle className="h-12 w-12 mx-auto mb-2 text-green-500" />
              <p className="text-sm font-medium">No warning signs found</p>
            </div>
          ) : (
            <ScrollArea className="h-96 md:h-[600px]">
              <div className="space-y-3 pr-3">
                {risks.map(({ node, risk }) => (
                  <div
                    key={node.id}
                    className={`p-3 md:p-4 border rounded-lg space-y-3 ${risk.level === 'critical' ? 'border-red-500/50 bg-red-500/5' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 min-w-0">
                        <span className="font-mono text-xs md:text-sm font-medium">{node.ip}</span>
                        <Badge className={`${LEVEL_COLORS[risk.level]} text-white text-xs`}>{risk.level}</Badge>
                      </div>
                      <div className="text-right flex-shrink-0">
                        <div className="text-2xl font-bold">{risk.score}</div>
                        <div className="text-xs text-muted-foreground">risk score</div>
                      </div>
                    </div>
                    <Progress value={risk.score} className="h-2" />
                    <ul className="space-y-1">
                      {risk.indicators.map((indicator) => (
                        <li key={indicator.type} className="flex items-center gap-2 text-xs">
                          <Badge variant="outline" className="text-xs">{indicator.severity}</Badge>
                          <span className="text-muted-foreground">{indicator.description}</span>
                        </li>
                      ))}
                    </ul>
                    <ul className="pt-2 border-t list-disc pl-5 space-y-1 text-xs text-muted-foreground">
                      {risk.recommendations.map((text) => <li key={text}>{text}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
