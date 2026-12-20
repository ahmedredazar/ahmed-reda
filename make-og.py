#!/usr/bin/env python3
"""Every page's link-preview card, drawn from one base.

The base (assets/img/og/_base.jpg) is the approved picture: the portrait, the
small Latin line and the signature in the accent. Everything under the
signature is drawn here so all the cards share one layout:

    Architect ..................................... CV

Every card is that same picture with its own page name set at the right end of
the line, big enough to read in a chat list.

    python3 make-og.py
"""
import pathlib
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).parent
BASE = ROOT / 'assets/img/og/_base.jpg'
FONT = pathlib.Path('/tmp/playfair-it.ttf')      # Playfair Display italic
BG = (245, 242, 233)
ACCENT = (156, 59, 35)
INK = (22, 24, 27)                               # the page name reads in the site's ink, not the accent
RULE = (205, 202, 193)

CLEAR = (536, 440, 1184, 620)                    # everything below the signature is redrawn
LINE_BASE = 512                                  # shared baseline of «Architect» and the page name
ROLE_X, ROLE_SIZE = 560, 44                      # «Architect»
NAME_RIGHT = 1144                                # the page name ends on the column's right edge
NAME_SIZE, NAME_MAX_W = 84, 380                  # as large as fits, without reaching «Architect»
RULE_Y, RULE_X = 566, (560, 1151)

CARDS = {
    'og-en.jpg':        None,                    # the generic card: no page name
    'og/welcome.jpg':   'Welcome',
    'og/cv.jpg':        'CV',
    'og/projects.jpg':  'Projects',
    'og/portfolio.jpg': 'Portfolio',
    'og/contact.jpg':   'Contact',
}

def width_at(text, size):
    f = ImageFont.truetype(str(FONT), size)
    box = f.getbbox(text, anchor='ls')
    return box[2] - box[0]

def fit(name):
    """the largest size up to NAME_SIZE that leaves the gap before «Architect»"""
    size = NAME_SIZE
    while size > 30 and width_at(name, size) > NAME_MAX_W:
        size -= 1
    return size

def card(name):
    im = Image.open(BASE).convert('RGB')
    d = ImageDraw.Draw(im)
    d.rectangle(CLEAR, fill=BG)
    d.text((ROLE_X, LINE_BASE), 'Architect',
           font=ImageFont.truetype(str(FONT), ROLE_SIZE), fill=ACCENT, anchor='ls')
    if name:
        d.text((NAME_RIGHT, LINE_BASE), name,
               font=ImageFont.truetype(str(FONT), fit(name)), fill=INK, anchor='rs')
    d.line((RULE_X[0], RULE_Y, RULE_X[1], RULE_Y), fill=RULE, width=1)
    return im

for path, name in CARDS.items():
    out = ROOT / 'assets/img' / path
    out.parent.mkdir(parents=True, exist_ok=True)
    card(name).save(out, quality=92, subsampling=0)
    print('wrote', out.relative_to(ROOT), '-', name or '(generic)', fit(name) if name else '')
