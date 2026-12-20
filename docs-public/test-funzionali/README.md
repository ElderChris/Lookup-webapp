# Test funzionali e pulizia del prototipo (dal 20 novembre 2026)

Fase avviata dopo il rilascio `v3.0.0-beta.11` (fine degli upgrade tecnici).
Obiettivo: verificare ogni funzionalità della webapp dal punto di vista
dell'utente, correggere i difetti (noti: prestiti) e togliere i residui del
prototipo `localStorage` che convivono ancora con il backend.

Le due attività procedono insieme: molti difetti funzionali nascono proprio
dai residui (due fonti di verità: backend e `js/legacy/api.js`).

## Decisioni dello sviluppatore (20 nov 2026)

| Tema | Decisione |
|---|---|
| Esecuzione dei test | **Misto A+B, poi C**: Claude percorre tutto nel browser integrato dell'app desktop su `http://localhost:8080` (A); lo sviluppatore ricontrolla usabilità e flussi a due utenti con checklist (B); a fine fase i percorsi critici diventano una suite Playwright (C) |
| Cartella `js/legacy/` | **Decisione dopo il censimento** (vedi `../pulizia-prototipo/README.md`) |
| Backend non raggiungibile | **Nessuna demo** (decisione aggiornata dopo il censimento, 20 nov): messaggio "Server non raggiungibile", mai dati finti |
| Tracciamento | **File locali** in questa cartella (regola: documentazione solo locale) |

## Strumenti

- Skill `lookup-functional-test`: procedura di questa fase (catalogo, casi, esecuzione, difetti, regressione)
- Skill `lookup-prototype-cleanup`: censimento e rimozione dei residui, con le versioni storiche in `ALPHA_PROTOTYPE`
- Skill `lookup-pr-workflow`: rami, commit, prove, testi delle PR, verify, documentazione
- `scripts/verify.ps1`: va ripetuto dopo ogni correzione (al 12 dic: 319 test Vitest e 173 Playwright)

## File

| File | Contenuto |
|---|---|
| `catalogo.md` | Funzionalità per area, pagine, endpoint e casi di prova con stato |
| `difetti.md` | Registro dei difetti (BUG-NNN) |
| `sessioni.md` | Diario delle sessioni di test: data, ramo/commit, casi eseguiti, esito |
| `checklist-sviluppatore.md` | Prove a mano dello sviluppatore (B-1…B-16) con esito |
| `../pulizia-prototipo/README.md` | Censimento dei residui e piano di rimozione |

## Ciclo di lavoro

1. Prima sessione: stack avviato dallo sviluppatore (`verify.ps1` completo o
   `docker compose --profile backend up -d`), app desktop aperta.
2. Claude esegue i casi in modalità A di un'area alla volta, annota esiti in
   `catalogo.md` e difetti in `difetti.md` (con prove: messaggi, console,
   richieste di rete).
3. Lo sviluppatore esegue i casi B (indicati nel catalogo) e riporta gli esiti in chat.
4. Difetti raggruppati per tema → un ramo di correzione per gruppo
   (`fix/...`), PR verso `develop`, verify, ripetizione dei casi coinvolti.
5. Fine fase: suite Playwright per i percorsi critici (fatta: `e2e/`),
   `js/legacy/` archiviato in `archive/prototipo/`, rilascio (nome versione
   da decidere; cosa manca: `session-context.md`, «Verso il rilascio in
   produzione»).

## Formati

**Caso di prova** — `TC-<AREA>-NN`; colonne: caso, account, atteso, modo
(A/B/C), priorità (P1 critico / P2 importante / P3 minore), stato
(`da fare`, `ok`, `ko → BUG-NNN`, `bloccato`, `n/a`).

**Difetto** — `BUG-NNN`; campi: area/caso, pagina, passi, atteso, ottenuto,
gravità (bloccante / alta / media / bassa), origine probabile (residuo
prototipo / frontend / backend / dati di prova), prove, stato
(`aperto`, `in correzione <ramo>`, `risolto <PR>`, `verificato`).
