// ── Enum constant arrays (matching Prisma schema exactly) ──

export const LANGUAGES = [
  'AZ_LATIN',
  'AZ_ARABIC',
  'AZ_CYRILLIC',
  'FA',
  'AR',
  'RU',
  'EN',
  'TR',
  'DE',
  'XCL',
  'OTK',
] as const;
export type Language = (typeof LANGUAGES)[number];

export const GENRES = [
  'POEM',
  'PROSE',
  'PLAY',
  'ESSAY',
  'PHILOSOPHY',
  'LETTER',
  'MEMOIR',
] as const;
export type Genre = (typeof GENRES)[number];

export const POEM_FORMS = [
  'GHAZAL',
  'MASNAVI',
  'RUBAI',
  'QASIDA',
  'MURABBA',
  'FREE_VERSE',
  'QOSMA',
  'GERAYLI',
  'BAYATI',
  'OTHER',
] as const;
export type PoemForm = (typeof POEM_FORMS)[number];

export const AUTHOR_TYPES = [
  'POET',
  'WRITER',
  'PHILOSOPHER',
  'PLAYWRIGHT',
  'CRITIC',
  'FOLK',
] as const;
export type AuthorType = (typeof AUTHOR_TYPES)[number];

export const TRANSLATION_TYPES = [
  'TRANSLATION',
  'TRANSLITERATION',
  'MODERNIZATION',
] as const;
export type TranslationType = (typeof TRANSLATION_TYPES)[number];

export const PUBLISH_STATUSES = ['DRAFT', 'PUBLISHED', 'ARCHIVED'] as const;
export type PublishStatus = (typeof PUBLISH_STATUSES)[number];

export const SCRIPT_DIRECTIONS = ['LTR', 'RTL'] as const;
export type ScriptDirection = (typeof SCRIPT_DIRECTIONS)[number];

// ── Frontmatter interfaces (what gets written to .md files) ──

export interface AuthorFrontmatter {
  slug: string;
  nameAz: string;
  nameRu?: string;
  nameFa?: string;
  nameEn?: string;
  bornYear?: number;
  bornYearApprox?: boolean;
  diedYear?: number;
  diedYearApprox?: boolean;
  /** Died before this year, when no death year is known (see isPublicDomain) */
  diedBefore?: number;
  bornPlace?: string;
  diedPlace?: string;
  type: AuthorType;
  period?: string;
  writingLangs: Language[];
  portraitUrl?: string;
  portraitSource?: string;
  portraitCredit?: string;
  /** Wikidata item, e.g. "Q178379" (see scrapers/wikidata-id.ts) */
  wikidataId?: string;
  status: PublishStatus;
}

export interface CollectionFrontmatter {
  slug: string;
  titleAz: string;
  titleRu?: string;
  titleFa?: string;
  titleEn?: string;
  authorSlug: string;
  year?: number;
  yearApprox?: boolean;
  originalLang: Language;
  genre: Genre;
  order?: number;
  status: PublishStatus;
}

export interface WorkFrontmatter {
  slug: string;
  /** Stable source key (e.g. "ganjoor-27775"); the importer matches on it so slugs can change */
  sourceId?: string;
  titleAz: string;
  titleRu?: string;
  titleFa?: string;
  titleEn?: string;
  authorSlug: string;
  collectionSlug?: string;
  originalLang: Language;
  scriptDirection: ScriptDirection;
  genre: Genre;
  form?: PoemForm;
  year?: number;
  yearApprox?: boolean;
  order?: number;
  sourceNote?: string;
  /** Slugs of works this one replaced; the importer archives those still published, and their URLs redirect here */
  previousSlugs?: string[];
  /** Slugs of works with the same text under another author's name; each page links to the others */
  sameTextAs?: string[];
  /** Why the work must stay a draft; the importer never publishes it, even with --publish */
  hold?: string;
  status: PublishStatus;
}

export interface TranslationFrontmatter {
  workSlug: string;
  language: Language;
  type: TranslationType;
  scriptDirection: ScriptDirection;
  translator?: string;
  translatorNote?: string;
  year?: number;
  sourceNote?: string;
  isDefault?: boolean;
  /** Why the translation must stay a draft (still in copyright); the importer never publishes it */
  hold?: string;
  status: PublishStatus;
}

export interface ArtworkFrontmatter {
  sourceId: string;
  title: string;
  authorSlug: string;
  collectionSlug?: string;
  workSlug?: string;
  objectDate?: string;
  yearStart?: number;
  yearEnd?: number;
  medium?: string;
  artists?: string;
  imageUrl: string;
  imageSmallUrl?: string;
  additionalImages?: string[];
  museum: string;
  sourceUrl: string;
  creditLine?: string;
  license: string;
  order?: number;
  status: PublishStatus;
}

// ── Scraped data interfaces ──

export interface ScrapedAuthor {
  nameAz: string;
  nameRu?: string;
  nameFa?: string;
  nameEn?: string;
  bornYear?: number;
  bornYearApprox?: boolean;
  diedYear?: number;
  diedYearApprox?: boolean;
  /** Died before this year, when no death year is known (see isPublicDomain) */
  diedBefore?: number;
  bornPlace?: string;
  diedPlace?: string;
  type: AuthorType;
  period?: string;
  writingLangs: Language[];
  bioAz?: string;
  bioRu?: string;
  bioEn?: string;
  portraitUrl?: string;
  portraitSource?: string;
}

export interface ScrapedWork {
  title: string;
  body: string;
  lang: Language;
  sourceUrl: string;
  categories?: string[];
  form?: PoemForm;
}

export interface ScrapedTranslation {
  workSlug: string;
  body: string;
  language: Language;
  type: TranslationType;
  scriptDirection: ScriptDirection;
  translator?: string;
  sourceNote?: string;
}

// ── Author config (JSON manifest) ──

export interface AuthorConfig {
  slug: string;
  nameAz: string;
  nameRu?: string;
  nameFa?: string;
  nameEn?: string;
  type: AuthorType;
  period?: string;
  writingLangs: Language[];
  skipSources?: string[]; // sourceIds of pages that repeat another work; scrapers don't write them
  wikidata?: string | false; // Wikidata item, where the lookup can't find it or finds the wrong one; false: none exists
  wikipedia?: {
    az?: string; // AZ Wikipedia page title
    ru?: string; // RU Wikipedia page title
    en?: string; // EN Wikipedia page title
  };
  wikisource?: {
    az?: string; // AZ Wikisource author page
    ru?: string; // RU Wikisource author page
    az_collection?: string; // target collection slug for AZ Wikisource works
    az_collections?: Record<string, string>; // AZ page title or author-page heading → collection slug
    az_aliases?: string[]; // other spellings of the author's name in page headers
    az_titles?: Record<string, string>; // AZ page title → work title, where the page's header is wrong
    az_revisions?: Record<string, number>; // AZ page title → the revision to read, where later edits vandalised it
    az_cut?: Record<string, string>; // AZ page title → the words where it runs on into pages of their own; cut there
    /**
     * Pages the author page doesn't link: AZ page title → collection slug, or, for a page of
     * several poems, how to cut it: at a separator line ("***") or before each poem's first line,
     * optionally regrouping lines into stanzas of `stanza` lines
     */
    az_extra?: Record<
      string,
      string | { collection: string; separator?: string; starts?: string[]; stanza?: number; form?: PoemForm }
    >;
    ru_collection?: string; // target collection slug for RU Wikisource works
  };
  met?: {
    names: string[]; // how the Met credits the author (role "Author" or "Poet"), e.g. "Nizami"
    queries: string[]; // searches that gather candidates; the credit decides what is kept
    collections?: { match: string; collection: string }[]; // title regex → collection slug
  };
  europeana?: {
    // chosen by hand: Europeana's search finds mostly other things, and the Rijksmuseum's titles are Dutch descriptions
    records: { id: string; title: string; collection?: string; medium?: string }[]; // id as "/90402/AK_MAK_1256"
  };
  cleveland?: {
    queries: string[]; // searches that gather candidates (CC0, with an image)
    require: string; // regex the title or description must match, e.g. "Nizami|Khamsa"
    exclude?: string; // regex on the title for other poets' works ("Shahnama|Jami")
    collections?: { match: string; collection: string }[]; // title regex → collection slug
  };
  commons?: {
    roots: { category: string; depth?: number; collection?: string }[]; // walked for files; collection = default
    exclude?: string; // categories to skip (regex), e.g. the Met's and Walters' manuscripts
    earliest?: number; // years before this in a file's date are Hijri dates or shelfmarks, not the copy's year
    poems?: { category: string; match: string; collection: string }[]; // poem category or title keywords → collection; "" = author only
  };
  walters?: {
    manuscripts: string[]; // Digital Walters ids, e.g. "W610"
    poems: { match: string; collection: string }[]; // poem name (diacritics off) → collection slug; "" = author only
  };
  /** The 2004–2005 Latin-script state reprints the National Library serves; see scrapers/latin-reprint */
  reprint?: { volumes: import('./scrapers/latin-reprint').ReprintVolume[] };
  /** A book typed from scans into data/proofread; see commands/scrape-transcribed */
  transcribed?: import('./commands/scrape-transcribed').TranscribedBook | import('./commands/scrape-transcribed').TranscribedBook[];
  ganjoor?: {
    poetUrl?: string; // e.g. "https://ganjoor.net/fuzuli"
    poetId?: number; // Ganjoor poet ID for API calls
    autoDiscover?: boolean; // auto-discover leaf collections from API
    collections?: {
      catUrl: string; // e.g. "https://ganjoor.net/fuzuli/divan-fa/ghazal-fa"
      collectionSlug: string;
      form?: PoemForm;
      lang?: Language; // the poems' language when not Persian, e.g. Saib's Turkic ghazals (AZ_ARABIC)
      flat?: boolean; // only the category's own poems, not its subcategories (a poet's root page)
      stanzas?: boolean; // lay out by numbered stanzas, not couplets
      dropProse?: boolean; // leave out prose paragraphs, e.g. a translation appended to a poem
      titleAz?: string; // the collection's title, where the slug has no entry in GANJOOR_COLLECTION_TITLES
    }[];
    interlinear?: number[]; // Ganjoor poem ids that interleave a translation with the original; the original is kept
    titlesAz?: Record<string, string>; // sourceId → title, for poems named rather than numbered
  };
  collections?: {
    slug: string;
    titleAz: string;
    titleRu?: string;
    titleFa?: string;
    genre: Genre;
    originalLang: Language;
    year?: number;
  }[];
}
