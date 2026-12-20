#!/usr/bin/env python3
"""Every page's link-preview card, drawn from one base.

The base (assets/img/og/_base.jpg) is the approved card: the portrait, the
small Latin line, the signature in the accent, the rule and the address. The
only thing that changes per page is the title line under the signature, so
every card is the same picture with its own page name on it - nothing drifts.

    python3 make-og.py
"""
import pathlib
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).parent
BASE = ROOT / 'assets/img/og/_base.jpg'
FONT = pathlib.Path('/tmp/playfair-it.ttf')      # Playfair Display italic
BG = (245, 242, 233)
ACCENT = (156, 59, 35)

TITLE_X, TITLE_BASE = 560, 494                   # left edge and baseline of the approved card
BAND = (536, 448, 1184, 508)
URL_BAND = (536, 556, 1184, 618)                 # the address line: not on any card any more
SIZE = 44

CARDS = {
    'og-en.jpg':       'Architect',              # the generic card
    'og/welcome.jpg':  'Welcome',
    'og/cv.jpg':       'CV',
    'og/projects.jpg': 'Projects',
    'og/portfolio.jpg':'Portfolio',
    'og/contact.jpg':  'Contact',
}

def card(title):
    im = Image.open(BASE).convert('RGB')
    d = ImageDraw.Draw(im)
    d.rectangle(URL_BAND, fill=BG)
    d.rectangle(BAND, fill=BG)
    font = ImageFont.truetype(str(FONT), SIZE)
    d.text((TITLE_X, TITLE_BASE), title, font=font, fill=ACCENT, anchor='ls')
    return im

for name, title in CARDS.items():
    out = ROOT / 'assets/img' / name
    out.parent.mkdir(parents=True, exist_ok=True)
    card(title).save(out, quality=92, subsampling=0)
    print('wrote', out.relative_to(ROOT), '-', title)
