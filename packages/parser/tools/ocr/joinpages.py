#!/usr/bin/env python3
"""Join helper retype output (`@@ NNN` pages, `>>` continuations) into a data/proofread file; @@ -> reader spread ceil(k/2).
usage: python3 -I joinpages.py <in.md> [<in2.md> ...] --out <out.md> [--drop 117,118]"""
import re, sys
args = sys.argv[1:]; out = args[args.index('--out') + 1]
drop = set(args[args.index('--drop') + 1].split(',')) if '--drop' in args else set()
ins = [a for a in args if not a.startswith('--') and a != out and a not in (','.join(drop),)]
text = ''.join(open(f, encoding='utf-8').read().strip() + '\n\n' for f in ins)
pages = [p for p in re.split(r'^(?=@@ \d+)', text, flags=re.M) if p.strip() and not any(re.match(rf'@@ 0*{d}\b', p) for d in drop)]
res = []
for p in pages:
    m = re.match(r'@@ (\d+)\n?', p)
    k, body = int(m.group(1)), p[m.end():].strip('\n')
    sp = f'\n@@ {(k + 1) // 2:03d}\n'
    if body.startswith('>>') and res:
        first, _, rest = body[2:].partition('\n\n')
        prev = res[-1].rstrip()
        if prev.endswith('*') and first.startswith('*'): j = prev[:-1] + ' ' + first[1:]
        elif prev.endswith('-'): j = prev[:-1] + first
        else: j = prev + ' ' + first
        res[-1] = j + '\n'
        if rest.strip(): res.append(sp + '\n' + rest + '\n')
    else:
        res.append(sp + ('\n' + body + '\n' if body.strip() else ''))
s = ''.join(res)
s = re.sub(r'[ \t]+\n', '\n', s)
s = re.sub(r'^(\*\*[^\n]+?\*\*(?: \(\*[^\n]*?\*\))?)\n(?=\S)', r'\1\n\n', s, flags=re.M)
s = re.sub(r'^(@@ \d+)\n+(?=@@ \d+$)', '', s, flags=re.M)
s = re.sub(r'\n{3,}', '\n\n', s).strip() + '\n'
open(out, 'w', encoding='utf-8').write(s)
print(out, len(re.findall(r'^# ', s, re.M)), 'titles;', s.count('>>'), 'stray >>;', s.count('⟦?⟧'), 'unreadable')
