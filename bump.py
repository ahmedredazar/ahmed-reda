#!/usr/bin/env python3
"""Stamp every asset reference with a hash of the file it points at, so a
deploy is never hidden behind a cached stylesheet or script."""
import hashlib, pathlib, re

root = pathlib.Path(__file__).parent
assets = ['style.css', 'render.js', 'wall.js', 'certs.js', 'icons.js', 'db.js', 'cover.js', 'theme.js', 'ai.css', 'ai.js',
          'favicon.svg', 'img/apple-touch-icon.png', 'img/variants.js',
          'img/og.jpg', 'img/og-en.jpg',
          'img/og/welcome.jpg', 'img/og/cv.jpg', 'img/og/projects.jpg',
          'img/og/portfolio.jpg', 'img/og/contact.jpg']
assets += sorted('img/og/' + f.name for f in (root / 'assets/img/og').glob('project-*.jpg'))
hash_of = {}
for a in assets:
    p = root / 'assets' / a
    if p.exists():
        hash_of[a] = hashlib.sha1(p.read_bytes()).hexdigest()[:8]

pat = re.compile(r'(assets/(?:' + '|'.join(re.escape(a) for a in assets) + r'))(\?v=[0-9a-f]+)?(")')
changed = 0
for html in list(root.glob('*.html')):
    s = html.read_text(encoding='utf-8')
    def sub(m):
        rel = m.group(1)[len('assets/'):]
        return f"{m.group(1)}?v={hash_of.get(rel, '0')}{m.group(3)}"
    new = pat.sub(sub, s)
    if new != s:
        html.write_text(new, encoding='utf-8')
        changed += 1
print('stamped', changed, 'files:', hash_of)

# the font files carry their own hash too: a returning visitor gets the new
# cut of the font instead of the copy his browser kept
import re as _re
_css = root / 'assets' / 'style.css'
if _css.exists():
    _s = _css.read_text(encoding='utf-8')
    def _f(m):
        _p = root / 'assets' / 'fonts' / m.group(1)
        if not _p.exists():
            return m.group(0)
        return "url('fonts/%s?v=%s')" % (m.group(1), hashlib.sha1(_p.read_bytes()).hexdigest()[:8])
    _new = _re.sub(r"url\('fonts/([^'?]+)(?:\?v=[0-9a-f]+)?'\)", _f, _s)
    if _new != _s:
        _css.write_text(_new, encoding='utf-8')
print('fonts versioned')
