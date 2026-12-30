export function formatBytes(bytes: number): string {
  if (!bytes || bytes < 1) return '0 B';
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.min(sizes.length - 1, Math.floor(Math.log(bytes) / Math.log(1024)));
  return `${parseFloat((bytes / 1024 ** i).toFixed(2))} ${sizes[i]}`;
}

export const formatLatency = (ms: number | null | undefined) =>
  ms == null ? 'Unknown' : `${Math.round(ms)}ms`;

export function formatDuration(seconds: number): string {
  if (seconds <= 0) return 'Unknown';
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  if (seconds < 86400) return `${(seconds / 3600).toFixed(1)} hours`;
  return `${(seconds / 86400).toFixed(1)} days`;
}

/** Mean of the values that are known, or null when none are. */
export function averageKnown(values: Array<number | null | undefined>): number | null {
  const known = values.filter((v): v is number => v != null);
  return known.length ? known.reduce((a, b) => a + b, 0) / known.length : null;
}

export const formatCredits = (credits: number | null) => credits?.toLocaleString() ?? 'Unknown';

/** Node keys are 44 characters long. Show the start. */
export const shortId = (id: string, length = 12) => (id.length <= 14 ? id : `${id.slice(0, length)}...`);
