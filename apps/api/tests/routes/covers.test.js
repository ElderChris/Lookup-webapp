// =============================================================================
// tests/routes/covers.test.js — Copertine caricate (voce 6 del piano)
// =============================================================================
// Caricamento con il file nel corpo della richiesta, controllo del formato
// reale, miniatura 160×240 e immagine media in WebP senza metadati,
// sostituzione e rimozione, file serviti dall'API, pulizia dei file orfani.
// =============================================================================

import { describe, it, expect, afterAll, beforeAll } from 'vitest';
import { mkdtemp, readdir, rm, utimes, writeFile, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { buildTestApp, authHeaders, createTestPrisma, randomBookData, SEED } from '../helpers.mjs';
import { coversDir, sweepOrphanCovers } from '../../src/lib/covers.js';

const prisma = createTestPrisma();
let mediaRoot;

beforeAll(async () => {
  mediaRoot = await mkdtemp(path.join(tmpdir(), 'lookup-media-'));
  process.env.MEDIA_DIR = mediaRoot;
});

afterAll(async () => {
  await prisma.$disconnect();
  await rm(mediaRoot, { recursive: true, force: true });
});

/** Foto finta: JPEG con dati EXIF (posizione GPS compresa) */
async function photo({ width = 900, height = 1350, format = 'jpeg' } = {}) {
  const img = sharp({
    create: { width, height, channels: 3, background: { r: 140, g: 30, b: 40 } },
  }).withExif({
    IFD0: { Make: 'Telefono', Model: 'Prova' },
    IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '40/1 51/1 0/1' },
  });
  return format === 'png' ? img.png().toBuffer() : img.jpeg({ quality: 85 }).toBuffer();
}

async function newBook(ownerId = SEED.USER_CHIARA) {
  const app = await buildTestApp();
  const res = await app.inject({
    method: 'POST',
    url: '/api/books',
    headers: await authHeaders(ownerId),
    payload: randomBookData(),
  });
  expect(res.statusCode).toBe(201);
  return res.json().id;
}

async function upload(bookId, body, { userId = SEED.USER_CHIARA, type = 'image/jpeg' } = {}) {
  const app = await buildTestApp();
  return app.inject({
    method: 'PUT',
    url: `/api/books/${bookId}/cover`,
    headers: { ...(userId ? await authHeaders(userId) : {}), 'content-type': type },
    payload: body,
  });
}

const fileOf = (url) => url.split('/').pop();

describe('PUT /api/books/:id/cover', () => {
  it('genera immagine media e miniatura WebP, senza metadati', async () => {
    const app = await buildTestApp();
    const id = await newBook();
    const res = await upload(id, await photo());
    expect(res.statusCode).toBe(200);
    const { coverUrl, coverThumbUrl } = res.json();
    expect(coverUrl).toMatch(new RegExp(`^/api/media/covers/${id}-[a-f0-9]{12}\\.webp$`));
    expect(coverThumbUrl).toBe(coverUrl.replace('.webp', '-thumb.webp'));

    const thumb = await app.inject({ method: 'GET', url: coverThumbUrl });
    expect(thumb.statusCode).toBe(200);
    expect(thumb.headers['content-type']).toBe('image/webp');
    expect(thumb.headers['cache-control']).toContain('immutable');
    const tm = await sharp(thumb.rawPayload).metadata();
    expect([tm.format, tm.width, tm.height]).toEqual(['webp', 160, 240]);
    expect(tm.exif).toBeUndefined();
    expect(thumb.rawPayload.length).toBeLessThan(30 * 1024);

    const medium = await app.inject({ method: 'GET', url: coverUrl });
    const mm = await sharp(medium.rawPayload).metadata();
    expect([mm.width, mm.height]).toEqual([480, 720]);
    expect(mm.exif).toBeUndefined();

    // Il volume espone gli indirizzi
    const book = (await app.inject({ method: 'GET', url: `/api/books/${id}` })).json();
    expect(book.coverUrl).toBe(coverUrl);
    expect(book.coverThumbUrl).toBe(coverThumbUrl);
  });

  it("applica l'orientamento EXIF e non ingrandisce le immagini piccole", async () => {
    const app = await buildTestApp();
    const id = await newBook();
    // 300×200 ruotata di 90° (orientamento 6): diventa 200×300
    const rotated = await sharp({
      create: { width: 300, height: 200, channels: 3, background: '#335' },
    })
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    const res = await upload(id, rotated);
    expect(res.statusCode).toBe(200);
    const medium = await app.inject({ method: 'GET', url: res.json().coverUrl });
    const mm = await sharp(medium.rawPayload).metadata();
    expect([mm.width, mm.height]).toEqual([200, 300]);
  });

  it('accetta PNG; rifiuta file che non sono immagini, formati non ammessi, immagini troppo piccole o pesanti', async () => {
    const id = await newBook();
    expect(
      (await upload(id, await photo({ format: 'png' }), { type: 'image/png' })).statusCode
    ).toBe(200);

    const fake = await upload(id, Buffer.from('<?php echo 1; ?>'.repeat(20)));
    expect(fake.statusCode).toBe(415);
    expect(fake.json().error.code).toBe('COVER_INVALID');

    const gif = await upload(id, Buffer.from('GIF89a'), { type: 'image/gif' });
    expect(gif.statusCode).toBe(415);

    const small = await upload(id, await photo({ width: 120, height: 180 }));
    expect(small.statusCode).toBe(422);
    expect(small.json().error.code).toBe('COVER_TOO_SMALL');

    const big = await upload(id, Buffer.alloc(5 * 1024 * 1024 + 10, 1));
    expect(big.statusCode).toBe(413);
    expect(big.json().error.message).toBe("L'immagine supera i 5 MB");

    const empty = await upload(id, Buffer.alloc(0));
    expect(empty.statusCode).toBe(400);
  });

  it('solo il proprietario: ospite 401, altro utente 403', async () => {
    const id = await newBook();
    expect((await upload(id, await photo(), { userId: null })).statusCode).toBe(401);
    expect((await upload(id, await photo(), { userId: SEED.USER_MARCO })).statusCode).toBe(403);
    expect((await upload(999999, await photo())).statusCode).toBe(404);
  });

  it('sostituendo la copertina i file vecchi spariscono', async () => {
    const app = await buildTestApp();
    const id = await newBook();
    const first = (await upload(id, await photo())).json();
    const second = (await upload(id, await photo({ width: 700, height: 1000 }))).json();
    expect(second.coverUrl).not.toBe(first.coverUrl);
    expect((await app.inject({ method: 'GET', url: first.coverUrl })).statusCode).toBe(404);
    expect((await app.inject({ method: 'GET', url: second.coverUrl })).statusCode).toBe(200);
    const files = (await readdir(coversDir())).filter((f) => f.startsWith(`${id}-`));
    expect(files).toHaveLength(2);
  });
});

describe('DELETE della copertina e del volume', () => {
  it('il proprietario toglie la copertina; i file vengono cancellati', async () => {
    const app = await buildTestApp();
    const id = await newBook();
    const { coverUrl } = (await upload(id, await photo())).json();
    const del = await app.inject({
      method: 'DELETE',
      url: `/api/books/${id}/cover`,
      headers: await authHeaders(SEED.USER_CHIARA),
    });
    expect(del.statusCode).toBe(204);
    expect((await app.inject({ method: 'GET', url: coverUrl })).statusCode).toBe(404);
    const book = (await app.inject({ method: 'GET', url: `/api/books/${id}` })).json();
    expect(book.coverUrl).toBeNull();
    expect(book.coverThumbUrl).toBeNull();
  });

  it('eliminando il volume (senza prestiti) si cancellano anche i file', async () => {
    const app = await buildTestApp();
    const id = await newBook();
    const { coverUrl } = (await upload(id, await photo())).json();
    const del = await app.inject({
      method: 'DELETE',
      url: `/api/books/${id}`,
      headers: await authHeaders(SEED.USER_CHIARA),
    });
    expect(del.statusCode).toBe(204);
    expect((await app.inject({ method: 'GET', url: coverUrl })).statusCode).toBe(404);
  });

  it("l'amministratore toglie una copertina e l'azione finisce nel registro", async () => {
    const app = await buildTestApp();
    const id = await newBook();
    const { coverUrl } = (await upload(id, await photo())).json();
    expect(
      (
        await app.inject({
          method: 'DELETE',
          url: `/api/admin/books/${id}/cover`,
          headers: await authHeaders(SEED.USER_CHIARA),
        })
      ).statusCode
    ).toBe(403);
    const res = await app.inject({
      method: 'DELETE',
      url: `/api/admin/books/${id}/cover`,
      headers: await authHeaders(SEED.USER_ADMIN),
      payload: { rule: 'volumi', reason: 'La foto inquadra una persona, non la copertina.' },
    });
    expect(res.statusCode).toBe(204);
    expect((await app.inject({ method: 'GET', url: coverUrl })).statusCode).toBe(404);
    const log = await prisma.adminAuditLog.findFirst({
      where: { action: 'book.cover_remove', targetId: String(id) },
    });
    expect(log).not.toBeNull();
    // Il proprietario riceve la motivazione nell'app
    const notif = await prisma.notification.findFirst({
      where: { bookId: id, type: 'content_removed' },
    });
    expect(notif.message).toContain('La foto inquadra una persona');
  });
});

describe('GET /api/media/covers/:file', () => {
  it('accetta solo nomi di copertina validi', async () => {
    const app = await buildTestApp();
    for (const file of ['..%2F..%2Fetc%2Fpasswd', 'x.webp', '12-abc.webp', '12-0123456789ab.png']) {
      const res = await app.inject({ method: 'GET', url: `/api/media/covers/${file}` });
      expect(res.statusCode).toBe(404);
    }
  });
});

describe('sweepOrphanCovers', () => {
  it('cancella i file che nessun volume usa, solo se vecchi', async () => {
    const id = await newBook();
    const { coverUrl } = (await upload(id, await photo())).json();
    const dir = coversDir();
    await mkdir(dir, { recursive: true });
    const orphan = path.join(dir, '999999-0123456789ab.webp');
    const fresh = path.join(dir, '999998-0123456789ab.webp');
    await writeFile(orphan, 'x');
    await writeFile(fresh, 'x');
    const old = new Date(Date.now() - 3 * 24 * 3600 * 1000);
    await utimes(orphan, old, old);
    // anche i file della copertina in uso sono "vecchi": devono restare
    for (const f of await readdir(dir)) {
      if (f.startsWith(`${id}-`)) await utimes(path.join(dir, f), old, old);
    }
    const removed = await sweepOrphanCovers(prisma);
    expect(removed).toBeGreaterThanOrEqual(1);
    const left = await readdir(dir);
    expect(left).not.toContain('999999-0123456789ab.webp');
    expect(left).toContain('999998-0123456789ab.webp');
    expect(left).toContain(fileOf(coverUrl));
  });
});
