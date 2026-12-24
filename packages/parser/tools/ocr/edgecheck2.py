import os,sys
from PIL import Image
d=sys.argv[1]; bad=[]
for f in sorted(x for x in os.listdir(d) if x.endswith('.jpg')):
    n=int(f[1:4]); im=Image.open(os.path.join(d,f)).convert('L'); w,h=im.size
    k=max(4,w//120)
    box=(w-k,0,w,h) if n%2 else (0,0,k,h)
    strip=im.crop(box).resize((1,h//4),Image.BOX)
    rows=[strip.getpixel((0,y))<200 for y in range(h//4)]
    dark=sum(rows); runs=sum(1 for i in range(1,len(rows)) if rows[i] and not rows[i-1])
    # text cut by the edge: several short dark runs (lines), not a solid border
    if runs>=3 and dark<0.5*len(rows): bad.append(n)
print(os.path.basename(d),'cut-text pages:',len(bad),bad)
