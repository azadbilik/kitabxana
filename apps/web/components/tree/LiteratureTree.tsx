'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import { useAccount } from '@/components/account/AccountProvider';
import { accountFetch } from '@/lib/account';
import { localePath } from '@/lib/i18n';
import { contributePath } from '@/lib/contribute';
import { azAttrs, scriptAttrs } from '@/lib/script';
import { useLoadMarks, useMarks } from '@/lib/library';
import type { LeafOut, TreeLayout } from '@/lib/tree-layout';
import { startNav } from '@/components/layout/NavProgress';

export interface TreeLeaf extends Omit<LeafOut, 'label'> {
  /** A name the site does not have yet */
  missing: boolean;
  /** Drawn as a pomegranate */
  fruit: boolean;
  id?: string;
  slug?: string;
  name: string;
  years: string;
  works: number;
  /** What is still missing of the author, or a missing author's key work */
  note?: string;
  era: string;
  /** The bough it is drawn on, and the kind of writing (or line) named with it */
  bough: string;
  kind: string;
  label?: { x: number; y: number; anchor: 'start' | 'end' | 'middle'; text: string };
}

export interface TreeEra {
  key: string;
  when: string;
  title: string;
  gist: string;
  /** Its growth ring, counted from the trunk; none for the lines that run beside the eras */
  ring?: number;
  authors: number;
  missing: number;
  /** Leaves by index into the tree's leaves */
  branches: { key: string; name: string; leaves: number[] }[];
}

export interface TreeThreadStop {
  id: string;
  kind: 'work' | 'book';
  href: string;
  title: string;
  author: string;
  authorSlug: string;
  /** The date as shown: «1536», «XIV əsr», «~1920» */
  when: string;
  note?: string;
}

export interface TreeThread {
  key: string;
  title: string;
  gist: string;
  stops: TreeThreadStop[];
}

type Progress = Record<string, { done: number; reading: number }>;
type Wood = Omit<TreeLayout, 'leaves' | 'boughs'>;
type Bough = TreeLayout['boughs'][number] & { name: string };

const RAD = Math.PI / 180;

/** A name as typed without its diacritics, for finding it */
const FOLD: Record<string, string> = { ə: 'e', ı: 'i', i̇: 'i', ö: 'o', ü: 'u', ş: 's', ç: 'c', ğ: 'g', ё: 'е' };
const fold = (s: string) => s.toLocaleLowerCase('az').replace(/i̇|[əıöüşçğё]/g, (c) => FOLD[c]).replace(/[’'`\-]/g, '');

/** The reader asked for no motion, in the system or on /accessibility */
const calm = () => document.documentElement.dataset.motion === 'reduce' || window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function Tick() {
  return <svg className="lt-tick" viewBox="0 0 16 16" aria-hidden="true"><path d="M3.5 8.5l3 3 6-6.5" /></svg>;
}

/** A smooth line through the points, in order (Catmull-Rom, as cubic curves) */
function through(p: { x: number; y: number }[]) {
  let d = `M${p[0].x} ${p[0].y}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], e = p[Math.min(p.length - 1, i + 2)];
    const r = (n: number) => Math.round(n * 10) / 10;
    d += `C${r(b.x + (c.x - a.x) / 6)} ${r(b.y + (c.y - a.y) / 6)} ${r(c.x - (e.x - b.x) / 6)} ${r(c.y - (e.y - b.y) / 6)} ${c.x} ${c.y}`;
  }
  return d;
}

export function LiteratureTree({
  wood, boughs, kinds, leaves, eras, threads,
}: {
  wood: Wood;
  /** The boughs named on the drawing */
  boughs: Bough[];
  kinds: Record<string, string>;
  leaves: TreeLeaf[];
  eras: TreeEra[];
  threads: TreeThread[];
}) {
  const t = useTranslations('tree');
  const ta = useTranslations('authors');
  const locale = useLocale();
  const router = useRouter();
  const { status, requireSignIn } = useAccount();
  const signedIn = status === 'signed-in';
  const [progress, setProgress] = useState<Progress | null>(null);
  /** The leaf under the pointer, and whether a finger put it there */
  const [tip, setTip] = useState<number | null>(null);
  const [touch, setTouch] = useState(false);
  const [bough, setBough] = useState<string | null>(null);
  const [threadKey, setThreadKey] = useState<string | null>(null);
  /** What the reader typed to find an author on the tree */
  const [query, setQuery] = useState('');
  /** The era picked, and the one the pointer is on in the strip of eras */
  const [eraKey, setEraKey] = useState<string | null>(null);
  const [eraPeek, setEraPeek] = useState<string | null>(null);
  /** The leaf whose page is being opened */
  const [going, setGoing] = useState<number | null>(null);
  const picks = useRef<HTMLDivElement>(null);
  /** Which side of the leaf its card opens on, so that it stays inside the window */
  const [side, setSide] = useState<'l' | 'c' | 'r'>('c');
  const svg = useRef<SVGSVGElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  /** The picture pans (a phone): the keyboard must be able to reach and move it */
  const [pans, setPans] = useState(false);

  // On a phone the tree is wider than the screen and pans sideways: start at the trunk
  useEffect(() => {
    const el = stage.current;
    if (!el || el.scrollWidth <= el.clientWidth) return;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    setPans(true);
  }, []);

  const marks = useMarks();
  useLoadMarks(signedIn, useMemo(() => {
    const stops = threads.flatMap((th) => th.stops);
    return {
      workIds: stops.filter((s) => s.kind === 'work').map((s) => s.id),
      collectionIds: stops.filter((s) => s.kind === 'book').map((s) => s.id),
    };
  }, [threads]));
  const stopState = (s: TreeThreadStop) => {
    const st = s.kind === 'work' ? marks.works[s.id]?.status : marks.books[s.id]?.status;
    return st === 'DONE' ? 'done' : st === 'READING' ? 'reading' : null;
  };

  // #thread-<key> opens a thread
  useEffect(() => {
    const fromHash = () => {
      const m = window.location.hash.match(/^#thread-(.+)$/);
      if (m && threads.some((th) => th.key === m[1])) setThreadKey(m[1]);
    };
    fromHash();
    window.addEventListener('hashchange', fromHash);
    return () => window.removeEventListener('hashchange', fromHash);
  }, [threads]);
  const pickThread = (key: string | null) => {
    setThreadKey(key);
    setQuery('');
    setEraKey(null);
    // The line is drawn in the picture above: bring as much of it into view as fits over the threads' names
    if (key) picks.current?.scrollIntoView({ block: 'end', behavior: calm() ? 'auto' : 'smooth' });
    history.replaceState(null, '', key ? `#thread-${key}` : window.location.pathname + window.location.search);
  };

  useEffect(() => {
    if (!signedIn) {
      setProgress(null);
      return;
    }
    let live = true;
    accountFetch<Progress>('/me/map').then((p) => live && setProgress(p)).catch(() => {});
    return () => {
      live = false;
    };
  }, [signedIn]);

  // Grouped by hand: Node's and the browser's ICU disagree on az/ru separators, which breaks hydration
  const fmt = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, locale === 'en' ? ',' : '\u00a0');
  const readOf = (l: TreeLeaf) => (l.id && progress?.[l.id] ? Math.min(progress[l.id].done, l.works) : 0);

  const totals = useMemo(() => {
    let authors = 0, works = 0, read = 0;
    for (const l of leaves) {
      if (l.missing) continue;
      authors++;
      works += l.works;
      if (l.id && progress?.[l.id]) read += Math.min(progress[l.id].done, l.works);
    }
    return { authors, works, read };
  }, [leaves, progress]);

  const thread = threads.find((th) => th.key === threadKey) ?? null;
  const bySlug = useMemo(() => new Map(leaves.flatMap((l, i) => (l.slug ? [[l.slug, i] as const] : []))), [leaves]);
  /** The thread's way through the tree: its authors' leaves, in the order of its stops */
  const way = useMemo(() => {
    const at: number[] = [];
    for (const s of thread?.stops ?? []) {
      const i = bySlug.get(s.authorSlug);
      if (i != null && at[at.length - 1] !== i) at.push(i);
    }
    return at;
  }, [thread, bySlug]);

  /**
   * Where "suggest a source" for a missing name leads: the contribute form, on the fitting tab.
   * A «Title» on its own wants a work, any other missing name an author.
   */
  const hrefOf = (l: TreeLeaf) => l.missing
    ? contributePath(locale, { kind: /^«.+»$/.test(l.name) ? 'work' : 'author' })
    : localePath(locale, `/authors/${l.slug}`);

  // ── the pointer finds the nearest leaf, so a narrow leaf (or a phone's finger) need not hit it exactly ──
  const nearest = (e: PointerEvent) => {
    const box = svg.current!.getBoundingClientRect();
    const k = wood.w / box.width;
    const x = (e.clientX - box.left) * k, y = (e.clientY - box.top) * k;
    let best: number | null = null, bestD = Infinity;
    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i];
      const d = Math.hypot(l.x - x, l.y - y);
      if (d < bestD && d < Math.max(l.size * 0.8, 14 * k)) { bestD = d; best = i; }
    }
    return best;
  };
  const onMove = (e: PointerEvent) => {
    setTouch(e.pointerType !== 'mouse');
    setTip(nearest(e));
    const at = e.clientX / window.innerWidth;
    setSide(at < 0.3 ? 'l' : at > 0.7 ? 'r' : 'c');
  };

  /** Leaves whose name holds what was typed, whatever the diacritics («nesimi» finds Nəsimi) */
  const found = useMemo(() => {
    const q = fold(query.trim());
    if (q.length < 2) return null;
    return leaves.flatMap((l, i) => (fold(l.name).includes(q) ? [i] : []));
  }, [query, leaves]);
  // On a phone the first leaf found may be off to the side: pan to it
  useEffect(() => {
    const el = stage.current;
    if (!found?.length || !el || el.scrollWidth <= el.clientWidth) return;
    const x = (leaves[found[0]].x / wood.w) * el.scrollWidth - el.clientWidth / 2;
    el.scrollTo({ left: x, behavior: calm() ? 'auto' : 'smooth' });
  }, [found, leaves, wood.w]);

  const dim = found ? new Set(found) : thread ? new Set(way) : null;
  /** Leaves named on the picture for now: a thread's authors, or the few a search found */
  const called = found ? (found.length <= 14 ? found : []) : way;
  /** Their names go to the right of the leaf, or to its left or above where the right is taken */
  const calledAt = useMemo(() => {
    const boxes: number[][] = [];
    const out: { i: number; x: number; y: number; anchor: 'start' | 'end' | 'middle' }[] = [];
    for (const i of called) {
      const l = leaves[i];
      if (l.label) continue;
      const w = l.name.length * 6.6, gap = l.size * 0.5 + 4;
      const tries = [
        { x: l.x + gap, y: l.y + 4, anchor: 'start' as const, box: [l.x + gap, l.y - 8, l.x + gap + w, l.y + 6] },
        { x: l.x - gap, y: l.y + 4, anchor: 'end' as const, box: [l.x - gap - w, l.y - 8, l.x - gap, l.y + 6] },
        { x: l.x, y: l.y - gap - 2, anchor: 'middle' as const, box: [l.x - w / 2, l.y - gap - 14, l.x + w / 2, l.y - gap] },
      ];
      const fit = tries.find((c) => c.box[2] < wood.w && c.box[0] > 0 && !boxes.some((o) => c.box[0] < o[2] && c.box[2] > o[0] && c.box[1] < o[3] && c.box[3] > o[1])) ?? tries[0];
      boxes.push(fit.box);
      out.push({ i, x: fit.x, y: fit.y, anchor: fit.anchor });
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [found, way, leaves]);
  const era = eras.find((e) => e.key === (eraPeek ?? eraKey)) ?? null;
  // An era lights the leaves drawn in its ring; a line beside the eras lights its own leaves
  const off = (l: TreeLeaf, i: number) => (dim ? !dim.has(i) : era ? (era.ring != null ? l.ring !== era.ring : l.era !== era.key) : bough ? l.bough !== bough : false);
  const open = (i: number) => {
    setGoing(i);
    startNav();
    router.push(hrefOf(leaves[i]));
  };
  const arcEnd = (r: number, a: number) => `${(wood.cx + r * Math.cos(a * RAD)).toFixed(1)} ${(wood.cy - r * Math.sin(a * RAD)).toFixed(1)}`;

  // The drawing is rebuilt only when what it shows changes, not on every move of the pointer
  const drawing = useMemo(() => (
    <>
      {era?.ring != null && !dim && (() => {
        // The era's ring, from the trunk side of it to the tip side
        const k = era.ring, r0 = k ? wood.rings[k - 1].r : wood.r0, r1 = k < wood.rings.length ? wood.rings[k].r : wood.r1;
        return (
          <path className="lt-band" d={`M${arcEnd(r1, wood.span[0])}A${r1} ${r1} 0 1 1 ${arcEnd(r1, wood.span[1])}L${arcEnd(r0, wood.span[1])}A${r0} ${r0} 0 1 0 ${arcEnd(r0, wood.span[0])}Z`} />
        );
      })()}
      <g className="lt-rings">
        {wood.rings.map((r, ri) => {
          const [x, y] = arcEnd(r.r, wood.span[0] + 6).split(' ');
          return (
            <g key={r.year} className={era?.ring != null && !dim && (ri === era.ring || ri === era.ring - 1) ? 'on' : undefined}>
              <path d={`M${arcEnd(r.r, wood.span[0])}A${r.r} ${r.r} 0 1 1 ${arcEnd(r.r, wood.span[1])}`} />
              <text x={x} y={y} dy="12" textAnchor="middle">{r.year}</text>
            </g>
          );
        })}
      </g>
      <g className="lt-wood" clipPath="url(#lt-grow)">
        {wood.twigs.map((tw) => <path key={tw.w} className="lt-twig" d={tw.d} strokeWidth={tw.w} />)}
        <path d={wood.roots} />
        <path d={wood.limbs} />
        <path className="lt-bark" d={wood.bark} />
      </g>
      <g className="lt-leaves">
        {leaves.map((l, i) => {
          const read = l.id ? progress?.[l.id] : undefined;
          const state = read?.done ? ' rd' : read?.reading ? ' rg' : '';
          const cls = `r${l.ring}${state}${off(l, i) ? ' off' : dim ? ' hit' : ''}`;
          return l.fruit ? (
            <g key={i} className={`nar ${cls}`} transform={`translate(${l.x} ${l.y}) scale(${l.size})`}>
              <use href="#lt-leaf" className="nar-leaf" transform="translate(.1 -.86) rotate(-38) scale(1.25)" />
              <use href="#lt-nar" />
            </g>
          ) : (
            <use key={i} href="#lt-leaf"
              className={`lf t${l.tone}${l.missing ? ' ms' : l.works ? '' : ' em'} ${cls}`}
              transform={`translate(${l.x} ${l.y}) rotate(${l.rot}) scale(${l.size}) translate(-.5 0)`} />
          );
        })}
      </g>
      {!found && way.length > 1 && (
        <g className="lt-way" key={threadKey}>
          <path d={through(way.map((i) => leaves[i]))} pathLength={1} />
          {way.map((i) => <circle key={i} cx={leaves[i].x} cy={leaves[i].y} r={leaves[i].fruit ? leaves[i].size + 3.5 : 6} />)}
        </g>
      )}
      <g className="lt-names">
        {leaves.map((l, i) => l.label && (
          <text key={i} x={l.label.x} y={l.label.y} textAnchor={l.label.anchor} className={off(l, i) ? 'off' : undefined}>{l.label.text}</text>
        ))}
        {/* A thread, or a search, names its authors who are not named already */}
        {calledAt.map((c) => <text key={`w${c.i}`} x={c.x} y={c.y} textAnchor={c.anchor}>{leaves[c.i].name}</text>)}
      </g>
      <g className="lt-boughs">
        {boughs.map((b) => {
          const r = b.r + 13;
          // Read left to right over the top of the crown, and along the underside below it
          const under = b.angle < 0 || b.angle > 180;
          const a0 = b.angle + (under ? -32 : 32), a1 = b.angle + (under ? 32 : -32);
          return (
            <g key={b.key} className={bough === b.key ? 'on' : undefined}
              onPointerEnter={(e) => e.pointerType === 'mouse' && setBough(b.key)}
              onPointerLeave={(e) => e.pointerType === 'mouse' && setBough(null)}
              onClick={() => setBough((now) => (now === b.key ? null : b.key))}>
              <path id={`lt-b-${b.key}`} d={`M${arcEnd(r, a0)}A${r} ${r} 0 0 ${under ? 0 : 1} ${arcEnd(r, a1)}`} />
              <text dy={under ? 9 : 0}><textPath href={`#lt-b-${b.key}`} startOffset="50%" textAnchor="middle">{b.name}</textPath></text>
            </g>
          );
        })}
      </g>
    </>
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [wood, leaves, boughs, progress, threadKey, bough, way, found, era]);

  const hovered = tip != null ? leaves[tip] : null;
  const readIn = (th: TreeThread) => th.stops.filter((s) => stopState(s) === 'done').length;

  return (
    <>
      <figure className="lt-figure">
        <header className="lt-head">
          <h1>{t('title')}</h1>
          <p className="lt-lead">{t('lead')}</p>
          <p className="lt-stat" aria-live="polite">
            {progress
              ? t('stat_me', { read: fmt(totals.read), works: fmt(totals.works) })
              : t('stat_site', { authors: fmt(totals.authors), works: fmt(totals.works) })}
          </p>
          <div className="lt-find">
            <input type="search" className="search-input" value={query} aria-label={t('find')} placeholder={t('find')}
              enterKeyHint="search" autoComplete="off" spellCheck={false}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && found?.length === 1) open(found[0]); }} />
            <p role="status">{found && t('found', { n: found.length })}</p>
          </div>
        <p className="lt-legend">
      <span><svg viewBox="-1 -6 20 12" aria-hidden="true"><use href="#lt-leaf" className="lf" transform="scale(18)" /></svg>{t('legend_leaf')}</span>
      <span><svg viewBox="-9 -9 18 22" aria-hidden="true"><use href="#lt-nar" className="nar" transform="scale(7.5)" /></svg>{t('legend_fruit')}</span>
      <span><svg viewBox="-1 -6 20 12" aria-hidden="true"><use href="#lt-leaf" className="lf ms" transform="scale(18)" /></svg>{t('legend_missing')}</span>
      <span><svg viewBox="-1 -6 20 12" aria-hidden="true"><use href="#lt-leaf" className="lf rd" transform="scale(18)" /></svg>
        {status === 'guest'
          ? <button type="button" className="lt-signin" onClick={() => requireSignIn()}>{t('legend_read_guest')}</button>
          : t('legend_read')}
      </span>
    </p>
        </header>

        <div className="lt-stage" ref={stage} {...(pans ? { tabIndex: 0, role: 'group', 'aria-label': t('title') } : {})}>
         <div className="lt-canvas">
          <svg ref={svg} className={`lt${hovered ? ' lt--over' : ''}`} viewBox={`0 0 ${wood.w} ${wood.h}`}
            role="img" aria-label={t('picture_alt')} data-dim={found || thread || era || bough ? '' : undefined}
            onPointerMove={onMove} onPointerDown={onMove}
            onPointerLeave={(e) => e.pointerType === 'mouse' && setTip(null)}
            onClick={() => { if (!touch && tip != null) open(tip); }}>
            <defs>
              {/* Uncovers the wood from the foot of the trunk, up into the limbs and down into the roots */}
              <clipPath id="lt-grow">
                <circle className="lt-grow" cx={wood.cx} cy={wood.ground} r={wood.ground + 40} style={{ transformOrigin: `${wood.cx}px ${wood.ground}px` }} />
              </clipPath>
              <g id="lt-leaf">
                <path d="M0 0C.3 -.3 .72 -.24 1 0C.72 .24 .3 .3 0 0Z" />
                <path className="lt-vein" d="M.1 0H.86" />
              </g>
              <g id="lt-nar">
                <path d="M-.3 .86L-.44 1.42L-.16 1.2L0 1.46L.16 1.2L.44 1.42L.3 .86Z" />
                <ellipse rx="1.02" ry=".98" />
                <path className="lt-shine" d="M-.62 -.3A.72 .72 0 0 1 -.18 -.68" />
              </g>
            </defs>
            {drawing}
            {hovered && (hovered.fruit
              ? <circle className="lt-pick" cx={hovered.x} cy={hovered.y + hovered.size * 0.2} r={hovered.size * 1.25 + 4} />
              : <use href="#lt-leaf" className="lt-pick-leaf"
                  transform={`translate(${hovered.x} ${hovered.y}) rotate(${hovered.rot}) scale(${hovered.size * 1.18}) translate(-.5 0)`} />)}
          </svg>

          {hovered && (
            <div className="lt-tip" data-touch={touch || undefined}
              data-h={side}
              data-v={hovered.y < wood.h * 0.2 ? 'b' : 'a'}
              style={{ left: `${(hovered.x / wood.w) * 100}%`, top: `${(hovered.y / wood.h) * 100}%` }}>
              <b {...azAttrs(hovered.name)}>{hovered.name}</b>
              <span>{[hovered.years, kinds[hovered.kind]].filter(Boolean).join(' · ')}</span>
              <span className={hovered.missing || !hovered.works ? 'lt-tip-none' : undefined}>
                {hovered.missing ? t('legend_missing')
                  : !hovered.works ? t('no_texts')
                  : readOf(hovered) ? t('tip_read', { read: fmt(readOf(hovered)), works: fmt(hovered.works) })
                  : ta('works_count', { count: hovered.works })}
              </span>
              {going === tip && <span className="lt-tip-going">{t('opening')}</span>}
              {hovered.note && (
                <span className="lt-tip-note">
                  {!hovered.missing && <>{t('gap_label')} </>}<bdi {...azAttrs(hovered.note)}>{hovered.note}</bdi>
                </span>
              )}
              {touch && (
                <Link prefetch={false} href={hrefOf(hovered)} className="lt-tip-go">
                  {hovered.missing ? t('suggest_btn') : t('open_author')}
                </Link>
              )}
            </div>
          )}
         </div>
        </div>

      </figure>

      {/* Time: an era picked here lights its ring on the tree and lists its authors */}
      <section className="lt-eras" aria-labelledby="lt-eras-title">
        <h2 id="lt-eras-title" className="sr-only">{t('eras_title')}</h2>
        <div className="lt-era-bar" role="group" aria-labelledby="lt-eras-title" onPointerLeave={() => setEraPeek(null)}>
          {eras.map((e) => (
            <button key={e.key} type="button" className={e.key === eraKey ? 'on' : undefined} aria-pressed={e.key === eraKey}
              aria-controls={`era-${e.key}`} data-side={e.ring == null || undefined}
              onPointerEnter={(ev) => ev.pointerType === 'mouse' && setEraPeek(e.key)}
              onClick={() => { setQuery(''); setEraKey((now) => (now === e.key ? null : e.key)); }}>
              {e.ring == null ? kinds[e.key] : e.when.replace(/^— /, '–').replace(' — ', '–')}
            </button>
          ))}
        </div>
        <p className="lt-era-cap">
          {era
            ? <><b>{era.title}</b> <span>{t('era_authors', { n: era.authors })}</span></>
            : <span>{t('eras_lead')}</span>}
        </p>
        {eras.map((e) => (
          <div key={e.key} id={`era-${e.key}`} className="lt-era" hidden={e.key !== eraKey || (eraPeek != null && eraPeek !== eraKey)}>
            <p className="lt-era-gist">
              {e.gist}
              {e.missing > 0 && <> {t('era_missing', { n: e.missing })}</>}
            </p>
            {e.branches.some((br) => br.leaves.some((i) => leaves[i].missing)) && (
              <p className="lt-era-key">{t.rich('missing_key', { m: (c) => <span className="lt-missing">{c}</span> })}</p>
            )}
            {e.branches.map((b) => (
              <div key={b.key} className="lt-branch">
                <h3>{b.name}</h3>
                <ul>
                  {b.leaves.map((i) => {
                    const l = leaves[i];
                    return (
                      <li key={i}>
                        <span className="lt-row">
                          {l.missing
                            ? <span className="lt-missing" title={t('legend_missing')} {...azAttrs(l.name)}>{l.name}<span className="sr-only"> ({t('legend_missing')})</span></span>
                            : <Link prefetch={false} href={hrefOf(l)} className={readOf(l) ? 'lt-read' : undefined}>{l.name}</Link>}
                          {l.years && <span className="lt-years" {...azAttrs(l.years)}>{l.years}</span>}
                        </span>
                        {l.note && <span className="lt-note">{!l.missing && <>{t('gap_label')} </>}<bdi {...azAttrs(l.note)}>{l.note}</bdi></span>}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        ))}
      </section>

      {threads.length > 0 && (
        <section className="lt-threads" aria-labelledby="lt-threads-title">
          <h2 id="lt-threads-title">{t('threads_title')}</h2>
          <p className="lt-threads-lead">{t('threads_lead')}</p>
          <div className="lt-thread-picks" ref={picks} role="group" aria-labelledby="lt-threads-title">
            {threads.map((th) => {
              const on = th.key === threadKey, n = signedIn ? readIn(th) : 0;
              return (
                <button key={th.key} type="button" className={on ? 'pill active' : 'pill'} aria-pressed={on}
                  onClick={() => pickThread(on ? null : th.key)}>
                  {th.title}
                  {n > 0 && <span className="lt-thread-n">{n === th.stops.length ? <Tick /> : `${n}/${th.stops.length}`}</span>}
                </button>
              );
            })}
          </div>
          {thread && (
            <div className="lt-thread" id={`thread-${thread.key}`}>
              <p className="lt-thread-gist">{thread.gist}</p>
              <ol>
                {thread.stops.map((s) => {
                  const st = stopState(s);
                  return (
                    <li key={s.id} className={st ? `lt-stop--${st}` : undefined}>
                      <span className="lt-stop-when">{s.when}</span>
                      <span className="lt-stop-body">
                        <Link prefetch={false} href={localePath(locale, s.href)} {...scriptAttrs(s.title)}>{s.title}</Link>
                        <span className="lt-stop-author">{s.author}</span>
                        {st === 'done' && <Tick />}
                        {st && <span className="sr-only">{t(st === 'done' ? 'stop_done' : 'stop_reading')}</span>}
                        {s.note && <span className="lt-stop-note">{s.note}</span>}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </section>
      )}

      <p className="lt-foot">
        {t('footnote')}{' '}
        <Link prefetch={false} href={localePath(locale, '/contribute')}>{t('suggest_btn')}</Link>
      </p>
    </>
  );
}
