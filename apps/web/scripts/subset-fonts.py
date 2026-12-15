"""Cuts the small font files every page loads (public/fonts) out of the full ones (public/fonts/full).

The full Latin-extended files hold hundreds of letters; the library uses seven of them (ə ğ ş and
their capitals, İ), and transliterations a few long vowels. Weights are cut to 400-700, all the
design uses. After scripts/fetch-fonts.mjs brought a new Inter or Literata:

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
