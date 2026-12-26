'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { localized } from '@/lib/locale';
import { localePath } from '@/lib/i18n';
import { azAttrs, scriptAttrs } from '@/lib/script';
import { ARTWORK_THUMBS } from '@/lib/artwork-thumbs';

export interface Artwork {
  id: string;
  title: string;
  objectDate: string | null;
  medium: string | null;
  artists: string | null;
  imageUrl: string;
  imageSmallUrl: string | null;
  museum: string;
  sourceUrl: string;
  creditLine: string | null;
  license: string;
  collection: { slug: string; titleAz: string; titleRu: string | null; titleEn: string | null } | null;
}

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api';

interface Props {
  /** The first artworks (all of them for a short gallery) */
  artworks: Artwork[];
  /** How many there are in all, when `artworks` is only the start */
  total?: number;
  /**
   * Whose list to ask the API for on "show all". Not its path: props are written into the page's
   * HTML, and Google took /authors/<slug>/artworks there for a page of ours (hundreds of 404s)
   */
  moreOf?: { type: 'authors' | 'collections'; slug: string };
  locale: string;
  /** Name the poem each artwork illustrates (author page); a collection page already says it */
  showCollection?: boolean;
  /** Show this many until the reader asks for all */
  initial?: number;
  /** In place of "Manuscripts and miniatures" (a work page: the miniatures of this passage) */
  heading?: string;
  /** The poem's page in the Azad Bilik gallery, where its miniatures are laid out scene by scene */
  galleryHref?: string;
}

/** "CC BY-NC-SA 3.0" → its deed on creativecommons.org; null for CC0 and anything else */
function licenceUrl(licence: string): string | null {
  const m = licence.match(/^CC (BY(?:-(?:NC|SA|ND))*) (\d\.\d)$/);
  return m ? `https://creativecommons.org/licenses/${m[1].toLowerCase()}/${m[2]}/` : null;
}

/**
 * Wikimedia Commons renders thumbnails itself at standard widths and rate-limits servers that
 * fetch many at once, so its images skip our resizer and load straight from Commons at the
 * size needed. Other museums' images go through next/image. Tried in November 2026 for the
 * uploads Commons cannot shrink (a 330px PNG scan is 300–370 KB): Commons answered the
 * server's fetches with 429, so every thumbnail failed over to the direct image anyway.
 */
const isCommons = (url: string) => /^https:\/\/(upload|thumb)\.wikimedia\.org\//.test(url);
const commonsWidth = (url: string, width: number) => url.replace(/\/\d+px-/, `/${width}px-`);
/**
 * An upload's own address (no rendering in it) is the full file: a 330px PNG scan is 300–370 KB,
 * a museum JPEG can be megabytes. Commons renders PNG and JPEG uploads at its standard widths
 * under /thumb/, so the grid asks for the 250px one (about half the PNG's weight), straight from
 * the reader's browser. An upload narrower than that has no such rendering: the request fails
 * and the thumbnail falls back to the file itself.
 */
const commonsThumb = (url: string, width: number): string | null => {
  const m = url.match(/^(https:\/\/upload\.wikimedia\.org\/wikipedia\/commons)\/([0-9a-f]\/[0-9a-f]{2})\/([^/?#]+\.(?:png|jpe?g))(?:[?#].*)?$/i);
  return m ? `${m[1]}/thumb/${m[2]}/${m[3]}/${width}px-${m[3]}` : null;
};
/** Strip the catalogue's quotes: "Laila and Majnun at School", Folio … → Laila and Majnun at School, Folio … */
const plainTitle = (title: string) => title.replace(/^"([^"]+)",?/, '$1,').replace(/,$/, '');

/** Museums' titles are in English; the miniatures' own, from Azad Bilik's catalogues, in Azerbaijani */
const titleLang = (title: string) => azAttrs(title).lang ?? 'en';

export function ArtworkGallery({ artworks: first, total, moreOf, locale, showCollection = false, initial, heading, galleryHref }: Props) {
  const t = useTranslations('gallery');
  const [expanded, setExpanded] = useState(false);
  const [all, setAll] = useState<Artwork[] | null>(null);
  const [loading, setLoading] = useState(false);
  // Uploads Commons has no 250px rendering of: shown as the file itself
  const [whole, setWhole] = useState<ReadonlySet<string>>(new Set());
  const artworks = all ?? first;
  const count = Math.max(total ?? 0, artworks.length);
  const partial = !all && count > first.length;

  // The whole list arrives on the first "show all"; a failed fetch still opens what is here
  const toggle = async () => {
    if (!expanded && partial && moreOf) {
      setLoading(true);
      try {
        const res = await fetch(`${API}/${moreOf.type}/${encodeURIComponent(moreOf.slug)}/artworks`);
        if (res.ok) setAll((await res.json()) as Artwork[]);
      } catch {
        /* keep the first ones */
      }
      setLoading(false);
    }
    setExpanded((e) => !e);
  };
  const [current, setCurrent] = useState<number | null>(null);
  // The reader has moved on from the picture the viewer opened on
  const [stepped, setStepped] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const triggers = useRef<(HTMLButtonElement | null)[]>([]);

  const visible = initial && !expanded ? artworks.slice(0, initial) : artworks;
  const active = current != null ? artworks[current] : null;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (current != null && !dialog.open) {
      dialog.showModal();
      // showModal() focuses the first button (Previous); Close is the expected landing spot
      closeRef.current?.focus();
    }
    if (current == null && dialog.open) dialog.close();
  }, [current]);

  const close = () => {
    const last = current;
    setCurrent(null);
    setStepped(false);
    // Return focus to the thumbnail that opened the viewer
    if (last != null) triggers.current[last]?.focus();
  };
  const step = (delta: number) => {
    setStepped(true);
    setCurrent((i) => (i == null ? i : (i + delta + artworks.length) % artworks.length));
  };

  if (artworks.length === 0) return null;

  return (
    <section className="gallery" aria-labelledby="gallery-heading">
      <h2 id="gallery-heading" className="gallery-heading">
        {heading ?? t('heading')}
        <span className="gallery-count"> · {count}</span>
      </h2>

      <ul className="gallery-grid">
        {visible.map((a, i) => (
          <li key={a.id}>
            <figure className="gallery-item">
              <button
                ref={(el) => {
                  triggers.current[i] = el;
                }}
                type="button"
                className="gallery-thumb"
                onClick={() => setCurrent(i)}
                aria-label={t('open', { title: plainTitle(a.title) })}
              >
                <span className="gallery-thumb-frame">
                  {/* Resized by Next.js: museum originals run to a megabyte or more */}
                  {(() => {
                    const src = a.imageSmallUrl ?? a.imageUrl;
                    // A PNG scan we keep a 20 KB WebP of (scripts/artwork-thumbs.py): no request to Commons
                    if (ARTWORK_THUMBS.has(a.id)) {
                      return <Image src={`/artworks/${a.id}.webp`} alt="" fill unoptimized />;
                    }
                    const thumb = whole.has(a.id) ? null : commonsThumb(src, 250);
                    return isCommons(src) ? (
                      <Image
                        src={thumb ?? commonsWidth(src, 500)}
                        alt=""
                        fill
                        unoptimized
                        onError={thumb ? () => setWhole((prev) => new Set(prev).add(a.id)) : undefined}
                      />
                    ) : (
                      <Image src={src} alt="" fill sizes="(min-width: 40rem) 12rem, 45vw" />
                    );
                  })()}
                </span>
              </button>
              <figcaption className="gallery-caption">
                <span className="gallery-title" lang={titleLang(a.title)}>
                  {plainTitle(a.title)}
                </span>
                {a.objectDate && <span className="gallery-meta">{a.objectDate}</span>}
                {showCollection && a.collection && (
                  <Link prefetch={false} className="gallery-meta gallery-coll" href={localePath(locale, `/collections/${a.collection.slug}`)} {...scriptAttrs(localized(a.collection, 'title', locale))}>
                    {localized(a.collection, 'title', locale)}
                  </Link>
                )}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>

      <div className="gallery-foot">
        {initial != null && count > initial && (
          <button type="button" className="pill pill--ghost gallery-more" onClick={toggle} aria-expanded={expanded} disabled={loading} aria-busy={loading}>
            {expanded ? t('show_less') : t('show_all', { count })}
          </button>
        )}
        {galleryHref && <a className="gallery-hub" href={galleryHref}>{t('by_scene')} <span aria-hidden="true">↗</span></a>}
        {locale !== 'en' && <p className="gallery-note">{t('titles_note')}</p>}
      </div>

      {/* Arrow keys step through the pictures while the dialog has focus; the click closes on
          the backdrop only, Escape being the keyboard's way out */}
      {/* eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions */}
      <dialog
        ref={dialogRef}
        className="lightbox"
        aria-labelledby="lightbox-title"
        onClose={() => current != null && close()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') step(1);
          if (e.key === 'ArrowLeft') step(-1);
        }}
        // A click on the backdrop lands on the dialog element itself
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        {active && (
          <div className="lightbox-body">
            <div className="lightbox-image">
              <Image
                src={active.imageSmallUrl ?? active.imageUrl}
                alt=""
                width={1200}
                height={1500}
                sizes="(min-width: 60rem) 48rem, 100vw"
                unoptimized={isCommons(active.imageSmallUrl ?? active.imageUrl)}
              />
            </div>

            {/* Focus stays on its button while the picture changes: the new one is named here */}
            <p className="sr-only" aria-live="polite">
              {stepped && (
                <>
                  {t('counter', { n: current! + 1, total: artworks.length })}. <span lang={titleLang(active.title)}>{plainTitle(active.title)}</span>
                </>
              )}
            </p>

            <div className="lightbox-info">
              <div className="lightbox-bar">
                <span className="lightbox-counter">
                  {t('counter', { n: current! + 1, total: artworks.length })}
                </span>
                <span className="lightbox-nav">
                  <button type="button" onClick={() => step(-1)} aria-label={t('previous')}>←</button>
                  <button type="button" onClick={() => step(1)} aria-label={t('next')}>→</button>
                  <button ref={closeRef} type="button" onClick={close} aria-label={t('close')}>×</button>
                </span>
              </div>

              <h3 id="lightbox-title" className="lightbox-title" lang={titleLang(active.title)}>
                {plainTitle(active.title)}
              </h3>
              <ul className="lightbox-details" lang="en">
                {active.objectDate && <li>{active.objectDate}</li>}
                {active.artists && <li>{active.artists}</li>}
                {active.medium && <li>{active.medium}</li>}
                {active.creditLine && <li className="lightbox-credit">{active.creditLine}</li>}
              </ul>

              {active.collection && showCollection && (
                <p>
                  <Link prefetch={false} href={localePath(locale, `/collections/${active.collection.slug}`)} onClick={close} {...scriptAttrs(localized(active.collection, 'title', locale))}>
                    {localized(active.collection, 'title', locale)}
                  </Link>
                </p>
              )}

              <p className="lightbox-links">
                <a href={active.sourceUrl} target="_blank" rel="noopener">
                  {t('view_at', { museum: active.museum })} ↗
                </a>
                <a href={active.imageUrl} target="_blank" rel="noopener">
                  {t('full_size')} ↗
                </a>
              </p>
              <p className="lightbox-license">
                {active.license === 'CC0' ? (
                  t('public_domain')
                ) : active.license === 'Public domain' ? (
                  // Out of copyright by age (Commons' PD-Art), not dedicated by the museum as CC0
                  t('public_domain_mark')
                ) : licenceUrl(active.license) ? (
                  // Attribution licences ask for the licence to be indicated: link its deed
                  <a href={licenceUrl(active.license)!} target="_blank" rel="noopener license">
                    {active.license} ↗
                  </a>
                ) : (
                  active.license
                )}
              </p>
            </div>
          </div>
        )}
      </dialog>
    </section>
  );
}
