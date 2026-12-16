'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/** Outlives the layout, which a change of language draws anew */
let lastPath: string | null = null;

/**
 * What a full page load does for a screen reader and the router doesn't, when a link is followed:
 * - <html> belongs to the root layout, which stays as it was when the language is switched: its
 *   `lang` follows the page here, or Russian would be read by an English voice;
 * - focus that went with the old page's link moves to the new page's content, past the header,
 *   instead of falling back to the top of the document. Focus that has a place (a menu link still
 *   there, the search field, a poem's title after ← →) is left alone.
 */
export function PageChange({ locale }: { locale: string }) {
  const pathname = usePathname();

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  useEffect(() => {
    const moved = lastPath !== null && lastPath !== pathname;
    lastPath = pathname;
    if (!moved) return;
    const active = document.activeElement;
    if (!active || active === document.body) document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname]);

  return null;
}
