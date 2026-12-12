// =============================================================================
// apps/web/js/libraryCustomize.js — Pannello «Aspetto» della libreria
// =============================================================================
// Si apre sulla propria pagina della libreria e mostra ogni scelta dal vivo:
// sfondo della pagina (che decide anche il colore della copertina),
// disposizione e ordine dei volumi, icona del profilo, fino a tre volumi
// consigliati con una breve descrizione. «Salva» o un clic fuori dal
// pannello mandano tutto al server; «Annulla», × ed Esc tornano all'aspetto
// salvato. La foto del profilo («+» dopo le icone) si salva subito.
//
// Pannello in basso, non modale, con scelte grandi: la pagina sopra fa da
// anteprima mentre si sceglie. Senza volumi pubblicati la disposizione non
// si sceglie (non ci sarebbe niente da disporre).
// USO: window.LB_CUSTOMIZE.open({ user, prefs, picks, books, focus,
//                                 onPreview(state), onSaved(state),
//                                 onPhoto(user) })
//      state = { prefs: { background, viewMode, sortBy }, avatarIcon,
//                picks: [{ position, note, book }] }
// =============================================================================

const BACKGROUNDS = [
  ['carta', 'Carta', 'bordeaux e oro'],
  ['quaderno', 'Quaderno', 'bordeaux e oro'],
  ['legno', 'Legno', 'bordeaux scuro'],
  ['damasco', 'Damasco', 'bordeaux scuro'],
  ['mappa', 'Mappa', 'salvia e oro'],
  ['lino', 'Lino', 'salvia e oro'],
  ['notte', 'Notte', 'notturno'],
];
// Solo per gli enti
const ORG_BACKGROUNDS = [
  ['tufo', 'Tufo', 'bordeaux e oro'],
  ['marmo', 'Marmo', 'bordeaux e oro'],
  ['mattoni', 'Mattoni', 'bordeaux scuro'],
  ['intonaco', 'Intonaco', 'salvia e oro'],
];

const LAYOUTS = [
  ['grid', 'Griglia', 'copertine in colonne'],
  ['shelf', 'Scaffale', 'copertine su ripiani di legno'],
  ['showcase', 'Vetrina', 'il primo volume in grande'],
];
const ORG_LAYOUTS = [['catalog', 'Schedario', 'schede di catalogo']];

/** Sfondi e disposizioni disponibili: gli enti ne hanno di propri */
const backgroundsFor = (user) =>
  window.LB_UI.isOrganization(user) ? [...BACKGROUNDS, ...ORG_BACKGROUNDS] : BACKGROUNDS;
const layoutsFor = (user) =>
  window.LB_UI.isOrganization(user) ? [...LAYOUTS, ...ORG_LAYOUTS] : LAYOUTS;

const SORTS = [
  ['recent', 'Più recenti prima'],
  ['title', 'Titolo (A → Z)'],
  ['author', 'Autore (A → Z)'],
  ['year', 'Anno di pubblicazione'],
];

const MAX_PICKS = 3;
const NOTE_MAX = 160;

const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );

let dialog = null;
let ctx = null; // { opts, saved, state }

function radioGroup(name, items, checked, render) {
  return items
    .map(
      ([value, ...rest]) => `
      <label class="customize__choice customize__choice--${name}">
        <input type="radio" name="${name}" value="${esc(value)}"${value === checked ? ' checked' : ''} />
        ${render(value, ...rest)}
      </label>`
    )
    .join('');
}

function picksSlots(books, picks) {
  const slots = [];
  for (let i = 0; i < MAX_PICKS; i += 1) {
    const p = picks[i];
    const note = p?.note || '';
    slots.push(`
      <div class="customize__pick" data-slot="${i}">
        <label class="form__label" for="pick-book-${i}">${i + 1}° volume</label>
        <select class="form__select" id="pick-book-${i}" data-pick-book>
          <option value="">— nessuno —</option>
          ${books
            .map(
              (b) =>
                `<option value="${b.id}"${p?.book?.id === b.id ? ' selected' : ''}>${esc(b.title)} — ${esc(b.author)}</option>`
            )
            .join('')}
        </select>
        <label class="sr-only" for="pick-note-${i}">Due parole sul ${i + 1}° volume</label>
        <textarea class="form__textarea" id="pick-note-${i}" data-pick-note rows="2" maxlength="${NOTE_MAX}"
                  placeholder="Perché lo consigli, in due parole (facoltativo)"${p ? '' : ' disabled'}>${esc(note)}</textarea>
        <span class="form__help" data-pick-count aria-live="polite">${note.length}/${NOTE_MAX}</span>
      </div>`);
  }
  return slots.join('');
}

function build() {
  const { user, books } = ctx.opts;
  const s = ctx.state;
  const icons = [['', 'Iniziale'], ...window.LB_UI.profileIconsFor(user.accountType)];
  const letter = (user.displayName || '?').trim()[0].toUpperCase();
  const picker = window.LB_UI.isOrganization(user)
    ? user.displayName
    : user.displayName.split(' ')[0];
  dialog.innerHTML = `
    <form method="dialog" class="customize__form" novalidate>
      <header class="customize__head">
        <h2 id="customize-title">Aspetto della libreria</h2>
        <button type="button" class="customize__close" data-act="cancel" aria-label="Chiudi senza salvare">×</button>
      </header>
      <div class="customize__body">
        <p class="customize__lead">La pagina qui sopra è l'anteprima: scorrila per guardare. Le scelte diventano visibili agli altri quando salvi.</p>

        <fieldset class="customize__group" aria-describedby="bg-hint">
          <legend>Sfondo della pagina</legend>
          <div class="customize__swatches">
            ${radioGroup(
              'background',
              backgroundsFor(user),
              s.prefs.background,
              (value, label) => `
              <span class="customize__swatch lib-bg--${value}" aria-hidden="true"></span>
              <span class="customize__label">${esc(label)}</span>`
            )}
          </div>
          <p class="form__help" id="bg-hint"></p>
        </fieldset>

        <fieldset class="customize__group customize__group--layout"${books.length ? '' : ' disabled aria-describedby="layout-locked"'}>
          <legend>Disposizione dei volumi</legend>
          ${books.length ? '' : '<p class="customize__locked" id="layout-locked">Pubblica almeno un volume per personalizzare questo aspetto</p>'}
          <div class="customize__layouts">
            ${radioGroup(
              'viewMode',
              layoutsFor(user),
              s.prefs.viewMode,
              (value, label, desc) => `
              <span class="customize__layout-icon customize__layout-icon--${value}" aria-hidden="true"></span>
              <span class="customize__label">${esc(label)}</span>
              <span class="customize__desc">${esc(desc)}</span>`
            )}
          </div>
          <label class="form__label" for="customize-sort">Ordine dei volumi</label>
          <select class="form__select" id="customize-sort" name="sortBy">
            ${SORTS.map(([v, l]) => `<option value="${v}"${v === s.prefs.sortBy ? ' selected' : ''}>${l}</option>`).join('')}
          </select>
        </fieldset>

        <fieldset class="customize__group">
          <legend>Icona del profilo</legend>
          ${user.avatarUrl ? '<p class="form__help">Hai caricato una foto: si vede la foto. L\'icona compare se togli la foto (clic sull\'avatar della libreria).</p>' : ''}
          <div class="customize__icons">
            ${radioGroup(
              'avatarIcon',
              icons,
              s.avatarIcon || '',
              (value, label) => `
              <span class="customize__icon cover--${esc(window.LB_UI.themeOfBackground(s.prefs.background))}" aria-hidden="true">${
                value ? window.LB_UI.profileIconSvg(value, user.accountType) : esc(letter)
              }</span>
              <span class="customize__label">${esc(label)}</span>`
            )}
            <button type="button" class="customize__photo" data-act="photo">
              <span class="customize__photo-plus" aria-hidden="true">${user.avatarUrl ? `<img src="${esc(user.avatarUrl)}" alt="">` : '+'}</span>
              <span class="customize__label">${user.avatarUrl ? 'Cambia foto' : 'La tua foto'}</span>
            </button>
          </div>
        </fieldset>

        <fieldset class="customize__group" id="customize-picks">
          <legend>Consigliati da ${esc(picker)}</legend>
          ${
            books.length
              ? `<p class="form__help">Fino a tre dei tuoi volumi, con una breve descrizione (al massimo ${NOTE_MAX} caratteri).</p>
                 ${picksSlots(books, s.picks)}`
              : '<p class="form__help">Quando avrai pubblicato dei volumi potrai sceglierne fino a tre da consigliare.</p>'
          }
        </fieldset>
      </div>
      <footer class="customize__foot">
        <p class="customize__status" role="status" aria-live="polite"></p>
        <button type="button" class="btn btn--ghost" data-act="cancel">Annulla</button>
        <button type="submit" class="btn btn--primary" data-act="save">Salva</button>
      </footer>
    </form>`;
  syncPickOptions();
  updateHint();
}

function updateHint() {
  const bg = backgroundsFor(ctx.opts.user).find(([v]) => v === ctx.state.prefs.background);
  dialog.querySelector('#bg-hint').textContent = bg
    ? `Lo sfondo decide anche il colore della copertina della libreria: ${bg[2]}.`
    : '';
  const theme = window.LB_UI.themeOfBackground(ctx.state.prefs.background);
  dialog.querySelectorAll('.customize__icon').forEach((el) => {
    el.className = `customize__icon cover--${theme}`;
  });
}

/** Lo stesso volume non si sceglie due volte; la descrizione solo con un volume */
function syncPickOptions() {
  const selects = [...dialog.querySelectorAll('[data-pick-book]')];
  const chosen = selects.map((s) => s.value).filter(Boolean);
  selects.forEach((sel) => {
    [...sel.options].forEach((o) => {
      o.disabled = !!o.value && o.value !== sel.value && chosen.includes(o.value);
    });
    const note = sel.closest('.customize__pick').querySelector('[data-pick-note]');
    note.disabled = !sel.value;
  });
}

/** Stato dal modulo: preferenze, icona, consigliati (in ordine, senza vuoti) */
function readForm() {
  const f = dialog.querySelector('form');
  const books = new Map(ctx.opts.books.map((b) => [String(b.id), b]));
  const picks = [];
  dialog.querySelectorAll('.customize__pick').forEach((slot) => {
    const id = slot.querySelector('[data-pick-book]').value;
    if (!id || !books.has(id)) return;
    const note = slot.querySelector('[data-pick-note]').value.trim();
    picks.push({ position: picks.length + 1, note: note || null, book: books.get(id) });
  });
  return {
    prefs: {
      background: f.elements.background.value,
      viewMode: f.elements.viewMode.value,
      sortBy: f.elements.sortBy.value,
    },
    avatarIcon: f.elements.avatarIcon.value || null,
    picks,
  };
}

function onInput(e) {
  if (e.target.matches('[data-pick-note]')) {
    const counter = e.target.closest('.customize__pick').querySelector('[data-pick-count]');
    counter.textContent = `${e.target.value.length}/${NOTE_MAX}`;
  }
  if (e.target.matches('[data-pick-book]')) syncPickOptions();
  ctx.state = readForm();
  updateHint();
  ctx.opts.onPreview(ctx.state);
  dialog.querySelector('.customize__status').textContent =
    JSON.stringify(ctx.state) === JSON.stringify(ctx.saved) ? '' : 'Modifiche non salvate';
}

async function save() {
  const status = dialog.querySelector('.customize__status');
  const btn = dialog.querySelector('[data-act="save"]');
  const next = readForm();
  btn.disabled = true;
  status.textContent = 'Salvataggio…';
  try {
    const jobs = [
      window.LB_API.prefs.updateMe(next.prefs),
      window.LB_API.prefs.updatePicks(next.picks.map((p) => ({ bookId: p.book.id, note: p.note }))),
    ];
    if ((next.avatarIcon || null) !== (ctx.saved.avatarIcon || null)) {
      jobs.push(window.LB_API.users.updateMe({ avatarIcon: next.avatarIcon }));
    }
    await Promise.all(jobs);
    // Icona cambiata: anche il cerchio del profilo nella barra
    if ((next.avatarIcon || null) !== (ctx.saved.avatarIcon || null)) {
      await window.LB_UI.refreshCurrentUser();
      window.UI._refreshAvatar?.();
    }
  } catch (err) {
    btn.disabled = false;
    status.textContent = '';
    window.UI.toast(err.message || 'Salvataggio non riuscito. Riprova.', 'error');
    return false;
  }
  ctx.saved = next;
  ctx.opts.onSaved(next);
  ctx.closing = 'saved';
  dialog.close();
  window.UI.toast('Aspetto della libreria salvato: ora lo vedono tutti.', 'success');
  return true;
}

function ensureDialog() {
  if (dialog) return dialog;
  dialog = document.createElement('dialog');
  dialog.className = 'customize';
  dialog.setAttribute('aria-labelledby', 'customize-title');
  document.body.append(dialog);
  dialog.addEventListener('input', onInput);
  dialog.addEventListener('change', onInput);
  dialog.addEventListener('click', (e) => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'cancel') dialog.close();
    if (act === 'photo') choosePhoto();
  });
  dialog.addEventListener('submit', (e) => {
    e.preventDefault();
    save();
  });
  // Pannello non modale (la pagina resta da guardare): Esc lo chiude
  dialog.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      dialog.close();
    }
  });
  // Chiusura senza salvare (Annulla, ×, Esc): torna l'aspetto salvato
  dialog.addEventListener('close', () => {
    if (ctx.closing !== 'saved') ctx.opts.onPreview(ctx.saved);
    ctx.closing = null;
    document.body.classList.remove('has-aspect-editor');
    document.removeEventListener('click', onOutsideClick, true);
    ctx.opener?.focus({ preventScroll: true });
  });
  return dialog;
}

const changed = () => JSON.stringify(readForm()) !== JSON.stringify(ctx.saved);

/**
 * Clic fuori dal pannello: salva le modifiche (se ce ne sono) e chiude.
 * Un link della pagina si segue dopo il salvataggio; i pulsanti che
 * riaprono il pannello e i menu sopra la pagina non contano.
 */
async function onOutsideClick(e) {
  if (!dialog?.open || dialog.contains(e.target)) return;
  if (e.target.closest('[data-customize], .avatar-menu, .app-confirm, .toast-container, .toast'))
    return;
  const link = e.target.closest('a[href]');
  if (!changed()) {
    dialog.close();
    return;
  }
  if (link) e.preventDefault();
  const ok = await save();
  if (ok && link) location.href = link.href;
}

/** Foto del profilo dal «+»: si salva subito, poi si aggiornano pannello e pagina */
async function choosePhoto() {
  const photo = await window.UI.chooseAvatarPhoto();
  if (!photo) return;
  if (!(await window.UI.saveAvatarPhoto(photo, 'Foto profilo aggiornata.'))) return;
  const me = window.LB_UI.currentUser();
  ctx.opts.user = { ...ctx.opts.user, avatarUrl: me?.avatarUrl || photo };
  const state = readForm();
  ctx.state = state;
  build();
  // Il modulo ricostruito riparte dallo stato in corso
  ctx.opts.onPhoto?.(ctx.opts.user);
  ctx.opts.onPreview(state);
  dialog.querySelector('[data-act="photo"]')?.focus();
}

/**
 * Apre il pannello.
 * @param {{ user: object, prefs: object, picks: object[], books: object[],
 *   focus?: ''|'picks', onPreview: Function, onSaved: Function }} opts
 */
function open(opts) {
  ensureDialog();
  const saved = {
    prefs: {
      background: opts.prefs.background || 'carta',
      viewMode: layoutsFor(opts.user).some(([v]) => v === opts.prefs.viewMode)
        ? opts.prefs.viewMode
        : 'grid',
      sortBy: opts.prefs.sortBy || 'recent',
    },
    avatarIcon: opts.user.avatarIcon || null,
    picks: opts.picks.map((p) => ({ ...p })),
  };
  ctx = { opts, saved, state: saved, opener: document.activeElement, closing: null };
  build();
  // Pannello in basso, non modale: sopra resta la pagina come anteprima
  dialog.show();
  document.body.classList.add('has-aspect-editor');
  // Il clic che ha aperto il pannello e' gia' passato: da qui in poi un clic
  // fuori salva e chiude
  setTimeout(() => document.addEventListener('click', onOutsideClick, true));
  const target =
    opts.focus === 'picks'
      ? dialog.querySelector('#customize-picks select, #customize-picks')
      : dialog.querySelector('input[name="background"]:checked');
  target?.focus();
  if (opts.focus === 'picks') {
    dialog.querySelector('#customize-picks').scrollIntoView({ block: 'start' });
  }
}

window.LB_CUSTOMIZE = { open };
