import re, markdown, html, sys, os
# Uso: python genera-html.py  (scrive ../schema-database.html)
base = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
md = open(os.path.join(base, 'schema-database.md'), encoding='utf-8').read()
body = markdown.markdown(md, extensions=['tables', 'fenced_code', 'toc'], extension_configs={'toc': {'slugify': lambda v, s: re.sub(r'[^a-z0-9]+', '-', v.lower()).strip('-')}})
# `\|` serve solo a non spezzare le tabelle Markdown (GFM)
body = body.replace('\\|', '|')
# immagini SVG incorporate
def inline(m):
    src = m.group(1)
    p = os.path.join(base, src)
    svg = open(p, encoding='utf-8').read()
    svg = re.sub(r'^<\?xml[^>]*>', '', svg).strip()
    # id degli elementi (gruppi dei collegamenti): unici nella pagina
    pref = os.path.splitext(os.path.basename(src))[0]
    svg = re.sub(r' id="([^"]*)"', lambda k: ' id="%s-%s"' % (pref, k.group(1)), svg)
    svg = re.sub(r'<svg ', '<svg role="img" aria-label="%s" ' % html.escape(m.group(2)), svg, count=1)
    return '<figure class="diagram%s">%s<figcaption>%s</figcaption></figure>' % (' wide' if pref.startswith(('00-', '10-')) else '', svg, html.escape(m.group(2)))
body = re.sub(r'<p><img alt="([^"]*)" src="([^"]+\.svg)" /></p>', lambda m: inline(type('M', (), {'group': lambda self, i: {1: m.group(2), 2: m.group(1)}[i]})()), body)
# indice laterale: sezioni (h2) e tabelle (h4)
heads = re.findall(r'<h([24]) id="([^"]+)">(.*?)</h\1>', body)
toc = []
for lvl, hid, txt in heads:
    t = re.sub('<[^>]+>', '', txt)
    cls = 'toc-2' if lvl == '2' else 'toc-3'
    toc.append(f'<li class="{cls}"><a href="#{hid}">{t}</a></li>')
page = f'''<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Schema del database di Lookup</title>
<style>
:root {{ --paper:#f4efe6; --paper2:#fbf6ec; --ink:#1a1512; --soft:#5f554c; --burgundy:#7a1e2b; --gold:#b08840; --line:#e2d8c6; }}
* {{ box-sizing: border-box; }}
html {{ scroll-behavior: smooth; }}
@media (prefers-reduced-motion: reduce) {{ html {{ scroll-behavior: auto; }} }}
body {{ margin:0; background:var(--paper); color:var(--ink); font: 16px/1.6 Georgia, "Times New Roman", serif; }}
.layout {{ display:grid; grid-template-columns: 19rem minmax(0,1fr); max-width: 1400px; margin: 0 auto; }}
nav {{ position: sticky; top: 0; height: 100vh; overflow-y: auto; padding: 1.5rem 1rem; border-right: 1px solid var(--line); background: var(--paper2); font: 14px/1.4 system-ui, sans-serif; }}
nav h2 {{ font: 600 12px/1 system-ui, sans-serif; letter-spacing:.12em; text-transform:uppercase; color: var(--burgundy); margin: 0 0 1rem; }}
nav ul {{ list-style:none; margin:0; padding:0; }}
nav a {{ color: var(--soft); text-decoration:none; display:block; padding: 2px 6px; border-radius: 4px; }}
nav a:hover, nav a:focus-visible {{ color: var(--ink); background: #efe5d3; }}
nav .toc-2 {{ margin-top: .7rem; }} nav .toc-2 a {{ color: var(--ink); font-weight: 600; }}
nav .toc-3 a {{ padding-left: 14px; font-size: 13px; }}
main {{ padding: 2rem 2.5rem 5rem; min-width: 0; }}
h1 {{ font-size: 2.4rem; margin: 0 0 .5rem; }}
h2 {{ font-size: 1.7rem; margin: 3rem 0 1rem; padding-bottom: .3rem; border-bottom: 2px solid var(--burgundy); }}
h3, h4 {{ font-size: 1.2rem; margin: 2.2rem 0 .7rem; color: var(--burgundy); scroll-margin-top: 1rem; }}
h2, h3, h4 {{ scroll-margin-top: 1rem; }}
table {{ border-collapse: collapse; width: 100%; margin: .8rem 0 1rem; background: #fffdf8; font-size: 15px; }}
th, td {{ border: 1px solid var(--line); padding: 6px 10px; vertical-align: top; text-align: left; }}
thead th {{ background: #efe5d3; }}
thead tr:has(th:empty + th:empty) {{ display: none; }}
td:first-child {{ white-space: nowrap; }}
code {{ font: 13px/1.4 ui-monospace, Menlo, Consolas, monospace; background: #efe5d3; padding: 1px 4px; border-radius: 3px; }}
pre {{ background: #fffdf8; border: 1px solid var(--line); padding: 12px; overflow-x: auto; }}
pre code {{ background: none; padding: 0; }}
figure.diagram {{ margin: 1rem 0 1.5rem; padding: 1rem; background: #fdfbf7; border: 1px solid var(--line); border-radius: 8px; overflow-x: auto; text-align: center; }}
figure.diagram svg {{ max-width: 100%; height: auto; }}
figure.diagram.wide svg {{ max-width: none; }}
figure.diagram.wide {{ text-align: left; }}
td:nth-child(2) {{ white-space: nowrap; }}
figcaption {{ font: 13px/1.4 system-ui, sans-serif; color: var(--soft); margin-top: .5rem; }}
@media (max-width: 900px) {{ .layout {{ display:block; }} nav {{ position: static; height: auto; max-height: 50vh; border-right: 0; border-bottom: 1px solid var(--line); }} main {{ padding: 1.2rem; }} }}
@media print {{ nav {{ display:none; }} .layout {{ display:block; }} h2 {{ break-before: page; }} h3 {{ break-after: avoid; }} figure, table {{ break-inside: avoid; }} }}
</style>
</head>
<body>
<div class="layout">
<nav aria-label="Indice"><h2>Indice</h2><ul>{''.join(toc)}</ul></nav>
<main>
{body}
</main>
</div>
</body>
</html>
'''
open(os.path.join(base, 'schema-database.html'), 'w', encoding='utf-8').write(page)
print('ok', len(page))
