---
pretty_name: Kitabxana — open Azerbaijani literature
{{licenseYaml}}
language:
{{languageYaml}}
task_categories:
- text-generation
- translation
tags:
- azerbaijani
- literature
- poetry
- classical-persian
- public-domain
- low-resource
size_categories:
- 10K<n<100K
configs:
- config_name: works
  default: true
  data_files:
  - split: train
    path: works.jsonl
- config_name: translations
  data_files:
  - split: train
    path: translations.jsonl
- config_name: authors
  data_files:
  - split: train
    path: authors.jsonl
---

# Kitabxana: Open Azerbaijani Literature

The part of [kitabxana.az](https://kitabxana.az), an online library of Azerbaijani literature run by the [Azad Bilik project](https://azadbilik.org), that anyone may reuse. It holds {{works}} works by {{authors}} authors, {{words}} words in all, from {{earliest}} to the first half of the 20th century, each with its author, date, genre and the edition it was taken from. It also holds {{translations}} translations in the public domain, aligned to their originals.

Azerbaijani has little clean, well-described text online. Most of what exists is web crawl. This dataset adds the literature: classical poetry, plays, prose and journalism, in the spelling of the editions they come from.

Built on {{date}} by `pnpm parse export-dataset` in [azadbilik/kitabxana](https://github.com/azadbilik/kitabxana). Copyright was checked against {{year}}: rebuild each year and more authors come in.

## Contents

| Config | Rows | Words | What it is |
|---|---|---|---|
| `works` | {{works}} | {{words}} | One row per poem, chapter, act or article, in its original language |
| `translations` | {{translations}} | {{translationWords}} | Public-domain translations, each linked to its original by `work_slug` |
| `authors` | {{authorRows}} | — | Every author in the library, with `public_domain` saying whether their works are in `works` |

### Languages

| Language | `language_variant` | Works | Words |
|---|---|---|---|
{{languageTable}}

Persian makes up much of the dataset because many classical Azerbaijani poets (Nizami, Xaqani, Məhsəti and others) wrote in Persian. Each row's `language_variant` gives the language and script exactly.

### Genres

| Genre | Works |
|---|---|
{{genreTable}}

## Fields

**works**

| Field | Meaning |
|---|---|
| `id` | Stable import key, e.g. `ganjoor-116713` |
| `slug`, `url` | The work's page on kitabxana.az |
| `title`, `title_ru`, `title_en`, `title_fa` | Title in Azerbaijani, and in other languages where known |
| `author`, `author_name`, `author_died_year` | Author slug (joins `authors.slug`), name, year of death |
| `license`, `attribution` | `public-domain`, or the open licence the rights holders granted (`CC0-1.0`, `CC-BY-4.0`) with the credit line to print |
| `collection`, `collection_title`, `order` | The book or cycle the work belongs to, and its place in it |
| `language`, `language_variant`, `script` | ISO 639-3 code, the library's own language code (`AZ_LATIN`, `AZ_ARABIC`, `FA`…), ISO 15924 script |
| `genre`, `form` | `POEM`, `PROSE`, `PLAY`…; for poems the form where known (`GHAZAL`, `RUBAI`…) |
| `year`, `year_approx` | Year written or first printed, where known |
| `source`, `source_note` | Where the text was taken from, and a link to the page or scan |
| `transcription`, `needs_review` | How the text was made and whether it still needs checking (see below) |
| `words`, `text` | Word count and the text, in light Markdown: blank lines between stanzas and paragraphs, `#` headings inside long works, `*…*` and `**…**` for emphasis, and `<sup>` note marks with the note under a rule in a few works |

**translations** has `id`, `work_slug` (the original in `works`; `work_id_in_dataset` is null when the original isn't included), `source_language_variant`, `language`, `language_variant`, `script`, `type`, `translator`, `year`, `source_note`, `transcription`, `needs_review`, `words` and `text`.

**authors** has `slug`, names in Azerbaijani, Russian, English and Persian, birth and death years (with `_approx` flags), `type`, `period`, `writing_langs`, `wikidata_id`, `public_domain` and `license`. Biographies are left out: they come from Wikipedia under CC BY-SA.

## How the Texts Were Made

Every row says how its text got into the library, so you can filter by how much to trust it.

| `transcription` | Meaning | Works | Words | `needs_review` |
|---|---|---|---|---|
{{transcriptionTable}}

`needs_review: true` means the text was typed from page images by OCR or a vision model and nobody has checked it line by line against the scan yet. Expect misread letters, especially ə/ı/i and in Arabic script, and the odd dropped line. Unreadable words are marked `[…]` or `[?]`. Leave these rows out of evaluation sets. The flag clears for a book once it has been proofread.

Spelling follows the source edition, so texts printed in the 1920s–30s Latin alphabet keep that spelling. Editors' forewords and footnotes are left out.

## Rights

- **Texts.** A work is included only if its author died more than 70 years before {{year}} (life + 70, the rule kitabxana.az uses for its downloads). Authors with no death year count only if they were born, or active, long enough ago that no one could still hold rights. Translations are included only when the translator also passes that test: {{translatorList}}.
{{permittedLine}}- **Left out** of this release, though readable on kitabxana.az: {{excludedWorks}} works whose authors died too recently, all translations by modern translators, and folk literature taken from modern anthologies, where the collectors may hold rights.
- **Editions.** Many texts come from 20th-century editions of older works (Soviet-era editions, 2004–2005 state reprints). The texts are public domain. A few countries also protect critical editions for a limited time. `source_note` names the edition of every row.
- **Other projects' texts.** Persian texts come from [Ganjoor](https://ganjoor.net) and many Azerbaijani texts from [Azerbaijani Wikisource](https://az.wikisource.org). The works are public domain, and `source_note` links each one to its page there.
- **This compilation**, its metadata and the fields the project added are dedicated to the public domain under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Credit to kitabxana.az is welcome but not required.

If you hold rights to something here, write to hello@azadbilik.org and it will be taken out.

## Known Gaps

- Azerbaijani in Arabic script, the script of most classical Azerbaijani writing, is still small ({{arabicScriptWorks}} works). Most classical Azerbaijani texts here are modern Latin-script editions.
- {{unknownWorks}} works have no recorded way of being made (`transcription: unknown`).
- There are no train/test splits. Take the evaluation set from `needs_review: false` rows.
