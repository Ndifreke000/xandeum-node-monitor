import { useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { GitBranch, Globe, HeartPulse, Coins, Zap } from 'lucide-react';
import type { PNode } from '@/types/pnode';
import { baseVersion, majorityVersion } from '@/services/suggestions';
import { ModeBadge } from './ModeBadge';

const plural = (n: number, word: string) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

export function NetworkInsights({ nodes }: { nodes: PNode[] }) {
  const cards = useMemo(() => {
    const share = (n: number) => `${Math.round((n / nodes.length) * 100)}%`;
    const lowHealth = nodes.filter((n) => n.health.total < 50).length;

    const countries = new Map<string, number>();
    for (const node of nodes) {
      if (node.geo) countries.set(node.geo.country, (countries.get(node.geo.country) ?? 0) + 1);
    }
    const top = [...countries].sort((a, b) => b[1] - a[1])[0];

    const version = majorityVersion(nodes);
    const onVersion = nodes.filter((n) => baseVersion(n.version) === version).length;
    const creditsKnown = nodes.some((n) => n.credits !== null);
    const earning = nodes.filter((n) => n.credits).length;

    return [
      {
        label: 'Low Health', icon: HeartPulse, color: 'text-green-500', box: 'bg-green-500/10 border-green-500/20',
        value: plural(lowHealth, 'node'), text: lowHealth === 1 ? 'has a health score below 50' : 'have a health score below 50',
      },
      {
        label: 'Top Country', icon: Globe, color: 'text-blue-500', box: 'bg-blue-500/10 border-blue-500/20',
        value: top?.[0] ?? 'Unknown', text: top ? `${plural(top[1], 'node')}, ${share(top[1])} of the network` : 'Locations are not available',
      },
      {
        label: 'Main Version', icon: GitBranch, color: 'text-purple-500', box: 'bg-purple-500/10 border-purple-500/20',
        value: version ?? 'Unknown', text: version ? `${plural(onVersion, 'node')}, ${share(onVersion)} of the network` : 'Versions are not available',
      },
      {
        label: 'Earning Credits', icon: Coins, color: 'text-orange-500', box: 'bg-orange-500/10 border-orange-500/20',
        value: creditsKnown ? plural(earning, 'node') : 'Unknown',
        text: creditsKnown ? `${share(earning)} of the network` : 'The credits service did not answer',
      },
    ];
  }, [nodes]);

  if (nodes.length === 0) return null;

  return (
    <Card className="border-2 border-primary/20 bg-gradient-to-br from-primary/5 to-background">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center justify-between text-base md:text-lg">
          <span className="flex items-center gap-2">
            <Zap className="h-5 w-5 text-primary" />
            Network Insights
          </span>
          <ModeBadge />
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map(({ label, icon: Icon, color, box, value, text }) => (
          <div key={label} className={`p-3 border rounded-lg ${box}`}>
            <div className="flex items-center gap-2 mb-2">
              <Icon className={`h-4 w-4 ${color}`} />
              <span className="text-xs font-medium text-muted-foreground">{label}</span>
            </div>
            <div className={`text-2xl font-bold ${color}`}>{value}</div>
            <p className="text-xs text-muted-foreground mt-1">{text}</p>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
