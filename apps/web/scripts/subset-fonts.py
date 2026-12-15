"""Cuts the small font files every page loads (public/fonts) out of the full ones (public/fonts/full).

The full Latin-extended files hold hundreds of letters; the library uses seven of them (ə ğ ş and
their capitals, İ), and transliterations a few long vowels. Weights are cut to 400-700, all the
design uses. Persian and Arabic are set in Noto Naskh, whose full file is 93 KB: cut to the letters
the library's texts use (counted in the database, December 2026) and the rest of both alphabets;
its few signs come from the Latin file on their own. After scripts/fetch-fonts.mjs brought a new
Inter, Literata or Noto Naskh:

  uv run --with fonttools --with brotli python apps/web/scripts/subset-fonts.py

The files are cached for a year: after changing what goes in, raise V here, in styles/fonts.css
and in app/layout.tsx.
"""
import glob
import os
from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

V = 1
WEB = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AZ = 'əƏğĞşŞİāĀīĪūŪ'
ARABIC = [0x20, 0x060C, 0x061B, 0x061F, *range(0x0621, 0x0657), *range(0x0660, 0x066D), *range(0x0670, 0x0674), 0x0676,
          0x0679, 0x067E, 0x0686, 0x0688, 0x0691, 0x0698, 0x06A4, 0x06A9, 0x06AD, 0x06AF, 0x06BA, 0x06BE, 0x06C0, 0x06C1,
          0x06C6, 0x06C7, 0x06C8, 0x06CB, 0x06CC, 0x06D0, 0x06D2, 0x06D5, 0x06E1, 0x06ED, *range(0x06F0, 0x06FA), 0x200C, 0x200D, 0x200E]
ARABIC_SIGNS = [0xA0, *map(ord, '!"\'()*-./:[]0123456789«»–—‘’“”…')]


def ranges(codes):
    """The unicode-range of a cut, to paste into styles/fonts.css"""
    out = []
    for c in sorted(codes):
        if out and c == out[-1][1] + 1:
            out[-1][1] = c
        else:
            out.append([c, c])
    return ', '.join(f'U+{a:04X}' if a == b else f'U+{a:04X}-{b:04X}' for a, b in out)


for source, part, wanted in (('arabic', 'arabic', ARABIC), ('latin', 'signs', ARABIC_SIGNS)):
    font = TTFont(f'{WEB}/public/fonts/full/noto-naskh-arabic-{source}.v1.woff2')
    codes = [c for c in wanted if c in font.getBestCmap()]
    cut = subset.Subsetter(subset.Options(layout_features=['*'], name_IDs=['*'], notdef_outline=True))
    cut.populate(unicodes=codes)
    cut.subset(font)
    font.flavor = 'woff2'
    out = f'{WEB}/public/fonts/naskh-{part}.v{V}.woff2'
    font.save(out)
    print(os.path.basename(out), os.path.getsize(out), ranges(codes))

for path in sorted(glob.glob(f'{WEB}/public/fonts/full/*.woff2')):
    font = TTFont(path)
    family = font['name'].getBestFamilyName() or ''
    name = next((n for n in ('Inter', 'Literata') if family.startswith(n)), None)
    if not name or 'fvar' not in font:
        continue
    italic = bool(font['post'].italicAngle)
    if name == 'Inter' and italic:
        continue
    chars = font.getBestCmap()
    part = 'latin' if ord('a') in chars else 'az' if ord('ə') in chars else None
    if not part:
        continue
    options = subset.Options(layout_features=['*'], name_IDs=['*'], notdef_outline=True)
    cut = subset.Subsetter(options)
    cut.populate(unicodes=[ord(c) for c in AZ] if part == 'az' else list(chars))
    cut.subset(font)
    font = instancer.instantiateVariableFont(font, {'wght': (400, 700)})
    font.flavor = 'woff2'
    out = f"{name.lower()}{'-italic' if italic else ''}-{part}.v{V}.woff2"
    font.save(f'{WEB}/public/fonts/{out}')
    print(out, os.path.getsize(path), '->', os.path.getsize(f'{WEB}/public/fonts/{out}'))
