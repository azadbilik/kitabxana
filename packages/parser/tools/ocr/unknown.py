# usage: unknown.py <clean.md> <out.txt>  — words of the book the library has never seen, with the pages they occur on
import os,re,sys,collections
W=r"[A-Za-zƏəıİöÖüÜğĞçÇşŞ]+"
low=lambda w:w.replace('İ','i').replace('I','ı').lower()
root=os.path.join(os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','..','..')),'packages/parser/data/works')
voc=set()
for d,_,fs in os.walk(root):
    for f in fs:
        if f.endswith('.md'): voc.update(low(w) for w in re.findall(W,open(os.path.join(d,f),encoding='utf8').read()))
pages=collections.defaultdict(list); pg='?'
for l in open(sys.argv[1],encoding='utf8'):
    if l.startswith('@@'): pg=l[3:].strip(); continue
    for w in re.findall(W,l):
        lw=low(w)
        if len(lw)>2 and lw not in voc and pg not in pages[lw]: pages[lw].append(pg)
out=sorted(pages.items(),key=lambda x:x[1][0])
open(sys.argv[2],'w',encoding='utf8').write(''.join(f"{p[0]}\t{w}\t{','.join(p)}\n" for w,p in out))
print(len(out),'unknown words')
