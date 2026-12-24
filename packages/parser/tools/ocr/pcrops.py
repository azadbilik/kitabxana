"""Prose line-crop proofreading. Usage:
  pcrops.py make  <workdir> <judged.md> <imgdir>   -> workdir/marks.json, sheets/, batchN.txt  (needs workdir/tsv/pNNN.tsv)
  pcrops.py apply <workdir> <judged.md> <out.md>   -> resolves every mark with workdir/result*.tsv
"""
import sys, os, re, csv, json, difflib, glob
MARK = re.compile(r'⟦(\+)?([^|⟧]*)(?:\|([^⟧]*))?⟧')
def pages(text):
    return [(int(m.group(1)), m.group(2)) for m in re.finditer(r'^@@ (\d+)\n(.*?)(?=^@@ |\Z)', text, re.S | re.M)]
def clean(s): return MARK.sub(lambda m: '' if m.group(1) else m.group(2), s)
def words(k, tsvdir):
    out = []
    p = f'{tsvdir}/p{k:03d}.tsv'
    if not os.path.exists(p): return out
    for r in csv.DictReader(open(p), delimiter='\t', quoting=csv.QUOTE_NONE):
        if r['level'] != '5' or not r['text'].strip(): continue
        x, y, w, h = (int(r[c]) for c in ('left', 'top', 'width', 'height'))
        out.append((r['text'], (int(r['block_num']), int(r['par_num']), int(r['line_num'])), (x, y, x + w, y + h)))
    return out
def norm(s): return re.sub(r'[^\wəöüğışç]', '', s.lower())
def locate(ws, left, mid, right, start=0):
    q = left + mid + right
    if not ws or not q: return None, 0, start
    qs = ' '.join(norm(t) for t in q)
    best, bi = 0, None
    for i in range(max(0, start), len(ws)):
        win = ' '.join(norm(t[0]) for t in ws[i:i + len(q)])
        r = difflib.SequenceMatcher(None, qs, win, autojunk=False).quick_ratio()
        if r < best: continue
        r = difflib.SequenceMatcher(None, qs, win, autojunk=False).ratio()
        if r > best: best, bi = r, i
    if bi is None: return None, 0, start
    a = bi + len(left); b = max(a, a + len(mid) - 1)
    return ws[min(a, len(ws) - 1):min(b, len(ws) - 1) + 1], best, a
def make(wd, judged, imgdir):
    from PIL import Image, ImageDraw, ImageFont
    os.makedirs(f'{wd}/sheets', exist_ok=True)
    marks = []
    for k, body in pages(open(judged).read()):
        ws = None; at = 0
        for m in MARK.finditer(body):
            if ws is None: ws = words(k, f'{wd}/tsv')
            pre = clean(body[:m.start()]).split()[-4:]
            post = clean(body[m.end():]).split()[:4]
            # stop context at a line break
            lb = body[:m.start()].rfind('\n'); pre = clean(body[lb + 1:m.start()]).split()[-4:]
            nb = body.find('\n', m.end()); post = clean(body[m.end():nb if nb >= 0 else None]).split()[:4]
            mid = (m.group(2) if m.group(1) else (m.group(2) or m.group(3) or '')).split()
            hit, score, pos = locate(ws, pre, mid, post, at - 3)
            if score < .6:
                hit2, score2, pos2 = locate(ws, pre, mid, post, 0)
                if score2 > score + .1: hit, score, pos = hit2, score2, pos2
            if score >= .6: at = pos
            marks.append({'k': k, 'raw': m.group(0), 'ins': bool(m.group(1)), 'a': m.group(2), 'b': m.group(3),
                          'pre': ' '.join(pre), 'post': ' '.join(post), 'score': round(score, 2),
                          'lines': sorted({h[1] for h in hit}) if hit else []})
    font = ImageFont.load_default()
    N = 10
    for i, mk in enumerate(marks): mk['id'] = f'{i // N + 1:03d}-{i % N + 1:02d}'
    for s in range(0, len(marks), N):
        crops = []
        for mk in marks[s:s + N]:
            im = Image.open(f'{imgdir}/p{mk["k"]:03d}.jpg').convert('L'); W, H = im.size
            ws = words(mk['k'], f'{wd}/tsv')
            allb = [w[2] for w in ws] or [(0, 0, W, H)]
            X0 = max(0, min(b[0] for b in allb) - 15); X1 = min(W, max(b[2] for b in allb) + 15)
            lb = [w[2] for w in ws if w[1] in mk['lines']]
            if lb and mk['score'] >= .45:
                y0 = min(b[1] for b in lb); y1 = max(b[3] for b in lb); lh = max(20, (y1 - y0) // max(1, len(mk['lines'])))
                n = 1.3 if mk['ins'] else .3
                c = im.crop((X0, max(0, int(y0 - lh * n - 4)), X1, min(H, int(y1 + lh * n + 4))))
            else:
                c = im.crop((X0, 0, X1, H)); mk['whole'] = True
            sc = 900 / c.size[0]; c = c.resize((900, max(1, int(c.size[1] * sc))))
            crops.append((mk['id'], c))
        out = Image.new('L', (920, sum(c.size[1] + 22 for _, c in crops)), 255); d = ImageDraw.Draw(out); y = 0
        for lab, c in crops:
            d.text((4, y + 4), lab, fill=0, font=font); out.paste(c, (10, y + 20)); y += c.size[1] + 22
        out.save(f'{wd}/sheets/s{s // N + 1:03d}.jpg', quality=82)
    json.dump(marks, open(f'{wd}/marks.json', 'w'), ensure_ascii=False, indent=0)
    per = 150
    for bi in range(0, len(marks), per):
        with open(f'{wd}/batch{bi // per + 1}.txt', 'w') as f:
            for mk in marks[bi:bi + per]:
                if mk['ins']: f.write(f"{mk['id']}\tINSERT? {mk['pre']} ⟦+{mk['a']}⟧ {mk['post']}\n")
                else: f.write(f"{mk['id']}\t{mk['pre']} ⟦{mk['a']}|{mk['b']}⟧ {mk['post']}\n")
    print(len(marks), 'marks', sum(1 for m in marks if m.get('whole')), 'whole-page crops', (len(marks) + N - 1) // N, 'sheets', (len(marks) + per - 1) // per, 'batches')
def apply(wd, judged, out, drop_note_inserts='1'):
    res = {}
    for f in sorted(glob.glob(f'{wd}/result*.tsv')):
        for l in open(f):
            if '\t' in l: i, t = l.rstrip('\n').split('\t', 1); res[i.strip()] = t
    marks = json.load(open(f'{wd}/marks.json'))
    text = open(judged).read(); it = iter(marks); miss = 0; outp = []; dropped = 0
    PG = pages(text)
    def grams(t):
        w = re.findall(r'\w+', clean(t).lower()); return {' '.join(w[i:i + 4]) for i in range(max(0, len(w) - 3))}
    near = {}
    for idx, (k, body) in enumerate(PG):
        near[k] = set().union(*[grams(PG[j][1]) for j in range(max(0, idx - 1), min(len(PG), idx + 2))])
    for k, body in PG:
        o = []; pos = 0
        for m in MARK.finditer(body):
            if m.start() < pos: continue
            mk = next(it); assert mk['raw'] == m.group(0), (mk['raw'], m.group(0))
            o.append(body[pos:m.start()]); pos = m.end()
            r = res.get(mk['id'])
            if r is None or r.strip() == '?':
                miss += r is None; r = mk['a'] if mk['ins'] else (mk['a'] if mk['a'] not in ('–', '') else mk['b'] or '')
            r = r.strip()
            if drop_note_inserts == '1':
                r = re.split(r'\s?\^\d+\*?\^\*?\s+(?=[A-ZƏÖÜÇŞİĞ“"(*«])', r)[0].strip()
            if mk['ins']:
                if r in ('-', '—', '∅') or (drop_note_inserts == '1' and re.match(r'^(\^\d+\^|\d{1,3}\*?\s)', r)): continue
                g = grams(r)
                if g and len(g & near[k]) / len(g) > .4: dropped += 1; continue
                o.append(' ' + r + ' '); continue
            if r in ('-', '—', '∅'): r = ''
            a = (mk['a'] or ''); mm = None
            if a.endswith('-') and not r.endswith('-'):
                stem = a.rstrip('-'); rest = r[len(stem):] if r.startswith(stem) else ''
                mm = re.match(r'\s*' + re.escape(rest) + r'(?=[\s.,;:!?”"»)]|$)', body[pos:]) if len(rest) >= 1 else None
                if mm: pos += mm.end()
            o.append(r)
            if mm and '\n' in mm.group(0): o.append('\n')
        o.append(body[pos:])
        outp.append(f'@@ {k:03d}\n' + ''.join(o))
    s = ''.join(outp); s = re.sub(r'[ \t]{2,}', ' ', s); s = re.sub(r' +\n', '\n', s)
    open(out, 'w').write(s); print('missing results', miss, 'dup inserts dropped', dropped)
if __name__ == '__main__':
    {'make': make, 'apply': apply}[sys.argv[1]](*sys.argv[2:])
