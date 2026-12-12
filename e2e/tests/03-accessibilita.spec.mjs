// =============================================================================
// Accessibilità: controllo automatico con axe-core (WCAG 2.1 livello A e AA)
// su tutte le pagine, da ospite e da amministratore, su schermo largo e a
// 375 px, più alcuni stati aperti (finestra di prestito, notifiche, schede
// del profilo). Nessuna violazione ammessa.
//
// axe-core trova i problemi verificabili dal codice (contrasti, ruoli, nomi
// dei controlli, etichette, struttura delle tabelle); navigazione da
// tastiera, ordine di lettura e prova con un lettore di schermo restano da
// fare a mano.
// =============================================================================

import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { ADMIN_STATE } from '../helpers.mjs';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

const PUBLIC_PAGES = [
  'index.html',
  'explore.html',
  'explore.html?q=Napoli',
  'stats.html',
  'library.html?id=usr_chiara',
  'library.html?id=usr_biblio_sanita',
  'catalog.html?id=usr_biblio_sanita',
  'book-detail.html?id=1',
  'register.html',
  'login.html',
  'reset-password.html',
  'verify-email.html',
  'account-bloccato.html',
  'privacy.html',
  'terms.html',
  'segnala.html',
];
const ADMIN_PAGES = [
  'index.html',
  'preferiti.html',
  'profile.html',
  'profile.html#panel-stats',
  'profile.html#panel-jury',
  'profile.html#panel-settings',
  'profile-setup.html',
  'diventa-ente.html',
  'loans.html',
  'add-book.html',
  'admin.html',
  'admin.html#dsa',
];

/** Violazioni in forma leggibile nel messaggio di errore */
function describe(violations) {
  return violations.map(
    (v) =>
      `${v.id} (${v.impact}): ${v.help} — ${v.nodes
        .slice(0, 3)
        .map((n) => n.target.join(' '))
        .join(' | ')}`
  );
}

async function expectAccessible(page, label, include) {
  let builder = new AxeBuilder({ page }).withTags(WCAG_TAGS);
  if (include) builder = builder.include(include);
  const { violations } = await builder.analyze();
  expect(describe(violations), `problemi di accessibilità in ${label}`).toEqual([]);
}

async function open(page, path) {
  await page.goto(`/${path}`);
  await page.waitForLoadState('networkidle');
}

for (const viewport of [null, { width: 375, height: 800 }]) {
  const where = viewport ? ' (375 px)' : '';

  test.describe(`accessibilità da ospite${where}`, () => {
    if (viewport) test.use({ viewport });
    for (const path of PUBLIC_PAGES) {
      test(path, async ({ page }) => {
        await open(page, path);
        await expectAccessible(page, path);
      });
    }
  });

  test.describe(`accessibilità da amministratore${where}`, () => {
    test.use({ storageState: ADMIN_STATE, ...(viewport ? { viewport } : {}) });
    for (const path of ADMIN_PAGES) {
      test(path, async ({ page }) => {
        await open(page, path);
        await expectAccessible(page, path);
      });
    }
  });
}

test('il primo Tab porta al link «Vai al contenuto principale», visibile e leggibile', async ({
  page,
}) => {
  await open(page, 'explore.html');
  await page.keyboard.press('Tab');
  const skip = page.locator('.skip-link');
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await expectAccessible(page, 'link «Vai al contenuto» con il focus', '.skip-link');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#main$/);
});

test.describe('accessibilità degli stati aperti', () => {
  test.use({ storageState: ADMIN_STATE });

  test('storia di una libreria vicina, aperta: nuovo arrivo, di nuovo disponibile, invito', async ({
    page,
  }) => {
    // Le due novita' possibili sulla prima storia, qualunque siano le date dei dati
    await page.route(
      (url) => url.pathname === '/api/stories',
      async (route) => {
        const res = await route.fetch();
        const body = await res.json();
        const first = body.data.find((s) => s.preview.length);
        const at = new Date().toISOString();
        first.news = [
          { kind: 'new', at, book: first.preview[0] },
          { kind: 'back', at, book: first.preview.at(-1) },
        ];
        body.data = [first, ...body.data.filter((s) => s !== first)];
        await route.fulfill({ response: res, json: body });
      }
    );
    await page.route('**/api/stories/*/seen', (route) => route.fulfill({ json: { seenAt: null } }));
    await open(page, 'index.html');
    await page.locator('#stories .story__btn').first().click();
    const viewer = page.locator('dialog.story-viewer');
    for (const label of ['nuovo arrivo', 'di nuovo disponibile', 'invito']) {
      await viewer.locator('.story-slide').waitFor();
      // Le copertine finiscono di caricarsi (o mostrano l'errore)
      await page.waitForLoadState('networkidle');
      await expectAccessible(page, `storia aperta: ${label}`, 'dialog.story-viewer');
      await page.keyboard.press('ArrowRight');
    }
  });

  test('libreria con sfondo Legno, vetrina e consigliati; poi Quaderno e scaffale', async ({
    page,
  }) => {
    // Aspetto e consigliati simulati sulla risposta vera del server
    let look = { background: 'legno', viewMode: 'showcase' };
    await page.route('**/api/users/usr_chiara/library', async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      const books = await (await page.request.get('/api/books?ownerId=usr_chiara')).json();
      body.prefs = {
        ...body.prefs,
        ...look,
        theme: look.background === 'legno' ? 'bordeaux' : 'classic',
      };
      body.picks = books.data.slice(0, 2).map((book, i) => ({
        position: i + 1,
        note: i ? null : 'Il romanzo che rileggo ogni inverno.',
        book,
      }));
      await route.fulfill({ response: res, json: body });
    });
    await open(page, 'library.html?id=usr_chiara');
    await expect(page.locator('main#main')).toHaveClass(/lib-bg--legno/);
    await expectAccessible(page, 'libreria: Legno e vetrina');
    look = { background: 'quaderno', viewMode: 'shelf' };
    await open(page, 'library.html?id=usr_chiara');
    await expect(page.locator('.shelf-book').first()).toBeVisible();
    await expectAccessible(page, 'libreria: Quaderno e scaffale');
  });

  test('pannello «Aspetto» della propria libreria, aperto', async ({ page }) => {
    const me = await (await page.request.get('/api/users/me')).json();
    await open(page, `library.html?id=${me.id}&aspetto=1`);
    await expect(page.locator('dialog.customize')).toBeVisible();
    await expectAccessible(page, 'pannello Aspetto', 'dialog.customize');
  });

  test('finestra della richiesta di prestito', async ({ page }) => {
    await open(page, 'book-detail.html?id=1');
    await page.click('#request-loan-btn');
    await expect(page.locator('#loan-dialog')).toBeVisible();
    await expectAccessible(page, 'finestra di prestito', '#loan-dialog');
  });

  test('pannello delle notifiche', async ({ page }) => {
    await open(page, 'index.html');
    await page.click('.notif__bell');
    await expect(page.locator('.notif__panel')).toBeVisible();
    await expectAccessible(page, 'pannello delle notifiche', '.notif');
  });

  test('menu «Generi» della barra di ricerca', async ({ page }) => {
    await open(page, 'index.html');
    await page.click('.site-search__genres-btn');
    await expect(page.locator('.site-search__menu a').first()).toBeVisible();
    await expectAccessible(page, 'menu dei generi', '.site-search');
  });

  test('esplora: risultati con filtri attivi e «Come cercare» aperto', async ({ page }) => {
    await open(page, 'explore.html?q=Napoli&cat=narrativa');
    await expect(page.locator('.result-card').first()).toBeVisible();
    await page.click('.explore-how summary');
    await expectAccessible(page, 'explore.html con i risultati');
  });

  test('iscrizione: primi libri con i campi aperti e gli errori', async ({ page }) => {
    await open(page, 'register.html');
    await page.fill('#display_name', 'Prova accessibilità');
    await page.fill('#username', `e2e.a11y.${Date.now().toString(36)}`);
    await page.fill('#email', `e2e-a11y-${Date.now().toString(36)}@example.com`);
    await page.fill('#password', 'Prova-accessibile1!');
    await page.click('#wizard-next');
    await page.fill('#city', 'Napoli');
    await page.check('#consent_tos');
    await page.check('#consent_age');
    await page.click('#wizard-next');
    await expectAccessible(page, 'primi libri', '.wizard-panel[data-panel="3"]');
    await page.click('#add-book-btn');
    await page.click('#book-confirm');
    await expect(page.locator('#bk_title')).toBeFocused();
    await expectAccessible(page, 'primi libri con errori', '.wizard-panel[data-panel="3"]');
  });

  test('pubblica: campi segnati dalla ricerca per ISBN e lettore senza fotocamera', async ({
    browser,
  }) => {
    const ctx = await browser.newContext({ storageState: ADMIN_STATE });
    const page = await ctx.newPage();
    await page.route('**/api/isbn/*', (route) =>
      route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          isbn: '9788804668237',
          sources: [{ name: 'Open Library', url: 'https://openlibrary.org/x' }],
          fields: {
            title: { value: 'Le città invisibili', status: 'found' },
            author: {
              value: 'Calvino, Italo',
              status: 'check',
              note: 'Scritto «Cognome, Nome»',
              suggestion: 'Italo Calvino',
            },
            year: { status: 'missing' },
            pages: { status: 'missing' },
            language: { value: 'Italiano', status: 'found' },
          },
        }),
      })
    );
    await open(page, 'add-book.html');
    await page.fill('#isbn', '9788804668237');
    await page.click('#isbn-search');
    await expect(page.locator('#isbn-result')).toBeVisible();
    await expectAccessible(page, 'add-book.html con i campi della ricerca', '#book-form');
    await page.click('#isbn-scan');
    await expect(page.locator('dialog.isbn-scanner')).toHaveClass(/is-error/);
    await expectAccessible(page, 'lettore del codice a barre', 'dialog.isbn-scanner');
    await ctx.close();
  });

  test('statistiche: tabelle dei grafici aperte', async ({ page }) => {
    await open(page, 'stats.html');
    for (const summary of await page.locator('.chart-data summary').all()) await summary.click();
    await expectAccessible(page, 'stats.html con le tabelle aperte');
  });
});
