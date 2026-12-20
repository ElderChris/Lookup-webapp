# Checklist dello sviluppatore (modo B) — dal 24 novembre 2026

Base iniziale: `develop` @ 8a4a0ac (PR #30); dal 10 dic `develop` @ 323da91 (+ `feature/libreria-personalizza`). Stack avviato con `verify.ps1`.
Risposta in chat: "B-n ok" oppure "B-n ko: cosa vedi".

| # | Casi | Esito |
|---|---|---|
| B-1 | TC-LOAN-12, TC-NOTIF-01, TC-LOAN-04, TC-LOAN-10 (due browser, tempo reale) | fatto da Claude (24 nov, due origini): ok; trovato BUG-062 |
| B-2 | BUG-029 (niente lampo della versione ospite) | ok (25 nov, anche nel Chrome dello sviluppatore: "Registrati / Accedi" mai visibile) |
| B-3 | BUG-056, BUG-066, TC-PWA-01 (moduli non ricaricati, service worker, installazione) | ok (25 nov, Claude in Chrome) tranne l'installazione: allo sviluppatore (passo 4) |
| B-4 | TC-PROF-02, TC-GEO-02 (posizione dal browser) | allo sviluppatore a mano: nella scheda guidata dall'estensione la richiesta di permesso si chiude da sola |
| B-5 | TC-PROF-03 (preferenze viste da un altro browser) | fatto da Claude (24 nov): ok |
| B-6 | TC-PROF-07, TC-GEO-04 (vista mobile) | ko → BUG-065/067, corretti (PR #30); ok a 375 px nei test nel browser e dal vivo (25 nov); facoltativo: telefono vero |
| B-7 | TC-PWA-02 (server spento) | ok con riserva (25 nov): BUG-070 (segnaposto della home) |
| B-8 | TC-LEG-01, BUG-008 (dati del titolare) | testi coerenti; BUG-071, BUG-072; titolare, dati fittizi e licenza inseriti (PR 0099): rileggere privacy §1 e termini §1 e §8 |
| B-9 | TC-AUTH-18/19, TC-BOOK-14, TC-UI-01…04 (migliorie di dicembre) | da fare (nessun esito registrato al 9 dic) |
| B-10 | TC-PROF-08 (persona che diventa ente) | da fare (nessun esito registrato al 9 dic) |
| B-11 | TC-GEO-07/08 (barra di ricerca, risultati a griglia) | da fare (nessun esito registrato al 9 dic) |
| B-12 | TC-PROF-10, TC-LOAN-DBG, TC-AUTH-20, TC-SOC-FEED | da fare (nessun esito registrato al 9 dic) |
| B-13 | TC-GEO-09 (scheda della libreria sulla mappa) | da fare (nessun esito registrato al 9 dic) |
| B-14 | TC-ADM-07 (motivazione delle restrizioni) | da fare (nessun esito registrato al 9 dic) |
| B-15 | TC-AUTH-21, BUG-119 (primi libri, libreria subito aperta) | da fare (nessun esito registrato al 9 dic) |
| B-16 | TC-BOOK-15 (dati dall'ISBN, fotocamera) | da fare (nessun esito registrato al 9 dic) |
| B-17 | TC-UI-05, TC-HOME-01…03, TC-STAT-03 (copertina che non arriva, storie, selezione per te, preferiti) | da fare |
| B-18 | TC-PROF-11, TC-BOOK-16, TC-PROF-10 (pagina della libreria, pannello «Aspetto») | da fare |
| B-19 | TC-HOME-04/05, TC-GEO-10, TC-LOAN-SIM (correzioni del 10 dic sera) | da fare |
| B-20 | TC-LOAN-TODO, TC-PROF-12/13, TC-BOOK-17 (prestiti, scaffale, enti) | da fare |
| B-21 | TC-PROF-14 (libreria e impostazioni in una pagina) | da fare |
| B-22 | TC-SEED-01 (dati di prova in cinque città) | da fare |
| B-23 | TC-HOME-06 (distanza nei libri in evidenza) | da fare |
| B-24 | TC-BOOK-18 (volume in prestito, «Avvisami») | da fare |
| B-25 | TC-PROF-15 (Impostazioni, conferma dell'email) | da fare |
| B-26 | TC-PROF-16 (Aspetto) | da fare |
| B-27 | TC-PROF-17 (testata, «Segui») | da fare |
| B-28 | TC-BOOK-19 (pagina del volume) | da fare |
| B-29 | TC-SEED-02 (account dimostrativi) | da fare |
| B-30 | TC-BOOK-20, TC-GEO-11, TC-UI-06, TC-PROF-18 (correzioni del 12 dic) | da fare |
| B-31 | TC-LEG-02, TC-ADM-08, TC-STAT-04 (segnalazioni di contenuti illegali, destinatari attivi) | da fare |
| B-32 | TC-UI-07 (icona nella scheda), README (password degli account) | da fare |
| B-33 | TC-BOOK-21, TC-LOAN-13, TC-HOME-07 (volume, prestiti, pagina dei preferiti) | da fare |


## Passi dettagliati (25 nov)

Tutto in **Chrome** (non nel browser integrato dell'app), su `http://localhost:8080`.

### B-3 — Service worker, moduli e installazione (BUG-056, BUG-066, TC-PWA-01)
1. F12 → Application → Storage → "Clear site data"; chiudere gli strumenti e ricaricare la home.
   Atteso: Application → Service workers: `sw.js` "activated and is running".
2. Aprire `register.html` subito dopo e compilare il primo passo lentamente (~15 s).
   Atteso: la pagina non si ricarica, i campi restano compilati.
3. Accedere (Marco), aprire impostazioni, prestiti e una libreria. Application → Cache storage.
   Atteso: solo le cache della versione corrente (`lookup-vNN-static` e `lookup-vNN-runtime`: v80 con la 3.0.0-beta.13, v81 dopo la PR 0107); nessuna voce `/api/`; nessuna cache di versioni precedenti.
4. Home → "Installa l'app" (o icona di installazione nella barra degli indirizzi).
   Atteso: richiesta di installazione di Chrome; installata, si apre in una finestra propria con nome e icona Lookup.

### B-4 — Posizione dal browser (TC-PROF-02, TC-GEO-02)
1. Marco → Impostazioni → "📍 Usa la mia posizione attuale" → Consenti.
   Atteso: il punto si sposta sulla posizione del PC (sul fisso può essere approssimata); "Salva" → "Profilo salvato"; ricaricando resta. (La posizione originale di Marco la ripristina Claude.)
2. Finestra in incognito (ospite) → Esplora: il raggio è disattivato con "📍 usa la mia posizione" → **Blocca**.
   Atteso: messaggio "Posizione non disponibile o permesso negato.", raggio sempre disattivato, nessun errore.
3. Lucchetto nella barra → Posizione → Consenti, ricaricare, "📍 usa la mia posizione".
   Atteso: raggio attivo, "Distanza dalla posizione attuale del dispositivo."; con il raggio a 20 km e ricerca "Napoli": compaiono solo i volumi entro 20 km dalla tua posizione (da Bari nessuno, con "Nessun libro trovato…"); riportando il raggio a "Qualsiasi distanza" tornano tutti.

### B-7 — Server spento (TC-PWA-02)
1. `docker compose stop api`.
2. Da ospite e da autenticato aprire home, libreria, esplora, prestiti.
   Atteso: avviso "Server non raggiungibile…"; sulle pagine riservate "Server non raggiungibile. Non è stato possibile verificare l'accesso" con "Riprova" (nessun rimando al login); nessun dato vecchio o di esempio; nessuna "Demo offline".
3. `docker compose start api`, attendere ~15 s, "Riprova".
   Atteso: pagine di nuovo normali, ancora autenticato.

### B-8 — Testi legali (TC-LEG-01, BUG-008)
1. Rileggere `privacy.html` e `terms.html`.
   Atteso: testi coerenti con il servizio (dati sul server, cookie tecnico di sessione, email, mappe OSM e copertine da Open Library (server di archive.org) e Google Books, esportazione ed eliminazione dell'account, iscrizioni non confermate cancellate dopo 30 giorni).
2. Segnaposto da compilare: privacy `[denominazione del titolare]`, `[indirizzo]`, `[email di contatto]`, `[contatti DPO, se presente]`; termini `[denominazione del gestore]`, `[email di contatto]`.
   Decisione dello sviluppatore: dati da inserire oppure "a cura del gestore".

### B-2 e B-6 (facoltativi)
- B-2: da autenticato ricaricare più volte home e libreria: mai, nemmeno per un istante, "Registrati / Accedi".
- B-6: se possibile su un telefono vero nella stessa rete (indirizzo del PC al posto di localhost: l'accesso potrebbe non funzionare per l'origine diversa; in quel caso basta la vista dispositivo di Chrome, Ctrl+Shift+M).

### B-9 — Migliorie di dicembre da guardare (TC-AUTH-18/19, TC-BOOK-14, TC-UI-01…04)
1. Registrazione su schermo largo e a 375 px: due schede (Persona, Ente) con icone, campi allineati anche scegliendo Ente; una persona senza volumi al passo 3 vede «Completa l'iscrizione».
2. Home ed Esplora: «Noi del rione Sanità», Il ventre di Napoli, Elegie duinesi, I Viceré, Pinocchio mostrano la copertina (da Google Books).
3. Home e librerie: cornice delle schede e copertina che ruota al passaggio; mettendo e togliendo il cuore il segnalibro scende e risale.
4. Barra: nome delle icone sotto al passaggio del mouse e con il Tab. Logo: un'animazione diversa a ogni passaggio, anche in Prestiti e Privacy.
5. Con «riduci animazioni» di Windows attivo: niente rotazioni né animazioni del logo.

### B-10 — Persona che diventa Ente (TC-PROF-08)
1. Come Chiara: menu dell'avatar con «Diventa un ente» e «Nuovo»; in «Impostazioni» → «Profilo e account» la riga «Tipo di account: Persona» e «Rappresenti un ente? Trasforma il profilo».
2. «Continua», poi «Trasforma in ente» senza la dichiarazione: messaggio e focus sulla casella. Completare: messaggio «Fatto», email in Mailpit, notifica.
3. Profilo con la denominazione, volumi presenti; «Profilo e account» con i dati dell'ente; voce del menu sparita.
4. A 375 px la tabella di «Cosa cambia» è a schede.
5. Rifare il seed dopo la prova (`verify.ps1 -Reseed`).

### B-11 — Ricerca nella barra e risultati a griglia (TC-GEO-07/08)
1. Da Prestiti o Statistiche: cercare «Camilleri» dalla barra in alto; si apre Esplora con i risultati e il testo nel campo.
2. «Generi» → Narrativa: Esplora con il genere fra le pastiglie. Esc chiude il menu.
3. Ricerca «Napoli»: togliere le pastiglie una alla volta, ordinare per titolo, ingrandire e ridurre la mappa, «Cerca in quest'area» dalla mappa grande.
4. A 1000 px e a 375 px: barra in seconda riga; «Filtri» e «Mappa»; due copertine per riga.

### B-12 — Migliorie del 7 dicembre (TC-PROF-10, TC-LOAN-DBG, TC-AUTH-20, TC-SOC-FEED)
1. Dal 9 dic dal pannello «Aspetto» della propria libreria: scegliere un'icona (come Chiara e come la Biblioteca Sanità); controllarla su copertina, profilo, barra, mappa di Esplora, una recensione e un post. Tornare a «Iniziale».
2. Da ospite: un volume → cuore → iscrizione completa con l'avviso; dopo la conferma il volume è fra i salvati.
3. Come Marco: richiedere un prestito a Chiara e portarlo a termine con «Avanza al passo successivo»; come Chiara, notifiche ricevute.
4. Come Chiara: seguire una biblioteca e controllare il feed.
5. Rifare il seed dopo la prova (`verify.ps1 -Reseed`).

### B-13 — Scheda della libreria sulla mappa (TC-GEO-09)
1. Esplora: spostare la mappa, poi cliccare un segnaposto: «Cerca in quest'area» sparisce e il nome si legge; chiudendo la scheda il pulsante torna.
2. Scheda di un ente (Biblioteca della Sanità) e di una persona (Chiara): tipo, zona, recensioni, volumi, disponibili, follower.
3. «Mostra i volumi»: la pagina scende ai risultati, solo i volumi di quella libreria, pastiglia «Libreria: …», riga «Volumi di …»; «Torna alla mappa» risale.
4. «Cerca in quest'area»: la pagina scende ai risultati. Ricaricare un link con `?libreria=`: stessi volumi.
5. A 375 px: la scheda non tocca i pulsanti dello zoom.

### B-14 — Motivazione delle decisioni dell'amministrazione (TC-ADM-07)
1. Amministrazione → Utenti: «Sospendi» Marco; «Sospendi» resta spento finché mancano regola e fatti. Sospendere e leggere l'email in Mailpit (fatti, regola con il link, come contestare).
2. «Riattiva»: email «Il tuo account è di nuovo attivo».
3. Volumi: nascondere un volume di Chiara con una motivazione; come Chiara, notifica con il motivo e il link al volume.
4. Come Marco segnalare un post; come amministratore eliminarlo con una motivazione: l'autore riceve notifica ed email, Marco l'esito. Rifare con «Archivia segnalazioni»: Marco riceve «resta online».
5. Termini, punto 7: il testo dice quello che succede. Rifare il seed dopo la prova (`verify.ps1 -Reseed`).

### B-15 — Iscrizione, primi libri e libreria subito aperta (TC-AUTH-21, BUG-119)
1. Iscrizione come persona fino al passo 3: «Aggiungi libro» e sotto «Aggiungo più tardi». Aprire i campi e premere «Conferma libro» vuoto: errori nei campi. Aggiungere un libro, poi un altro; toglierne uno.
2. A 375 px lo stesso passo; il passo 2 senza motto, la biografia accetta 5 caratteri.
3. Completare con «Aggiungo più tardi», confermare l'email: il profilo dice «manca solo il primo volume», nessun «Apri la mia libreria».
4. Scheda Post → «Aggiungi il primo volume»: si apre il modulo del volume e ci resta.
5. «Profilo e account» senza motto; Statistiche con «con volumi · senza volumi». Rifare il seed dopo la prova (`verify.ps1 -Reseed`).

### B-16 — Dati del libro dall'ISBN e lettore del codice a barre (TC-BOOK-15)
1. Come Chiara, «Pubblica un volume»: incollare l'ISBN di 3-4 libri di casa (uno italiano recente, uno vecchio, uno straniero) e premere Cerca; controllare cosa viene trovato, i campi da controllare e quelli da inserire. Un ISBN con un'ultima cifra sbagliata: errore nel campo.
2. Sul computer con la webcam, su `http://localhost:8080`: «Scansiona» e inquadrare il codice a barre del libro.
3. Sul telefono la fotocamera funziona solo con https o localhost: con Android e il cavo, in Chrome `chrome://inspect` → «Port forwarding» 8080 → `localhost:8080` e aprire `http://localhost:8080` sul telefono; su iPhone serve un indirizzo https (per esempio la prova sul server del gestore).
4. Iscrizione: aggiungere un libro dall'ISBN; dopo la conferma il volume ha la copertina.
5. Facoltativo: creare una chiave della «Books API» di Google e metterla in `GOOGLE_BOOKS_API_KEY`, poi rifare il punto 1. Rifare il seed dopo la prova (`verify.ps1 -Reseed`).

### B-17 — Home da autenticati e preferiti (TC-UI-05, TC-HOME-01…03, TC-STAT-03)
1. Come Chiara, sul telefono o a 375 px: fila delle storie che scorre; una storia con l'anello colorato si apre a tutto schermo, avanza da sola, si ferma con la pausa; l'ultima schermata porta alla libreria; chiusa, l'anello è grigio (anche ricaricando o da un altro browser).
2. «Da leggere vicino a casa»: scorrendo arrivano altri volumi; la distanza sulle schede; una scheda di libreria fra i volumi.
3. Icona libro-cuore → «I tuoi preferiti»: cuore su un volume disponibile e su uno in prestito, i due gruppi; novità e aggiornamenti dai profili seguiti.
4. Profilo → Impostazioni → «Statistiche di Lookup».
5. DevTools → Network → bloccare `covers.openlibrary.org` e `books.google.com`: frase, disegno e bottone di ricarica; sbloccati, il bottone fa arrivare la copertina.

### B-18 — Pagina della libreria e «Aspetto» (TC-PROF-11, TC-BOOK-16, TC-PROF-10)
1. Come Chiara, sulla propria libreria: «Aspetto» → provare i 7 sfondi, le 3 disposizioni e l'ordine: tutto cambia subito; «Annulla» torna com'era.
2. Scegliere 2 volumi consigliati con una descrizione, sfondo e disposizione; «Salva». Da un'altra finestra in incognito la pagina è uguale.
3. Notte: intestazione e stelle leggibili. Scaffale con i dorsi; Vetrina con il primo volume grande.
4. «Profilo e account»: niente colori; il collegamento all'aspetto apre il pannello sulla libreria.
5. Rimettere Carta, Griglia e nessun consigliato (o `verify.ps1 -Reseed`).

### B-19 — Correzioni del 10 dicembre sera (TC-HOME-04/05, TC-GEO-10, TC-LOAN-SIM)

1. Da ospite in home: nella barra niente icona dei preferiti (ramo `fix/preferiti-ospite`).
2. Con l'account senza posizione (c.a@a.it): aprire la home, consentire la posizione al browser → le schede «Da leggere vicino a casa» mostrano i km in basso a destra. Negandola compare l'invito (`fix/distanza-posizione-browser`).
3. Esplora: con «Usa la mia posizione» muovere il raggio → solo il cerchio, mappa grande, nessun risultato; premere «Cerca» → risultati; muovere di nuovo il raggio → si aggiornano (`fix/esplora-raggio`).
4. Prestiti: chiedere un volume, aprire il prestito, premere più volte «Avanza al passo successivo» → in chat un messaggio dell'altra persona per ogni passo, nessun avviso in alto, notifiche nella campanella (`feature/prestiti-simulazione`).

### B-20 — Prestiti, scaffale ed enti (11 dic; TC-LOAN-TODO, TC-PROF-12/13, TC-BOOK-17)

1. Prestiti: da Marco chiedere un volume di Chiara; come Chiara in Prestiti compare «Tocca a te» con Accetta/Rifiuta; dopo «Volume consegnato» il riquadro sparisce (`feature/prestiti-da-fare`).
2. Libreria di Marco (Scaffale): copertine in piedi sui ripiani con il cartellino; sul telefono tre per ripiano (`feature/scaffale-esposizione`).
3. Librerie degli enti (con `-Reseed`): Biblioteca Rione Sanità istituzionale su Marmo con lo schedario, Libreria Spaccanapoli con l'insegna su Tufo, Lettori Erranti con la bacheca su Mattoni; come ente «Aspetto» mostra 11 sfondi e Schedario, come persona 7 e 3 (`feature/enti-testate`).
4. Pagina di un volume e catalogo stampabile: niente editore (`chore/campi-volume`).

### B-21 — Libreria e profilo in una pagina (11 dic; TC-PROF-14)

1. Come Chiara aprire la propria libreria dal menu dell'avatar («La tua libreria»): indice fisso che segue lo scorrimento, pulsanti «Pubblica un volume», «Scrivi un aggiornamento», «Impostazioni».
2. «Scrivi un aggiornamento»: il cursore va nel campo; pubblicare un post, poi cancellarlo.
3. «✎ Aspetto» nell'indice: pannello in basso, scegliere sfondo e Scaffale guardando la pagina sopra; «Annulla» torna com'era, «Salva» lo rende visibile.
4. «Impostazioni»: Statistiche aperta, poi Recensioni, Giuria, Preferenze (pausa dei prestiti, link a Profilo e account, esportazione dei dati).
5. Da una notifica di recensione o di reazione a un post si apre la propria libreria nella sezione giusta.
6. Sul telefono: indice che scorre di lato, Impostazioni con il menu in alto.

### B-22 — Dati di prova in cinque città (11 dic; TC-SEED-01; con `-Reseed`)

1. Esplora da ospite su Bari, Roma, Milano e Pisa: una decina di segnaposti per città, distanze sensate.
2. Una libreria di lettore per città (es. Rosanna a Bari, Silvia a Roma): volto, bio, consigliati, almeno una recensione con le stelle.
3. Un ente per città (es. Libreria La Gatta Lettrice a Roma, Biblioteca Condominiale Bovisa a Milano): testata, orari, aggiornamenti.
4. Due volumi a caso: titolo, autore, anno e pagine coerenti con l'ISBN (cercarlo su openlibrary.org).
5. Michele (Bari) e Filippo (Pisa) non hanno volumi: la libreria vuota si vede bene.

### B-23 — Distanza nei libri in evidenza (11 dic; TC-HOME-06)

1. Da ospite, in home: i «Libri in evidenza» mostrano solo il quartiere.
2. «Usa la mia posizione» nelle «Librerie vicino a te», consentire al browser: i quattro libri in evidenza mostrano i km in basso a destra.

### B-24 — Volume in prestito e «Avvisami» (12 dic; TC-BOOK-18)

1. Da ospite, in home un libro in evidenza in prestito (o una libreria con un volume in prestito): al clic l'etichetta «in prestito» pulsa, il dettaglio si apre e lì «In prestito» vibra e «Avvisami» si accende da solo. Provare anche scaffale e schedario.
2. Nel dettaglio: clic su «In prestito», l'etichetta vibra e il box si accende; «Avvisami via email» porta all'iscrizione.
3. Con `demo.lettrice@lookup.test`: «Avvisami» su un volume in prestito non tra i preferiti; poi «Annulla l'avviso».
4. Con `demo.prestiti@lookup.test` consegnare un volume che qualcuno ha tra i preferiti e confermare un rientro: in Mailpit le email «è in prestito» e «è di nuovo disponibile».

### B-25 — Impostazioni e conferma dell'email (12 dic; TC-PROF-15)

1. Nella propria libreria un solo pulsante «⚙ Impostazioni» (in testata); menu dell'avatar e piè di pagina dicono «Impostazioni».
2. Nella pagina: titolo «Impostazioni», scheda «Preferenze».
3. Nuova iscrizione: il link di conferma in Mailpit porta alla propria libreria.

### B-26 — Aspetto (12 dic; TC-PROF-16)

1. «✎ Aspetto»: il pannello sale con un'animazione; scegliere uno sfondo e cliccare sulla pagina: salva e chiude. Esc invece scarta.
2. Con `demo.nuovo@lookup.test`: disposizione grigia con «Pubblica almeno un volume per personalizzare questo aspetto».
3. «+» dopo le icone: caricare una foto; passare sull'avatar della libreria: «Cambia foto», menu carica / togli.
4. Sul telefono: pannello leggibile, scelte comode.

### B-27 — Testata e «Segui» (12 dic; TC-PROF-17)

1. Una libreria qualsiasi: quattro medaglie (recensioni, follower, disponibili, prestiti) che salgono all'apertura.
2. Da ospite «Segui» porta all'iscrizione; dopo la conferma si torna alla libreria già seguita.
3. Con l'accesso: «Segui» salta con le scintille, diventa «Segui già», il numero sale; «Smetti di seguire» lo riporta.

### B-28 — Pagina del volume (12 dic; TC-BOOK-19)

1. Passare il mouse sulla copertina (si inclina), cliccarla: si apre come un libro con nota, stato e proprietario; «Chiudi il volume» la richiude.
2. «Mi piace»: il cuore batte e lancia piccoli cuori.
3. Chiedere un prestito: timbro «Richiesta inviata» prima di passare ai prestiti.
4. Sul telefono: copertina aperta tutta visibile.

### B-29 — Account dimostrativi (12 dic; TC-SEED-02; con `-Reseed`)

1. Accesso con i quattro account `demo.*@lookup.test` e controllo che mostrino quanto scritto nel README.
2. `demo.prestiti`: «Tocca a te» con tre azioni, chat con messaggi non letti, un prestito scaduto.

### B-30 — Correzioni del 12 dic (TC-BOOK-20, TC-GEO-11, TC-UI-06, TC-PROF-18; con `-Reseed`)

1. Un volume qualsiasi: clic sulla copertina, il libro si apre alla stessa grandezza e nota, stato e proprietario si leggono bene. Anche sul telefono, senza scorrere di lato.
2. Esplora senza parole cercate: alzare il raggio. I volumi trovati compaiono subito sotto, la mappa resta grande. Scrivere una parola: la mappa torna piccola.
3. Menu «Generi» della barra: niente «Tutti i generi e sottogeneri». «Albi illustrati» senza l'etichetta «Ragazzi».
4. «✎ Aspetto»: lo sfondo «Notte» non c'è più (sei sfondi per le persone). Le librerie di Marco, Daniele, Filippo e Beatrice hanno Legno o Mappa.

### B-31 — Segnalazioni di contenuti illegali e destinatari attivi (TC-LEG-02, TC-ADM-08, TC-STAT-04)

1. Da ospite, dalla pagina di un volume: «Segnala un contenuto illegale» in fondo alla pagina. Il modulo ha già l'indirizzo del volume.
2. Inviare senza nome ed email: errore. Con «Abusi su minori» nome ed email diventano facoltativi.
3. Inviare con nome ed email: conferma con il codice; in Mailpit l'email «Abbiamo ricevuto la tua segnalazione» e quella agli amministratori.
4. Da amministratore: scheda «Contenuti illegali» con il contatore. Scrivere una motivazione e scegliere l'esito: in Mailpit l'email «Esito della tua segnalazione» con i mezzi di ricorso; nel log la voce `dsa_notice.decide`.
5. Statistiche, in fondo: «Destinatari attivi». Nel primo mese c'è la frase sulla raccolta appena iniziata.
6. Rileggere termini §1 e §6 e privacy §2 e §7 (segnalazioni, destinatari attivi, conservazione).

### B-32 — Icona nella scheda e README (13 dic; TC-UI-07)

1. Dopo il verify (service worker `lookup-v77`) aprire alcune pagine: home, Esplora, un volume, «Segnala», amministrazione. Nella scheda c'è sempre l'icona di Lookup (quadrato bordeaux su fondo chiaro), anche con il tema scuro del browser.
2. Aggiungere una pagina ai preferiti: stessa icona.
3. README su GitHub, «Account di prova»: password in ogni tabella; la sezione delle altre città si apre e si chiude.

### B-33 — Volume, prestiti e preferiti (13 dic; TC-BOOK-21, TC-LOAN-13, TC-HOME-07)

1. Un volume: sotto la copertina nessuna scritta. Con Tab compare «Apri il volume»; Invio apre e chiude.
2. Con `demo.prestiti@lookup.test`, «Prestiti»: aprire un prestito con Sofia (ha la foto). Accanto a «Richiesto da» un piccolo cerchio con la foto e il nome; foto rotonde anche nella chat.
3. Icona libro-cuore: l'indirizzo è `favorites.html`. Scrivere a mano `localhost:8080/preferiti.html`: si arriva alla pagina nuova.
4. Con `demo.lettrice@lookup.test`: indice a destra con le tre parti; clic su «Aggiornamenti» scorre fino alla parte e la evidenzia. In fondo «Carica altri aggiornamenti» aggiunge i successivi senza doppioni e sparisce alla fine.
5. Sul telefono: indice richiudibile sotto la barra in alto, si chiude dopo aver scelto una parte.
