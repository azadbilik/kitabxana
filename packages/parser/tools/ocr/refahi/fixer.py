import os
"""Put right slips of typing in an edition's Latin transcription with its own Arabic-script line as the witness:
a Latin word whose consonants do not fit the Arabic word it stands for is replaced by a word of the site's vocabulary
one keystroke away that does fit, when there is exactly one such word."""
import re, pickle, difflib, functools
VOC = pickle.load(open(os.environ.get('KITABXANA_VOC', os.environ.get('KITABXANA_VOC', os.path.expanduser('~/kitabxana-scans/tools/voc.pkl'))), 'rb'))
CLS = {'ب': '[bmp]', 'پ': '[pb]', 'ت': '[td]', 'ط': '[td]', 'ث': 's', 'س': 's', 'ص': 's', 'ج': '[cç]', 'چ': '[çc]', 'ح': 'h', 'خ': '[xq]', 'د': '[dt]', 'ذ': 'z', 'ز': 'z', 'ض': '[zd]', 'ظ': 'z',
       'ر': 'r', 'ژ': 'j', 'ش': 'ş', 'ع': '', 'غ': '[ğqg]', 'ف': '[fv]', 'ق': '[qğxg]', 'ک': '[kgnğ]?', 'ك': '[kgnğ]?', 'گ': '[gk]', 'ل': 'l', 'م': 'm', 'ن': 'n?', 'و': 'v?', 'ه': 'h?', 'ھ': 'h?', 'ة': 't?', 'ۀ': ''}
CLS['ن'] = 'n'
VOW = 'aəeıioöuü'
def _rx(tok, strict):
    out = []; t = tok.replace('نک', 'Ñ').replace('نگ', 'Ñ')
    for i, c in enumerate(t):
        if c == 'Ñ': out.append('n+[gk]?'); continue
        if c == 'ا' and i == len(t) - 1 and i > 1: out.append('n?'); continue
        p = CLS.get(c)
        if p is None: continue
        if c in 'کك': p = '[kg]+' if i == 0 else '[kgnğ]+' if strict else '[kgnğ]*'
        out.append(p if p.endswith('?') or p == '' else p + '+')
    return re.compile(''.join(out))
@functools.lru_cache(None)
def rx(tok): return _rx(tok, False)
@functools.lru_cache(None)
def rxs(tok): return _rx(tok, True)
def low(w): return w.replace('İ', 'i').replace('I', 'ı').lower()
def lsk(w): return re.sub(r'[aəeıioöuüy’\'`-]', '', low(w))
def canon(tok): return re.sub(r'[\[\]?+]', '', ''.join((CLS.get(c) or '')[:2].strip('[') for c in tok))
def head_ok(w, tok):
    v = low(w)[0] in VOW + 'y'
    if tok[0] in 'اآعأإ': return v or (tok[:2] == 'او' and low(w)[0] == 'v')
    if tok[0] in 'یيى': return low(w)[0] not in 'aə'
    if tok[0] == 'و': return True
    return not low(w)[0] in VOW
def fits(w, tok, strict=False): return bool((rxs if strict else rx)(tok).fullmatch(lsk(w))) and head_ok(w, tok)
AB = 'abcçdeəfgğhxıijkqlmnoöprsştuüvyz'
def edits(w):
    lw = low(w); s = set()
    for i in range(len(lw) + 1):
        for c in AB:
            s.add(lw[:i] + c + lw[i:])
            if i < len(lw): s.add(lw[:i] + c + lw[i + 1:])
        if i < len(lw): s.add(lw[:i] + lw[i + 1:])
        if i < len(lw) - 1: s.add(lw[:i] + lw[i + 1] + lw[i] + lw[i + 2:])
    s.discard(lw); return s
def recase(new, old): return new[0].upper().replace('I', 'İ') + new[1:] if old[0].isupper() and new[0] != 'ı' else ('I' + new[1:] if old[0].isupper() else new)
WORD = re.compile(r"[A-Za-zƏəİıŞşÇçÖöÜüĞğ]+")
STOP = {'kim', 'ki', 'vah', 'ah', 'eh', 'bən', 'mən', 'sən'}
def fix_line(lat, ar, log=None, minfreq=12):
    toks = [t for t in re.findall(r'[\u0600-\u06ff]+', ar) if re.sub(r'[\u064b-\u0652،؛؟]', '', t)]
    toks = [re.sub(r'[\u064b-\u0652،؛؟ـ]', '', t) for t in toks]
    ws = [(m.start(), m.end(), m.group(0)) for m in WORD.finditer(lat)]
    if not toks or not ws: return lat
    # align words to tokens
    a = [lsk(w[2]) for w in ws]; b = [canon(t) for t in toks]
    n, m = len(a), len(b)
    S = [[0.0] * (m + 1) for _ in range(n + 1)]; B = {}
    for i in range(1, n + 1):
        for j in range(1, m + 1):
            sc = 1.0 if fits(ws[i - 1][2], toks[j - 1]) else difflib.SequenceMatcher(None, a[i - 1], b[j - 1]).ratio() - 0.35
            opts = [(S[i - 1][j - 1] + sc, 'd'), (S[i - 1][j] - 0.2, 'u'), (S[i][j - 1] - 0.2, 'l')]
            S[i][j], B[i, j] = max(opts)
    i, j = n, m; al = {}
    while i > 0 and j > 0:
        mv = B[i, j]
        if mv == 'd': al[i - 1] = j - 1; i -= 1; j -= 1
        elif mv == 'u': i -= 1
        else: j -= 1
    out = lat; shift = 0
    for k, (s0, e0, w) in enumerate(ws):
        if k not in al or len(w) < 3 or low(w) in STOP: continue
        j0 = al[k]; tok = toks[j0]
        alts = [tok] + ([tok + toks[j0 + 1]] if j0 + 1 < m and (k + 1 not in al or al[k + 1] != j0 + 1) else []) + ([toks[j0 - 1] + tok] if j0 > 0 and (k - 1 not in al or al[k - 1] != j0 - 1) else [])
        if any(fits(w, t) for t in alts): continue
        # neighbours must hold the alignment
        nb = [kk for kk in (k - 1, k + 1) if 0 <= kk < n]
        if not all(kk in al and abs(al[kk] - al[k]) == 1 and fits(ws[kk][2], toks[al[kk]]) for kk in nb): continue
        if len(alts) > 1: continue
        cand = sorted(((VOC.get(c, 0), c) for c in edits(w) if VOC.get(c, 0) >= 3 and fits(c, tok) and (VOC.get(c, 0) >= minfreq or fits(c, tok, True))), reverse=True)
        cand = [x for x in cand if x[0] >= VOC.get(low(w), 0)]
        st = [x for x in cand if fits(x[1], tok, True)]
        cand = st or cand
        if not cand: continue
        if len(cand) > 1 and cand[0][0] < 4 * cand[1][0]: 
            if log is not None: log.append(('AMBIG', w, tok, [c for f, c in cand[:4]]))
            continue
        new = recase(cand[0][1], w)
        if log is not None: log.append(('FIX', w, new, tok))
        out = out[:s0 + shift] + new + out[e0 + shift:]; shift += len(new) - len(w)
    return out
