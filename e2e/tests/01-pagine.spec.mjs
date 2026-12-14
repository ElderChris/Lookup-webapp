// =============================================================================
// Tutte le pagine si aprono senza errori, solo con risorse del sito (salvo
// mappe e copertine), col pie' di pagina e la versione dal server, e senza
// campi mancanti nel testo mostrato (undefined, NaN, [object Object]).
// =============================================================================

import { test, expect } from '@playwright/test';
import {
  ADMIN,
  ADMIN_STATE,
  ALLOWED_HOSTS,
  COVER_JPEG,
  loginWithForm,
  watchPage,
} from '../helpers.mjs';

const PUBLIC_PAGES = [
  'index.html',
  'explore.html',
  'stats.html',
  'library.html?id=usr_chiara',
  'catalog.html?id=usr_chiara',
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
const PRIVATE_PAGES = [
  'index.html',
  'favorites.html',
  'library.html?id=usr_chiara',
  'profile.html',
  'profile-setup.html',
  'diventa-ente.html',
  'loans.html',
  'add-book.html',
  'admin.html',
];

// Testo che compare quando la pagina legge un campo che il server non manda
const MISSING_FIELD = /\bundefined\b|\bNaN\b|\[object Object\]/;

async function expectNoMissingFields(page, path) {
  const text = await page.locator('body').innerText();
  const hit = text.match(MISSING_FIELD);
  expect(
    hit && text.slice(Math.max(0, hit.index - 60), hit.index + 30),
    `campo mancante in ${path}`
  ).toBeNull();
}

async function checkPage(page, path) {
  const watch = watchPage(page);
  await page.goto(`/${path}`);
  await page.waitForLoadState('networkidle');
  await expect(page.locator('footer.site-footer')).toHaveCount(1);
  await expect(page.locator('[data-app-version]')).toHaveText(/v\d+\.\d+\.\d+/);
  // Icona della scheda del browser, uguale in tutte le pagine
  await expect(page.locator('head link[rel="icon"][href="/img/favicon.svg"]')).toHaveCount(1);
  await expect(page.locator('head link[rel="icon"][href="/img/favicon-32.png"]')).toHaveCount(1);
  expect(await page.evaluate(() => typeof globalThis.API)).toBe('undefined');
  await expectNoMissingFields(page, path);
  expect(watch.errors, `errori in ${path}`).toEqual([]);
  const external = [...watch.external].filter((h) => !ALLOWED_HOSTS.test(h));
  expect(external, `risorse esterne in ${path}`).toEqual([]);
}

test('icona della scheda: SVG e PNG serviti dal sito', async ({ request }) => {
  const svg = await request.get('/img/favicon.svg');
  expect(svg.status()).toBe(200);
  expect(svg.headers()['content-type']).toContain('image/svg+xml');
  const png = await request.get('/img/favicon-32.png');
  expect(png.status()).toBe(200);
  expect(png.headers()['content-type']).toContain('image/png');
});

test.describe('pagine da ospite', () => {
  for (const path of PUBLIC_PAGES) {
    test(path, async ({ page }) => checkPage(page, path));
  }

  test('barra da ospite: niente preferiti, prestiti e pubblica; solo mappa e accesso', async ({
    page,
  }) => {
    await page.goto('/index.html');
    const nav = page.locator('.site-nav');
    await expect(nav.locator('a[href="explore.html"]')).toBeVisible();
    await expect(nav.locator('a[href="register.html"]')).toBeVisible();
    for (const href of ['favorites.html', 'loans.html', 'add-book.html']) {
      await expect(nav.locator(`a.nav-icon[href="${href}"]`)).toBeHidden();
    }
  });

  test('statistiche: il dettaglio di un libro si apre con i suoi numeri', async ({ page }) => {
    const watch = watchPage(page);
    await page.goto('/stats.html');
    await page.locator('.top-book-item__toggle').first().click();
    await expect(page.locator('.book-detail-stats__since').first()).toBeVisible();
    await expectNoMissingFields(page, 'stats.html (dettaglio)');
    expect(watch.errors).toEqual([]);
  });

  test("home, «In evidenza»: copertina dall'ISBN e genere in ogni scheda", async ({ page }) => {
    // Risposta simulata di Open Library: la prova non dipende dalla rete
    await page.route('https://covers.openlibrary.org/**', (route) =>
      route.fulfill({ contentType: 'image/jpeg', body: COVER_JPEG.buffer })
    );
    await page.goto('/index.html');
    const cards = page.locator('#featured-books .book-card');
    await expect(cards).toHaveCount(4);
    // Prima l'etichetta del genere restava vuota (l'API non mandava i generi)
    await expect(cards.locator('.book-card__category')).toHaveCount(4);
    for (const label of await cards.locator('.book-card__category').allInnerTexts()) {
      expect(label.trim()).not.toBe('');
    }
    await expect(cards.locator('img.book-card__cover-img.is-loaded')).toHaveCount(4);
    await expect(cards.locator('img.book-card__cover-img').first()).toHaveAttribute(
      'src',
      /covers\.openlibrary\.org\/b\/isbn\/\d{13}-M\.jpg/
    );
  });

  test("copertina: se Open Library non l'ha, Google Books; mai il segnaposto di Google", async ({
    page,
  }) => {
    // Risposte simulate: Open Library senza copertina. Google, per Noi del
    // rione Sanità, con lo zoom 2 manda il suo «image not available» a
    // 300×391 e con lo zoom 1 la copertina; per Ossi di seppia solo una
    // striscia piu' larga che alta; per gli altri sempre il segnaposto
    await page.route('https://covers.openlibrary.org/**', (route) =>
      route.fulfill({ status: 404 })
    );
    await page.route('https://books.google.com/**', (route) => {
      const url = route.request().url();
      let size = url.includes('zoom=1') ? [128, 170] : [575, 750];
      if (url.includes('ISBN9788804630715'))
        size = url.includes('zoom=1') ? [128, 201] : [300, 391];
      if (url.includes('ISBN9788804343592')) size = [300, 48];
      const [w, h] = size;
      return route.fulfill({
        contentType: 'image/svg+xml',
        body: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"/>`,
      });
    });
    await page.goto('/book-detail.html?id=15');
    const cover = page.locator('.book-detail__cover img');
    await expect(cover).toHaveClass(/is-loaded/);
    await expect(cover).toHaveAttribute(
      'src',
      /books\.google\.com\/books\/content\?vid=ISBN9788804630715.*zoom=1/
    );
    await expect(page.locator('.book-detail__cover .cover-error')).toHaveCount(0);
    for (const id of [11, 12]) {
      await page.goto(`/book-detail.html?id=${id}`);
      await expect(page.locator('.book-detail__cover img')).toBeHidden();
      await expect(page.locator('.book-detail__cover img')).not.toHaveClass(/is-loaded/);
      await expect(page.locator('.book-detail__cover .cover-error__retry')).toBeVisible();
    }
    // Codici con la cifra di controllo sbagliata non vengono chiesti a nessuno
    const valid = await page.evaluate(() =>
      ['9788804630715', '9788804630716', '880439594X', '8804395948', '123'].map((v) =>
        globalThis.LB_UI.isValidIsbn(v)
      )
    );
    expect(valid).toEqual([true, false, true, false, false]);
  });

  test('copertina che non arriva: frase, disegno e bottone per riprovare', async ({ page }) => {
    // Prima nessuna fonte risponde; dopo il clic Open Library manda la
    // copertina, ma solo quando la prova lo decide (per vedere il caricamento)
    let coversOk = false;
    let release;
    const gate = new Promise((resolve) => (release = resolve));
    await page.route('https://covers.openlibrary.org/**', async (route) => {
      if (!coversOk) return route.fulfill({ status: 404 });
      await gate;
      return route.fulfill({ contentType: 'image/jpeg', body: COVER_JPEG.buffer });
    });
    await page.route('https://books.google.com/**', (route) => route.fulfill({ status: 404 }));

    await page.goto('/index.html');
    const cards = page.locator('#featured-books .book-card');
    await expect(cards).toHaveCount(4);
    await expect(cards.locator('.cover-error__retry')).toHaveCount(4);
    const first = cards.first();
    const title = (await first.locator('.book-card__title').innerText()).trim();
    // Al posto della scritta di Google: titolo, una delle frasi, il disegno
    await expect(first.locator('.cover-error__title')).toHaveText(title);
    const msg = (await first.locator('.cover-error__msg').innerText()).trim();
    const messages = await page.evaluate(() => globalThis.LB_UI.COVER_ERROR_MESSAGES);
    expect(messages).toContain(msg);
    await expect(first.locator('.cover-error__art')).toBeVisible();
    await expect(first.locator('.cover-error__retry')).toHaveAttribute(
      'aria-label',
      `Ricarica la copertina di «${title}»`
    );
    // Lo stesso volume ha sempre la stessa frase
    await page.reload();
    await expect(first.locator('.cover-error__msg')).toHaveText(msg);

    // Il clic riprova senza aprire il volume; mentre carica il bottone non c'e'
    coversOk = true;
    await first.locator('.cover-error__retry').click();
    await expect(page).toHaveURL(/\/index\.html$/);
    await expect(first.locator('.cover-error')).toHaveCount(0);
    await expect(first.locator('.book-card__cover')).toHaveClass(/has-cover-retrying/);
    release();
    await expect(first.locator('img.book-card__cover-img')).toHaveClass(/is-loaded/);
    await expect(first.locator('img.book-card__cover-img')).toHaveAttribute('src', /[?&]r=1/);
    await expect(first.locator('.cover-error')).toHaveCount(0);
    await expect(first.locator('.book-card__cover')).not.toHaveClass(
      /has-cover-retrying|has-cover-error/
    );
    // Le altre schede restano con il loro bottone
    await expect(cards.locator('.cover-error__retry')).toHaveCount(3);
  });

  test('iscrizione: persona o ente, campi allineati, si completa anche senza volumi', async ({
    page,
  }) => {
    await page.goto('/register.html');
    await expect(page.locator('input[name="account_type"]')).toHaveCount(2);
    await expect(page.locator('main')).not.toContainText('Unisciti alla rete');
    await expect(page.locator('main')).not.toContainText('Tre passi e sei pronto');
    // Campi della stessa riga alla stessa altezza (prima «Nome visualizzato»
    // si allungava per riempire la riga)
    const sameRow = async () => {
      const a = await page.locator('#display_name').boundingBox();
      const b = await page.locator('#username').boundingBox();
      expect(Math.abs(a.y - b.y)).toBeLessThan(1);
      expect(Math.abs(a.height - b.height)).toBeLessThan(1);
    };
    await sameRow();
    await page.locator('.account-type-card', { hasText: 'Ente' }).click();
    await expect(page.locator('label[for="display_name"]')).toContainText('Nome della libreria');
    await sameRow();
    await page.locator('.account-type-card', { hasText: 'Persona' }).click();

    // Persona senza presentazione e senza volumi
    const id = Date.now().toString(36);
    await page.fill('#display_name', 'Prova lettore');
    await page.fill('#username', `e2e.lettore.${id}`);
    await page.fill('#email', `e2e-lettore-${id}@example.com`);
    await page.fill('#password', `Prova-${id}!`);
    await page.click('#wizard-next');
    await page.fill('#city', 'Napoli');
    await page.check('#consent_tos');
    await page.check('#consent_age');
    await page.click('#wizard-next');
    // Primi libri: «Aggiungi libro» e, sotto, «Aggiungo più tardi»
    await expect(page.locator('#wizard-finish')).toBeHidden();
    const later = page.locator('#first-books-later');
    await expect(page.locator('#add-book-label')).toHaveText('Aggiungi libro');
    await expect(later).toBeVisible();
    await expect(page.locator('#book-editor')).toBeHidden();
    await page.click('#add-book-btn');
    await expect(page.locator('#book-editor')).toBeVisible();
    await expect(page.locator('#bk_title')).toBeFocused();
    // Errori nei campi: cosa manca, focus sul primo
    await page.fill('#bk_author', 'Italo Calvino');
    await page.fill('#bk_year', '2190');
    await page.click('#book-confirm');
    const group = (id) =>
      page.locator(`#${id}`).locator('xpath=ancestor::div[contains(@class,"form__group")][1]');
    await expect(group('bk_title')).toHaveClass(/is-invalid/);
    await expect(group('bk_title')).toContainText('Scrivi il titolo.');
    await expect(group('bk_category')).toContainText('Scegli il genere.');
    await expect(group('bk_year')).toContainText('Un anno fra 1400 e');
    await expect(group('bk_author')).not.toHaveClass(/is-invalid/);
    await expect(page.locator('#bk_title')).toBeFocused();
    await expect(page.locator('#book-count-line')).toBeHidden();
    // Invio nei campi conferma il libro, non l'iscrizione
    await page.fill('#bk_year', '1972');
    await page.selectOption('#bk_category', { index: 1 });
    await page.fill('#bk_title', 'Le città invisibili');
    await page.press('#bk_title', 'Enter');
    await expect(page.locator('#book-editor')).toBeHidden();
    await expect(page.locator('#book-count-line')).toHaveText('1 libro aggiunto');
    await expect(page.locator('#add-book-label')).toHaveText('Aggiungi un altro libro');
    const finish = page.locator('#first-books-finish');
    await expect(finish).toHaveText("Completa l'iscrizione");
    await expect(later).toBeHidden();
    // «Annulla» richiude i campi senza aggiungere
    await page.click('#add-book-btn');
    await page.fill('#bk_title', 'Da non aggiungere');
    await page.click('#book-cancel');
    await expect(page.locator('#book-count-line')).toHaveText('1 libro aggiunto');
    // Tolto l'unico libro torna «Aggiungo più tardi», che completa l'iscrizione
    await page.locator('.onboarding-book__remove').click();
    await expect(finish).toBeHidden();
    await expect(later).toBeVisible();
    // La richiesta si intercetta: nessun account creato davvero
    let sent;
    await page.route('**/api/register', (route) => {
      sent = route.request().postDataJSON();
      return route.fulfill({ status: 201, contentType: 'application/json', body: '{}' });
    });
    await later.click();
    await expect(page.locator('#check-email')).toBeVisible();
    // Nessun ruolo da scegliere: la libreria si apre con la conferma
    expect(sent.accountType).toBe('person');
    expect(sent.libraryRole).toBeUndefined();
    expect(sent.books).toBeUndefined();
  });

  test("iscrizione: un libro dall'ISBN riempie titolo, autore e anno; ISBN e pagine vanno col libro", async ({
    page,
  }) => {
    await page.route('**/api/isbn/*', (route) =>
      route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          isbn: '9788804668237',
          sources: [{ name: 'Google Books', url: 'https://books.google.com/books/about/x' }],
          fields: {
            title: { value: 'Le città invisibili', status: 'found' },
            author: { value: 'Italo Calvino', status: 'found' },
            year: { value: 1972, status: 'found' },
            pages: { value: 173, status: 'found' },
            language: { value: 'Italiano', status: 'found' },
          },
        }),
      })
    );
    let sent;
    await page.route('**/api/register', (route) => {
      sent = route.request().postDataJSON();
      return route.fulfill({ status: 201, contentType: 'application/json', body: '{}' });
    });
    await page.goto('/register.html');
    const id = Date.now().toString(36);
    await page.fill('#display_name', 'Prova ISBN');
    await page.fill('#username', `e2e.isbn.${id}`);
    await page.fill('#email', `e2e-isbn-${id}@example.com`);
    await page.fill('#password', `Prova-${id}!`);
    await page.click('#wizard-next');
    await page.fill('#city', 'Napoli');
    await page.check('#consent_tos');
    await page.check('#consent_age');
    await page.click('#wizard-next');
    await page.click('#add-book-btn');
    await page.fill('#bk_isbn', '88-04-66823-');
    await page.press('#bk_isbn', 'Enter');
    // ISBN incompleto: errore nel campo, il libro non viene confermato
    await expect(page.locator('#book-editor')).toBeVisible();
    await expect(page.locator('#bk_isbn').locator('xpath=..')).toContainText('ISBN non valido');
    await page.fill('#bk_isbn', '978-88-04-66823-7');
    await page.press('#bk_isbn', 'Enter');
    await expect(page.locator('#bk-isbn-result')).toContainText('Trovato su Google Books');
    await expect(page.locator('#bk_title')).toHaveValue('Le città invisibili');
    await expect(page.locator('#bk_author')).toHaveValue('Italo Calvino');
    await expect(page.locator('#bk_year')).toHaveValue('1972');
    await expect(page.locator('#bk_category').locator('xpath=..')).toContainText('Da scegliere tu');
    await page.selectOption('#bk_category', { index: 1 });
    await page.click('#book-confirm');
    await expect(page.locator('#book-count-line')).toHaveText('1 libro aggiunto');
    await page.click('#first-books-finish');
    await expect(page.locator('#check-email')).toBeVisible();
    expect(sent.books).toHaveLength(1);
    expect(sent.books[0]).toMatchObject({
      title: 'Le città invisibili',
      author: 'Italo Calvino',
      year: 1972,
      isbn: '9788804668237',
      pages: 173,
    });
  });

  test("logo: a ogni passaggio del mouse un'animazione diversa dalla precedente", async ({
    page,
  }) => {
    await page.goto('/index.html');
    const logo = page.locator('.site-logo');
    const anim = async () => (await logo.getAttribute('class')).match(/logo-anim--(\w+)/)?.[1];
    expect(await anim()).toBeUndefined();
    const seen = [];
    for (let i = 0; i < 4; i++) {
      await page.mouse.move(600, 400);
      await logo.hover();
      seen.push(await anim());
    }
    for (const a of seen) expect(['open', 'flip', 'shelf', 'ribbon']).toContain(a);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).not.toBe(seen[i - 1]);
  });

  test('libreria: le schede dei volumi mostrano genere e città', async ({ page }) => {
    await page.goto('/library.html?id=usr_chiara');
    const card = page.locator('#books-container .book-card').first();
    await expect(card).toBeVisible();
    await expect(card.locator('.book-card__category')).not.toHaveText('');
    await expect(card.locator('.book-card__place')).not.toHaveText('');
    await expect(card.locator('.book-card__status')).toHaveText(/^(disponibile|in prestito)$/);
    await expectNoMissingFields(page, 'library.html');
  });

  test("esplora: «Cerca in quest'area» dopo aver spostato la mappa e «Solo disponibili»", async ({
    page,
  }) => {
    await page.goto('/explore.html');
    await page.waitForLoadState('networkidle');
    const areaBtn = page.locator('#search-area');
    await expect(areaBtn).toBeHidden();
    await page.click('.leaflet-control-zoom-in');
    await expect(areaBtn).toBeVisible();
    // Da tastiera: il pulsante usato sparisce; la pagina scende ai
    // risultati e il focus va sulla riga che li descrive
    await areaBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#search-area-note')).toBeVisible();
    await expect(areaBtn).toBeHidden();
    await expect(page.locator('#results-context-text')).toBeFocused();
    await expect(page.locator('#results-context-text')).toContainText("Nell'area della mappa");
    await expect
      .poll(() =>
        page.evaluate(() => document.getElementById('results-section').getBoundingClientRect().top)
      )
      .toBeLessThan(200);
    const inArea = await page.locator('.result-card').count();
    await page.locator('#area-off').focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#search-area-note')).toBeHidden();
    await expect(page.locator('#results-title')).toBeFocused();
    await expect.poll(() => page.locator('.result-card').count()).toBeGreaterThanOrEqual(inArea);
    await page.check('#search-available');
    await expect(page.locator('.result-card__loan')).toHaveCount(0);
    await expectNoMissingFields(page, 'explore.html (area)');
  });

  test('esplora: scheda della libreria sulla mappa e i suoi volumi fra i risultati', async ({
    page,
  }) => {
    await page.goto('/explore.html');
    await page.waitForLoadState('networkidle');
    const areaBtn = page.locator('#search-area');
    // Mappa spostata: compare «Cerca in quest'area»
    await page.click('.leaflet-control-zoom-out');
    await expect(areaBtn).toBeVisible();
    // Scheda di una libreria: il pulsante si nasconde e non copre il nome
    await page.locator('.leaflet-marker-icon:not(.map-cluster)').first().click();
    const card = page.locator('.library-popup');
    await expect(card).toBeVisible();
    await expect(areaBtn).toBeHidden();
    // Scheda intera sotto l'intestazione fissa (la pagina risale se serve)
    await expect(card.locator('.library-popup__name')).toHaveText(/\S/);
    await expect
      .poll(async () => {
        const header = await page.locator('.site-header').boundingBox();
        const box = await card.boundingBox();
        return box.y >= header.y + header.height;
      })
      .toBe(true);
    const name = (await card.locator('.library-popup__name').textContent()).trim();
    await expect(card.locator('.library-popup__kind')).not.toHaveText('');
    await expect(card.locator('.library-popup__stats')).toContainText('volum');
    await expect(card.locator('.library-popup__stats')).toContainText('follower');
    await expect(card.locator('a[href^="library.html?id="]')).toHaveText(/Apri la libreria/);
    // Chiusa la scheda il pulsante torna
    await page.click('.library-popup .leaflet-popup-close-button');
    await expect(areaBtn).toBeVisible();

    // «Mostra i volumi»: filtro della libreria, solo i suoi volumi, pagina sui risultati
    await page.locator('.leaflet-marker-icon:not(.map-cluster)').first().click();
    await page.locator('.library-popup [data-show-owner]').click();
    await expect(page.locator('.library-popup')).toHaveCount(0);
    await expect(page).toHaveURL(/[?&]libreria=/);
    await expect(page.locator('#active-filters')).toContainText(`Libreria: ${name}`);
    await expect(page.locator('#results-context-text')).toContainText(`Volumi di ${name}`);
    await expect(page.locator('#results-context-text')).toBeFocused();
    await expect(page.locator('.result-card').first()).toBeVisible();
    const owners = await page.locator('.result-card__owner').allTextContents();
    expect(owners.length).toBeGreaterThan(0);
    for (const o of owners) expect(o.trim()).toContain(name);
    const url = page.url();
    await expect
      .poll(() =>
        page.evaluate(() => document.getElementById('results-section').getBoundingClientRect().top)
      )
      .toBeLessThan(200);

    // La × toglie il filtro: si torna allo stato iniziale
    await page.locator('#active-filters [data-remove="owner"]').click();
    await expect(page).not.toHaveURL(/libreria=/);
    await expect(page.locator('#results-section')).toBeHidden();

    // Il link con ?libreria= riapre gli stessi volumi, con il nome nel filtro
    await page.goto(url);
    await expect(page.locator('#results-title')).toContainText(`Volumi di ${name}`);
    await expect(page.locator('#active-filters')).toContainText(`Libreria: ${name}`);
    await expect(page.locator('.result-card__owner')).toHaveCount(owners.length);
    await expectNoMissingFields(page, 'explore.html (scheda libreria)');
  });

  test('libreria: catalogo in CSV e versione da stampare', async ({ page }) => {
    await page.goto('/library.html?id=usr_chiara');
    const downloadPromise = page.waitForEvent('download');
    await page.click('#catalog-csv');
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(
      /^catalogo-chiara\.morandi-\d{4}-\d{2}-\d{2}\.csv$/
    );

    await page.click('#catalog-print');
    await page.waitForURL(/\/catalog\.html\?id=usr_chiara$/);
    await expect(page.locator('h1')).toHaveText('Chiara Morandi');
    const rows = page.locator('.catalog-sheet__table tbody tr');
    await expect(rows.first()).toBeVisible();
    expect(await rows.count()).toBeGreaterThan(0);
    await expectNoMissingFields(page, 'catalog.html');
  });

  test('esplora: la ricerca trova anche con un errore di battitura', async ({ page }) => {
    // Invio subito, anche mentre la pagina carica ancora la mappa
    await page.goto('/explore.html', { waitUntil: 'domcontentloaded' });
    await page.fill('#site-search-q', 'Calvno');
    await page.keyboard.press('Enter');
    await expect(page.locator('.result-card__title')).toContainText(['Le città invisibili']);
  });

  test('barra in alto: la ricerca porta a Esplora con i risultati', async ({ page }) => {
    await page.goto('/index.html');
    await page.fill('#site-search-q', 'Camilleri');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/explore\.html\?q=Camilleri$/);
    await expect(page.locator('#site-search-q')).toHaveValue('Camilleri');
    // Tutti e soli i volumi di Camilleri (a Napoli e nelle altre citta')
    await expect(page.locator('.result-card__author').first()).toHaveText(/Andrea Camilleri/);
    for (const a of await page.locator('.result-card__author').allInnerTexts()) {
      expect(a).toMatch(/Andrea Camilleri/);
    }
    // In Esplora la stessa casella cerca senza ricaricare e aggiorna l'indirizzo
    await page.evaluate(() => (globalThis.__stessaPagina = true));
    await page.fill('#site-search-q', 'Gattopardo');
    await page.keyboard.press('Enter');
    await expect(page.locator('.result-card__title')).toHaveText(['Il Gattopardo']);
    await expect(page).toHaveURL(/\?q=Gattopardo$/);
    expect(await page.evaluate(() => globalThis.__stessaPagina)).toBe(true);
  });

  test('barra in alto: «Generi» apre le macro-aree con i volumi e porta a Esplora', async ({
    page,
  }) => {
    await page.goto('/stats.html');
    const btn = page.locator('.site-search__genres-btn');
    await btn.click();
    await expect(btn).toHaveAttribute('aria-expanded', 'true');
    const narrativa = page.locator('.site-search__menu a', { hasText: 'Narrativa' });
    await expect(narrativa).toHaveAttribute('href', 'explore.html?cat=narrativa');
    expect(Number(await narrativa.locator('small').textContent())).toBeGreaterThan(0);
    // Solo le macro-aree, senza il collegamento a «tutti i generi»
    await expect(page.locator('.site-search__menu')).not.toContainText('Tutti i generi');
    // Esc chiude e riporta il focus sul pulsante
    await page.keyboard.press('Escape');
    await expect(page.locator('.site-search__menu')).toBeHidden();
    await expect(btn).toBeFocused();
    await btn.click();
    await narrativa.click();
    await expect(page).toHaveURL(/\/explore\.html\?cat=narrativa$/);
    await expect(page.locator('#search-tags .tag-chip')).toHaveCount(1);
    // Il campo dei generi propone le macro-aree senza etichette; scrivendo
    // compaiono anche i sottogeneri, sempre senza etichetta della macro-area
    const field = page.locator('#search-tags .tag-input__field');
    await field.click();
    await expect(page.locator('#search-tags .tag-opt').first()).toBeVisible();
    await expect(page.locator('#search-tags .tag-opt', { hasText: 'Albi illustrati' })).toHaveCount(
      0
    );
    await field.fill('albi');
    await expect(page.locator('#search-tags .tag-opt')).toHaveText(['Albi illustrati']);
    await expect.poll(() => page.locator('.result-card').count()).toBeGreaterThan(0);
  });

  test('esplora: griglia con filtri attivi, ordinamento e mappa piccola', async ({ page }) => {
    await page.goto('/explore.html?q=Camilleri&cat=narrativa');
    await expect(page.locator('#results-title')).toHaveText('Risultati per «Camilleri»');
    await expect(page.locator('#results-count')).toContainText(/\d+ volumi? · \d+ librer/);
    const chips = page.locator('#active-filters .explore-chip');
    await expect(chips).toHaveText([/«Camilleri»/, /Narrativa/]);
    // Dopo la ricerca la mappa sta in piccolo fra i filtri; si ingrandisce a richiesta
    await expect(page.locator('#map-slot-small .map-wrapper')).toHaveCount(1);
    await page.click('#toggle-map');
    await expect(page.locator('#map-slot-large .map-wrapper')).toHaveCount(1);
    await expect(page.locator('#toggle-map')).toHaveText('Riduci la mappa');
    // La × toglie il genere: indirizzo e risultati si aggiornano
    await chips.filter({ hasText: 'Narrativa' }).click();
    await expect(chips).toHaveText([/«Camilleri»/]);
    await expect(page).toHaveURL(/\/explore\.html\?q=Camilleri$/);
    await expect(page.locator('#results-title')).toBeFocused();
    // Ordinamento per titolo
    await page.fill('#site-search-q', 'Napoli');
    await page.keyboard.press('Enter');
    await expect(page.locator('#sort-default')).toHaveText('Più vicini');
    await page.selectOption('#results-sort', 'title');
    const titles = await page.locator('.result-card__title').allTextContents();
    expect(titles).toEqual(
      [...titles].sort((a, b) => a.localeCompare(b, 'it', { sensitivity: 'base' }))
    );
    // Togliendo tutti i filtri si torna all'invito a cercare
    await page.locator('#active-filters .explore-chip').first().click();
    await page.locator('#active-filters .explore-chip').first().click();
    await expect(page.locator('#search-empty')).toBeVisible();
    await expect(page.locator('#results-title')).toHaveText('Esplora il patrimonio diffuso');
  });

  test('esplora sul telefono: filtri in un pannello, mappa da mostrare', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.goto('/explore.html?q=Napoli');
    await expect(page.locator('.result-card').first()).toBeVisible();
    await expect(page.locator('#explore-filters')).toBeHidden();
    await page.click('#toggle-filters');
    await expect(page.locator('#explore-filters')).toBeVisible();
    await expect(page.locator('#toggle-filters')).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#map')).toBeHidden();
    await page.click('#toggle-map-mobile');
    await expect(page.locator('#map')).toBeVisible();
    const w = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(w).toBeLessThanOrEqual(375);
  });

  test('cuore da ospite: iscrizione normale con ritorno al volume fra i salvati', async ({
    page,
  }) => {
    await page.goto('/book-detail.html?id=1');
    await page.click('#like-btn');
    await expect(page).toHaveURL(/\/register\.html\?intent=like&book=1$/);
    // Non e' l'iscrizione rapida del prestito: tipo di account e tre passi
    await expect(page.locator('#like-banner')).toBeVisible();
    await expect(page.locator('#intent-banner')).toBeHidden();
    await expect(page.locator('.account-type-grid')).toBeVisible();
    await expect(page.locator('.wizard-step.is-skipped')).toHaveCount(0);
    await expect(page.locator('#login-link')).toHaveAttribute(
      'href',
      `login.html?next=${encodeURIComponent('/book-detail.html?id=1&like=1')}`
    );
  });

  test('esplora: un link con ?q= mostra subito i risultati', async ({ page }) => {
    await page.goto('/explore.html?q=Gattopardo');
    await expect(page.locator('#site-search-q')).toHaveValue('Gattopardo');
    await expect(page.locator('.result-card__title')).toContainText(['Il Gattopardo']);
  });

  test('esplora: il nome di un comune mostra le librerie per distanza dal suo centro', async ({
    page,
  }) => {
    await page.goto('/explore.html?q=Pozzuoli');
    const banner = page.locator('#search-place');
    await expect(banner).toBeVisible();
    await expect(banner).toContainText('Pozzuoli (NA, Campania)');
    // Le librerie di Pozzuoli per prime, con la distanza dal centro del comune
    await expect(page.locator('.result-card__place').first()).toHaveText('Pozzuoli');
    await expect(page.locator('.result-card__distance').first()).toContainText(
      'dal centro di Pozzuoli'
    );
    expect(await page.locator('.result-card').count()).toBeGreaterThan(2);
    // Il raggio si misura dal comune anche senza la posizione dell'utente
    await expect(page.locator('#search-radius')).toBeEnabled();
    await expect(page.locator('#radius-ref')).toContainText('centro di Pozzuoli');
    // "Solo come testo": torna la ricerca testuale
    await page.click('#place-off');
    await expect(banner).toBeHidden();
    await expect(page.locator('.result-card__distance')).toHaveCount(0);
  });

  test('esplora: ISBN con i trattini e testo insieme a un comune', async ({ page }) => {
    await page.goto(`/explore.html?q=${encodeURIComponent('978-88-07-88382-8')}`);
    await expect(page.locator('.result-card__title')).toHaveText(['Il Gattopardo']);
    await page.fill('#site-search-q', 'Camilleri a Napoli');
    await page.keyboard.press('Enter');
    await expect(page.locator('#search-place')).toContainText('Volumi per «Camilleri» vicino a');
    await expect(page.locator('.result-card__author').first()).toHaveText(/Andrea Camilleri/);
    for (const a of await page.locator('.result-card__author').allInnerTexts()) {
      expect(a).toMatch(/Andrea Camilleri/);
    }
    await expect(page.locator('.result-card__distance').first()).toContainText(
      'dal centro di Napoli'
    );
  });

  test("privacy: l'indice porta alla sezione e la evidenzia", async ({ page }) => {
    await page.goto('/privacy.html');
    const link = page.locator('.legal-toc a[href="#diritti"]');
    await expect(page.locator('.legal-toc__box')).toHaveAttribute('open', '');
    await link.click();
    await expect(page).toHaveURL(/#diritti$/);
    await expect(page.locator('#diritti-titolo')).toBeInViewport();
    await expect(link).toHaveAttribute('aria-current', 'location');
    await expect(page.locator('.legal-toc a[aria-current]')).toHaveCount(1);
  });

  test.describe('esplora: "Usa la mia posizione"', () => {
    // Posizione simulata del dispositivo: Napoli, piazza Dante
    test.use({ geolocation: { latitude: 40.8489, longitude: 14.2502 } });

    test('home: «Usa la mia posizione» aggiunge i km ai libri in evidenza', async ({
      page,
      context,
    }) => {
      await context.grantPermissions(['geolocation']);
      await page.goto('/index.html');
      const cards = page.locator('#featured-books .book-card');
      await expect(cards).toHaveCount(4);
      // Senza posizione solo il quartiere
      await expect(cards.locator('.book-card__distance')).toHaveCount(0);
      const withPosition = page.waitForRequest(
        (req) => req.url().includes('/api/stats/featured') && req.url().includes('lat=40.8489')
      );
      await page.click('#nearby-use-position');
      await withPosition;
      await expect(cards.locator('.book-card__distance')).toHaveCount(4);
      await expect(cards.locator('.book-card__distance').first()).toHaveText(/^\d+(,\d)? (km|m)$/);
    });

    test('con il permesso: raggio attivo, cerchio sulla mappa, risultati vicini', async ({
      page,
      context,
    }) => {
      await context.grantPermissions(['geolocation']);
      await page.goto('/explore.html');
      await expect(page.locator('#search-radius')).toBeDisabled();
      await page.click('#use-position');
      await expect(page.locator('#position-status')).toContainText('posizione attuale');
      await expect(page.locator('#search-radius')).toBeEnabled();
      await expect(page.locator('#radius-ref')).toContainText('posizione attuale del dispositivo');

      await page.locator('#search-radius').fill('100');
      await expect(page.locator('#radius-label')).toHaveText('entro 100 km');
      await page.locator('#search-radius').fill('2');
      await expect(page.locator('#radius-label')).toHaveText('entro 2 km');
      await expect(page.locator('path.search-radius-circle')).toHaveCount(1);
      // Il raggio cerca da solo: i volumi trovati compaiono sotto la mappa,
      // che resta grande
      await expect(page.locator('#results-section')).toBeVisible();
      await expect(page.locator('.result-card').first()).toBeVisible();
      await expect(page.locator('.map-wrapper')).not.toHaveClass(/map-wrapper--small/);
      await expect(page.locator('#radius-ref')).not.toContainText('Premi «Cerca»');
      // Con un testo la ricerca torna come sempre: mappa piccola fra i filtri
      await page.fill('#site-search-q', 'Napoli');
      await page.keyboard.press('Enter');
      await expect(page.locator('.map-wrapper')).toHaveClass(/map-wrapper--small/);
      const within = await page.locator('.result-card').count();
      // Durante una ricerca il raggio aggiorna i risultati
      await page.locator('#search-radius').fill('0');
      await expect(page.locator('path.search-radius-circle')).toHaveCount(0);
      await expect.poll(() => page.locator('.result-card').count()).toBeGreaterThan(within);
    });

    test('senza permesso: messaggio chiaro e raggio disattivato', async ({ page }) => {
      await page.goto('/explore.html');
      await page.click('#use-position');
      // Il motivo compare in un avviso centrato in alto nella pagina
      const toast = page.locator('.toast');
      await expect(toast).toContainText('Permesso negato');
      const box = await toast.boundingBox();
      const { width } = page.viewportSize();
      expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
      await expect(page.locator('#search-radius')).toBeDisabled();
    });
  });

  test("le pagine riservate rimandano all'accesso con ritorno", async ({ page }) => {
    await page.goto('/loans.html');
    await expect(page).toHaveURL(/\/login\.html\?next=%2Floans\.html$/);
  });

  test("il ritorno dopo l'accesso conserva la scheda (link delle email)", async ({ page }) => {
    await page.goto('/profile.html#panel-settings');
    await expect(page).toHaveURL(/\/login\.html\?next=%2Fprofile\.html%23panel-settings$/);
    // Solo pagine di questo sito, con al piu' un nome di scheda dopo il #
    await page.waitForFunction(() => globalThis.LB_UI);
    const checks = await page.evaluate(() =>
      [
        '/profile.html#panel-jury',
        '/book-detail.html?id=3#x',
        '//esempio.it/a.html',
        '/profile.html#a b',
        '/profile.html#<x>',
      ].map((v) => globalThis.LB_UI.safeNextPath(v))
    );
    expect(checks).toEqual([
      '/profile.html#panel-jury',
      '/book-detail.html?id=3#x',
      null,
      null,
      null,
    ]);
    await loginWithForm(page, ADMIN.email, ADMIN.password, '/profile.html#panel-settings');
    await expect(page).toHaveURL(/\/profile\.html#panel-settings$/);
    await expect(page.locator('#tab-settings')).toHaveAttribute('aria-selected', 'true');
  });
});

test.describe('pagine da amministratore', () => {
  test.use({ storageState: ADMIN_STATE });
  for (const path of PRIVATE_PAGES) {
    test(path, async ({ page }) => checkPage(page, path));
  }

  test('pubblica: ISBN in cima, campi riempiti e segnati, scheda dalla fonte', async ({ page }) => {
    // Le fonti esterne non si chiamano nei test: risposta finta del server
    const requested = [];
    await page.route('**/api/isbn/*', (route) => {
      requested.push(route.request().url());
      const isbn = route.request().url().split('/').pop();
      if (isbn === '9788806219352') {
        return route.fulfill({
          status: 404,
          contentType: 'application/json',
          body: JSON.stringify({ error: { code: 'ISBN_NOT_FOUND', message: 'non trovato' } }),
        });
      }
      return route.fulfill({
        contentType: 'application/json',
        body: JSON.stringify({
          isbn,
          sources: [{ name: 'Open Library', url: 'https://openlibrary.org/books/OL1M/x' }],
          fields: {
            title: { value: 'Le città invisibili', status: 'found' },
            author: {
              value: 'Calvino, Italo',
              status: 'check',
              note: 'Scritto «Cognome, Nome»',
              suggestion: 'Italo Calvino',
            },
            year: { value: 1972, status: 'found', note: 'Anno di questa edizione' },
            pages: { status: 'missing' },
            language: { value: 'Italiano', status: 'found' },
          },
        }),
      });
    });
    await page.goto('/add-book.html');
    const isbn = page.locator('#isbn');
    // L'ISBN e' il primo campo del modulo
    const first = await page.locator('#book-form input').first().getAttribute('id');
    expect(first).toBe('isbn');

    // Cifra di controllo sbagliata: errore nel campo, nessuna richiesta
    await isbn.fill('978-88-04-66823-1');
    await page.click('#isbn-search');
    await expect(page.locator('#isbn').locator('xpath=..')).toContainText('ISBN non valido');
    expect(requested).toHaveLength(0);

    // Con i trattini e Invio: cerca (non pubblica) e riempie
    await isbn.fill('978-88-04-66823-7');
    await isbn.press('Enter');
    await expect(page.locator('#isbn-result')).toContainText('Trovato su Open Library');
    await expect(page.locator('#isbn-result a')).toHaveAttribute(
      'href',
      'https://openlibrary.org/books/OL1M/x'
    );
    await expect(isbn).toHaveValue('9788804668237');
    expect(requested[0]).toContain('/api/isbn/9788804668237');
    const group = (id) =>
      page.locator(`#${id}`).locator('xpath=ancestor::div[contains(@class,"form__group")][1]');
    await expect(page.locator('#title')).toHaveValue('Le città invisibili');
    await expect(group('title')).toHaveClass(/isbn-found/);
    await expect(page.locator('#year')).toHaveValue('1972');
    await expect(page.locator('#language')).toHaveValue('Italiano');
    // Da controllare, con il suggerimento a parte
    await expect(page.locator('#author')).toHaveValue('Calvino, Italo');
    await expect(group('author')).toHaveClass(/isbn-check/);
    await group('author').getByRole('button', { name: 'Usa «Italo Calvino»' }).click();
    await expect(page.locator('#author')).toHaveValue('Italo Calvino');
    await expect(group('author')).not.toHaveClass(/isbn-check/);
    // Da inserire a mano: pagine, genere, descrizione
    await expect(group('pages')).toHaveClass(/isbn-missing/);
    await expect(group('description')).toContainText('Scrivi due righe tu');
    await expect(
      page
        .locator('#category-tags')
        .locator('xpath=ancestor::div[contains(@class,"form__group")][1]')
    ).toHaveClass(/isbn-missing/);
    // Scrivendo nel campo il segno sparisce
    await page.fill('#pages', '170');
    await expect(group('pages')).not.toHaveClass(/isbn-missing/);
    expect(page.url()).toContain('/add-book.html');

    // Un campo gia' scritto non cambia: il dato trovato e' proposto a parte
    await page.fill('#title', 'Titolo mio');
    await page.click('#isbn-search');
    await expect(page.locator('#title')).toHaveValue('Titolo mio');
    await expect(group('title')).toContainText('Trovato «Le città invisibili»');

    // Nessun risultato: lo dice e i campi vuoti sono da inserire
    await page.fill('#year', '');
    await isbn.fill('9788806219352');
    await page.click('#isbn-search');
    await expect(page.locator('#isbn-result')).toContainText('Nessun libro con questo ISBN');
    await expect(group('year')).toHaveClass(/isbn-missing/);
    await expectNoMissingFields(page, 'add-book.html (ISBN)');
  });

  test('pubblica: il lettore del codice a barre legge un EAN-13 (ZXing dal sito)', async ({
    page,
  }) => {
    const wasm = [];
    page.on('request', (r) => {
      if (r.url().endsWith('.wasm')) wasm.push(r.url());
    });
    await page.goto('/add-book.html');
    // Codice a barre EAN-13 disegnato in un canvas
    const isbn = await page.evaluate(async (code) => {
      const L = [
        '0001101',
        '0011001',
        '0010011',
        '0111101',
        '0100011',
        '0110001',
        '0101111',
        '0111011',
        '0110111',
        '0001011',
      ];
      const G = [
        '0100111',
        '0110011',
        '0011011',
        '0100001',
        '0011101',
        '0111001',
        '0000101',
        '0010001',
        '0001001',
        '0010111',
      ];
      const R = [
        '1110010',
        '1100110',
        '1101100',
        '1000010',
        '1011100',
        '1001110',
        '1010000',
        '1000100',
        '1001000',
        '1110100',
      ];
      const P = [
        'LLLLLL',
        'LLGLGG',
        'LLGGLG',
        'LLGGGL',
        'LGLLGG',
        'LGGLLG',
        'LGGGLL',
        'LGLGLG',
        'LGLGGL',
        'LGGLGL',
      ];
      const d = code.split('').map(Number);
      let bits = '101';
      for (let i = 1; i <= 6; i++) bits += (P[d[0]][i - 1] === 'L' ? L : G)[d[i]];
      bits += '01010';
      for (let i = 7; i <= 12; i++) bits += R[d[i]];
      bits += '101';
      const w = 3;
      const canvas = document.createElement('canvas');
      canvas.width = bits.length * w + 80;
      canvas.height = 160;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#000';
      [...bits].forEach((b, i) => b === '1' && ctx.fillRect(40 + i * w, 20, w, 120));
      return globalThis.LB_ISBN.detectIsbn(canvas);
    }, '9788804668237');
    expect(isbn).toBe('9788804668237');
    // Senza lettore nativo (Chromium su Linux) il WebAssembly arriva dal sito
    for (const url of wasm) expect(url).toContain('/vendor/zxing-wasm-3.1.8/');
  });

  test('pubblica: senza fotocamera il lettore lo dice e torna al campo ISBN', async ({ page }) => {
    await page.goto('/add-book.html');
    await page.click('#isbn-scan');
    const dialog = page.locator('dialog.isbn-scanner');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveClass(/is-error/);
    await expect(dialog.locator('.isbn-scanner__status')).toContainText(/fotocamera|ISBN a mano/);
    await dialog.getByRole('button', { name: "Scrivi l'ISBN a mano" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator('#isbn')).toBeFocused();
  });

  test('barra: il nome delle icone compare sotto al passaggio del mouse', async ({ page }) => {
    await page.goto('/index.html');
    const explore = page.locator('.site-nav a.nav-icon[href="explore.html"]');
    // Il link dell'amministrazione entra nella barra dopo la sessione e sposta
    // le icone: si aspetta che ci sia, altrimenti il mouse finisce su un'altra
    await expect(page.locator('.site-nav a[href="admin.html"]')).toBeVisible();
    await expect(explore).not.toHaveAttribute('title', /.+/);
    const label = () =>
      explore.evaluate((el) => {
        const s = globalThis.getComputedStyle(el, '::after');
        return { text: s.content, opacity: s.opacity };
      });
    expect((await label()).opacity).toBe('0');
    await explore.hover();
    await expect.poll(async () => (await label()).opacity).toBe('1');
    expect((await label()).text).toBe('"Esplora la mappa"');
  });

  test('prestiti: la simulazione porta il prestito fino alla restituzione, con la chat', async ({
    page,
  }) => {
    const res = await page.request.post('/api/books/3/loan-requests', {
      data: { daysRequested: 14 },
    });
    expect(res.ok()).toBe(true);
    const loanId = (await res.json()).id;
    await page.goto(`/loans.html#loan-${loanId}`);
    const card = page.locator(`#loan-${loanId}`);
    // Solo il pulsante e una frase breve
    await expect(card.locator('.loan-sim button')).toHaveCount(1);
    await expect(card.locator('.loan-sim__hint')).toHaveText(/^Simula: .+ accetta la richiesta\.$/);
    let step = 0;
    for (const status of ['confirmed', 'borrowed', 'returning', 'returned']) {
      await card.locator('[data-loan-action="debug-advance"]').click();
      await expect(page.locator(`#loan-${loanId}`)).toHaveAttribute('data-status', status);
      step += 1;
      // L'altra persona risponde in chat; nessun avviso a comparsa
      await expect(page.locator(`#loan-${loanId} .chat-msg:not(.chat-msg--mine)`)).toHaveCount(
        step
      );
      await expect(page.locator('.toast')).toHaveCount(0);
    }
    // Concluso: niente pulsante, volume di nuovo disponibile
    await expect(page.locator(`#loan-${loanId} .loan-sim`)).toHaveCount(0);
    const book = await (await page.request.get('/api/books/3')).json();
    expect(book.available).toBe(true);
  });

  test('icona del profilo: scelta in «Aspetto» sulla libreria, compare nella barra e nel profilo', async ({
    page,
  }) => {
    // Le impostazioni del profilo non hanno piu' colori ne' icone: rimandano al pannello
    await page.goto('/profile-setup.html');
    await expect(page.locator('input[name="theme"], input[name="view_mode"]')).toHaveCount(0);
    await page.click('#customize-link');
    await expect(page).toHaveURL(/\/library\.html\?id=.+&aspetto=1$/);
    const panel = page.locator('dialog.customize');
    await expect(panel).toBeVisible();
    await expect(panel.locator('input[name="avatarIcon"]')).toHaveCount(11); // iniziale + dieci
    await panel.locator('input[name="avatarIcon"][value="luna"]').check({ force: true });
    // Anteprima dal vivo sulla pagina, prima di salvare
    await expect(page.locator('#lib-avatar svg.profile-icon')).toHaveCount(1);
    await panel.getByRole('button', { name: 'Salva', exact: true }).click();
    await expect(page.locator('.toast')).toContainText('Aspetto della libreria salvato');
    await page.goto('/profile.html');
    await expect(page.locator('.nav-avatar svg.profile-icon')).toHaveCount(1);
    await expect(page.locator('#profile-avatar svg.profile-icon')).toHaveCount(1);
    // Ripristino: torna l'iniziale
    const res = await page.request.patch('/api/users/me', { data: { avatarIcon: null } });
    expect(res.ok()).toBe(true);
    expect((await (await page.request.get('/api/users/me')).json()).avatarIcon).toBeNull();
  });

  test('ritorno con ?like=1: il volume finisce fra i salvati e il parametro sparisce', async ({
    page,
  }) => {
    await page.goto('/book-detail.html?id=2&like=1');
    await expect(page.locator('#like-btn')).toHaveAttribute('aria-pressed', 'true');
    await expect(page).toHaveURL(/\/book-detail\.html\?id=2$/);
    // Ripristino
    await page.click('#like-btn');
    await expect(page.locator('#like-btn')).toHaveAttribute('aria-pressed', 'false');
  });

  test('volume salvato col cuore: segnalibro sulla scheda, tolto se si toglie il cuore', async ({
    page,
  }) => {
    await page.goto('/index.html');
    const card = page.locator('#for-you .book-card').first();
    const chip = card.locator('.like-chip');
    const wasLiked = (await chip.getAttribute('aria-pressed')) === 'true';
    await expect(card).toHaveClass(wasLiked ? /book-card--liked/ : /^(?!.*book-card--liked)/);
    await chip.click();
    await expect(card).toHaveClass(wasLiked ? /^(?!.*book-card--liked)/ : /book-card--liked/);
    await chip.click();
    await expect(card).toHaveClass(wasLiked ? /book-card--liked/ : /^(?!.*book-card--liked)/);
  });

  test('home: storie delle librerie vicine; la storia si apre, invita alla libreria e torna grigia', async ({
    page,
  }) => {
    // Le novita' dipendono dalle date dei dati: la prima storia ne riceve una
    // sicura (un suo volume, «aggiunto» un'ora fa) sulla risposta vera del server
    const seen = [];
    await page.route(
      (url) => url.pathname === '/api/stories',
      async (route) => {
        const res = await route.fetch();
        const body = await res.json();
        const first = body.data.find((s) => s.preview.length);
        first.news = [
          {
            kind: 'new',
            at: new Date(Date.now() - 3_600_000).toISOString(),
            book: first.preview[0],
          },
        ];
        body.data = [
          first,
          ...body.data.filter((s) => s !== first).map((s) => ({ ...s, news: [] })),
        ];
        await route.fulfill({ response: res, json: body });
      }
    );
    await page.route('**/api/stories/*/seen', (route) => {
      seen.push(route.request().url());
      return route.fulfill({ json: { seenAt: new Date().toISOString() } });
    });
    await page.goto('/index.html');
    const stories = page.locator('#stories .story__btn');
    await expect(stories.first()).toBeVisible();
    await expect(page.locator('#stories .story__ring--news')).toHaveCount(1);
    const first = stories.first();
    await expect(first).toHaveAccessibleName(/^.+, 1 novità, apri la storia$/);
    await expect(first.locator('.story__badge')).toHaveText('nuovo');

    await first.click();
    const viewer = page.locator('dialog.story-viewer');
    await expect(viewer).toBeVisible();
    await expect(viewer.locator('.story-slide__kind')).toHaveText('Nuovo arrivo');
    await expect(viewer.locator('.story-bars__bar')).toHaveCount(2);
    await expect(viewer.locator('.story-arrow--next')).toBeFocused();
    await expect.poll(() => seen.length).toBe(1);
    // Con «riduci il movimento» (impostazione dei test) non avanza da sola:
    // niente pausa da offrire
    await expect(viewer.locator('[data-act="pause"]')).toHaveCount(0);
    await page.keyboard.press('ArrowRight');
    await expect(viewer.locator('.story-slide__invite')).toHaveText(
      "Dai un'occhiata a tutta la libreria"
    );
    await expect(viewer.getByRole('link', { name: 'Sfoglia la libreria' })).toHaveAttribute(
      'href',
      /^library\.html\?id=/
    );
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect(page.locator('#stories .story__ring--news')).toHaveCount(0);
    await expect(first).toBeFocused();
  });

  test('home: selezione per te con quartiere, distanza e disponibilità; niente schede di libreria', async ({
    page,
  }) => {
    await page.goto('/index.html');
    const feed = page.locator('#for-you');
    await expect(feed).not.toHaveAttribute('aria-busy', 'true');
    const cards = feed.locator('.book-card');
    await expect(cards.first()).toBeVisible();
    const res = await page.request.get('/api/books/for-you?limit=60');
    const { total, data } = await res.json().then((j) => ({ ...j.pagination, data: j.data }));
    await expect(cards).toHaveCount(Math.min(24, total));
    // Solo volumi: la scheda della libreria fra i volumi non c'e' piu'
    await expect(feed.locator('a:not(.book-card)')).toHaveCount(0);
    const first = cards.first();
    await expect(first.locator('.book-card__status')).toHaveText('disponibile');
    // Disponibilita' in alto a sinistra sulla copertina
    const cover = await first.locator('.book-card__cover').boundingBox();
    const status = await first.locator('.book-card__status').boundingBox();
    expect(status.x).toBeLessThan(cover.x + cover.width / 2);
    expect(status.y).toBeLessThan(cover.y + cover.height / 4);
    if (data[0].distanceMeters != null) {
      // La distanza si legge intera, in basso a destra (dove c'era la disponibilita')
      const distance = first.locator('.book-card__distance');
      await expect(distance).toHaveText(/^\d+(,\d)? (km|m)$/);
      const d = await distance.boundingBox();
      const meta = await first.locator('.book-card__meta').boundingBox();
      expect(d.x + d.width).toBeLessThanOrEqual(meta.x + meta.width + 0.5);
      expect(d.x + d.width).toBeGreaterThan(meta.x + meta.width - 2);
      expect(d.x).toBeGreaterThan(meta.x + meta.width / 2);
      expect(d.y).toBeGreaterThanOrEqual(meta.y);
      expect(d.y + d.height).toBeLessThanOrEqual(meta.y + meta.height + 0.5);
      expect(await distance.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
    }
    // Con piu' di 24 volumi la selezione continua con «Mostra altri»
    if (total > 24) await expect(page.locator('#for-you-more')).toBeVisible();
    else await expect(page.locator('#for-you-more')).toBeHidden();
    // Per chi ha fatto l'accesso niente «Libri in evidenza» e niente schede delle librerie
    await expect(page.locator('#featured-books')).toBeHidden();
    await expect(page.locator('#nearby-libraries')).toBeHidden();
  });

  test('home senza posizione nel profilo: la chiede al browser e mostra le distanze', async ({
    page,
    context,
  }) => {
    // Profilo senza posizione (solo per questa prova) e browser che la concede
    await page.route('**/api/auth/get-session*', async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      if (body?.user) Object.assign(body.user, { lat: null, lng: null });
      await route.fulfill({ response: res, json: body });
    });
    await context.grantPermissions(['geolocation']);
    await context.setGeolocation({ latitude: 40.8466, longitude: 14.2525 });
    const withPosition = page.waitForRequest(
      (req) => req.url().includes('/api/books/for-you') && req.url().includes('lat=40.8466')
    );
    await page.goto('/index.html');
    await withPosition;
    await expect(page.locator('#for-you .book-card__distance').first()).toHaveText(
      /^\d+(,\d)? (km|m)$/
    );
    await expect(page.locator('#for-you-position')).toBeHidden();
  });

  test('home senza posizione e permesso negato: invito a usarla o a impostarla', async ({
    page,
  }) => {
    await page.route('**/api/auth/get-session*', async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      if (body?.user) Object.assign(body.user, { lat: null, lng: null });
      await route.fulfill({ response: res, json: body });
    });
    // Nessun permesso concesso: il browser rifiuta la posizione
    await page.goto('/index.html');
    const hint = page.locator('#for-you-position');
    await expect(hint).toBeVisible();
    await expect(hint.getByRole('button', { name: 'Usa la mia posizione' })).toBeVisible();
    await expect(
      hint.getByRole('link', { name: /impostala in «Profilo e account»/ })
    ).toHaveAttribute('href', 'profile-setup.html#sec-location');
    await expect(page.locator('#for-you .book-card').first()).toBeVisible();
  });

  test('preferiti: icona libro-cuore nella barra, volumi con il cuore; statistiche nelle Impostazioni', async ({
    page,
  }) => {
    await page.goto('/index.html');
    const icon = page.locator('.site-nav a.nav-icon[href="favorites.html"]');
    await expect(icon).toHaveAttribute('aria-label', 'I tuoi preferiti');
    await expect(page.locator('.site-nav a[href="stats.html"]')).toHaveCount(0);
    await page.request.post('/api/books/2/like');
    try {
      await icon.click();
      await expect(page).toHaveURL(/\/favorites\.html$/);
      await expect(page.locator('.site-nav a[href="favorites.html"]')).toHaveAttribute(
        'aria-current',
        'page'
      );
      await expect(
        page.locator('#liked-books .book-card[href="book-detail.html?id=2"]')
      ).toHaveCount(1);
      await expect(page.locator('#likes-count')).toHaveText(/N° 01 — \d+ volum/);
      await expect(page.locator('#follow-feed')).not.toHaveAttribute('aria-busy', 'true');
      await expect(page.locator('#recent-updates-feed')).not.toHaveAttribute('aria-busy', 'true');
    } finally {
      await page.request.delete('/api/books/2/like');
    }
    await page.goto('/profile.html#panel-settings');
    await expect(
      page.locator('#panel-settings').getByRole('link', { name: 'Statistiche di Lookup' })
    ).toHaveAttribute('href', 'stats.html');
  });

  test("il service worker non salva le risposte dell'API (dati personali)", async ({ page }) => {
    await page.goto('/profile.html');
    await page.waitForFunction(() => globalThis.navigator.serviceWorker.controller !== null);
    for (const path of ['/profile.html', '/loans.html', '/index.html']) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
    }
    const cached = await page.evaluate(async () => {
      const urls = [];
      for (const name of await globalThis.caches.keys()) {
        const cache = await globalThis.caches.open(name);
        urls.push(...(await cache.keys()).map((r) => new URL(r.url).pathname));
      }
      return urls;
    });
    expect(cached.length).toBeGreaterThan(0);
    expect(cached.filter((u) => u.startsWith('/api/'))).toEqual([]);
  });
});

// Su un telefono nessuna pagina scorre in orizzontale e il testo non tocca i
// bordi dello schermo
/* global document */
async function checkMobile(page, path) {
  await page.goto(`/${path}`);
  await page.waitForLoadState('networkidle');
  const r = await page.evaluate(() => {
    const cw = document.documentElement.clientWidth;
    const edge = [...document.querySelectorAll('main h1, main h2, main p')]
      .filter((e) => e.offsetParent && !e.closest('.leaflet-container'))
      .filter((e) => e.getBoundingClientRect().left < 8)
      .map((e) => e.textContent.trim().slice(0, 40));
    return { overflow: document.documentElement.scrollWidth - cw, edge };
  });
  expect(r.overflow, `scorrimento orizzontale in ${path}`).toBeLessThanOrEqual(0);
  expect(r.edge, `testo a filo del bordo in ${path}`).toEqual([]);
}

test.describe('prestiti: «Tocca a te»', () => {
  test('la richiesta ricevuta compare in cima con le azioni e sparisce quando non tocca più a te', async ({
    page,
    browser,
  }) => {
    // Marco chiede «Il Gattopardo» (volume 1) a Chiara
    const marcoCtx = await browser.newContext();
    const marco = await marcoCtx.newPage();
    await loginWithForm(marco, 'm.devito@mail.it', 'Lookup2026!', '/index.html');
    const res = await marco.request.post('/api/books/1/loan-requests', {
      data: { daysRequested: 14 },
    });
    expect(res.ok()).toBe(true);
    const loanId = (await res.json()).id;
    await marcoCtx.close();

    await loginWithForm(page, 'c.morandi@mail.it', 'Lookup2026!', '/loans.html');
    try {
      await page.waitForURL(/\/loans\.html/);
      // Niente piu' riquadri dei numeri: una riga sotto la lista
      await expect(page.locator('.loans-stat')).toHaveCount(0);
      await expect(page.locator('#loans-summary')).toContainText('prestit');
      const todo = page.locator('#loans-todo');
      await expect(todo.getByRole('heading', { name: /Tocca a te/ })).toBeVisible();
      const item = todo.locator('.loans-todo__item', { hasText: 'Il Gattopardo' });
      await expect(item).toContainText('Marco De Vito chiede');
      await expect(item).toContainText('per 14 giorni');
      await item.getByRole('button', { name: 'Accetta' }).click();
      const deliver = todo.locator('.loans-todo__item', { hasText: 'Consegna «Il Gattopardo»' });
      await expect(deliver).toBeVisible();
      // Il testo apre il prestito
      await deliver.getByRole('link').click();
      await expect(page.locator(`#loan-${loanId}`)).toHaveAttribute('data-status', 'confirmed');
      await deliver.getByRole('button', { name: 'Volume consegnato' }).click();
      // Ora il volume e' da Marco: non tocca piu' a Chiara
      await expect(todo.locator('.loans-todo__item', { hasText: 'Il Gattopardo' })).toHaveCount(0);
    } finally {
      // Chiusura del prestito (restituzione) per lasciare il volume disponibile
      for (let i = 0; i < 3; i++) {
        const r = await page.request.post(`/api/loans/${loanId}/debug-advance`);
        if (!r.ok()) break;
      }
    }
  });
});

test.describe('libreria: aspetto scelto dalla curatrice', () => {
  const CHIARA = { email: 'c.morandi@mail.it', password: 'Lookup2026!' };

  test("«Aspetto»: anteprima dal vivo, Annulla torna com'era, Salva lo mostra a tutti", async ({
    page,
    browser,
  }) => {
    await loginWithForm(page, CHIARA.email, CHIARA.password, '/library.html?id=usr_chiara');
    await page.waitForURL(/\/library\.html\?id=usr_chiara$/);
    // Aspetto di partenza (quello dei dati di prova), ripristinato alla fine
    const before = await (await page.request.get('/api/users/usr_chiara/library')).json();
    const start = before.prefs;
    const main = page.locator('main#main');
    const layout = {
      grid: '#books-container .books-grid',
      shelf: '#books-container .shelf-book',
      showcase: '#books-container .showcase__hero',
    };
    try {
      await expect(main).toHaveClass(new RegExp(`lib-bg--${start.background}`));
      await page.getByRole('button', { name: 'Aspetto' }).click();
      const panel = page.locator('dialog.customize');
      await expect(panel).toBeVisible();
      // Nessun colore da scegliere: solo sfondi, disposizioni, ordine, icona, consigliati
      await expect(panel.locator('input[name="theme"]')).toHaveCount(0);
      await expect(panel.locator('input[name="background"]')).toHaveCount(6);
      await expect(panel.locator('input[name="viewMode"]')).toHaveCount(3);
      await panel.locator('input[name="background"][value="damasco"]').check({ force: true });
      await expect(main).toHaveClass(/lib-bg--damasco/);
      await expect(page.locator('#lib-avatar .lib-mag__avatar')).toHaveClass(/cover--bordeaux/);
      await panel.locator('input[name="viewMode"][value="shelf"]').check({ force: true });
      await expect(page.locator(layout.shelf)).toHaveCount(3);
      await panel.getByRole('button', { name: 'Annulla' }).click();
      await expect(panel).toBeHidden();
      await expect(main).toHaveClass(new RegExp(`lib-bg--${start.background}`));
      await expect(page.locator(layout[start.viewMode]).first()).toBeVisible();

      // Salvataggio: sfondo, griglia e un volume consigliato
      await page.getByRole('button', { name: 'Aspetto' }).click();
      await panel.locator('input[name="background"][value="mappa"]').check({ force: true });
      await panel.locator('input[name="viewMode"][value="grid"]').check({ force: true });
      await panel.locator('#pick-book-0').selectOption('1');
      // Lo stesso volume non si sceglie due volte
      await expect(panel.locator('#pick-book-1 option[value="1"]')).toBeDisabled();
      await panel.locator('#pick-note-0').fill('Un classico da tenere sempre a portata di mano.');
      await expect(page.locator('#lib-picks .lib-pick__note').first()).toHaveText(
        '«Un classico da tenere sempre a portata di mano.»'
      );
      await panel.getByRole('button', { name: 'Salva', exact: true }).click();
      await expect(page.locator('.toast')).toContainText('Aspetto della libreria salvato');

      // Un visitatore senza accesso vede l'aspetto salvato
      const guest = await (await browser.newContext()).newPage();
      await guest.goto('/library.html?id=usr_chiara');
      await expect(guest.locator('main#main')).toHaveClass(/lib-bg--mappa/);
      await expect(guest.locator('.lib-mag__avatar')).toHaveClass(/cover--sage/);
      await expect(guest.locator(layout.grid)).toHaveCount(1);
      await expect(guest.getByRole('heading', { name: 'Consigliati da Chiara' })).toBeVisible();
      await expect(guest.locator('.lib-pick__book').first()).toHaveText('Il Gattopardo');
      await expect(guest.getByRole('button', { name: 'Aspetto' })).toHaveCount(0);
      await guest.close();
    } finally {
      // Ripristino dei dati di prova
      await page.request.patch('/api/me/prefs', {
        data: { background: start.background, viewMode: start.viewMode, sortBy: start.sortBy },
      });
      await page.request.put('/api/me/picks', {
        data: { picks: before.picks.map((p) => ({ bookId: p.book.id, note: p.note })) },
      });
    }
  });
});

test.describe('pannello «Aspetto» più reattivo', () => {
  test('clic fuori dal pannello: salva e chiude; Esc invece scarta', async ({ page }) => {
    await loginWithForm(page, 'c.morandi@mail.it', 'Lookup2026!', '/library.html?id=usr_chiara');
    await page.waitForURL(/\/library\.html\?id=usr_chiara$/);
    const start = (await (await page.request.get('/api/users/usr_chiara/library')).json()).prefs;
    const other = start.background === 'lino' ? 'mappa' : 'lino';
    const panel = page.locator('dialog.customize');
    const main = page.locator('main#main');
    try {
      await page.getByRole('button', { name: 'Aspetto' }).click();
      await expect(panel).toBeVisible();
      await panel.locator(`input[name="background"][value="${other}"]`).check({ force: true });
      await page.keyboard.press('Escape');
      await expect(panel).toBeHidden();
      await expect(main).toHaveClass(new RegExp(`lib-bg--${start.background}`));

      await page.getByRole('button', { name: 'Aspetto' }).click();
      await panel.locator(`input[name="background"][value="${other}"]`).check({ force: true });
      // Clic sul titolo della pagina, fuori dal pannello
      await page.locator('.lib-mag__name').click();
      await expect(panel).toBeHidden();
      await expect(page.locator('.toast')).toContainText('Aspetto della libreria salvato');
      await expect(main).toHaveClass(new RegExp(`lib-bg--${other}`));
      const saved = (await (await page.request.get('/api/users/usr_chiara/library')).json()).prefs;
      expect(saved.background).toBe(other);
    } finally {
      await page.request.patch('/api/me/prefs', { data: { background: start.background } });
    }
  });

  test("foto del profilo: «+» dopo le icone e passaggio sull'avatar della libreria", async ({
    page,
  }) => {
    // Un ente senza foto (ha l'icona): la foto caricata si toglie alla fine
    await loginWithForm(
      page,
      'ciao@libreriaspaccanapoli.it',
      'Lookup2026!',
      '/library.html?id=usr_libreria_spacca'
    );
    await page.waitForURL(/\/library\.html\?id=usr_libreria_spacca$/);
    expect((await (await page.request.get('/api/users/me')).json()).avatarUrl).toBeFalsy();
    const avatar = page.locator('#lib-avatar');
    try {
      await expect(avatar).toHaveClass(/lib-avatar--editable/);
      await expect(avatar).toHaveAttribute('aria-label', 'Carica la foto del profilo');
      await avatar.click();
      await expect(page.locator('.avatar-menu')).toBeVisible();
      await page.keyboard.press('Escape');

      await page.getByRole('button', { name: 'Aspetto' }).click();
      const panel = page.locator('dialog.customize');
      const plus = panel.locator('[data-act="photo"]');
      await expect(plus).toContainText('La tua foto');
      const chooser = page.waitForEvent('filechooser');
      await plus.click();
      await (
        await chooser
      ).setFiles({
        name: 'logo.png',
        mimeType: 'image/png',
        buffer: Buffer.from(
          'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
          'base64'
        ),
      });
      await expect(page.locator('.toast')).toContainText('Foto profilo aggiornata');
      await expect(avatar.locator('img')).toHaveCount(1);
      await expect(avatar).toHaveAttribute('aria-label', 'Cambia la foto del profilo');
      await expect(panel.locator('[data-act="photo"]')).toContainText('Cambia foto');
    } finally {
      const res = await page.request.patch('/api/users/me', { data: { avatarDataUrl: null } });
      expect(res.ok()).toBe(true);
    }
  });

  test('senza volumi la disposizione non si sceglie', async ({ page }) => {
    await loginWithForm(
      page,
      'michele.caputo@lettori.test',
      'Lookup2026!',
      '/library.html?id=usr_ba_michele&aspetto=1'
    );
    const panel = page.locator('dialog.customize');
    await expect(panel).toBeVisible();
    const group = panel.locator('.customize__group--layout');
    await expect(group).toHaveAttribute('disabled', '');
    await expect(group).toContainText(
      'Pubblica almeno un volume per personalizzare questo aspetto'
    );
    await expect(panel.locator('input[name="viewMode"]').first()).toBeDisabled();
    // Gli sfondi restano liberi
    await expect(panel.locator('input[name="background"]').first()).toBeEnabled();
  });
});

test.describe('testata della libreria: medaglie e «Segui»', () => {
  const medals = (page) => page.locator('.lib-medals .lib-medal');

  test("da ospite: quattro medaglie in ordine e «Segui» porta all'iscrizione", async ({ page }) => {
    await page.goto('/library.html?id=usr_rm_libreria_gatta');
    await expect(medals(page)).toHaveCount(4);
    const kinds = await medals(page).evaluateAll((els) =>
      els.map((el) => el.className.match(/lib-medal--(\w+)/)[1])
    );
    expect(kinds).toEqual(['reviews', 'followers', 'books', 'loans']);
    await expect(medals(page).nth(0)).toContainText('recension');
    await expect(medals(page).nth(0).locator('a')).toHaveAttribute('href', '#recensioni');
    await expect(medals(page).nth(2)).toContainText('disponibili');
    const follow = page.locator('.lib-mag__actions').getByRole('link', { name: 'Segui' });
    await expect(follow).toBeVisible();
    await follow.click();
    await page.waitForURL(/register\.html\?intent=follow&library=usr_rm_libreria_gatta$/);
    await expect(page.locator('#follow-banner')).toBeVisible();
    await expect(page.locator('#login-link')).toHaveAttribute(
      'href',
      `login.html?next=${encodeURIComponent('/library.html?id=usr_rm_libreria_gatta&follow=1')}`
    );
  });

  test('con accesso: «Segui» cambia stato e il numero dei follower sale; ?follow=1 segue al ritorno', async ({
    page,
  }) => {
    await loginWithForm(page, 'm.devito@mail.it', 'Lookup2026!', '/library.html?id=usr_chiara');
    await page.waitForURL(/\/library\.html\?id=usr_chiara$/);
    await page.request.delete('/api/users/usr_chiara/follow');
    await page.reload();
    try {
      const count = page.locator('#follower-count');
      const before = Number(await count.innerText());
      await page.locator('#follow-btn').click();
      await expect(page.locator('#follow-btn')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#follow-btn')).toContainText('Segui già');
      await expect(count).toHaveText(String(before + 1));
      await page.locator('#follow-btn').click();
      await expect(page.locator('#follow-btn')).toHaveAttribute('aria-pressed', 'false');
      await expect(count).toHaveText(String(before));

      await page.goto('/library.html?id=usr_chiara&follow=1');
      await expect(page.locator('#follow-btn')).toHaveAttribute('aria-pressed', 'true');
      await expect(page).toHaveURL(/\/library\.html\?id=usr_chiara$/);
    } finally {
      await page.request.delete('/api/users/usr_chiara/follow');
    }
  });
});

test.describe('libreria e impostazioni in una pagina', () => {
  test('chi cura la libreria scrive gli aggiornamenti da lì; indice fisso e Impostazioni', async ({
    page,
    browser,
  }) => {
    await loginWithForm(page, 'c.morandi@mail.it', 'Lookup2026!', '/library.html?id=usr_chiara');
    await page.waitForURL(/\/library\.html\?id=usr_chiara$/);
    const index = page.locator('nav.lib-index');
    for (const name of ['Volumi', 'Aggiornamenti', 'Recensioni']) {
      await expect(index.getByRole('link', { name })).toBeVisible();
    }
    // Un solo pulsante «Impostazioni», in testata (non più nell'indice)
    await expect(index.getByRole('link', { name: /Studio|Impostazioni/ })).toHaveCount(0);
    await expect(
      page.locator('.lib-mag__actions').getByRole('link', { name: /Impostazioni/ })
    ).toHaveAttribute('href', 'profile.html');
    await expect(page.getByRole('link', { name: /Studio/ })).toHaveCount(0);
    // «Scrivi un aggiornamento» porta al campo della sezione
    await page.getByRole('link', { name: /Scrivi un aggiornamento/ }).click();
    await expect(page.locator('#library-post-composer textarea')).toBeFocused();
    // Un visitatore vede gli stessi aggiornamenti, senza campo né Impostazioni
    const guest = await (await browser.newContext()).newPage();
    await guest.goto('/library.html?id=usr_chiara');
    await expect(
      guest.locator('nav.lib-index').getByRole('link', { name: 'Volumi' })
    ).toBeVisible();
    await expect(guest.locator('#library-post-composer')).toHaveCount(0);
    await expect(guest.getByRole('link', { name: /⚙ Impostazioni/ })).toHaveCount(0);
    await guest.close();

    // Le impostazioni: statistiche e preferenze, ritorno alla libreria
    await page.goto('/profile.html');
    await expect(page.getByRole('tab', { name: 'Statistiche' })).toHaveAttribute(
      'aria-selected',
      'true'
    );
    // Statistiche, Recensioni, Giuria, Preferenze (Moderazione solo con segnalazioni)
    await expect(page).toHaveTitle('Impostazioni — Lookup');
    await expect(page.getByRole('tab', { name: 'Preferenze' })).toBeVisible();
    await expect(page.getByRole('tab')).toHaveCount(4);
    await expect(page.getByRole('link', { name: /La tua libreria/ })).toHaveAttribute(
      'href',
      'library.html?id=usr_chiara'
    );
    // I vecchi indirizzi del profilo portano dove sono ora volumi e post
    const old = await page.context().newPage();
    await old.goto('/profile.html#panel-posts');
    await old.waitForURL(/\/library\.html\?id=usr_chiara#posts$/);
    await old.close();
  });
});

test.describe('librerie degli enti', () => {
  test('testata secondo il tipo: istituzionale, insegna, bacheca, con orari e contatti', async ({
    page,
  }) => {
    await page.goto('/library.html?id=usr_biblio_sanita');
    const inst = page.locator('header.lib-org--istituzionale');
    await expect(inst.locator('.lib-org__name')).toHaveText('Biblioteca di Comunità Rione Sanità');
    await expect(inst.locator('.lib-org__facts')).toContainText('Lun–Ven 16:00–20:00');
    await expect(inst.locator('.lib-org__facts a[href^="mailto:"]')).toHaveCount(1);
    // Disposizione riservata agli enti: schedario
    await expect(page.locator('#books-container .catalog-card').first()).toContainText(
      'disponibile'
    );

    await page.goto('/library.html?id=usr_libreria_spacca');
    await expect(page.locator('header.lib-org--insegna .lib-org__sign h1')).toHaveText(
      'Libreria Indipendente Spaccanapoli'
    );
    await expect(page.locator('main#main')).toHaveClass(/lib-bg--tufo/);

    await page.goto('/library.html?id=usr_lettori_erranti');
    const board = page.locator('header.lib-org--bacheca .lib-org__board');
    await expect(board.locator('.lib-org__note')).toHaveCount(3);
    await expect(board).toContainText('Quando ci trovi');

    // Le persone restano con la testata a rivista
    await page.goto('/library.html?id=usr_chiara');
    await expect(page.locator('header.lib-mag')).toBeVisible();
    await expect(page.locator('header.lib-org')).toHaveCount(0);
  });

  test('«Aspetto» di un ente: sfondi e schedario riservati', async ({ page }) => {
    await loginWithForm(
      page,
      'info@bibliosanita.org',
      'Lookup2026!',
      '/library.html?id=usr_biblio_sanita'
    );
    await page.waitForURL(/\/library\.html\?id=usr_biblio_sanita$/);
    await page.getByRole('button', { name: 'Aspetto' }).click();
    const panel = page.locator('dialog.customize');
    await expect(panel.locator('input[name="background"]')).toHaveCount(10);
    await expect(panel.locator('input[name="viewMode"]')).toHaveCount(4);
    await panel.locator('input[name="background"][value="mattoni"]').check({ force: true });
    await expect(page.locator('main#main')).toHaveClass(/lib-bg--mattoni/);
    await panel.locator('input[name="viewMode"][value="grid"]').check({ force: true });
    await expect(page.locator('#books-container .books-grid')).toHaveCount(1);
    await panel.getByRole('button', { name: 'Annulla' }).click();
    await expect(page.locator('main#main')).toHaveClass(/lib-bg--marmo/);
    await expect(page.locator('#books-container .catalog-card').first()).toBeVisible();
  });
});

test.describe('vista mobile (375 px)', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  for (const path of PUBLIC_PAGES) {
    test(path, async ({ page }) => checkMobile(page, path));
  }
});

test.describe('vista mobile (375 px): indice delle pagine legali', () => {
  test.use({ viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true });
  test('termini: indice chiuso in cima, si apre e porta alla sezione', async ({ page }) => {
    await page.goto('/terms.html');
    const box = page.locator('.legal-toc__box');
    await expect(box).not.toHaveAttribute('open', '');
    await page.locator('.legal-toc__summary').tap();
    await expect(box).toHaveAttribute('open', '');
    await page.locator('.legal-toc a[href="#prestiti"]').tap();
    await expect(box).not.toHaveAttribute('open', '');
    await expect(page.locator('#prestiti-titolo')).toBeInViewport();
    await expect(page.locator('.legal-toc a[href="#prestiti"]')).toHaveAttribute(
      'aria-current',
      'location'
    );
  });
});

test.describe('vista mobile (375 px) da amministratore', () => {
  test.use({
    storageState: ADMIN_STATE,
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });
  for (const path of PRIVATE_PAGES) {
    test(path, async ({ page }) => checkMobile(page, path));
  }
});

test.describe('volume in prestito: etichetta e «Avvisami»', () => {
  /** Un volume in prestito dei dati di prova (di un'altra città: nessuno lo segue) */
  async function lentBookId(request) {
    const res = await request.get('/api/books?limit=100&lat=41.12&lng=16.87');
    const book = (await res.json()).data.find((b) => !b.available);
    expect(book, 'un volume in prestito nei dati di prova').toBeTruthy();
    return book.id;
  }

  test("da ospite: l'etichetta vibra, il box si accende, «Avvisami» porta all'iscrizione", async ({
    page,
  }) => {
    const id = await lentBookId(page.request);
    await page.goto(`/book-detail.html?id=${id}`);
    const badge = page.locator('#lent-badge');
    await expect(badge).toHaveText('In prestito');
    await badge.click();
    await expect(badge).toHaveClass(/is-nudging/);
    const box = page.locator('#watch-box');
    await expect(box).toHaveClass(/is-glowing/);
    await expect(box).toContainText('È in prestito, ti avviseremo quando torna disponibile');
    await box.getByRole('button', { name: 'Avvisami via email' }).click();
    await page.waitForURL(new RegExp(`register\\.html\\?intent=watch&book=${id}`));
    await expect(page.locator('#watch-banner')).toBeVisible();
  });

  test("con accesso: l'avviso si attiva e si annulla", async ({ page }) => {
    await loginWithForm(page, 'l.esposito@mail.it', 'Lookup2026!', '/index.html');
    const id = await lentBookId(page.request);
    await page.goto(`/book-detail.html?id=${id}`);
    const box = page.locator('#watch-box');
    try {
      await box.getByRole('button', { name: 'Avvisami via email' }).click();
      await expect(box).toContainText('Avviso attivo');
      await page.reload();
      await expect(box).toContainText('Avviso attivo');
      await box.getByRole('button', { name: "Annulla l'avviso" }).click();
      await expect(box.getByRole('button', { name: 'Avvisami via email' })).toBeVisible();
    } finally {
      await page.request.delete(`/api/books/${id}/watch`);
    }
  });

  test("da ospite in home: clic su un volume in prestito, l'etichetta pulsa e il dettaglio la fa vibrare", async ({
    page,
  }) => {
    // Le animazioni partono solo senza «riduci il movimento»
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    const id = await lentBookId(page.request);
    const owner = (await (await page.request.get(`/api/books/${id}`)).json()).owner.id;
    // Disposizione a griglia per questa prova (schede cliccabili, non le
    // copertine sullo scaffale o la vetrina scelte da chi cura la libreria)
    await page.route(`**/api/users/${owner}/library*`, async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      body.prefs.viewMode = 'grid';
      await route.fulfill({ response: res, json: body });
    });
    await page.goto(`/library.html?id=${owner}`);
    const card = page.locator(`a[data-lent][href="book-detail.html?id=${id}"]`);
    await card.click();
    // La pagina resta un attimo: l'etichetta pulsa, poi si apre il dettaglio
    await expect(card.locator('[data-lent-label]')).toHaveClass(/is-pulsing/);
    await page.waitForURL(new RegExp(`book-detail\\.html\\?id=${id}$`));
    await expect(page.locator('#lent-badge')).toHaveClass(/is-nudging/);
    await expect(page.locator('#watch-box')).toHaveClass(/is-glowing/);
  });

  test('home da ospite: anche i libri in evidenza in prestito rispondono al clic', async ({
    page,
  }) => {
    // Il primo libro in evidenza risulta in prestito (risposta ritoccata)
    await page.route('**/api/stats/featured*', async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      body.data[0].available = false;
      await route.fulfill({ response: res, json: body });
    });
    await page.goto('/index.html');
    const lent = page.locator('#featured-books a[data-lent]').first();
    await expect(lent.locator('[data-lent-label]')).toHaveText('in prestito');
    const href = await lent.getAttribute('href');
    // Con «riduci il movimento» (impostazione dei test) il link si apre subito
    await lent.click();
    await page.waitForURL((url) => url.href.endsWith(href));
    // Il dettaglio usa (e toglie) il segno lasciato dal clic sulla scheda
    await expect.poll(() => page.evaluate(() => sessionStorage.getItem('lb_lent_card'))).toBeNull();
  });
});

test.describe('pagina del volume: copertina che si apre e piccole animazioni', () => {
  test('la copertina si apre come un libro e mostra la nota; il cuore lancia i cuori', async ({
    page,
  }) => {
    await page.goto('/book-detail.html?id=1');
    const toggle = page.locator('#book-open-toggle');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    // Nessuna scritta sotto la copertina: il pulsante c'e' per la tastiera
    // ma non si vede senza focus
    expect((await toggle.boundingBox()).width).toBeLessThanOrEqual(1);
    await expect(page.locator('.book-status--ok')).toHaveText('Disponibile');
    // Clic sulla copertina
    await page.locator('#book-open-lid').click();
    await expect(page.locator('#book-open')).toHaveClass(/is-open/);
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toHaveText(/Chiudi il volume/);
    await expect(page.locator('#book-open-page')).toContainText('Nota di chi presta');
    await expect(page.locator('#book-open-page')).toContainText('Stato della copia');
    // Si richiude dalla tastiera, con il pulsante sotto la copertina
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('#book-open')).not.toHaveClass(/is-open/);
    await expect(toggle).toHaveText(/Apri il volume/);

    // Le animazioni decorative partono solo senza «riduci il movimento»
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await loginWithForm(page, 'l.esposito@mail.it', 'Lookup2026!', '/book-detail.html?id=1');
    await page.waitForURL(/\/book-detail\.html\?id=1$/);
    try {
      await page.locator('#like-btn').click();
      await expect(page.locator('#like-btn')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('#like-btn .heart-burst').first()).toBeAttached();
    } finally {
      await page.request.delete('/api/books/1/like');
    }
  });
});

test.describe('segnalazione di un contenuto illegale (Reg. UE 2022/2065)', () => {
  test('da ospite dalla scheda del volume, poi la decisione in amministrazione', async ({
    page,
    browser,
  }) => {
    await page.goto('/book-detail.html?id=1');
    const link = page.locator('.site-footer a', { hasText: 'Segnala un contenuto illegale' });
    await expect(link).toHaveAttribute('href', /segnala\.html\?url=.*book-detail\.html/);
    await link.click();
    await expect(page.locator('#dsa-url')).toHaveValue(/\/book-detail\.html\?id=1$/);

    // Senza nome ed email non parte, tranne per gli abusi su minori
    await page.locator('#dsa-category').selectOption('copyright');
    const explanation = `Prova e2e ${Date.now()}: la descrizione copia un testo protetto.`;
    await page.locator('#dsa-explanation').fill(explanation);
    await page.locator('#dsa-good-faith').check();
    await page.locator('#dsa-submit').click();
    await expect(page.locator('#dsa-error')).toBeVisible();
    await expect(page.locator('#dsa-name')).toBeFocused();

    await page.locator('#dsa-name').fill('Persona di prova');
    await page.locator('#dsa-email').fill('prova.segnalazione@example.com');
    await page.locator('#dsa-submit').click();
    await expect(page.locator('#dsa-done')).toContainText('Segnalazione ricevuta');
    await expect(page.locator('#dsa-form')).toBeHidden();

    // L'amministrazione la trova nella scheda e registra l'esito
    const ctx = await browser.newContext({ storageState: ADMIN_STATE });
    const admin = await ctx.newPage();
    try {
      await admin.goto('/admin.html#dsa');
      const card = admin.locator('#dsa-list .report-card', { hasText: explanation });
      await expect(card).toBeVisible();
      await card.locator('textarea').fill('Nessuna violazione: testo scritto da chi presta.');
      await card.getByRole('button', { name: 'Nessuna violazione' }).click();
      await expect(card).toBeHidden();
      await admin.locator('#dsa-state').selectOption('rejected');
      await expect(admin.locator('#dsa-list .report-card', { hasText: explanation })).toContainText(
        'Nessuna violazione: testo scritto da chi presta.'
      );
    } finally {
      await ctx.close();
    }
  });

  test('statistiche: sezione dei destinatari attivi', async ({ page }) => {
    await page.goto('/stats.html');
    await expect(page.locator('#destinatari-attivi')).toBeVisible();
    await expect(page.locator('#active-recipients')).toContainText(
      /account attivi|destinatari attivi/
    );
  });
});

test.describe('prestiti: chi ha chiesto o prestato il volume', () => {
  test('la foto del profilo resta un piccolo cerchio accanto al nome', async ({ page }) => {
    await loginWithForm(page, 'demo.prestiti@lookup.test', 'Lookup2026!', '/loans.html');
    await page.locator('[data-open-loan]').first().click();
    const lender = page.locator('.loan-card__lender').first();
    await expect(lender).toContainText(/Richiesto da|Prestato da/);
    const avatar = lender.locator('.loan-card__lender-avatar');
    const box = await avatar.boundingBox();
    expect(box.width).toBeLessThanOrEqual(26);
    expect(box.height).toBeLessThanOrEqual(26);
    // Anche una foto vera non esce dal cerchio
    const img = avatar.locator('img');
    if (await img.count()) {
      const imgBox = await img.boundingBox();
      expect(imgBox.width).toBeLessThanOrEqual(26);
    }
    await expect(avatar).toHaveCSS('border-radius', '50%');
    await expect(avatar).toHaveCSS('overflow', 'hidden');
  });
});

test.describe('preferiti: indice e aggiornamenti a gruppi', () => {
  test('indice delle tre parti, «Carica altri aggiornamenti», vecchio indirizzo', async ({
    page,
  }) => {
    await loginWithForm(page, 'demo.lettrice@lookup.test', 'Lookup2026!', '/index.html');
    // Volumi in ritardo: la parte scelta dall'indice deve restare in vista
    // anche quando sopra compaiono i volumi (verify del 13 dic)
    await page.route('**/api/books?*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      await route.continue();
    });
    await page.goto('/favorites.html');
    const toc = page.locator('.favorites-toc');
    await expect(toc.locator('a')).toHaveText([
      /Volumi preferiti/,
      /Novità da chi segui/,
      /Aggiornamenti/,
    ]);
    await toc.locator('a[href="#aggiornamenti"]').click();
    await expect(page).toHaveURL(/#aggiornamenti$/);
    await expect(page.locator('#liked-books')).not.toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('#follow-feed')).not.toHaveAttribute('aria-busy', 'true');
    await expect(page.locator('#updates-title')).toBeInViewport();
    await page.unroute('**/api/books?*');
    await expect(toc.locator('a[href="#aggiornamenti"]')).toHaveAttribute(
      'aria-current',
      'location'
    );

    // Dieci aggiornamenti alla volta
    const posts = page.locator('#recent-updates-feed .post-card');
    await expect(posts).toHaveCount(10);
    const more = page.locator('#updates-more');
    await expect(more).toBeVisible();
    await more.click();
    await expect(page.locator('#updates-more-status')).toHaveText(/aggiorna?ment[oi] in più/);
    const after = await posts.count();
    expect(after).toBeGreaterThan(10);
    const ids = await posts.evaluateAll((els) => els.map((el) => el.dataset.postId || el.id));
    expect(new Set(ids).size).toBe(ids.length);
    // Finiti gli aggiornamenti il pulsante sparisce
    for (let i = 0; i < 20 && (await more.isVisible()); i++) {
      const before = await posts.count();
      await more.click();
      await expect(posts).not.toHaveCount(before);
    }
    await expect(more).toBeHidden();

    // Il vecchio indirizzo porta alla pagina nuova
    await page.goto('/preferiti.html');
    await expect(page).toHaveURL(/\/favorites\.html$/);
  });
});
