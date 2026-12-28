"""Make a small PDF of a scanned book, for readers. The originals stay as they are.

  python3 scripts/scan-pdf.py <folder of page images> <out.pdf> "<title>"
  python3 scripts/scan-pdf.py <book.pdf> <out.pdf> "<title>" <first> <last> <dpi>

A text page has its paper cleaned to white (no shadows, no print showing through) and is kept in
four greys: letters stay smooth and thin strokes stay, unlike in plain black and white. A page with
a picture on it, and a cover, stays an ordinary image (JPEG). One PDF page per image, in the order
of the file names, so page numbers are the library reader's `pno`.
Needs Pillow and numpy (~/.local/share/irs-local-ocr/bin/python has both) and pdftoppm for PDFs.
"""
import glob,os,io,sys,subprocess,tempfile
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image, ImageFilter, ImageOps
def clean(g):
    s=g.resize((max(1,g.width//8),max(1,g.height//8)),Image.BOX).filter(ImageFilter.MaxFilter(9)).filter(ImageFilter.GaussianBlur(6)).resize(g.size,Image.BICUBIC)
    a=np.asarray(g,np.float32);b=np.maximum(np.asarray(s,np.float32),40)
    return np.clip((a/b-0.25)/0.55,0,1)*255
def solid(c):
    """share of the page under pictures: dark areas that stay dark when letters and lines are worn away"""
    q=c.resize((max(8,c.width//12),max(8,c.height//12)),Image.BOX).filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    a=np.asarray(q)<175;h,w=a.shape;a=a.copy();e=max(1,w//25);a[:h//30]=a[-(h//30+1):]=False;a[:,:e]=a[:,-e:]=False
    if w>h: a[:,int(w*.44):int(w*.56)]=False
    return float(a.mean())
def enc(f):
    im=ImageOps.exif_transpose(Image.open(f)).convert('RGB');cap=2000 if im.width>im.height else 1400
    if im.width>cap: im=im.resize((cap,round(im.height*cap/im.width)),Image.LANCZOS)
    t=np.asarray(im.resize((200,200),Image.BOX),np.float32);col=np.abs(t-t.mean((0,1))-(t.mean(2,keepdims=True)-t.mean())).mean()
    g=im.convert('L');c=Image.fromarray(clean(g).astype('uint8'));sol=solid(c);n=os.path.basename(f)
    if col>9 or sol>0.004:
        x=im if col>9 else g;b=io.BytesIO();x.save(b,'JPEG',quality=60 if col>9 else 45,optimize=True);return im.size,('rgb' if col>9 else 'gray'),b.getvalue(),f'{n} {sol:.3f}'
    v=Image.fromarray(np.rint(np.asarray(c,np.float32)/85).astype('uint8'),'P');v.putpalette([min(255,i*85) for i in range(256) for _ in 'rgb'])
    b=io.BytesIO();v.save(b,'PNG',bits=2,optimize=True);d=b.getvalue();k=8;z=b'';hd=None
    while k<len(d):
        L=int.from_bytes(d[k:k+4],'big');ty=d[k+4:k+8]
        if ty==b'IHDR': hd=d[k+16],d[k+17]
        if ty==b'IDAT': z+=d[k+8:k+8+L]
        k+=12+L
    assert hd==(2,3),hd
    return v.size,'g2',z,f'{n} {sol:.3f}'
def pdf(P,out,title):
    n=len(P);o=[b'<</Type/Catalog/Pages 2 0 R>>',f'<</Type/Pages/Count {n}/Kids[{" ".join(f"{3+i*3} 0 R" for i in range(n))}]>>'.encode()]
    for i,((w,h),c,d,_) in enumerate(P):
        k=3+i*3;H=595;W=round(w*H/h,2);s=f'q {W} 0 0 {H} 0 0 cm /I Do Q'.encode()
        o.append(f'<</Type/Page/Parent 2 0 R/MediaBox[0 0 {W} {H}]/Resources<</XObject<</I {k+1} 0 R>>>>/Contents {k+2} 0 R>>'.encode())
        t=f'/ColorSpace/DeviceGray/BitsPerComponent 2/Filter/FlateDecode/DecodeParms<</Predictor 15/Colors 1/BitsPerComponent 2/Columns {w}>>' if c=='g2' else f'/ColorSpace/Device{"RGB" if c=="rgb" else "Gray"}/BitsPerComponent 8/Filter/DCTDecode'
        o.append(f'<</Type/XObject/Subtype/Image/Width {w}/Height {h}{t}/Length {len(d)}>>stream\n'.encode()+d+b'\nendstream')
        o.append(f'<</Length {len(s)}>>stream\n'.encode()+s+b'\nendstream')
    o.append(b'<</Title<FEFF'+title.encode('utf-16-be').hex().encode()+b'>>>');b=bytearray(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');x=[]
    for i,q in enumerate(o,1): x.append(len(b));b+=f'{i} 0 obj\n'.encode()+q+b'\nendobj\n'
    s=len(b);b+=f'xref\n0 {len(o)+1}\n0000000000 65535 f \n'.encode()+b''.join(f'{a:010d} 00000 n \n'.encode() for a in x)+f'trailer<</Size {len(o)+1}/Root 1 0 R/Info {len(o)} 0 R>>\nstartxref\n{s}\n%%EOF\n'.encode()
    open(out,'wb').write(b);return len(b)
if __name__=='__main__':
    src,out=sys.argv[1:3];title=sys.argv[3] if len(sys.argv)>3 else ''
    with tempfile.TemporaryDirectory() as t:
        if src.endswith('.pdf'): subprocess.run(['pdftoppm','-r',sys.argv[6],'-f',sys.argv[4],'-l',sys.argv[5],'-jpeg','-jpegopt','quality=92',src,t+'/p'],check=True);src=t
        fs=sorted(glob.glob(src+'/*.jpg'))
        with ProcessPoolExecutor(4) as p: P=list(p.map(enc,fs,chunksize=4))
    print(os.path.basename(out),len(P),'pages',round(pdf(P,out,title)/1e6,1),'MB; pictures:',[(q[3],q[1]) for q in P if q[1]!='g2'][:80])
