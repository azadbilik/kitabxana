import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import matter from 'gray-matter';
import { isPublicDomain } from '../../../shared/src/public-domain';
import type { AuthorConfig } from '../types';
import { sourceKey, type TranscribedBook } from './scrape-transcribed';

/**
 * Open dataset of the library's public-domain texts, for language work (corpora, model training,
 * evaluation). Reads packages/parser/data, the same files the site is imported from, so it needs
 * no database.
 *
 * The rule is stricter than the site's: the site shows texts it may not republish, this only
 * takes what anyone may reuse.
 * - Originals: the author is public domain by life + 70 (isPublicDomain, the rule the site's
 *   downloads use; an author file's `diedBefore` counts here, though the site does not read it). Translation-only works (empty body) are skipped.
 * - Translations: only by translators listed in data/config/translators-pd.json with a death
 *   year that passes the same rule. Translators' dates are not in the translation files, and most
 *   translators are modern, so a translation is out unless someone checked it in.
 * - Authors: names, dates, kind, period and Wikidata id only (CC0 per CONTENT.md). Bios come
 *   from Wikipedia under CC BY-SA and stay out.
 *
 * Every text says how it was made (`transcription`) and whether it still needs checking against
 * its source (`needs_review`), from the import configs (see provenance() below):
 * - scan: typed from page images by AI or OCR (authors.json `transcribed`, translation configs
 *   with `transcribed` or an OCR'd scan). needs_review until the book or config says
 *   `proofread: true`.
 * - text-layer: read from the publisher's own PDF text (authors.json `reprint`, config/books).
 * - digital-edition: taken from another project's edited text (Ganjoor, Wikisource, …).
 * - web-text: a text a website typed up, no scan behind it.
 * - unknown: none of the above; needs_review is null.
 *
 * Output (--out, default <repo>/dataset): works.jsonl, translations.jsonl, authors.jsonl,
 * excluded.csv (every skipped row and why), stats.json, and README.md, the Hugging Face dataset
 * card: dataset-card.md with its {{placeholders}} filled from the stats.
 */

const DATA_DIR = path.resolve(__dirname, '../../data');
const REPO_DIR = path.resolve(__dirname, '../../../..');

type Fm = Record<string, any>;

interface TranslatorPd {
  name: string;
  diedYear: number;
  note?: string;
}

function walkMd(dir: string): string[] {
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  const walk = (d: string) => {
    for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
      const full = path.join(d, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.md')) out.push(full);
    }
  };
  walk(dir);
  return out.sort();
}

function read(file: string): { fm: Fm; body: string } {
  const parsed = matter(fs.readFileSync(file, 'utf8'));
  return { fm: parsed.data, body: parsed.content.trim() };
}

/** "ganjoor-116713" → "ganjoor", "wikisource-az-123" → "wikisource-az", "anl-695016-…" → "anl" */
function sourceOf(sourceId: string | undefined): string {
  if (!sourceId) return 'unknown';
  const m = sourceId.match(/^(wikisource-[a-z]+|[a-z]+)/);
  return m ? m[1] : 'unknown';
}

const SCRIPT: Record<string, string> = {
  AZ_LATIN: 'Latn',
  AZ_CYRILLIC: 'Cyrl',
  AZ_ARABIC: 'Arab',
  FA: 'Arab',
  AR: 'Arab',
  OTK: 'Arab',
  RU: 'Cyrl',
  EN: 'Latn',
  TR: 'Latn',
  DE: 'Latn',
  XCL: 'Armn',
};

/** ISO 639-3 per Language enum value */
const ISO: Record<string, string> = {
  AZ_LATIN: 'aze',
  AZ_CYRILLIC: 'aze',
  AZ_ARABIC: 'aze',
  FA: 'fas',
  AR: 'ara',
  OTK: 'ota',
  RU: 'rus',
  EN: 'eng',
  TR: 'tur',
  DE: 'deu',
  XCL: 'xcl',
};

function csvCell(v: unknown): string {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function count(map: Record<string, number>, key: string, n = 1) {
  map[key] = (map[key] ?? 0) + n;
}

function words(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

type Transcription = 'scan' | 'text-layer' | 'digital-edition' | 'web-text' | 'unknown';

interface Provenance {
  transcription: Transcription;
  /** true: typed from scans and not yet checked against them; null: not known */
  needs_review: boolean | null;
}

const LANGUAGE_NAMES: Record<string, string> = {
  AZ_LATIN: 'Azerbaijani (Latin script)',
  AZ_CYRILLIC: 'Azerbaijani (Cyrillic script)',
  AZ_ARABIC: 'Azerbaijani (Arabic script)',
  FA: 'Persian',
  AR: 'Arabic',
  OTK: 'Ottoman Turkish',
  RU: 'Russian',
  EN: 'English',
  TR: 'Turkish',
  DE: 'German',
  XCL: 'Classical Armenian',
};

/** ISO 639-1 where there is one, for the card's `language:` list */
const HF_LANG: Record<string, string> = { aze: 'az', fas: 'fa', ara: 'ar', rus: 'ru', eng: 'en', tur: 'tr', deu: 'de', ota: 'ota', xcl: 'xcl' };

const TRANSCRIPTION_NOTES: Record<string, string> = {
  'digital-edition': 'Taken from another project that edited the text (Ganjoor, Wikisource, the editors of omarfaig.info)',
  'text-layer': "Read from the text layer of the publisher's own PDF",
  scan: 'Typed from page images by OCR or a vision model',
  'web-text': 'Taken from a text a website typed up, with no scan behind it',
  unknown: 'Not recorded',
};

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] ?? 'th'}`;
const fmt = (n: number) => n.toLocaleString('en');

/** Earliest century of an author: from the death year, else the first century the period names */
function centuryOf(a: Fm): number | null {
  if (a.diedYear != null) return Math.floor((a.diedYear - 1) / 100) + 1;
  if (a.bornYear != null) return Math.floor((a.bornYear - 1) / 100) + 1;
  const roman = (a.period as string | undefined)?.match(/\b[IVXLC]+\b/)?.[0];
  if (!roman) return null;
  const v: Record<string, number> = { I: 1, V: 5, X: 10, L: 50, C: 100 };
  let total = 0;
  for (let i = 0; i < roman.length; i++) total += v[roman[i]] < (v[roman[i + 1]] ?? 0) ? -v[roman[i]] : v[roman[i]];
  return total;
}

const OPEN_LICENSES = new Set(['CC0-1.0', 'CC-BY-4.0']);

interface Grant {
  license: string;
  attribution: string | null;
}

/** RFC 4180-ish: quoted fields, doubled quotes, commas and newlines inside quotes */
function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = '';
      if (row.some((v) => v !== '')) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some((v) => v !== '')) rows.push(row);
  const [head, ...body] = rows;
  return (body ?? []).map((r) => Object.fromEntries((head ?? []).map((h, i) => [h.trim(), (r[i] ?? '').trim()])));
}

/**
 * Authors whose rights holders granted an open licence: rows of kind `author` in the korpus
 * repository's permissions/register.csv, keyed by kitabxana author slug. A licence other than
 * CC0 or CC BY (or `withdrawn`) grants nothing.
 */
function readGrants(file: string | undefined): Map<string, Grant> {
  const grants = new Map<string, Grant>();
  if (!file) return grants;
  for (const row of parseCsv(fs.readFileSync(file, 'utf8'))) {
    if (row.kind !== 'author' || !row.covers || !OPEN_LICENSES.has(row.license)) continue;
    grants.set(row.covers, { license: row.license, attribution: row.attribution || null });
  }
  return grants;
}

/** Sources whose text another project edited; a work's sourceId starts with one of these */
const DIGITAL_EDITIONS = ['ganjoor-', 'wikisource-', 'omarfaig-', 'shamela-', 'ergin-'];
const WEB_TEXTS = ['azerall-', 'qanun-'];
/**
 * Books imported by hand or by one-off scripts, not in the configs. From the data README and the
 * collections' own notes: archive.org scans and the «Klassik ədəbiyyatdan seçmələr» page images
 * were read from scans (archive-tarzi-*, archive-mcgill-*: machine-read, then corrected by AI
 * against the scan; anl-99231: AI-typed, not yet checked by an Arabic reader); Cabbarlı's four
 * volumes come from the PDFs' Unicode text layer.
 */
const SCANS = ['archive-', 'kss1-', 'kss2-', 'anl-99231-'];
const TEXT_LAYERS = ['anl-cc-'];

/** sourceId stem → how the works under it were made, from authors.json and config/books */
function workProvenanceIndex(): (sourceId: string | undefined) => Provenance {
  const stems: { stem: string; prov: Provenance }[] = [];
  const authors: AuthorConfig[] = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'config', 'authors.json'), 'utf8'));
  for (const a of authors) {
    const t = a.transcribed;
    for (const book of (Array.isArray(t) ? t : t ? [t] : []) as TranscribedBook[]) {
      stems.push({
        stem: sourceKey(book),
        prov: book.web
          ? { transcription: 'web-text', needs_review: null }
          : { transcription: 'scan', needs_review: book.proofread !== true },
      });
    }
    for (const vol of a.reprint?.volumes ?? []) {
      stems.push({ stem: `anl-${vol.bibid}`, prov: { transcription: 'text-layer', needs_review: false } });
    }
  }
  const booksDir = path.join(DATA_DIR, 'config', 'books');
  for (const file of fs.existsSync(booksDir) ? fs.readdirSync(booksDir) : []) {
    if (!file.endsWith('.json')) continue;
    const book = JSON.parse(fs.readFileSync(path.join(booksDir, file), 'utf8'));
    if (book.id) stems.push({ stem: book.id, prov: { transcription: 'text-layer', needs_review: false } });
  }
  // Longest stem first, so "halle-35518-qurbani" wins over a shorter one it extends
  stems.sort((x, y) => y.stem.length - x.stem.length);

  return (sourceId) => {
    if (!sourceId) return { transcription: 'unknown', needs_review: null };
    const hit = stems.find((s) => sourceId === s.stem || sourceId.startsWith(`${s.stem}-`));
    if (hit) return hit.prov;
    if (DIGITAL_EDITIONS.some((p) => sourceId.startsWith(p))) return { transcription: 'digital-edition', needs_review: false };
    if (WEB_TEXTS.some((p) => sourceId.startsWith(p))) return { transcription: 'web-text', needs_review: null };
    if (SCANS.some((p) => sourceId.startsWith(p))) return { transcription: 'scan', needs_review: true };
    if (TEXT_LAYERS.some((p) => sourceId.startsWith(p))) return { transcription: 'text-layer', needs_review: false };
    return { transcription: 'unknown', needs_review: null };
  };
}

/**
 * A translation's config in config/translations, found by the scan or page it cites in
 * sourceNote, or else by its translator when only one config has them. Every config reads a scan
 * (OCR, or typed when `transcribed`) unless it names a web page with no scan (`sourceUrl` only).
 */
function translationProvenanceIndex(): (fm: Fm) => Provenance {
  const dir = path.join(DATA_DIR, 'config', 'translations');
  const configs: Fm[] = (fs.existsSync(dir) ? fs.readdirSync(dir) : [])
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  const byTranslator = new Map<string, Fm[]>();
  for (const c of configs) if (c.translator) byTranslator.set(c.translator, [...(byTranslator.get(c.translator) ?? []), c]);

  const provOf = (c: Fm): Provenance => {
    const fromWeb = c.sourceUrl && !c.archiveId;
    if (fromWeb && c.transcribed) return { transcription: 'web-text', needs_review: c.proofread !== true };
    return { transcription: 'scan', needs_review: c.proofread !== true };
  };

  return (fm) => {
    const note: string = fm.sourceNote ?? '';
    const cited = configs.filter((c) => (c.archiveId && note.includes(`/${c.archiveId}`)) || (c.sourceUrl && note.startsWith(c.sourceUrl)));
    // Several configs can read the same scan (one per poem of a volume): all must agree
    const pool = cited.length ? cited : byTranslator.get(fm.translator)?.length === 1 ? byTranslator.get(fm.translator)! : [];
    if (!pool.length) {
      // A scan nobody configured: an archive.org item is OCR from page images
      return /archive\.org|\.pdf\b/.test(note) ? { transcription: 'scan', needs_review: true } : { transcription: 'unknown', needs_review: null };
    }
    const provs = pool.map(provOf);
    return { transcription: provs[0].transcription, needs_review: provs.some((p) => p.needs_review !== false) };
  };
}

export const exportDatasetCommand = new Command('export-dataset')
  .description('Write the public-domain texts as an open dataset (JSONL) for language work')
  .option('--out <dir>', 'output directory', path.join(REPO_DIR, 'dataset'))
  .option('--year <n>', 'year the copyright rule is checked against', String(new Date().getFullYear()))
  .option('--permissions <csv>', "the korpus repository's permissions/register.csv: authors under copyright whose rights holders granted an open licence")
  .action((opts: { out: string; year: string; permissions?: string }) => {
    const year = Number(opts.year);
    const grants = readGrants(opts.permissions);
    for (const slug of grants.keys()) if (!fs.existsSync(path.join(DATA_DIR, 'authors', `${slug}.md`))) {
      throw new Error(`permissions: no kitabxana author "${slug}"`);
    }
    fs.mkdirSync(opts.out, { recursive: true });

    // ── authors ──
    const authors = new Map<string, Fm>();
    for (const file of walkMd(path.join(DATA_DIR, 'authors'))) {
      const { fm } = read(file);
      if (fm.slug) authors.set(fm.slug, fm);
    }
    const pdAuthor = (a: Fm | undefined) => !!a && isPublicDomain(a, year);

    const authorsOut = fs.createWriteStream(path.join(opts.out, 'authors.jsonl'));
    for (const a of authors.values()) {
      authorsOut.write(
        JSON.stringify({
          slug: a.slug,
          name_az: a.nameAz,
          name_ru: a.nameRu ?? null,
          name_en: a.nameEn ?? null,
          name_fa: a.nameFa ?? null,
          born_year: a.bornYear ?? null,
          born_year_approx: !!a.bornYearApprox,
          died_year: a.diedYear ?? null,
          died_year_approx: !!a.diedYearApprox,
          died_before: a.diedBefore ?? null,
          type: a.type ?? null,
          period: a.period ?? null,
          writing_langs: a.writingLangs ?? [],
          wikidata_id: a.wikidataId ?? null,
          public_domain: pdAuthor(a),
          license: pdAuthor(a) ? 'public-domain' : grants.get(a.slug)?.license ?? null,
        }) + '\n',
      );
    }
    authorsOut.end();

    // ── collections (titles only) ──
    const collections = new Map<string, Fm>();
    for (const file of walkMd(path.join(DATA_DIR, 'collections'))) {
      const { fm } = read(file);
      if (fm.slug) collections.set(fm.slug, fm);
    }

    const excluded: string[] = ['kind,id,author,reason'];
    const stats = {
      year,
      works: { included: 0, words: 0, byLang: {} as Record<string, number>, wordsByLang: {} as Record<string, number>, bySource: {} as Record<string, number>, byGenre: {} as Record<string, number>, byTranscription: {} as Record<string, number>, needsReview: {} as Record<string, number>, byLicense: {} as Record<string, number>, authors: 0 },
      translations: { included: 0, words: 0, byPair: {} as Record<string, number>, byTranslator: {} as Record<string, number>, byTranscription: {} as Record<string, number>, needsReview: {} as Record<string, number> },
      excluded: { works: {} as Record<string, number>, translations: {} as Record<string, number> },
    };
    const includedAuthors = new Set<string>();
    // Words and needs_review values per transcription, for the card
    const trWords: Record<string, number> = {};
    const trReview: Record<string, Set<string>> = {};
    const workProv = workProvenanceIndex();
    const translationProv = translationProvenanceIndex();

    // ── works ──
    const workIndex = new Map<string, { lang: string; included: boolean; author: string }>();
    const worksOut = fs.createWriteStream(path.join(opts.out, 'works.jsonl'));
    for (const file of walkMd(path.join(DATA_DIR, 'works'))) {
      const { fm, body } = read(file);
      const author = authors.get(fm.authorSlug);
      const id = fm.sourceId ?? fm.slug;
      let reason: string | null = null;
      if (fm.hold) reason = 'held';
      else if (!author) reason = 'unknown author';
      else if (!body) reason = 'translation only';
      else if (!pdAuthor(author) && !grants.has(fm.authorSlug)) reason = 'author not public domain';
      workIndex.set(fm.slug, { lang: fm.originalLang, included: !reason, author: fm.authorSlug });
      if (reason) {
        excluded.push(['work', id, fm.authorSlug, reason].map(csvCell).join(','));
        count(stats.excluded.works, reason);
        continue;
      }
      const lang = fm.originalLang as string;
      const n = words(body);
      const prov = workProv(fm.sourceId);
      const collection = fm.collectionSlug ? collections.get(fm.collectionSlug) : undefined;
      worksOut.write(
        JSON.stringify({
          id,
          slug: fm.slug,
          url: `https://kitabxana.az/works/${fm.slug}`,
          title: fm.titleAz,
          title_ru: fm.titleRu ?? null,
          title_en: fm.titleEn ?? null,
          title_fa: fm.titleFa ?? null,
          author: fm.authorSlug,
          author_name: author!.nameAz,
          author_died_year: author!.diedYear ?? null,
          license: pdAuthor(author) ? 'public-domain' : grants.get(fm.authorSlug)!.license,
          attribution: pdAuthor(author) ? null : grants.get(fm.authorSlug)!.attribution,
          collection: fm.collectionSlug ?? null,
          collection_title: collection?.titleAz ?? null,
          order: fm.order ?? null,
          language: ISO[lang] ?? null,
          language_variant: lang,
          script: SCRIPT[lang] ?? null,
          genre: fm.genre ?? null,
          form: fm.form ?? null,
          year: fm.year ?? null,
          year_approx: !!fm.yearApprox,
          source: sourceOf(fm.sourceId),
          source_note: fm.sourceNote ?? null,
          transcription: prov.transcription,
          needs_review: prov.needs_review,
          words: n,
          text: body,
        }) + '\n',
      );
      count(stats.works.byTranscription, prov.transcription);
      count(trWords, prov.transcription, n);
      (trReview[prov.transcription] ??= new Set()).add(String(prov.needs_review));
      count(stats.works.byLicense, pdAuthor(author) ? 'public-domain' : grants.get(fm.authorSlug)!.license);
      count(stats.works.needsReview, String(prov.needs_review));
      includedAuthors.add(fm.authorSlug);
      stats.works.included++;
      stats.works.words += n;
      count(stats.works.byLang, lang);
      count(stats.works.wordsByLang, lang, n);
      count(stats.works.bySource, sourceOf(fm.sourceId));
      count(stats.works.byGenre, fm.genre ?? 'unknown');
    }
    worksOut.end();
    stats.works.authors = includedAuthors.size;

    // ── translations ──
    const pdFile = path.join(DATA_DIR, 'config', 'translators-pd.json');
    const pdTranslators: TranslatorPd[] = fs.existsSync(pdFile) ? JSON.parse(fs.readFileSync(pdFile, 'utf8')) : [];
    const translatorPd = new Map(pdTranslators.map((t) => [t.name, isPublicDomain({ diedYear: t.diedYear }, year)]));

    const trOut = fs.createWriteStream(path.join(opts.out, 'translations.jsonl'));
    for (const file of walkMd(path.join(DATA_DIR, 'translations'))) {
      const { fm, body } = read(file);
      const work = workIndex.get(fm.workSlug);
      const id = path.basename(file, '.md');
      let reason: string | null = null;
      if (fm.hold) reason = 'held';
      else if (!work) reason = 'unknown work';
      else if (!body) reason = 'empty';
      else if (!translatorPd.has(fm.translator)) reason = 'translator not checked';
      else if (!translatorPd.get(fm.translator)) reason = 'translator not public domain';
      else if (!pdAuthor(authors.get(work.author)) && !grants.has(work.author)) reason = 'author not public domain';
      if (reason) {
        excluded.push(['translation', id, fm.translator ?? '', reason].map(csvCell).join(','));
        count(stats.excluded.translations, reason);
        continue;
      }
      const n = words(body);
      const prov = translationProv(fm);
      trOut.write(
        JSON.stringify({
          id,
          work_slug: fm.workSlug,
          // null when the original is not in works.jsonl (a translation-only work)
          work_id_in_dataset: work!.included ? fm.workSlug : null,
          source_language_variant: work!.lang,
          language: ISO[fm.language] ?? null,
          language_variant: fm.language,
          script: SCRIPT[fm.language] ?? null,
          type: fm.type ?? 'TRANSLATION',
          translator: fm.translator,
          year: fm.year ?? null,
          source_note: fm.sourceNote ?? null,
          transcription: prov.transcription,
          needs_review: prov.needs_review,
          words: n,
          text: body,
        }) + '\n',
      );
      count(stats.translations.byTranscription, prov.transcription);
      count(stats.translations.needsReview, String(prov.needs_review));
      stats.translations.included++;
      stats.translations.words += n;
      count(stats.translations.byPair, `${work!.lang}→${fm.language}`);
      count(stats.translations.byTranslator, fm.translator);
    }
    trOut.end();

    fs.writeFileSync(path.join(opts.out, 'excluded.csv'), excluded.join('\n') + '\n');

    // ── dataset card ──
    const centuries = [...includedAuthors].map((slug) => centuryOf(authors.get(slug)!)).filter((c): c is number => c != null);
    const byTr = stats.works.byTranscription;
    const langs = Object.keys(stats.works.byLang).sort((x, y) => stats.works.wordsByLang[y] - stats.works.wordsByLang[x]);
    const hfLangs = [...new Set([...langs, ...Object.keys(stats.translations.byPair).map((p) => p.split('→')[1])].map((l) => HF_LANG[ISO[l]]).filter(Boolean))];
    const vars: Record<string, string> = {
      date: new Date().toISOString().slice(0, 10),
      year: String(year),
      works: fmt(stats.works.included),
      words: fmt(stats.works.words),
      authors: fmt(stats.works.authors),
      authorRows: fmt(authors.size),
      translations: fmt(stats.translations.included),
      translationWords: fmt(stats.translations.words),
      excludedWorks: fmt(stats.excluded.works['author not public domain'] ?? 0),
      arabicScriptWorks: fmt(stats.works.byLang.AZ_ARABIC ?? 0),
      unknownWorks: fmt(byTr.unknown ?? 0),
      licenseYaml: stats.works.byLicense['CC-BY-4.0']
        ? 'license: other\nlicense_name: public-domain-cc0-and-cc-by-4.0\nlicense_link: README.md'
        : 'license: cc0-1.0',
      permittedLine: (() => {
        const n = (stats.works.byLicense['CC0-1.0'] ?? 0) + (stats.works.byLicense['CC-BY-4.0'] ?? 0);
        if (!n) return '';
        const who = [...includedAuthors].filter((slug) => !pdAuthor(authors.get(slug))).length;
        return `- **Permitted works.** ${fmt(n)} works by ${fmt(who)} ${who === 1 ? 'author' : 'authors'} still under copyright are included because their rights holders granted an open licence in writing: CC0 or CC BY 4.0, as each row's \`license\` says. Credit CC BY rows as their \`attribution\` says.\n`;
      })(),
      earliest: centuries.length ? `the ${ordinal(Math.min(...centuries))} century` : 'the classical period',
      translatorList: pdTranslators.filter((t) => stats.translations.byTranslator[t.name]).map((t) => `${t.name} (d. ${t.diedYear})`).join(', '),
      languageYaml: hfLangs.map((l) => `- ${l}`).join('\n'),
      languageTable: langs.map((l) => `| ${LANGUAGE_NAMES[l] ?? l} | \`${l}\` | ${fmt(stats.works.byLang[l])} | ${fmt(stats.works.wordsByLang[l])} |`).join('\n'),
      genreTable: Object.entries(stats.works.byGenre).sort((x, y) => y[1] - x[1]).map(([g, n]) => `| \`${g}\` | ${fmt(n)} |`).join('\n'),
      transcriptionTable: Object.keys(byTr).sort((x, y) => byTr[y] - byTr[x]).map((t) => {
        const review = [...(trReview[t] ?? [])].map((v) => (v === 'null' ? 'null' : v)).sort().join(' / ');
        return `| \`${t}\` | ${TRANSCRIPTION_NOTES[t] ?? ''} | ${fmt(byTr[t])} | ${fmt(trWords[t] ?? 0)} | ${review} |`;
      }).join('\n'),
    };
    const template = fs.readFileSync(path.join(__dirname, 'dataset-card.md'), 'utf8');
    const card = template.replace(/\{\{(\w+)\}\}/g, (m, key) => {
      if (!(key in vars)) throw new Error(`dataset-card.md: no value for ${m}`);
      return vars[key];
    });
    fs.writeFileSync(path.join(opts.out, 'README.md'), card);
    fs.writeFileSync(path.join(opts.out, 'stats.json'), JSON.stringify(stats, null, '\t') + '\n');

    console.log(`Works: ${stats.works.included} (${stats.works.words.toLocaleString('en')} words, ${stats.works.authors} authors)`);
    console.log(`Translations: ${stats.translations.included} (${stats.translations.words.toLocaleString('en')} words)`);
    console.log('Works by transcription:', stats.works.byTranscription, 'needs review:', stats.works.needsReview);
    console.log('Translations by transcription:', stats.translations.byTranscription, 'needs review:', stats.translations.needsReview);
    console.log('Excluded works:', stats.excluded.works);
    console.log('Excluded translations:', stats.excluded.translations);
    console.log(`Written to ${opts.out}`);
  });
