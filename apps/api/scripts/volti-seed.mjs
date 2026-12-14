// =============================================================================
// apps/api/scripts/volti-seed.mjs — Foto del profilo per i dati di prova
// =============================================================================
// Scarica un volto generato (https://thispersondoesnotexist.com, ogni
// richiesta restituisce un volto nuovo creato da una rete generativa: non
// ritrae persone reali) per ogni lettore dei dati di prova (non per gli enti,
// che hanno l'icona del loro tipo, ne' per l'amministratore), lo riduce a
// 256×256 JPEG e lo salva in prisma/seed-assets/avatars/<id utente>.jpg.
// prisma/seed.mjs usa questi file come foto del profilo.
//
// Le richieste partono una alla volta, a qualche secondo di distanza, per non
// pesare sul servizio. I file già presenti non si riscaricano (con --force
// si sostituiscono tutti).
//
// Uso (dalla cartella apps/api):
//   node scripts/volti-seed.mjs            scarica solo i volti mancanti
//   node scripts/volti-seed.mjs --force    li riscarica tutti
// Poi: npm run db:seed (e node scripts/export-sql.mjs per prisma/sql/).
// =============================================================================

import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { EXTRA } from '../prisma/seed-cinque-citta.mjs';
import { DEMO } from '../prisma/seed-dimostrativi.mjs';

const SOURCE = 'https://thispersondoesnotexist.com/';
const PEOPLE = [
  'usr_chiara',
  'usr_marco',
  'usr_anna',
  'usr_luca',
  'usr_giulia',
  'usr_roberto',
  'usr_admin',
  ...EXTRA.users.filter((u) => u.accountType === 'person').map((u) => u.id),
  // L'account appena iscritto resta senza foto
  ...DEMO.users.filter((u) => u.accountType === 'person' && u.createdAt).map((u) => u.id),
];
const PAUSE_MS = 5000;
const SIZE = 256;

const dir = new URL('../prisma/seed-assets/avatars/', import.meta.url);
mkdirSync(dir, { recursive: true });
const force = process.argv.includes('--force');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

let first = true;
for (const id of PEOPLE) {
  const file = new URL(`${id}.jpg`, dir);
  if (existsSync(file) && !force) {
    console.log(`= ${id}: già presente`);
    continue;
  }
  if (!first) await sleep(PAUSE_MS);
  first = false;
  const res = await fetch(SOURCE, { headers: { Accept: 'image/jpeg' } });
  if (!res.ok) throw new Error(`${SOURCE} ha risposto ${res.status}`);
  const image = Buffer.from(await res.arrayBuffer());
  await sharp(image)
    .resize(SIZE, SIZE, { fit: 'cover' })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(fileURLToPath(file));
  console.log(`+ ${id}: salvato`);
}
