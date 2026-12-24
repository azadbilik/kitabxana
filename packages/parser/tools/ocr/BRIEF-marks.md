# Decide OCR disagreement marks from page crops

You proofread OCR of an Azerbaijani (Latin-script) book. Two OCR engines disagreed at some places; decide each from the printed scan.

Folder (given in your task) `.../sheets`:
- `list.tsv`: one row per item: `n <TAB> page <TAB> mark <TAB> the whole draft line/paragraph containing the mark` (rows may end "(NO CROP)").
- `sNN.jpg`: 15 items per sheet (items 1–15 on s01, 16–30 on s02, …), each numbered at the left with a crop of the printed line.
- Page images for NO CROP items or anything unclear: given in your task, `pNNN.jpg` (NNN = page column).

Marks: `⟦a|b⟧` two readings — decide what is PRINTED. `⟦+text⟧` a passage one engine dropped, confirmed on the page.

Write your decisions file (path in your task): exactly one line per item in YOUR range, `n<TAB>value`, in order. Values:
- the printed text (replaces the whole mark; keep attached punctuation; may be neither option);
- empty value (`n<TAB>`) if the mark is junk (running head, page number, garbage);
- `INS` for a ⟦+…⟧ passage that is right as given, or the corrected passage text (use `\n` for a line break inside);
- `DELLINE` to drop the whole draft line/paragraph (a running head);
- `LINE:<whole corrected line/paragraph>` if it is mangled beyond a word fix (`\n` for breaks). If two marks share a line and you use LINE: on the first, give the second an empty value.
Each mark gets its own row.

Rules: transcribe as printed; don't modernise; ə ı ö ü ğ ç ş matter (ı/i and ə/e are the commonest OCR slips). Look at every crop. Append to the file after each sheet so nothing is lost. Edit no other file. Reply briefly: count, how many neither-option, INS/DELLINE/LINE counts, unsure items.
