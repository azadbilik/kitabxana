# compare the old split (dir-s) with the fixed splitter: how many pages would gain width (text the old cut lost)
import os,sys,subprocess,tempfile
from PIL import Image
src,old=sys.argv[1],sys.argv[2]; tmp=tempfile.mkdtemp()
worse=[]
for f in sorted(x for x in os.listdir(src) if x.endswith('.jpg')):
    n=int(f[1:4]); a=os.path.join(tmp,'a.png'); b=os.path.join(tmp,'b.png')
    subprocess.run([sys.executable,'-I',os.path.dirname(__file__)+'/split.py',os.path.join(src,f),a,b],check=True)
    for k,p in ((2*n-1,a),(2*n,b)):
        o=os.path.join(old,'p%03d.jpg'%k)
        if not os.path.exists(o): continue
        if Image.open(p).size[0] > Image.open(o).size[0]*1.04: worse.append(k)
print(os.path.basename(src),'pages that gain width:',len(worse),worse)
