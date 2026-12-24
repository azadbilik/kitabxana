"""Shared helpers for Rəfahi Ələmdari's editions with a Latin transcription beside the Arabic-script text."""
import re, unicodedata, difflib
BIDI = re.compile(r'[\u202a-\u202e\u200e\u200f\u2066-\u2069]')
AR = re.compile(r'[\u0600-\u06ff\u0750-\u077f\ufb50-\ufdff\ufe70-\ufeff]')
DIG = str.maketrans('٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹', '01234567890123456789')
def pages(txt):
    return [[unicodedata.normalize('NFKC', BIDI.sub('', l)).translate(DIG).replace('ә', 'ə').replace('Ә', 'Ə') for l in p.split('\n')]
            for p in open(txt, encoding='utf8', errors='replace').read().split('\f')]
def split(line):
    """(latin part, arabic part) of a printed line."""
    ar = ' '.join(''.join(c if AR.match(c) or c == ' ' else ' ' for c in line).split())
    lat = ''.join(' ' if AR.match(c) else c for c in line)
    return lat.rstrip(), ar
LAT = re.compile(r'[A-Za-zəƏğĞıİşŞçÇöÖüÜâîû]')
def is_lat(s): return len(LAT.findall(s)) >= 3
A2L = {'ب':'b','پ':'p','ت':'t','ط':'t','ث':'s','س':'s','ص':'s','ج':'c','چ':'ç','ح':'h','ه':'','ھ':'','ة':'','خ':'x','د':'t','ذ':'z','ز':'z','ض':'z','ظ':'z',
       'ر':'r','ژ':'j','ش':'ş','غ':'q','ف':'f','ق':'q','ک':'k','ك':'k','گ':'k','ل':'l','م':'b','ن':'n'}
def ask(s):
    s = s.replace('نک', 'ن').replace('نگ', 'ن')
    return ''.join(A2L.get(c, '') for c in s)
L2S = {'b':'b','m':'b','p':'p','t':'t','d':'t','s':'s','c':'c','ç':'ç','h':'','x':'x','z':'z','r':'r','j':'j','ş':'ş','ğ':'q','q':'q','f':'f','k':'k','g':'k','l':'l','n':'n'}
def lsk(s): return ''.join(L2S.get(c, '') for c in s.lower())
def sim(a, l): return difflib.SequenceMatcher(None, ask(a), lsk(l), autojunk=False).ratio()
def clean(s):
    s = re.sub(r'(?<=[A-Za-zəğışçöü])\d+', '', s)          # footnote marks
    s = s.replace('`', '’').replace("'", '’').replace('‘', '’')
    s = re.sub(r'\s+([,.;:!?])', r'\1', s); s = re.sub(r'([,;:!?])(?=[A-Za-zƏəİıŞşÇçÖöÜüĞğ])', r'\1 ', s)
    s = re.sub(r'\s*–\s*', '-', s) if re.search(r'\w\s*–\s*\w', s) and len(s) < 80 else s
    return re.sub(r' +', ' ', s).strip()
KEEP_I = re.compile(r'^I(ş[ıi]|ld|rm|lı|sı|sl|ra[qğ]|ss)')
def fix_i(s):
    return re.sub(r'\bI(?=[a-zəğışçöü])\w*', lambda m: m.group(0) if KEEP_I.match(m.group(0)) else 'İ' + m.group(0)[1:], s)
def chunks(ls, n): return [ls[i:i + n] for i in range(0, len(ls), n)]
def by_blanks(items, modal=None):
    """items: ('L', text, page) or ('B',). Groups by blank lines, joined again where a page turn or a stray blank cut a stanza."""
    import collections
    gs = []; cur = []
    for it in items:
        if it[0] == 'L': cur.append(it[1])
        elif cur: gs.append(cur); cur = []
    if cur: gs.append(cur)
    if not gs: return []
    modal = modal or collections.Counter(len(g) for g in gs).most_common(1)[0][0]
    out = []; acc = []
    for g in gs:
        if acc and len(acc) + len(g) > modal: out.append(acc); acc = []
        acc = acc + g
        if len(acc) >= modal: out.append(acc); acc = []
    if acc: out.append(acc)
    return out
