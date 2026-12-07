/**
 * Numbered volumes of one edition ("Əsərləri, I cild" … "XIII cild", "İbrahim bəyin səyahətnaməsi.
 * Birinci cild", "Ata. I qapı" …) read from the books' titles, so an author's shelf can show the set
 * as one cover that opens a page of its volumes. Only two or more books with the same title before
 * the number make a set; a lone "II cild" stays a book of its own.
 */

/** A Roman numeral up to 3999, or undefined */
function roman(s: string): number | undefined {
  if (!/^M{0,3}(CM|CD|D?C{0,3})(XC|XL|L?X{0,3})(IX|IV|V?I{0,3})$/.test(s) || !s) return undefined;
  const value: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
  let n = 0;
  for (let i = 0; i < s.length; i++) {
    const v = value[s[i]];
    n += i + 1 < s.length && v < value[s[i + 1]] ? -v : v;
  }
  return n;
}
const ORDINAL: Record<string, number> = {
  birinci: 1, ikinci: 2, 'üçüncü': 3, 'dördüncü': 4, 'beşinci': 5,
  'altıncı': 6, yeddinci: 7, səkkizinci: 8, doqquzuncu: 9, onuncu: 10,
};
const UNITS = ['cild', 'qapı', 'bölmə', 'hissə', 'kitab'];

// "<base>, I cild", "<base>. Birinci cild", "<base>, XII cild: müsahibələr", "<base>. II cild. Hekayələr"
const VOLUME = new RegExp(
  `^(.+?)[,.]\\s+([\\p{L}]+)\\s+(${UNITS.join('|')})(?:[.:]\\s*(.*))?$`,
  'iu',
);
// "Seçilmiş əsərləri. Beş cilddə" — how many the edition has, not part of its name
const EDITION_SIZE = /[,.]\s+[\p{L}]+\s+cilddə$/iu;

export interface Volume {
  /** The edition's name, the title before the number */
  base: string;
  n: number;
  /** 'volume' for cild, 'part' for a book in gates, sections or parts */
  unit: 'volume' | 'part';
  /** The title from the number on: "XII cild: müsahibələr" */
  label: string;
}

/** The volume a title names, or null for a book that is not one */
export function volumeOf(title: string): Volume | null {
  const m = VOLUME.exec(title.trim());
  if (!m) return null;
  const [, rawBase, num, unit] = m;
  const n = roman(num) ?? ORDINAL[num.toLocaleLowerCase('az')];
  if (!n) return null;
  const base = rawBase.replace(EDITION_SIZE, '').trim();
  const label = title.trim().slice(rawBase.length).replace(/^[,.]\s+/, '');
  return { base, n, unit: unit.toLocaleLowerCase('az') === 'cild' ? 'volume' : 'part', label };
}

const FOLD: Record<string, string> = { ə: 'e', ı: 'i', ö: 'o', ü: 'u', ş: 's', ç: 'c', ğ: 'g' };

/** A set's address under its author: "Əsərləri" → "eserleri" */
export function setKey(base: string): string {
  return base
    .toLocaleLowerCase('az')
    .replace(/[əıöüşçğ]/g, (c) => FOLD[c])
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

export interface VolumeSet<B> {
  key: string;
  base: string;
  unit: 'volume' | 'part';
  /** Its volumes in number order; two books may share a number ("XII cild: …" twice), and a foreword or introduction ("Ata. Giriş") comes first, as 0 */
  volumes: { book: B; volume: Volume }[];
  /** How many numbers the set has */
  count: number;
}

export type ShelfEntry<B> = { book: B } | { set: VolumeSet<B> };

/**
 * An author's books with each set of volumes folded into one entry, where its first book stood.
 * Books are matched on their Azerbaijani title. Besides the numbered volumes, a set takes the book
 * titled by its name alone as its first volume («Qılınc və qələm» before «Qılınc və qələm. İkinci
 * hissə») and, once it has two numbered volumes, the books titled by its name and a heading
 * («Ata. Giriş»).
 */
export function groupVolumes<B extends { titleAz: string }>(books: B[]): ShelfEntry<B>[] {
  const sets = new Map<string, VolumeSet<B>>();
  const member = new Map<B, string>();
  for (const book of books) {
    const volume = volumeOf(book.titleAz);
    if (!volume) continue;
    const key = setKey(volume.base);
    const set = sets.get(key) ?? { key, base: volume.base, unit: volume.unit, volumes: [], count: 0 };
    if (volume.unit === 'volume') set.unit = 'volume';
    set.volumes.push({ book, volume });
    sets.set(key, set);
    member.set(book, key);
  }
  const numbered = new Map([...sets].map(([key, set]) => [key, set.volumes.length]));
  for (const book of books) {
    if (member.has(book)) continue;
    const title = book.titleAz.trim();
    const own = sets.get(setKey(title));
    if (own && own.base === title && !own.volumes.some((v) => v.volume.n === 1)) {
      own.volumes.push({ book, volume: { base: own.base, n: 1, unit: own.unit, label: title } });
      member.set(book, own.key);
      continue;
    }
    const heading = /^(.+?)[,.]\s+(.+)$/u.exec(title);
    const set = heading && sets.get(setKey(heading[1]));
    if (set && set.base === heading[1] && numbered.get(set.key)! >= 2) {
      set.volumes.push({ book, volume: { base: set.base, n: 0, unit: set.unit, label: heading[2] } });
      member.set(book, set.key);
    }
  }
  for (const [key, set] of sets) {
    if (set.volumes.length < 2) {
      sets.delete(key);
      continue;
    }
    // Stable: a foreword and an introduction keep the order they had among the books
    set.volumes.sort((a, b) => a.volume.n - b.volume.n || (a.volume.n ? a.book.titleAz.localeCompare(b.book.titleAz, 'az') : 0));
    set.count = new Set(set.volumes.filter((v) => v.volume.n > 0).map((v) => v.volume.n)).size;
  }

  const entries: ShelfEntry<B>[] = [];
  const placed = new Set<string>();
  for (const book of books) {
    const key = member.get(book);
    const set = key && sets.get(key);
    if (!set) entries.push({ book });
    else if (!placed.has(set.key)) {
      placed.add(set.key);
      entries.push({ set });
    }
  }
  return entries;
}

/** The set with this key among an author's books */
export function findSet<B extends { titleAz: string }>(books: B[], key: string): VolumeSet<B> | undefined {
  for (const entry of groupVolumes(books)) if ('set' in entry && entry.set.key === key) return entry.set;
  return undefined;
}

/** A set's name in the reader's language: from its first volume's title there, else the Azerbaijani one */
export function setTitle<B extends { titleAz: string; titleRu?: string | null; titleEn?: string | null }>(
  set: VolumeSet<B>,
  locale: string,
): string {
  const first = set.volumes[0].book;
  const own = locale === 'ru' ? first.titleRu : locale === 'en' ? first.titleEn : null;
  return (own && volumeOf(own)?.base) || set.base;
}
