# Catalogo delle funzionalità e casi di prova

Base: `develop` @ `v3.0.0-beta.11`. 16 pagine (17 fino al ramo 5, tolta
`api-test.html`), 77 route API + SSE + `/metrics` (oltre a `/api/auth/*`).
Account di prova (password `Lookup2026!`): **Chiara** `c.morandi@mail.it`,
**Marco** `m.devito@mail.it`, **Anna** `a.russo@mail.it`, **Admin**
`admin@lookup.local`, **Org** `info@bibliosanita.org`. Email: Mailpit
`http://localhost:8025`.

Colonna "Residui" = chiamate al prototipo trovate nel censimento del 20 nov
(`API.*` legacy / `Storage.*` / `localStorage`): indica dove aspettarsi
comportamenti incoerenti.

## Mappa pagine → API

| Pagina | Area | Endpoint principali | Residui |
|---|---|---|---|
| `index.html` | Home | ospiti: `/api/stats/featured`, `/api/libraries`; autenticati: `/api/stories`, `/api/books/for-you` | API 10 |
| `favorites.html` (era `preferiti.html`, reindirizza) | Home | `/api/books?liked`, `/api/books?following`, `/api/posts/feed` | — (dic 2026) |
| `register.html` | AUTH | `/api/auth/sign-up/email` | API 5, Storage 12, LS 7 |
| `verify-email.html` | AUTH | `/api/auth/verify-email` | — |
| `login.html` | AUTH | `/api/auth/sign-in/email` | API 3 (ripiego offline) |
| `reset-password.html` | AUTH | `/api/auth/request-password-reset`, `/reset-password` | — |
| `profile-setup.html` | PROF | `/api/users/me`, `/api/me/org-profile` (l'aspetto della libreria non si sceglie più qui) | API 3 |
| `profile.html` | PROF/SOC | `/api/users/:id`, reviews, follow, library, posts | API 15, Storage 4 |
| `add-book.html` | BOOK | `POST /api/books`, `/api/categories` | Storage 2 |
| `library.html` | BOOK | `/api/users/:id/library` (con i consigliati), `/api/books`; proprietario: `PATCH /api/me/prefs`, `PUT /api/me/picks` | API 10 |
| `book-detail.html` | BOOK/LOAN | `/api/books/:id`, like, views, loan-requests, timeline | API 9, Storage 6 |
| `explore.html` | GEO | `/api/books/nearby`, `/api/books` (filtri) | API 3 |
| `loans.html` | LOAN | `/api/me/loans/*`, `PATCH /api/loans/:id`, messages | API 13 |
| `stats.html` | STAT | `/api/stats/*` | API 8 |
| `admin.html` | ADM | `/api/admin/*` | API 21, Storage 6, LS 7 |
| `privacy.html`, `terms.html` | LEG | — | LS 4 / 1 |
| `segnala.html` | LEG | `POST /api/dsa/notices` (anche senza account); in amministrazione `/api/admin/dsa/notices`; in Statistiche `/api/stats/active-recipients` | — (dic 2026) |
| `api-test.html` | DEV | tutte (pagina di prova dello sviluppo) | candidata alla rimozione |
| (tutte) | NOTIF/PWA | `/api/me/events` (SSE), `/api/me/notifications`, `sw.js` | — |

## Casi di prova

### AUTH — registrazione, verifica, accesso, password

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-AUTH-01 | Registrazione persona con dati validi (anche ente; dal 6 dic due scelte, persona o ente) | nuovo | Account in attesa, "Controlla la tua email", email di conferma in Mailpit; volumi nascosti fino alla conferma | A | P1 | ok (A, 26 nov) · e2e ✓ |
| TC-AUTH-02 | Registrazione con email già usata | Chiara | Stessa schermata di una nuova iscrizione (non si rivela chi è iscritto), email di avviso al titolare, nessun account duplicato | A | P2 | ok (A, 26 nov) |
| TC-AUTH-03 | Registrazione con username già usato | nuovo | Errore "nome utente in uso" | A | P2 | ok (A, 26 nov) (BUG-083 corretto in `fix/chiusura-test`) |
| TC-AUTH-04 | Validazione campi (password corta, campi vuoti) | nuovo | Messaggi sui campi, nessuna chiamata inutile | A | P3 | ok (BUG-083 corretto, PR #37; provato nel banco della sessione) |
| TC-AUTH-05 | Link di verifica email da Mailpit (anche da un'altra origine/dispositivo) | nuovo | Account attivo, sessione aperta, volumi pubblicati; prosegue al volume del prestito o al profilo | A | P1 | ok (A, 26 nov) · e2e ✓ |
| TC-AUTH-06 | Login con email e password corrette | Chiara | Redirect al profilo, header con utente | A | P1 | ok (A, 24 nov): Chiara, ritorno a `loans.html` con `next`; senza `next` profilo (admin: `admin.html`) |
| TC-AUTH-07 | Login con password errata / email inesistente | Chiara | Messaggio generico, nessun dettaglio tecnico | A | P2 | ok (A, 26 nov) |
| TC-AUTH-08 | Login con nome utente (senza @) | — | Messaggio "accedi con l'email" | A | P3 | ok (A, 26 nov) ("Email non valida") |
| TC-AUTH-09 | Login admin → pannello admin | Admin | Redirect a `admin.html` | A | P1 | ok (A, 24 nov): diretto in `admin.html`, link admin nella barra |
| TC-AUTH-10 | Logout | Chiara | Sessione chiusa, pagine riservate non accessibili | A | P1 | ok (A, 24 nov): uscita dal menu, pagina riservata → accesso con ritorno |
| TC-AUTH-11 | Password dimenticata → email → nuova password → login | Marco | Flusso completo, vecchia password non valida | A | P1 | ok (C: e2e ✓) |
| TC-AUTH-12 | Troppi tentativi di login | Chiara | Messaggio di attesa (rate limit) | A | P3 | ok (A, 26 nov) |
| TC-AUTH-13 | Pagine riservate senza sessione | — | Redirect al login, nessun dato del prototipo | A | P1 | ok (C: e2e ✓) |
| TC-AUTH-14 | Accesso con email non confermata | nuovo | Messaggio + "Inviala di nuovo"; nessuna sessione | A | P1 | ok (A, 26 nov) · e2e ✓ |
| TC-AUTH-15 | Link di conferma scaduto o già usato | nuovo | Messaggio chiaro, nuovo invio dalla pagina | A | P2 | ok (A, 26 nov) (link non valido; già usato → "Email confermata") |
| TC-AUTH-16 | Accesso con ritorno alla pagina richiesta (`login.html?next=`) | Marco | Dopo l'accesso torna alla pagina riservata aperta da ospite | A | P2 | ok (A, 24 nov) |
| TC-AUTH-17 | Eliminazione dell'account dal profilo | nuovo | Password richiesta; account e dati cancellati, uscita, email di avviso | A | P1 | ok (A, 26 nov) · e2e ✓ |
| TC-AUTH-18 | ~~Registrazione persona senza volumi: account da lettore~~ *Superato l'8 dic*: la libreria si apre con la conferma per tutti (TC-AUTH-21) | — | — | A | P2 | n/a |
| TC-AUTH-21 | Primi libri (8 dic): «Aggiungi libro» apre i campi, «Aggiungo più tardi» completa l'iscrizione; dopo il primo libro «Aggiungi un altro libro» e «Completa l'iscrizione»; errori nei campi; libreria aperta dalla conferma, senza «Apri la mia libreria»; nessun motto, biografia da 5 caratteri | nuovo | Flusso chiaro, errori sul campo, profilo con «Aggiungi il primo volume» che porta al modulo | A | P1 | e2e ✓; da guardare a mano |
| TC-AUTH-19 | Pagina di registrazione: due schede con icone, campi della stessa riga allineati (anche per l'ente), niente testo introduttivo (6 dic) | — | Come descritto, anche a 375 px | A | P3 | e2e ✓ (allineamento); da guardare a mano |

### PROF — profilo e preferenze

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-PROF-01 | Primo accesso → `profile-setup` | nuovo | Dati salvati sul backend, ricaricando restano | A | P1 | ok (A, 26 nov) |
| TC-PROF-02 | Modifica profilo (nome, bio, città, posizione) | Chiara | Salvataggio, posizione usata dalla mappa | A | P1 | ok (A): profilo dal server, foto, posizione scelta sulla mappa e privacy per livello; da B: "Usa la mia posizione attuale" |
| TC-PROF-03 | Preferenze (tema, vista, avatar, ordinamento, email pubblica) | Chiara | Applicate subito e dopo ricarica, anche da altro browser | A+B | P2 | ok (A, 24 nov): tema e vista cambiati da Spaccanapoli applicati nella libreria vista da un altro browser (ripristinati). **Dal 9 dic superato da TC-PROF-11**: niente colore libero, l'aspetto si sceglie sulla pagina della libreria |
| TC-PROF-04 | Profilo organizzazione (categoria, dati) | Org | Salvataggio e visualizzazione pubblica | A | P2 | ok (A, 26 nov dopo la PR #37: dati dell'ente modificati e ripristinati, categoria corretta; BUG-086, 089) |
| TC-PROF-05 | Profilo pubblico di un altro utente | Marco → Chiara | Dati pubblici, nessun dato privato (email se non pubblica) | A | P1 | ok (A, Marco → Libreria Spaccanapoli, dopo BUG-016) |
| TC-PROF-06 | Esportazione dati personali | Chiara | File scaricato con i propri dati | A | P2 | ok (A, 26 nov) (BUG-088 corretto in `fix/chiusura-test`) |
| TC-PROF-07 | Aspetto e leggibilità su mobile | — | Layout corretto | B | P2 | ok (e2e a 375 px su tutte le pagine; BUG-065/067 corretti, PR #30) |
| TC-PROF-08 | Persona → Ente dal menu dell'avatar e da «Profilo e account» (6 dic; allora «Personalizza») | Persona (es. Chiara) | «Diventa un ente» con «Nuovo» solo per persone; tabella di cosa cambia; dati obbligatori e dichiarazione; dopo: profilo con la denominazione, dati dell'ente in Personalizza, email di avviso, voce sparita; volumi e follower restano; posizione non resa esatta senza scelta | A | P2 | e2e ✓ (percorso); da guardare a mano |
| TC-PROF-09 | Persona → Ente bloccata durante una segnalazione aperta sulla propria libreria | Persona segnalata | Messaggio che spiega il blocco; l'account resta persona | A | P3 | Vitest ✓ |
| TC-PROF-10 | Icona del profilo (7 dic): dieci per le persone, dieci per gli enti, scelte dal 9 dic nel pannello «Aspetto» della libreria (allora «Personalizza»); compare su copertina, profilo, barra, mappa, recensioni, post e chat; la foto ha la precedenza | Chiara, Biblioteca Sanità | Icona giusta ovunque; iniziale tornando a «Iniziale» | A | P2 | e2e ✓ (persona); da guardare a mano |

| TC-PROF-11 | Pannello «Aspetto» della propria libreria (9 dic, allora «Personalizza»): 7 sfondi, 3 disposizioni (griglia, scaffale, vetrina), ordine, icona, fino a 3 consigliati con descrizione; anteprima dal vivo; Annulla/Esc tornano all'aspetto salvato; dalle impostazioni del profilo con `?personalizza=1` | Chiara | Nessun colore libero; il colore della copertina segue lo sfondo; salvato, lo vede anche un ospite | A | P1 | e2e ✓ (anche axe del pannello); da provare a mano, anche sul telefono |
| TC-PROF-12 | Librerie degli enti (11 dic): testata istituzionale (biblioteche, scuole, centri studi), insegna (librerie), bacheca (associazioni) con orari, indirizzo e contatti; sfondi Tufo/Marmo/Mattoni/Intonaco e Schedario solo per gli enti (400 ORG_ONLY alle persone) | Enti dei dati di prova | | A | P2 | Vitest ✓, e2e ✓ |
| TC-PROF-13 | Scaffale (11 dic): copertine in esposizione su ripiani continui, cartellino con titolo e stato, tre per ripiano sul telefono | Marco | | A | P3 | e2e ✓ + axe |
| TC-PROF-14 | Pagina unica (11 dic): indice fisso della libreria con la sezione corrente; chi la cura scrive i post dalla sezione Aggiornamenti, apre le Impostazioni (allora «Studio»); aspetto nel pannello in basso con la pagina come anteprima; Studio con Statistiche/Recensioni/Moderazione/Giuria/Impostazioni; `profile.html#panel-books/posts/requests` reindirizzati | Chiara | Nessuna funzione persa | A | P1 | e2e ✓; da provare a mano sul telefono |
| TC-PROF-15 | Impostazioni (12 dic): «Studio» → «Impostazioni» ovunque, scheda «Preferenze», un solo pulsante; conferma dell'email → propria libreria | Chiara, nuovo iscritto | — | A | P2 | e2e ✓ |
| TC-PROF-16 | Aspetto (12 dic): animazione, clic fuori salva, Esc scarta, disposizione bloccata senza volumi, «+» foto, «Cambia foto» sull'avatar | Chiara, demo.nuovo, ente | — | A | P2 | e2e ✓; da provare sul telefono |
| TC-PROF-17 | Testata (12 dic): medaglie recensioni/follower/disponibili/prestiti; «Segui» da ospite → iscrizione → libreria seguita | ospite, Marco | — | A | P2 | e2e ✓ |
| TC-PROF-18 | Aspetto senza «Notte» (12 dic): sei sfondi per le persone (dieci con quelli degli enti); le librerie che avevano Notte ne hanno un altro (migrazione) | Marco, demo.ente | — | A | P3 | Vitest e e2e ✓ |
### BOOK — libri e libreria

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-BOOK-01 | Pubblicare un libro (con categorie) | Chiara | Libro creato sul backend, visibile in libreria e ricerca | A | P1 | ok (A, 24 nov): genere scelto dall'elenco, dettaglio con genere, "Il tuo volume" · e2e ✓ |
| TC-BOOK-02 | Validazione form libro | Chiara | Errori sui campi | A | P3 | ok (A, 26 nov) |
| TC-BOOK-03 | Modificare un proprio libro | Chiara | Modifiche salvate | A | P1 | ok (BUG-060 corretto, PR #29; e2e ✓) |
| TC-BOOK-04 | Eliminare un proprio libro | Chiara | Sparisce ovunque | A | P1 | ok (A, 24 nov) ma vedi **BUG-063**: sparisce ovunque, insieme a prestiti e chat dell'altro utente → BUG-063 corretto in `fix/volumi-prestiti` (e2e ✓) · blocco con avviso verificato (A, 25 nov) |
| TC-BOOK-05 | Modificare/eliminare il libro di un altro | Marco | Non consentito (UI e API) | A | P1 | ok (A, 24 nov): pulsante nascosto, PATCH e DELETE 403 |
| TC-BOOK-06 | Libreria propria e altrui | Chiara | Elenco dal backend, conteggi corretti | A | P1 | ok (C: e2e ✓; A 26 nov: conteggi della libreria) |
| TC-BOOK-07 | Dettaglio libro: dati, proprietario, conteggio visite | Marco | Dati corretti, visita registrata | A | P1 | ok (20 nov) |
| TC-BOOK-08 | Mi piace / non mi piace più | Marco | Contatore aggiornato, persistente | A | P2 | ok (A, 26 nov) |
| TC-BOOK-09 | Ricerca e filtri (testo, categoria, disponibile) | — | Risultati coerenti | A | P1 | ok (26 nov, stack dello sviluppatore: 26 ricerche; BUG-064, 078…082 corretti) |
| TC-BOOK-10 | Cronologia del libro (timeline) | Chiara | Eventi reali, non del prototipo | A | P3 | API ok (A, 26 nov); nessuna pagina la mostrava → grafico dei 30 giorni per il proprietario nel dettaglio (decisione dello sviluppatore, `fix/chiusura-test`) |
| TC-BOOK-11 | Foto della copertina: scelta con anteprima, salvataggio, immagine nel dettaglio e miniatura negli elenchi; sostituzione e rimozione; file non immagine, troppo piccolo o oltre 5 MB rifiutati con messaggio | Chiara | Anteprima prima di salvare; WebP senza metadati; Open Library se la foto viene tolta | A | P1 | ok (C, 3 dic: tre file rifiutati con il loro messaggio, anteprima prima di salvare, WebP 480×720 e miniatura 160×240 senza EXIF/GPS, miniature in libreria ed Esplora, sostituzione che cancella i file vecchi, rimozione con ritorno a Open Library); BUG-106 |
| TC-BOOK-12 | L'amministratore toglie una foto non adatta | Admin | Foto sparita, volume pubblicato, voce nel registro | A | P2 | ok (C, 3 dic: miniatura e pulsante nella tabella, conferma, file cancellato, voce `book.cover_remove` nel registro) |
| TC-BOOK-13 | Catalogo della libreria: CSV (si apre in Excel con colonne e accenti corretti) e versione da stampare/PDF; download contati, non quelli del proprietario; scheda «Statistiche» del profilo | Marco, Chiara | File corretti; contatori e grafico aggiornati | A | P1 | ok in parte (C, 3 dic: CSV letto dal browser con BOM, intestazioni e 11 colonne; pagina da stampare corretta; scheda «Statistiche» con indicatori, grafico, tabella e 7/30 giorni; download del proprietario non contati); da fare (lo sviluppatore): CSV aperto in Excel, stampa in PDF; BUG-105 |
| TC-BOOK-14 | Copertina dall'ISBN: Open Library, se manca Google Books; ISBN con cifra di controllo sbagliata ignorato; segnaposto di Google non mostrato (6 dic) | — | «Noi del rione Sanità» e gli altri 4 volumi senza copertina in Open Library la mostrano | A | P2 | e2e ✓ (risposte simulate); da provare a mano con la rete |
| TC-BOOK-15 | Dati dall'ISBN (8 dic): ISBN incollato (anche con trattini) o letto con la fotocamera in «Pubblica un volume» e nei primi libri dell'iscrizione; campi trovati, da controllare, da inserire; nessun risultato; fonti non raggiungibili | Chiara | Campi riempiti senza toccare quelli già scritti; errori chiari; fonte citata | A | P1 | e2e ✓ (risposte finte); da provare a mano con le fonti vere e la fotocamera |

| TC-BOOK-16 | Pagina della libreria a rivista (9 dic): intestazione centrata, «Consigliati da …», volumi, aggiornamenti, recensioni, «Dove si trova»; sfondo scelto; scaffale e vetrina; sfondo Notte leggibile | Ospite, Chiara | Consigliati visibili solo se scelti; al curatore l'invito a sceglierli | A | P2 | e2e ✓ (axe su Notte + vetrina e Quaderno + scaffale, anche a 375 px); da guardare con copertine vere |
| TC-BOOK-17 | Volumi senza editore, tag e tipo di prestito (11 dic): non più nell'API né nel catalogo CSV o stampabile; ogni volume pubblicato si può chiedere | — | | A | P3 | Vitest ✓ |
| TC-BOOK-18 | Volume in prestito (12 dic): etichetta che pulsa sulla scheda e vibra nel dettaglio; «Avvisami via email» una volta (ospite → iscrizione); preferiti avvisati alla consegna e al rientro | ospite, demo.lettrice | Email in Mailpit; avviso chiuso dopo l'invio | A | P1 | Vitest e e2e ✓; da provare a mano |
| TC-BOOK-20 | Volume aperto senza rimpicciolirsi (12 dic, `fix/miscellaneous`): cliccando la copertina il libro si apre alla stessa grandezza e l'interno si legge, anche a 375 px senza scorrimento orizzontale | ospite | — | B | P2 | da provare a mano |
| TC-BOOK-19 | Pagina del volume (12 dic): copertina che si inclina e si apre (clic o pulsante), stato accanto al cuore, cuori, timbro della richiesta | ospite, Luca | Nessun problema di accessibilità; animazioni spente con «riduci il movimento» | A | P2 | e2e ✓; da provare a mano |
| TC-BOOK-21 | Copertina senza scritta (13 dic): sotto il volume nessun «Apri il volume»; con Tab compare il pulsante, Invio apre e chiude | ospite | — | A | P3 | e2e ✓ |
### GEO — esplorazione e mappa

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-GEO-01 | Mappa con libri vicini alla posizione | Marco | Marcatori dal backend (PostGIS) | A | P1 | ok (A, 24 nov): 10 librerie sulla mappa |
| TC-GEO-02 | Cambio raggio / posizione | Marco | Risultati aggiornati | A | P2 | ok (25 nov, Chrome dello sviluppatore; e2e ✓) |
| TC-GEO-03 | Utente senza posizione | nuovo | Messaggio chiaro, nessun errore | A | P2 | ok (A, 26 nov) |
| TC-GEO-05 | «Cerca in quest'area»: spostando o ingrandendo la mappa compare il pulsante; risultati solo delle librerie visibili, «Cerca ovunque» toglie il limite | Marco | Pulsante solo dopo un movimento dell'utente; risultati e mappa coerenti | A | P2 | ok (C, 3 dic: pulsante solo dopo uno spostamento, 7 risultati con nota e «dal centro della mappa», pulsante nascosto dopo l'uso; con «Solo disponibili» ricerca ripetuta nell'area senza volumi in prestito; «Cerca ovunque» toglie nota e limite, 19 → 20 volumi togliendo il filtro); BUG-107 |
| TC-GEO-06 | «Solo disponibili» e segnaposti raggruppati (numero, clic che ingrandisce, separati da vicino; da tastiera) | Marco | Nessun volume in prestito; gruppi leggibili e raggiungibili | A | P2 | ok (C, 3 dic: gruppo «2 librerie: ingrandisci» è un pulsante, Invio ingrandisce, segnaposti con il nome; nessun volume in prestito con «Solo disponibili») |
| TC-GEO-04 | Usabilità della mappa su mobile | — | Navigabile | B | P3 | da fare |
| TC-GEO-07 | Barra di ricerca in alto (7 dic): da ogni pagina il testo porta a Esplora con i risultati; «Generi» con i conteggi porta al genere; a 375 px in seconda riga | — | Risultati della ricerca; menu chiudibile con Esc e da tastiera | A | P2 | e2e ✓; da guardare a mano |
| TC-GEO-08 | Esplora a griglia (7 dic): pastiglie dei filtri da togliere, ordinamento, «Mostra altri», mappa piccola/grande, telefono con «Filtri» e «Mappa» | — | Risultati coerenti con filtri e ordine; mappa allineata | A | P2 | e2e ✓; da guardare a mano |
| TC-GEO-09 | Scheda della libreria sulla mappa (7 dic): tipo, nome, zona e distanza, recensioni, volumi, disponibili, follower; «Mostra i volumi» li carica fra i risultati (pastiglia «Libreria», `?libreria=`), pagina sui risultati; «Cerca in quest'area» nascosto con la scheda aperta e scorrimento ai risultati | — | Solo i volumi della libreria; scheda mai coperta da pulsante, zoom o intestazione | A | P2 | e2e ✓; da guardare a mano |
| TC-GEO-10 | Raggio prima di una ricerca (10 dic): si vede solo il cerchio sulla mappa grande, con «Premi «Cerca»…»; «Usa la mia posizione» centra soltanto; dopo la prima ricerca raggio e posizione aggiornano i risultati | — | Nessuna ricerca né mappa piccola finché non si preme «Cerca» | A | P2 | e2e ✓ |
| TC-GEO-11 | Esplora, raggio (12 dic): aumentando il raggio i volumi trovati compaiono subito sotto e la mappa resta grande; con una parola cercata la mappa torna piccola | ospite | Nessun «Premi Cerca» | A | P2 | e2e ✓ |

### LOAN — prestiti (problemi noti)

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-LOAN-01 | Richiesta di prestito con messaggio e giorni | Marco → libro di Chiara | Richiesta creata, notifica a Chiara | A | P1 | ok (20 nov, `fix/prototipo-prestiti`) · e2e ✓ |
| TC-LOAN-02 | Richiesta sul proprio libro / libro non disponibile | Chiara | Non consentito | A | P1 | ok (A, 24 nov): sul proprio libro nessun pulsante e API 400 `SELF_LOAN`; doppia richiesta 409; libro in prestito chiesto da un terzo utente non provato |
| TC-LOAN-03 | Prestiti inviati e ricevuti | Marco, Chiara | Liste dal backend, stati corretti | A | P1 | ok (20 nov) · e2e ✓ |
| TC-LOAN-04 | Accettare | Chiara | Stato aggiornato per entrambi, notifica | A+B | P1 | ok A (20 nov); ok a due utenti in tempo reale (24 nov, due origini) · e2e ✓ |
| TC-LOAN-05 | Rifiutare con motivo | Chiara | Motivo visibile al richiedente | A | P1 | ok (20 nov) |
| TC-LOAN-06 | Annullare la richiesta (richiedente) | Marco | Stato annullato | A | P1 | ok (A, 24 nov): annullata dal richiedente, il prestatore vede "Annullato" senza ricaricare · con la finestra dell'app: BUG-069 corretto in `fix/finestra-conferma`, verificato (A, 25 nov) |
| TC-LOAN-07 | Consegna (prestato) e scadenza | Chiara | Scadenza calcolata e mostrata | A | P1 | ok dopo correzione BUG-011 (20 nov) · e2e ✓ |
| TC-LOAN-08 | Restituzione e chiusura | Chiara/Marco | Libro di nuovo disponibile | A | P1 | ok (20 nov) · e2e ✓ |
| TC-LOAN-09 | Azioni non permesse (es. il richiedente accetta) | Marco | Bloccate da UI e API | A | P1 | ok (A, 24 nov): il richiedente vede solo "Annulla richiesta"; `accept` 403 `WRONG_ROLE` |
| TC-LOAN-10 | Messaggi nel prestito | Marco ↔ Chiara | Conversazione in tempo reale | B | P2 | ok (A, 24 nov, due origini): messaggi nei due versi in tempo reale, contatore non letti 1 → azzerato all'apertura |
| TC-LOAN-11 | Promemoria scadenza e sollecito (job) | Admin (avvio manuale job) | Notifiche ed email in Mailpit | A | P2 | ok in parte (A, 26 nov): job avviati, nessun prestito in scadenza nei dati; logica coperta da Vitest |
| TC-LOAN-12 | Flusso completo a due utenti in due browser | Marco + Chiara | Coerenza in tempo reale | B | P1 | ok (A, 24 nov, due origini: Chiara / Libreria Spaccanapoli): richiesta, annullamento, accettazione, chat, consegna (scadenza +14 gg), restituzione, conferma, tutti visti dall'altra parte senza ricaricare |
| TC-LOAN-DBG | Pulsante di debug (7 dic): da una sola sessione il prestito arriva alla restituzione; notifiche all'altra persona; spento con `LOAN_DEBUG=false` | Marco → Chiara | Stati, scadenza e disponibilità come con le azioni vere | A | P2 | Vitest ✓, e2e ✓ |
| TC-LOAN-SIM | Simulazione (10 dic): solo «Avanza al passo successivo» e «Simula: …»; a ogni passo l'altra persona scrive in chat un messaggio adatto allo stato, notificato nella campanella; nessun avviso a comparsa | Marco → Chiara | Quattro messaggi fino alla restituzione, sempre gli stessi per lo stesso prestito | A | P2 | Vitest ✓, e2e ✓ |
| TC-LOAN-TODO | «Tocca a te» (11 dic): richieste da accettare o rifiutare, consegne, restituzioni da confermare, volumi da restituire entro 3 giorni; pulsanti come nel dettaglio; sparisce senza azioni; numeri in una riga sotto la lista | Marco → Chiara | Il riquadro segue lo stato | A | P1 | e2e ✓ |
| TC-LOAN-13 | Persona del prestito (13 dic): «Richiesto da» / «Prestato da» con la foto in un piccolo cerchio accanto al nome; foto rotonde anche nella chat | demo.prestiti | Nessuna foto a grandezza piena (BUG-125) | A | P2 | e2e ✓; da vedere a mano |
| TC-SOC-FEED | Seguendo una libreria o una persona dei dati di prova il feed mostra i suoi post (7 dic) | Chiara | Post della libreria seguita e propri | A | P3 | ok (A, API, 7 dic) |
| TC-AUTH-20 | Cuore da ospite (7 dic): iscrizione completa con l'avviso «fra i salvati», ritorno al volume salvato | ospite | Nessuna iscrizione rapida del prestito | A | P2 | e2e ✓ |

### SOC — post, reazioni, recensioni, follow

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-SOC-01 | Pubblicare ed eliminare un post | Chiara | Visibile nel feed, poi rimosso | A | P2 | ok (A, Libreria Spaccanapoli, 22 nov) |
| TC-SOC-02 | Reazioni a un post | Marco | Conteggi per emoji corretti | A | P2 | ok (A): una reazione per utente, 👍 → ❤️ sostituisce |
| TC-SOC-03 | Segnalare un post | Marco | Segnalazione visibile all'admin | A | P2 | ok (A, 26 nov) (modale, "Segnalato", vista admin con il nome di chi segnala) |
| TC-SOC-04 | Seguire / smettere di seguire | Marco → Chiara | Contatori e liste aggiornati, notifica | A | P2 | ok (A): 0 → 1 → 0 follower |
| TC-SOC-05 | Scrivere ed eliminare una recensione | Marco → Chiara | Visibile sul profilo, una sola per coppia | A | P2 | ok (A, 22 nov): solo dopo prestito concluso |
| TC-SOC-06 | Feed personale | Marco | Post di chi segue | A | P3 | ok (A): aggiornamenti recenti e novità da chi segui |

### NOTIF — notifiche e tempo reale

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-NOTIF-01 | Notifica in tempo reale (SSE) a pagina aperta | Chiara + Marco | Compare senza ricaricare | B | P1 | ok (A, 24 nov): campanella e elenco aggiornati senza ricaricare; **clic su notifica con `loans.html` già aperta → BUG-062** → BUG-062 corretto in `fix/volumi-prestiti` (e2e ✓) · verificato (A, 25 nov) |
| TC-NOTIF-02 | Lista notifiche, segna come letta, segna tutte | Chiara | Contatore aggiornato | A | P2 | ok (A): 12 non lette dal server, filtri, lette alla chiusura |
| TC-NOTIF-03 | Eliminare una notifica | Chiara | Rimossa | A | P3 | API ok; l'interfaccia non permetteva di eliminare → × su ogni notifica (decisione dello sviluppatore, `fix/chiusura-test`) |

### STAT — statistiche

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-STAT-01 | Pagina statistiche: grafici con dati reali | — | Nessun dato del prototipo, nessun errore | A | P2 | ok (C: e2e ✓) |
| TC-STAT-02 | Home: libri in evidenza | — | Dati dal backend | A | P2 | ok (C: e2e ✓); dal 9 dic solo per gli ospiti |
| TC-STAT-03 | Statistiche della piattaforma dalle Impostazioni del profilo (9 dic: l'icona della barra è diventata quella dei preferiti) | Chiara | Link «Statistiche di Lookup» nella scheda Impostazioni; resta nel piede della pagina | A | P3 | e2e ✓ |
| TC-STAT-04 | Destinatari attivi (12 dic): sezione in fondo a Statistiche; nel primo mese «La raccolta è iniziata a …» con gli account attivi del mese, poi la media sugli ultimi sei mesi conclusi e la tabella per mese | ospite | Solo totali, nessun nome | A | P2 | Vitest e e2e ✓ |

### ADM — amministrazione

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-ADM-01 | Accesso negato a non admin | Chiara | 403 / redirect | A | P1 | ok (A, 24 nov): Marco su `admin.html` → home, API admin 403, nessun link admin |
| TC-ADM-02 | Utenti: elenco, ricerca, sospensione/riattivazione, conferma email, ruolo, eliminazione definitiva | Admin | Sospeso: escluso subito, contenuti nascosti; eliminato: dati cancellati | A | P1 | ok (A, 26 nov) (BUG-087 corretto in `fix/chiusura-test`) · e2e ✓ |
| TC-ADM-03 | Segnalazioni: rimuovi post / archivia segnalazioni | Admin | Effetto visibile nel feed | A | P2 | ok (A, 26 nov) |
| TC-ADM-04 | Volumi: elenco con tutti gli stati, nascondi/pubblica, modifica, eliminazione | Admin | Effetto reale su catalogo e dettaglio | A | P2 | ok (A, 26 nov) |
| TC-ADM-05 | Registro di audit | Admin | Azioni registrate | A | P2 | ok (A, 26 nov) |
| TC-ADM-06 | Job: stato e avvio manuale | Admin | Esecuzione visibile, metriche | A | P3 | ok (A, 26 nov: avvio manuale in coda e nel registro) |
| TC-ADM-07 | Motivazione delle restrizioni (8 dic, BUG-118): sospensione, eliminazione dell'account, volume nascosto o eliminato, foto tolta, post eliminato chiedono regola e fatti; l'interessato riceve email (e notifica nell'app); chi ha segnalato un post riceve l'esito; email alla revoca della sospensione | Admin | Nessuna restrizione senza motivazione; email con fatti, regola, come contestare | A | P1 | Vitest ✓, e2e ✓; da guardare a mano |
| TC-ADM-08 | Scheda «Contenuti illegali» (12 dic): segnalazioni da decidere con il contatore, decisione con motivazione («Nessuna violazione» o «Contenuto rimosso»), elenco dei decisi, link diretto `admin.html#dsa` dall'email di avviso | admin | Email dell'esito a chi ha segnalato, voce nel log | A | P1 | Vitest e e2e ✓; email da vedere in Mailpit |

### MOD — moderazione comunitaria (segnalazioni, giuria, avvertimenti, blocco)

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-MOD-01 | Segnalare una libreria: motivo, «Altro» con nota obbligatoria, seconda segnalazione negata | Roberto | Caso aperto, email e notifica alla libreria; avviso se già segnalata | A | P1 | ok (A, 1 dic) |
| TC-MOD-02 | Candidatura a giurato e decisione dell'amministratore | Chiara, Admin | «Candidatura inviata…»; accettata: email «Sei un giurato» | A | P1 | ok (A, 1 dic: candidatura e accettazione dall'interfaccia, altre 4 via API) |
| TC-MOD-03 | Risposta della libreria (una volta) ed estrazione della giuria | Lettori Erranti | Fase «In esame dalla giuria», 5 email «Sei nella giuria» | A | P1 | ok (A, 1 dic) (BUG-092) |
| TC-MOD-04 | Voto dei giurati, maggioranza di 3 su 5, voto dopo la chiusura negato | Chiara (UI), altri via API | Avvertimento al 3° voto; voto tardivo 409 `VOTING_CLOSED`; chi non ha votato vede «Chiuso» senza penalità | A | P1 | ok (A, 1 dic) |
| TC-MOD-05 | Avvertimento visto dalla libreria, notifiche d'esito a chi ha segnalato | Lettori Erranti, Roberto | Profilo: avvertimenti 1 su 3, motivazione della giuria; Roberto: notifica d'esito senza email | A | P1 | ok (A, 1 dic) (BUG-092, 095) |
| TC-MOD-06 | Riesame: richiesta dal profilo, decisione dell'amministratore con motivazione obbligatoria | Lettori Erranti, Admin | Senza motivazione non parte; «Ricorsi decisi» con esito; email d'esito | A | P1 | ok (A, 1 dic) (BUG-094) |
| TC-MOD-07 | Giurati insufficienti (meno di 5 idonei): il caso passa all'amministratore | Roberto → Chiara, Admin | «Da decidere · giurati insufficienti», archiviazione dall'interfaccia | A | P1 | ok (A, 1 dic); esclusione per prestito in corso con la libreria verificata (Anna) |
| TC-MOD-08 | Terzo avvertimento: blocco, accesso negato, link personale, libreria nascosta | Admin, Lettori Erranti | Conferma che avvisa del blocco; login: «account bloccato per avvertimenti ripetuti»; pagina con dati scaricabili e riesame; libreria «non trovata» | A | P1 | ok (A, 1 dic) (BUG-093); scaricamento verificato con la richiesta, senza salvare il file |
| TC-MOD-09 | Riesame accolto sull'avvertimento del blocco: sblocco | Admin | Account attivo, libreria visibile, email «Avvertimento annullato» e «di nuovo attivo», link personale non più valido | A | P1 | ok (A, 1 dic) |
| TC-MOD-10 | Prestito in corso con un account bloccato: chiusura da chi resta | Anna | Avviso e pulsanti «Ho restituito» / «Chiudi senza restituzione»; prestito «Restituito» | A | P1 | ok (A, 1 dic) |
| TC-MOD-11 | Rinuncia al ruolo e revoca dall'amministratore | Giulia, Admin | Modulo di candidatura di nuovo visibile; revocato con nota in «Giurati revocati», «Reintegra» | A | P2 | ok (A, 1 dic) |
| TC-MOD-12 | Layout a 375 px: profilo (giuria), amministrazione (casi, ricorsi, giurati), libreria | vari | Nessuno scorrimento orizzontale | A | P2 | ok (A, 1 dic) |
| TC-MOD-13 | Reiscrizione con l'email di un account eliminato dopo il blocco | — | `EMAIL_BLOCKED` | V | P2 | solo Vitest: serve attendere 30 giorni o intervenire sul database |

### UI — aspetto e animazioni (6 dic 2026)

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-UI-01 | Nome delle icone della barra al passaggio del mouse e con il Tab | — | Pillola scura sotto l'icona, nessun secondo suggerimento del browser | A | P3 | e2e ✓; da guardare a mano |
| TC-UI-02 | Schede dei volumi: cornice, copertina che ruota al passaggio (home, librerie, profilo) | — | Rotazione leggera; ferma con «riduci animazioni» e su touch | A | P3 | da guardare a mano |
| TC-UI-03 | Segnalibro dei volumi salvati: cuore messo e tolto | Marco | Il segnalibro scende e risale; presente fra i preferiti (dal 9 dic in `preferiti.html`, dal 13 dic `favorites.html`) | A | P3 | e2e ✓; da guardare a mano |
| TC-UI-04 | Logo: animazione al passaggio, diversa dalla precedente, in più pagine | — | Una delle quattro animazioni; ferma con «riduci animazioni» | A | P3 | e2e ✓; da guardare a mano |

| TC-UI-05 | Copertina che non arriva (9 dic): titolo, frase a rotazione, disegno dell'immagine spezzata e bottone «Ricarica la copertina» solo dopo il fallimento di tutte le fonti; nelle miniature solo il bottone | — | Niente scritta «image not available»; il bottone non apre il volume; riprovando arriva | A | P3 | e2e ✓ (risposte simulate); a mano bloccando le fonti in DevTools |
| TC-UI-06 | Generi (12 dic): nessuna etichetta «Ragazzi» su «Albi illustrati»; il menu «Generi» della barra non ha più «Tutti i generi e sottogeneri»; nell'elenco dei generi senza ricerca solo le macro-aree | ospite | — | A | P3 | e2e ✓ |
| TC-UI-07 | Icona nella scheda del browser (13 dic): la stessa icona di Lookup in tutte le pagine, anche con il tema scuro del browser e nei preferiti | ospite, admin | — | A | P3 | e2e ✓; da vedere a mano in Chrome, Edge, Firefox |

### HOME — home da autenticati e preferiti (9 dic 2026)

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-HOME-01 | Storie delle librerie vicine: anello colorato con volumi nuovi o tornati disponibili, storia a tutto schermo (novità, invito alla libreria, pausa, frecce, Esc), anello grigio dopo la visita anche su un altro dispositivo | Chiara, Marco | Prima le librerie con novità, poi per distanza; con «riduci animazioni» niente avanzamento automatico | A | P1 | e2e ✓ (novità simulata) e axe della storia; da provare a mano sul telefono |
| TC-HOME-02 | «Da leggere vicino a casa»: selezione per te a pagine (scorrendo o «Mostra altri»), distanza sulle schede, scheda di una libreria ogni 8 volumi; niente volumi propri o già con il cuore | Chiara | Generi dei preferiti in cima; mai due volumi di fila della stessa libreria | A | P2 | e2e ✓ + Vitest (punteggio e varietà) |
| TC-HOME-03 | «I tuoi preferiti» dall'icona libro-cuore: preferiti disponibili, poi in prestito; novità da chi segui; aggiornamenti | Marco | Icona al posto delle statistiche in tutte le pagine, `aria-current` sulla pagina | A | P2 | e2e ✓ |
| TC-HOME-04 | Distanze senza posizione nel profilo (10 dic): la home chiede la posizione al browser una volta per sessione e ricarica storie e selezione con i km; se negata, invito «Usa la mia posizione» / «impostala nel profilo» | Account senza punto | Km sulle schede con il consenso | A | P1 | e2e ✓ (posizione simulata); da provare a mano |
| TC-HOME-05 | Barra da ospite (10 dic): solo mappa e «Registrati / Accedi»; niente preferiti, prestiti, pubblica | — | | A | P3 | e2e ✓ |
| TC-HOME-06 | Home da ospite (11 dic): dopo «Usa la mia posizione» i libri in evidenza mostrano la distanza dalla libreria; senza posizione solo il quartiere | ospite | km su tutte e quattro le schede | A | P2 | e2e ✓; da provare a mano |
| TC-HOME-07 | Preferiti (13 dic): indirizzo `favorites.html` (`preferiti.html` reindirizza); indice a lato con le tre parti, scorrimento morbido e parte attiva; su telefono indice richiudibile in cima; «Carica altri aggiornamenti» a gruppi di dieci, sparisce alla fine | demo.lettrice | Nessun doppione dopo «Carica altri» | A | P2 | e2e ✓; da provare a mano |

### Copertura automatica (Playwright, `e2e/`)

`npm run test:e2e` con lo stack avviato (anche da `verify.ps1`). I casi qui
sotto restano da provare a mano per l'usabilità, ma il comportamento è
controllato a ogni verifica.

| Test | Casi |
|---|---|
| `01-pagine`: tutte le pagine da ospite e da admin | apertura senza errori JS, solo risorse del sito (salvo OSM, Open Library con archive.org e Google Books), pie' di pagina e versione, nessun campo mancante nel testo; TC-AUTH-13 (rimando all'accesso con ritorno); TC-STAT-01/02 |
| `01-pagine`: statistiche, libreria | TC-STAT-01 dettaglio di un libro; TC-BOOK-06 schede con genere e città |
| `01-pagine`: dic 2026 | TC-GEO-05/06 area e disponibili; TC-BOOK-13 catalogo; TC-BOOK-14 copertine; TC-AUTH-18/19 iscrizione; TC-UI-01…04 barra, schede, segnalibro, logo; ritorno dopo l'accesso con la scheda (BUG-103) |
| `02-percorso` 1 | TC-AUTH-01 (iscrizione con volume), TC-AUTH-14 (accesso negato prima della conferma, nuovo invio), TC-AUTH-05 (link da Mailpit, volume pubblico dopo la conferma) |
| `02-percorso` 2 | TC-BOOK-01 pubblicazione da `add-book` (genere scelto dall'elenco), TC-BOOK-11 foto della copertina in modifica (anteprima, immagine nel dettaglio, miniatura nella libreria), TC-BOOK-06 libreria con 2 volumi |
| `02-percorso` 3 | TC-LOAN-01 da ospite (finestra → iscrizione → link con ritorno al volume → richiesta ritrovata e inviata) |
| `02-percorso` 4 | TC-LOAN-03/04/07/08 (accetta, consegnato, restituzione, conferma) |
| `02-percorso` 5 | TC-ADM-02 sospensione (API 401, accesso "sospeso") e riattivazione |
| `02-percorso` 6 | TC-AUTH-11 nuova password dal link dell'email |
| `02-percorso` 7–8 | TC-AUTH-17 eliminazione dal profilo (email, prestito cancellato); TC-ADM-02 eliminazione definitiva con conferma scritta |

Accessibilità automatica: `03-accessibilita` (axe-core, WCAG 2.1 A/AA) su 16
indirizzi da ospite e 12 da amministratore (comprese le schede di
Impostazioni e quella dei contenuti illegali), a 1280 e 375 px, più finestra del
prestito, pannello delle notifiche e tabelle dei grafici.

### PWA / LEG / Errori

| ID | Caso | Account | Atteso | Modo | Prio | Stato |
|---|---|---|---|---|---|---|
| TC-A11Y-01 | Navigazione da tastiera: home, Esplora (ricerca, segnaposti, riquadro), dettaglio e richiesta di prestito, pubblicazione con foto, prestiti, profilo e schede | — | Tutto raggiungibile e usabile con Tab, Invio, Esc; focus sempre visibile; ordine sensato | B | P1 | da fare (lo sviluppatore) |
| TC-A11Y-02 | Lettore di schermo (NVDA su Windows): stessi percorsi | — | Nomi, stati (filtri premuti, notifiche non lette) e tabelle dei grafici letti correttamente | B | P2 | da fare (lo sviluppatore) |
| TC-A11Y-03 | Testo ingrandito al 200% e a 375 px | — | Nessun contenuto tagliato o sovrapposto | B | P2 | da fare (lo sviluppatore) |
| TC-DB-01 | Script SQL: `node scripts/export-sql.mjs` con lo stack Docker, poi i tre file caricati con psql in un database vuoto | — | File rigenerati senza differenze nella struttura; database caricato con utenti, volumi e comuni | B | P2 | da fare (lo sviluppatore; provato nel banco della sessione con `PG_LOCAL=1`) |
| TC-SEED-01 | Dati di prova in cinque città (11 dic): 51 utenti, 369 volumi; librerie a Bari, Roma, Milano, Pisa con volti, aspetto, consigliati, prestiti, recensioni; volumi verificati su Open Library | ospite, Chiara | Ogni nuova libreria con volumi ha almeno una recensione; dati dei volumi coerenti con l'ISBN | A | P2 | Vitest e e2e ✓; da provare a mano |
| TC-SEED-02 | Account dimostrativi (12 dic): demo.lettrice, demo.prestiti, demo.ente, demo.nuovo come descritti nel README | i quattro | — | M | P1 | da provare a mano |
| TC-PWA-01 | Installazione PWA | — | Installabile | B | P3 | da fare |
| TC-PWA-02 | Backend spento: pagine | — | Banner "Server non raggiungibile", **nessun dato finto** (decisione 20 nov) | A | P1 | ok con BUG-070 (25 nov) → corretto in `fix/chiusura-test` |
| TC-PWA-03 | ~~Modalità demo esplicita~~ | — | Rinunciata il 20 nov | — | — | n/a |
| TC-LEG-01 | Privacy e termini | — | Raggiungibili, testi coerenti con il backend reale | B | P3 | testi coerenti (BUG-071, 072 corretti in `fix/chiusura-test`); titolare, dati di prova fittizi e licenza GPL v3 inseriti (PR 0099) |
| TC-LEG-02 | Segnalazione di un contenuto illegale (12 dic): dal piede di una pagina di volume il modulo ha già l'indirizzo; senza nome ed email non parte (tranne «Abusi su minori»); buona fede obbligatoria; conferma con il codice ed email di ricezione in Mailpit; al sesto invio in 15 minuti «Troppe segnalazioni» | ospite | — | A | P1 | e2e ✓; email e limite da provare a mano |
| TC-DEV-01 | `api-test.html` | — | Decidere: rimuovere o escludere dalla build | — | P3 | n/a: `api-test.html` eliminata nel ramo 5 |
