"""Unpack bundles written by the in-page fetch loop: repeated [u32 pno LE][u32 len LE][jpeg bytes].
usage: python3 -I unbundle_bin.py <outdir> <bundle.bin>...   -> <outdir>/pNNN.jpg
"""
import os, struct, sys
out = sys.argv[1]
os.makedirs(out, exist_ok=True)
n = 0
for f in sys.argv[2:]:
    b = open(f, 'rb').read()
    i = 0
    while i + 8 <= len(b):
        p, ln = struct.unpack_from('<II', b, i)
        i += 8
        open(os.path.join(out, 'p%03d.jpg' % p), 'wb').write(b[i:i + ln])
        i += ln
        n += 1
print(n, 'pages')
