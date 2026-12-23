import { scriptAttrs } from '@/lib/script';

/**
 * A generated cover: no images, just the author, the title in the book serif and the kind,
 * on one of six cloth colours with a small blind-stamped motif. Colour and motif come from
 * the book's own id, so one author's books differ and a shelf never reads as a wall of
 * one colour; on a shelf, `clothSequence` also keeps two neighbours from sharing a cloth.
 */
const CLOTHS = ['red', 'navy', 'green', 'plum', 'sand', 'ochre'] as const;
export type Cloth = (typeof CLOTHS)[number];

/** Motifs stamped between the author and the title */
const MOTIFS = ['rule', 'dots', 'star', 'arch'] as const;

function hash(seed: string): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  // Spread the low bits, so seeds that differ only at the end still land on different cloths
  h ^= h >>> 16;
  h = Math.imul(h, 0x45d9f3b) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function clothFor(seed: string): Cloth {
  return CLOTHS[hash(seed) % CLOTHS.length];
}

/** Cloths for a row of books: each book's own, moved on one step where it would match the book before it */
export function clothSequence(seeds: string[]): Cloth[] {
  const out: Cloth[] = [];
  for (const seed of seeds) {
    let i = CLOTHS.indexOf(clothFor(seed));
    if (out.length && CLOTHS[i] === out[out.length - 1]) i = (i + 1) % CLOTHS.length;
    out.push(CLOTHS[i]);
  }
  return out;
}

function Motif({ kind }: { kind: (typeof MOTIFS)[number] }) {
  const common = { className: 'book-cover-motif', 'aria-hidden': true, viewBox: '0 0 48 12', fill: 'none', stroke: 'currentColor', strokeWidth: 1.2 } as const;
  switch (kind) {
    case 'rule':
      return <svg {...common}><path d="M2 6h44" /></svg>;
    case 'dots':
      return <svg {...common}><g fill="currentColor" stroke="none"><circle cx="16" cy="6" r="1.6" /><circle cx="24" cy="6" r="1.6" /><circle cx="32" cy="6" r="1.6" /></g></svg>;
    case 'star':
      // The eight-pointed star of Azerbaijani ornament, between two short rules
      return (
        <svg {...common}>
          <path d="M2 6h14M32 6h14" />
          <g fill="currentColor" stroke="none">
            <rect x="20.5" y="2.5" width="7" height="7" />
            <rect x="20.5" y="2.5" width="7" height="7" transform="rotate(45 24 6)" />
          </g>
        </svg>
      );
    case 'arch':
      return <svg {...common}><path d="M8 10.5h32M14 10.5V7a10 5.5 0 0 1 20 0v3.5" /></svg>;
  }
}

/**
 * Title size in container units (% of the cover's content width): small enough that the
 * whole title fits in six lines and its longest word fits one line, so no word is ever split.
 * A bold Literata letter is about 0.64em wide (names run to wide letters: M, m, ə), and the
 * text block is about 84% of the cover's width.
 */
function titleSize(title: string): number {
  const len = title.length;
  const byLength = len <= 14 ? 18 : len <= 24 ? 15.5 : len <= 40 ? 13 : 11;
  const longest = Math.max(...title.split(/[\s\-–—/]+/).map((w) => w.length), 1);
  const byWord = 84 / (longest * 0.64);
  return Math.round(Math.min(byLength, byWord) * 10) / 10;
}

/**
 * Titles that name a kind of writing, not a book: «Şeirlər» alone heads 235 books, so a shelf
 * of them reads as one word repeated. A cover with such a title is stamped the other way
 * round: the author large, the title as the small line.
 *
 * Derived from the database on 2026-11-18: titles of published books (collections with a
 * published work) shared by at least three authors in Azerbaijani, or by at least two in the
 * Russian and English titles (far fewer books carry those). Titles that are works in their
 * own right though several poets wrote one (Leyli və Məcnun, Vətən) were left out by hand.
 * To refresh: SELECT "titleAz", count(DISTINCT "authorId") FROM "Collection" c WHERE status =
 * 'PUBLISHED' AND EXISTS (a published work in it) GROUP BY 1 HAVING count(DISTINCT "authorId") >= 3.
 */
const GENERIC_TITLES = new Set(
  [
    // az
    'Şeirlər', 'Qəzəllər', 'Qoşmalar', 'Gəraylılar', 'Müxəmməslər', 'Təcnislər', 'Deyişmələr', 'Divanilər',
    'Hekayələr', 'Məqalələr', 'Rübailər', 'Cığalı təcnislər', 'Bayatılar', 'Poemalar', '«El şairləri»ndən',
    'Əsərlər', 'Dastanlar', 'Müxtəlif şeirlər', 'Qitələr', 'Məktublar', 'Qəsidələr', 'Məsnəvilər',
    'Bağlamalar', 'Divan', 'Növhələr', 'Felyetonlar', 'Müsəddəslər', 'Pyeslər', 'Müstəzadlar',
    'Dodaqdəyməz təcnislər', 'Digər şeirlər', 'Digər', 'Təmsillər', 'Tərcibəndlər', 'Mənzum hekayələr',
    'Mürəbbelər', 'Satirik şeirlər',
    // ru
    'Газели', 'Диван', 'Рубаи', 'Маснави', 'Мафрады', 'Тарджибанды', 'Другие стихотворения',
    'Отдельные стихотворения', 'Кыты', 'Касыды', 'Персидский диван: газели', 'Персидский диван: касыды',
    // en
    'Ghazals', 'Rubais', 'Masnavis', 'Qasidas', "Qit'as", 'Tarji-bands', 'Miscellaneous Poems', 'Mufrads',
    'Other Poems', 'Persian Divan: Ghazals', 'Persian Divan: Qasidas',
  ].map((t) => t.toLocaleLowerCase('az')),
);

/**
 * A book that is one poet's pages of an anthology is titled after the anthology («…»ndan,
 * "from «…»"): every poet in it gets the same title (46 books for one Karabakh anthology),
 * so it is as generic as «Şeirlər».
 */
const EXCERPT_TITLE = /^«[^»]+»n?d[aə]n$/u;

export function isGenericTitle(title: string): boolean {
  const t = title.trim();
  return EXCERPT_TITLE.test(t) || GENERIC_TITLES.has(t.toLocaleLowerCase('az'));
}

interface Props {
  title: string;
  author: string;
  /** "Roman", "Şeir"…: set at the foot of the cover */
  kind?: string;
  /** The book's id: picks the cloth and the motif */
  seed: string;
  /** A cloth already chosen for this place on a shelf (see clothSequence) */
  cloth?: Cloth;
  size?: 'sm' | 'md' | 'lg';
  /** The book's original language, for a title in Arabic script */
  originalLang?: string | null;
  /**
   * Every book around this one is by the same author (the author's own shelf): a generic
   * title then stays the large line, or the shelf would repeat one name instead of one word
   */
  sameAuthor?: boolean;
}

export function BookCover({ title, author, kind, seed, cloth, size = 'md', originalLang, sameAuthor = false }: Props) {
  const motif = MOTIFS[(hash(seed) >>> 8) % MOTIFS.length];
  const byAuthor = !sameAuthor && Boolean(author) && isGenericTitle(title);
  // The large stamped line and the small one above it
  const [small, large] = byAuthor ? [title, author] : [author, title];
  return (
    <div className={`book-cover book-cover--${size} cloth-${cloth ?? clothFor(seed)}`} aria-hidden="true">
      <span className="book-cover-author" {...(byAuthor && scriptAttrs(title, originalLang))}>{small}</span>
      <span className="book-cover-body">
        <Motif kind={motif} />
        <span
          className="book-cover-title"
          style={{ '--title-size': `${titleSize(large)}cqi` } as React.CSSProperties}
          {...(!byAuthor && scriptAttrs(title, originalLang))}
        >
          {large}
        </span>
      </span>
      {kind && <span className="book-cover-kind">{kind}</span>}
    </div>
  );
}
