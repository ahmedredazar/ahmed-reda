#!/usr/bin/env python3
"""Cut the Arabic fonts down to the characters the site actually needs.

The full Arabic block plus the site's own text: every letter, harakat, digits
and punctuation stay; the presentation forms and the rest of the block go.
Run after adding words with unusual characters; the page falls back to the
next font in the stack for anything missing, so nothing ever disappears.
"""
import json, pathlib
from fontTools import subset

root = pathlib.Path(__file__).parent
chars = set(chr(c) for c in range(0x20, 0x7f))
chars |= set('،؛؟ـ«»…–—“”‘’٪٠١٢٣٤٥٦٧٨٩')
chars |= set(chr(c) for c in range(0x0620, 0x064b))
chars |= set(chr(c) for c in range(0x064b, 0x0653))
chars |= set(chr(c) for c in range(0x0660, 0x066a))
chars |= set(chr(c) for c in (0x0670, 0x0671, 0x0679, 0x0688, 0x0691, 0x06ba, 0x06be, 0x06c1, 0x06d2))
chars |= set('\u200c\u200d\u200e\u200f\u00a0\u20ac')
for f in list(root.glob('*.html')) + [root / 'content.json']:
    chars |= set(f.read_text(encoding='utf-8'))
for extra in ('/tmp/dbcontent.json',):
    p = pathlib.Path(extra)
    if p.exists():
        chars |= set(p.read_text(encoding='utf-8'))
chars = {c for c in chars if ord(c) > 0x1f}
uni = ','.join(f'U+{ord(c):04X}' for c in sorted(chars))

opts = subset.Options(); opts.flavor = 'woff2'
opts.layout_features = ['*']; opts.name_IDs = ['*']; opts.notdef_outline = True
for f in sorted((root / 'assets/fonts').glob('*.woff2')):
    font = subset.load_font(str(f), opts)
    s = subset.Subsetter(options=opts); s.populate(unicodes=subset.parse_unicodes(uni)); s.subset(font)
    tmp = f.with_suffix('.sub.woff2'); subset.save_font(font, str(tmp), opts)
    print(f'{f.stat().st_size//1024:4d}K -> {tmp.stat().st_size//1024:4d}K  {f.name}')
    tmp.replace(f)
