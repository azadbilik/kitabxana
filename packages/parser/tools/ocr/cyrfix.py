import os,re,sys,itertools,collections
src,dst=sys.argv[1],sys.argv[2]
W=r"[A-Za-zƏəıİöÖüÜğĞçÇşŞ]+"
low=lambda w:w.replace('İ','i').replace('I','ı').lower()
SW={'k':'g','ç':'c','q':'ğ','e':'ə','ə':'e','ı':'i','g':'k','c':'ç'}
CY={'ј':'y','ҹ':'c','ә':'ə','ғ':'ğ','ө':'ö','ү':'ü','һ':'h','ы':'ı','ҡ':'k','ҙ':'z','Ә':'Ə','Ү':'Ü','Ө':'Ö','Һ':'H','Ј':'Y'}
t=open(src,encoding='utf-8').read()
for a,b in CY.items(): t=t.replace(a,b)
words={low(w) for l in t.split('\n') if not l.startswith('@@') for w in re.findall(W,l)}
root=os.path.join(os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..','..')),'packages/parser/data/works')
cnt=collections.Counter()
for d,_,fs in os.walk(root):
    for f in fs:
        if f.endswith('.md'):
            for w in re.findall(W,open(os.path.join(d,f),encoding='utf8').read()): cnt[low(w)]+=1
rep={}
for w in words:
    if cnt[w]: continue
    pos=[i for i,c in enumerate(w) if c in SW][:5]
    best=None
    for r in (1,2):
        for comb in itertools.combinations(pos,r):
            v=list(w)
            for i in comb: v[i]=SW[v[i]]
            v=''.join(v)
            if cnt[v]>=3 and (best is None or cnt[v]>cnt[best]): best=v
        if best: break
    if best: rep[w]=best
def fix(m):
    w=m.group(0); lw=low(w)
    if lw not in rep: return w
    r=rep[lw]
    if w.isupper() and len(w)>1: return r.replace('i','İ').upper()
    if w[0].isupper(): return ('İ' if r[0]=='i' else r[0].upper())+r[1:]
    return r
out=[l if l.startswith('@@') else re.sub(W,fix,l) for l in t.split('\n')]
open(dst,'w',encoding='utf-8').write('\n'.join(out))
print(len(rep),'words fixed;',sorted(rep.items())[:60])
