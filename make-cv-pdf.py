#!/usr/bin/env python3
"""The CV as a PDF, set from the same content the page reads.

    python3 make-cv-pdf.py      ->  /downloads/cv-ar.pdf, /downloads/cv-en.pdf
"""
import io, json, pathlib
import cairosvg
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = pathlib.Path(__file__).parent
OUT = pathlib.Path('/downloads')
BG = (250, 248, 243)
INK = (22, 24, 27)
INK2 = (74, 77, 82)
INK3 = (124, 127, 132)
ACCENT = (156, 59, 35)
RULE = (214, 209, 199)

W, H = 1240, 1754          # A4 at 150 dpi
M = 110

AR = '/tmp/plex-ar-400.ttf'        # IBM Plex Sans Arabic, one file for both scripts
AR_B = '/tmp/plex-ar-600.ttf'
KUFI = '/tmp/plex-ar-600.ttf'

def latin(woff2, name):
    out = pathlib.Path('/tmp') / name
    if not out.exists():
        f = TTFont(ROOT / 'assets/fonts' / woff2); f.flavor = None; f.save(out)
    return str(out)

EN = latin('ibm-plex-sans-latin-400.woff2', 'cv-en.ttf')
EN_B = latin('playfair-600.woff2', 'cv-en-bold.ttf')

def signature(width):
    png = cairosvg.svg2png(url=str(ROOT / 'assets/signature-accent.svg'), output_width=width * 4)
    im = Image.open(io.BytesIO(png)).convert('RGBA')
    im = im.crop(im.getbbox())
    return im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)

class Page:
    def __init__(self, rtl):
        self.rtl = rtl
        self.im = Image.new('RGB', (W, H), BG)
        self.d = ImageDraw.Draw(self.im)
        self.y = M
        self.pages = []

    def new_page(self):
        self.pages.append(self.im)
        self.im = Image.new('RGB', (W, H), BG)
        self.d = ImageDraw.Draw(self.im)
        self.y = M

    def wrap(self, text, font, width):
        words, lines, cur = text.split(), [], ''
        for w in words:
            t = (cur + ' ' + w).strip()
            box = self.d.textbbox((0, 0), t, font=font, direction='rtl' if self.rtl else 'ltr')
            if box[2] - box[0] > width and cur:
                lines.append(cur); cur = w
            else:
                cur = t
        if cur: lines.append(cur)
        return lines

    def text(self, text, font, size, fill, width=None, gap=0, lead=1.34):
        font = ImageFont.truetype(font, size)
        width = width or (W - 2 * M)
        for line in self.wrap(text, font, width):
            h = size * lead
            if self.y + h > H - M:
                self.new_page()
            anchor = 'ra' if self.rtl else 'la'
            x = W - M if self.rtl else M
            self.d.text((x, self.y), line, font=font, fill=fill, anchor=anchor,
                        direction='rtl' if self.rtl else 'ltr')
            self.y += h
        self.y += gap

    def heading(self, text):
        size = 26
        f = ImageFont.truetype(KUFI if self.rtl else EN_B, size)
        if self.y + 60 > H - M:
            self.new_page()
        self.y += 12
        x = W - M if self.rtl else M
        self.d.text((x, self.y), text, font=f, fill=ACCENT, anchor='ra' if self.rtl else 'la',
                    direction='rtl' if self.rtl else 'ltr')
        self.y += size * 1.35
        self.d.line((M, self.y, W - M, self.y), fill=RULE, width=1)
        self.y += 10

    def rule(self, color=ACCENT, w=2):
        self.d.line((M, self.y, W - M, self.y), fill=color, width=w)

def build(lang):
    rtl = lang == 'ar'
    data = json.loads((ROOT / 'content.json').read_text(encoding='utf-8'))
    site = data['site']
    sections = data['sections'] if not rtl else data['sections']
    if lang == 'en':
        sections = data['en']['sections']
    body, bold = (AR, AR_B) if rtl else (EN, EN_B)
    display = KUFI if rtl else EN_B

    p = Page(rtl)
    # header: signature on the outer edge, name and title beside it
    sg = signature(210)
    sx = M if rtl else W - M - sg.width      # the signature sits on the far side
    p.im.paste(sg, (sx, M), sg)
    name = site['name_ar'] if rtl else site['name_en']
    role = site['title_ar'] if rtl else site['role_en']
    nx = W - M if rtl else M
    anchor = 'ra' if rtl else 'la'
    p.d.text((nx, M + 10), name, font=ImageFont.truetype(display, 52), fill=INK, anchor=anchor,
             direction='rtl' if rtl else 'ltr')
    p.d.text((nx, M + 84), role, font=ImageFont.truetype(body, 24), fill=ACCENT, anchor=anchor,
             direction='rtl' if rtl else 'ltr')
    p.y = M + sg.height + 22
    contact = site['email'] + '  ·  ' + site['city_ar'] if rtl else site['email'] + '  ·  Mansoura, Egypt'
    p.d.text((W - M if rtl else M, p.y), contact, font=ImageFont.truetype(body, 19), fill=INK3,
             anchor='ra' if rtl else 'la', direction='rtl' if rtl else 'ltr')
    p.y += 28
    p.rule()
    p.y += 6

    for sec in sections:
        kind = sec.get('kind')
        # the languages section stays off the one-pager until he gives his English
        # level: a heading with only Arabic in it reads like an omission on paper
        if sec.get('id') == 'langs' or sec.get('title') in ('اللغات', 'Languages'):
            continue
        if not (sec.get('body') or sec.get('items') or kind == 'certs'):
            continue
        if kind == 'text':
            p.heading(sec['title'])
            for para in sec.get('body') or []:
                p.text(para, body, 18, INK, gap=4)
        elif kind in ('items', 'pairs'):
            pairs = kind == 'pairs'
            rows = [it for it in (sec.get('items') or [])
                    if (it.get('k') if pairs else it.get('name')) or it.get('v') or it.get('when') or it.get('note')]
            if not rows:
                continue
            p.heading(sec['title'])
            for it in rows:
                line = it.get('k', '') if pairs else it.get('name', '')
                p.text(line, body, 18, INK, gap=1, lead=1.32)
                if pairs:
                    extra = it.get('v') or ''
                else:
                    extra = '  ·  '.join([x for x in (it.get('when'), it.get('note')) if x])
                if rtl:
                    extra = extra.replace('B+', '\u200eB+')
                if extra:
                    p.text(extra, body, 16, INK2, gap=4, lead=1.3)
        elif kind == 'certs':
            p.heading(sec['title'])
            for c in (data['certs'] if rtl else data['en']['certs']):
                p.text(c['title'] + '  ·  ' + c['issuer'] + '  ·  ' + str(c['year']), body, 17, INK, gap=2, lead=1.3)
    p.pages.append(p.im)

    out = OUT / ('cv-ar.pdf' if rtl else 'cv-en.pdf')
    p.pages[0].save(out, 'PDF', resolution=150.0, save_all=True, append_images=p.pages[1:])
    print('wrote', out, len(p.pages), 'page(s)')

build('ar')
build('en')
