# Proofreading brief: prose marks against line crops

You settle OCR disagreements in an Azerbaijani (Latin-script) book by looking at the printed line.

Input: a batch file (path given in your task). Each line is

    <id><TAB><words before> ⟦A|B⟧ <words after>

or, for text only one engine saw,

    <id><TAB>INSERT? <words before> ⟦+TEXT⟧ <words after>

The image for an id is a strip in the sheet `sheets/sNNN.jpg` of the same work folder, where NNN is the first three digits of the id (id `014-07` → `sheets/s014.jpg`, the strip labelled `014-07`). Each sheet holds up to 10 strips; open each sheet once and settle all its ids.

For each id write one line to the result file (path given in your task):

    <id><TAB><replacement>

- For ⟦A|B⟧: the replacement is exactly what the print shows in place of the marked part, letter for letter: Azerbaijani letters (ə ı İ ö ü ğ ş ç), capitals, punctuation, quotes (“ ” « » ’) and apostrophes as printed. It may equal A, equal B, or be neither. Do not include the words before/after.
- A word broken at the line end with a hyphen ("qarda-" / "şı"): give the whole word without the hyphen when the mark covers it.
- Footnote numbers printed small and raised after a word (¹⁰⁸): write them as `^108^` right where they stand; if the mark is only such a number, the replacement is `^108^`.
- For INSERT?: if TEXT (or part of it) is really printed at that spot and is NOT already in the words before/after, give it as printed; otherwise write `-`. Running heads, page numbers and stray marks are `-`.
- If the strip does not show the place (wrong line), write `?`.
- Do not modernise or correct the print's own spelling: copy it.

Write the result file with the Write tool in one go when done (all ids of the batch, in order). Reply with one line: how many ids written, how many `?`.

**Books printed in Cyrillic** (the strips show Cyrillic print, the draft text is in Latin): give the replacement in today's Azerbaijani Latin letters, transliterated the way the draft around it is (ә→ə, ҝ→g, ғ→ğ, һ→h, ҹ→c, ч→ç, ш→ş, ј→y, ы→ı, ө→ö, ү→ü, х→x, г→q). Hyphenated line-end pieces of a word already in the words after/before (e.g. INSERT? ⟦+sa-⟧ sahibi) are `-`.
