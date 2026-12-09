// =============================================================================
// src/lib/libraries.js — Librerie con almeno un volume, per vicinanza e attivita'
// =============================================================================
// Usato da GET /api/libraries ("Librerie vicino a te") e dalle storie della
// Home (GET /api/stories). Punteggio (piu' basso = prima):
//   attivita' = volumi disponibili x 2 + bonus pubblicazione recente
//               (max(0, 60 - giorni dall'ultimo volume) / 10)
//   punteggio = distanza in km - attivita' x 0,4
// La distanza usa solo la posizione pubblica (privacy della posizione).
// Senza lat/lng, o per librerie senza posizione pubblica, conta solo
// l'attivita' (queste ultime seguono quelle con distanza).
// =============================================================================

/**
 * @param {import('../generated/prisma/client.ts').PrismaClient} prisma
 * @param {{ lat?: number, lng?: number, currentUserId?: string|null }} opts
 *   currentUserId: la propria libreria non compare
 * @returns {Promise<object[]>} librerie gia' ordinate
 */
export async function listLibraries(prisma, { lat, lng, currentUserId } = {}) {
  const hasPoint = lat != null && lng != null;
  const rows = await prisma.$queryRaw`
    SELECT
      u.id, u.username, u.display_name AS "displayName",
      u.account_type AS "accountType", u.public_city AS "city",
      u.bio, u.created_at AS "createdAt",
      op.org_category AS "orgCategory",
      p.theme,
      COUNT(b.id)::int AS "booksCount",
      (COUNT(b.id) FILTER (WHERE b.available))::int AS "availableCount",
      COALESCE(SUM(b.view_count), 0)::int AS "totalViews",
      MAX(b.created_at) AS "lastAddedAt",
      (SELECT COUNT(*) FROM reviews r WHERE r.target_user_id = u.id)::int AS "reviewsCount",
      (SELECT AVG(r.rating) FROM reviews r WHERE r.target_user_id = u.id)::float AS "avgRating",
      -- Follower con account attivo (scheda della libreria sulla mappa)
      (SELECT COUNT(*) FROM user_follows f JOIN users fu ON fu.id = f.follower_id
        WHERE f.followed_id = u.id AND fu.status = 'active')::int AS "followersCount",
      CASE
        WHEN ${hasPoint} AND u.public_location IS NOT NULL THEN
          ST_Distance(
            u.public_location,
            ST_SetSRID(ST_MakePoint(${lng ?? 0}, ${lat ?? 0}), 4326)::geography
          ) / 1000.0
      END AS "distanceKm"
    FROM users u
    JOIN books b ON b.owner_id = u.id AND b.status = 'active'
    LEFT JOIN organization_profiles op ON op.user_id = u.id
    LEFT JOIN user_preferences p ON p.user_id = u.id
    WHERE u.status = 'active'
      AND u.role <> 'admin'
      AND u.id <> ${currentUserId ?? ''}
    GROUP BY u.id, op.org_category, p.theme`;

  const now = Date.now();
  const libraries = rows.map((r) => {
    const lastDays = r.lastAddedAt
      ? Math.floor((now - new Date(r.lastAddedAt).getTime()) / 86_400_000)
      : null;
    const recencyBonus = lastDays !== null ? Math.max(0, 60 - lastDays) / 10 : 0;
    const activityIndex = r.availableCount * 2 + recencyBonus;
    const distanceKm = r.distanceKm == null ? null : Math.round(r.distanceKm * 100) / 100;
    return {
      ...r,
      distanceKm,
      lastAddedDays: lastDays,
      activityIndex: Math.round(activityIndex * 10) / 10,
      rankScore:
        distanceKm == null ? null : Math.round((distanceKm - activityIndex * 0.4) * 100) / 100,
    };
  });

  // Prima chi ha una distanza (per punteggio), poi gli altri per attivita'
  libraries.sort((a, b) => {
    if ((a.rankScore == null) !== (b.rankScore == null)) return a.rankScore == null ? 1 : -1;
    if (a.rankScore != null) return a.rankScore - b.rankScore;
    return b.activityIndex - a.activityIndex;
  });
  return libraries;
}
