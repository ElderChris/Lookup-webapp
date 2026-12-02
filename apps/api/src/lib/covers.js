// =============================================================================
// src/lib/covers.js — Copertine caricate dai proprietari dei volumi
// =============================================================================
// Il proprietario carica una foto (JPEG, PNG o WebP, al massimo 5 MB). Il
// server non conserva mai l'originale: ne ricava due immagini WebP
//   <chiave>.webp        media, al massimo 480×720, proporzioni intatte
//                        (dettaglio del volume)
//   <chiave>-thumb.webp  miniatura 160×240 ritagliata in 2:3 (schede, elenchi)
// La chiave e' "<id del volume>-<12 caratteri casuali>": cambia a ogni nuovo
// caricamento, cosi' gli indirizzi si possono mettere in cache per sempre e
// non si indovinano scorrendo i numeri.
//
// Scelte (vedi docs/verifica-requisiti-cliente.md, documentazione locale):
// - il tipo si controlla sul contenuto (sharp legge l'intestazione del file),
//   non sul Content-Type dichiarato dal browser;
// - la rotazione EXIF viene applicata e tutti i metadati (EXIF, GPS, profilo
//   della fotocamera) vengono tolti: una foto fatta in casa col telefono non
//   deve rivelare dove abita il proprietario;
// - limite di 40 milioni di pixel contro le immagini "bomba";
// - i file stanno in MEDIA_DIR (default apps/api/data/media; nel container un
//   volume Docker) e li serve l'API in GET /api/media/covers/:file.
// =============================================================================

import { randomBytes } from 'node:crypto';
import { mkdir, readdir, rename, stat, unlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

/** Tipi accettati nel caricamento (Content-Type e formato reale) */
export const COVER_CONTENT_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const COVER_FORMATS = ['jpeg', 'png', 'webp'];
/** Peso massimo del file caricato */
export const COVER_MAX_BYTES = 5 * 1024 * 1024;
/** Lato minimo dell'originale: sotto, la miniatura sarebbe sgranata */
export const COVER_MIN_SIDE = 160;
export const COVER_MEDIUM = { width: 480, height: 720 };
export const COVER_THUMB = { width: 160, height: 240 };
const MAX_PIXELS = 40_000_000;
const WEBP = { quality: 80, effort: 4 };

/** Nome di un file di copertina valido (anche per la route che li serve) */
export const COVER_FILE_PATTERN = /^\d+-[a-f0-9]{12}(-thumb)?\.webp$/;

function httpError(statusCode, code, message) {
  const err = new Error(message);
  err.statusCode = statusCode;
  err.code = code;
  return err;
}

/** Cartella dei media (assoluta) */
export function mediaDir() {
  return path.resolve(process.env.MEDIA_DIR || 'data/media');
}

export function coversDir() {
  return path.join(mediaDir(), 'covers');
}

/**
 * Indirizzi pubblici di una copertina caricata.
 * @param {string|null|undefined} key
 * @returns {{ coverUrl: string|null, coverThumbUrl: string|null }}
 */
export function coverUrls(key) {
  if (!key) return { coverUrl: null, coverThumbUrl: null };
  return {
    coverUrl: `/api/media/covers/${key}.webp`,
    coverThumbUrl: `/api/media/covers/${key}-thumb.webp`,
  };
}

/**
 * Controlla l'immagine e ne ricava media e miniatura in WebP.
 * @param {Buffer} buffer
 * @returns {Promise<{ medium: Buffer, thumb: Buffer }>}
 */
export async function processCover(buffer) {
  const opts = { limitInputPixels: MAX_PIXELS, failOn: 'error' };
  let meta;
  try {
    meta = await sharp(buffer, opts).metadata();
  } catch (_) {
    throw httpError(415, 'COVER_INVALID', "Il file non è un'immagine JPEG, PNG o WebP leggibile");
  }
  if (!COVER_FORMATS.includes(meta.format)) {
    throw httpError(415, 'COVER_INVALID', "Il file non è un'immagine JPEG, PNG o WebP leggibile");
  }
  if (!meta.width || !meta.height || meta.width * meta.height > MAX_PIXELS) {
    throw httpError(422, 'COVER_TOO_LARGE', "L'immagine ha troppi pixel: al massimo 40 milioni");
  }
  // Lati dopo la rotazione EXIF (5-8 = ruotata di 90°)
  const rotated = meta.orientation >= 5;
  const w = rotated ? meta.height : meta.width;
  const h = rotated ? meta.width : meta.height;
  if (Math.min(w, h) < COVER_MIN_SIDE) {
    throw httpError(
      422,
      'COVER_TOO_SMALL',
      `L'immagine è troppo piccola: servono almeno ${COVER_MIN_SIDE} pixel per lato`
    );
  }

  try {
    // rotate() senza argomenti applica l'orientamento EXIF; sharp non copia i
    // metadati nell'uscita se non si chiede withMetadata()
    const base = sharp(buffer, opts).rotate();
    const [medium, thumb] = await Promise.all([
      base
        .clone()
        .resize({ ...COVER_MEDIUM, fit: 'inside', withoutEnlargement: true })
        .webp(WEBP)
        .toBuffer(),
      base
        .clone()
        .resize({ ...COVER_THUMB, fit: 'cover', position: 'attention' })
        .webp(WEBP)
        .toBuffer(),
    ]);
    return { medium, thumb };
  } catch (_) {
    throw httpError(415, 'COVER_INVALID', "Il file non è un'immagine JPEG, PNG o WebP leggibile");
  }
}

async function writeAtomic(file, data) {
  const tmp = `${file}.${randomBytes(4).toString('hex')}.tmp`;
  await writeFile(tmp, data);
  await rename(tmp, file);
}

/**
 * Elabora e salva la copertina di un volume. Restituisce la nuova chiave.
 * @param {number} bookId
 * @param {Buffer} buffer
 */
export async function saveCover(bookId, buffer) {
  const { medium, thumb } = await processCover(buffer);
  const key = `${bookId}-${randomBytes(6).toString('hex')}`;
  const dir = coversDir();
  await mkdir(dir, { recursive: true });
  await writeAtomic(path.join(dir, `${key}-thumb.webp`), thumb);
  await writeAtomic(path.join(dir, `${key}.webp`), medium);
  return key;
}

/** Cancella i file di una copertina (nessun errore se mancano gia') */
export async function deleteCoverFiles(key) {
  if (!key) return;
  const dir = coversDir();
  await Promise.all(
    [`${key}.webp`, `${key}-thumb.webp`].map((f) =>
      unlink(path.join(dir, f)).catch((err) => {
        if (err.code !== 'ENOENT') throw err;
      })
    )
  );
}

/**
 * Cancella i file di copertina che nessun volume usa piu' (volumi eliminati
 * insieme all'account, caricamenti interrotti). Solo i file piu' vecchi di
 * `minAgeMs`, per non toccare un caricamento in corso.
 * @returns {Promise<number>} file cancellati
 */
export async function sweepOrphanCovers(
  prisma,
  { minAgeMs = 24 * 3600 * 1000, now = Date.now() } = {}
) {
  const dir = coversDir();
  let files;
  try {
    files = await readdir(dir);
  } catch (err) {
    if (err.code === 'ENOENT') return 0;
    throw err;
  }
  const rows = await prisma.book.findMany({
    where: { coverKey: { not: null } },
    select: { coverKey: true },
  });
  const used = new Set(rows.map((r) => r.coverKey));
  let removed = 0;
  for (const f of files) {
    const key = f.replace(/\.[a-f0-9]{8}\.tmp$/, '').replace(/(-thumb)?\.webp$/, '');
    if (used.has(key)) continue;
    const full = path.join(dir, f);
    const info = await stat(full).catch(() => null);
    if (!info || now - info.mtimeMs < minAgeMs) continue;
    await unlink(full).catch(() => {});
    removed++;
  }
  return removed;
}
