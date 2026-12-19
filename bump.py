#!/usr/bin/env python3
"""Stamp every asset reference with a hash of the file it points at, so a
deploy is never hidden behind a cached stylesheet or script."""
import hashlib, pathlib, re

root = pathlib.Path(__file__).parent
assets = ['style.css', 'render.js', 'wall.js', 'certs.js', 'icons.js', 'db.js', 'cover.js', 'theme.js']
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
        name = m.group(1).split('/')[-1]
        return f"{m.group(1)}?v={hash_of.get(name, '0')}{m.group(3)}"
    new = pat.sub(sub, s)
    if new != s:
        html.write_text(new, encoding='utf-8')
        changed += 1
print('stamped', changed, 'files:', hash_of)
