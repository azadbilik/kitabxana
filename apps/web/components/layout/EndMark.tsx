'use client';

import { useEffect, useRef } from 'react';

const CLICKS = 7;

/** The ◆ that closes a text page. Decoration only, so it is hidden from screen readers and the keyboard */
export function EndMark() {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    let clicks = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const reset = () => {
      clicks = 0;
      el.textContent = '◆';
    };
    const onClick = () => {
      clicks += 1;
      if (clicks === CLICKS) el.textContent = 'Al Nomadi';
      clearTimeout(timer);
      timer = setTimeout(reset, clicks >= CLICKS ? 3000 : 1500);
    };
    el.addEventListener('click', onClick);
    return () => {
      clearTimeout(timer);
      el.removeEventListener('click', onClick);
    };
  }, []);

  return <span ref={ref} className="end-mark" aria-hidden="true">◆</span>;
}
