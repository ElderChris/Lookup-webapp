// =============================================================================
// apps/api/scripts/export-sql.mjs — Script SQL del database (prisma/sql/)
// =============================================================================
// Rigenera i tre file SQL che descrivono il database per chi lo vuole creare
// o leggere senza Node e Prisma:
//
//   prisma/sql/01-schema.sql          struttura completa: estensioni, tabelle,
//                                     campi geografici, funzioni, trigger, indici
//   prisma/sql/02-comuni.sql          elenco dei comuni (ricerca per luogo)
//   prisma/sql/03-dati-di-prova.sql   dati di prova (utenti, enti, volumi, generi)
//
// Come li ottiene: crea un database temporaneo, ci applica le migrazioni in
// ordine (le stesse dell'applicazione), lo popola con prisma/seed.mjs e lo
// esporta con pg_dump; alla fine cancella il database temporaneo. I file
// quindi coincidono sempre con migrazioni e seed: dopo una nuova migrazione
// o una modifica del seed basta rilanciare lo script.
//
// Uso (dalla cartella apps/api, servizi Docker avviati):
//   node scripts/export-sql.mjs
// Con psql e pg_dump installati sul computer invece che nel container:
//   PG_LOCAL=1 node scripts/export-sql.mjs
//
// Variabili: DATABASE_URL (di base quella di .env), PG_CONTAINER
// (lookup-postgres). Il test tests/lib/sqlScripts.test.js controlla che
// 01-schema.sql abbia le stesse tabelle e colonne del database di test.
// =============================================================================

import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

try {
  process.loadEnvFile(new URL('../.env', import.meta.url));
} catch (_) {
  /* .env facoltativo */
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'prisma', 'sql');
const MIGRATIONS = path.join(ROOT, 'prisma', 'migrations');
const TEMP_DB = 'lookup_sql_export';
const LOCAL = !!process.env.PG_LOCAL;
const CONTAINER = process.env.PG_CONTAINER || 'lookup-postgres';

const base = new URL(
  process.env.DATABASE_URL || 'postgresql://lookup:lookup_dev@localhost:5432/lookup'
);
const user = decodeURIComponent(base.username);
const password = decodeURIComponent(base.password);
const tempUrl = new URL(base);
tempUrl.pathname = `/${TEMP_DB}`;
tempUrl.search = '';

/** Esegue psql o pg_dump, locale o nel container. Ritorna lo stdout. */
function pg(tool, args, { db = TEMP_DB, input } = {}) {
  const common = ['-U', user, '-d', db];
  // Niente avvisi del server (NOTICE) nell'output delle migrazioni
  const quiet = '-c client_min_messages=warning';
  if (LOCAL) {
    return execFileSync(
      tool,
      ['-h', base.hostname, '-p', base.port || '5432', ...common, ...args],
      {
        input,
        env: { ...process.env, PGPASSWORD: password, PGOPTIONS: quiet },
        stdio: ['pipe', 'pipe', 'pipe'],
        maxBuffer: 64 * 1024 * 1024,
        encoding: 'utf8',
      }
    );
  }
  return execFileSync(
    'docker',
    ['exec', '-i', '-e', `PGOPTIONS=${quiet}`, CONTAINER, tool, ...common, ...args],
    {
      // stderr raccolto: in caso di errore finisce nel messaggio dell'eccezione.
      // pg_dump avvisa sempre del vincolo circolare di categories (genere
      // padre): e' atteso, per questo 03-dati-di-prova.sql usa --disable-triggers
      stdio: ['pipe', 'pipe', 'pipe'],
      input,
      maxBuffer: 64 * 1024 * 1024,
      encoding: 'utf8',
    }
  );
}

const psql = (sql, opts) =>
  pg('psql', ['-v', 'ON_ERROR_STOP=1', '-q', '-X'], { ...opts, input: sql });

/** Toglie da un dump le righe che cambiano a ogni esecuzione o versione */
function clean(dump) {
  return dump
    .split('\n')
    .filter(
      (l) =>
        !/^\\(restrict|unrestrict) /.test(l) &&
        !/^-- Dumped (from|by) /.test(l) &&
        !/^SET transaction_timeout/.test(l)
    )
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function write(file, header, body) {
  writeFileSync(path.join(OUT, file), `${header.trim()}\n\n${body}\n`);
  console.log(`  ✓ prisma/sql/${file}`);
}

const PLACES = ['places', 'place_names'];

console.log(`Database temporaneo ${TEMP_DB} (${LOCAL ? 'psql locale' : `container ${CONTAINER}`})`);
psql(`DROP DATABASE IF EXISTS ${TEMP_DB};\nCREATE DATABASE ${TEMP_DB} OWNER ${user};`, {
  db: 'postgres',
});
try {
  // Estensioni: nel container le crea infra/postgres/init.sql
  psql(
    'CREATE EXTENSION IF NOT EXISTS postgis;\n' +
      'CREATE EXTENSION IF NOT EXISTS pg_trgm;\n' +
      'CREATE EXTENSION IF NOT EXISTS citext;'
  );
  const migrations = readdirSync(MIGRATIONS, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort();
  for (const m of migrations) {
    psql(readFileSync(path.join(MIGRATIONS, m, 'migration.sql'), 'utf8'));
  }
  console.log(`  ${migrations.length} migrazioni applicate`);

  execFileSync(process.execPath, ['prisma/seed.mjs'], {
    cwd: ROOT,
    env: { ...process.env, DATABASE_URL: tempUrl.toString() },
    stdio: ['ignore', 'ignore', 'inherit'],
  });
  console.log('  dati di prova caricati (prisma/seed.mjs)');

  mkdirSync(OUT, { recursive: true });
  const schema = pg('pg_dump', ['--schema-only', '--no-owner', '--no-privileges']);
  write(
    '01-schema.sql',
    `
-- =============================================================================
-- Lookup — struttura del database (PostgreSQL 16 + PostGIS)
-- =============================================================================
-- Generato da apps/api/scripts/export-sql.mjs a partire dalle migrazioni in
-- apps/api/prisma/migrations (${migrations.length}, fino a ${migrations.at(-1)}). Non modificare a mano:
-- si rigenera con lo script.
--
-- Contiene estensioni (postgis, pg_trgm, citext), tabelle, campi geografici
-- (users.location e users.public_location, geography(Point, 4326) con indice
-- GiST), funzioni e trigger che li calcolano, indici e vincoli.
--
-- Uso, su un database vuoto:
--   psql -d <database> -f 01-schema.sql
--   psql -d <database> -f 02-comuni.sql
--   psql -d <database> -f 03-dati-di-prova.sql
-- L'applicazione invece crea il database con le migrazioni (prisma migrate
-- deploy, eseguito da scripts/verify.ps1): questi file servono a leggerlo o a
-- crearlo senza Node.
-- =============================================================================`,
    clean(schema)
  );

  const places = pg('pg_dump', [
    '--data-only',
    '--no-owner',
    '--inserts',
    '--rows-per-insert=200',
    ...PLACES.flatMap((t) => ['-t', t]),
  ]);
  write(
    '02-comuni.sql',
    `
-- =============================================================================
-- Lookup — comuni italiani (ricerca per luogo in Esplora)
-- =============================================================================
-- Generato da apps/api/scripts/export-sql.mjs. Dati dalla migrazione
-- 20261125150000_places: confini amministrativi © ISTAT, licenza CC BY 4.0,
-- nella versione GeoJSON di Openpolis; la posizione e' il centro geometrico
-- del territorio. Da caricare dopo 01-schema.sql.
-- =============================================================================`,
    clean(places)
  );

  const seed = pg('pg_dump', [
    '--data-only',
    '--no-owner',
    '--column-inserts',
    '--disable-triggers',
    ...PLACES.flatMap((t) => ['-T', t]),
  ]);
  write(
    '03-dati-di-prova.sql',
    `
-- =============================================================================
-- Lookup — dati di prova
-- =============================================================================
-- Generato da apps/api/scripts/export-sql.mjs eseguendo prisma/seed.mjs: 81
-- generi, 55 utenti (persone, enti con il loro profilo, account dimostrativi
-- e l'amministratore), 393 volumi, prestiti, recensioni, aggiornamenti,
-- follow, preferiti e notifiche. Password di tutti gli account:
-- Lookup2026! (solo per prove in locale). Da caricare dopo 01-schema.sql e
-- 02-comuni.sql. --disable-triggers: le posizioni geografiche sono gia'
-- calcolate nei dati, i trigger non devono ricalcolarle; serve un utente
-- con i permessi per disattivarli (il proprietario del database).
-- =============================================================================`,
    clean(seed)
  );
} finally {
  psql(`DROP DATABASE IF EXISTS ${TEMP_DB};`, { db: 'postgres' });
  console.log(`Database temporaneo ${TEMP_DB} cancellato`);
}
