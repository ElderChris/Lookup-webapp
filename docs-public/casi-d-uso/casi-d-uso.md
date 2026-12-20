# Casi d'uso di Lookup

Versione `3.0.0-beta.13` (dicembre 2026). Il documento descrive tutto quello
che le persone (e i processi automatici) possono fare con Lookup, con i
diagrammi dei casi d'uso UML e una scheda per ogni caso.

## Come leggere i diagrammi

I diagrammi sono **diagrammi dei casi d'uso UML**:

| Simbolo | Significato |
|---|---|
| Omino stilizzato | **Attore**: chi usa il sistema (una persona o un sistema esterno) |
| Ellisse | **Caso d'uso**: un obiettivo che l'attore raggiunge con Lookup |
| Rettangolo «Lookup» | Il confine del sistema |
| Linea continua attore–caso | L'attore partecipa al caso d'uso |
| Freccia con triangolo vuoto fra attori | **Generalizzazione**: l'attore figlio fa tutto quello che fa il padre, e altro |
| Freccia tratteggiata «include» | Il caso d'uso di partenza comprende sempre (o nella condizione indicata) quello di arrivo |
| Freccia tratteggiata «extend» | Il caso d'uso di partenza aggiunge un passo facoltativo a quello di arrivo |

Le sorgenti dei diagrammi sono in `diagrammi/*.puml` (PlantUML). Per
rigenerare gli SVG dopo una modifica:

```bash
cd docs-public/casi-d-uso/diagrammi
plantuml -tsvg *.puml
```

La pagina `casi-d-uso.html` raccoglie lo stesso contenuto, con i diagrammi
incorporati, per la lettura nel browser.

## Attori

| Attore | Chi è |
|---|---|
| **Ospite** | Chi visita il sito senza aver fatto l'accesso. Cerca, consulta volumi e librerie, legge le pagine legali, segnala contenuti illegali. Quando vuole agire (prestito, «mi piace», «Segui») viene portato all'iscrizione |
| **Utente registrato** | Chi ha un account confermato e ha fatto l'accesso. Fa tutto quello che fa l'ospite, e in più gestisce volumi, prestiti, libreria e account |
| **Persona** | Utente registrato con un account personale. Può trasformarlo in ente |
| **Ente** | Utente registrato che rappresenta una biblioteca, un'associazione, una libreria indipendente, un centro culturale o una scuola: ha i dati dell'ente (denominazione, referente, indirizzo, orari, contatti) e testate, sfondi e schedario riservati |
| **Richiedente / Prestatore** | Ruoli di un utente in un prestito: chi chiede il volume e chi lo possiede |
| **Proprietario della libreria** | L'utente quando agisce sulla propria libreria |
| **Libreria segnalata** | L'utente la cui libreria è oggetto di una segnalazione di moderazione |
| **Giurato** | Utente volontario approvato dall'amministrazione che vota i casi di moderazione |
| **Account bloccato** | Chi è stato bloccato al terzo avvertimento: non accede più, ma ha un link personale per 30 giorni |
| **Amministratore** | Utente con ruolo `admin`: modera, decide, controlla il sistema |
| **Sistema** | I processi automatici del server (job BullMQ a orario, eventi interni) |
| **Servizio email** | Server SMTP che consegna le email (conferme, avvisi, esiti) |
| **Fonti bibliografiche** | Open Library e Google Books, interrogati dal server per i dati di un volume a partire dall'ISBN |

## Panoramica

![Panoramica degli attori e delle aree](diagrammi/00-panoramica.svg)

## Indice dei casi d'uso

| Codice | Caso d'uso | Attore principale |
|---|---|---|
| UC-01 | Iscriversi | Ospite |
| UC-02 | Confermare l'email | Ospite |
| UC-03 | Accedere | Ospite |
| UC-04 | Recuperare la password | Ospite |
| UC-05 | Uscire | Utente registrato |
| UC-06 | Modificare profilo e dati dell'ente | Utente registrato |
| UC-07 | Scegliere la posizione e quanto mostrarla | Utente registrato |
| UC-08 | Gestire la sicurezza dell'account | Utente registrato |
| UC-09 | Trasformare l'account in ente | Persona |
| UC-10 | Mettere in pausa i prestiti | Utente registrato |
| UC-11 | Scaricare i propri dati | Utente registrato |
| UC-12 | Eliminare il proprio account | Utente registrato |
| UC-13 | Pubblicare un volume | Utente registrato |
| UC-14 | Ricavare i dati dall'ISBN | Utente registrato |
| UC-15 | Leggere il codice a barre | Utente registrato |
| UC-16 | Modificare o ritirare un volume | Utente registrato |
| UC-17 | Caricare o togliere la foto della copertina | Utente registrato |
| UC-18 | Consultare un volume | Ospite |
| UC-19 | Mettere «mi piace» a un volume | Ospite |
| UC-20 | Chiedere l'avviso «Avvisami» | Ospite |
| UC-21 | Cercare nel catalogo | Ospite |
| UC-22 | Esplorare la mappa | Ospite |
| UC-23 | Sfogliare la home | Ospite |
| UC-24 | Guardare le storie delle librerie vicine | Utente registrato |
| UC-25 | Consultare i preferiti | Utente registrato |
| UC-26 | Consultare le statistiche della piattaforma | Ospite |
| UC-27 | Chiedere un volume in prestito | Richiedente |
| UC-28 | Accettare o rifiutare una richiesta | Prestatore |
| UC-29 | Annullare una richiesta | Richiedente o prestatore |
| UC-30 | Registrare la consegna | Prestatore |
| UC-31 | Avviare la restituzione | Richiedente |
| UC-32 | Confermare la restituzione | Prestatore |
| UC-33 | Scrivere nella chat del prestito | Utente registrato |
| UC-34 | Seguire i propri prestiti («Tocca a te») | Utente registrato |
| UC-35 | Chiudere un prestito con un account bloccato | Utente registrato |
| UC-36 | Simulare il passo successivo di un prestito | Utente registrato |
| UC-37 | Visitare una libreria | Ospite |
| UC-38 | Personalizzare l'aspetto della libreria | Proprietario della libreria |
| UC-39 | Scaricare il catalogo di una libreria | Ospite |
| UC-40 | Seguire una libreria | Ospite |
| UC-41 | Pubblicare o eliminare un aggiornamento | Proprietario della libreria |
| UC-42 | Reagire a un aggiornamento | Utente registrato |
| UC-43 | Recensire dopo un prestito | Utente registrato |
| UC-44 | Gestire le notifiche | Utente registrato |
| UC-45 | Consultare le statistiche della propria libreria | Proprietario della libreria |
| UC-46 | Segnalare un aggiornamento | Utente registrato |
| UC-47 | Segnalare una libreria | Utente registrato |
| UC-48 | Rispondere a una segnalazione | Libreria segnalata |
| UC-49 | Candidarsi come giurato o rinunciare | Utente registrato |
| UC-50 | Votare un caso | Giurato |
| UC-51 | Chiedere il riesame di un avvertimento | Libreria segnalata |
| UC-52 | Usare il link dell'account bloccato | Account bloccato |
| UC-53 | Segnalare un contenuto illegale | Ospite |
| UC-54 | Leggere informativa e termini | Ospite |
| UC-55 | Gestire gli utenti | Amministratore |
| UC-56 | Gestire i volumi | Amministratore |
| UC-57 | Esaminare i post segnalati | Amministratore |
| UC-58 | Decidere un caso di moderazione | Amministratore |
| UC-59 | Decidere un riesame | Amministratore |
| UC-60 | Gestire i giurati | Amministratore |
| UC-61 | Decidere una segnalazione di contenuto illegale | Amministratore |
| UC-62 | Consultare indicatori e registro delle azioni | Amministratore |
| UC-63 | Controllare e avviare i processi automatici | Amministratore |
| UC-64 | Sollecitare i prestiti scaduti | Sistema |
| UC-65 | Avvisare della scadenza vicina | Sistema |
| UC-66 | Far avanzare i casi di moderazione | Sistema |
| UC-67 | Pulire i dati scaduti | Sistema |
| UC-68 | Avvisare dei volumi preferiti | Sistema |
| UC-69 | Registrare i destinatari attivi | Sistema |

Ogni scheda indica attori, precondizioni, flusso principale, alternative ed
errori, postcondizioni, pagine e API coinvolte. Le API sono quelle documentate
in `/api/docs`.

## Area 1 — Accesso e account

![Area 1 — Accesso e account](diagrammi/01-accesso-account.svg)

### UC-01 — Iscriversi

| | |
|---|---|
| **Attore principale** | Ospite |
| **Attori secondari** | Servizio email |
| **Scopo** | Creare un account da persona o da ente, con il profilo e, se vuole, i primi volumi |
| **Precondizioni** | Nessun accesso fatto; l'email non appartiene a un account esistente né a un account bloccato negli ultimi 3 anni |
| **Pagine e API** | `register.html` · `GET /api/users/check-username`, `POST /api/register` |

**Flusso principale**

1. L'ospite apre «Registrati / Accedi» e sceglie come si iscrive: persona o ente.
2. Inserisce le credenziali (email, password, nome utente, nome visualizzato); il nome utente viene controllato mentre lo scrive.
3. Se è un ente, inserisce i dati dell'ente (denominazione, categoria, referente, indirizzo, orari, contatti facoltativi).
4. Racconta la libreria (presentazione, città) e accetta i consensi obbligatori: termini e informativa, maggiore età o rappresentanza dell'ente.
5. Nel passo «I tuoi primi libri» aggiunge uno o più volumi (UC-13, anche con l'ISBN, UC-14) oppure sceglie «Aggiungo più tardi».
6. Invia: il server crea account, profilo e volumi in un'unica richiesta.
7. La pagina mostra «Controlla la tua email» e parte l'email con il link di conferma (UC-02).

**Alternative ed errori**

- 2a. Nome utente già usato o fuori formato: il campo lo segnala e l'invio è bloccato.
- 4a. Consensi non dati: il modulo non parte e indica i campi mancanti.
- 6a. Email già registrata: la risposta non lo rivela; al titolare dell'indirizzo arriva un'email con i link per accedere o reimpostare la password.
- 6c. Email di un account bloccato per avvertimenti (impronta conservata 3 anni): iscrizione rifiutata.
- 6b. Troppe iscrizioni dallo stesso indirizzo in poco tempo: «troppi tentativi», riprovare più tardi.
- 1a. L'ospite arriva dall'iscrizione «rapida» di un'azione (prestito, «mi piace», «Avvisami», «Segui»): dopo la conferma torna al volume o alla libreria e l'azione viene completata.

**Postcondizioni**: account in stato *da confermare*; i volumi inseriti restano nascosti fino alla conferma. Le iscrizioni mai confermate si cancellano dopo 30 giorni (UC-67).

### UC-02 — Confermare l'email

| | |
|---|---|
| **Attore principale** | Ospite (appena iscritto) |
| **Attori secondari** | Servizio email |
| **Scopo** | Attivare l'account e rendere visibili i volumi inseriti all'iscrizione |
| **Precondizioni** | Account da confermare; link ricevuto per email (valido 24 ore) |
| **Pagine e API** | `verify-email.html` · `GET /api/auth/verify-email`, `POST /api/auth/send-verification-email` |

**Flusso principale**

1. L'utente apre il link dall'email, anche da un altro dispositivo.
2. La pagina conferma l'indirizzo con il server e apre la sessione.
3. L'utente arriva alla propria libreria, già aperta, con i volumi pubblicati.

**Alternative ed errori**

- 1a. Link scaduto o già usato: la pagina lo dice e offre «Inviala di nuovo» per ricevere un nuovo link.
- 3a. Iscrizione nata da un'azione su un volume o una libreria: si torna lì e l'azione viene completata.

**Postcondizioni**: account attivo, volumi pubblici, sessione aperta.

### UC-03 — Accedere

| | |
|---|---|
| **Attore principale** | Ospite |
| **Scopo** | Entrare con il proprio account |
| **Precondizioni** | Account esistente |
| **Pagine e API** | `login.html` · `POST /api/auth/sign-in/email`, `GET /api/auth/get-session` |

**Flusso principale**

1. L'ospite apre «Accedi» (o vi arriva da una pagina riservata, che ne ricorda l'indirizzo).
2. Inserisce email e password.
3. Il server apre la sessione (cookie sicuro, valida 7 giorni dall'ultimo uso).
4. L'utente torna alla pagina da cui veniva, oppure alla home.

**Alternative ed errori**

- 2a. Credenziali errate: messaggio generico.
- 2b. Email non ancora confermata: l'accesso è negato e compare «Inviala di nuovo» per il link (UC-02).
- 2c. Account sospeso dall'amministrazione o bloccato per avvertimenti: l'accesso è negato con il motivo.
- 2d. Troppi tentativi: attesa prima di riprovare.

**Postcondizioni**: sessione aperta; la barra mostra le icone riservate (preferiti, prestiti, pubblica, notifiche, avatar).

### UC-04 — Recuperare la password

| | |
|---|---|
| **Attore principale** | Ospite |
| **Attori secondari** | Servizio email |
| **Scopo** | Scegliere una nuova password dopo averla dimenticata |
| **Precondizioni** | Account esistente |
| **Pagine e API** | `login.html`, `reset-password.html` · `POST /api/auth/request-password-reset`, `POST /api/auth/reset-password` |

**Flusso principale**

1. Da «Accedi» l'ospite sceglie «Password dimenticata» e scrive l'email.
2. Il sistema risponde sempre allo stesso modo (non rivela se l'email esiste) e, se l'account c'è, invia un link valido un'ora.
3. Dal link l'utente apre la pagina e sceglie la nuova password, ripetendola.
4. Il sistema salva la nuova password.

**Alternative ed errori**

- 3a. Link scaduto o già usato: la pagina lo dice e rimanda alla richiesta di un nuovo link.
- 3b. Password troppo corta o le due non coincidono: il modulo lo segnala.

**Postcondizioni**: password cambiata; l'utente può accedere (UC-03).

### UC-05 — Uscire

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Chiudere la sessione sul dispositivo |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | menu dell'avatar (tutte le pagine) · `POST /api/auth/sign-out` |

**Flusso principale**

1. L'utente apre il menu dell'avatar e sceglie «Esci».
2. Il server chiude la sessione; il flusso delle notifiche in tempo reale si interrompe.
3. La pagina torna alla versione per ospiti.

**Postcondizioni**: sessione chiusa su quel dispositivo; le altre restano aperte (si chiudono da UC-08).

### UC-06 — Modificare profilo e dati dell'ente

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Aggiornare le informazioni pubbliche della propria libreria |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | `profile-setup.html` («Profilo e account») · `GET/PATCH /api/users/me`, `GET/PATCH /api/me/org-profile` |

**Flusso principale**

1. Da «Impostazioni» o dal menu dell'avatar l'utente apre «Profilo e account»; un'anteprima mostra come appare la libreria.
2. Modifica nome visualizzato, presentazione (almeno 5 caratteri), città e foto del profilo.
3. Se è un ente, modifica anche denominazione, categoria, referente, indirizzo, orari e contatti.
4. Facoltativo: sceglie posizione e visibilità (UC-07).
5. Salva: i campi vengono controllati sul server e l'anteprima si aggiorna.

**Alternative ed errori**

- 5a. Campi non validi (per esempio presentazione troppo corta): il modulo segna i campi e non salva.
- 1a. Persona: il link «Trasforma il profilo» porta a UC-09.

**Postcondizioni**: profilo e dati dell'ente aggiornati e visibili nella libreria (UC-37).

### UC-07 — Scegliere la posizione e quanto mostrarla

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Mettere la libreria sulla mappa senza esporre più del necessario |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | `profile-setup.html` («La tua posizione», «Privacy della posizione») · `PATCH /api/users/me` |

**Flusso principale**

1. L'utente sposta il punto della libreria sulla mappa, oppure preme «Usa la mia posizione attuale» (il browser chiede il permesso).
2. Sceglie quanto mostrarla agli altri: nascosta (né mappa né città), città, zona (punto spostato di circa 200 m) o esatta. Di base: zona per le persone, esatta per gli enti.
3. Salva con «Salva modifiche».

**Alternative ed errori**

- 1a. Permesso di posizione negato: resta il punto scelto a mano.

**Postcondizioni**: ricerche per distanza, mappa e schede usano solo la versione pubblica della posizione.

### UC-08 — Gestire la sicurezza dell'account

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Controllare le sessioni aperte e cambiare la password |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | `profile-setup.html` («Sicurezza dell'account») · `GET /api/auth/list-sessions`, `POST /api/auth/revoke-session`, `POST /api/auth/revoke-sessions`, `POST /api/auth/change-password` |

**Flusso principale**

1. L'utente apre «Sicurezza dell'account» e vede le sessioni attive con browser, indirizzo e data.
2. Se ne riconosce una sospetta la chiude, oppure sceglie «Termina tutte le altre sessioni» e conferma: resta collegato solo da quel dispositivo.
3. Per cambiare la password inserisce quella attuale e la nuova, due volte.

**Alternative ed errori**

- 3a. Password attuale errata o nuova non valida: errore sul campo.

**Postcondizioni**: le altre sessioni sono chiuse; la nuova password vale da subito.

### UC-09 — Trasformare l'account in ente

| | |
|---|---|
| **Attore principale** | Persona |
| **Attori secondari** | Servizio email |
| **Scopo** | Far diventare ente (biblioteca, associazione, libreria, centro culturale, scuola) un account nato come persona, senza perdere niente |
| **Precondizioni** | Accesso fatto come persona; nessuna segnalazione di moderazione aperta sulla propria libreria; non amministratore |
| **Pagine e API** | `diventa-ente.html` · `POST /api/me/organization` |

**Flusso principale**

1. Dal menu dell'avatar o da «Profilo e account» la persona apre «Diventa un ente».
2. Legge cosa cambia (pagina pubblica, copertina, posizione) e cosa resta (volumi, prestiti, recensioni, follower).
3. Inserisce i dati dell'ente, il nome visualizzato e la presentazione, e dichiara di rappresentarlo.
4. Se la posizione era «zona», sceglie se il punto attuale è la sede (posizione esatta).
5. Conferma: l'account diventa ente e parte un'email di conferma.

**Alternative ed errori**

- 1a. Account già ente o amministratore: la pagina lo dice e non procede.
- 5a. Segnalazione in corso sulla libreria: la trasformazione è rifiutata finché il caso non è chiuso.

**Postcondizioni**: account di tipo ente, con dati e copertina dell'ente; per tornare persona serve l'amministrazione.

### UC-10 — Mettere in pausa i prestiti

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Smettere per un periodo di ricevere richieste di prestito |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | `profile.html#panel-settings` («Impostazioni» › «Prestiti») · `PATCH /api/users/me` |

**Flusso principale**

1. L'utente apre «Impostazioni» › «Prestiti» e toglie «Accetto richieste di prestito».
2. Il sistema salva subito e lo conferma.

**Alternative ed errori**

- 2a. Durante la pausa chi prova a chiedere un suo volume riceve «prestiti in pausa» (UC-27, 3b).

**Postcondizioni**: nuove richieste rifiutate; i prestiti già in corso continuano.

### UC-11 — Scaricare i propri dati

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Ottenere una copia di tutti i propri dati (portabilità, art. 20 GDPR) |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | `profile.html#panel-settings` («Esporta i tuoi dati») · `GET /api/me/export` |

**Flusso principale**

1. L'utente preme «Esporta i tuoi dati».
2. Il server prepara un file JSON con profilo, preferenze, volumi, prestiti e messaggi, recensioni fatte e ricevute, post e reazioni, «mi piace» e avvisi, follow, notifiche, consigliati, segnalazioni, avvertimenti e voti da giurato.
3. Il browser scarica il file.

**Postcondizioni**: copia locale dei dati; nulla cambia sul server.

### UC-12 — Eliminare il proprio account

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Attori secondari** | Servizio email |
| **Scopo** | Cancellare definitivamente account e dati |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | `profile-setup.html` («Sicurezza dell'account») · `DELETE /api/users/me` |

**Flusso principale**

1. In «Elimina l'account» l'utente legge cosa verrà cancellato e sceglie «Elimina definitivamente l'account».
2. Conferma inserendo la password attuale.
3. Il sistema cancella account, profilo, volumi, prestiti e chat, recensioni, post, reazioni, «mi piace», follow, notifiche e segnalazioni.
4. Parte un'email che conferma l'eliminazione; la sessione si chiude.

**Alternative ed errori**

- 2a. Password errata: niente viene cancellato.

**Postcondizioni**: account inesistente; l'operazione non si può annullare.

## Area 2 — Volumi

![Area 2 — Volumi](diagrammi/02-volumi.svg)

### UC-13 — Pubblicare un volume

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Mettere un proprio volume a disposizione per il prestito |
| **Precondizioni** | Accesso fatto (oppure durante l'iscrizione, UC-01 passo 5) |
| **Pagine e API** | `add-book.html` («Pubblica un volume», icona «+» della barra) · `GET /api/categories`, `POST /api/books` |

**Flusso principale**

1. L'utente apre «Pubblica un volume».
2. Facoltativo: inserisce l'ISBN o lo legge con la fotocamera (UC-14, UC-15) e i campi si riempiono.
3. Completa titolo, autore, anno e da uno a cinque generi (macro-area o sottogenere); facoltativi lingua, pagine e stato di conservazione.
4. Scrive la descrizione (la nota di chi presta).
5. Dichiara di essere il proprietario e acconsente alla pubblicazione.
6. Pubblica: il volume compare nella libreria, nelle ricerche e sulla mappa.

**Alternative ed errori**

- 3a. Campi obbligatori mancanti o non validi: il riepilogo in alto e i singoli campi indicano cosa correggere.
- 6a. Account con l'email non ancora confermata: il volume resta nascosto fino alla conferma.

**Postcondizioni**: volume pubblicato e disponibile; si può aggiungere la foto della copertina (UC-17).

### UC-14 — Ricavare i dati dall'ISBN

| | |
|---|---|
| **Attore principale** | Utente registrato (o ospite durante l'iscrizione) |
| **Attori secondari** | Fonti bibliografiche (Open Library, Google Books) |
| **Scopo** | Non scrivere a mano titolo, autore, anno e pagine |
| **Precondizioni** | Si sta pubblicando o modificando un volume (UC-13, UC-16, UC-01) |
| **Pagine e API** | `add-book.html`, `register.html` · `GET /api/isbn/{isbn}` |

**Flusso principale**

1. L'utente incolla l'ISBN (a 10 o 13 cifre, con o senza trattini) o lo legge (UC-15).
2. Il server verifica la cifra di controllo e chiede i dati a Open Library; se mancano titolo, autore, anno o pagine li completa con Google Books. Le fonti vedono solo l'ISBN, non chi cerca.
3. I campi trovati si riempiono; quelli da controllare (per esempio un anno dubbio) sono evidenziati.
4. L'utente controlla e corregge prima di salvare.

**Alternative ed errori**

- 2a. ISBN non valido: messaggio sul campo.
- 2b. Nessuna fonte ha il volume o le fonti non rispondono: la pagina lo dice e i campi restano da compilare a mano.

**Postcondizioni**: campi del modulo compilati; nulla è salvato finché l'utente non pubblica.

### UC-15 — Leggere il codice a barre

| | |
|---|---|
| **Attore principale** | Utente registrato (o ospite durante l'iscrizione) |
| **Scopo** | Leggere l'ISBN dal codice a barre del libro con la fotocamera |
| **Precondizioni** | Dispositivo con fotocamera; permesso del browser |
| **Pagine e API** | `add-book.html`, `register.html` · nessuna API: la lettura avviene nel browser |

**Flusso principale**

1. L'utente preme il pulsante della fotocamera accanto al campo ISBN.
2. Si apre la fotocamera (a tutto schermo sul telefono); l'utente inquadra il codice EAN-13.
3. Il browser legge il codice (lettore nativo o ZXing in WebAssembly servito dal sito): le immagini non escono dal dispositivo.
4. L'ISBN letto va nel campo e parte UC-14.

**Alternative ed errori**

- 2a. Nessuna fotocamera o permesso negato: un messaggio lo dice e riporta al campo ISBN.

**Postcondizioni**: ISBN nel campo.

### UC-16 — Modificare o ritirare un volume

| | |
|---|---|
| **Attore principale** | Utente registrato (proprietario del volume) |
| **Scopo** | Correggere i dati di un volume o toglierlo dal catalogo |
| **Precondizioni** | Il volume è dell'utente |
| **Pagine e API** | `book-detail.html`, `add-book.html?id=…` · `PATCH /api/books/{id}`, `DELETE /api/books/{id}` |

**Flusso principale**

1. Dalla pagina del proprio volume l'utente sceglie «Modifica».
2. Cambia qualsiasi dato (anche l'ISBN con UC-14 e la foto con UC-17) e salva.

**Alternative ed errori**

- 2a. **Ritiro**: l'utente sceglie «Elimina» e conferma nella finestra dell'app.
  - Con un prestito in corso (dalla richiesta alla restituzione confermata) l'eliminazione è rifiutata: chi l'ha chiesto perderebbe il prestito e la chat.
  - Con soli prestiti conclusi il volume viene *ritirato*: sparisce dalle parti pubbliche ma resta nei prestiti passati («ritirato dal proprietario»).
  - Senza prestiti viene eliminato.

**Postcondizioni**: dati aggiornati, oppure volume ritirato o eliminato.

### UC-17 — Caricare o togliere la foto della copertina

| | |
|---|---|
| **Attore principale** | Utente registrato (proprietario del volume) |
| **Scopo** | Mostrare la copertina vera del proprio esemplare |
| **Precondizioni** | Il volume è dell'utente |
| **Pagine e API** | `add-book.html?id=…` · `PUT /api/books/{id}/cover`, `DELETE /api/books/{id}/cover`, `GET /api/media/covers/{file}` |

**Flusso principale**

1. In «Modifica» l'utente sceglie una foto (JPEG, PNG o WebP, al massimo 5 MB); l'anteprima compare subito.
2. Salva: il server controlla il tipo dal contenuto, toglie i dati della foto (data, modello, posizione GPS) e ricava un'immagine media e una miniatura 160×240 in WebP. L'originale non viene conservato.
3. Pagina del volume, schede ed elenchi mostrano la foto.

**Alternative ed errori**

- 1a. File troppo grande o di un altro tipo: errore, nessun caricamento.
- 2a. «Togli la foto»: si torna alla copertina di Open Library o Google Books (dall'ISBN) o al disegno di Lookup.

**Postcondizioni**: copertina caricata o tolta; i file non più usati vengono cancellati (UC-67).

### UC-18 — Consultare un volume

| | |
|---|---|
| **Attore principale** | Ospite (e ogni utente) |
| **Scopo** | Vedere dati, stato e proprietario di un volume e decidere se chiederlo |
| **Precondizioni** | Volume pubblicato da un account attivo |
| **Pagine e API** | `book-detail.html?id=…` · `GET /api/books/{id}`, `POST /api/books/{id}/views`, `GET /api/books/{id}/timeline` (proprietario) |

**Flusso principale**

1. L'utente apre un volume da una scheda, dalla ricerca, dalla mappa o da una libreria.
2. Vede copertina, titolo, autore, generi, anno, pagine, lingua, ISBN, lo stato («Disponibile» o «In prestito») e chi lo custodisce.
3. Cliccando la copertina il volume si apre come un libro e mostra la nota di chi presta, lo stato della copia e il proprietario.
4. Da qui può chiedere il prestito (UC-27), mettere «mi piace» (UC-19), chiedere l'avviso (UC-20) o andare alla libreria (UC-37).
5. La visita viene contata in forma anonima, per giorno (le visite ripetute dello stesso visitatore entro un minuto contano una volta).

**Alternative ed errori**

- 2a. Proprietario: al posto del prestito vede «Modifica» ed «Elimina» (UC-16) e l'andamento del volume (visite, «mi piace», richieste per giorno).
- 1a. Volume ritirato, nascosto o di un account sospeso: pagina «non trovato» (il proprietario e l'amministrazione lo vedono comunque).

**Postcondizioni**: nessuna, salvo il conteggio anonimo della visita.

### UC-19 — Mettere «mi piace» a un volume

| | |
|---|---|
| **Attore principale** | Ospite (e ogni utente) |
| **Scopo** | Salvare un volume fra i preferiti e ricevere gli avvisi su di lui |
| **Precondizioni** | Nessuna (per salvare serve l'accesso) |
| **Pagine e API** | `book-detail.html`, schede dei volumi · `POST /api/books/{id}/like`, `DELETE /api/books/{id}/like` |

**Flusso principale**

1. L'utente preme il cuore sulla scheda o nella pagina del volume.
2. Il cuore batte, la scheda mostra il segnalibro e il volume entra fra i preferiti (UC-25).
3. Un secondo tocco toglie il «mi piace».

**Alternative ed errori**

- 1a. Ospite: viene portato all'iscrizione (UC-01); dopo la conferma torna al volume, già salvato.

**Postcondizioni**: volume fra i preferiti; quando va in prestito o torna disponibile l'utente riceve l'avviso (UC-68).

### UC-20 — Chiedere l'avviso «Avvisami»

| | |
|---|---|
| **Attore principale** | Ospite (e ogni utente) |
| **Scopo** | Sapere quando un volume in prestito torna disponibile, senza metterlo fra i preferiti |
| **Precondizioni** | Il volume è in prestito |
| **Pagine e API** | `book-detail.html` (box «Avvisami») · `POST /api/books/{id}/watch`, `DELETE /api/books/{id}/watch` |

**Flusso principale**

1. Nella pagina di un volume in prestito l'utente attiva «Avvisami».
2. Il box conferma: «È in prestito, ti avviseremo quando torna disponibile».
3. Può annullare l'avviso dallo stesso box.

**Alternative ed errori**

- 1a. Ospite: viene portato all'iscrizione e l'avviso si attiva dopo la conferma.
- 1b. Arrivando dal clic su un volume in prestito (scheda con l'etichetta che pulsa) il box viene evidenziato, pronto da attivare.

**Postcondizioni**: avviso registrato; parte una volta sola (notifica ed email, UC-68) e poi si cancella.

## Area 3 — Ricerca ed esplorazione

![Area 3 — Ricerca ed esplorazione](diagrammi/03-ricerca.svg)

### UC-21 — Cercare nel catalogo

| | |
|---|---|
| **Attore principale** | Ospite (e ogni utente) |
| **Scopo** | Trovare volumi per titolo, autore, ISBN, luogo o genere |
| **Precondizioni** | Nessuna |
| **Pagine e API** | barra di ricerca in tutte le pagine, `explore.html?q=…` · `GET /api/books`, `GET /api/categories` |

**Flusso principale**

1. L'utente scrive nella barra in alto e preme «Cerca», oppure apre «Generi» e sceglie una macro-area.
2. Si apre Esplora con i risultati (UC-22).
3. Il server interpreta il testo, senza distinguere maiuscole e accenti e con piccoli errori di battitura:
   - titolo e autore, anche in parte;
   - ISBN con o senza trattini, a 10 o 13 cifre;
   - città pubblica e quartiere, indirizzo degli enti (via, CAP);
   - il nome di un comune («Napoli», «Pozzuoli (NA)»): librerie in ordine di distanza dal centro;
   - testo e comune insieme («Camilleri a Napoli»): quei volumi per distanza dal comune.

**Alternative ed errori**

- 3a. Nessun risultato: la pagina lo dice e propone di allargare la ricerca («Cerca ovunque»).

**Postcondizioni**: risultati mostrati in Esplora.

### UC-22 — Esplorare la mappa

| | |
|---|---|
| **Attore principale** | Ospite (e ogni utente) |
| **Scopo** | Trovare volumi e librerie vicini con mappa e filtri |
| **Precondizioni** | Nessuna |
| **Pagine e API** | `explore.html` · `GET /api/books` (filtri, area, raggio), `GET /api/books/nearby`, `GET /api/libraries` |

**Flusso principale**

1. L'utente apre Esplora dall'icona della mappa o da una ricerca.
2. Sceglie il punto di partenza: «Usa la mia posizione» (permesso del browser, la posizione non viene salvata) o il centro di un comune cercato.
3. Imposta i filtri: raggio (con il cerchio sulla mappa, fino a 100 km), «Solo disponibili», generi.
4. I risultati compaiono in una griglia di copertine, con i filtri attivi come etichette; i segnaposti vicini sono raggruppati con il loro numero.
5. Spostando la mappa può premere «Cerca in quest'area» per cercare nella parte visibile.
6. Cliccando un segnaposto apre la scheda della libreria sulla mappa, con i suoi volumi fra i risultati; da qui va al volume (UC-18) o alla libreria (UC-37).
7. Con molti risultati «Mostra altri» ne aggiunge 24 alla volta.

**Alternative ed errori**

- 2a. Permesso di posizione negato: la ricerca resta senza distanze.
- 3a. Solo il raggio, senza testo: la mappa resta grande e i volumi trovati compaiono sotto.
- 4a. Le mattonelle della mappa non arrivano (OpenStreetMap irraggiungibile): la griglia dei risultati funziona comunque.

**Postcondizioni**: nessuna; filtri e posizione restano solo nella sessione del browser.

### UC-23 — Sfogliare la home

| | |
|---|---|
| **Attore principale** | Ospite (e ogni utente) |
| **Scopo** | Vedere cosa offre Lookup e cosa c'è di nuovo vicino |
| **Precondizioni** | Nessuna |
| **Pagine e API** | `index.html` · `GET /api/stats/featured`, `GET /api/stats/global`, `GET /api/libraries`; con l'accesso `GET /api/stories`, `GET /api/books/for-you` |

**Flusso principale (ospite)**

1. L'ospite vede la presentazione, i contatori della comunità (dati reali, aggiornati ogni minuto) e «Come funziona».
2. Scorre i «Libri in evidenza» (i più richiesti, apprezzati e visti degli ultimi 7 giorni, con generi vari) e le «Librerie vicino a te».
3. Con «Usa la mia posizione» le schede mostrano la distanza.

**Flusso principale (utente registrato)**

1. L'utente vede il saluto, le storie delle librerie vicine (UC-24), la selezione «Da leggere vicino a casa» e le librerie vicine.
2. La selezione mette prima i volumi con generi simili ai suoi «mi piace» e ai suoi volumi, vicini, delle librerie che segue, nuovi e popolari.

**Alternative ed errori**

- 3a. Utente senza posizione nel profilo e senza permesso del browser: la home invita a usarla o a impostarla (UC-07).
- 1a. Server irraggiungibile: banner «Server non raggiungibile», nessun dato finto.

**Postcondizioni**: nessuna.

### UC-24 — Guardare le storie delle librerie vicine

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Scoprire in pochi secondi le novità delle librerie vicine |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | `index.html` · `GET /api/stories`, `POST /api/stories/{libraryId}/seen` |

**Flusso principale**

1. In cima alla home c'è una fila di cerchi, uno per libreria vicina: l'anello è colorato se dall'ultima visita la libreria ha aggiunto un volume o uno è tornato disponibile.
2. L'utente tocca un cerchio: la storia si apre a tutto schermo, una schermata per ogni novità, e avanza da sola (si può fermare).
3. L'ultima schermata invita a sfogliare tutta la libreria (UC-37).

**Alternative ed errori**

- 2a. Con «riduci il movimento» la storia non avanza da sola.

**Postcondizioni**: la storia è segnata come vista sul server; l'anello diventa grigio.

### UC-25 — Consultare i preferiti

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Ritrovare i volumi salvati e le novità di chi si segue |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | `favorites.html` (icona libro-cuore della barra) · `GET /api/books?liked=true`, `GET /api/books?following=true`, `GET /api/posts/feed` |

**Flusso principale**

1. L'utente apre i preferiti dall'icona libro-cuore.
2. Un indice a lato porta alle tre parti: «Volumi preferiti», «Novità da chi segui», «Aggiornamenti».
3. «Volumi preferiti»: prima i disponibili, poi quelli in prestito («ti avvisiamo quando tornano disponibili»).
4. «Novità da chi segui»: i volumi aggiunti di recente dalle librerie seguite.
5. «Aggiornamenti»: i post dei profili seguiti, dieci alla volta; «Carica altri aggiornamenti» aggiunge i successivi finché ce ne sono.

**Alternative ed errori**

- 3a. Nessun preferito o nessuna libreria seguita: inviti a premere il cuore su un volume o «Segui» su una libreria.
- 1a. Vecchio indirizzo `preferiti.html`: reindirizza alla pagina.

**Postcondizioni**: nessuna (da qui si può reagire ai post, UC-42).

### UC-26 — Consultare le statistiche della piattaforma

| | |
|---|---|
| **Attore principale** | Ospite (e ogni utente) |
| **Scopo** | Vedere come è viva la comunità |
| **Precondizioni** | Nessuna |
| **Pagine e API** | `stats.html` · `GET /api/stats/overview`, `GET /api/stats/active-recipients` |

**Flusso principale**

1. L'utente apre «Statistiche» (dal piede della pagina o dalle Impostazioni).
2. Vede gli indicatori, l'attività delle ultime 12 settimane, i generi con le loro intersezioni, i volumi più richiesti, le classifiche degli utenti e le «cronache» dei più attivi.
3. Ogni grafico ha la tabella dei dati per chi non vede il grafico.
4. In fondo, «Destinatari attivi»: la media mensile degli account attivi negli ultimi sei mesi conclusi (Reg. UE 2022/2065, art. 24).

**Alternative ed errori**

- 4a. Raccolta iniziata da meno di un mese intero: al posto della media, gli account attivi del mese in corso.

**Postcondizioni**: nessuna.

## Area 4 — Prestiti

![Area 4 — Prestiti](diagrammi/04-prestiti.svg)

Ogni prestito attraversa questi stati; i passaggi li fa una delle due persone,
e l'altra riceve una notifica nell'app in tempo reale.

![Stati di un prestito](diagrammi/04b-stati-prestito.svg)

### UC-27 — Chiedere un volume in prestito

| | |
|---|---|
| **Attore principale** | Richiedente (o ospite) |
| **Scopo** | Chiedere al proprietario di prestare un volume per un periodo |
| **Precondizioni** | Volume pubblicato di un altro utente |
| **Pagine e API** | `book-detail.html` (finestra della richiesta) · `POST /api/books/{id}/loan-requests` |

**Flusso principale**

1. Nella pagina del volume l'utente sceglie «Richiedi prestito».
2. Nella finestra indica per quanti giorni (da 5 a 28) e, se vuole, scrive un messaggio al proprietario.
3. Invia: compare il timbro «Richiesta inviata» e si apre la pagina dei prestiti.

**Alternative ed errori**

- 1a. Ospite: la finestra lo porta all'iscrizione (UC-01); dopo la conferma dell'email torna al volume con la richiesta pronta da inviare.
- 3a. Il volume è suo: richiesta rifiutata.
- 3b. Il proprietario ha messo in pausa i prestiti (UC-10): «non accetta richieste in questo periodo».
- 3c. Ha già una richiesta in corso per lo stesso volume: viene indicata quella.

**Postcondizioni**: prestito *richiesto*; il proprietario riceve la notifica e lo trova in «Tocca a te» (UC-34).

### UC-28 — Accettare o rifiutare una richiesta

| | |
|---|---|
| **Attore principale** | Prestatore |
| **Scopo** | Rispondere a chi ha chiesto un proprio volume |
| **Precondizioni** | Prestito *richiesto* su un proprio volume |
| **Pagine e API** | `loans.html` · `PATCH /api/loans/{id}` (`accept`, `reject`) |

**Flusso principale**

1. Il prestatore apre la richiesta da «Tocca a te», dalla notifica o dall'elenco dei prestiti.
2. Legge periodo e messaggio, se serve scrive in chat (UC-33).
3. Sceglie «✓ Accetta»: il prestito diventa *confermato*; ci si accorda in chat per la consegna.

**Alternative ed errori**

- 3a. «✕ Rifiuta»: può scrivere il motivo, che il richiedente legge nella scheda del prestito; il prestito diventa *rifiutato*.

**Postcondizioni**: prestito *confermato* o *rifiutato*; il richiedente riceve la notifica.

### UC-29 — Annullare una richiesta

| | |
|---|---|
| **Attore principale** | Richiedente o prestatore |
| **Scopo** | Rinunciare a un prestito non ancora consegnato |
| **Precondizioni** | Prestito *richiesto* (il richiedente) o *confermato* (entrambi) |
| **Pagine e API** | `loans.html` · `PATCH /api/loans/{id}` (`cancel`) |

**Flusso principale**

1. Il richiedente sceglie «✕ Annulla richiesta», oppure il prestatore «✕ Annulla» (solo da *confermato*), e conferma.
2. Il prestito diventa *annullato*.

**Postcondizioni**: l'altra persona riceve la notifica; il volume resta disponibile.

### UC-30 — Registrare la consegna

| | |
|---|---|
| **Attore principale** | Prestatore |
| **Scopo** | Segnare che il volume è stato consegnato |
| **Precondizioni** | Prestito *confermato* |
| **Pagine e API** | `loans.html` · `PATCH /api/loans/{id}` (`mark_borrowed`) |

**Flusso principale**

1. Dopo la consegna di persona il prestatore sceglie «↦ Volume consegnato».
2. Il prestito diventa *in prestito*, con la data di restituzione calcolata dai giorni chiesti; il volume risulta in prestito ovunque.

**Postcondizioni**: chi ha il volume fra i preferiti riceve l'avviso (UC-68); tre giorni prima della scadenza parte il promemoria (UC-65), dopo la scadenza il sollecito (UC-64).

### UC-31 — Avviare la restituzione

| | |
|---|---|
| **Attore principale** | Richiedente |
| **Scopo** | Dire al prestatore che il volume sta tornando |
| **Precondizioni** | Prestito *in prestito* |
| **Pagine e API** | `loans.html` · `PATCH /api/loans/{id}` (`mark_returning`) |

**Flusso principale**

1. Il richiedente riporta il volume e sceglie «↦ Inizia restituzione».
2. Il prestito diventa *in restituzione*.

**Postcondizioni**: il prestatore riceve la notifica e deve confermare (UC-32).

### UC-32 — Confermare la restituzione

| | |
|---|---|
| **Attore principale** | Prestatore |
| **Scopo** | Chiudere il prestito dopo aver riavuto il volume |
| **Precondizioni** | Prestito *in restituzione* |
| **Pagine e API** | `loans.html` · `PATCH /api/loans/{id}` (`mark_returned`) |

**Flusso principale**

1. Il prestatore controlla il volume e sceglie «✓ Conferma restituzione».
2. Il prestito diventa *restituito*; il volume torna disponibile.

**Postcondizioni**: chi aveva il volume fra i preferiti o con l'avviso riceve la notifica e l'email (UC-68); le due persone possono recensirsi (UC-43).

### UC-33 — Scrivere nella chat del prestito

| | |
|---|---|
| **Attore principale** | Utente registrato (una delle due persone del prestito) |
| **Scopo** | Accordarsi su consegna e restituzione |
| **Precondizioni** | Essere richiedente o prestatore del prestito |
| **Pagine e API** | `loans.html` · `GET/POST /api/loans/{id}/messages`, `POST /api/loans/{id}/read` |

**Flusso principale**

1. Nel dettaglio del prestito l'utente scrive un messaggio (fino a 2000 caratteri).
2. L'altra persona lo vede subito, se ha la pagina aperta, e riceve la notifica.
3. Aprendo la chat i messaggi vengono segnati come letti; nell'elenco compare il numero di non letti.
4. I cambi di stato compaiono in chat come messaggi di sistema.

**Postcondizioni**: messaggi salvati; li vedono solo le due persone del prestito.

### UC-34 — Seguire i propri prestiti («Tocca a te»)

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Sapere cosa fare e a che punto sono i prestiti, chiesti e ricevuti |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | `loans.html` · `GET /api/me/loans/sent`, `GET /api/me/loans/received`, `GET /api/loans/{id}` |

**Flusso principale**

1. L'utente apre i prestiti dall'icona della chat.
2. In cima «Tocca a te» elenca le azioni che aspettano lui (accettare, consegnare, confermare una restituzione, restituire), con il pulsante dell'azione.
3. Sotto, l'elenco dei prestiti per categoria, con stato, persona (foto nel cerchio), data, messaggi non letti e scadenze vicine o passate.
4. Aprendo un prestito vede la cronologia degli stati, le azioni possibili e la chat.

**Alternative ed errori**

- 3a. Nessun prestito: invito a esplorare la mappa.

**Postcondizioni**: nessuna.

### UC-35 — Chiudere un prestito con un account bloccato

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Chiudere un prestito già consegnato quando l'altra persona è stata bloccata |
| **Precondizioni** | Prestito *in prestito* o *in restituzione*; l'altra persona è stata bloccata al terzo avvertimento |
| **Pagine e API** | `loans.html` · `POST /api/loans/{id}/close-blocked` |

**Flusso principale**

1. La scheda del prestito avvisa che l'account dell'altra persona è stato bloccato.
2. L'utente chiude il prestito: il proprietario con «✓ Il volume mi è tornato» o «Chiudi: non è tornato», chi l'aveva in prestito con «✓ Ho restituito il volume» o «Chiudi senza restituzione».

**Postcondizioni**: prestito *restituito* o *chiuso senza restituzione*; se il proprietario ha riavuto il volume, lo ritrova disponibile.

### UC-36 — Simulare il passo successivo di un prestito

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Provare tutto il percorso di un prestito da soli, nella fase di prova |
| **Precondizioni** | Fase di prova attiva (`LOAN_DEBUG` diverso da `false`); da disattivare in produzione |
| **Pagine e API** | `loans.html` · `POST /api/loans/{id}/debug-advance` |

**Flusso principale**

1. Nel dettaglio di un prestito l'utente preme il pulsante della simulazione («Simula: …» indica il passo).
2. Il prestito avanza di uno stato con la stessa logica vera (notifiche comprese).
3. L'altra persona «risponde» in chat con un messaggio adatto al nuovo stato.

**Postcondizioni**: prestito al passo successivo.

## Area 5 — Libreria e comunità

![Area 5 — Libreria e comunità](diagrammi/05-libreria-comunita.svg)

### UC-37 — Visitare una libreria

| | |
|---|---|
| **Attore principale** | Ospite (e ogni utente) |
| **Scopo** | Conoscere una persona o un ente e i suoi volumi |
| **Precondizioni** | Account attivo e visibile |
| **Pagine e API** | `library.html?id=…` · `GET /api/users/{id}/library`, `GET /api/users/{id}/prefs`, `GET /api/users/{id}/org-profile`, `GET /api/users/{id}/reviews`, `GET /api/posts?authorId=…` |

**Flusso principale**

1. L'utente apre una libreria da una scheda, dalla mappa, da una storia o da un volume.
2. Vede la testata impaginata come una rivista: nome, presentazione in corsivo, icona o foto, e le medaglie con recensioni, follower, volumi disponibili e prestiti (gli enti hanno una testata secondo il tipo).
3. Scorre, con l'indice fisso, i «Consigliati da…» (fino a tre volumi con una nota), i volumi nella disposizione scelta (griglia, scaffale, vetrina o schedario), filtrabili per titolo, genere e disponibilità, gli aggiornamenti, le recensioni e le informazioni (per gli enti orari, indirizzo e contatti).
4. Da qui può seguire la libreria (UC-40), scaricare il catalogo (UC-39), segnalarla (UC-47) o aprire un volume (UC-18).

**Alternative ed errori**

- 1a. Account sospeso, bloccato o non confermato: «libreria non trovata» (salvo per il proprietario e l'amministrazione).
- 2a. È la propria libreria: compaiono «✎ Aspetto» (UC-38), la scrittura degli aggiornamenti (UC-41) e, senza volumi, l'invito a pubblicare il primo.

**Postcondizioni**: nessuna.

### UC-38 — Personalizzare l'aspetto della libreria

| | |
|---|---|
| **Attore principale** | Proprietario della libreria |
| **Scopo** | Dare alla propria pagina un aspetto riconoscibile senza uscire dallo stile di Lookup |
| **Precondizioni** | Accesso fatto, sulla propria libreria |
| **Pagine e API** | `library.html` (pannello «Aspetto») · `PATCH /api/me/prefs`, `PUT /api/me/picks`, `PATCH /api/users/me` (foto e icona) |

**Flusso principale**

1. Sulla propria libreria il proprietario sceglie «✎ Aspetto»: il pannello sale dal basso e la pagina sopra fa da anteprima.
2. Sceglie lo sfondo della pagina (sei per le persone, quattro in più riservati agli enti), che decide anche il colore della copertina.
3. Sceglie disposizione (griglia, scaffale, vetrina; schedario per gli enti) e ordine dei volumi.
4. Sceglie l'icona del profilo fra dieci (persone) o dieci (enti), oppure carica una foto con «+».
5. Sceglie fino a tre volumi consigliati, ciascuno con una nota di 160 caratteri al massimo.
6. «Salva», o un clic fuori dal pannello, manda tutto al server.

**Alternative ed errori**

- 6a. «Annulla», × o Esc: torna all'aspetto salvato.
- 3a. Nessun volume pubblicato: la disposizione non si sceglie («Pubblica almeno un volume per personalizzare questo aspetto»).
- 2a. Sfondo o disposizione riservati agli enti scelti da una persona: rifiutati dal server.

**Postcondizioni**: aspetto salvato; copertina, schede, storie e avatar usano il nuovo colore.

### UC-39 — Scaricare il catalogo di una libreria

| | |
|---|---|
| **Attore principale** | Ospite (e ogni utente) |
| **Scopo** | Avere l'elenco dei volumi di una libreria fuori da Lookup |
| **Precondizioni** | Libreria visibile |
| **Pagine e API** | `library.html`, `catalog.html?id=…` · `GET /api/users/{id}/catalog`, `GET /api/users/{id}/catalog.csv` |

**Flusso principale**

1. Dalla libreria l'utente sceglie il catalogo.
2. Sceglie il file CSV (per i fogli di calcolo, separatore «;», UTF-8) oppure la versione da stampare o salvare in PDF.
3. Il download viene contato in forma anonima (quante volte al giorno, non chi), escluso il proprietario.

**Postcondizioni**: il proprietario vede i download nelle sue statistiche (UC-45).

### UC-40 — Seguire una libreria

| | |
|---|---|
| **Attore principale** | Ospite (e ogni utente) |
| **Scopo** | Ricevere novità e aggiornamenti di una libreria |
| **Precondizioni** | Libreria di un altro utente |
| **Pagine e API** | `library.html` («Segui») · `POST /api/users/{id}/follow`, `DELETE /api/users/{id}/follow` |

**Flusso principale**

1. Nella testata l'utente preme «Segui»: il pulsante salta con le scintille, diventa «Segui già» e il numero dei follower sale.
2. «Smetti di seguire» annulla.

**Alternative ed errori**

- 1a. Ospite: viene portato all'iscrizione e dopo la conferma torna alla libreria già seguita.

**Postcondizioni**: i volumi nuovi e i post della libreria compaiono nei preferiti (UC-25) e nella selezione della home; la libreria riceve la notifica del nuovo follower.

### UC-41 — Pubblicare o eliminare un aggiornamento

| | |
|---|---|
| **Attore principale** | Proprietario della libreria |
| **Scopo** | Raccontare novità a chi segue (un incontro, un volume consigliato) |
| **Precondizioni** | Accesso fatto, sulla propria libreria |
| **Pagine e API** | `library.html` («Aggiornamenti dalla libreria») · `POST /api/posts`, `DELETE /api/posts/{id}` |

**Flusso principale**

1. Nella sezione degli aggiornamenti il proprietario scrive un testo (fino a 500 caratteri) e pubblica.
2. Il post compare nella libreria e negli aggiornamenti di chi la segue.

**Alternative ed errori**

- 2a. Eliminazione: il proprietario sceglie «Elimina» sul proprio post e conferma.

**Postcondizioni**: post pubblicato o eliminato.

### UC-42 — Reagire a un aggiornamento

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Rispondere con un gesto a un post |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | `library.html`, `favorites.html` · `POST /api/posts/{id}/reactions`, `DELETE /api/posts/{id}/reactions/{emoji}` |

**Flusso principale**

1. Sotto il post l'utente sceglie una reazione fra 👍 ❤️ 👏 🤔.
2. Una reazione per persona: la nuova sostituisce la precedente; un secondo tocco la toglie.

**Alternative ed errori**

- 1a. Ospite: il pulsante lo invita ad accedere.

**Postcondizioni**: contatori aggiornati; l'autore riceve la notifica.

### UC-43 — Recensire dopo un prestito

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Raccontare com'è andato un prestito con una persona o un ente |
| **Precondizioni** | Almeno un prestito *restituito* con quell'utente, in una delle due direzioni |
| **Pagine e API** | `library.html` (sezione recensioni), `profile.html#panel-reviews` · `POST /api/users/{id}/reviews`, `GET /api/users/{id}/reviews/me`, `DELETE /api/users/{targetId}/reviews/me` |

**Flusso principale**

1. Dalla libreria dell'altra persona l'utente sceglie un voto da 1 a 5 stelle e scrive la recensione (almeno 20 caratteri).
2. Pubblica: la recensione compare nella libreria e aggiorna la media.
3. Può modificarla in seguito (una sola recensione per persona) o eliminarla.

**Alternative ed errori**

- 1a. Nessun prestito concluso con quell'utente, o è la propria libreria: la recensione non è possibile.
- 1b. Testo troppo corto: errore sul campo.

**Postcondizioni**: recensione visibile; il destinatario riceve la notifica e la ritrova in «Impostazioni» › «Recensioni».

### UC-44 — Gestire le notifiche

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Sapere subito cosa succede ai propri prestiti, volumi e libreria |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | campanella della barra (tutte le pagine) · `GET /api/me/events` (in tempo reale), `GET /api/me/notifications`, `PATCH /api/me/notifications/{id}/read`, `POST /api/me/notifications/read-all`, `DELETE /api/me/notifications/{id}` |

**Flusso principale**

1. Mentre l'utente ha il sito aperto le notifiche arrivano in tempo reale: il numero sulla campanella si aggiorna senza ricaricare.
2. Apre la campanella: ogni notifica ha un'icona per tipo, il soggetto in grassetto e porta dove serve (il prestito, il volume, la libreria, il caso di moderazione).
3. Aprendone una la segna letta; «Segna tutte come lette» le segna tutte; ciascuna si può eliminare.

**Alternative ed errori**

- 1a. Connessione in tempo reale interrotta: si riconnette da sola; le notifiche arrivano comunque al caricamento successivo.

**Postcondizioni**: notifiche lette o eliminate.

### UC-45 — Consultare le statistiche della propria libreria

| | |
|---|---|
| **Attore principale** | Proprietario della libreria |
| **Scopo** | Capire quanto interessano i propri volumi |
| **Precondizioni** | Accesso fatto |
| **Pagine e API** | `profile.html#panel-stats` («Impostazioni» › «Statistiche») · `GET /api/me/library-stats` |

**Flusso principale**

1. Il proprietario apre «Impostazioni» › «Statistiche».
2. Vede l'andamento degli ultimi giorni (da 7 a 90, di base 30): visualizzazioni dei volumi (anonime), richieste di prestito e download del catalogo, per giorno.

**Postcondizioni**: nessuna.

## Area 6 — Moderazione comunitaria e giuria

![Area 6 — Moderazione comunitaria e giuria](diagrammi/06-moderazione.svg)

Il percorso di una segnalazione di libreria:

```text
segnalazione ─▶ caso aperto ─▶ risposta della libreria (una volta, 3 giorni)
             ─▶ sorteggio di 5 giurati ─▶ voto (7 giorni, decidono 3 voti)
             ─▶ avvertimento (12 mesi) oppure archiviazione
             ─▶ eventuale riesame (una volta, entro 14 giorni)
al terzo avvertimento in corso ─▶ account bloccato ─▶ eliminato dopo 30 giorni
```

### UC-46 — Segnalare un aggiornamento

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Far esaminare un post scorretto |
| **Precondizioni** | Accesso fatto; il post non è suo |
| **Pagine e API** | `library.html`, `favorites.html` («⚐ Segnala» sul post) · `POST /api/posts/{id}/report` |

**Flusso principale**

1. Sotto il post l'utente sceglie «Segnala».
2. Indica il motivo (offensivo, spam, fuori tema, violenza, molestie, altro) e, se vuole, una nota.
3. Conferma: la segnalazione arriva all'amministrazione (UC-57).

**Alternative ed errori**

- 1a. Ospite: il pulsante lo invita ad accedere.

**Postcondizioni**: post fra quelli segnalati; chi ha segnalato riceve l'esito nell'app.

### UC-47 — Segnalare una libreria

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Attori secondari** | Servizio email |
| **Scopo** | Chiedere alla comunità di valutare un comportamento scorretto di una libreria |
| **Precondizioni** | Accesso fatto; libreria di un altro utente; non l'ha già segnalata negli ultimi 30 giorni |
| **Pagine e API** | `library.html` («⚐ Segnala questa libreria») · `POST /api/users/{id}/report` |

**Flusso principale**

1. Nella testata della libreria l'utente sceglie «Segnala questa libreria».
2. Indica il motivo (contenuti offensivi, spam o pubblicità, volumi inesistenti o annunci ingannevoli, comportamento scorretto nei prestiti, falso ente o identità falsa, altro) e una nota.
3. Conferma: si apre un caso, oppure la segnalazione si aggiunge al caso già aperto su quella libreria.
4. La libreria riceve notifica ed email con i motivi e il tempo per rispondere (UC-48), senza il nome di chi ha segnalato.

**Alternative ed errori**

- 3a. Stessa libreria segnalata dallo stesso utente da meno di 30 giorni: segnalazione rifiutata.

**Postcondizioni**: caso aperto o aggiornato; chi ha segnalato riceve l'esito nell'app.

### UC-48 — Rispondere a una segnalazione

| | |
|---|---|
| **Attore principale** | Libreria segnalata |
| **Scopo** | Dare la propria versione prima della decisione |
| **Precondizioni** | Caso aperto sulla propria libreria; entro 3 giorni dall'apertura; non ha ancora risposto |
| **Pagine e API** | `profile.html#panel-moderation` («Impostazioni» › «Moderazione») · `GET /api/me/moderation`, `POST /api/me/moderation/cases/{id}/defense` |

**Flusso principale**

1. Dalla notifica o dall'email la libreria apre «Moderazione» e legge motivi e note delle segnalazioni, senza i nomi di chi le ha fatte.
2. Scrive la risposta e la invia (una sola volta).
3. Il caso passa alla giuria (UC-66).

**Alternative ed errori**

- 2a. Nessuna risposta entro 3 giorni: il caso passa comunque alla giuria.

**Postcondizioni**: risposta allegata al caso, visibile ai giurati e all'amministrazione.

### UC-49 — Candidarsi come giurato o rinunciare

| | |
|---|---|
| **Attore principale** | Utente registrato |
| **Scopo** | Offrirsi per valutare i casi di moderazione |
| **Precondizioni** | Iscritto da almeno 3 mesi, con almeno un prestito concluso e senza avvertimenti in corso |
| **Pagine e API** | `profile.html#panel-jury` («Impostazioni» › «Giuria») · `GET /api/me/jury`, `POST /api/me/jury/apply`, `POST /api/me/jury/withdraw` |

**Flusso principale**

1. L'utente apre «Giuria», legge come funziona e scrive perché vuole partecipare (almeno 20 caratteri).
2. Invia la candidatura, che l'amministrazione accetta o rifiuta (UC-60).
3. Riceve l'esito nell'app; da giurato può essere estratto per i casi (UC-50).

**Alternative ed errori**

- 1a. Requisiti non soddisfatti: la scheda dice quali mancano e la candidatura non parte.
- 3a. Rinuncia: «Rinuncia al ruolo» lo toglie dai sorteggi futuri.

**Postcondizioni**: candidatura in attesa, giurato attivo o rinuncia registrata.

### UC-50 — Votare un caso

| | |
|---|---|
| **Attore principale** | Giurato |
| **Scopo** | Decidere insieme ad altri quattro giurati se una libreria ha violato i termini |
| **Precondizioni** | Giurato attivo estratto per il caso; voto entro 7 giorni |
| **Pagine e API** | `profile.html#panel-jury` · `GET /api/me/jury`, `POST /api/me/jury/cases/{id}/vote` |

**Flusso principale**

1. Il giurato riceve la notifica di un caso assegnato.
2. Legge segnalazioni e risposta della libreria, senza i nomi di chi ha segnalato.
3. Vota «avvertimento» o «nessuna violazione», con un commento facoltativo (lo vede solo l'amministrazione).
4. Appena una parte raggiunge 3 voti il caso si chiude: la libreria riceve l'avvertimento (valido 12 mesi) o il caso è archiviato; libreria e chi ha segnalato ricevono l'esito.

**Alternative ed errori**

- 3a. Il giurato non vota in tempo: conta come caso lasciato scadere; con 3 casi scaduti sugli ultimi 10 perde il ruolo.
- 4a. Allo scadere senza maggioranza decide l'amministratore (UC-58).
- 4b. Un giurato con 2 voti di avvertimento annullati in riesame in 12 mesi perde il ruolo.

**Postcondizioni**: caso deciso o passato all'amministrazione.

### UC-51 — Chiedere il riesame di un avvertimento

| | |
|---|---|
| **Attore principale** | Libreria segnalata |
| **Scopo** | Contestare un avvertimento ricevuto |
| **Precondizioni** | Avvertimento in corso; entro 14 giorni; riesame non ancora chiesto |
| **Pagine e API** | `profile.html#panel-moderation`, `account-bloccato.html` · `POST /api/me/moderation/warnings/{id}/appeal`, `POST /api/account/banned/appeal` |

**Flusso principale**

1. Da «Moderazione» l'utente sceglie «Chiedi il riesame» sull'avvertimento e spiega perché.
2. L'amministratore conferma o annulla l'avvertimento, con una motivazione (UC-59).
3. L'utente riceve l'esito per email e nell'app.

**Alternative ed errori**

- 2a. Annullato l'avvertimento che aveva causato il blocco: l'account si sblocca.

**Postcondizioni**: avvertimento confermato o annullato.

### UC-52 — Usare il link dell'account bloccato

| | |
|---|---|
| **Attore principale** | Account bloccato |
| **Attori secondari** | Servizio email |
| **Scopo** | Scaricare i propri dati e contestare l'ultimo avvertimento dopo il blocco |
| **Precondizioni** | Account bloccato al terzo avvertimento in corso; link personale ricevuto per email, valido 30 giorni |
| **Pagine e API** | `account-bloccato.html?token=…` · `GET /api/account/banned`, `GET /api/account/banned/export`, `POST /api/account/banned/appeal` |

**Flusso principale**

1. Al blocco l'utente riceve un'email: non può più accedere; libreria, volumi e post spariscono; le richieste di prestito non ancora consegnate sono annullate.
2. Dal link personale vede lo stato del blocco, gli avvertimenti e la data dell'eliminazione.
3. Scarica i propri dati.
4. Se l'ultimo avvertimento ha meno di 14 giorni, ne chiede il riesame (UC-51).

**Alternative ed errori**

- 4a. Riesame accolto: il blocco si toglie e il link non vale più.
- 2a. Trascorsi 30 giorni: l'account viene eliminato (UC-67) e il link non vale più; con la stessa email non ci si può più iscrivere per 3 anni.

**Postcondizioni**: dati scaricati, riesame chiesto, oppure account eliminato alla scadenza.

## Area 7 — Contenuti illegali e pagine legali

![Area 7 — Contenuti illegali e pagine legali](diagrammi/07-legale.svg)

### UC-53 — Segnalare un contenuto illegale

| | |
|---|---|
| **Attore principale** | Ospite (chiunque, anche senza account) |
| **Attori secondari** | Servizio email |
| **Scopo** | Segnalare un volume, una libreria, una recensione o un post ritenuto illegale (Reg. UE 2022/2065, art. 16) |
| **Precondizioni** | Nessuna |
| **Pagine e API** | `segnala.html` (link «Segnala un contenuto illegale» nel piede di ogni pagina) · `POST /api/dsa/notices` |

**Flusso principale**

1. Dal piede di una pagina l'utente sceglie «Segnala un contenuto illegale»; dalla pagina di un volume o di una libreria l'indirizzo del contenuto è già compilato.
2. Sceglie il motivo: diritto d'autore, dati personali pubblicati senza consenso, odio o discriminazione, diffamazione, violenza o minacce, abusi su minori, truffa o frode, altro.
3. Spiega quale parte è illegale e perché (almeno 20 caratteri).
4. Scrive nome e cognome ed email (precompilati con l'accesso fatto).
5. Dichiara di essere convinto in buona fede che le informazioni siano precise e complete.
6. Invia: la pagina mostra il codice della segnalazione; parte l'email di conferma e gli amministratori ricevono un avviso.

**Alternative ed errori**

- 4a. Motivo «abusi su minori»: nome ed email diventano facoltativi; senza email non c'è conferma né esito.
- 4b. Nome o email mancanti per gli altri motivi: il modulo non parte.
- 6a. Più di 5 segnalazioni in 15 minuti dallo stesso indirizzo: «Troppe segnalazioni in poco tempo».

**Postcondizioni**: segnalazione *in esame*; la decisione arriva per email (UC-61); i dati si cancellano 12 mesi dopo la decisione (UC-67).

### UC-54 — Leggere informativa e termini

| | |
|---|---|
| **Attore principale** | Ospite (e ogni utente) |
| **Scopo** | Sapere chi gestisce Lookup, quali dati tratta e con quali regole si usa |
| **Precondizioni** | Nessuna |
| **Pagine e API** | `privacy.html`, `terms.html` · nessuna API |

**Flusso principale**

1. Dal piede di una pagina o dall'iscrizione l'utente apre l'informativa o i termini.
2. Un indice (a destra sugli schermi larghi, richiudibile in cima sul telefono) porta alle sezioni ed evidenzia quella che sta leggendo.
3. Le pagine indicano il titolare e il punto di contatto, i dati trattati e per quanto tempo, i diritti, le regole della moderazione e dei prestiti, la licenza GPL v3 del codice e che i dati di prova sono fittizi.

**Postcondizioni**: nessuna.

## Area 8 — Amministrazione

![Area 8 — Amministrazione](diagrammi/08-amministrazione.svg)

Tutte le azioni di questa area sono riservate al ruolo `admin`, si fanno da
`admin.html` e vengono registrate nel registro delle azioni (UC-62) con chi ha
agito, quando, da quale indirizzo e su quale contenuto. Ogni restrizione
(sospensione, eliminazione, volume nascosto o eliminato, foto tolta, post
eliminato) chiede la **regola dei termini violata e i fatti**: l'interessato li
riceve per email e nell'app, con il modo per contestarli (DSA art. 17).

### UC-55 — Gestire gli utenti

| | |
|---|---|
| **Attore principale** | Amministratore |
| **Attori secondari** | Servizio email |
| **Scopo** | Tenere sotto controllo gli account |
| **Precondizioni** | Ruolo `admin` |
| **Pagine e API** | `admin.html` (scheda «Utenti») · `GET /api/admin/users`, `PATCH /api/admin/users/{id}`, `DELETE /api/admin/users/{id}` |

**Flusso principale**

1. L'amministratore cerca per nome, nome utente, email o città e filtra per tipo, stato e ruolo.
2. Apre un utente e può:
   - modificarne nome, presentazione, città e ruolo;
   - confermarne l'email (l'account diventa attivo e i volumi si pubblicano);
   - **sospenderlo** con motivazione: niente accesso, sessioni chiuse, contenuti nascosti finché non lo riattiva;
   - riattivarlo o togliere il blocco dato al terzo avvertimento;
   - **eliminarlo** definitivamente, con motivazione: account e dati cancellati, email all'utente.

**Alternative ed errori**

- 2a. Non può cambiare il proprio ruolo o stato.
- 2b. Motivazione mancante (regola o fatti sotto 10 caratteri): il pulsante resta disattivato.

**Postcondizioni**: account modificato, sospeso, riattivato o eliminato; voce nel registro.

### UC-56 — Gestire i volumi

| | |
|---|---|
| **Attore principale** | Amministratore |
| **Attori secondari** | Servizio email |
| **Scopo** | Correggere o togliere volumi non conformi |
| **Precondizioni** | Ruolo `admin` |
| **Pagine e API** | `admin.html` (scheda «Volumi») · `GET /api/admin/books`, `PATCH /api/admin/books/{id}`, `DELETE /api/admin/books/{id}`, `DELETE /api/admin/books/{id}/cover` |

**Flusso principale**

1. L'amministratore cerca fra tutti i volumi, in qualsiasi stato (pubblicati, in attesa della conferma email, nascosti).
2. Può modificarne i dati, nasconderlo o ripubblicarlo, togliere la foto della copertina o eliminarlo; per le restrizioni scrive la motivazione.

**Postcondizioni**: volume aggiornato, nascosto o eliminato; il proprietario riceve la motivazione.

### UC-57 — Esaminare i post segnalati

| | |
|---|---|
| **Attore principale** | Amministratore |
| **Scopo** | Decidere sui post segnalati dagli utenti (UC-46) |
| **Precondizioni** | Ruolo `admin`; almeno un post segnalato |
| **Pagine e API** | `admin.html` (scheda «Post segnalati») · `GET /api/admin/reports`, `POST /api/admin/posts/{id}/clear-reports`, `DELETE /api/admin/posts/{id}` |

**Flusso principale**

1. L'amministratore vede ogni post segnalato con il numero di segnalazioni, i motivi, le note e chi ha segnalato.
2. Sceglie «Archivia segnalazioni» (il post resta) oppure «Elimina post» con la motivazione.

**Postcondizioni**: chi ha segnalato riceve l'esito nell'app; con l'eliminazione l'autore riceve la motivazione.

### UC-58 — Decidere un caso di moderazione

| | |
|---|---|
| **Attore principale** | Amministratore |
| **Attori secondari** | Servizio email |
| **Scopo** | Chiudere un caso che la giuria non ha potuto decidere |
| **Precondizioni** | Caso senza giurati sufficienti o senza maggioranza allo scadere dei 7 giorni |
| **Pagine e API** | `admin.html` (scheda «Librerie segnalate») · `GET /api/admin/moderation/cases`, `GET /api/admin/moderation/cases/{id}`, `POST /api/admin/moderation/cases/{id}/decision` |

**Flusso principale**

1. L'amministratore filtra i casi «Da decidere» (anche quelli in risposta, in votazione o decisi sono consultabili).
2. Legge segnalazioni, risposta della libreria, eventuali voti e commenti dei giurati e gli avvertimenti già in corso.
3. Decide «Avvertimento» (12 mesi) o «Archivia», con una motivazione che la libreria legge.

**Alternative ed errori**

- 3a. Avvertimento che porta a tre quelli in corso: una conferma ricorda che l'account verrà bloccato (UC-52).

**Postcondizioni**: caso chiuso; libreria e chi ha segnalato ricevono l'esito.

### UC-59 — Decidere un riesame

| | |
|---|---|
| **Attore principale** | Amministratore |
| **Attori secondari** | Servizio email |
| **Scopo** | Rispondere alla contestazione di un avvertimento (UC-51) |
| **Precondizioni** | Riesame chiesto e non ancora deciso |
| **Pagine e API** | `admin.html` («Librerie segnalate» › «Ricorsi da decidere») · `GET /api/admin/moderation/appeals`, `POST /api/admin/moderation/warnings/{id}/appeal-decision` |

**Flusso principale**

1. L'amministratore legge il caso, l'avvertimento e la contestazione.
2. Conferma o annulla l'avvertimento, con una motivazione.

**Alternative ed errori**

- 2a. Annullato l'avvertimento che aveva causato il blocco: l'account si sblocca; i giurati che avevano votato l'avvertimento ne tengono conto per l'affidabilità.

**Postcondizioni**: avvertimento confermato o annullato; l'utente riceve l'esito.

### UC-60 — Gestire i giurati

| | |
|---|---|
| **Attore principale** | Amministratore |
| **Scopo** | Scegliere chi può votare i casi |
| **Precondizioni** | Ruolo `admin` |
| **Pagine e API** | `admin.html` («Librerie segnalate» › «Giurati») · `GET /api/admin/jurors`, `POST /api/admin/jurors/{userId}/decision`, `POST /api/admin/jurors/{userId}/revoke` |

**Flusso principale**

1. L'amministratore apre le candidature e legge le motivazioni.
2. Accetta o rifiuta ciascuna, con una nota facoltativa.
3. Fra i giurati attivi può revocare il ruolo, con una nota; può anche reintegrare chi era stato revocato.

**Postcondizioni**: l'utente riceve l'esito nell'app; i giurati attivi entrano nei sorteggi (UC-66).

### UC-61 — Decidere una segnalazione di contenuto illegale

| | |
|---|---|
| **Attore principale** | Amministratore |
| **Attori secondari** | Servizio email |
| **Scopo** | Esaminare una segnalazione dell'art. 16 e comunicare la decisione |
| **Precondizioni** | Segnalazione *in esame* (UC-53) |
| **Pagine e API** | `admin.html#dsa` (scheda «Contenuti illegali», anche dal link dell'email di avviso) · `GET /api/admin/dsa/notices`, `PATCH /api/admin/dsa/notices/{id}` |

**Flusso principale**

1. L'amministratore apre la segnalazione: indirizzo del contenuto, motivo, spiegazione, chi l'ha fatta.
2. Esamina il contenuto; se è illegale lo toglie con gli strumenti delle altre schede (UC-55, UC-56, UC-57), che mandano la motivazione all'autore.
3. Registra l'esito, «Contenuto rimosso» o «Nessuna violazione», con una motivazione.
4. Chi ha segnalato riceve per email la decisione, presa da una persona, e i mezzi di ricorso (riesame al punto di contatto, autorità giudiziaria, reclamo all'AGCOM).

**Alternative ed errori**

- 3a. Motivazione sotto i 10 caratteri: l'esito non si registra.
- 3b. Segnalazione già decisa: non si decide due volte.

**Postcondizioni**: segnalazione decisa, voce nel registro.

### UC-62 — Consultare indicatori e registro delle azioni

| | |
|---|---|
| **Attore principale** | Amministratore |
| **Scopo** | Avere il quadro della piattaforma e di chi ha fatto cosa |
| **Precondizioni** | Ruolo `admin` |
| **Pagine e API** | `admin.html` (indicatori, scheda «Log») · `GET /api/stats/global`, `GET /api/admin/audit-log` |

**Flusso principale**

1. In cima al pannello l'amministratore vede gli indicatori: utenti attivi, email da confermare, sospesi, bloccati, volumi, prestiti, recensioni, post, cataloghi scaricati.
2. Nella scheda «Log» consulta le azioni amministrative, filtrabili per amministratore, tipo di azione e oggetto.

**Postcondizioni**: nessuna (il registro si cancella dopo 12 mesi, UC-67).

### UC-63 — Controllare e avviare i processi automatici

| | |
|---|---|
| **Attore principale** | Amministratore |
| **Scopo** | Verificare che i job girino e avviarne uno subito |
| **Precondizioni** | Ruolo `admin` |
| **Pagine e API** | `admin.html` (scheda «Sistema») · `GET /api/admin/jobs`, `POST /api/admin/jobs/{queue}/run` |

**Flusso principale**

1. L'amministratore vede le quattro code (prestiti scaduti, scadenza vicina, pulizia notturna, moderazione) con il numero di job in attesa, completati e falliti e le prossime esecuzioni.
2. Può avviare subito un job (per esempio la pulizia) senza aspettare l'orario.

**Postcondizioni**: job eseguito; esito visibile nella scheda.

## Area 9 — Processi automatici

![Area 9 — Processi automatici](diagrammi/09-processi-automatici.svg)

I processi a orario girano come job BullMQ (Redis), uno per coda; gli orari
sono in UTC. Gli altri due casi scattano da eventi dell'applicazione.

### UC-64 — Sollecitare i prestiti scaduti

| | |
|---|---|
| **Attore principale** | Sistema (ogni ora) |
| **Attori secondari** | Servizio email; utenti del prestito |
| **Scopo** | Ricordare la restituzione quando la scadenza è passata |
| **Precondizioni** | Prestito *in prestito* con la scadenza passata e nessun sollecito già inviato |
| **Pagine e API** | job `overdue-loans` · notifiche e email |

**Flusso principale**

1. Il job trova i prestiti scaduti senza sollecito.
2. Per ciascuno manda una notifica e un'email a chi ha il volume (con i giorni di ritardo) e al prestatore.
3. Segna il sollecito come inviato.

**Postcondizioni**: un sollecito per prestito; nell'elenco dei prestiti il ritardo è evidenziato.

### UC-65 — Avvisare della scadenza vicina

| | |
|---|---|
| **Attore principale** | Sistema (ogni giorno alle 9:00 UTC) |
| **Attori secondari** | Servizio email; utenti del prestito |
| **Scopo** | Ricordare con garbo che il prestito sta per scadere |
| **Precondizioni** | Prestito *in prestito* che scade entro 3 giorni (`PRE_DEADLINE_DAYS`), senza promemoria già inviato |
| **Pagine e API** | job `upcoming-deadline` · notifiche e email |

**Flusso principale**

1. Il job trova i prestiti in scadenza.
2. Manda a entrambe le persone una notifica e un'email («il libro rientra fra N giorni»).
3. Segna il promemoria come inviato (una sola volta per prestito).

**Postcondizioni**: promemoria inviato.

### UC-66 — Far avanzare i casi di moderazione

| | |
|---|---|
| **Attore principale** | Sistema (ogni 15 minuti; lo stesso avviene alla risposta della libreria e all'apertura degli elenchi) |
| **Attori secondari** | Giurati, amministratore |
| **Scopo** | Non lasciare casi fermi |
| **Precondizioni** | Casi con la fase di risposta finita o con il voto scaduto |
| **Pagine e API** | job `moderation` |

**Flusso principale**

1. Per ogni caso con la risposta inviata o i 3 giorni scaduti estrae 5 giurati fra i volontari attivi che hanno ancora i requisiti, esclusi i coinvolti (chi ha segnalato, chi segue la libreria, chi ha un prestito in corso con lei).
2. Avvisa i giurati estratti (UC-50).
3. Per ogni caso con i 7 giorni di voto scaduti senza maggioranza lo passa all'amministrazione (UC-58) e conta come scaduto il caso per chi non ha votato.

**Alternative ed errori**

- 1a. Meno di 5 giurati disponibili: il caso passa subito all'amministrazione.

**Postcondizioni**: casi in votazione o da decidere; giurati poco affidabili perdono il ruolo.

### UC-67 — Pulire i dati scaduti

| | |
|---|---|
| **Attore principale** | Sistema (ogni notte alle 3:00 UTC) |
| **Scopo** | Non conservare i dati oltre i tempi dichiarati nell'informativa |
| **Precondizioni** | Nessuna |
| **Pagine e API** | job `retention` |

**Flusso principale**

Il job cancella:

1. il registro delle azioni amministrative dopo 12 mesi;
2. le iscrizioni mai confermate dopo 30 giorni (account e volumi inseriti);
3. le sessioni e i link di verifica scaduti;
4. gli account bloccati da 30 giorni (resta l'impronta dell'email per 3 anni) e le impronte scadute;
5. i file delle copertine che nessun volume usa più;
6. le segnalazioni di contenuti illegali decise da oltre 12 mesi e i mesi di attività degli account oltre 12 mesi.

**Postcondizioni**: dati scaduti eliminati; esito nel log e nella scheda «Sistema» (UC-63).

### UC-68 — Avvisare dei volumi preferiti

| | |
|---|---|
| **Attore principale** | Sistema (all'evento, non a orario) |
| **Attori secondari** | Servizio email; utenti con il volume fra i preferiti o con l'avviso |
| **Scopo** | Dire a chi aspetta un volume che cosa gli succede |
| **Precondizioni** | Un volume con «mi piace» (UC-19) o con «Avvisami» (UC-20) cambia disponibilità |
| **Pagine e API** | servizio delle notifiche, email di disponibilità |

**Flusso principale**

1. Quando il prestatore registra la consegna (UC-30), chi ha il volume fra i preferiti riceve notifica ed email: «è appena andato in prestito».
2. Quando il prestatore conferma la restituzione (UC-32), ricevono notifica ed email «di nuovo disponibile» chi lo ha fra i preferiti e chi ha chiesto l'avviso.
3. L'avviso «Avvisami» si cancella dopo l'invio.

**Postcondizioni**: notifiche ed email inviate; avvisi consumati.

### UC-69 — Registrare i destinatari attivi

| | |
|---|---|
| **Attore principale** | Sistema (a ogni richiesta con una sessione valida) |
| **Attori secondari** | Utente registrato |
| **Scopo** | Calcolare la media mensile dei destinatari attivi (Reg. UE 2022/2065, art. 24) |
| **Precondizioni** | Utente con sessione valida e account attivo |
| **Pagine e API** | registrazione dentro l'identificazione della sessione · `GET /api/stats/active-recipients` |

**Flusso principale**

1. Alla prima richiesta del mese di un account il server registra «account attivo nel mese»: solo il mese, mai pagine o orari.
2. Lo scrive al massimo una volta al mese per account, senza rallentare la richiesta.
3. La pagina Statistiche mostra la media degli ultimi sei mesi conclusi (UC-26).

**Postcondizioni**: mese registrato; si cancella dopo 12 mesi o con l'account.

## Operazioni dell'API senza un caso d'uso proprio

| Operazione | A cosa serve |
|---|---|
| `GET /api/health`, `GET /api/ping`, `GET /metrics` | Controllo dello stato per Docker, verify e monitoraggio (Prometheus) |
| `GET /api/users/{id}/avatar` | Foto del profilo di un utente, usata come immagine in schede, chat e testate |
| `GET /api/me/prefs` | Lettura delle proprie preferenze (sfondo, disposizione), usata da UC-06 e dall'avatar della barra (colore) |

Disponibili nell'API (documentate in `/api/docs`) ma oggi non usate dalle
pagine: `GET /api/users/{id}`, `GET /api/users/{id}/followers`,
`GET /api/users/{id}/following`, `GET /api/posts/{id}`,
`DELETE /api/me/org-profile` (togliere il proprio profilo dell'ente: per
tornare persona serve l'amministrazione), `GET /api/stats/ridgeline`,
`GET /api/stats/top-users`, `GET /api/stats/bisac-cooccurrence`,
`GET /api/stats/activity-timeline` (la pagina
Statistiche prende gli stessi dati da `GET /api/stats/overview`).

## Fuori dai casi d'uso attuali

Funzioni discusse ma non presenti in `3.0.0-beta.13`, documentate fra le
migliorie future in `architecture.md`:

- accesso con Google o GitHub (accantonato);
- notifiche push ad app chiusa;
- percorso fino alla libreria con distanza e tempi per mezzo di trasporto (Google Maps o OpenRouteService);
- controllo delle password trapelate all'iscrizione;
- traguardi e obiettivi per la comunità, tutorial guidato, assistente virtuale.
