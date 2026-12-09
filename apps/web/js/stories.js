// =============================================================================
// apps/web/js/stories.js — Storie delle librerie vicine (Home da autenticati)
// =============================================================================
// Una fila di cerchi, uno per libreria vicina: l'anello e' colorato se dopo
// l'ultima visita la libreria ha aggiunto un volume o un suo volume e' tornato
// disponibile, grigio altrimenti. Premendo un cerchio si apre la storia a
// tutto schermo: una schermata per ogni novita' (avanza da sola, si puo'
// fermare) e alla fine l'invito a sfogliare tutta la libreria. Aprire la
// storia la segna come vista sul server (POST /api/stories/:id/seen).
//
// USO: window.LB_STORIES.mount(container, stories, { onSeen })
//      stories = data di GET /api/stories
// =============================================================================

const SLIDE_MS = 6000;

const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );

const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function distanceLabel(km) {
  if (km == null) return '';
  return window.UI.formatDistance(km * 1000);
}

/** Copertina della libreria (stesso disegno e colore della scheda) */
function libraryArt(lib, extraClass = '') {
  const { themeClass, design } = window.LB_UI.libraryCoverData(lib, { theme: lib.theme });
  return `<span class="story-art ${themeClass} ${extraClass}" aria-hidden="true">
      <svg viewBox="0 0 200 140" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg">${design.render()}</svg>
    </span>`;
}

/** «2 giorni fa», «ieri», «oggi» */
function whenLabel(iso) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
  if (days <= 0) return 'oggi';
  if (days === 1) return 'ieri';
  return `${days} giorni fa`;
}

function badgeFor(story) {
  const n = story.news.length;
  if (!n) return '';
  if (story.news.every((x) => x.kind === 'back')) {
    return '<span class="story__badge story__badge--back" aria-hidden="true">di nuovo qui</span>';
  }
  return `<span class="story__badge" aria-hidden="true">${n === 1 ? 'nuovo' : `${n} novità`}</span>`;
}

/** Testo per i lettori di schermo dopo nome e distanza visibili */
function storyExtra(story) {
  const n = story.news.length;
  const news = n ? `, ${n === 1 ? '1 novità' : `${n} novità`}` : '';
  return `${news}, apri la storia`;
}

const state = { stories: [], seen: new Set(), opts: {}, container: null };

function hasNews(story) {
  return story.news.length > 0 && !state.seen.has(story.library.id);
}

function renderRow() {
  state.container.innerHTML = state.stories
    .map((s) => {
      const l = s.library;
      const news = hasNews(s);
      return `<li class="story">
        <button type="button" class="story__btn" data-story="${esc(l.id)}">
          <span class="story__ring${news ? ' story__ring--news' : ''}">${libraryArt(l)}</span>
          ${news ? badgeFor(s) : ''}
          <span class="story__name">${esc(l.displayName)}</span>
          <span class="story__dist">${esc(distanceLabel(l.distanceKm))}</span>
          <span class="sr-only">${esc(news ? storyExtra(s) : ', apri la storia')}</span>
        </button>
      </li>`;
    })
    .join('');
}

// -----------------------------------------------------------------------------
// Visore a tutto schermo
// -----------------------------------------------------------------------------

const viewer = {
  dialog: null,
  story: null,
  step: 0,
  timer: null,
  paused: false,
  held: false,
  startedAt: 0,
  remaining: 0,
  lastOpened: null,
};

const ACTIONS = '.story-slide__actions, .story-slide__shelf, .story-head';

function slidesOf(story) {
  return [...story.news.map((n) => ({ type: 'book', ...n })), { type: 'invite' }];
}

function bookCover(book, cls = '') {
  const gradient = window.LB_UI.bookCoverGradient(book);
  const img = window.UI.bookCoverImg(book, { size: 'medium', lazy: false });
  return `<div class="book-card__cover book-card__cover--placeholder ${cls}" style="background: ${gradient};">
      ${img}<span class="book-card__cover-title">${esc(book.title)}</span>
    </div>`;
}

function slideHtml(story, slide) {
  const l = story.library;
  if (slide.type === 'book') {
    const b = slide.book;
    const back = slide.kind === 'back';
    return `<div class="story-slide story-slide--book">
        <span class="story-slide__kind${back ? ' story-slide__kind--back' : ''}">${back ? 'Di nuovo disponibile' : 'Nuovo arrivo'}</span>
        <a class="story-slide__cover" href="book-detail.html?id=${b.id}" tabindex="-1" aria-hidden="true">${bookCover(b)}</a>
        <h2 class="story-slide__title" id="story-title">${esc(b.title)}</h2>
        <p class="story-slide__author">${esc(b.author)}</p>
        <p class="story-slide__when">${esc(whenLabel(slide.at))}</p>
        <div class="story-slide__actions">
          <a class="story-action story-action--main" href="book-detail.html?id=${b.id}">Apri il volume</a>
          <button type="button" class="story-action" data-like="${b.id}" aria-pressed="${!!b.likedByMe}">
            <span aria-hidden="true">${b.likedByMe ? '♥' : '♡'}</span> Mi piace
          </button>
        </div>
      </div>`;
  }
  const books = story.preview;
  const count = l.availableCount;
  return `<div class="story-slide story-slide--invite">
      <h2 class="story-slide__invite" id="story-title">Dai un'occhiata a tutta la libreria</h2>
      ${l.bio ? `<p class="story-slide__bio">${esc(l.bio)}</p>` : ''}
      <p class="story-slide__count">${count} ${count === 1 ? 'volume disponibile' : 'volumi disponibili'}${
        l.distanceKm != null ? ` · ${esc(distanceLabel(l.distanceKm))} da te` : ''
      }</p>
      ${
        books.length
          ? `<ul class="story-slide__shelf">${books
              .map(
                (b) =>
                  `<li><a href="book-detail.html?id=${b.id}" aria-label="${esc(b.title)}, di ${esc(b.author)}">${bookCover(b)}</a></li>`
              )
              .join('')}</ul>`
          : ''
      }
      <div class="story-slide__actions">
        <a class="story-action story-action--main" href="library.html?id=${encodeURIComponent(l.id)}">Sfoglia la libreria</a>
        <button type="button" class="story-action" data-follow="${esc(l.id)}" aria-pressed="${story.isFollowing}">
          ${story.isFollowing ? 'Segui già' : 'Segui'}
        </button>
      </div>
    </div>`;
}

function ensureDialog() {
  if (viewer.dialog) return viewer.dialog;
  const d = document.createElement('dialog');
  d.className = 'story-viewer';
  d.setAttribute('aria-labelledby', 'story-lib');
  d.setAttribute('aria-describedby', 'story-title');
  document.body.append(d);
  d.addEventListener('close', onClose);
  d.addEventListener('cancel', () => stopTimer());
  d.addEventListener('click', onViewerClick);
  d.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') move(1);
    else if (e.key === 'ArrowLeft') move(-1);
  });
  // Ferma l'avanzamento mentre il puntatore o il fuoco sono sui pulsanti
  d.addEventListener('pointerover', (e) => {
    if (e.target.closest(ACTIONS)) hold(true);
  });
  d.addEventListener('pointerout', (e) => {
    if (!e.relatedTarget?.closest?.(ACTIONS)) hold(false);
  });
  d.addEventListener('focusin', (e) => hold(!!e.target.closest(ACTIONS)));
  viewer.dialog = d;
  return d;
}

function render() {
  const s = viewer.story;
  const l = s.library;
  const slides = slidesOf(s);
  const slide = slides[viewer.step];
  const auto = slide.type === 'book' && !reduceMotion();
  const bars = slides
    .map((_, i) => {
      const cls = i < viewer.step ? ' is-done' : i === viewer.step ? ' is-now' : '';
      return `<span class="story-bars__bar${cls}"><i${
        i === viewer.step && auto ? ` style="animation-duration:${SLIDE_MS}ms"` : ''
      }></i></span>`;
    })
    .join('');
  viewer.dialog.innerHTML = `
    <div class="story-frame${viewer.paused ? ' is-paused' : ''}">
      <div class="story-frame__bg">${libraryArt(l)}</div>
      <div class="story-bars" aria-hidden="true">${bars}</div>
      <header class="story-head">
        ${libraryArt(l, 'story-head__art')}
        <div class="story-head__text">
          <span class="story-head__name" id="story-lib">${esc(l.displayName)}</span>
          <span class="story-head__meta">${esc(l.accountType === 'organization' ? window.LB_UI.orgCategoryLabel(l.orgCategory) : 'Libreria personale')}${
            l.distanceKm != null ? ` · ${esc(distanceLabel(l.distanceKm))}` : ''
          }</span>
        </div>
        ${
          auto
            ? `<button type="button" class="story-head__btn" data-act="pause" aria-label="${viewer.paused ? 'Riprendi' : 'Metti in pausa'}">${viewer.paused ? '▶' : '❚❚'}</button>`
            : ''
        }
        <button type="button" class="story-head__btn" data-act="close" aria-label="Chiudi la storia">×</button>
      </header>
      <p class="sr-only" aria-live="polite">${viewer.step + 1} di ${slides.length}</p>
      <button type="button" class="story-tap story-tap--prev" data-act="prev" tabindex="-1" aria-hidden="true"${viewer.step === 0 ? ' disabled' : ''}></button>
      <button type="button" class="story-tap story-tap--next" data-act="next" tabindex="-1" aria-hidden="true"></button>
      ${slideHtml(s, slide)}
    </div>
    <button type="button" class="story-arrow story-arrow--prev" data-act="prev" aria-label="Indietro"${viewer.step === 0 ? ' disabled' : ''}>‹</button>
    <button type="button" class="story-arrow story-arrow--next" data-act="next" aria-label="Avanti">›</button>`;
  startTimer(auto);
}

function startTimer(auto) {
  stopTimer();
  viewer.held = false;
  viewer.remaining = auto ? SLIDE_MS : 0;
  if (auto && !viewer.paused) resumeTimer();
}

function resumeTimer() {
  viewer.startedAt = Date.now();
  viewer.timer = setTimeout(() => move(1), viewer.remaining);
}

function stopTimer() {
  clearTimeout(viewer.timer);
  viewer.timer = null;
}

/** Pausa temporanea (puntatore o fuoco sui pulsanti), senza cambiare la scelta */
function hold(on) {
  const frame = viewer.dialog?.querySelector('.story-frame');
  if (!frame || viewer.paused || !viewer.remaining || viewer.held === on) return;
  viewer.held = on;
  frame.classList.toggle('is-held', on);
  if (on) {
    stopTimer();
    viewer.remaining = Math.max(0, viewer.remaining - (Date.now() - viewer.startedAt));
  } else {
    resumeTimer();
  }
}

function move(delta) {
  const slides = slidesOf(viewer.story);
  const next = viewer.step + delta;
  if (next < 0) return;
  if (next >= slides.length) {
    // Finita una storia, la successiva con novita' (come nelle app di storie)
    const i = state.stories.indexOf(viewer.story);
    const following = state.stories.slice(i + 1).find(hasNews);
    if (following) openStory(following.library.id);
    else viewer.dialog.close();
    return;
  }
  viewer.step = next;
  render();
  // Il fuoco resta sulla freccia usata (la DOM della storia e' rifatta)
  const arrow =
    (delta < 0 && viewer.dialog.querySelector('.story-arrow--prev:not(:disabled)')) ||
    viewer.dialog.querySelector('.story-arrow--next');
  arrow?.focus({ preventScroll: true });
}

async function toggleLike(btn) {
  const id = btn.dataset.like;
  const on = btn.getAttribute('aria-pressed') !== 'true';
  btn.disabled = true;
  try {
    await (on ? window.LB_API.books.like(id) : window.LB_API.books.unlike(id));
    btn.setAttribute('aria-pressed', String(on));
    btn.querySelector('span').textContent = on ? '♥' : '♡';
    for (const s of state.stories) {
      for (const b of [...s.news.map((n) => n.book), ...s.preview]) {
        if (String(b.id) === id) b.likedByMe = on;
      }
    }
  } catch (err) {
    window.UI.toast(err.message || 'Operazione non riuscita. Riprova.', 'error');
  } finally {
    btn.disabled = false;
  }
}

async function toggleFollow(btn) {
  const story = viewer.story;
  const on = !story.isFollowing;
  btn.disabled = true;
  try {
    await (on
      ? window.LB_API.users.follow(story.library.id)
      : window.LB_API.users.unfollow(story.library.id));
    story.isFollowing = on;
    btn.setAttribute('aria-pressed', String(on));
    btn.textContent = on ? 'Segui già' : 'Segui';
  } catch (err) {
    window.UI.toast(err.message || 'Operazione non riuscita. Riprova.', 'error');
  } finally {
    btn.disabled = false;
  }
}

function onViewerClick(e) {
  // Clic sullo sfondo scuro (fuori dalla storia): chiude
  if (e.target === viewer.dialog) {
    viewer.dialog.close();
    return;
  }
  const act = e.target.closest('[data-act]')?.dataset.act;
  if (act === 'close') viewer.dialog.close();
  else if (act === 'next') move(1);
  else if (act === 'prev') move(-1);
  else if (act === 'pause') {
    viewer.paused = !viewer.paused;
    render();
    viewer.dialog.querySelector('[data-act="pause"]')?.focus();
  }
  const like = e.target.closest('[data-like]');
  if (like) toggleLike(like);
  const follow = e.target.closest('[data-follow]');
  if (follow) toggleFollow(follow);
}

function onClose() {
  stopTimer();
  // L'anello torna grigio senza riordinare la fila sotto il dito
  renderRow();
  const back = state.container.querySelector(`[data-story="${CSS.escape(viewer.lastOpened)}"]`);
  back?.focus({ preventScroll: true });
}

function openStory(libraryId) {
  const story = state.stories.find((s) => s.library.id === libraryId);
  if (!story) return;
  const d = ensureDialog();
  const wasNew = hasNews(story);
  viewer.story = story;
  viewer.step = 0;
  viewer.paused = false;
  viewer.lastOpened = libraryId;
  state.seen.add(libraryId);
  if (wasNew) {
    window.LB_API.home
      .storySeen(libraryId)
      .then(() => state.opts.onSeen?.(libraryId))
      .catch(() => {
        /* resta da vedere: alla prossima apertura della Home l'anello e' ancora colorato */
      });
  }
  render();
  if (!d.open) d.showModal();
  d.querySelector('.story-arrow--next')?.focus({ preventScroll: true });
}

/**
 * Mostra la fila delle storie nel contenitore (un <ul>).
 * @param {HTMLElement} container
 * @param {object[]} stories data di GET /api/stories
 * @param {{ onSeen?: (libraryId: string) => void }} [opts]
 */
function mount(container, stories, opts = {}) {
  state.container = container;
  state.stories = stories;
  state.opts = opts;
  state.seen = new Set();
  renderRow();
  if (!container.dataset.storiesInit) {
    container.dataset.storiesInit = '1';
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-story]');
      if (btn) openStory(btn.dataset.story);
    });
  }
}

window.LB_STORIES = { mount, open: openStory };
