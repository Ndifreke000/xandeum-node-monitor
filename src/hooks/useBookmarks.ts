import { useSyncExternalStore } from 'react';

// Watched nodes, kept in this browser and shared by every component.
const KEY = 'watched-nodes';
const listeners = new Set<() => void>();

function read(): ReadonlySet<string> {
  try {
    const stored = JSON.parse(localStorage.getItem(KEY) || '[]');
    return new Set(Array.isArray(stored) ? stored : []);
  } catch {
    return new Set();
  }
}

let watched: ReadonlySet<string> = read();

function toggle(nodeId: string) {
  const next = new Set(watched);
  if (!next.delete(nodeId)) next.add(nodeId);
  watched = next;
  localStorage.setItem(KEY, JSON.stringify([...next]));
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useBookmarks() {
  const nodes = useSyncExternalStore(subscribe, () => watched);
  return { watched: nodes, toggle, isWatched: (id: string) => nodes.has(id) };
}
