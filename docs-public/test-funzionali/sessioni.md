# Diario delle sessioni di test

| Data | Ramo @ commit | Modo | Aree / casi | Esito | Note |
|---|---|---|---|---|---|
| 2026-11-20 | develop @ ccf1c70 (v3.0.0-beta.11) | A (browser integrato) | Verifica mirata del censimento: loans, profile, notifiche (Chiara) | 3 difetti confermati (BUG-002/003/004) | Ogni azione nel browser chiede l'approvazione di localhost:8080; chiamate a :3000 bloccate dal browser integrato (ERR_BLOCKED_BY_CLIENT); registrazione del service worker fallita nel browser integrato (da verificare nel browser dello sviluppatore) |
| 2026-11-20 | fix/prototipo-base (non pubblicato, servito dal vivo) | A | loans, profile, admin (Chiara, Admin) | loans vuoto onesto; profile su `usr_chiara`; admin accessibile con dati reali; nuovo BUG-010 | `apps/web` montato dal vivo: le modifiche del ramo sono subito provabili |
| 2026-11-20 | fix/prototipo-prestiti (servito dal vivo; API non ricostruita) | A | TC-LOAN-01/03/04/05/07/08/10, TC-BOOK-07 (Marco ↔ Libreria Spaccanapoli) | ciclo completo ok; rifiuto con modale ok; trovati BUG-011…014 | La correzione di BUG-011 è nel server: visibile dopo il rebuild dell'API (verify) |
| 2026-11-20 | feature/messaggi-non-letti (servito dal vivo; API non ricostruita) | A (due schede: localhost e 127.0.0.1) | TC-LOAN-10/12, TC-NOTIF-01, chat chiusa (prestito 2) | trovato e corretto BUG-015; tempo reale ok in entrambe le direzioni; chat rifiutata attenuata e scrivibile | Estensione Chrome non collegata: usate due origini nel browser integrato (cookie separati). Contatore non letti visibile solo dopo il rebuild dell'API |
| 2026-11-22 | develop @ 549da0a (API ricostruita) | A (due schede) | Contatore non letti (TC-LOAN-10) | ok: 2 → 3 in tempo reale nell'elenco del prestatore, azzerato all'apertura (anche sul server) | I messaggi precedenti alla migrazione risultano non letti (nessuna data di lettura): atteso |
| 2026-11-22 | fix/prototipo-profilo (servito dal vivo; API non ricostruita) | A | TC-PROF-02/05 | profilo Marco dal server ok; libreria altrui 400 → BUG-016 | Il resto (foto, recensioni, ruolo, temi) richiede il rebuild dell'API |
| 2026-11-22 | fix/prototipo-profilo @ 6dd5701 (API ricostruita) | A | TC-PROF-02/03/05, TC-SOC-04, recensioni | ok: libreria altrui da loggato, segui, recensione (testo corto rifiutato, 403 senza prestito, riepilogo 4,0 e distribuzione), modifica/cancellazione, foto (JPEG servito con cache immutabile, barra aggiornata), temi/viste; trovati e corretti: stelle in testa e tema della barra non aggiornati, BUG-025 (429 su get-session → login) | Dati di prova ripuliti (recensione, follow, foto, tema di Marco). Vitest: 1 fallimento non riproducibile su 6 esecuzioni (`GET /api/users/:id` profilo pubblico), da tenere d'occhio |
| 2026-11-22 | feature/privacy-posizione @ d1d0ba3 (verify PASS, schema allineato) | A (due schede: Marco / Libreria Spaccanapoli) | TC-PROF-02/03 posizione e privacy | ok: punto scelto con clic reale sulla mappa e salvato; Zona → l'altro vede un punto a 99 m anche cercando dalla posizione reale; Esatta → coordinate reali; Città → solo città, escluso dalla ricerca per distanza; Nascosta → niente città né coordinate in libreria, profilo, libri, prestiti; Rimuovi posizione ok. Corretto: riquadro mappa e "📍 —" vuoti nella libreria | "Usa la mia posizione attuale" non provata (richiede il permesso del browser): checklist dello sviluppatore. Dati di Marco ripristinati (40.8488, 14.2295, Zona) |
| 2026-11-22 | fix/prototipo-social @ 9596618 (verify PASS, 129 test) | A (Marco / Libreria Spaccanapoli) | TC-SOC-01/02/03/06, TC-NOTIF-02, home, BUG-029 | ok: post pubblicato dal profilo (`#panel-posts`), follow, home con aggiornamenti/novità/benvenuto senza segnaposto residui, reazione unica, segnalazione dalla finestra, campanella (12 non lette, link, lette alla chiusura), eliminazione; corretto: benvenuto "Bentornato" non neutro | Notifiche dei prestiti precedenti alla migrazione senza `loanId`: portano all'elenco (atteso). Rimasta una segnalazione di prova su un post eliminato (visibile all'admin). BUG-029 da confermare dallo sviluppatore nel suo browser |
| 2026-11-22 | fix/prototipo-catalogo @ 5f09182 (verify PASS, 141 test, 8 migrazioni) | A (Marco) | home, esplora, statistiche, pubblicazione, mi piace | ok: contatori = server (20/12/12); librerie vicine 6 (3 enti, 3 persone) con distanze dalla posizione del profilo dopo BUG-041; esplora: 10 librerie sulla mappa, "Napoli" 16 volumi, Narrativa con sottogeneri, 2 km → 6 volumi; statistiche: tutte le sezioni, dettaglio libro con visualizzazioni reali; volume con 2 generi pubblicato ed eliminato; mi piace dalla scheda sul server | "Usa la mia posizione" (permesso del browser) e visitatore anonimo: checklist dello sviluppatore |
| 2026-11-23 | fix/prototipo-admin-auth @ ecacaa1 (verify PASS, 164 test, migrazione applicata) | A (localhost: Marco → admin; 127.0.0.1: ospite → Sara Prova) | TC-AUTH-01/03/05/14/16/17, TC-ADM-02/04, TC-LOAN-01 da ospite | ok: ospite chiede il Gattopardo → iscrizione da lettore in un passo (nome utente in uso segnalato, consensi obbligatori) → "Controlla la tua email" → accesso negato con nuovo invio → link da Mailpit → sessione aperta e finestra del prestito riaperta con 21 giorni e messaggio → prestito inviato; admin: sospensione (API 401, profilo 404, accesso "account sospeso"), riattivazione, volume nascosto (404 e fuori dalla ricerca) e ripubblicato; eliminazione dal profilo (password errata rifiutata, poi uscita e prestito cancellato, email di avviso); ente con volume (dati dell'ente, tema, motto, volume nascosto) confermato da admin ed eliminato con conferma scritta; link di reset sulla pagina del sito. Corretti: BUG-051, 052, 053 | Account di prova eliminati; Marco e Libreria Spaccanapoli di nuovo collegati nelle due schede. Le email nuove valgono dopo il rebuild dell'API |
| 2026-11-23 | fix/prototipo-chiusura (servito dal vivo; API invariata) | A (Marco) | tutte le 16 pagine | ok: nessun errore JS, nessuna risorsa esterna tranne mattonelle OSM (esplora, libreria, impostazioni) e copertine Open Library (dettaglio), caratteri caricati dal sito, Leaflet e Chart.js da `vendor/`, `window.API` assente, pie' di pagina unico con v3.0.0-beta.11 (privacy e termini dopo aver aggiunto api-bootstrap); trovato BUG-054 (service worker mai registrato dietro nginx) | La correzione di nginx vale dopo verify (ricarica la configurazione) |
| 2026-11-23 | test/e2e-modello-dati (stack locale di prova: Postgres/PostGIS, Redis, Mailpit, API in produzione, nginx) | C (Playwright) | tutte le pagine, AUTH-01/03/05/17, BOOK pubblicazione, LOAN-01…08, ADM-02, STAT dettaglio | 29/29 dopo le correzioni; trovati BUG-056…059 | Rifatto tutto dopo il refactoring del modello dati; controllo a parte con Chiara: anteprime delle 4 viste, nome nel menu, benvenuto, home, libreria, statistiche senza errori |
| 2026-11-24 | test/e2e-modello-dati @ b8702d3 (verify dello sviluppatore, API ricostruita) | verify | tutti i passi | WARN: tutto PASS (Vitest 164/164) salvo Playwright "Chromium non installato" | Controllo migliorato in `5d3a064`; da ripetere dopo `npx playwright install chromium` dalla cartella del progetto |
| 2026-11-24 | test/e2e-modello-dati @ 5d3a064 (verify dello sviluppatore + `npm run test:e2e` su Windows) | verify + C | tutti i passi | verify WARN: il log indica `chromium_headless_shell-1243` assente (la prima installazione, fatta fuori dal progetto, aveva scaricato la 1255); dopo `npx playwright install chromium` dalla cartella del progetto: **e2e 29/29 in 1,4 min** | Avviso Node "NO_COLOR ignorato": variabili lasciate nella sessione da verify, ora ripristinate (`verify.ps1`) |
| 2026-11-24 | develop @ 7527b28 (PR #28 unita) | B (checklist) | B-1…B-8, vedi `checklist-sviluppatore.md` | in corso | Consegnata la checklist allo sviluppatore |
| 2026-11-24 | develop @ 7527b28 | A (browser integrato, due origini: localhost Marco → Chiara → Admin → Marco; 127.0.0.1 Libreria Spaccanapoli) | TC-AUTH-06/09/10/16, ADM-01, BOOK-01/03/04/05/09, GEO-01, LOAN-02/04/06/09/10/12, NOTIF-01, PROF-03/07; checklist B-1, B-2, B-5, B-6 | 16 ok, 2 in parte, 2 ko; nuovi BUG-060…065 (1 alta, 4 media, 1 bassa) | Chrome con l'estensione non raggiungibile: due utenti con le due origini. Volume di prova (id 25) e prestiti 5–6 eliminati con il volume. Preferenze di Spaccanapoli ripristinate. Service worker non registrabile nel browser integrato (limite noto): B-3 resta allo sviluppatore |
| 2026-11-25 | fix/layout-ricerca @ 21a8da3 (verify dello sviluppatore, sopra fix/volumi-prestiti) | verify | tutti i passi | **FAIL**: tutto PASS (Vitest 173/173, migrazione applicata, 10 migrazioni) salvo 1 test nel browser su 49: ricerca "Calvno" in Esplora → BUG-068 | Corretto in 4ef4fd5 (riprodotto con rete rallentata: prima 0 risultati, dopo 1). Nel banco di prova un'esecuzione ha dato un errore isolato su "recupero della password" ("il server non risponde", richiesta mai arrivata all'API), non riprodotto alla ripetizione: da tenere d'occhio. I test del ramo 8 sono tutti passati |
| 2026-11-25 | fix/layout-ricerca @ 4ef4fd5 (verify dello sviluppatore; ramo 8 unito come PR #29, `develop` 4714ea9) | verify | tutti i passi | **FAIL** solo su "migrazioni": `spawn UNKNOWN` del motore di Prisma appena reinstallato da `npm ci` (antivirus); due minuti dopo lo stesso motore ha funzionato per `lookup_test`. Vitest 173/173, **e2e 50/50** (BUG-068 verificato) | Migrazione già applicata dal verify precedente. `verify.ps1` ora riprova fino a 3 volte (6dfc622) |
| 2026-11-25 | develop @ 8a4a0ac (PR #29 e #30 unite; verify PASS, e2e 50/50) | A (browser integrato: localhost Marco, 127.0.0.1 Spaccanapoli) | riverifica BUG-060/061/062/063/064/065/068 | ok: notifica → prestito 10 aperto senza ricaricare; dettaglio con "Modifica" ed "Elimina" disattivato con avviso e link; modulo di modifica precompilato; "Calvno" da link → 1 risultato; 375 px senza scorrimento e con margini. **Trovato BUG-069** (conferma in alto a sinistra e, in questo browser, azione non eseguita): corretto in `fix/finestra-conferma` e riverificato dal vivo (annullamento eseguito, "Elimina" di nuovo attivo) | Richiesta di prova (prestito 10) annullata; nessun dato modificato |
| 2026-11-25 | fix/finestra-conferma @ f50610c (servito dal vivo; API invariata) | B tramite Claude in Chrome (Chrome 157 dello sviluppatore, scheda nuova) | B-2, B-3, B-4, B-7, B-8 | B-2 ok; B-3 ok (service worker attivo, modulo d'iscrizione non ricaricato durante l'installazione del service worker, 46 risorse in cache e nessuna `/api/`, app installabile) tranne l'installazione, che passa da una finestra di Chrome (allo sviluppatore); B-4 non eseguibile (la richiesta di permesso di Chrome si chiude da sola nella scheda guidata dall'estensione: allo sviluppatore a mano); B-7 ok con riserva (avviso, messaggi per sezione, "Riprova" sulle pagine riservate, ritorno normale e sessione conservata dopo il riavvio) → BUG-070; ogni chiamata all'API spenta impiega ~3–4 s prima del 503 di nginx; B-8 testi coerenti → BUG-071, BUG-072, segnaposto e file di licenza da decidere | Nessun dato modificato (posizione di Marco non salvata) |
| 2026-11-25 | feature/esplora-posizione @ 0d412ac (servito dal vivo) | B tramite Claude in Chrome | B-4 (Esplora) | ok: permesso già concesso dallo sviluppatore, pulsante → posizione ottenuta in ~10–20 s, raggio attivo dalla posizione del dispositivo, cerchio a 30 km, "Usa quella del profilo" disponibile | Prima della correzione la pagina usava `ui-helpers.js` vecchio (BUG-075) con limite 10 s (BUG-076) |

## 26 nov 2026 — ricerca di Esplora dopo le PR #33 e #34

Stack dello sviluppatore (localhost:8080), browser integrato, API e interfaccia.
Esito: tutte come atteso.

| Ricerca | Risultato |
|---|---|
| Gattopardo, il gattopardo, Tomasi di Lampedusa | Il Gattopardo |
| Calvno, Camillieri, Vicere, citta invisibili | trovati (errori di battitura e accenti) |
| Montalbano | solo Il commissario Montalbano (non più Montale) |
| 9788807900037, 978-88-07-90003-7, 8807900033 | Il Gattopardo |
| Chiaia, Sanita, Via Sanità, 80136, Spaccanapoli | librerie del quartiere / dell'ente |
| Napoli, Napli, Pozzuoli (NA), Portici | comune riconosciuto, 20 volumi per distanza |
| Saviano Pozzuoli, Calvino, Napoli, Camilleri a Napoli, Storia Napoli | testo + comune, per distanza |
| Storia di Napoli | resta un titolo |
| zzzqqq | nessun risultato |
| Libreria di Chiara: ISBN con trattini, COGNIZIONE, vittorini | trovati |

## 26 nov 2026 — chiusura della fase, sessione 1 (A)

`main`@82c819b (`v3.0.0-beta.12`), verify PASS 11:23. Browser integrato su
localhost:8080, Mailpit da localhost:8025. Account di prova creati e poi
eliminati: `prova.chiusura` (iscrizione → conferma → profilo → sospensione e
riattivazione → eliminazione dal profilo), `altra.prova` (iscrizione,
conferma e eliminazione da admin). Post di prova di Chiara segnalato da
Marco e rimosso da admin; volume di prova nascosto e ripubblicato.

| Caso | Esito |
|---|---|
| TC-AUTH-01, 05, 14, 15 | ok (iscrizione, volume nascosto fino alla conferma, accesso negato con "Inviala di nuovo", conferma da link con ritorno a `next`, link già usato e non valido) |
| TC-AUTH-02 | ok (201 identico, email "Hai già un account" al titolare, nessun doppione) |
| TC-AUTH-03 | ok con BUG-083 (messaggio contraddittorio) |
| TC-AUTH-04 | ko → BUG-083 (nome utente corto accettato al passo 1); campi vuoti, email, password ok; nessuna chiamata al server |
| TC-AUTH-07, 08, 12 | ok ("Email o password non corretti", "Email non valida", "Troppi tentativi") |
| TC-AUTH-17 | ok (password e conferma, uscita, dati cancellati, email di avviso) |
| TC-PROF-01 | ok (motto, tema, vista salvati e riletti) |
| TC-PROF-04 | ko → BUG-086 |
| TC-PROF-06 | ok con BUG-088 |
| Impostazioni del profilo | ko → BUG-084, BUG-085 |
| TC-BOOK-02 | ok (6 errori elencati, nessuna chiamata) |
| TC-BOOK-08 | ok (contatore e stato dopo il ricaricamento) |
| TC-BOOK-10 | API ok (visualizzazioni reali), nessuna pagina la mostra: da decidere |
| TC-GEO-03 | ok (raggio disattivato con spiegazione, home ordinata per attività) |
| TC-SOC-03 | ok (modale, "Segnalato", visibile all'admin con il nome di chi segnala) |
| TC-NOTIF-03 | l'API c'è, l'interfaccia non permette di eliminare una notifica: da decidere |
| TC-ADM-02 | ok con BUG-087 (conferma email, sospensione con accesso negato e libreria nascosta, riattivazione, modifica, eliminazione definitiva con conferma del nome utente) |
| TC-ADM-03, 04, 05 | ok (post eliminato; volume nascosto e ripubblicato, sparisce da ricerca e dettaglio; registro completo) |
| TC-ADM-06, TC-LOAN-11 | ok in parte: avvio manuale in coda e nel registro; nessun prestito in scadenza nei dati, logica coperta da Vitest; i contatori non mostrano le esecuzioni manuali |

Decisioni dello sviluppatore (26 nov): impostazioni del profilo rese reali ("Accetto
richieste di prestito" disattivata = volumi fuori da ricerche, mappa ed elenchi,
visibili nella pagina della libreria; "Accetto messaggi" tolta; visibilità,
email ai richiedenti, newsletter tolte); email visibile tolta; × per eliminare
le notifiche; grafico dei 30 giorni nel dettaglio del volume per il
proprietario. Ramo `fix/chiusura-test` (1 commit): BUG-070…072, 083…089.
Vitest 208, e2e 56; provato nel banco della sessione (impostazioni, prestiti
in pausa da ospite e da proprietario, grafico, eliminazione di una notifica,
dati dell'ente, nome utente corto e già in uso, home con il server spento).
Restano allo sviluppatore (B): TC-PWA-01 installazione (B-3 passo 4), TC-GEO-04 mappa su
telefono (facoltativo), B-8 segnaposto; dopo il merge ripetere TC-PROF-04 e le
impostazioni.

## 26 nov 2026 — riverifica dopo la PR #37

`develop`@d3c561f, verify PASS 14:41 (12 migrazioni, Vitest 208, e2e 56).
Stack dello sviluppatore, browser integrato, account dell'ente Rione Sanità: dati
dell'ente precompilati con la categoria corretta, orari modificati (visibili
nella pagina pubblica) e ripristinati; "Accetto richieste di prestito"
disattivata → il volume sparisce dalla ricerca e resta nella libreria (2
volumi), riattivata → torna; grafico dei 30 giorni nel dettaglio di un
proprio volume. Esito: ok.

## 1 dic 2026 — moderazione comunitaria dopo le PR #42–44

`develop`@b69e660, stack dello sviluppatore, Claude in Chrome (localhost:8080, Mailpit
:8025). Preparazione: 5 prestiti conclusi (25–29) per rendere idonei Chiara,
Marco, Anna, Luca e Giulia. Casi provati dall'interfaccia: segnalazione,
candidatura e accettazione, risposta della libreria, voto, riesame e sua
decisione, archiviazione di un caso con giurati insufficienti, avvertimento
dell'amministratore (2° e 3°, con blocco), accesso bloccato, pagina del link
personale con riesame, chiusura del prestito da Anna, sblocco, rinuncia e
revoca. Altri passaggi via API nella stessa sessione (candidature e voti
degli altri giurati, segnalazioni 2–4). Esito: TC-MOD-01…12 ok; difetti solo
di testo BUG-092…095, corretti in `fix/prova-moderazione` (Vitest 239, e2e 58
nel banco della sessione). TC-MOD-13 (reiscrizione dopo l'eliminazione) non
provabile nel browser senza accesso al database: coperto da Vitest.

Osservazioni senza correzione: con il prestito chiuso verso una libreria
bloccata restano «Lascia una recensione» e la chat (la libreria non può
leggere); il testo dei requisiti del giurato non cita l'email confermata
(necessaria comunque per accedere).

Dati di prova rimasti nel database dello sviluppatore: prestiti 25–30 (30: «Le otto
montagne», Anna da Lettori Erranti, restituito), giurati Chiara, Marco, Anna
attivi, Luca revocato, Giulia ritirata; casi 1–4 su Lettori Erranti (3) e
Chiara (1, archiviato); Lettori Erranti con 2 avvertimenti in corso (il 3°
annullato in riesame).

## 3 dic 2026 — voci 6–10 della verifica dei requisiti dopo le PR #46–50

`develop`@ea41021, stack dello sviluppatore, Claude in Chrome (localhost:8080). Immagini
di prova caricate dal browser: foto JPEG con posizione GPS nei dati EXIF, PNG,
immagine troppo piccola, file che non è un'immagine, PNG da 5,9 MB. Casi:
TC-BOOK-11 (foto della copertina), TC-BOOK-12 (rimozione dall'amministratore),
TC-BOOK-13 (catalogo CSV e da stampare, scheda «Statistiche»), TC-GEO-05
(«Cerca in quest'area», «Solo disponibili», «Cerca ovunque»), TC-GEO-06
(segnaposti raggruppati, anche da tastiera). Esito: tutti ok; TC-BOOK-13 in
parte (CSV controllato leggendolo dal browser, non aperto in Excel; finestra
di stampa non aperta). Difetti BUG-103…107, aperti.

Nota sui dati: i conteggi dei download del catalogo nel database dello sviluppatore
comprendono quelli dei test e2e eseguiti dal verify (29 al momento della
prova). Il volume 1 (Il Gattopardo, Chiara) è rimasto senza foto caricata
(tolta dall'amministratore durante TC-BOOK-12).
