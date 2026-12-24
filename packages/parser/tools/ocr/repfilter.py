"""Keep only repair marks likely to be real dropped words: mid-line, lowercase real words (voc.pkl), not a piece of a neighbour."""
import json,glob,re,os,pickle,sys
V=pickle.load(open(os.environ.get('KITABXANA_VOC', os.path.expanduser('~/kitabxana-scans/tools/voc.pkl')),'rb'))
T=dict(zip('абвгғдеәэжзиыйјкҝлмноөпрстуүфхһҹчшщ',['a','b','v','q','ğ','d','e','ə','ə','j','z','i','ı','y','y','k','g','l','m','n','o','ö','p','r','s','t','u','ü','f','x','h','c','ç','ş','ş']))
def W(s): return re.findall(r"[a-zəöüğışç’']+",''.join(T.get(c,c) for c in s.lower()))
def ok(m):
    a=m['a'] or ''
    if not m['pre'].strip() or not m['post'].strip(): return False
    if re.search(r'[\d#*>]|-$|^-',a) or a.isupper(): return False
    w=W(a)
    if not w or any(len(x)<2 or x not in V for x in w): return False
    pre=W(m['pre'])[-1:]; post=W(m['post'])[:1]
    for x in w:
        if (pre and (pre[0].endswith(x) or x.endswith(pre[0]))) or (post and (post[0].startswith(x) or x.startswith(post[0]))): return False
    return True
if __name__=='__main__':
    tot=0
    for d in sys.argv[1:]:
        ms=json.load(open(f'{d}/marks.json')); k=[m for m in ms if ok(m)]; tot+=len(k)
        print(d,len(ms),len(k),[m['a'] for m in k][:8])
    print(tot)
