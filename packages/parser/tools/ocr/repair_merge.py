#!/usr/bin/env python3
"""Repair pass for the ocr-merge bug fixed in 85176aae1 (1–2-word runs only Tesseract read were dropped unmarked).
For each book: re-merge vlm.md + tess.md with the fixed tool, keep only the NEW short ⟦+…⟧ marks (not in the old
merged.md), make Tesseract boxes for the pages that have one, and contact sheets (pcrops / pcrops_cyr).
Work dir: ~/kitabxana-scans/repair/<id>/ (only-new.md, marks.json, sheets/, batch1.txt).
usage: ~/.local/share/irs-local-ocr/bin/python repair_merge.py <id>:<lat|cyr> ...   (run from anywhere; needs the API .env)"""
import os, re, subprocess, sys

H = os.path.expanduser('~')
REPO = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..','..'))
TESS = f'{REPO}/packages/parser/data/raw/tessdata'
MARK = re.compile(r'⟦(\+)?([^|⟧]*)(?:\|([^⟧]*))?⟧')
def pages(t): return {int(m.group(1)): m.group(2) for m in re.finditer(r'^@@ (\d+)\n(.*?)(?=^@@ |\Z)', t, re.S | re.M)}

for spec in sys.argv[1:]:
    id, script = spec.split(':')
    O = f'{H}/kitabxana-scans/ocr/anl{id}-o'
    I = f'{H}/kitabxana-scans/anl-img/{id}-s'
    if not os.path.isdir(I): I = f'{H}/kitabxana-scans/anl-img/{id}'
    W = f'{H}/kitabxana-scans/repair/{id}'
    os.makedirs(f'{W}/tsv', exist_ok=True)
    if not os.path.exists(f'{W}/m2.md'):
        r = subprocess.run(f'set -a; . {REPO}/apps/api/.env; set +a; npx tsx src/index.ts ocr-merge --vlm {O}/vlm.md --tess {O}/tess.md --out {W}/m2.md',
                           shell=True, cwd=f'{REPO}/packages/parser', capture_output=True, text=True)
        if r.returncode: print(id, 'MERGE FAILED', r.stderr[-300:]); continue
    old = pages(open(f'{O}/merged.md', encoding='utf-8').read())
    new = pages(open(f'{W}/m2.md', encoding='utf-8').read())
    n, kp, out = 0, set(), []
    for k in sorted(new):
        ob = set(re.findall(r'⟦\+([^⟧]*)⟧', old.get(k, '')))
        def keep(m):
            global n
            if m.group(1) and m.group(2) not in ob and len(m.group(2).split()) <= 2:
                n += 1; kp.add(k); return m.group(0)
            return '' if m.group(1) else m.group(2)
        out.append(f'@@ {k:03d}\n' + MARK.sub(keep, new[k]))
    open(f'{W}/only-new.md', 'w', encoding='utf-8').write(''.join(x if x.endswith('\n') else x + '\n' for x in out))
    if not n: print(id, 0, 'new marks'); continue
    lang = 'rus' if script == 'cyr' else 'aze'
    for k in kp:
        f = f'{I}/p{k:03d}.jpg'
        if os.path.exists(f) and not os.path.exists(f'{W}/tsv/p{k:03d}.tsv'):
            subprocess.run(['tesseract', f, f'{W}/tsv/p{k:03d}', '-l', lang, '--psm', '4', '--tessdata-dir', TESS, '-c', 'tessedit_create_tsv=1'], capture_output=True)
    tool = 'pcrops_cyr.py' if script == 'cyr' else 'pcrops.py'
    r = subprocess.run([sys.executable, f'{H}/kitabxana-scans/tools/{tool}', 'make', W, f'{W}/only-new.md', I], capture_output=True, text=True)
    print(id, n, 'new marks;', (r.stdout.strip().split('\n') or [''])[-1], r.stderr[-200:] if r.returncode else '')
