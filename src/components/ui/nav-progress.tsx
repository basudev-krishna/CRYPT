'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import { CenterSpinner } from './spinner';

/** Longest the bar may run before it gives up, so a failed navigation never leaves it stuck. */
const MAX_MS = 15_000;

/** True when a click on this anchor will be a client-side navigation to a different page or query. */
function isInternalNavigation(a: HTMLAnchorElement, e: MouseEvent): boolean {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  if (a.target && a.target !== '_self') return false;
  if (a.hasAttribute('download')) return false;
  const url = new URL(a.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  return url.pathname + url.search !== window.location.pathname + window.location.search;
}

/**
 * Thin bar at the top of the page that starts the moment a link is clicked or a GET form is
 * submitted, and finishes when the new route renders. Covers query-only changes (paging,
 * search), which have no loading.tsx skeleton.
 */
export function NavProgress() {
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const routeKey = `${pathname}?${search}`;
  const lastKey = useRef(routeKey);
  const [progress, setProgress] = useState<number | null>(null);
  const trickle = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const giveUp = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const stopTimers = useCallback(() => {
    clearInterval(trickle.current);
    clearTimeout(giveUp.current);
  }, []);

  const start = useCallback(() => {
    stopTimers();
    setProgress(10);
    trickle.current = setInterval(() => setProgress((p) => (p === null ? null : p + (90 - p) * 0.12)), 200);
    giveUp.current = setTimeout(() => {
      stopTimers();
      setProgress(null);
    }, MAX_MS);
  }, [stopTimers]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]');
      if (a instanceof HTMLAnchorElement && isInternalNavigation(a, e)) start();
    };
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target;
      if (!(form instanceof HTMLFormElement) || form.method.toLowerCase() !== 'get') return;
      if (new URL(form.action, window.location.href).origin === window.location.origin) start();
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('submit', onSubmit, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('submit', onSubmit, true);
      stopTimers();
    };
  }, [start, stopTimers]);

  // The new route has rendered: run the bar to the end, then hide it.
  useEffect(() => {
    if (lastKey.current === routeKey) return;
    lastKey.current = routeKey;
    stopTimers();
    setProgress((p) => (p === null ? null : 100));
    const hide = setTimeout(() => setProgress(null), 300);
    return () => clearTimeout(hide);
  }, [routeKey, stopTimers]);

  if (progress === null) return null;
  return (
    <>
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 z-[100] h-[3px]">
        <div
          className="h-full rounded-r-full bg-accent shadow-[0_0_10px_var(--color-accent)] transition-[width,opacity] duration-200 ease-out"
          style={{ width: `${progress}%`, opacity: progress >= 100 ? 0 : 1 }}
        />
      </div>
      {/* Shown only after a short wait, so instant navigations don't flash a spinner. */}
      {progress < 100 && progress > 20 ? <CenterSpinner /> : null}
    </>
  );
}
