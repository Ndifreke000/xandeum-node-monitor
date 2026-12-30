import type { PNode } from '@/types/pnode';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { CopyButton } from '@/components/CopyButton';
import { formatCredits, formatDuration } from '@/lib/format';
import { formatDistanceToNow } from 'date-fns';

const STATUS_COLORS = { online: 'bg-green-600', unstable: 'bg-amber-600', offline: 'bg-red-600' };

export function NodeIdentity({ node }: { node: PNode }) {
  const facts = [
    ['Address', node.ip],
    ['Version', node.version ?? 'Unknown'],
    ['Location', node.geo ? `${node.geo.city}, ${node.geo.country}` : 'Unknown'],
    ['Last seen', formatDistanceToNow(new Date(node.metrics.lastSeen), { addSuffix: true })],
    ['Running for', formatDuration(node.metrics.uptimeSeconds)],
    ['Credits', node.credits === null ? 'Unknown' : `${formatCredits(node.credits)} (rank ${node.rank})`],
  ];

  return (
    <Card className="p-4 md:p-6 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Node Identity</h2>
        <Badge className={`${STATUS_COLORS[node.status]} text-white capitalize`}>{node.status}</Badge>
      </div>
      <div className="flex items-center gap-2 min-w-0">
        <code className="flex-1 min-w-0 px-3 py-2 bg-secondary/50 rounded font-mono text-xs md:text-sm truncate">{node.id}</code>
        <CopyButton text={node.id} />
      </div>
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {facts.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="font-mono text-sm break-words">{value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}
