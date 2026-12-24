# usage: applyfix.py <in.md> <out.md> fix1.tsv fix2.tsv ...  — apply page<TAB>old<TAB>new fixes, in order, within their page
import re,sys
src,dst=sys.argv[1],sys.argv[2]
t=open(src,encoding='utf8').read()
parts=re.split(r'(?m)^(@@ \S+)$',t)
idx={parts[i][3:]:i+1 for i in range(1,len(parts),2)}
ok=miss=0; missed=[]
for f in sys.argv[3:]:
    for l in open(f,encoding='utf8'):
        r=l.rstrip('\n').split('\t')
        if len(r)<3 or not r[1]: continue
        p,old,new=r[0].strip(),r[1].replace('\\n','\n'),r[2].replace('\\n','\n')
        p=p.zfill(3) if p.isdigit() else p
        i=idx.get(p)
        if i and old in parts[i]: parts[i]=parts[i].replace(old,new); ok+=1
        else: miss+=1; missed.append(l.strip())
open(dst,'w',encoding='utf8').write(''.join(parts))
print(ok,'applied',miss,'missed'); print('\n'.join(missed[:15]))
