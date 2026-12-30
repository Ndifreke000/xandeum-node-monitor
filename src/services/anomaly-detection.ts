import type { PNode } from '@/types/pnode';
import { averageKnown } from '@/lib/format';

export interface Anomaly {
  id: string;
  nodeId: string;
  type: 'latency_spike' | 'offline_pattern' | 'storage_anomaly' | 'performance_degradation';
  severity: 'low' | 'medium' | 'high' | 'critical';
  score: number; // 0-100
  timestamp: number;
  description: string;
  metrics: {
    current: number;
    baseline: number;
    deviation: number;
  };
  recommendation: string;
}

export interface AnomalyStats {
  totalAnomalies: number;
  criticalCount: number;
  highCount: number;
  mediumCount: number;
  lowCount: number;
  affectedNodes: number;
}

/** Average latency of the online nodes that could be measured. */
export function averageLatency(nodes: PNode[]): number | null {
  return averageKnown(nodes.filter(n => n.status === 'online').map(n => n.metrics.latency));
}

/** More than 2.5 times the network average, and slow enough to matter. */
export function isMuchSlower(latency: number, networkAverage: number | null): boolean {
  return networkAverage !== null && networkAverage > 0 && latency > networkAverage * 2.5 && latency > 100;
}

export class AnomalyDetectionService {
  /**
   * Detect anomalies across all nodes
   */
  detectAnomalies(nodes: PNode[]): Anomaly[] {
    const anomalies: Anomaly[] = [];

    // Calculate network baseline
    const networkBaseline = this.calculateNetworkBaseline(nodes);

    nodes.forEach(node => {
      // Latency spike detection
      const latencyAnomaly = this.detectLatencySpike(node, networkBaseline.avgLatency);
      if (latencyAnomaly) anomalies.push(latencyAnomaly);

      // Offline pattern detection
      const offlineAnomaly = this.detectOfflinePattern(node);
      if (offlineAnomaly) anomalies.push(offlineAnomaly);

      // Storage anomaly detection
      const storageAnomaly = this.detectStorageAnomaly(node);
      if (storageAnomaly) anomalies.push(storageAnomaly);

      // Performance degradation
      const perfAnomaly = this.detectPerformanceDegradation(node, networkBaseline);
      if (perfAnomaly) anomalies.push(perfAnomaly);
    });

    return anomalies;
  }

  /**
   * Calculate network baseline metrics
   */
  private calculateNetworkBaseline(nodes: PNode[]): {
    avgLatency: number;
    avgUptime: number;
    avgHealth: number;
  } {
    const onlineNodes = nodes.filter(n => n.status === 'online');
    if (onlineNodes.length === 0) {
      return { avgLatency: 0, avgUptime: 0, avgHealth: 0 };
    }

    const avgLatency = averageLatency(nodes) ?? 0;
    const avgUptime = onlineNodes.reduce((sum, n) => sum + n.metrics.uptime, 0) / onlineNodes.length;
    const avgHealth = onlineNodes.reduce((sum, n) => sum + n.health.total, 0) / onlineNodes.length;

    return { avgLatency, avgUptime, avgHealth };
  }

  /**
   * Detect latency spikes: more than 2.5 times the network average
   */
  private detectLatencySpike(node: PNode, networkAvgLatency: number): Anomaly | null {
    const latency = node.metrics.latency;

    if (latency !== null && isMuchSlower(latency, networkAvgLatency)) {
      const deviation = ((latency - networkAvgLatency) / networkAvgLatency) * 100;
      const ratio = latency / networkAvgLatency;
      const severity = ratio > 6 ? 'critical' : ratio > 4 ? 'high' : 'medium';
      const score = Math.min(100, Math.round((ratio / 6) * 100));

      return {
        id: `${node.id}-latency-${Date.now()}`,
        nodeId: node.id,
        type: 'latency_spike',
        severity,
        score,
        timestamp: Date.now(),
        description: `Latency spike detected: ${latency.toFixed(0)}ms (${deviation.toFixed(0)}% above baseline)`,
        metrics: {
          current: latency,
          baseline: networkAvgLatency,
          deviation
        },
        recommendation: severity === 'critical' 
          ? 'Check the network connection and the load on the node.'
          : 'Monitor closely. Consider restarting node if issue persists.'
      };
    }

    return null;
  }

  /**
   * Detect offline patterns (frequent disconnections)
   */
  private detectOfflinePattern(node: PNode): Anomaly | null {
    if (node.status === 'offline' || node.status === 'unstable') {
      const score = node.status === 'offline' ? 100 : 60;
      const severity = node.status === 'offline' ? 'critical' : 'high';

      return {
        id: `${node.id}-offline-${Date.now()}`,
        nodeId: node.id,
        type: 'offline_pattern',
        severity,
        score,
        timestamp: Date.now(),
        description: `Node is ${node.status}. Last seen ${new Date(node.metrics.lastSeen).toLocaleString()}`,
        metrics: {
          current: node.metrics.uptime,
          baseline: 100,
          deviation: 100 - node.metrics.uptime
        },
        recommendation: node.status === 'offline'
          ? 'Node is offline. Check system status and restart if necessary.'
          : 'Node is unstable. Investigate network issues or resource constraints.'
      };
    }

    return null;
  }

  /**
   * Detect storage anomalies
   */
  private detectStorageAnomaly(node: PNode): Anomaly | null {
    const usagePercent = node.storage.usagePercent;

    if (usagePercent > 90) {
      const severity = usagePercent > 95 ? 'critical' : 'high';
      const score = Math.round(usagePercent);

      return {
        id: `${node.id}-storage-${Date.now()}`,
        nodeId: node.id,
        type: 'storage_anomaly',
        severity,
        score,
        timestamp: Date.now(),
        description: `Storage usage critical: ${usagePercent.toFixed(1)}% full`,
        metrics: {
          current: usagePercent,
          baseline: 80,
          deviation: usagePercent - 80
        },
        recommendation: usagePercent > 95
          ? 'Storage is nearly full. Add capacity now.'
          : 'Storage usage high. Plan capacity expansion soon.'
      };
    }

    return null;
  }

  /**
   * Detect overall performance degradation
   */
  private detectPerformanceDegradation(node: PNode, baseline: { avgHealth: number }): Anomaly | null {
    const healthDrop = baseline.avgHealth - node.health.total;

    if (healthDrop > 30 && node.health.total < 60) {
      const severity = this.calculateSeverity(healthDrop);
      
      return {
        id: `${node.id}-perf-${Date.now()}`,
        nodeId: node.id,
        type: 'performance_degradation',
        severity,
        score: Math.round(healthDrop),
        timestamp: Date.now(),
        description: `Performance degraded: Health score ${node.health.total}/100 (${healthDrop.toFixed(0)} points below network average)`,
        metrics: {
          current: node.health.total,
          baseline: baseline.avgHealth,
          deviation: healthDrop
        },
        recommendation: 'Review node configuration and resource allocation. Consider maintenance window.'
      };
    }

    return null;
  }

  /**
   * Calculate severity based on deviation
   */
  private calculateSeverity(deviation: number): Anomaly['severity'] {
    if (deviation > 80) return 'critical';
    if (deviation > 50) return 'high';
    if (deviation > 25) return 'medium';
    return 'low';
  }

  /**
   * Get anomaly statistics
   */
  getAnomalyStats(anomalies: Anomaly[]): AnomalyStats {
    const affectedNodes = new Set(anomalies.map(a => a.nodeId)).size;

    return {
      totalAnomalies: anomalies.length,
      criticalCount: anomalies.filter(a => a.severity === 'critical').length,
      highCount: anomalies.filter(a => a.severity === 'high').length,
      mediumCount: anomalies.filter(a => a.severity === 'medium').length,
      lowCount: anomalies.filter(a => a.severity === 'low').length,
      affectedNodes
    };
  }
}

export const anomalyDetectionService = new AnomalyDetectionService();
