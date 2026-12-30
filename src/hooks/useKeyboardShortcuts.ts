import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from './use-toast';
import { useNetwork } from './useNetwork';

// Press G, then one of these
const PAGES: Record<string, string> = { h: '/', i: '/nodes/inspector', a: '/advanced', n: '/intelligence' };

/** Mounted once, in App. Search (Ctrl or Cmd + K) lives in CommandMenu. */
export function useKeyboardShortcuts() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { refetch } = useNetwork();

  useEffect(() => {
    let goUntil = 0;

    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement;
      if (target.closest('input, textarea, select, [contenteditable], [role="menu"], [role="listbox"]')) return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const key = event.key.toLowerCase();
      if (Date.now() < goUntil && PAGES[key]) {
        goUntil = 0;
        navigate(PAGES[key]);
      } else if (key === 'g') {
        goUntil = Date.now() + 2000;
      } else if (key === 'r') {
        void refetch();
        toast({ title: 'Refreshing' });
      } else if (key === '?') {
        toast({
          title: 'Keyboard shortcuts',
          description:
            'Ctrl or Cmd + K: search. R: refresh. G then H: dashboard, I: inspector, A: advanced, N: intelligence.',
          duration: 8000,
        });
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [navigate, toast, refetch]);
}
