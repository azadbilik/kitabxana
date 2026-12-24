import re,sys
t=open(sys.argv[1]).read(); n=0
L=t.split('\n'); out=[]
for l in L:
    if out and len(out[-1])>40 and l and re.match(r'[a-zəğıöüşç]',l) and not re.search(r'[.!?:»…;)]$',out[-1]) and not out[-1].startswith(('#','@@','%','<sup>')):
        p=out[-1]; w=l.split(' ',1)
        last=re.sub(r'\W','',p.split(' ')[-1]).lower(); first=re.sub(r'\W','',w[0]).lower()
        if len(first)>=2 and last.endswith(first) and last!=first: l=w[1] if len(w)>1 else ''
        out[-1]=(p+' '+l).rstrip(); n+=1; continue
    out.append(l)
open(sys.argv[2],'w').write('\n'.join(out)); print('unwrapped',n)
