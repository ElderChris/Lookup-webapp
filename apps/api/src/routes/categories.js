// =============================================================================
// src/routes/categories.js
// =============================================================================
// Generi dei libri (categorie BISAC, tassonomia in prisma/taxonomy.mjs):
// lista piatta con il genitore (macro-area) e il numero di volumi attivi:
// `booksCount` quelli del genere stesso, `totalBooksCount` anche quelli dei
// sottogeneri, ciascuno contato una volta (menu «Generi» della barra).
// Pubblico, non paginato (circa 80 righe).
//
// Usi: scelta dei generi in Pubblica volume ed Esplora, distribuzione per
// genere nelle statistiche, filtro della ricerca.
// =============================================================================

export default async function categoriesRoutes(fastify) {
  // ===========================================================================
  // GET /api/categories
  // ===========================================================================
  fastify.get(
    '/api/categories',
    {
      schema: {
        summary: 'Lista categorie BISAC',
        description:
          'Restituisce tutte le categorie BISAC disponibili. Non paginato ' +
          '(poche righe). Usato dal frontend per mappare slug → id quando ' +
          'crea/modifica libri.',
        response: {
          200: {
            type: 'object',
            properties: {
              data: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    id: { type: 'integer' },
                    name: { type: 'string' },
                    slug: { type: 'string' },
                    description: { type: ['string', 'null'] },
                    bisacCode: { type: ['string', 'null'] },
                    parentId: { type: ['integer', 'null'] },
                    parentName: { type: ['string', 'null'] },
                    sortOrder: { type: 'integer' },
                    booksCount: { type: 'integer' },
                    totalBooksCount: { type: 'integer' },
                  },
                  required: ['id', 'name', 'slug'],
                },
              },
            },
          },
        },
      },
    },
    async () => {
      const [rows, counts, totals] = await Promise.all([
        fastify.prisma.category.findMany({
          where: { isActive: true },
          select: {
            id: true,
            name: true,
            slug: true,
            description: true,
            bisacCode: true,
            parentId: true,
            sortOrder: true,
            parent: { select: { name: true } },
          },
          orderBy: { name: 'asc' },
        }),
        // Volumi attivi per genere
        fastify.prisma.bookCategory.groupBy({
          by: ['categoryId'],
          where: { book: { status: 'active', owner: { status: 'active' } } },
          _count: { _all: true },
        }),
        // Volumi attivi per macro-area, sottogeneri compresi: un volume con
        // due sottogeneri della stessa area conta una volta (due livelli)
        fastify.prisma.$queryRaw`
          SELECT COALESCE(c.parent_id, c.id) AS "categoryId",
                 COUNT(DISTINCT bc.book_id)::int AS "count"
          FROM book_categories bc
          JOIN categories c ON c.id = bc.category_id
          JOIN books b ON b.id = bc.book_id
          JOIN users u ON u.id = b.owner_id
          WHERE b.status = 'active' AND u.status = 'active'
          GROUP BY 1`,
      ]);
      const byCategory = new Map(counts.map((c) => [c.categoryId, c._count._all]));
      const byArea = new Map(totals.map((t) => [t.categoryId, t.count]));
      return {
        data: rows.map(({ parent, ...c }) => ({
          ...c,
          parentName: parent ? parent.name : null,
          booksCount: byCategory.get(c.id) || 0,
          totalBooksCount: c.parentId ? byCategory.get(c.id) || 0 : byArea.get(c.id) || 0,
        })),
      };
    }
  );
}
