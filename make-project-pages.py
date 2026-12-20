#!/usr/bin/env python3
"""One real page per project, so a project's link has its own preview card.

project.html reads its slug out of ?p=, which means every project shares one
set of meta tags. Here each published project gets a page of its own:

    project-<slug>.html      (Arabic)   ->  project-<slug>-en.html (English)

built from the two templates with the project's own title, summary, address
and card, and with the slug baked in so the page renders that project without
a query string. Run it again after adding a project:

    python3 make-project-pages.py
"""
import json, pathlib, re, html

ROOT = pathlib.Path(__file__).parent
SITE = 'https://ahmedredazar.github.io/ahmed-reda/'

def plain(x):
    if isinstance(x, dict):
        if x.get('ph'):
            return ''
        return plain(x.get('v'))
    return x if isinstance(x, str) else ''

data = json.loads((ROOT / 'content.json').read_text(encoding='utf-8'))
projects = [p for p in data.get('projects', []) if plain(p.get('ar')) and plain(p.get('en'))]
en_by_slug = {p['slug']: p for p in (data.get('en', {}).get('projects') or [])}

# the list the site reads to know which projects have a page of their own
slugs = [p['slug'] for p in projects]
print('projects with a page:', slugs)

def rewrite(tpl, lang, p):
    other = en_by_slug.get(p['slug'], {})
    name = plain(p['en']) if lang == 'en' else plain(p['ar'])
    name_en = plain(p['en'])
    summary = plain(other.get('summary')) if lang == 'en' else plain(p.get('summary'))
    if not summary:
        summary = plain(p.get('kind')) or name
    slug = p['slug']
    page = f'project-{slug}{"-en" if lang == "en" else ""}.html'
    card = f'{SITE}assets/img/og/project-{slug}.jpg'
    title = f'{name} — {"Ahmed Reda" if lang == "en" else "أحمد رضا"}'

    def sub(pattern, repl, s, count=0):
        return re.sub(pattern, repl, s, count=count)

    s = tpl
    s = sub(r'<title>.*?</title>', f'<title>{html.escape(title)}</title>', s, 1)
    s = sub(r'<meta name="description" content="[^"]*">',
            f'<meta name="description" content="{html.escape(summary, quote=True)}">', s, 1)
    for prop in ('og:title', 'twitter:title'):
        s = sub(rf'(<meta (?:property|name)="{prop}" content=")[^"]*(">)',
                lambda m: m.group(1) + html.escape(title, quote=True) + m.group(2), s)
    for prop in ('og:description', 'twitter:description'):
        s = sub(rf'(<meta (?:property|name)="{prop}" content=")[^"]*(">)',
                lambda m: m.group(1) + html.escape(summary, quote=True) + m.group(2), s)
    s = sub(r'(<meta property="og:image" content=")[^"]*(">)', rf'\g<1>{card}\g<2>', s)
    s = sub(r'(<meta property="og:image:secure_url" content=")[^"]*(">)', rf'\g<1>{card}\g<2>', s)
    s = sub(r'(<meta name="twitter:image" content=")[^"]*(">)', rf'\g<1>{card}\g<2>', s)
    s = sub(r'(<meta property="og:image:alt" content=")[^"]*(">)',
            lambda m: m.group(1) + html.escape(name_en, quote=True) + m.group(2), s)
    s = sub(r'(<meta property="og:url" content=")[^"]*(">)', rf'\g<1>{SITE}{page}\g<2>', s)
    s = sub(r'(<link rel="alternate" hreflang="ar" href=")[^"]*(">)',
            rf'\g<1>project-{slug}.html\g<2>', s)
    s = sub(r'(<link rel="alternate" hreflang="en" href=")[^"]*(">)',
            rf'\g<1>project-{slug}-en.html\g<2>', s)
    # the slug, so the page renders this project with no query string
    s = s.replace('<script>try{if(localStorage.getItem("theme")==="dark")',
                  f'<script>window.__FIXED_PROJECT={json.dumps(slug)};</script>\n'
                  '<script>try{if(localStorage.getItem("theme")==="dark")', 1)
    return s

made = []
for p in projects:
    for lang, tpl_name in (('ar', 'project.html'), ('en', 'project-en.html')):
        tpl = (ROOT / tpl_name).read_text(encoding='utf-8')
        out = f'project-{p["slug"]}{"-en" if lang == "en" else ""}.html'
        (ROOT / out).write_text(rewrite(tpl, lang, p), encoding='utf-8')
        made.append(out)

# tell every page which projects have one, so the wall links to them
marker = '<script>try{if(localStorage.getItem("theme")==="dark")'
listing = f'<script>window.__PROJECT_PAGES={json.dumps(slugs)};</script>\n'
for f in sorted(ROOT.glob('*.html')):
    if f.name == 'edit.html' or f.name.startswith('project-'):
        continue
    s = f.read_text(encoding='utf-8')
    s = re.sub(r'<script>window\.__PROJECT_PAGES=\[[^\]]*\];</script>\n', '', s)
    if marker in s:
        s = s.replace(marker, listing + marker, 1)
        f.write_text(s, encoding='utf-8')

print('wrote:', ', '.join(made))
