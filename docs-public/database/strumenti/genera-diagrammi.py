import json, os
HERE = os.path.dirname(os.path.abspath(__file__))
D = json.load(open(os.path.join(HERE, 'schema.json'), encoding='utf-8'))
OUT = os.path.join(HERE, '..', 'diagrammi')
cols = {}
for c in D['columns']:
    cols.setdefault(c['t'], []).append(c)
pk = {}
for c in D['cons']:
    if c['type'] == 'p': pk[c['t']] = c['cols']
fks = [c for c in D['cons'] if c['type'] == 'f']
uniq = {}
for i in D['idx']:
    if 'UNIQUE' in i['def'] and not i['name'].endswith('_pkey'):
        inside = i['def'].split('(')[-1].rstrip(')')
        cs = [x.strip().strip('"') for x in inside.split(',')]
        uniq.setdefault(i['t'], []).append(cs)
fkcols = {(c['t'], col) for c in fks for col in c['cols']}
LOGICAL = [('admin_audit_log', 'admin_id', 'users'), ('dsa_notices', 'decided_by', 'users'), ('jurors', 'decided_by', 'users')]

AREAS = {
 '01-utenti-accesso': ('Utenti, profili e accesso', ['users', 'user_preferences', 'organization_profiles', 'account', 'session', 'verification', 'user_active_months']),
 '02-volumi-generi': ('Volumi e generi', ['books', 'categories', 'book_categories', 'book_likes', 'book_watches', 'book_view_days', 'library_picks']),
 '03-prestiti': ('Prestiti', ['loan_requests', 'loan_messages']),
 '04-social-notifiche': ('Comunità, notifiche e statistiche', ['reviews', 'user_follows', 'posts', 'post_reactions', 'post_reports', 'notifications', 'library_story_views', 'catalog_download_days']),
 '05-moderazione': ('Moderazione, giuria e amministrazione', ['moderation_cases', 'library_reports', 'user_warnings', 'jurors', 'case_jurors', 'banned_emails', 'admin_audit_log']),
 '06-dsa-luoghi': ('Segnalazioni DSA e luoghi', ['dsa_notices', 'places', 'place_names']),
}
COLOR = {'01': '#f3e3e5', '02': '#efe5d3', '03': '#e6ecdf', '04': '#e3e9ee', '05': '#efe0d6', '06': '#ece8f1'}
area_of = {t: k[:2] for k, (_, ts) in AREAS.items() for t in ts}

STYLE = '''skinparam backgroundColor #fdfbf7
skinparam defaultFontName "DejaVu Sans"
skinparam defaultFontSize 12
skinparam shadowing false
skinparam roundCorner 6
skinparam linetype ortho
skinparam ArrowColor #5f554c
skinparam ClassBorderColor #7a1e2b
skinparam ClassHeaderBackgroundColor #f4efe6
skinparam ClassBackgroundColor #ffffff
skinparam ClassFontStyle bold
skinparam ClassAttributeFontSize 11
skinparam ClassStereotypeFontSize 10
hide circle
hide methods
hide stereotypes
'''

def short_type(c):
    t = c['gtype'] or c['type']
    t = t.replace('character varying', 'varchar').replace('timestamp(3) without time zone', 'timestamp').replace('timestamp(3) with time zone', 'timestamptz').replace('timestamp with time zone', 'timestamptz').replace('timestamp without time zone', 'timestamp').replace('double precision', 'double').replace('geography(Point,4326)', 'geography(Point)')
    return t

def entity(t, full=True):
    area = area_of.get(t, '01')
    lines = [f'entity "{t}" as {t} {COLOR[area]} {{']
    pks = pk.get(t, [])
    us = [u for u in uniq.get(t, []) if len(u) == 1]
    us1 = {u[0] for u in us}
    ordered = sorted(cols[t], key=lambda c: (c['c'] not in pks, c['pos']))
    first_non_pk = True
    for c in ordered:
        if not full and c['c'] not in pks: continue
        if c['c'] not in pks and first_non_pk:
            lines.append('  --'); first_non_pk = False
        tags = []
        if c['c'] in pks: tags.append('PK')
        if (t, c['c']) in fkcols: tags.append('FK')
        if c['c'] in us1: tags.append('UQ')
        mand = '*' if c['null'] == 'NO' else ' '
        tag = f" <color:#7a1e2b>{' '.join(tags)}</color>" if tags else ''
        lines.append(f'  {mand} {c["c"]} : {short_type(c)}{tag}')
    if not full and len(cols[t]) > len(pks):
        lines.append('  --'); lines.append(f'  <i>… {len(cols[t]) - len(pks)} colonne (vedi la sua area)</i>')
    lines.append('}')
    return '\n'.join(lines)

def rel(fk, tables):
    child, parent = fk['t'], fk['ref']
    if child not in tables or parent not in tables: return None
    cc = fk['cols']
    nullable = any(c['null'] == 'YES' for c in cols[child] if c['c'] in cc)
    unique = cc == pk.get(child) or any(sorted(u) == sorted(cc) for u in uniq.get(child, []))
    left = '|o' if nullable else '||'
    right = 'o|' if unique else 'o{'
    lbl = ', '.join(cc)
    return f'{parent} {left}--{right} {child} : {lbl}'

def diagram(name, title, tables, stubs=(), lr=False):
    out = ['@startuml ' + name, STYLE] + (['left to right direction'] if lr else []) + [f'title {title}', '']
    for t in tables: out.append(entity(t, True))
    for t in stubs: out.append(entity(t, False))
    allt = set(tables) | set(stubs)
    out.append('')
    for fk in fks:
        if fk['t'] in tables or fk['ref'] in tables:
            r = rel(fk, allt)
            if r: out.append(r)
    for child, col, parent in LOGICAL:
        if child in allt and parent in allt and (child in tables or parent in tables):
            out.append(f'{parent} |o..o{{ {child} : {col} (senza FK)')
    out.append('@enduml')
    open(os.path.join(OUT, name + '.puml'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')

all_tables = [t for _, (_, ts) in AREAS.items() for t in ts]
assert sorted(all_tables) == sorted(cols), set(cols) ^ set(all_tables)
diagram('00-schema-completo', 'Lookup — schema fisico completo del database (34 tabelle)', all_tables, lr=True)
for key, (title, ts) in AREAS.items():
    stubs = sorted({fk['ref'] for fk in fks if fk['t'] in ts and fk['ref'] not in ts} | {fk['t'] for fk in fks if fk['ref'] in ts and fk['t'] not in ts and key != '01-utenti-accesso'} | ({'users'} if any(c in ts for c, _, _ in LOGICAL) and 'users' not in ts else set()))
    diagram(key, f'Area — {title}', ts, stubs)
json.dump({'areas': AREAS}, open(os.path.join(HERE, 'areas.json'), 'w', encoding='utf-8'))
print('ok')
