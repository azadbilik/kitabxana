import sys
from PIL import Image
src, out0, out1 = sys.argv[1:4]
im = Image.open(src).convert('L')
w, h = im.size
if w < h * 0.9:
    # a single page (cover, or a book scanned page by page): keep it whole; the second output is a blank stub
    im.save(out0); Image.new('L', (40, 40), 255).save(out1); sys.exit(0)
# ink per column: the fold shadow and scanner borders are dark over most of the height, text only a little
small = im.resize((w, 256), Image.BOX)
cols = [sum(1 for y in range(256) if small.getpixel((x, y)) < 120) for x in range(w)]
# where text starts is judged against this scan's paper: grey ink (Bərgüşad 1970) is lighter than 120, and when only
# near-black counted, the cut walked past the first letters of every line. The fold and the edges are found as before,
# so a page is never cut narrower than it was, only wider where faint letters sit near the fold or the edge
hist = im.histogram(); tot = sum(hist); acc = 0
for paper in range(255, 0, -1):
    acc += hist[paper]
    if acc > tot * .5: break
INK = max(120, paper - 45)
cols2 = [sum(1 for y in range(256) if small.getpixel((x, y)) < INK) for x in range(w)]
shadow = lambda x: cols[x] > 90
text = lambda x: 2 < cols[x] <= 90 or cols2[x] > 2
# the fold shadow if there is one; otherwise the middle of the widest blank band (a single dark
# pixel row can land on a letter of a page whose lines run close to the fold)
band = range(int(w * 0.42), int(w * 0.58))
# a soft fold: a broad band darker than the page (grey, not black) — find it by mean brightness
tiny = im.resize((w, 64), Image.BOX)
avg = [sum(tiny.getpixel((x, y)) for y in range(8, 56)) / 48 for x in range(w)]
r = max(5, w // 200)
smooth = [sum(avg[max(0, x - r):x + r + 1]) / len(avg[max(0, x - r):x + r + 1]) for x in range(w)]
page = sorted(smooth[int(w * 0.25):int(w * 0.75)])[len(range(int(w * 0.25), int(w * 0.75))) // 2]
trough = min(band, key=lambda x: smooth[x])
# a clear blank gap between the two text blocks wins when it is wide (a clean scan with no fold shadow);
# otherwise a dark fold, then a soft grey fold, then the widest blank run
runs0, st = [], None
for x in list(band) + [band.stop]:
    blank = x < band.stop and cols[x] <= 2
    if blank and st is None: st = x
    if not blank and st is not None: runs0.append((x - st, (st + x) // 2)); st = None
wide = max(runs0) if runs0 else (0, 0)
if wide[0] >= w // 40:
    gutter = wide[1]
elif any(shadow(x) for x in band):
    gutter = max(band, key=lambda x: cols[x])
elif smooth[trough] < page - 20:
    gutter = trough
else:
    runs, start = [], None
    for x in list(band) + [band.stop]:
        blank = x < band.stop and cols[x] <= 2
        if blank and start is None: start = x
        if not blank and start is not None: runs.append((x - start, (start + x) // 2)); start = None
    gutter = max(runs)[1] if runs else w // 2
def cut(start, step, limit):
    x = start
    while x != limit and shadow(x): x += step
    edge = x + step * (w // 150)
    while x != limit and not text(x): x += step
    return (edge + x) // 2 if (x - edge) * step > 0 else edge
g0 = cut(gutter, -1, int(w * 0.3))
g1 = cut(gutter, 1, int(w * 0.7))
left = cut(0, 1, int(w * 0.2))
right = cut(w - 1, -1, int(w * 0.8))
im.crop((left, 0, g0, h)).save(out0)
im.crop((g1, 0, right, h)).save(out1)
