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
import json, pathlib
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

PORTRAIT_BOX = (70, 60, 452, 570)                # the slot the portrait sits in
NAME_MAX_W = 380                                 # the room right of «Architect»

def wrap(name, size):
    """split the name into at most two lines that fit beside «Architect»"""
    f = ImageFont.truetype(ITALIC, size)
    words, lines, cur = name.split(), [], ''
    for w in words:
        t = (cur + ' ' + w).strip()
        if f.getbbox(t, anchor='ls')[2] > NAME_MAX_W and cur:
            lines.append(cur); cur = w
        else:
            cur = t
    if cur: lines.append(cur)
    return lines

def project_card(photo, name):
    """a project's own card: its photograph instead of the portrait"""
    im = Image.open(BASE).convert('RGB')
    d = ImageDraw.Draw(im)
    x0, y0, x1, y1 = PORTRAIT_BOX
    d.rectangle((x0, y0, x1, y1), fill=BG)
    shot = Image.open(ROOT / photo).convert('RGB')
    box_w, box_h = x1 - x0, y1 - y0
    scale = max(box_w / shot.width, box_h / shot.height)     # fill the slot, crop the rest
    shot = shot.resize((round(shot.width * scale), round(shot.height * scale)), Image.LANCZOS)
    left = (shot.width - box_w) // 2
    top = (shot.height - box_h) // 2
    im.paste(shot.crop((left, top, left + box_w, top + box_h)), (x0, y0))

    d.rectangle(CLEAR, fill=BG)
    d.text((ROLE_X, LINE_BASE), 'Architect',
           font=ImageFont.truetype(ITALIC, SIZE), fill=ACCENT, anchor='ls')
    size = SIZE
    while size > 22:
        lines = wrap(name, size)
        if len(lines) <= 2:
            break
        size -= 1
    font = ImageFont.truetype(ITALIC, size)
    step = round(size * 1.16)
    for i, line in enumerate(reversed(lines)):
        d.text((NAME_RIGHT, LINE_BASE - i * step), line, font=font, fill=ACCENT, anchor='rs')
    d.line((RULE_X[0], RULE_Y, RULE_X[1], RULE_Y), fill=RULE, width=1)
    return im

for path, name in CARDS.items():
    out = ROOT / 'assets/img' / path
    out.parent.mkdir(parents=True, exist_ok=True)
    card(name).save(out, quality=92, subsampling=0)
    print('wrote', out.relative_to(ROOT), '-', name or '(generic)')

# one card per project: its own photograph, its own name
data = json.loads((ROOT / 'content.json').read_text(encoding='utf-8'))
def plain(x):
    if isinstance(x, dict):
        return '' if x.get('ph') else plain(x.get('v'))
    return x if isinstance(x, str) else ''
for p in data.get('projects', []):
    name, hero = plain(p.get('en')), p.get('hero') or ''
    if not plain(p.get('ar')) or not name or not hero or hero.startswith('http'):
        continue
    out = ROOT / 'assets/img/og' / ('project-%s.jpg' % p['slug'])
    project_card(hero, name).save(out, quality=92, subsampling=0)
    print('wrote', out.relative_to(ROOT), '-', name)
