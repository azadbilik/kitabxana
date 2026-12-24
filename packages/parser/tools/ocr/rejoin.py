# usage: rejoin.py <in.md> <out.md>  — rejoin prose pages left hard-wrapped (one printed line per paragraph)
import re,sys,os,statistics
W=r"[A-Za-zƏəıİöÖüÜğĞçÇşŞ']+"
low=lambda w:w.replace('İ','i').replace('I','ı').lower()
voc=set()
for d,_,fs in os.walk(os.path.join(os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..','..')),'packages/parser/data/works')):
    for f in fs:
        if f.endswith('.md'): voc.update(low(w) for w in re.findall(W,open(os.path.join(d,f),encoding='utf8').read()))
t=open(sys.argv[1],encoding='utf8').read()
parts=re.split(r'(?m)^(@@ \S+)$',t)
fixed=[]
def wrapped(ls):
    if len(ls)<8: return False
    noend=sum(1 for l in ls if not re.search(r'[.!?…:»"]$',l.strip()))
    return statistics.median(len(l) for l in ls)<75 and noend/len(ls)>0.4
def hyjoin(a,b):
    frag=re.findall(W+r'$',a[:-1]); w=re.findall('^'+W,b)
    if not frag or not w: return a[:-1]+b
    f,w0=frag[0],w[0]
    if len(f)>=2 and w0.startswith(f): return a[:-1-len(f)]+b
    if low(f+w0) in voc: return a[:-1]+b
    if low(f) in voc and low(w0) in voc: return a+b
    return a[:-1]+b
for i in range(2,len(parts),2):
    lines=parts[i].split('\n')
    ls=[l for l in lines if l.strip()]
    if any(l.startswith(('#','//','*')) for l in ls) or not wrapped(ls): continue
    full=sorted(len(l) for l in ls)[int(len(ls)*0.75)]
    out=[]; lastlen=999
    for l in ls:
        s=l.strip()
        if out:
            prev=out[-1]
            new = s.startswith(('–','—')) or (re.search(r'[.!?…:»"]$',prev) and lastlen < 0.85*full)
            if not new:
                out[-1]=hyjoin(prev,s) if prev.endswith('-') else prev+' '+s
                lastlen=len(s); continue
        out.append(s); lastlen=len(s)
    parts[i]='\n\n'+'\n\n'.join(out)+'\n\n'
    fixed.append(parts[i-1][3:])
open(sys.argv[2],'w',encoding='utf8').write(''.join(parts))
print(len(fixed),'pages rejoined:',' '.join(fixed))
