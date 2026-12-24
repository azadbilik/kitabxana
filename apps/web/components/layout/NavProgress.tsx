'use client';

import { Suspense, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/** For a navigation started in code (router.push): shows the bar as a link's click would */
export const startNav = () => window.dispatchEvent(new Event('nav:start'));

/**
 * A thin bar along the top of the window while the next page loads. Pages come from the server
 * one at a time (links do not prefetch), so without it a click shows nothing until the page arrives.
 */
function Bar() {
  const pathname = usePathname();
  const search = useSearchParams();
  const [state, setState] = useState<'idle' | 'on' | 'done'>('idle');

  // The address changed: the page has arrived
  useEffect(() => {
    setState((s) => (s === 'on' ? 'done' : s));
  }, [pathname, search]);

  useEffect(() => {
    if (state === 'idle') return;
    // A click that led nowhere (a download, a cancelled load) must not leave the bar up
    const t = setTimeout(() => setState('idle'), state === 'done' ? 400 : 20000);
    return () => clearTimeout(t);
  }, [state]);

  useEffect(() => {
    const start = () => setState('on');
    const onClick = (e: MouseEvent) => {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
      const to = new URL(a.href, window.location.href);
      if (to.origin !== window.location.origin || to.pathname.startsWith('/api/')) return;
      if (to.pathname === window.location.pathname && to.search === window.location.search) return;
      start();
    };
    document.addEventListener('click', onClick);
    window.addEventListener('nav:start', start);
    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('nav:start', start);
    };
  }, []);

  return <div className="nav-progress" data-state={state} aria-hidden="true" />;
}

export function NavProgress() {
  // useSearchParams needs a boundary of its own, or it would make every page render in the browser
  return <Suspense fallback={null}><Bar /></Suspense>;
}
