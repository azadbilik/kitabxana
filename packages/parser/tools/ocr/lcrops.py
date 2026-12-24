#!/usr/bin/env python3
"""Line-crop proofreading for verse / short-line books (Həqiqi method, 2026-12-19). Works on merged.md, so it covers every
⟦a|b⟧ the two engines disagreed on (the judge's own settlements are ~40% wrong, never trust them) and ⟦+…⟧ inserts.
Each marked line is matched to its Tesseract line box (tsv/pNNN.tsv) and cut from the page image, 8 strips per sheet.

  lcrops.py make  <wd> <merged.md> <imgdir> [nbatches=3]  -> wd/items.json, wd/sheets/sNNN.jpg, wd/batchN.txt
  lcrops.py apply <wd> <merged.md> <out.md>               -> every marked line replaced by wd/result*.tsv (else first reading)

Lines longer than 110 chars (prose paragraphs) are skipped here: list them with 'make' output and use pcrops.py for them.
Run with ~/.local/share/irs-local-ocr/bin/python (Pillow)."""
import csv, difflib, glob, json, os, re, sys

LET = 'A-Za-zƏəÖöÜüĞğIıİiŞşÇç'
MARK = re.compile(r'⟦(\+)?([^|⟧]*)(?:\|([^⟧]*))?⟧')
def pages(text): return [(int(m.group(1)), m.group(2)) for m in re.finditer(r'^@@ (\d+)\n(.*?)(?=^@@ |\Z)', text, re.S | re.M)]
def low(s): return s.replace('I', 'ı').replace('İ', 'i').lower()
def plain(l): return MARK.sub(lambda m: m.group(2), l)

def tlines(wd, k):
    L = {}
    p = f'{wd}/tsv/p{k:03d}.tsv'
    if not os.path.exists(p): return []
    for r in csv.DictReader(open(p, encoding='utf-8'), delimiter='\t', quoting=csv.QUOTE_NONE):
        if r['level'] != '5' or not r['text'].strip(): continue
        key = (int(r['block_num']), int(r['par_num']), int(r['line_num']))
        x, y, w, h = int(r['left']), int(r['top']), int(r['width']), int(r['height'])
        d = L.setdefault(key, {'t': [], 'b': [x, y, x + w, y + h]})
        d['t'].append(r['text']); b = d['b']; d['b'] = [min(b[0], x), min(b[1], y), max(b[2], x + w), max(b[3], y + h)]
    out = [(' '.join(v['t']), v['b']) for v in L.values() if re.search(f'[{LET}]{{2}}', ' '.join(v['t']))]
    return sorted(out, key=lambda t: t[1][1])

def make(wd, merged, imgdir, nb='3'):
    from PIL import Image, ImageDraw, ImageFont
    items, long_ = [], []
    for k, body in pages(open(merged, encoding='utf-8').read()):
        tl = None
        for li, line in enumerate(body.split('\n')):
            if '⟦' not in line: continue
            if len(plain(line)) > 110: long_.append((k, li)); continue
            if tl is None: tl = tlines(wd, k)
            p = low(plain(line))
            best = max(tl, key=lambda t: difflib.SequenceMatcher(None, low(t[0]), p).ratio()) if tl else None
            r = difflib.SequenceMatcher(None, low(best[0]), p).ratio() if best else 0
            items.append({'page': k, 'li': li, 'line': line, 'box': best[1] if r > .45 else None, 'r': round(r, 2)})
    os.makedirs(f'{wd}/sheets', exist_ok=True)
    si = [i for i in items if i['box']]
    font = ImageFont.load_default()
    for s in range(0, len(si), 8):
        crops = []
        for n, it in enumerate(si[s:s + 8]):
            im = Image.open(f'{imgdir}/p{it["page"]:03d}.jpg').convert('L'); W, H = im.size
            x0, y0, x1, y1 = it['box']; lh = max(20, y1 - y0)
            c = im.crop((max(0, x0 - 60), max(0, y0 - lh // 2), min(W, x1 + 80), min(H, y1 + lh // 2)))
            sc = 760 / max(c.size[0], 1); c = c.resize((760, max(1, int(c.size[1] * sc))))
            if c.size[1] > 260: c = c.crop((0, 0, 760, 260))
            it['id'] = f'{s // 8 + 1:03d}-{n + 1}'; crops.append((it['id'], c))
        out = Image.new('L', (780, sum(c.size[1] + 22 for _, c in crops)), 255); d = ImageDraw.Draw(out); y = 0
        for lab, c in crops:
            d.text((4, y + 2), lab, fill=0, font=font); out.paste(c, (10, y + 18)); y += c.size[1] + 22
        out.save(f'{wd}/sheets/s{s // 8 + 1:03d}.jpg', quality=85)
    json.dump(items, open(f'{wd}/items.json', 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
    nshe, nb = (len(si) + 7) // 8, int(nb)
    for b in range(nb):
        lo, hi = b * nshe // nb + 1, (b + 1) * nshe // nb
        with open(f'{wd}/batch{b + 1}.txt', 'w', encoding='utf-8') as f:
            for sh in range(lo, hi + 1):
                f.write(f'== sheet sheets/s{sh:03d}.jpg\n')
                for it in si:
                    if it['id'].startswith(f'{sh:03d}-'): f.write(f"{it['id']}\t{it['line']}\n")
    print(len(items), 'lines,', len(si), 'cropped,', nshe, 'sheets;', len(items) - len(si), 'without a box;', len(long_), 'long (prose) lines left out')
    json.dump(long_, open(f'{wd}/long.json', 'w'), ensure_ascii=False)

def apply(wd, merged, out):
    res = {}
    for f in sorted(glob.glob(f'{wd}/result*.tsv')):
        for l in open(f, encoding='utf-8'):
            if '\t' in l: i, t = l.rstrip('\n').split('\t', 1); res[i.strip()] = t
    by = {(i['page'], i['li']): i for i in json.load(open(f'{wd}/items.json', encoding='utf-8'))}
    o, left = [], 0
    for k, body in pages(open(merged, encoding='utf-8').read()):
        L = body.split('\n')
        for li, line in enumerate(L):
            it = by.get((k, li))
            r = res.get(it.get('id')) if it else None
            if r and r.strip() != '?': L[li] = r.replace('\\n', '\n')
            elif '⟦' in line: left += 1
        o.append(f'@@ {k:03d}\n' + '\n'.join(L))
    open(out, 'w', encoding='utf-8').write(''.join(x if x.endswith('\n') else x + '\n' for x in o))
    print('lines still marked:', left)

if __name__ == '__main__':
    {'make': make, 'apply': apply}[sys.argv[1]](*sys.argv[2:])
