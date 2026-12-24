import os, re, sys, subprocess, unicodedata
from PIL import Image, ImageDraw, ImageFont
S = sys.argv[1]; md = sys.argv[2]; imgs = sys.argv[3]
TESS = os.path.join(os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..','..')),'packages/parser/data/raw/tessdata')
MARK = re.compile(r"⟦([^⟧]*)⟧")
norm = lambda w: "".join(c for c in w.lower() if unicodedata.category(c)[0] in "LN")
CY=dict(zip("абвгғдеәжзиыјкҝлмноөпрстуүфхһчҹшъьэюяёщцй","a b v q ğ d e ə j z i ı y k g l m n o ö p r s t u ü f x h ç c ş _ _ e yu ya yo şç ts y".split()))
def tl(w): return "".join(CY.get(c,c) if c.islower() else CY.get(c.lower(),c).upper() for c in w).replace("_","")
def lines_of(p):
    tsv = subprocess.run(["tesseract", p, "-", "-l", "aze_cyrl", "--psm", "6", "--tessdata-dir", TESS, "-c", "tessedit_create_tsv=1"], capture_output=True, text=True).stdout
    L = {}
    for row in tsv.strip().split("\n")[1:]:
        r = row.split("\t")
        if len(r) < 12 or r[0] != "5" or not r[11].strip(): continue
        k = (r[2], r[3], r[4]); x, y, w, h = map(int, r[6:10])
        ws, b = L.get(k, ([], [x, y, x + w, y + h])); ws.append(norm(tl(r[11])))
        L[k] = (ws, [min(b[0], x), min(b[1], y), max(b[2], x + w), max(b[3], y + h)])
    return list(L.values())
text = open(md, encoding='utf-8').read()
parts = re.split(r"(?m)^@@ (\S+)$", text)
items = []
for i in range(1, len(parts), 2):
    key, body = parts[i], parts[i + 1]
    if not MARK.search(body): continue
    p = os.path.join(imgs, f"p{key}.jpg"); found = lines_of(p); im = Image.open(p).convert("L")
    for li, line in enumerate(body.split("\n")):
        for m in MARK.finditer(line):
            before = MARK.sub(lambda x: x.group(1).split("|")[0].lstrip("+"), line[:m.start()]).split()[-3:]
            after = MARK.sub(lambda x: x.group(1).split("|")[0].lstrip("+"), line[m.end():]).split()[:3]
            opts = [w for o in m.group(1).lstrip("+").split("|") for w in o.split()][:4]
            want = [norm(w) for w in before + after if norm(w)]
            optn = [norm(w) for w in opts if norm(w)]
            score = lambda f: sum(w in f[0] for w in want) + 2 * sum(w in f[0] for w in optn)
            best = max(found, key=score, default=None)
            if best and score(best) >= 2:
                b = best[1]; h = b[3] - b[1]
                crop = im.crop((max(0, b[0] - h), max(0, b[1] - h // 2), min(im.width, b[2] + h), min(im.height, b[3] + h // 2)))
            else:
                crop = None
            items.append((key, m.group(0), line, crop))
font = ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf', 28)
listing = []
os.makedirs(f"{S}/sheets", exist_ok=True)
for s in range(0, len(items), 15):
    batch = items[s:s + 15]
    W = 1400; rows = []
    for n, (key, mark, line, crop) in enumerate(batch, s + 1):
        c = crop if crop else Image.new("L", (600, 60), 255)
        if c.width > W - 80: c = c.resize((W - 80, round(c.height * (W - 80) / c.width)))
        rows.append((n, c)); listing.append(f"{n}\t{key}\t{mark}\t{line.strip()}" + ("" if crop else "\t(NO CROP)"))
    H = sum(c.height + 16 for _, c in rows)
    sheet = Image.new("L", (W, H), 255); d = ImageDraw.Draw(sheet); y = 0
    for n, c in rows:
        d.text((4, y + 4), str(n), fill=0, font=font); sheet.paste(c, (70, y)); y += c.height + 16
        d.line((0, y - 8, W, y - 8), fill=180)
    sheet.save(f"{S}/sheets/s{s // 15 + 1:02d}.jpg", quality=85)
open(f"{S}/sheets/list.tsv", "w", encoding="utf-8").write("\n".join(listing))
print(len(items), "items,", (len(items) + 14) // 15, "sheets")
