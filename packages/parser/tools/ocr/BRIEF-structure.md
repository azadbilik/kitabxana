# Structure an OCR'd Azerbaijani verse book for import

Input: a proofread draft (`final.md`) of a scanned book. Output: the same text, structured so the importer cuts it into one work per poem. You edit ONLY the output file you are given (copy final.md to it first, then edit the copy — use a Python script you write in your own scratch folder, plus hand edits). Do not touch the repo.

## Format the importer reads
- `@@ NNN` lines mark scan pages. Keep every one, in order, exactly as they are (even if the page ends up empty).
- `# Title` starts a work (a poem). Everything up to the next `# ` belongs to it. Text before the first `# ` is dropped.
- `### Something` inside a poem: a sub-heading kept inside it (numbered parts `### I`, `### II`, or a named part).
- `// Section name` on its own line: a note where a book section starts (no text). Put one just before the first `# ` of each of the book's own divisions (cycles, "Poemalar", "Satiralar", "Gəraylılar", "Bayatılar" …) when the book has such divisions (see its table of contents near the end, before you delete it).
- `*italic*` lines: epigraphs / dedications under a title ("Şəhidlərimizə" under a title is a dedication → `*Şəhidlərimizə*`).
- Verse: one printed line per line, a blank line between stanzas.
- A line beginning `>>` means "joined to the previous paragraph" — WRONG for verse. In verse remove the `>>` prefix (keep the line as its own line). If `>>` starts a prose paragraph continuing from the previous page, keep it.

## What to fix
1. Titles: in the draft they are mostly in CAPITALS. Rewrite every `# TITLE` in sentence case the Azerbaijani way (İ→i, I→ı when lowercasing): `# DAĞLAR HƏSRƏTİMİ DUYACAQDIMI` → `# Dağlar həsrətimi duyacaqdımı`. Keep proper names capitalised (Bakı, Kəpəz, Dərbənd, Koroğlu, Allah, Ya Rəbbim, Mövlana, Sultan Əhməd, Aşıq Şəmşir, Kəlbəcər, Göyçə, Tərtər …) and the first word capitalised. Keep punctuation (…, ?!, quotes).
2. A title printed on two lines comes out as two `# ` lines in a row → join them into one title (`# AZMAN BABALARIN` + `# CIRTDAN NƏVƏLƏRİ` → `# Azman babaların cırtdan nəvələri`). Check each pair of consecutive `# ` lines against the page image.
3. False titles: a verse line wrongly marked `# ` (lower/mixed case, ends with a comma, reads like a line of the poem, e.g. `# Qələmlə şəkləndi mehri-məhəbbət,`, `# Ağla, inlət meydanı,`) → remove the `# ` so it is a verse line again. Also a dedication/epigraph wrongly as `# ` → `*…*` under the real title. When unsure, LOOK AT THE PAGE IMAGE (path below): real titles are set apart, bold/capitals, centred.
4. Front matter: delete the title page, imprint/ISBN, the presidential-decree page, and any foreword/afterword written by someone other than the author (e.g. "ÖN SÖZ" signed by another writer) — leave their `@@` lines. Delete the table of contents and the colophon (Texniki redaktor, Korrektor, Çapa imzalanmışdır …) at the end, keeping `@@` lines.
5. Footnotes: the author's footnote markers in verse (`gər¹`) — if a footnote text survived in the body as a stray line, move it to the end of that poem as a line `---` then `<sup>1</sup> text`. If no text survived, remove the superscript digit.
6. Running heads / page numbers / OCR junk left between stanzas → delete.
7. A poem whose title repeats one already used is fine (books do that) — but check that two `# ` with the same title in a row is not a duplicate heading of the same poem.
8. Do NOT rewrite spelling or words; this text is proofread. Only structural fixes. If you notice an obvious OCR typo, list it in your report instead of fixing it (unless trivially certain, e.g. `Sülleymanlı`).

## Report back (short)
- number of works (`# ` lines), the `// ` sections you set and their first titles (exactly as in the file — these become the import config),
- what front matter / back matter you removed (page numbers),
- anything you were unsure of (title vs. first line, prose pieces in the book, poems in parts),
- whether the book contains prose (stories, essays) or long poems (poemas) and where — titles + pages.
