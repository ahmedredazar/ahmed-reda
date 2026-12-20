#!/usr/bin/env python3
"""Every page's link-preview card, drawn from one base.

The base (assets/img/og/_base.jpg) is the approved picture: the portrait, the
small Latin line, the signature in the accent, «Architect» and the thin rule.
Everything under the signature is redrawn here so all the cards share one
layout: «Architect» in the accent on the left, the page's own name in the same
accent and the same size on the right of that line, the rule under both.

    Architect                                          Portfolio
    ──────────────────────────────────────────────────────────

No address line.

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
RULE = (205, 202, 193)

CLEAR = (536, 440, 1184, 620)                    # everything below the signature is redrawn
LINE_BASE = 494                                  # shared baseline of «Architect» and the page name
ROLE_X, SIZE = 560, 44
NAME_RIGHT = 1144
RULE_Y, RULE_X = 541, (560, 1151)

CARDS = {
    'og-en.jpg':        None,                    # the generic card: no page name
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

def card(name):
    im = Image.open(BASE).convert('RGB')
    d = ImageDraw.Draw(im)
    d.rectangle(CLEAR, fill=BG)
    d.text((ROLE_X, LINE_BASE), 'Architect',
           font=ImageFont.truetype(ITALIC, SIZE), fill=ACCENT, anchor='ls')
    if name:
        d.text((NAME_RIGHT, LINE_BASE), name,
               font=ImageFont.truetype(ITALIC, SIZE), fill=ACCENT, anchor='rs')
    d.line((RULE_X[0], RULE_Y, RULE_X[1], RULE_Y), fill=RULE, width=1)
    return im

for path, name in CARDS.items():
    out = ROOT / 'assets/img' / path
    out.parent.mkdir(parents=True, exist_ok=True)
    card(name).save(out, quality=92, subsampling=0)
    print('wrote', out.relative_to(ROOT), '-', name or '(generic)')
