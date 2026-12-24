# OCR proofreading tools

Helper scripts used around `pnpm parse ocr-book / ocr-merge / ocr-judge` when a scanned book is turned into a
`data/proofread` file. They are run by hand, one book at a time, from a work folder outside the repository
(scans and drafts are not kept here). Python: the OCR venv of the main README
(`~/.local/share/irs-local-ocr/bin/python -I`, has Pillow and PyMuPDF); the text-only ones run on any python3.

The word list (`voc.pkl`, a Counter of every word in the library) is not in the repository: build it with
`mkvoc.py`; tools read it from `$KITABXANA_VOC` (default `~/kitabxana-scans/tools/voc.pkl`).

| Step | Tools |
| --- | --- |
| Fetch a National Library book in the reader's own tab | `fetchloop.js`, `fetchloop-w.js` (paste in the page), `unbundle_bin.py`, `jpgs2pdf.py` |
| Cut spreads into pages | `split.py` (ink is judged against the paper, so grey-ink prints keep their edge letters), `splitdir.sh`, `widesplit.py`, `resplitcheck.py`, `edgecheck2.py` |
| Crop sheets for settling `⟦a|b⟧` marks against the scan | `sheets.py`, `sheets_cyrl.py` (verse), `pcrops.py`, `pcrops_cyr.py` (prose), `lcrops.py`; briefs for the helpers that read them: `BRIEF-*.md`, `BRIEF-cyr-retype.tmpl` |
| Apply what was settled | `apply2.py`, `applyfix.py`, `ctxinsert.py`, `repair_merge.py`, `repfilter.py` |
| Clean a settled text | `rejoin.py`, `unwrap.py`, `strayjoin.py`, `joinpages.py` (lines and paragraphs), `kgfix.py`, `cyrfix.py` (k/g, c/ç and Cyrillic look-alikes against the word list), `unknown.py` (words the library has never seen), `wdiff.py` |
| Typed editions with a Latin transcription beside the Arabic-script line (Firuz Rəfahi Ələmdari's) | `refahi/lib.py`, `refahi/fixer.py`: a Latin word must fit the consonants of its Arabic-script twin, else the one-letter neighbour from the word list that does is taken. Use plain `pdftotext` where `-layout` scrambles the columns |

Everything here drafts; the text still has to be read against the scan.
