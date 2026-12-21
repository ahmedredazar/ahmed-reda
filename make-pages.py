#!/usr/bin/env python3
"""Build the copy that goes to Cloudflare Pages (root of the domain).

Only difference from the GitHub Pages copy: a link written as /ahmed-reda/...
(the project path) becomes /..., because Pages serves the site from the root.
Absolute links that already name the github.io host are left alone.
"""
import pathlib, shutil, re, sys

root = pathlib.Path(__file__).parent
out = pathlib.Path('/tmp/pages-dist')
if out.exists():
    shutil.rmtree(out)
skip_dirs = {'.git', 'supabase', '__pycache__'}
skip_files = {'make-pages.py'}
for src in root.rglob('*'):
    rel = src.relative_to(root)
    if any(part in skip_dirs for part in rel.parts):
        continue
    if src.is_file() and src.name in skip_files:
        continue
    dst = out / rel
    if src.is_dir():
        dst.mkdir(parents=True, exist_ok=True)
        continue
    dst.parent.mkdir(parents=True, exist_ok=True)
    if src.suffix in ('.html', '.js', '.css', '.json'):
        text = src.read_text(encoding='utf-8')
        fixed = re.sub(r'(?<!https://ahmedredazar\.github\.io)/ahmed-reda/', '/', text)
        dst.write_text(fixed, encoding='utf-8')
    else:
        shutil.copy2(src, dst)
print('built', out, sum(1 for _ in out.rglob('*') if _.is_file()), 'files')
