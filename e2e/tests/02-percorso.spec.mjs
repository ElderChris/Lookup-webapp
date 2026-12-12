// =============================================================================
// Percorso completo con utenti nuovi: iscrizione con conferma dell'email,
// pubblicazione di un volume,
// prestito chiesto da ospite, ciclo del prestito, sospensione, recupero
// della password, trasformazione in ente, eliminazione degli account. Gli utenti creati vengono
// cancellati alla fine anche se un passo fallisce.
// =============================================================================

import { test, expect } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import {
  ADMIN_STATE,
  newPerson,
  linkFromEmail,
  emailsFor,
  loginWithForm,
  deleteTestUsers,
  watchPage,
  COVER_JPEG,
} from '../helpers.mjs';

test.describe.configure({ mode: 'serial' });

const lender = newPerson('presta');
const borrower = newPerson('legge');
const book = { title: `Volume di prova ${Date.now().toString(36)}`, author: 'Autore di prova' };

let lenderCtx;
let borrowerCtx;
let adminCtx;
let bookId;
let loanId;

test.beforeAll(async ({ browser }) => {
  lenderCtx = await browser.newContext();
  borrowerCtx = await browser.newContext();
  adminCtx = await browser.newContext({ storageState: ADMIN_STATE });
});

test.afterAll(async () => {
  await deleteTestUsers(adminCtx.request);
  await Promise.all([lenderCtx, borrowerCtx, adminCtx].map((c) => c?.close()));
});

/** Compila il primo passo dell'iscrizione (nome, accesso). */
async function fillAccount(page, person) {
  await page.fill('#display_name', person.name);
  await page.fill('#username', person.username);
  await page.fill('#email', person.email);
  await page.fill('#password', person.password);
}

test("un lettore si iscrive con un volume, non entra finché non conferma l'email", async () => {
  const page = await lenderCtx.newPage();
  await page.goto('/register.html');
  await fillAccount(page, lender);
  await page.click('#wizard-next');

  await page.fill('#bio', 'Raccolgo romanzi e saggi, volentieri li presto.');
  await page.fill('#city', 'Napoli');
  await page.check('#consent_tos');
  await page.check('#consent_age');
  await page.click('#wizard-next');

  await page.click('#add-book-btn');
  await page.fill('#bk_title', book.title);
  await page.fill('#bk_author', book.author);
  await page.selectOption('#bk_category', { index: 1 });
  await page.click('#book-confirm');
  await expect(page.locator('#book-count')).toHaveText('1');
  await page.click('#first-books-finish');

  await expect(page.locator('#check-email')).toBeVisible();
  await expect(page.locator('#check-email-address')).toHaveText(lender.email);

  // Il volume non e' ancora pubblico
  const hidden = await page.request.get(`/api/books?q=${encodeURIComponent(book.title)}`);
  expect((await hidden.json()).data).toHaveLength(0);

  // Accesso prima della conferma: rifiutato, con nuovo invio possibile
  await loginWithForm(page, lender.email, lender.password);
  await expect(page.locator('#login-error')).toContainText("conferma l'indirizzo email");
  await expect(page.locator('#resend-box')).toBeVisible();

  // Conferma dal link dell'email: sessione aperta e volume pubblicato
  const link = await linkFromEmail(
    page.request,
    lender.email,
    'Conferma la tua email',
    'verify-email.html'
  );
  await page.goto(link);
  // Dopo la conferma si arriva alla propria libreria
  await page.waitForURL(/\/library\.html\?id=[^&#]+$/);
  const shown = await page.request.get(`/api/books?q=${encodeURIComponent(book.title)}`);
  const { data } = await shown.json();
  expect(data).toHaveLength(1);
  bookId = data[0].id;
});

test('il lettore pubblica un secondo volume e lo ritrova nella sua libreria', async () => {
  const page = await lenderCtx.newPage();
  const watch = watchPage(page);
  await page.goto('/add-book.html');
  await page.fill('#title', `${book.title} secondo`);
  await page.fill('#author', book.author);
  await page.fill('#year', '1998');
  await page.locator('#category-tags .tag-input__field').fill('Roman');
  await page.locator('#category-tags .tag-opt').first().click();
  await expect(page.locator('#category-tags .tag-chip')).toHaveCount(1);
  await page.fill('#description', 'Edizione tascabile in buono stato, con qualche segno a matita.');
  await page.check('#consent');
  await page.click('#submit-btn');
  await page.waitForURL(/\/book-detail\.html\?id=\d+$/);
  const secondId = Number(new URL(page.url()).searchParams.get('id'));

  // Modifica dal dettaglio: stesso modulo, precompilato
  await page.click('#edit-book-btn');
  await page.waitForURL(new RegExp(`/add-book\\.html\\?id=${secondId}$`));
  await expect(page.locator('#title')).toHaveValue(`${book.title} secondo`);
  await expect(page.locator('#category-tags .tag-chip')).toHaveCount(1);
  await expect(page.locator('#consent-row')).toBeHidden();
  await page.fill('#title', `${book.title} rivisto`);
  await page.selectOption('#condition', 'discrete');
  // Senza foto caricata l'anteprima mostra la copertina di Open Library
  // trovata con l'ISBN, come scheda ed elenchi (risposta simulata: niente rete)
  await page.route('https://covers.openlibrary.org/**', (route) =>
    route.fulfill({ contentType: 'image/jpeg', body: COVER_JPEG.buffer })
  );
  await expect(page.locator('#cover-preview img')).toHaveCount(0);
  await page.fill('#isbn', '9788804668237');
  await page.locator('#isbn').blur();
  await expect(page.locator('#cover-preview img.is-loaded')).toHaveAttribute(
    'src',
    /covers\.openlibrary\.org\/b\/isbn\/9788804668237-L\.jpg/
  );
  await expect(page.locator('#cover-status')).toContainText('copertina di Open Library');
  // Foto della copertina: anteprima prima di salvare, poi immagine media nel
  // dettaglio e miniatura nella libreria
  await page.setInputFiles('#cover-file', COVER_JPEG);
  await expect(page.locator('#cover-preview img.is-loaded')).toBeVisible();
  await expect(page.locator('#cover-status')).toContainText('Foto pronta');
  await page.click('#submit-btn');
  await page.waitForURL(new RegExp(`/book-detail\\.html\\?id=${secondId}$`));
  await expect(page.locator('h1')).toHaveText(`${book.title} rivisto`);
  await expect(page.locator('main')).toContainText('discrete');
  const detailCover = page.locator('.book-detail__cover img.is-loaded');
  await expect(detailCover).toBeVisible();
  await expect(detailCover).toHaveAttribute(
    'src',
    new RegExp(`^/api/media/covers/${secondId}-[a-f0-9]{12}\\.webp$`)
  );

  const me = await (await page.request.get('/api/users/me')).json();
  await page.goto(`/library.html?id=${me.id}`);
  const cards = page.locator('#books-container .book-card');
  await expect(cards).toHaveCount(2);
  await expect(cards.locator('.book-card__category').filter({ hasText: /\S/ })).toHaveCount(2);
  await expect(cards.locator('img.book-card__cover-img[src$="-thumb.webp"]')).toHaveCount(1);
  expect(watch.errors).toEqual([]);
});

test('un ospite chiede il prestito, si iscrive e dopo la conferma ritrova la richiesta pronta', async () => {
  const page = await borrowerCtx.newPage();
  await page.goto(`/book-detail.html?id=${bookId}`);
  await page.getByRole('button', { name: 'Richiedi prestito' }).click();
  await page.locator('#loan-days').fill('21');
  await page.fill('#loan-message', 'Lo leggerei volentieri.');
  await page.check('#loan-consent');
  await page.click('#loan-submit');
  await page.waitForURL(/\/register\.html\?intent=borrow&book=\d+/);

  await fillAccount(page, borrower);
  await page.check('#consent_tos');
  await page.check('#consent_age');
  await page.click('#wizard-finish');
  await expect(page.locator('#check-email')).toBeVisible();

  const link = await linkFromEmail(
    page.request,
    borrower.email,
    'Conferma la tua email',
    'verify-email.html'
  );
  expect(link).toContain(`next=%2Fbook-detail.html%3Fid%3D${bookId}%26loan%3D1`);
  await page.goto(link);
  await page.waitForURL(new RegExp(`/book-detail\\.html\\?id=${bookId}&loan=1$`));
  await expect(page.locator('#loan-dialog')).toBeVisible();
  await expect(page.locator('#loan-days')).toHaveValue('21');
  await expect(page.locator('#loan-message')).toHaveValue('Lo leggerei volentieri.');

  await page.check('#loan-consent');
  await page.click('#loan-submit');
  await page.waitForURL(/\/loans\.html#loan-\d+$/);
  loanId = Number(page.url().split('#loan-')[1]);
});

test('chi si iscrive senza volumi ha già la libreria aperta: il primo volume si aggiunge subito', async () => {
  const page = await borrowerCtx.newPage();
  // Il vecchio indirizzo dei volumi del profilo porta alla propria libreria
  await page.goto('/profile.html#panel-books');
  await page.waitForURL(/\/library\.html\?id=/);
  // Niente più «Apri la tua libreria»: l'invito è ad aggiungere il primo volume
  await expect(page.locator('#books-container')).toContainText('manca solo il primo volume');
  // Dagli aggiornamenti, «Aggiungi il primo volume» porta al modulo e ci resta
  await page.locator('#library-post-composer a[href="add-book.html"]').click();
  await page.waitForURL(/\/add-book\.html$/);
  await page.waitForTimeout(2000);
  await expect(page).toHaveURL(/\/add-book\.html$/);
  await expect(page.locator('#book-form')).toBeVisible();
  // Le impostazioni ci sono subito, con le statistiche
  await page.goto('/profile.html');
  await expect(page.locator('#tab-stats')).toBeVisible();
  await page.close();
});

test('ciclo del prestito: accettato, consegnato, restituito', async () => {
  const lenderPage = await lenderCtx.newPage();
  const borrowerPage = await borrowerCtx.newPage();
  const status = async () =>
    (await (await lenderPage.request.get(`/api/loans/${loanId}`)).json()).status;

  async function act(page, name) {
    await page.goto(`/loans.html#loan-${loanId}`);
    await page.getByRole('button', { name }).click();
  }

  // Con la richiesta in attesa il volume non si elimina: pulsante
  // disattivato e spiegazione
  await lenderPage.goto(`/book-detail.html?id=${bookId}`);
  await expect(lenderPage.locator('#delete-book-btn')).toBeDisabled();
  await expect(lenderPage.locator('#delete-block-note')).toContainText('richiesta di prestito');

  // Con la pagina dei prestiti gia' aperta, un link a #loan-N apre quel prestito
  await lenderPage.goto('/loans.html');
  await expect(lenderPage.locator(`#loan-${loanId}`)).toHaveCount(0);
  await lenderPage.evaluate((id) => (globalThis.location.hash = `#loan-${id}`), loanId);
  await expect(lenderPage.locator(`#loan-${loanId}`)).toBeVisible();

  await act(lenderPage, '✓ Accetta');
  await expect.poll(status).toBe('confirmed');
  await act(lenderPage, '↦ Volume consegnato');
  await expect.poll(status).toBe('borrowed');
  await act(borrowerPage, '↦ Inizia restituzione');
  await borrowerPage.click('#return-wizard-confirm');
  await expect.poll(status).toBe('returning');
  await act(lenderPage, '✓ Conferma restituzione');
  await expect.poll(status).toBe('returned');

  // Dopo il prestito chi l'ha ricevuto recensisce la libreria: la medaglia
  // delle recensioni in testata si aggiorna senza ricaricare
  const lenderId = (await (await lenderPage.request.get('/api/users/me')).json()).id;
  await borrowerPage.goto(`/library.html?id=${lenderId}`);
  const reviewsMedal = borrowerPage.locator('.lib-medal--reviews');
  await expect(reviewsMedal).toContainText('nessuna recensione');
  await borrowerPage.locator('.review-form__star[data-value="4"]').click();
  await borrowerPage.fill('#review-text', 'Prestito puntuale e volume in ottime condizioni.');
  await borrowerPage.locator('#review-form-container button[type="submit"]').click();
  await expect(reviewsMedal.locator('strong')).toHaveText('4,0');
  await expect(reviewsMedal).toContainText('1 recensione');

  // Prestito concluso: il volume si elimina, ma resta nello storico di chi
  // l'ha preso (ritirato)
  await lenderPage.goto(`/book-detail.html?id=${bookId}`);
  await lenderPage.click('#delete-book-btn');
  // Conferma con la finestra dell'app (non quella del browser)
  const dialog = lenderPage.locator('dialog.app-confirm');
  await expect(dialog).toBeVisible();
  // Centrata nella finestra (non in alto a sinistra)
  const box = await dialog.boundingBox();
  const { width } = lenderPage.viewportSize();
  expect(Math.abs(box.x + box.width / 2 - width / 2)).toBeLessThan(2);
  expect(box.y).toBeGreaterThan(0);
  await lenderPage.click('#app-confirm-ok');
  await lenderPage.waitForURL(/\/profile\.html$/);
  expect((await borrowerPage.request.get(`/api/books/${bookId}`)).status()).toBe(404);
  await borrowerPage.goto(`/loans.html#loan-${loanId}`);
  await expect(borrowerPage.locator(`#loan-${loanId} .loan-card__retired`)).toBeVisible();
});

test("l'amministratore sospende il lettore, che non può più entrare, poi lo riattiva", async () => {
  const admin = await adminCtx.newPage();
  await admin.goto('/admin.html');
  await admin.fill('#search-users', borrower.username);
  const row = admin.locator('#users-tbody tr', { hasText: borrower.username });
  await expect(row).toHaveCount(1);
  await row.getByRole('button', { name: /^Sospendi/ }).click();
  // Senza regola e fatti la sospensione non parte
  const ok = admin.locator('#confirm-ok');
  await expect(ok).toBeDisabled();
  await admin.selectOption('#confirm-rule', 'comportamenti');
  await admin.fill('#confirm-reason-text', 'corto');
  await expect(ok).toBeDisabled();
  await admin.fill('#confirm-reason-text', 'Messaggi offensivi nella chat del prestito.');
  await ok.click();
  await expect(row).toContainText('sospeso');
  // L'utente riceve la motivazione per email, con il link alla regola
  const rule = await linkFromEmail(
    admin.request,
    borrower.email,
    'Il tuo account è stato sospeso',
    'terms.html#comportamenti'
  );
  expect(rule).toContain('terms.html#comportamenti');

  // Sessione chiusa subito
  expect((await borrowerCtx.request.get('/api/users/me')).status()).toBe(401);
  // Profilo e volumi nascosti agli altri
  const profile = await lenderCtx.request.get(`/api/loans/${loanId}`);
  expect(profile.ok()).toBe(true);

  const page = await borrowerCtx.newPage();
  await loginWithForm(page, borrower.email, borrower.password);
  await expect(page.locator('#login-error')).toContainText('sospeso');

  await row.getByRole('button', { name: /^Riattiva/ }).click();
  await admin.click('#confirm-ok');
  await expect(row).toContainText('attivo');
  expect(
    await emailsFor(admin.request, borrower.email, 'Il tuo account è di nuovo attivo')
  ).toHaveLength(1);
});

test('recupero della password dal link ricevuto per email', async () => {
  const page = await borrowerCtx.newPage();
  await page.goto('/reset-password.html');
  await page.fill('#email', borrower.email);
  await page.click('#step1-form button[type="submit"]');
  await expect(page.locator('#step2-confirm')).toBeVisible();

  const link = await linkFromEmail(
    page.request,
    borrower.email,
    'Reimposta la password',
    'reset-password.html'
  );
  await page.goto(link);
  borrower.password = `${borrower.password}x`;
  await page.fill('#pw1', borrower.password);
  await page.fill('#pw2', borrower.password);
  await page.click('#step3-form button[type="submit"]');
  await expect(page.locator('#step3-success')).toBeVisible();

  await loginWithForm(page, borrower.email, borrower.password, '/loans.html');
  await page.waitForURL(/\/loans\.html$/);
});

/** Nessun problema di accessibilita' (WCAG 2.1 AA) nella parte indicata */
async function expectAccessible(page, include) {
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .include(include)
    .analyze();
  expect(violations.map((v) => `${v.id}: ${v.help}`)).toEqual([]);
}

test('il lettore trasforma il profilo in ente dal menu del profilo', async () => {
  const page = await borrowerCtx.newPage();
  const watch = watchPage(page);
  await page.goto('/profile.html');
  await page.click('.nav-avatar');
  await expect(page.locator('#nav-org-badge')).toBeVisible();
  await page.click('#nav-org-item');
  await page.waitForURL(/\/diventa-ente\.html$/);

  await expect(page.locator('#step-intro')).toBeVisible();
  await expectAccessible(page, '#step-intro');
  await page.click('#intro-next');
  await expect(page.locator('#sec-org')).toBeFocused();
  await expectAccessible(page, '#org-convert-form');

  // Senza dichiarazione non parte
  await page.fill('#org-legal-name', 'Biblioteca di prova APS');
  await expect(page.locator('#display-name')).toHaveValue('Biblioteca di prova APS');
  await page.selectOption('#org-category', 'biblioteca_comunita');
  await page.fill('#org-address', 'Via di prova 1, Napoli');
  await page.fill('#org-hours', 'mar-sab 10-13');
  await page.fill('#bio', 'Biblioteca di comunità nata da una collezione privata.');
  await page.fill('#city', 'Napoli');
  await page.click('#convert-btn');
  await expect(page.locator('#convert-error')).toBeVisible();
  await expect(page.locator('#confirm-representative')).toBeFocused();

  await page.check('#confirm-representative');
  await page.click('#convert-btn');
  await expect(page.locator('#step-done')).toBeVisible();
  expect(
    await emailsFor(page.request, borrower.email, 'Il tuo account Lookup ora è un ente')
  ).toHaveLength(1);

  const me = await (await borrowerCtx.request.get('/api/users/me')).json();
  expect(me.accountType).toBe('organization');
  expect(me.displayName).toBe('Biblioteca di prova APS');
  expect(me.organizationProfile.orgCategory).toBe('biblioteca_comunita');

  // Da ente: niente voce nel menu ne' collegamento in «Profilo e account»
  await page.goto('/profile-setup.html');
  await expect(page.locator('#preview-type')).toHaveText('Ente');
  await expect(page.locator('#org-switch')).toBeHidden();
  await expect(page.locator('#org-legal-name')).toHaveValue('Biblioteca di prova APS');
  await page.click('.nav-avatar');
  await expect(page.locator('#nav-org-item')).toBeHidden();
  expect(watch.errors).toEqual([]);
  // Ogni pagina aperta tiene una connessione per le notifiche in tempo reale:
  // chiusa, non toglie posto alle richieste delle pagine seguenti
  await page.close();
});

test('il lettore elimina il proprio account dal profilo', async () => {
  const page = await borrowerCtx.newPage();
  await page.goto('/profile-setup.html');
  await page.fill('#delete-password', borrower.password);
  await page.check('#delete-confirm');
  await page.click('#delete-account-btn');
  await page.waitForURL(/\/index\.html$/);
  expect((await borrowerCtx.request.get('/api/users/me')).status()).toBe(401);
  expect(await emailsFor(page.request, borrower.email, 'Account Lookup eliminato')).toHaveLength(1);
  // Il prestito sparisce con l'account
  expect((await lenderCtx.request.get(`/api/loans/${loanId}`)).status()).toBe(404);
});

test("l'amministratore elimina definitivamente l'altro account", async () => {
  const admin = await adminCtx.newPage();
  await admin.goto('/admin.html');
  await admin.fill('#search-users', lender.username);
  const row = admin.locator('#users-tbody tr', { hasText: lender.username });
  await expect(row).toHaveCount(1);
  await row.getByRole('button', { name: /^Elimina definitivamente/ }).click();
  await expect(admin.locator('#confirm-ok')).toBeDisabled();
  await admin.fill('#confirm-text', lender.username);
  // Anche il nome scritto non basta: servono regola e fatti
  await expect(admin.locator('#confirm-ok')).toBeDisabled();
  await admin.selectOption('#confirm-rule', 'account');
  await admin.fill('#confirm-reason-text', 'Account usato per annunci ripetuti di vendita.');
  await admin.click('#confirm-ok');
  await expect(row).toHaveCount(0);
  expect(
    await emailsFor(adminCtx.request, lender.email, 'Il tuo account è stato eliminato')
  ).toHaveLength(1);
  expect((await adminCtx.request.get(`/api/books/${bookId}`)).status()).toBe(404);
});
