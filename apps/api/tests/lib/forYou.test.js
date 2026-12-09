// =============================================================================
// tests/lib/forYou.test.js — punteggio e varieta' della selezione «per te»
// =============================================================================

import { describe, it, expect } from 'vitest';
import { diversify, genreAffinity, genreProfile, scoreBooks } from '../../src/lib/forYou.js';

const parentOf = new Map([
  [1, null], // Narrativa
  [5, 1], // Gialli, sottogenere di Narrativa
  [9, null], // Poesia
]);

describe('genreProfile / genreAffinity', () => {
  it('normalizza a 1 sul genere piu presente e conta la macro-area a meta', () => {
    const profile = genreProfile(
      [
        { categoryIds: [5], weight: 2 },
        { categoryIds: [9], weight: 1 },
      ],
      parentOf
    );
    expect(profile.get(5)).toBe(1);
    expect(profile.get(9)).toBe(0.5);
    expect(profile.get(1)).toBe(0.5);
  });

  it('senza preferiti ne volumi propri il profilo e vuoto', () => {
    expect(genreProfile([], parentOf).size).toBe(0);
    expect(genreAffinity([5], new Map(), parentOf)).toBe(0);
  });

  it('un volume di un altro sottogenere della stessa macro-area conta meno', () => {
    const profile = new Map([[1, 1]]);
    expect(genreAffinity([1], profile, parentOf)).toBe(1);
    expect(genreAffinity([5], profile, parentOf)).toBeCloseTo(0.6);
  });
});

describe('scoreBooks', () => {
  const base = {
    categoryIds: [9],
    createdAt: new Date('2026-01-01'),
    viewCount: 0,
    likesCount: 0,
    requestCount: 0,
  };
  const ctx = {
    profile: new Map(),
    parentOf,
    distanceKm: new Map([
      ['vicino', 0.3],
      ['lontano', 12],
    ]),
    followed: new Set(),
    now: new Date('2026-12-01').getTime(),
  };

  it('a parita di tutto, prima il volume piu vicino', () => {
    const [near, far] = scoreBooks(
      [
        { ...base, id: 1, ownerId: 'vicino' },
        { ...base, id: 2, ownerId: 'lontano' },
      ],
      ctx
    );
    expect(near.score).toBeGreaterThan(far.score);
  });

  it('il genere apprezzato e la libreria seguita alzano il punteggio', () => {
    const books = [
      { ...base, id: 1, ownerId: 'lontano' },
      { ...base, id: 2, ownerId: 'lontano', categoryIds: [5] },
    ];
    const plain = scoreBooks(books, ctx);
    const withTaste = scoreBooks(books, { ...ctx, profile: new Map([[5, 1]]) });
    expect(withTaste[1].score).toBeGreaterThan(plain[1].score);
    const followed = scoreBooks(books, { ...ctx, followed: new Set(['lontano']) });
    expect(followed[0].score - plain[0].score).toBeCloseTo(1.5);
  });
});

describe('diversify', () => {
  it('evita due volumi di fila della stessa libreria quando puo', () => {
    const order = diversify([
      { id: 1, score: 10, ownerId: 'a', genreId: 1 },
      { id: 2, score: 9, ownerId: 'a', genreId: 2 },
      { id: 3, score: 8, ownerId: 'b', genreId: 3 },
      { id: 4, score: 7, ownerId: 'a', genreId: 4 },
    ]);
    expect(order).toEqual([1, 3, 2, 4]);
  });

  it('al massimo due di fila dello stesso genere', () => {
    const order = diversify([
      { id: 1, score: 10, ownerId: 'a', genreId: 5 },
      { id: 2, score: 9, ownerId: 'b', genreId: 5 },
      { id: 3, score: 8, ownerId: 'c', genreId: 5 },
      { id: 4, score: 7, ownerId: 'd', genreId: 9 },
    ]);
    expect(order).toEqual([1, 2, 4, 3]);
  });

  it('se resta solo la stessa libreria li mette comunque tutti', () => {
    const order = diversify([
      { id: 1, score: 3, ownerId: 'a', genreId: null },
      { id: 2, score: 2, ownerId: 'a', genreId: null },
    ]);
    expect(order).toEqual([1, 2]);
  });
});
