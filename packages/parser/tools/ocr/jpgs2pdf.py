"""Wrap JPEG files into one PDF, one page each, without re-encoding (DCTDecode), at a fixed dpi."""
import struct, sys

def jpeg_info(b):
    i = 2
    while i < len(b):
        if b[i] != 0xFF: i += 1; continue
        m = b[i + 1]
        if m in (0xD8, 0x01) or 0xD0 <= m <= 0xD7: i += 2; continue
        ln = struct.unpack('>H', b[i + 2:i + 4])[0]
        if m in (0xC0, 0xC1, 0xC2, 0xC3, 0xC5, 0xC6, 0xC7, 0xC9, 0xCA, 0xCB, 0xCD, 0xCE, 0xCF):
            h, w = struct.unpack('>HH', b[i + 5:i + 9]); comps = b[i + 9]
            return w, h, comps
        i += 2 + ln
    raise ValueError('no SOF')

def main(out, dpi, files):
    objs = []
    def add(data): objs.append(data); return len(objs)
    pages_id = None
    kids = []
    # reserve catalog=1, pages=2
    objs.extend([None, None])
    for f in files:
        b = open(f, 'rb').read()
        w, h, c = jpeg_info(b)
        cs = {1: '/DeviceGray', 3: '/DeviceRGB', 4: '/DeviceCMYK'}[c]
        img = add(b'<< /Type /XObject /Subtype /Image /Width %d /Height %d /ColorSpace %s /BitsPerComponent 8 /Filter /DCTDecode%s /Length %d >>\nstream\n' % (w, h, cs.encode(), b' /Decode [1 0 1 0 1 0 1 0]' if c == 4 else b'', len(b)) + b + b'\nendstream')
        pw, ph = w * 72 / dpi, h * 72 / dpi
        content = b'q %.2f 0 0 %.2f 0 0 cm /Im0 Do Q' % (pw, ph)
        cont = add(b'<< /Length %d >>\nstream\n' % len(content) + content + b'\nendstream')
        page = add(b'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 %.2f %.2f] /Resources << /XObject << /Im0 %d 0 R >> >> /Contents %d 0 R >>' % (pw, ph, img, cont))
        kids.append(page)
    objs[0] = b'<< /Type /Catalog /Pages 2 0 R >>'
    objs[1] = b'<< /Type /Pages /Kids [%s] /Count %d >>' % (b' '.join(b'%d 0 R' % k for k in kids), len(kids))
    with open(out, 'wb') as fh:
        fh.write(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
        offs = []
        for n, o in enumerate(objs, 1):
            offs.append(fh.tell()); fh.write(b'%d 0 obj\n' % n + o + b'\nendobj\n')
        x = fh.tell()
        fh.write(b'xref\n0 %d\n0000000000 65535 f \n' % (len(objs) + 1))
        for o in offs: fh.write(b'%010d 00000 n \n' % o)
        fh.write(b'trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n' % (len(objs) + 1, x))

if __name__ == '__main__':
    main(sys.argv[1], float(sys.argv[2]), sys.argv[3:])
