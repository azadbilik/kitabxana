import { ImageResponse } from 'next/og';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

export const ogSize = { width: 1200, height: 630 };
export const ogContentType = 'image/png';

// Nar's light tokens (styles/nar.css)
const BG = '#FFFFFF';
const INK = '#16181D';
const POMEG = '#A81E28';
const MUTED = '#5A5F6B';
const SURF = '#F4F5F7';

const SUBSETS = ['latin', 'latin-ext', 'cyrillic'];

// Satori only uses the first font registered under a name, so each subset gets
// its own name and the families below list them as a fallback chain.
const SERIF = SUBSETS.map((s) => `Literata-${s}`).join(', ');
const SANS = SUBSETS.map((s) => `Inter-${s}`).join(', ');

async function loadFonts() {
  const dir = join(process.cwd(), 'assets/fonts');
  const load = (file: string) => readFile(join(dir, file));
  return Promise.all([
    ...SUBSETS.map(async (s) => ({
      name: `Literata-${s}`, weight: 600 as const, style: 'normal' as const,
      data: await load(`literata-${s}-600.woff`),
    })),
    ...SUBSETS.map(async (s) => ({
      name: `Inter-${s}`, weight: 500 as const, style: 'normal' as const,
      data: await load(`inter-${s}-500.woff`),
    })),
  ]);
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

const ARABIC = /[\p{Script=Arabic}\p{Script_Extensions=Arabic}]/u;
const ARABIC_RUN = /[\p{Script=Arabic}\p{Script_Extensions=Arabic}]+(?:\s+[\p{Script=Arabic}\p{Script_Extensions=Arabic}]+)*/gu;

/**
 * Arabic letters crash the card renderer halfway through the answer, whatever the language
 * around them ("Heyran Donboli (Persian: حیران دنبلی)"), so a card never gets any: a line
 * with them is left out, a title or label loses only the Arabic words.
 */
export const drawableLines = (lines: string[]) => lines.filter((l) => !ARABIC.test(l));
export const drawable = (s: string) =>
  ARABIC.test(s) ? s.replace(ARABIC_RUN, '').replace(/\(\s*\)/g, '').replace(/\s+/g, ' ').trim() : s;

const PORTRAIT_TYPES = ['image/jpeg', 'image/png', 'image/gif'];

/**
 * A portrait as a data URL for the card, or undefined when it can't be had quickly.
 * The renderer reads JPEG, PNG and GIF only; a failed fetch just leaves the card without it.
 */
export async function portraitData(url: string | null | undefined): Promise<string | undefined> {
  if (!url) return undefined;
  const res = await fetch(url, {
    // Wikimedia refuses requests without a descriptive user agent
    headers: { 'User-Agent': 'Kitabxana.az share cards' },
    signal: AbortSignal.timeout(4_000),
  }).catch(() => null);
  const type = res?.headers.get('content-type')?.split(';')[0] ?? '';
  if (!res?.ok || !PORTRAIT_TYPES.includes(type)) return undefined;
  const data = Buffer.from(await res.arrayBuffer());
  return `data:${type};base64,${data.toString('base64')}`;
}

interface Card {
  /** Small caps label top-right, e.g. "Qəzəl" or "Şair". */
  eyebrow?: string;
  title: string;
  subtitle?: string;
  /** Opening lines of a poem or bio, max 3 shown. */
  lines?: string[];
  /** Data URL of a portrait shown framed on the right (see portraitData) */
  portrait?: string;
}

/** 1200×630 share card: the masthead, a title in Literata, opening lines on a grey panel */
export async function ogCard({ portrait, lines = [], ...card }: Card) {
  const title = drawable(card.title) || 'Kitabxana.az';
  const eyebrow = card.eyebrow && drawable(card.eyebrow);
  const subtitle = card.subtitle && drawable(card.subtitle);
  // A portrait takes a third of the width, so text wraps and clips sooner
  const shown = drawableLines(lines).slice(0, 3).map((l) => clip(l, portrait ? 40 : 70));
  const long = portrait ? [30, 16] : [45, 25];
  const titleSize = title.length > long[0] ? 52 : title.length > long[1] ? 66 : 80;

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
          background: BG, color: INK, padding: '56px 72px', fontFamily: SANS,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', fontFamily: SERIF, fontSize: 44, lineHeight: 1 }}>
            <span>Kitabxana</span>
            <span style={{ color: POMEG }}>.az</span>
          </div>
          {eyebrow && (
            <div style={{ fontSize: 22, color: MUTED, background: SURF, padding: '10px 22px', borderRadius: 999 }}>
              {clip(eyebrow, 40)}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', flexGrow: 1, alignItems: 'center', gap: 56 }}>
          <div style={{ display: 'flex', flexDirection: 'column', flexGrow: 1, flexBasis: 0, justifyContent: 'center' }}>
            <div style={{ fontFamily: SERIF, fontSize: titleSize, lineHeight: 1.05, lineClamp: 2 }}>
              {clip(title, 90)}
            </div>
            {subtitle && <div style={{ marginTop: 18, fontSize: 26, color: MUTED }}>{clip(subtitle, 80)}</div>}
            {shown.length > 0 && (
              <div
                style={{
                  display: 'flex', flexDirection: 'column', marginTop: 32, padding: '22px 28px',
                  background: SURF, borderRadius: 16, fontFamily: SERIF, fontSize: 30, lineHeight: 1.4,
                }}
              >
                {shown.map((l, i) => (
                  <div key={i} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{l}</div>
                ))}
              </div>
            )}
          </div>
          {portrait && (
            <div style={{ display: 'flex', borderRadius: 16, overflow: 'hidden' }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={portrait} width={300} height={370} style={{ objectFit: 'cover' }} alt="" />
            </div>
          )}
        </div>

        <div style={{ height: 6, width: 96, background: POMEG, borderRadius: 3 }} />
      </div>
    ),
    { ...ogSize, fonts: await loadFonts() },
  );
}
