# usage: strayjoin.py <in.md> <out.md> [skip pages...] — join a paragraph broken mid-sentence (ends without . ! ? … : » " and the next starts lowercase)
import re,sys
t=open(sys.argv[1],encoding='utf8').read(); skip=set(sys.argv[3:])
parts=re.split(r'(?m)^(@@ \S+)$',t); n=0
for i in range(2,len(parts),2):
    if parts[i-1][3:] in skip: continue
    def j(m):
        global n; n+=1
        a=m.group(1)
        return (a[:-1] if a.endswith('-') else a+' ')
    parts[i]=re.sub(r'(?m)^((?![#/*>]).*[^\s.!?…:»"\)\]])\n\n(?=[a-zəıöüğçş])', j, parts[i])
open(sys.argv[2],'w',encoding='utf8').write(''.join(parts)); print(n,'stray breaks joined')
