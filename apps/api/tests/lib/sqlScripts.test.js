// =============================================================================
// tests/lib/sqlScripts.test.js — prisma/sql/ allineati alle migrazioni
// =============================================================================
// 01-schema.sql e' generato da scripts/export-sql.mjs: se una migrazione
// aggiunge o cambia tabelle e nessuno lo rigenera, la descrizione del
// database distribuita con il progetto non e' piu' vera. Il test confronta tabelle
// e colonne del file con quelle del database di test (creato dalle
// migrazioni) e controlla che i dati di prova coprano le tabelle del seed.
// =============================================================================

import { describe, it, expect, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { createTestPrisma } from '../helpers.mjs';

const prisma = createTestPrisma();
afterAll(async () => {
  await prisma.$disconnect();
});

const sqlFile = (name) =>
  readFileSync(new URL(`../../prisma/sql/${name}`, import.meta.url), 'utf8');
const RIGENERA = 'rigenerare con: node scripts/export-sql.mjs (cartella apps/api)';

/** { tabella: [colonne] } dalle CREATE TABLE di un dump di pg_dump */
function tablesFromDump(sql) {
  const tables = {};
  for (const m of sql.matchAll(/^CREATE TABLE public\.(\w+) \(\n([\s\S]*?)\n\);/gm)) {
    tables[m[1]] = m[2]
      .split('\n')
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('CONSTRAINT'))
      .map((l) => l.split(/\s+/)[0].replace(/"/g, ''))
      .sort();
  }
  return tables;
}

describe('prisma/sql', () => {
  it('01-schema.sql ha le stesse tabelle e colonne del database creato dalle migrazioni', async () => {
    const rows = await prisma.$queryRaw`
      SELECT c.table_name AS t, c.column_name AS c
        FROM information_schema.columns c
        JOIN information_schema.tables t
          ON t.table_schema = c.table_schema AND t.table_name = c.table_name
       WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
         AND c.table_name NOT IN ('_prisma_migrations', 'spatial_ref_sys')`;
    const db = {};
    for (const r of rows) (db[r.t] ||= []).push(r.c);
    for (const t of Object.keys(db)) db[t].sort();

    expect(tablesFromDump(sqlFile('01-schema.sql')), RIGENERA).toEqual(db);
  });

  it('contiene estensioni, campi geografici e il trigger che li calcola', () => {
    const schema = sqlFile('01-schema.sql');
    for (const ext of ['postgis', 'pg_trgm', 'citext']) {
      expect(schema).toContain(`CREATE EXTENSION IF NOT EXISTS ${ext}`);
    }
    expect(schema).toMatch(/public_location public\.geography\(Point,4326\)/);
    expect(schema).toContain('USING gist (public_location)');
    expect(schema).toContain('CREATE TRIGGER sync_user_location_trigger');
  });

  it('i dati di prova popolano generi, utenti, account, enti e volumi; i comuni sono a parte', () => {
    const seed = sqlFile('03-dati-di-prova.sql');
    for (const t of [
      'categories',
      'users',
      'account',
      'organization_profiles',
      'books',
      'book_categories',
    ]) {
      expect(seed, `${t} — ${RIGENERA}`).toContain(`INSERT INTO public.${t} (`);
    }
    expect(seed).not.toContain('INSERT INTO public.places');
    expect(sqlFile('02-comuni.sql')).toContain('INSERT INTO public.places VALUES');
  });
});
