// =============================================================================
// src/lib/forYou.js — Selezione di volumi «per te» della Home
// =============================================================================
// Funzioni pure (senza database) usate da GET /api/books/for-you, cosi' il
// punteggio e l'ordine si possono provare da soli.
//
// Punteggio di un volume (piu' alto = prima), ogni segnale fra 0 e 1:
//   generi       quanto i suoi generi somigliano a quelli dei volumi con il
//                tuo «mi piace» (peso 2) e dei tuoi volumi (peso 1); un
//                sottogenere conta anche per la sua macro-area      x 3
//   vicinanza    1 / (1 + km / 2); senza posizione pubblica 0,1    x 2,5
//   seguiti      1 se la libreria e' fra quelle che segui           x 1,5
//   novita'      e^(-giorni / 21)                                  x 1,5
//   popolarita'  log(1 + visite + 3 x «mi piace» + 2 x richieste),
//                in proporzione al volume piu' popolare             x 1
// Poi l'ordine si mescola un poco per varieta': mai due volumi di fila della
// stessa libreria e al massimo due di fila dello stesso genere, quando c'e'
// un'alternativa.
// =============================================================================

export const FOR_YOU_WEIGHTS = { genre: 3, near: 2.5, followed: 1.5, recent: 1.5, popular: 1 };

/**
 * Profilo dei generi dell'utente: peso per id di genere (e della sua
 * macro-area), normalizzato a 1 sul genere piu' presente.
 * @param {Array<{categoryIds: number[], weight: number}>} sources
 * @param {Map<number, number|null>} parentOf id genere -> id macro-area
 * @returns {Map<number, number>}
 */
export function genreProfile(sources, parentOf) {
  const raw = new Map();
  const add = (id, w) => raw.set(id, (raw.get(id) || 0) + w);
  for (const { categoryIds, weight } of sources) {
    for (const id of categoryIds) {
      add(id, weight);
      const parent = parentOf.get(id);
      if (parent) add(parent, weight / 2);
    }
  }
  const max = Math.max(0, ...raw.values());
  const profile = new Map();
  if (max > 0) for (const [id, w] of raw) profile.set(id, w / max);
  return profile;
}

/**
 * Somiglianza fra i generi di un volume e il profilo: il genere del volume
 * (o la sua macro-area) che il profilo apprezza di piu'.
 * @param {number[]} categoryIds
 * @param {Map<number, number>} profile
 * @param {Map<number, number|null>} parentOf
 */
export function genreAffinity(categoryIds, profile, parentOf) {
  let best = 0;
  for (const id of categoryIds) {
    best = Math.max(best, profile.get(id) || 0);
    const parent = parentOf.get(id);
    if (parent) best = Math.max(best, (profile.get(parent) || 0) * 0.6);
  }
  return best;
}

/**
 * Punteggio di ciascun volume.
 * @param {Array<{id: number, ownerId: string, categoryIds: number[], createdAt: Date,
 *   viewCount: number, likesCount: number, requestCount: number}>} books
 * @param {{ profile: Map<number, number>, parentOf: Map<number, number|null>,
 *   distanceKm: Map<string, number|null>, followed: Set<string>, now?: number }} ctx
 * @returns {Array<{id: number, score: number}>} stesso ordine di books
 */
export function scoreBooks(books, { profile, parentOf, distanceKm, followed, now = Date.now() }) {
  const pop = (b) => Math.log1p(b.viewCount + 3 * b.likesCount + 2 * b.requestCount);
  const maxPop = Math.max(0, ...books.map(pop));
  const w = FOR_YOU_WEIGHTS;
  return books.map((b) => {
    const km = distanceKm.get(b.ownerId);
    const days = Math.max(0, (now - new Date(b.createdAt).getTime()) / 86_400_000);
    const signals = {
      genre: genreAffinity(b.categoryIds, profile, parentOf),
      near: km == null ? 0.1 : 1 / (1 + km / 2),
      followed: followed.has(b.ownerId) ? 1 : 0,
      recent: Math.exp(-days / 21),
      popular: maxPop > 0 ? pop(b) / maxPop : 0,
    };
    const score = Object.entries(signals).reduce((sum, [k, v]) => sum + w[k] * v, 0);
    return { id: b.id, score };
  });
}

/**
 * Ordine per punteggio con un po' di varieta': salta avanti (al massimo di
 * `lookahead` posti) per non avere due volumi di fila della stessa libreria
 * ne' tre di fila dello stesso genere.
 * @param {Array<{id: number, score: number, ownerId: string, genreId: number|null}>} items
 * @param {number} [lookahead]
 * @returns {number[]} id nell'ordine finale
 */
export function diversify(items, lookahead = 8) {
  const pending = [...items].sort((a, b) => b.score - a.score || b.id - a.id);
  const out = [];
  let lastOwner = null;
  let lastGenre = null;
  let genreRun = 0;
  while (pending.length) {
    const ok = (it) =>
      it.ownerId !== lastOwner &&
      !(it.genreId != null && it.genreId === lastGenre && genreRun >= 2);
    let i = pending.slice(0, lookahead).findIndex(ok);
    if (i < 0) i = 0;
    const [it] = pending.splice(i, 1);
    genreRun = it.genreId != null && it.genreId === lastGenre ? genreRun + 1 : 1;
    lastGenre = it.genreId;
    lastOwner = it.ownerId;
    out.push(it.id);
  }
  return out;
}
