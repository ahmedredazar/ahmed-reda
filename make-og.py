#!/usr/bin/env python3
"""Every page's link-preview card, drawn from one base.

The base (assets/img/og/_base.jpg) is the approved picture: the portrait, the
small Latin line and the signature in the accent. Everything under the
signature is drawn here, so all the cards share one layout:

                                 Portfolio

The page name is the only line under the signature and the loudest thing on the
card after his photo: Playfair bold, black, set large at the right edge of the
column. The signature stays the accent. No address line, no second label.

    python3 make-og.py
"""
import pathlib
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).parent
FONTS = ROOT / 'assets/fonts'
BASE = ROOT / 'assets/img/og/_base.jpg'
BG = (245, 242, 233)
ACCENT = (156, 59, 35)
INK = (22, 24, 27)

CLEAR = (536, 430, 1184, 632)                      # everything below the signature is redrawn
NAME_RIGHT, NAME_BASE = 1144, 570                  # right edge and baseline of the page name
NAME_SIZE, NAME_MAX_W = 145, 570                   # as large as the column allows

CARDS = {
    'og-en.jpg':        None,                      # the generic card: no page name
    'og/welcome.jpg':   'Welcome',
    'og/cv.jpg':        'CV',
    'og/projects.jpg':  'Projects',
    'og/portfolio.jpg': 'Portfolio',
    'og/contact.jpg':   'Contact',
}

def italic_ttf():
    """PIL reads TrueType, not woff2: unpack the site's own font once."""
    out = pathlib.Path('/tmp/og-italic.ttf')
    if not out.exists():
        f = TTFont(FONTS / 'playfair-400-italic.woff2')
        f.flavor = None
        f.save(out)
    return str(out)

ITALIC = italic_ttf()
BOLD = str(FONTS / 'playfair-700.ttf')

def fit(text):
    """the largest size up to NAME_SIZE that still fits the column"""
    size = NAME_SIZE
    while size > 40:
        f = ImageFont.truetype(BOLD, size)
        if f.getbbox(text, anchor='rs')[0] > NAME_RIGHT - NAME_MAX_W:
            size -= 1
        else:
            return size
    return size

def card(name):
    im = Image.open(BASE).convert('RGB')
    d = ImageDraw.Draw(im)
    d.rectangle(CLEAR, fill=BG)
    if name:
        d.text((NAME_RIGHT, NAME_BASE), name,
               font=ImageFont.truetype(BOLD, fit(name)), fill=INK, anchor='rs')
    return im

for path, name in CARDS.items():
    out = ROOT / 'assets/img' / path
    out.parent.mkdir(parents=True, exist_ok=True)
    card(name).save(out, quality=92, subsampling=0)
    print('wrote', out.relative_to(ROOT), '-', name or '(generic)')
