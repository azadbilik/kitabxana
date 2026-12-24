import re, sys
S = sys.argv[1]; D = sys.argv[2]; SRC = sys.argv[3]; OUT = sys.argv[4]
MARK = re.compile(r"⟦([^⟧]*)⟧")
dec = {}
for row in open(f"{D}/sheets/decisions.tsv", encoding="utf-8"):
    if not row.strip(): continue
    n, _, v = row.rstrip("\n").partition("\t"); dec[int(n)] = v.replace("\\n", "\n")
text = open(SRC, encoding="utf-8").read()
parts = re.split(r"(?m)^(@@ \S+)$", text)
n = 0; out = [parts[0]]; plus = 0
for i in range(1, len(parts), 2):
    head, body = parts[i], parts[i + 1]
    new = []
    for line in body.split("\n"):
        marks = list(MARK.finditer(line))
        if not marks: new.append(line); continue
        ids = list(range(n + 1, n + 1 + len(marks))); n += len(marks)
        vals = [dec.get(k) for k in ids]
        if any(v == "DELLINE" for v in vals): continue
        whole = next((v for v in vals if v and v.startswith("LINE:")), None)
        if whole: new.append(whole[5:]); continue
        it = iter(vals)
        def sub(m):
            global plus
            v = next(it)
            if v == "PLUS": plus += 1; return m.group(0)
            if v == "INS": return m.group(1).lstrip("+")
            return m.group(1).split("|")[0].lstrip("+") if v is None else v
        new.append(re.sub(r" {2,}", " ", MARK.sub(sub, line)).strip() if line.strip() else line)
    out += [head, "\n".join(new)]
res = "".join(out)
open(OUT, "w", encoding="utf-8").write(res)
print("marks", n, "decisions", len(dec), "plus kept", plus)
