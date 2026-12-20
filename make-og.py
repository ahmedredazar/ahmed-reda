#!/usr/bin/env python3
"""Every page's link-preview card, drawn from one base.

The base (assets/img/og/_base.jpg) is the approved card: the portrait, the
small Latin line, the signature in the accent, «Architect», the rule. Each
card is that picture with the page's own name set at the right end of the
«Architect» line, so the cards never drift apart.

    python3 make-og.py
"""
import pathlib
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).parent
BASE = ROOT / 'assets/img/og/_base.jpg'
FONT = pathlib.Path('/tmp/playfair-it.ttf')      # Playfair Display italic
BG = (245, 242, 233)
ACCENT = (156, 59, 35)

NAME_RIGHT, NAME_BASE = 1144, 494                # right edge and baseline of the «Architect» line
URL_BAND = (536, 556, 1184, 618)                 # the address line: not on any card any more
SIZE = 44

CARDS = {
    'og-en.jpg':        None,                    # the generic card: no page name
    'og/welcome.jpg':   'Welcome',
    'og/cv.jpg':        'CV',
    'og/projects.jpg':  'Projects',
    'og/portfolio.jpg': 'Portfolio',
    'og/contact.jpg':   'Contact',
}

def card(name):
    im = Image.open(BASE).convert('RGB')
    d = ImageDraw.Draw(im)
    d.rectangle(URL_BAND, fill=BG)
    if name:
        font = ImageFont.truetype(str(FONT), SIZE)
        d.text((NAME_RIGHT, NAME_BASE), name, font=font, fill=ACCENT, anchor='rs')
    return im

for path, name in CARDS.items():
    out = ROOT / 'assets/img' / path
    out.parent.mkdir(parents=True, exist_ok=True)
    card(name).save(out, quality=92, subsampling=0)
    print('wrote', out.relative_to(ROOT), '-', name or '(generic)')
