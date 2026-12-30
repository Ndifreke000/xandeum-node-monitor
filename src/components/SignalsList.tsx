import { AlertTriangle, Clock, Database, HeartPulse, RotateCcw, Wifi } from 'lucide-react';
import type { MaintenanceRisk, RiskIndicator } from '@/services/maintenance-risk';

const ICONS: Record<RiskIndicator['type'], typeof AlertTriangle> = {
  status: Wifi,
  uptime: RotateCcw,
  latency: Clock,
  storage: Database,
  health: HeartPulse,
};

export function SignalsList({ risk }: { risk: MaintenanceRisk }) {
  if (risk.indicators.length === 0) {
    return <p className="text-sm text-muted-foreground py-4 text-center">No warning signs</p>;
  }

  return (
    <div className="space-y-2">
      {risk.indicators.map((indicator) => {
        const Icon = ICONS[indicator.type];
        const isHigh = indicator.severity === 'high';
        const color = isHigh ? 'text-status-offline' : 'text-status-unstable';
        return (
          <div
            key={indicator.type}
            className={`flex items-center gap-3 p-2.5 rounded-md border ${
              isHigh ? 'bg-status-offline/5 border-status-offline/20' : 'bg-status-unstable/5 border-status-unstable/20'
            }`}
          >
            <Icon className={`h-4 w-4 shrink-0 ${color}`} />
            <p className="flex-1 min-w-0 text-sm">{indicator.description}</p>
            <span className={`text-xs font-medium uppercase ${color}`}>{indicator.severity}</span>
          </div>
        );
      })}
    </div>
  );
}
