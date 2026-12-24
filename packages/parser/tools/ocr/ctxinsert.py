#!/usr/bin/env python3
"""Put confirmed inserts (pcrops marks.json + result*.tsv of an INSERT-only run) into a finished text by context:
the last words before and the first words after the mark are found next to each other in the text and the
inserted words go between. Only unambiguous places are changed; the rest are listed.
usage: python3 -I ctxinsert.py <workdir> <text.md>   (edits text.md in place, prints a report)"""
import glob, json, re, sys

wd, target = sys.argv[1], sys.argv[2]
res = {}
for f in glob.glob(f'{wd}/result*.tsv'):
    for l in open(f, encoding='utf-8'):
        if '\t' in l:
            i, v = l.rstrip('\n').split('\t', 1); res[i.strip()] = v.strip()
marks = json.load(open(f'{wd}/marks.json', encoding='utf-8'))
t = open(target, encoding='utf-8').read()
W = r'[^\s]*?'
def words(s): return re.findall(r'[\wƏəÖöÜüĞğIıİiŞşÇç’\'-]+', s)
done, amb, miss, skip = 0, [], [], 0
for m in marks:
    r = res.get(m['id'], '')
    if not r or r in ('-', '–', '?') or r.startswith('?'): skip += 1; continue
    pre, post = words(m['pre'])[-2:], words(m['post'])[:2]
    if not pre and not post: miss.append((m['id'], r)); continue
    # already there?
    sep = r'[^\wƏəÖöÜüĞğIıİiŞşÇç]+'
    def pat(ws): return sep.join(re.escape(w) for w in ws)
    already = re.compile(pat(pre + words(r) + post), re.I) if pre or post else None
    if already and already.search(t): skip += 1; continue
    hits = []
    tries = []
    if pre and post: tries.append((pre, post)); tries.append((pre[-1:], post[:1]))
    if pre and not post: tries.append((pre, None))
    if post and not pre: tries.append((None, post))
    for P_, Q_ in tries:
        if P_ and Q_: rx = re.compile('(' + pat(P_) + r')([^\wƏəÖöÜüĞğIıİiŞşÇç]*?)(\s+)(' + pat(Q_) + ')')
        elif P_: rx = re.compile('(' + pat(P_) + r')([^\wƏəÖöÜüĞğIıİiŞşÇç\n]*?)()(?=\s*\n|$)')
        else: rx = re.compile(r'(?:^|\n)()()()(' + pat(Q_) + ')')
        hits = list(rx.finditer(t))
        if len(hits) == 1: break
    if len(hits) == 1:
        h = hits[0]
        punct = h.group(2)
        rr = r
        if P_ and Q_:
            # "hökm, ⟦+sürür,⟧": the word goes before the punctuation that follows the context word
            if punct.strip() and rr.endswith(punct.strip()): rr = rr[:-len(punct.strip())]
            t = t[:h.end(1)] + ' ' + rr + punct + h.group(3) + t[h.start(4):]
        elif P_:
            t = t[:h.end(1)] + punct + ' ' + rr + t[h.end(2):]
        else:
            t = t[:h.start(4)] + rr + ' ' + t[h.start(4):]
        done += 1
    elif hits: amb.append((m['id'], r, m['pre'], m['post']))
    else: miss.append((m['id'], r, m['pre'], m['post']))
open(target, 'w', encoding='utf-8').write(t)
print('inserted', done, 'skipped (none/already)', skip, 'ambiguous', len(amb), 'not found', len(miss))
for x in amb + miss: print('  ', x)
