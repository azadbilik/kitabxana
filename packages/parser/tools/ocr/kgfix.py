import os,re,sys,itertools,collections
src,dst=sys.argv[1],sys.argv[2]
W=r"[A-Za-zƏəıİöÖüÜğĞçÇşŞ]+"
low=lambda w:w.replace('İ','i').replace('I','ı').lower()
t=open(src,encoding='utf-8').read()
words={low(w) for l in t.split('\n') if not l.startswith('@@') for w in re.findall(W,l) if 'k' in low(w)}
cand={}
for w in words:
    pos=[i for i,c in enumerate(w) if c=='k'][:4]
    vs=set()
    for r in range(1,len(pos)+1):
        for comb in itertools.combinations(pos,r):
            v=list(w)
            for i in comb: v[i]='g'
            vs.add(''.join(v))
    cand[w]=vs
need=set(cand)|{v for vs in cand.values() for v in vs}
cnt=collections.Counter()
root=os.path.join(os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..','..')),'packages/parser/data/works')
for d,_,fs in os.walk(root):
    if '/salam-sarvan' in d: continue
    for f in fs:
        if f.endswith('.md'):
            for w in re.findall(W,open(os.path.join(d,f),encoding='utf8').read()):
                lw=low(w)
                if lw in need: cnt[lw]+=1
rep={}
for w,vs in cand.items():
    best=max(vs,key=lambda v:cnt[v])
    if (cnt[best]>=3 and cnt[best]>5*max(cnt[w],0.5)) or (cnt[w]==0 and cnt[best]>=1): rep[w]=best
def fix(m):
    w=m.group(0); lw=low(w)
    if lw not in rep: return w
    r=rep[lw]
    if w[0].isupper(): r=r[0].upper()+r[1:] if r[0]!='i' else 'İ'+r[1:]
    if w.isupper() and len(w)>1: r=r.replace('i','İ').upper()
    return r
out=[]
for l in t.split('\n'):
    out.append(l if l.startswith('@@') else re.sub(W,fix,l))
open(dst,'w',encoding='utf-8').write('\n'.join(out))
print(len(rep),'words changed'); print(sorted(rep.items())[:400])
