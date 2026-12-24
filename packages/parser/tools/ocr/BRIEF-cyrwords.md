# Fix Cyrillic-reading slips in a transliterated Azerbaijani book

The book was printed in Azerbaijani Cyrillic and read by OCR into modern Latin. The draft (path in your task) is structured and proofread at the marks, but words the OCR misread remain. You get a list of words our library has never seen (`page<TAB>word<TAB>all pages it occurs on`) for your page range. Many are genuine (rare words, names, dialect, Russian loans, the book's own spellings like `tə'sir`) — leave those. Fix the ones that are slips.

Typical slips of this print: к read as k where the word needs g (`kəldi`→`gəldi`, `közləyir`→`gözləyir`); ч as ç where it needs c (`neçə` how-many vs `necə` how, `-açaq/-əçək`→`-acaq/-əcək`, `bacı`); г as q where ğ is needed (`dağ`, `-dığı/-diyi`) or g; е/ə mixed up; ı/i; ö/o, ü/u; doubled or dropped letters; a line-break hyphen left inside a word (`gö-zəl`→`gözəl`, but keep real compounds like `bir-birinə`); stray Cyrillic letters (`җ`→`c`, `ҳ`→`h`, `Қ`→`G/Q`, `ў`→`ü`); digits inside words (`dikbaşlıqında 3`) that are OCR junk.

Method: for each word, look at its line in the draft (grep it) and decide from grammar and sense; open the page image (path in your task, `pNNN.jpg`, NNN = the `@@` number) only when that can't decide. Fix every occurrence in your page range of the same slip.

Do NOT edit the draft. Write your fixes to the file named in your task, one per line: `page<TAB>old<TAB>new`, where `old` is an exact substring of that page's text (include a neighbouring word if the bare word is ambiguous on that page) and `new` its replacement. Append as you go. Reply briefly: number of fixes, notable doubtful ones.
