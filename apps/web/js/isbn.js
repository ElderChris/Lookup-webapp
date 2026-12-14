// =============================================================================
// apps/web/js/isbn.js — ISBN: lettura del codice a barre e dati del volume
// =============================================================================
// Usato da «Pubblica un volume» e dai primi libri dell'iscrizione
// (window.LB_ISBN).
//
// - normalize(text): ISBN a 13 cifre (verificato) o null
// - lookup(isbn): GET /api/isbn/:isbn (Open Library, Google Books dal server)
// - scan(): apre la fotocamera e torna l'ISBN letto (o null). Usa il
//   BarcodeDetector del browser se legge gli EAN-13 (Chrome su Android);
//   altrimenti (iPhone, Firefox, computer) ZXing in WebAssembly, servito dal
//   sito (vendor/) e caricato solo quando serve. Le immagini della
//   fotocamera restano nel browser: non vengono inviate a nessuno.
// - mark(input, field, opts): segna il campo come trovato, da controllare o
//   da inserire, con la nota sotto; il segno sparisce quando lo si modifica.
// =============================================================================

import { books } from './api/endpoints/books.js';

const POLYFILL = 'vendor/barcode-detector-3.2.5/ponyfill.js';
const WASM = 'vendor/zxing-wasm-3.1.8/zxing_reader.wasm';

// -----------------------------------------------------------------------------
// ISBN
// -----------------------------------------------------------------------------

function check13(twelve) {
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(twelve[i]) * (i % 2 ? 3 : 1);
  return String((10 - (sum % 10)) % 10);
}

function check10(nine) {
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += Number(nine[i]) * (10 - i);
  const d = (11 - (sum % 11)) % 11;
  return d === 10 ? 'X' : String(d);
}

/** ISBN a 13 cifre (con la cifra di controllo giusta) o null */
export function normalize(text) {
  const s = String(text ?? '')
    .replace(/[\s-]/g, '')
    .toUpperCase();
  if (/^97[89]\d{10}$/.test(s)) return check13(s.slice(0, 12)) === s[12] ? s : null;
  if (/^\d{9}[\dX]$/.test(s)) {
    if (check10(s.slice(0, 9)) !== s[9]) return null;
    const twelve = `978${s.slice(0, 9)}`;
    return twelve + check13(twelve);
  }
  return null;
}

/** Dati del volume dal server: { isbn, sources, fields } */
export function lookup(isbn) {
  return books.lookupIsbn(isbn);
}

// -----------------------------------------------------------------------------
// Lettura del codice a barre
// -----------------------------------------------------------------------------

/** La pagina puo' usare la fotocamera (serve https o localhost) */
export function canScan() {
  return Boolean(window.isSecureContext && navigator.mediaDevices?.getUserMedia);
}

let detectorPromise = null;

function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = new URL(src, document.baseURI).href;
    s.onload = resolve;
    s.onerror = () => reject(new Error(`Caricamento non riuscito: ${src}`));
    document.head.appendChild(s);
  });
}

/** Lettore di EAN-13: quello del browser o ZXing (WebAssembly del sito) */
export function getDetector() {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      if ('BarcodeDetector' in window) {
        try {
          const formats = await window.BarcodeDetector.getSupportedFormats();
          if (formats.includes('ean_13'))
            return new window.BarcodeDetector({ formats: ['ean_13'] });
        } catch (_) {
          /* si usa ZXing */
        }
      }
      await loadScript(POLYFILL);
      const api = window.BarcodeDetectionAPI;
      const wasmUrl = new URL(WASM, document.baseURI).href;
      api.prepareZXingModule({
        overrides: {
          locateFile: (path, prefix) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
        },
        fireImmediately: true,
      });
      return new api.BarcodeDetector({ formats: ['ean_13'] });
    })().catch((err) => {
      detectorPromise = null;
      throw err;
    });
  }
  return detectorPromise;
}

/** ISBN letto in un'immagine, un canvas o un video (null se non c'e') */
export async function detectIsbn(source) {
  const detector = await getDetector();
  const codes = await detector.detect(source);
  for (const c of codes) {
    const isbn = /^97[89]\d{10}$/.test(c.rawValue) ? normalize(c.rawValue) : null;
    if (isbn) return isbn;
  }
  return null;
}

const SCAN_MESSAGES = {
  NotAllowedError:
    "Non c'è il permesso di usare la fotocamera: consentilo dalle impostazioni del browser, oppure scrivi l'ISBN.",
  NotFoundError: "Nessuna fotocamera trovata: scrivi l'ISBN a mano.",
  NotReadableError:
    "La fotocamera è usata da un'altra app: chiudila e riprova, oppure scrivi l'ISBN.",
  insecure:
    "La fotocamera si può usare solo su una connessione sicura (https): scrivi l'ISBN a mano.",
  detector: "Lettura del codice non disponibile su questo browser: scrivi l'ISBN a mano.",
};

/**
 * Apre la fotocamera in una finestra e legge il codice a barre.
 * @returns {Promise<string|null>} l'ISBN letto, o null se si chiude
 */
export function scan() {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'isbn-scanner';
    dialog.setAttribute('aria-labelledby', 'isbn-scanner-title');
    dialog.innerHTML = `
      <div class="isbn-scanner__view">
        <video class="isbn-scanner__video" playsinline muted aria-hidden="true"></video>
        <div class="isbn-scanner__guide" aria-hidden="true"></div>
        <div class="isbn-scanner__top">
          <h2 id="isbn-scanner-title">Inquadra il codice a barre</h2>
          <button type="button" class="isbn-scanner__close" aria-label="Chiudi">✕</button>
        </div>
      </div>
      <div class="isbn-scanner__bottom">
        <p class="isbn-scanner__status" role="status">Il codice è sul retro del libro, sopra le barre c'è scritto «ISBN». Si legge da solo, senza scattare.</p>
        <button type="button" class="btn btn--ghost btn--small isbn-scanner__manual">Scrivi l'ISBN a mano</button>
      </div>`;
    document.body.appendChild(dialog);
    const video = dialog.querySelector('video');
    const status = dialog.querySelector('.isbn-scanner__status');
    let stream = null;
    let timer = null;
    let done = false;

    const finish = (value) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      if (dialog.open) dialog.close();
      dialog.remove();
      resolve(value);
    };
    const fail = (key) => {
      dialog.querySelector('#isbn-scanner-title').textContent = 'Lettura del codice non possibile';
      status.textContent = SCAN_MESSAGES[key] || SCAN_MESSAGES.detector;
      status.classList.add('isbn-scanner__status--error');
      dialog.classList.add('is-error');
      dialog.querySelector('.isbn-scanner__manual').focus();
    };

    dialog.querySelector('.isbn-scanner__close').addEventListener('click', () => finish(null));
    dialog.querySelector('.isbn-scanner__manual').addEventListener('click', () => finish(null));
    dialog.addEventListener('cancel', (e) => {
      e.preventDefault();
      finish(null);
    });
    dialog.showModal();

    if (!canScan()) {
      fail('insecure');
      return;
    }
    (async () => {
      let detector;
      try {
        [stream, detector] = await Promise.all([
          navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 } },
            audio: false,
          }),
          getDetector(),
        ]);
      } catch (err) {
        if (done) return;
        stream?.getTracks().forEach((t) => t.stop());
        fail(err?.name in SCAN_MESSAGES ? err.name : 'detector');
        return;
      }
      if (done) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      video.srcObject = stream;
      await video.play().catch(() => {});
      const tick = async () => {
        if (done) return;
        try {
          if (video.readyState >= 2) {
            const codes = await detector.detect(video);
            const raw = codes.map((c) => c.rawValue).find((v) => /^97[89]\d{10}$/.test(v));
            const isbn = raw && normalize(raw);
            if (isbn) {
              navigator.vibrate?.(60);
              status.textContent = `Letto: ${isbn}`;
              finish(isbn);
              return;
            }
          }
        } catch (_) {
          /* fotogramma non leggibile: si riprova */
        }
        timer = setTimeout(tick, 250);
      };
      tick();
    })();
  });
}

// -----------------------------------------------------------------------------
// Stato dei campi dopo la ricerca
// -----------------------------------------------------------------------------

const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );

/** Toglie il segno della ricerca da un campo */
export function unmark(input) {
  const group = input.closest('.form__group');
  if (!group) return;
  group.classList.remove('isbn-found', 'isbn-check', 'isbn-missing');
  group.querySelector('.isbn-note')?.remove();
}

/**
 * Segna un campo dopo la ricerca: trovato, da controllare o da inserire.
 * @param {HTMLElement} input
 * @param {'found'|'check'|'missing'} status
 * @param {{ note?: string, suggestion?: string, missingText?: string }} [opts]
 */
export function mark(input, status, { note = '', suggestion = '', missingText = '' } = {}) {
  unmark(input);
  const group = input.closest('.form__group');
  if (!group) return;
  group.classList.add(`isbn-${status}`);
  const span = document.createElement('span');
  span.className = `isbn-note isbn-note--${status}`;
  const text =
    status === 'found'
      ? `<span aria-hidden="true">✓</span> Trovato${note ? ` · ${esc(note)}` : ''}`
      : status === 'check'
        ? `<span aria-hidden="true">⚠</span> ${esc(note || 'Da controllare')}: controlla`
        : `<span aria-hidden="true">✎</span> ${esc(missingText || 'Non trovato: inseriscilo tu')}`;
  span.innerHTML = text;
  if (suggestion) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'link-button isbn-note__use';
    btn.textContent = `Usa «${suggestion}»`;
    btn.addEventListener('click', () => {
      input.value = suggestion;
      unmark(input);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.focus();
    });
    span.append(' ', btn);
  }
  // Subito sotto il campo (prima dell'aiuto e del controllo dal vivo)
  (input.closest('.tag-input') || input).after(span);
  // Dopo la prima modifica il segno non serve piu'
  const clear = () => {
    unmark(input);
    input.removeEventListener('input', clear);
    input.removeEventListener('change', clear);
  };
  input.addEventListener('input', clear);
  input.addEventListener('change', clear);
}

/**
 * Riempie i campi con i dati trovati. Un campo gia' scritto non si tocca:
 * la nota mostra il dato trovato con «Usa».
 * @param {object} fields - { title, author, year, pages, language } dal server
 * @param {object} inputs - stesse chiavi, gli elementi del modulo (facoltativi)
 */
export function fill(fields, inputs) {
  for (const [key, input] of Object.entries(inputs)) {
    if (!input) continue;
    const f = fields[key] || { status: 'missing' };
    if (f.status === 'missing') {
      if (input.tagName !== 'SELECT' && !String(input.value).trim()) mark(input, 'missing');
      continue;
    }
    const value = String(f.value);
    const current = String(input.value).trim();
    if (input.tagName === 'SELECT') {
      if ([...input.options].some((o) => o.value === value)) input.value = value;
      mark(input, f.status, { note: f.note, suggestion: f.suggestion });
    } else if (!current || current === value) {
      input.value = value;
      mark(input, f.status, { note: f.note, suggestion: f.suggestion });
    } else {
      // Il proprietario aveva gia' scritto qualcosa: resta il suo
      mark(input, 'check', { note: `Trovato «${value}»`, suggestion: value });
    }
  }
}
