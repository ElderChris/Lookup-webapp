import json, re, sys
import os
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from descrizioni import DESC, AREA_INTRO

D = json.load(open(os.path.join(HERE, 'schema.json'), encoding='utf-8'))
AREAS = json.load(open(os.path.join(HERE, 'areas.json'), encoding='utf-8'))['areas']
cols = {}
for c in D['columns']:
    cols.setdefault(c['t'], []).append(c)
pk = {c['t']: c['cols'] for c in D['cons'] if c['type'] == 'p'}
fks = [c for c in D['cons'] if c['type'] == 'f']
fkcols = {(c['t'], col): c for c in fks for col in c['cols']}
idx = {}
for i in D['idx']:
    idx.setdefault(i['t'], []).append(i)
_all = {c['t'] for c in D['columns']}
_covered = {t for _, ts in AREAS.values() for t in ts}
assert _all == _covered, ('tabelle senza area', _all ^ _covered)
ONDEL = {'c': 'CASCADE', 'n': 'SET NULL', 'a': 'NO ACTION', 'r': 'RESTRICT', 'd': 'SET DEFAULT'}

def typ(c):
    t = c['gtype']
    for a, b in [('character varying', 'varchar'), ('timestamp(3) with time zone', 'timestamptz'), ('timestamp(3) without time zone', 'timestamp'),
                 ('timestamp with time zone', 'timestamptz'), ('timestamp without time zone', 'timestamp'), ('double precision', 'double precision'),
                 ('geography(Point,4326)', 'geography(Point, 4326)')]:
        t = t.replace(a, b)
    return t

def default(c):
    d = c['def']
    if not d: return ''
    if d.startswith('nextval('): return 'sequenza'
    d = re.sub(r"::[a-z ]+(\([0-9]+\))?", '', d)
    return d.replace('CURRENT_TIMESTAMP', 'now')

def card(fk):
    child = fk['t']; cc = fk['cols']
    nullable = any(c['null'] == 'YES' for c in cols[child] if c['c'] in cc)
    unique = cc == pk.get(child) or any(
        'UNIQUE' in i['def'] and sorted(x.strip().strip('"') for x in i['def'].split('(')[-1].rstrip(')').split(',')) == sorted(cc)
        for i in idx.get(child, []))
    parent_side = '0..1' if nullable else '1'
    child_side = '0..1' if unique else '0..N'
    return parent_side, child_side

def table_md(t):
    out = [f'#### `{t}`', '', DESC[t], '']
    out += ['| Colonna | Tipo | Null | Predefinito | Chiave |', '|---|---|---|---|---|']
    pks = pk.get(t, [])
    uq1 = set()
    for i in idx.get(t, []):
        if 'UNIQUE' in i['def'] and not i['name'].endswith('_pkey'):
            cs = [x.strip().strip('"') for x in i['def'].split('(')[-1].rstrip(')').split(',')]
            if len(cs) == 1: uq1.add(cs[0])
    for c in sorted(cols[t], key=lambda c: (c['c'] not in pks, c['pos'])):
        keys = []
        if c['c'] in pks: keys.append('PK')
        if (t, c['c']) in fkcols:
            f = fkcols[(t, c['c'])]
            keys.append(f"FK → `{f['ref']}.{f['refcols'][f['cols'].index(c['c'])]}`")
        if c['c'] in uq1: keys.append('UNIQUE')
        out.append(f"| `{c['c']}` | {typ(c)} | {'sì' if c['null'] == 'YES' else 'no'} | {('`' + default(c) + '`') if default(c) else ''} | {', '.join(keys)} |")
    extra = []
    for i in sorted(idx.get(t, []), key=lambda i: i['name']):
        if i['name'].endswith('_pkey'): continue
        d = i['def'].split(' USING ')[1]
        kind = 'unico' if 'UNIQUE' in i['def'] else 'indice'
        extra.append(f"`{i['name']}` ({kind}): `{d}`")
    if extra:
        out += ['', '**Indici**: ' + '; '.join(extra) + '.']
    out.append('')
    return '\n'.join(out)

md = []
md.append('''# Schema del database di Lookup

Versione `3.0.0-beta.13` (dicembre 2026). PostgreSQL 16 con PostGIS 3.7 ed
estensioni `postgis`, `pg_trgm`, `citext`; struttura definita dalle 28
migrazioni Prisma in `apps/api/prisma/migrations` (modelli in
`apps/api/prisma/schema.prisma`). **34 tabelle, 266 colonne, 46 chiavi
esterne, 3 riferimenti logici senza chiave esterna**, un trigger.

Lo schema fisico qui sotto è ricavato dal database reale: le migrazioni sono
state applicate a un database vuoto e tabelle, colonne, chiavi e indici sono
stati letti dal catalogo di PostgreSQL (`information_schema`, `pg_constraint`,
`pg_indexes`). La tabella `spatial_ref_sys` di PostGIS non è riportata.

## Come leggere i diagrammi

**Schema concettuale (notazione di Chen)**

| Simbolo | Significato |
|---|---|
| Rettangolo | Entità |
| Rombo | Relazione fra entità |
| Ovale | Attributo; sottolineato se è la chiave |
| Triangolo «ISA» | Specializzazione (t, e = totale ed esclusiva: ogni utente è persona oppure ente) |
| (min, max) | Cardinalità: con quante istanze della relazione partecipa ciascuna istanza dell'entità |

**Schema fisico (notazione crow's foot)**

| Simbolo | Significato |
|---|---|
| Riquadro | Tabella: chiave primaria in alto, poi le altre colonne con il tipo |
| `*` / pallino pieno | Colonna obbligatoria (`NOT NULL`) |
| PK, FK, UQ | Chiave primaria, chiave esterna, valore unico |
| `\\|\\|` | Esattamente uno |
| `\\|o` | Zero o uno |
| `o{` (zampa di gallina) | Zero o molti |
| Linea tratteggiata | Riferimento logico senza chiave esterna |

I colori dei riquadri indicano l'area: utenti e accesso (rosa), volumi
(sabbia), prestiti (verde), comunità (azzurro), moderazione (terracotta),
DSA e luoghi (lilla). Nei diagrammi per area le tabelle di altre aree
compaiono ridotte alla sola chiave primaria.

## Schema concettuale

![Schema concettuale in notazione di Chen](diagrammi/10-concettuale-chen.svg)

Lettura delle principali cardinalità:

- un **utente** possiede zero o più **volumi**; ogni volume ha esattamente un proprietario;
- un volume ha da uno a cinque **generi**; un genere può essere sottogenere di una macro-area;
- un **prestito** riguarda un solo volume e due utenti con ruoli diversi (chi chiede, chi presta) e contiene zero o più **messaggi**;
- fra utenti: **recensisce** (con voto e testo, una per coppia) e **segue** sono relazioni molti-a-molti dell'entità con sé stessa;
- fra utenti e volumi: **mi piace**, **avvisami** e **consiglia** (al massimo tre per utente, con nota e posizione);
- un **caso di moderazione** riguarda una libreria, raccoglie una o più **segnalazioni**, è votato da al massimo cinque **giurati** e produce al massimo un **avvertimento**;
- **profilo dell'ente** e **preferenze** sono in relazione 1:1 facoltativa con l'utente;
- **segnalazione DSA** e **comune** sono indipendenti dal resto.

## Schema fisico completo

![Schema fisico completo](diagrammi/00-schema-completo.svg)
''')

for key, (title, ts) in AREAS.items():
    md.append(f'## Area — {title}\n')
    md.append(f'![Area — {title}](diagrammi/{key}.svg)\n')
    md.append(AREA_INTRO[key] + '\n')
    for t in ts:
        md.append(table_md(t))

# Relazioni
rows = []
for f in sorted(fks, key=lambda f: (f['ref'], f['t'])):
    p, ch = card(f)
    rows.append(f"| `{f['ref']}` | `{f['t']}`.`{', '.join(f['cols'])}` | {p} : {ch} | {ONDEL[f['ondel']]} |")
md.append('''## Tutte le relazioni (chiavi esterne)

Cardinalità lette dalla struttura: lato padre «1» se la colonna è
obbligatoria, «0..1» se ammette `NULL`; lato figlio «0..1» se la colonna è
unica o coincide con la chiave primaria, altrimenti «0..N».

| Tabella padre | Tabella figlia e colonna | Cardinalità (padre : figlio) | Alla cancellazione del padre |
|---|---|---|---|
''' + '\n'.join(rows) + '''

Riferimenti logici, senza chiave esterna per scelta (devono sopravvivere
alla cancellazione dell'utente o possono contenere valori diversi da un id):

| Colonna | Si riferisce a | Perché senza chiave esterna |
|---|---|---|
| `admin_audit_log.admin_id` | `users.id` | Il registro resta anche se l'amministratore viene eliminato |
| `dsa_notices.decided_by` | `users.id` | La decisione resta valida anche dopo l'eliminazione di chi l'ha presa |
| `jurors.decided_by` | `users.id` | Può valere anche `system` (revoca automatica) |

Non sono riferimenti, nonostante il nome: `moderation_cases.decided_by`
(`jury` o `admin`), `admin_audit_log.target_id` (id di qualsiasi tipo di
oggetto, indicato da `target_type`).
''')

md.append('''## Trigger e dati geografici

**`sync_user_location_trigger`** (`BEFORE INSERT OR UPDATE` su `users`) esegue
`sync_user_location_from_latlng()`:

1. se `location_precision` manca assegna il predefinito: 2 (zona) per le persone, 3 (esatta) per gli enti;
2. calcola `location` (`geography(Point, 4326)`) da `lat` e `lng`;
3. calcola la versione pubblica: `public_city` vuota se la posizione è nascosta; `public_lat`/`public_lng` vuote per «nascosta» e «città», al centro di una cella di circa 220 m per «zona» (punto fisso per cella: richieste ripetute non permettono di ricostruire la posizione), uguali alle vere per «esatta»; `public_location` di conseguenza.

Gli indici GiST `users_location_gist` e `users_public_location_gist` servono
alle ricerche per distanza (`ST_DWithin`), che usano solo
`public_location`. L'indice GIN a trigrammi su `place_names.name_norm`
permette di trovare i comuni anche con errori di battitura.

## Conservazione dei dati

Il job notturno `retention` (3:00 UTC) cancella: `admin_audit_log` dopo 12
mesi; account `pending` mai confermati dopo 30 giorni; `session` e
`verification` scaduti; account bloccati 30 giorni dopo il blocco e
`banned_emails` scadute (3 anni); file delle copertine non più usati;
`dsa_notices` decise da oltre 12 mesi; `user_active_months` oltre 12 mesi.
L'eliminazione di un account cancella in cascata tutte le righe collegate,
tranne il registro delle azioni e le segnalazioni DSA.

## Rigenerare questo documento

Gli script sono in `strumenti/` (Python 3 con il pacchetto `markdown`,
PlantUML e Graphviz):

| File | Cosa fa |
|---|---|
| `estrai-schema.sql` | Legge dal catalogo di PostgreSQL tabelle, colonne, vincoli, indici e trigger e li restituisce come JSON |
| `schema.json` | Risultato dell'estrazione usato per questa versione |
| `descrizioni.py` | Descrizioni delle tabelle e delle aree (testo scritto a mano) |
| `genera-diagrammi.py` | Scrive i diagrammi fisici `.puml` (completo e per area) e `areas.json` |
| `genera-documento.py` | Scrive `schema-database.md` |
| `genera-html.py` | Scrive `schema-database.html` con i diagrammi incorporati |

```bash
# 1. database vuoto con tutte le migrazioni (PostgreSQL 16 con PostGIS)
createdb lookup_schema
psql -d lookup_schema -c "create extension postgis; create extension pg_trgm; create extension citext;"
for m in apps/api/prisma/migrations/*/migration.sql; do psql -d lookup_schema -f "$m"; done
# 2. estrazione dello schema
cd docs-public/database/strumenti
psql -d lookup_schema -At -f estrai-schema.sql > schema.json
# 3. diagrammi, documento e pagina HTML
python genera-diagrammi.py
plantuml -tsvg ../diagrammi/0*.puml
dot -Kneato -Tsvg ../diagrammi/10-concettuale-chen.dot -o ../diagrammi/10-concettuale-chen.svg
python genera-documento.py
python genera-html.py
```

Lo schema concettuale (`10-concettuale-chen.dot`) e le descrizioni in
`descrizioni.py` sono scritti a mano: vanno aggiornati quando cambiano
entità, relazioni o tabelle. `genera-documento.py` si ferma se una tabella
non ha descrizione.
''')

open(os.path.join(HERE, '..', 'schema-database.md'), 'w', encoding='utf-8').write('\n'.join(md))
print('ok')
