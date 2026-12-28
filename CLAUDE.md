# Kitabxana.az — Azerbaijani Cultural Heritage Portal

## Project structure
- **Monorepo** with pnpm workspaces
- `apps/api` — NestJS backend (port 4000)
- `apps/web` — Next.js 15 frontend (port 3000)
- `packages/shared` — Shared types and constants

## Commands
```bash
pnpm install                    # install all deps
pnpm services:up                # start Postgres (:5433) + Meilisearch (:7700) via docker compose
pnpm services:down              # stop them (data kept in named volumes)
pnpm dev                        # run both api + web in parallel
pnpm dev:api                    # run backend only
pnpm dev:web                    # run frontend only
pnpm db:generate                # prisma generate
pnpm db:migrate                 # prisma migrate dev
pnpm db:seed                    # seed database
pnpm build                      # build everything
pnpm check                      # typecheck every package (no build)
pnpm --dir apps/api test        # API unit tests (vitest)
pnpm --dir apps/web test        # web unit tests (vitest); `pnpm --dir apps/web lint` for ESLint
pnpm --dir apps/api test        # API unit tests (vitest); CI runs both before building images
TEST_DATABASE_URL=<a migrated database> pnpm --dir apps/api test .db.spec   # the API tests that need a real Postgres (the homepage catalog tiles, `works/catalog.db.spec.ts`): each runs in a transaction it rolls back; skipped without the variable, and CI runs them on the a11y fixture library
pnpm --dir apps/web a11y [paths]   # axe-core (WCAG 2.2 A/AA) over every kind of page in a real browser, both themes, desktop and phone, high contrast too, and that no page is wider than a phone's screen (375px, and 320px at the largest text); BASE_URL picks the site (default http://localhost:3000). CI runs it through scripts/a11y-ci.sh on a fixture library (apps/api/prisma/seed-a11y.ts) and a violation stops the deploy; `pnpm --dir apps/web lint` carries jsx-a11y's recommended rules
pnpm --dir apps/api rerender [--dry-run]   # re-render every stored bodyHtml (works, translations) through the sanitising renderer; run after changing common/utils/markdown.ts. In the API container: node dist/scripts/rerender.js
node scripts/smoke.mjs          # check the live site: pages, sitemap, search, a download (BASE_URL overrides); .github/workflows/smoke.yml runs it daily and a failure emails
pnpm parse db-diff [--author <slug>] [--full] [--json <file>]   # which content files are missing from the local database or differ from it (reads only, ~15 s; exit 1 when any do): a correction that is only committed never reaches the site. Run before a sync, then import-md what it lists
scripts/sync-tunnel-db.sh       # copy the local library into the live tunnel DB: content tables only, readers' data untouched (see its header); then POST /api/search/reindex
pnpm parse ocr-book --images <dir> --out <file.md> [--lang aze_cyrl]   # OCR scanned spreads (pNNN.jpg) with Tesseract into the data/proofread format; Cyrillic books are read with the Russian model and resolved to Latin by the site's word list; needs `brew install tesseract` and python3 with Pillow
pnpm parse ocr-book --images <dir> --out <file.md> --lang aze_cyrl --engine vlm   # same, read by a local vision model (Qwen3-VL-30B-A3B via mlx-vlm, ~12 s/page): ~7% word errors on Cyrillic verse vs ~22% for Tesseract; still proofread against the scans. Setup: `uv venv --python 3.12 ~/.local/share/irs-local-ocr && uv pip install --python ~/.local/share/irs-local-ocr/bin/python mlx-vlm` (or set OCR_VLM_PYTHON); the model (~17 GB) downloads on first use
pnpm parse ocr-book --images <dir> --out <file.md> --lang aze_yanalif --engine vlm --single   # 1922–39 Latin-alphabet prints (Halle MENAdoc): each word read every way its look-alike letters allow and the commonest modern form on the site kept; the model's raw pages are cached in <file>.vlm.json so a re-run only re-lays them out
pnpm parse ocr-merge --vlm <vlm.md> --tess <tess.md> --out <merged.md>   # proofread by machine first: read the same pages with both engines (same --from/--to/--single), then merge — agreed words stand, the site's word list settles most differences, ⟦a|b⟧ marks the rest (~2.5% of words on «Nəfəs»), ⟦+…⟧ text the model dropped (it skips whole stanzas sometimes)
pnpm parse ocr-judge --merged <merged.md> --images <dir> --out <judged.md>   # the local vision model settles ⟦a|b⟧ marks, each word on its line cut from the scan, both orders (~80% settled, ~1 in 10 of those wrong on a worn print); what's left, ⟦+…⟧ passages and a sample are checked against the scan by hand
pnpm parse glossary [--dry-run]   # read «Ərəb və fars sözləri lüğəti» (2 vols, Şərq-Qərb 2005; PDFs in packages/parser/data/raw/efsl-1.pdf, efsl-2.pdf) into apps/api/src/glossary/efsl.json, the dictionary behind a tapped word (commit it, rebuild the API); needs poppler
pnpm parse scan-starts [--book anl-8289] [--dry-run]   # after importing a National Library book whose works share one page mark (a play by act, a novel by chapter): OCR the scan pages they span and find where each starts, so a work's PDF download is just its pages; rewrites apps/api/src/downloads/scan-starts.ts (commit it, rebuild the API). OCR'd pages are cached in packages/parser/data/raw/scan-ocr/psm<n>; needs tesseract, poppler, qpdf
pnpm --dir apps/api similar [--galaxy <dir>] [--dry-run]   # after rebuilding the literature galaxy (azadbilik.org sebeke/qalaktika, its README): map its ten-nearest-works lists to Work ids into apps/api/src/works/nearest.json (commit it, rebuild the API); works newer than the galaxy fall back to the theme pick
```

## Live site
- kitabxana.az runs on a Hetzner VPS (`deploy/vps.env`, SSH `deploy@` with `~/.ssh/kitabxana_vps`) behind the Cloudflare tunnel; every push to `main` that passes CI deploys it (`deploy/README.md`). The laptop `deploy/tunnel` stack is no longer live
- Content: import into the local DB, then `scripts/sync-tunnel-db.sh` (targets the VPS, keeps readers' data); purge with `deploy/tunnel/purge-cache.sh`

## Stack
- **Backend**: NestJS 11, Prisma 6, PostgreSQL, Meilisearch, JWT auth
- **Frontend**: Next.js 15 (App Router), next-intl, React 19
- **Languages**: TypeScript throughout

## Key architecture decisions
- **Reading page** is the core experience — every work/poem has its own URL with prev/next navigation within collections
- **Reading modes** — works have translations (AZ, RU, FA, EN); the reading page shows one text at a time (original, or a translation — by default the reader's language) and side by side on `?view=parallel` (stacked beyt by beyt on a phone)
- **Translation-only works** — a work whose original isn't in the library has `body = ''`, `originalLang` the real original's language, and its text as the default translation; the page shows it alone and says the original is absent, downloads skip it, and `wordCount` comes from the translation (trigger, migration `20261122120000_translation_only_word_count`)
- **Markdown** for work body storage, rendered to HTML and cached in `bodyHtml`. `renderMarkdown` (`apps/api/src/common/utils/markdown.ts`) sanitises to an allow-list of the tags the library uses; raw HTML in a text is dropped. The parser's importers render on their own (trusted input)
- **`@@index([collectionId, order])`** on Work — the compound index powers prev/next queries
- **Translations**: several per language are allowed (different translators); `isDefault` marks the one shown first per work + language, and the first one added becomes the default (one default per work + language is a partial unique index, in a migration only: Prisma's schema cannot express it). The reading page switches versions via `?tr=<id>`
- **Submissions** use a single table with JSON payload, type-discriminated; the payload is validated against per-type classes (`submissions/dto/public-submission.dto.ts`) when sent and again at approval, and only those fields reach the created row
- **Visibility**: readers see published works of published authors (`VISIBLE_WORK` in `works.service.ts`); `?all=true` on the works and authors lists counts only with an editor's token. Public GETs send `Cache-Control` through `@PublicCache()`, never for a request with a token or cookie
- **API errors**: Prisma errors map to 409 / 404 / 400 in `common/filters/prisma-exception.filter.ts`; `GET /api/health` checks the database; the environment is validated at boot (`common/env.ts`)
- **Rate limits** use the visitor's address from `clientIp` (`common/guards/client-ip-throttler.guard.ts`): `CF-Connecting-IP` as passed on by Caddy, IPv6 by /64
- **Reader accounts** (`apps/api/src/account`, `apps/api/src/library`): sign-in by emailed 6-digit code or Google, no passwords; the session is an HttpOnly cookie scoped to `/api`, so pages stay identical and edge-cacheable for everyone. All per-reader UI (saved, read marks, reading position, book want/reading/read, lists, shelf at `/refim`) loads in the browser (`apps/web/lib/account.ts`, `lib/library.ts`); writes need the `x-kitabxana: 1` header. A book's status follows its parts by the rules in `library/rules.ts` (`pnpm --dir apps/api test`). Mail and Google are off until `MAIL_API_KEY` / `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` are set (without the mail key, development logs the code; production offers no email sign-in). The poem of the day is posted to Telegram once a day when `TELEGRAM_BOT_TOKEN` + `TELEGRAM_CHANNEL` are set (`apps/api/src/telegram`, hour in `TELEGRAM_POST_HOUR`, Baku time)
- **Word glossary**: tapping a word of an Azerbaijani (Latin-script) text opens its entry from «Klassik Azərbaycan ədəbiyyatında işlənən ərəb və fars sözləri lüğəti» (2005, some 19,500 articles). The API holds the dictionary in memory from `apps/api/src/glossary/efsl.json` (no table, nothing to sync) and answers `GET /api/glossary?w=<word>`: the word as written, a set phrase («abi-həyat»), or the stem under its suffixes («dərdimdən» → dərd), by the rules in `glossary/lookup.ts` (`pnpm --dir apps/api test`); everyday words spelt like an entry (bir, mən, qara) are listed there and find nothing. The web side is `components/reading/WordGloss.tsx` (off in Aa › Dictionary); a word the dictionary lacks does nothing
- **Works that read alike**: the block of other poets' works at the foot of a work page (`GET /api/works/:slug/others`) shows, one per poet, the visible works whose text reads most like this one (BAAI/bge-m3 embeddings from the literature galaxy on azadbilik.org, held in memory from `apps/api/src/works/nearest.json`, no table: `works/similar.ts`); the heading then links to the galaxy on that work. A work the index lacks, or with fewer than two visible neighbours, gets poems on a shared theme as before
- **Reading time**: `Work.wordCount` is set by a database trigger on every write of `body` (migration `20261119120000_work_word_count`; importers and raw SQL get it free, never set it in code); `apps/web/lib/reading-time.ts` turns it into minutes (verse 120 wpm, prose 180) shown on the work page, on work cards and per part plus in total on a book's page
- **Books that are one work**: a novel, a masnavi or a play is imported one Work per chapter or act; `Collection.isWhole` marks such a book, so shelves say "N fəsil" instead of "N əsər" and an author's count of works (list, sort, `minWorks`, tree) takes it as one. A play counts its acts or scenes from the parts' titles ("5 pərdə", "4 məclis", "21 şəkil", cast list left out: `collections/parts.ts`). Set it when importing one
- **Author kinds**: `Author.type` is the main kind; `secondType` (optional, set in the admin) puts an author in a second list too (Axundzadə: playwrights and philosophers). Lists and counts by kind take both; the philosophers' list also shows authors with a single work
- **Work slugs** are readable (`fuzuli-qezel-7`). `Work.sourceId` is the stable import key (e.g. `ganjoor-116713`); renamed slugs go into `previousSlugs` and old URLs 308-redirect (middleware for legacy slugs, page fallback otherwise). Authors and collections have no such field: when two are merged, add the old paths to `apps/web/lib/moved.ts`. A file that replaces another work lists its slug in `previousSlugs`: the import archives the replaced row once the kept work is published (`retire.ts`)

## i18n
- Three UI languages: az (default), ru, en
- next-intl for frontend routing: Azerbaijani has no prefix (`/works/...`), then `/ru/...`, `/en/...`. Build links with `localePath(locale, path)` from `apps/web/lib/i18n.ts`; old `/az/...` URLs 308 to the unprefixed path (middleware)
- Message files in `apps/web/messages/`
- The browser gets only the namespaces listed in `apps/web/lib/client-messages.ts`: the common ones from the layout, others by wrapping the component in `<PageMessages of="…">`. A client component that uses a new namespace needs it added there (a test checks)

## Design
One design, **Nar**, in light and dark; readers may switch to the **Gazette** look (header button, `localStorage.skin`, `<html data-skin="gazette">`, `styles/gazette.css` re-skins Nar: tokens, type, edges, ornaments, never layout). Full system in `apps/web/DESIGN.md`.
- A bookshop you read in (LitRes-like, calmer): white pages, ink text, grey surfaces, one pomegranate `#A81E28`; Inter for the interface, Literata for titles and reading; books shown as generated covers (`components/works/BookCover.tsx`, six cloth colours and four stamped motifs picked per book) on shelves (`Shelf.tsx`)
- Base rules and shared components in `apps/web/styles/globals.css`; Nar's tokens and restyling in `apps/web/styles/nar.css`, whose rules start with `:root` so they outrank the base rule for the same selector. Fonts are files in the repository (`apps/web/public/fonts`, rules in `styles/fonts.css` and `styles/fonts-full.css`; `node apps/web/scripts/fetch-fonts.mjs` takes a new version), never `next/font/google`: the build must not depend on Google
- Theme via `[data-theme]` (OS preference until the reader chooses, `localStorage.theme`), set before paint by the inline script in `app/layout.tsx`
- Pages never set cookies (HTML is edge-cached for everyone); anything per reader loads in the browser
- Accessibility: the reader's settings on `/accessibility` (contrast, text size, spacing, legible typeface, motion, letter shortcuts) are `localStorage.a11y`, set on `<html>` as `data-*` before paint (`lib/a11y.ts`, `styles/a11y.css`); the page's statement is `content/pages/accessibility.<locale>.md` — keep its lists of what works and what doesn't true. The root font size is the browser's (100%), never a fixed px
- Offline reading: `apps/web/public/sw.js` keeps the work and book pages a reader has opened (newest 300) and the app's static files; pages always come from the network when there is one, and nothing under `/api` or `/admin` is stored
- Unknown URLs must answer 404 and moved ones 308: don't add `loading.tsx` to routes that can call `notFound()` or redirect (a loading boundary sends a 200 first)
- Links in lists, shelves and menus carry `prefetch={false}`: prefetches go to the origin, not the edge cache
