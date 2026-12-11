// =============================================================================
// tests/routes/categories.test.js
// =============================================================================
// Test per il nuovo endpoint GET /api/categories.
// 3 scenari minimi: shape della risposta, ordinamento, idempotenza.
// =============================================================================

import { describe, it, expect, beforeAll } from 'vitest';
import { buildTestApp } from '../helpers.mjs';

describe('GET /api/categories', () => {
  let app;

  beforeAll(async () => {
    app = await buildTestApp();
  });

  it('ritorna 200 con una lista non vuota di categorie', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/categories' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body).toHaveProperty('data');
    expect(Array.isArray(body.data)).toBe(true);
    // Il seed crea 15 categorie BISAC
    expect(body.data.length).toBeGreaterThanOrEqual(10);
  });

  it('ogni categoria ha id, name, slug (description opzionale)', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/categories' });
    const body = res.json();
    for (const cat of body.data) {
      expect(cat).toHaveProperty('id');
      expect(typeof cat.id).toBe('number');
      expect(cat).toHaveProperty('name');
      expect(typeof cat.name).toBe('string');
      expect(cat).toHaveProperty('slug');
      expect(typeof cat.slug).toBe('string');
      // description puo' essere null o stringa
      expect(['string', 'object']).toContain(typeof cat.description);
    }
  });

  it('le categorie sono ordinate per name asc', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/categories' });
    const names = res.json().data.map((c) => c.name);
    const sorted = [...names].sort((a, b) => a.localeCompare(b, 'it'));
    expect(names).toEqual(sorted);
  });

  it('endpoint pubblico (no auth richiesto)', async () => {
    // Senza sessione deve comunque ritornare 200
    const res = await app.inject({ method: 'GET', url: '/api/categories' });
    expect(res.statusCode).toBe(200);
  });
});

describe('GET /api/categories: tassonomia', () => {
  it('macro-aree e sottogeneri del prototipo, con genitore e conteggio volumi', async () => {
    const app = await buildTestApp();
    const body = (await app.inject({ method: 'GET', url: '/api/categories' })).json();
    expect(body.data.length).toBe(81);
    const bySlug = Object.fromEntries(body.data.map((c) => [c.slug, c]));
    expect(bySlug['thriller']).toMatchObject({ parentName: 'Narrativa', bisacCode: 'FIC031000' });
    expect(bySlug['manga']).toMatchObject({ parentName: 'Fumetti e graphic novel' });
    expect(bySlug['biografie'].parentId).toBeNull();
    // Nel seed i libri di letteratura italiana sono piu' di uno
    expect(bySlug['letteratura-italiana'].booksCount).toBeGreaterThan(1);
  });

  it('totalBooksCount: volumi della macro-area con i sottogeneri, contati una volta', async () => {
    const app = await buildTestApp();
    const res = await app.inject({ method: 'GET', url: '/api/categories' });
    const all = res.json().data;
    const narrativa = all.find((c) => c.slug === 'narrativa');
    const children = all.filter((c) => c.parentId === narrativa.id);
    const sum = children.reduce((n, c) => n + c.booksCount, 0) + narrativa.booksCount;
    expect(narrativa.totalBooksCount).toBeGreaterThan(0);
    expect(narrativa.totalBooksCount).toBeLessThanOrEqual(sum);
    // Sottogenere: uguale ai suoi volumi
    for (const c of children) expect(c.totalBooksCount).toBe(c.booksCount);
    // Volumi distinti della macro-area, letti dalla ricerca per genere
    const books = await app.inject({
      method: 'GET',
      url: `/api/books?categories=${narrativa.id}&limit=100`,
    });
    expect(books.json().pagination.total).toBe(narrativa.totalBooksCount);
  });
});
