import { PNode } from '@/types/pnode';
import {
    Dialog,
    DialogContent,
    DialogHeader,
    DialogTitle,
    DialogDescription,
} from "@/components/ui/dialog";
import { Badge } from '@/components/ui/badge';
import { Trophy, Activity, Database, Zap, ShieldCheck, CheckCircle2, Award } from 'lucide-react';
import { formatBytes, formatCredits, formatLatency } from '@/lib/format';
import { calculateHealthScore, getScoreColor } from '@/services/health-score';

interface ComparisonModalProps {
    nodeA: PNode;
    nodeB: PNode | null;
    isOpen: boolean;
    onClose: () => void;
}

export function ComparisonModal({ nodeA, nodeB, isOpen, onClose }: ComparisonModalProps) {
    if (!nodeB) return null;

    // Calculate health scores
    const scoreA = calculateHealthScore(nodeA);
    const scoreB = calculateHealthScore(nodeB);

    const compareMetric = (valA: number, valB: number, higherIsBetter = true) => {
        if (valA === valB) return 'neutral';
        if (higherIsBetter) {
            return valA > valB ? 'A' : 'B';
        } else {
            return valA < valB ? 'A' : 'B';
        }
    };

    const winnerColor = (winner: string, current: 'A' | 'B') => {
        if (winner === 'neutral') return 'text-muted-foreground';
        return winner === current ? 'text-emerald-500 font-bold' : 'text-muted-foreground/60';
    };

    const healthScoreWinner = compareMetric(scoreA.overall, scoreB.overall);
    const healthWinner = compareMetric(nodeA.health.total, nodeB.health.total);
    const uptimeWinner = compareMetric(nodeA.metrics.uptime, nodeB.metrics.uptime);
    const latencyWinner = nodeA.metrics.latency === null || nodeB.metrics.latency === null
        ? 'neutral'
        : compareMetric(nodeA.metrics.latency, nodeB.metrics.latency, false);
    const storageWinner = compareMetric(nodeA.storage.committed, nodeB.storage.committed);
    const rewardsWinner = compareMetric(nodeA.credits ?? 0, nodeB.credits ?? 0);

    // Count wins
    const winsA = [healthScoreWinner, healthWinner, uptimeWinner, latencyWinner, storageWinner, rewardsWinner].filter(w => w === 'A').length;
    const winsB = [healthScoreWinner, healthWinner, uptimeWinner, latencyWinner, storageWinner, rewardsWinner].filter(w => w === 'B').length;
    const overallWinner = winsA > winsB ? 'A' : winsB > winsA ? 'B' : 'neutral';

    const score = ({ overall, grade }: typeof scoreA) => (
        <><span className={getScoreColor(overall)}>{overall}</span> <span className="text-sm">{grade}</span></>
    );
    const rows = [
        { label: 'Health Score', icon: Award, winner: healthScoreWinner, a: score(scoreA), b: score(scoreB) },
        { label: 'Basic Health', icon: ShieldCheck, winner: healthWinner, a: nodeA.health.total, b: nodeB.health.total },
        { label: 'Uptime', icon: Activity, winner: uptimeWinner, a: `${nodeA.metrics.uptime.toFixed(1)}%`, b: `${nodeB.metrics.uptime.toFixed(1)}%` },
        { label: 'Latency', icon: Zap, winner: latencyWinner, a: formatLatency(nodeA.metrics.latency), b: formatLatency(nodeB.metrics.latency) },
        { label: 'Committed', icon: Database, winner: storageWinner, a: formatBytes(nodeA.storage.committed), b: formatBytes(nodeB.storage.committed) },
        { label: 'Credits', icon: Trophy, winner: rewardsWinner, a: formatCredits(nodeA.credits), b: formatCredits(nodeB.credits) },
    ];

    const WinnerBadge = ({ winner, current }: { winner: string, current: 'A' | 'B' }) => {
        if (winner === current) {
            return (
                <div className="flex items-center gap-1 text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded-full animate-in fade-in zoom-in duration-500">
                    <CheckCircle2 className="h-3 w-3" />
                    WINNER
                </div>
            );
        }
        return null;
    };

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-4xl bg-background/95 backdrop-blur-xl border-border/50 shadow-2xl max-h-[95vh] overflow-y-auto">
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-emerald-500" />

                <DialogHeader>
                    <DialogTitle className="text-lg sm:text-2xl font-black tracking-tighter flex flex-wrap items-center gap-2 pr-6">
                        <Activity className="h-6 w-6 text-blue-500" />
                        COMPARE NODES
                        {overallWinner !== 'neutral' && (
                            <Badge className="ml-auto gap-1 bg-emerald-500">
                                <Award className="h-3 w-3" />
                                Node {overallWinner} Wins ({overallWinner === 'A' ? winsA : winsB}/6)
                            </Badge>
                        )}
                    </DialogTitle>
                    <DialogDescription className="font-medium">
                        Side-by-side performance comparison of two pNodes on the Xandeum network
                    </DialogDescription>
                </DialogHeader>

                <div className="mt-2">
                    <div className="grid grid-cols-2 sm:grid-cols-[10rem_1fr_1fr] gap-2 sm:gap-4 pb-3">
                        <div className="hidden sm:block" />
                        {([['A', nodeA], ['B', nodeB]] as const).map(([label, node]) => (
                            <div key={label} className={`min-w-0 text-center rounded-xl p-2 ${overallWinner === label ? 'bg-emerald-500/10' : 'bg-secondary/30'}`}>
                                <Badge variant="outline" className="bg-background/50">NODE {label}</Badge>
                                <div className="font-bold text-xs sm:text-lg mt-1 break-all">{node.ip}</div>
                                <div className="font-mono text-[10px] truncate text-muted-foreground">{node.id}</div>
                            </div>
                        ))}
                    </div>
                    {rows.map(({ label, icon: Icon, winner, a, b }) => (
                        <div key={label} className="grid grid-cols-2 sm:grid-cols-[10rem_1fr_1fr] gap-x-2 sm:gap-x-4 items-center py-2 border-t border-border/50">
                            <div className="col-span-2 sm:col-span-1 flex items-center justify-center sm:justify-start gap-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                <Icon className="h-4 w-4 flex-shrink-0" /> {label}
                            </div>
                            {([['A', a], ['B', b]] as const).map(([current, value]) => (
                                <div key={current} className="flex flex-col items-center gap-1 text-center">
                                    <div className={`text-lg sm:text-2xl font-bold ${winnerColor(winner, current)}`}>{value}</div>
                                    <WinnerBadge winner={winner} current={current} />
                                </div>
                            ))}
                        </div>
                    ))}
                </div>

                <div className="mt-2 p-4 bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-white/10 rounded-2xl relative overflow-hidden group">
                    <div className="absolute top-0 left-0 w-1 h-full bg-blue-500" />
                    <p className="text-sm text-muted-foreground leading-relaxed">
                        <span className="font-semibold text-blue-500 mr-2">Result:</span>
                        {overallWinner === 'neutral'
                            ? `Neither node leads. Each wins ${winsA} of the 6 categories.`
                            : `Node ${overallWinner} leads, with ${Math.max(winsA, winsB)} of the 6 categories against ${Math.min(winsA, winsB)}.`}
                        {nodeA.metrics.latency === null || nodeB.metrics.latency === null
                            ? ' Latency is not compared, because it is unknown for at least one node.'
                            : ''}
                    </p>
                </div>
            </DialogContent>
        </Dialog>
    );
}
