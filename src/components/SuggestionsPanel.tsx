import { useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, Lightbulb } from 'lucide-react';
import type { PNode } from '@/types/pnode';
import { suggestFor } from '@/services/suggestions';

const ORDER = { high: 0, medium: 1, low: 2 };
const COLORS = {
  high: 'border-red-500 text-red-500',
  medium: 'border-yellow-500 text-yellow-600 dark:text-yellow-400',
  low: 'border-blue-500 text-blue-500',
};
const MAX_SHOWN = 50;

/** Suggestions for one node, or for the whole network when `node` is left out. */
export function SuggestionsPanel({ nodes, node }: { nodes: PNode[]; node?: PNode }) {
  const suggestions = useMemo(() => {
    const addresses = new Map(nodes.map((n) => [n.id, n.ip]));
    return (node ? [node] : nodes)
      .flatMap((n) => suggestFor(n, nodes))
      // Advice about where to place a node repeats for everyone, so keep it for single nodes
      .filter((s) => node || !s.id.startsWith('region'))
      .sort((a, b) => ORDER[a.priority] - ORDER[b.priority])
      .map((s) => ({ ...s, address: addresses.get(s.nodeId) ?? node?.ip }));
  }, [nodes, node]);

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex flex-wrap items-center gap-2 text-base md:text-lg">
          <Lightbulb className="h-5 w-5 text-primary" />
          Suggestions
          <Badge variant="outline">{suggestions.length}</Badge>
        </CardTitle>
        <CardDescription>Fixed rules on status, storage, latency and version. No AI is used.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {suggestions.length === 0 && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CheckCircle className="h-4 w-4 text-green-500" />
            Nothing to change right now.
          </p>
        )}
        {suggestions.slice(0, MAX_SHOWN).map((s) => (
          <div key={s.id} className="p-3 border rounded-lg space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="outline" className={COLORS[s.priority]}>{s.priority}</Badge>
              <span className="font-medium text-sm">{s.title}</span>
              {!node && <span className="font-mono text-xs text-muted-foreground">{s.address}</span>}
            </div>
            <p className="text-sm text-muted-foreground">{s.reason}</p>
            <ul className="list-disc pl-5 text-xs text-muted-foreground space-y-0.5">
              {s.steps.map((step) => <li key={step}>{step}</li>)}
            </ul>
          </div>
        ))}
        {suggestions.length > MAX_SHOWN && (
          <p className="text-xs text-muted-foreground">Showing the first {MAX_SHOWN} of {suggestions.length}.</p>
        )}
      </CardContent>
    </Card>
  );
}
