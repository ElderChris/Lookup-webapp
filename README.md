# Lookup

Piattaforma web per la condivisione e il prestito di libri tra privati e
organizzazioni culturali, con ricerca geolocalizzata.

Questo documento spiega come avviare Lookup sul proprio computer e come
verificarne il funzionamento.

---

## Requisiti

| Software | Versione | Note |
|---|---|---|
| [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows, macOS) oppure Docker Engine (Linux) | Compose v2 | Deve essere **avviato** prima dei comandi qui sotto |
| [Node.js](https://nodejs.org/) | 26 o superiore | Include `npm` |
| [Git](https://git-scm.com/) | qualsiasi recente | Per clonare il repository |

Porte che devono essere libere: `8080` (applicazione), `3000` (API),
`5432` (PostgreSQL), `6379` (Redis), `1025` e `8025` (email di prova).

---

## Installazione

```bash
git clone https://github.com/ElderChris/Lookup-webapp.git
cd Lookup-webapp
npm ci
```

`npm ci` installa le dipendenze e crea il file di configurazione
`apps/api/.env` a partire da `apps/api/.env.example`. I valori predefiniti
funzionano senza modifiche.

---

## Avvio

### 1. Servizi

```bash
docker compose --profile backend up -d --build
```

Il primo avvio scarica le immagini e costruisce l'API: richiede qualche
minuto. Per controllare lo stato:

```bash
docker compose --profile backend ps
```

Tutti i servizi devono risultare `healthy` (l'API impiega circa 15 secondi).

### 2. Database (solo al primo avvio)

```bash
npm run db:migrate:deploy -w apps/api
npm run db:seed -w apps/api
```

Il primo comando crea le tabelle, il secondo carica i dati di prova
(utenti, libri, categorie): circa cinquanta librerie tra Napoli, Bari, Roma,
Milano e Pisa, con volumi, prestiti, recensioni e aggiornamenti, e gli
account dimostrativi (vedi «Account di prova»).

> Il comando `db:seed` **azzera** i dati esistenti prima di ricaricare
> quelli di prova. Va eseguito solo al primo avvio o dopo un reset, e mai in
> produzione: crea account di prova con una password nota.

#### Script SQL del database

La struttura del database è definita dalle migrazioni
(`apps/api/prisma/migrations`, SQL leggibile) e i dati di prova da
`apps/api/prisma/seed.mjs`. Per leggere il database o crearlo senza Node, le
stesse informazioni sono in tre file SQL in `apps/api/prisma/sql`:

| File | Contenuto |
|---|---|
| `01-schema.sql` | struttura completa: estensioni PostGIS, pg_trgm e citext; tabelle; campi geografici `geography(Point, 4326)` con indice GiST; funzioni, trigger, indici e vincoli |
| `02-comuni.sql` | elenco dei comuni italiani usato dalla ricerca per luogo |
| `03-dati-di-prova.sql` | dati di prova: generi, 55 utenti (persone, enti, amministratore), 393 volumi |

Si caricano in ordine su un database vuoto (PostgreSQL 16 con PostGIS):

```bash
psql -d lookup -f apps/api/prisma/sql/01-schema.sql
psql -d lookup -f apps/api/prisma/sql/02-comuni.sql
psql -d lookup -f apps/api/prisma/sql/03-dati-di-prova.sql
```

L'applicazione invece usa i due comandi qui sopra. I file si rigenerano dopo
ogni nuova migrazione o modifica del seed, con i servizi avviati:

```bash
cd apps/api
node scripts/export-sql.mjs
```

Lo script crea un database temporaneo, applica le migrazioni, carica i dati di
prova, esporta i tre file con `pg_dump` e cancella il database temporaneo. Un
test automatico segnala se `01-schema.sql` non corrisponde più alle migrazioni.

### 3. Indirizzi

| Servizio | Indirizzo |
|---|---|
| Applicazione | http://localhost:8080 |
| API — stato dei servizi | http://localhost:3000/api/health |
| API — documentazione interattiva | http://localhost:3000/api/docs |
| Email di prova (Mailpit) | http://localhost:8025 |

Tutte le email inviate dall'applicazione (conferma registrazione, recupero
password, notifiche) non escono dal computer: si leggono in Mailpit.

---

## Account di prova

I dati di prova (`npm run db:seed -w apps/api`, o `-Reseed` nel verify)
creano 55 account già confermati. **Tutti hanno la stessa password:
`Lookup2026!`**, amministratore compreso. Si accede da
http://localhost:8080/login.html con l'email e la password.

> La password è nota a chiunque legga questo file: vale solo per i dati di
> prova in locale. Il seed cancella il database e non va mai eseguito in
> produzione, dove ogni account sceglie la propria password.

### Per una dimostrazione

Account pensati per mostrare le funzioni principali, a Bari. I test
automatici non li usano: restano come descritti qui finché qualcuno non li
modifica a mano (`-Reseed` o `npm run db:seed -w apps/api` li riporta così).

| Email | Password | Tipo | Cosa mostra |
|---|---|---|---|
| `demo.lettrice@lookup.test` | `Lookup2026!` | Persona (Sofia) | Chi segue molte librerie: home con le storie delle librerie vicine e la selezione per te; preferiti, alcuni in prestito; un avviso «Avvisami» attivo; notifiche da leggere |
| `demo.prestiti@lookup.test` | `Lookup2026!` | Persona (Davide) | I prestiti in ogni stato: richieste da accettare, volume da consegnare, restituzione da confermare («Tocca a te»), prestiti in corso con chat, uno scaduto, uno chiesto e uno ricevuto da un ente |
| `demo.ente@lookup.test` | `Lookup2026!` | Ente (Biblioteca Popolare Madonnella) | La libreria di un ente: orari e contatti, schedario dei volumi, consigliati, aggiornamenti, follower e recensioni |
| `demo.nuovo@lookup.test` | `Lookup2026!` | Persona (Giorgia) | Un account appena iscritto: nessun volume e nessuna libreria seguita, con gli inviti a cominciare (aspetto della libreria senza disposizioni finché non pubblica un volume) |
| `admin@lookup.local` | `Lookup2026!` | Amministratore | Pannello di amministrazione: utenti, volumi, librerie, post e contenuti segnalati (vuoti finché qualcuno non segnala), registro delle azioni, stato del sistema |

### Librerie di Napoli

Usate anche dai test automatici.

| Email | Password | Tipo |
|---|---|---|
| `c.morandi@mail.it` | `Lookup2026!` | Persona |
| `m.devito@mail.it` | `Lookup2026!` | Persona |
| `a.russo@mail.it` | `Lookup2026!` | Persona |
| `l.esposito@mail.it` | `Lookup2026!` | Persona |
| `g.ferrari@mail.it` | `Lookup2026!` | Persona |
| `r.mazzone@mail.it` | `Lookup2026!` | Persona |
| `info@bibliosanita.org` | `Lookup2026!` | Ente |
| `contatti@lettorierranti.it` | `Lookup2026!` | Ente |
| `ciao@libreriaspaccanapoli.it` | `Lookup2026!` | Ente |
| `info@centromezzogiorno.it` | `Lookup2026!` | Ente |

### Librerie di Bari, Milano, Pisa e Roma

<details>
<summary>Quaranta account (definiti in <code>apps/api/prisma/seed-cinque-citta.mjs</code>)</summary>

| Email | Password | Tipo | Città |
|---|---|---|---|
| `annalisa.recchia@lettori.test` | `Lookup2026!` | Persona (Annalisa Recchia) | Bari |
| `francesca.ladisa@lettori.test` | `Lookup2026!` | Persona (Francesca Ladisa) | Bari |
| `giovanni.lorusso@lettori.test` | `Lookup2026!` | Persona (Giovanni Lorusso) | Bari |
| `michele.caputo@lettori.test` | `Lookup2026!` | Persona (Michele Caputo) | Bari |
| `rosanna.lacalamita@lettori.test` | `Lookup2026!` | Persona (Rosanna Lacalamita) | Bari |
| `vito.partipilo@lettori.test` | `Lookup2026!` | Persona (Vito Partipilo) | Bari |
| `biblioteca@scuolacarrassi.test` | `Lookup2026!` | Ente (Biblioteca scolastica Carrassi) | Bari |
| `ciao@paginedelmolo.test` | `Lookup2026!` | Ente (Libreria Le Pagine del Molo) | Bari |
| `info@biblioliberta.test` | `Lookup2026!` | Ente (Biblioteca di Quartiere Libertà) | Bari |
| `lettorialporto@esempio.test` | `Lookup2026!` | Ente (Associazione Lettori al Porto) | Bari |
| `andrea.villa@lettori.test` | `Lookup2026!` | Persona (Andrea Villa) | Milano |
| `federica.colombo@lettori.test` | `Lookup2026!` | Persona (Federica Colombo) | Milano |
| `laura.fumagalli@lettori.test` | `Lookup2026!` | Persona (Laura Fumagalli) | Milano |
| `paolo.brambilla@lettori.test` | `Lookup2026!` | Persona (Paolo Brambilla) | Milano |
| `stefano.galli@lettori.test` | `Lookup2026!` | Persona (Stefano Galli) | Milano |
| `valentina.sala@lettori.test` | `Lookup2026!` | Persona (Valentina Sala) | Milano |
| `biblioteca@liceocittastudi.test` | `Lookup2026!` | Ente (Biblioteca del Liceo Città Studi) | Milano |
| `ciao@tramgiallo.test` | `Lookup2026!` | Ente (Libreria Il Tram Giallo) | Milano |
| `info@bibliobovisa.test` | `Lookup2026!` | Ente (Biblioteca Condominiale Bovisa) | Milano |
| `isoladeilibri@esempio.test` | `Lookup2026!` | Ente (Associazione Isola dei Libri) | Milano |
| `beatrice.simoncini@lettori.test` | `Lookup2026!` | Persona (Beatrice Simoncini) | Pisa |
| `filippo.guidi@lettori.test` | `Lookup2026!` | Persona (Filippo Guidi) | Pisa |
| `irene.pardini@lettori.test` | `Lookup2026!` | Persona (Irene Pardini) | Pisa |
| `matteo.lenzi@lettori.test` | `Lookup2026!` | Persona (Matteo Lenzi) | Pisa |
| `niccolo.bertini@lettori.test` | `Lookup2026!` | Persona (Niccolò Bertini) | Pisa |
| `sara.nardi@lettori.test` | `Lookup2026!` | Persona (Sara Nardi) | Pisa |
| `ciao@libreriadellungarno.test` | `Lookup2026!` | Ente (Libreria del Lungarno) | Pisa |
| `info@bibliosangiusto.test` | `Lookup2026!` | Ente (Biblioteca Popolare San Giusto) | Pisa |
| `marinalegge@esempio.test` | `Lookup2026!` | Ente (Associazione Marina Legge) | Pisa |
| `segreteria@studiletterari.test` | `Lookup2026!` | Ente (Centro Studi Letterari Pisani) | Pisa |
| `daniele.mancini@lettori.test` | `Lookup2026!` | Persona (Daniele Mancini) | Roma |
| `elena.cardarelli@lettori.test` | `Lookup2026!` | Persona (Elena Cardarelli) | Roma |
| `lorenzo.ferraresi@lettori.test` | `Lookup2026!` | Persona (Lorenzo Ferraresi) | Roma |
| `marta.bellucci@lettori.test` | `Lookup2026!` | Persona (Marta Bellucci) | Roma |
| `silvia.proietti@lettori.test` | `Lookup2026!` | Persona (Silvia Proietti) | Roma |
| `tommaso.ricci@lettori.test` | `Lookup2026!` | Persona (Tommaso Ricci) | Roma |
| `ciao@gattalettrice.test` | `Lookup2026!` | Ente (Libreria La Gatta Lettrice) | Roma |
| `info@bibliogarbatella.test` | `Lookup2026!` | Ente (Biblioteca di Comunità Garbatella) | Roma |
| `segreteria@centrostudiroma.test` | `Lookup2026!` | Ente (Centro Studi Letteratura Romana) | Roma |
| `testaccio.legge@esempio.test` | `Lookup2026!` | Ente (Associazione Testaccio Legge) | Roma |

</details>

---

## Test

### Verifica completa (Windows)

Dalla cartella del progetto, in PowerShell:

```powershell
.\scripts\verify.ps1
```

Lo script controlla i requisiti, installa le dipendenze, avvia i servizi,
prepara il database (caricando i dati di prova solo se è vuoto), controlla
le versioni in esecuzione, esegue una prova delle funzioni principali
(accesso, prestiti, notifiche in tempo reale), la suite di test automatici
e i test nel browser.
Al termine mostra un riepilogo con l'esito di ogni passo.

Il dettaglio completo è salvato in `logs/verify-latest.log`.

Opzioni utili:

| Opzione | Effetto |
|---|---|
| `-SkipInstall` | Non reinstalla le dipendenze |
| `-SkipPull -SkipBuild` | Riusa le immagini Docker già presenti |
| `-SkipTests` | Salta la suite di test automatici |
| `-SkipE2E` | Salta i test nel browser |
| `-Down` | Ferma i servizi al termine |
| `-Reseed` | Ricarica i dati di prova anche se il database non è vuoto (**cancella** i dati esistenti) |

Se PowerShell impedisce l'esecuzione dello script, eseguire una sola volta:

```powershell
Set-ExecutionPolicy -Scope CurrentUser -ExecutionPolicy RemoteSigned
```

### Test automatici (qualsiasi sistema operativo)

Con i servizi avviati:

```bash
npm run test:setup-db -w apps/api
npm test -w apps/api
```

Il primo comando prepara un database dedicato ai test (`lookup_test`),
separato da quello dell'applicazione: i test non toccano i dati in uso.

### Test nel browser (Playwright)

Percorrono l'applicazione come farebbe una persona: apertura di tutte le
pagine, iscrizione con conferma via email, richiesta di prestito da ospite,
ciclo completo del prestito, sospensione da parte dell'amministratore,
recupero della password ed eliminazione dell'account.

Controllano anche l'**accessibilità** con [axe-core](https://github.com/dequelabs/axe-core)
(`e2e/tests/03-accessibilita.spec.mjs`): regole WCAG 2.1 livello A e AA su
tutte le pagine, da ospite e da amministratore, su schermo largo e a 375 px,
più alcune finestre e pannelli aperti. Un controllo automatico non sostituisce
la prova con la tastiera e con un lettore di schermo.

Una sola volta, dalla cartella del progetto (così viene scaricata la versione
del browser adatta a quella di Playwright installata):

```bash
npx playwright install chromium
```

Poi, con i servizi avviati (compreso Mailpit, da cui i test leggono i link
di conferma):

```bash
npm run test:e2e
```

I test creano solo utenti propri (nome utente che inizia con `e2e.`) e li
eliminano al termine; usano l'amministratore dei dati di prova
(`admin@lookup.local`). Indirizzi e credenziali si cambiano con le variabili
`E2E_BASE_URL`, `E2E_MAILPIT_URL`, `E2E_ADMIN_EMAIL`, `E2E_ADMIN_PASSWORD`.
In caso di errore il report dettagliato è in `e2e/report/index.html`.
`verify.ps1` li esegue automaticamente se il browser è installato.

### Prova manuale consigliata

1. Aprire http://localhost:8080 e accedere come `c.morandi@mail.it`
2. In un secondo browser (o in una finestra anonima) accedere come
   `m.devito@mail.it`
3. Dal primo utente, richiedere in prestito un libro del secondo
4. Verificare che nel secondo browser la notifica compaia **senza ricaricare
   la pagina**
5. Accettare la richiesta e seguire il prestito fino alla restituzione
6. Dalla pagina di una libreria scaricare il catalogo (CSV) e aprire la
   versione da stampare; nelle impostazioni del proprietario, scheda
   «Statistiche», i download compaiono accanto a visualizzazioni e richieste
7. Da «Modifica» di un proprio volume caricare una foto della copertina:
   l'anteprima compare subito; dopo il salvataggio la scheda mostra la foto e
   gli elenchi la miniatura

---

## Servizi opzionali

| Servizio | Avvio | Indirizzo | Credenziali |
|---|---|---|---|
| Monitoraggio (Grafana + Prometheus) | `docker compose --profile monitoring up -d` | Grafana: http://localhost:3001 — Prometheus: http://localhost:9090 | `admin` / `admin` |
| Amministrazione database (pgAdmin) | `docker compose --profile admin up -d` | http://localhost:5050 | `admin@localhost` / `admin` |

---

## Arresto e reset

```bash
# Ferma i servizi, i dati restano
docker compose --profile backend down

# Ferma i servizi e CANCELLA tutti i dati
docker compose --profile backend down -v
```

I dati stanno in volumi Docker: `lookup-postgres-data` (database) e
`lookup-media-data` (foto delle copertine caricate, in WebP). Avviando l'API
fuori da Docker (`npm run dev -w apps/api`) le foto vanno nella cartella
indicata da `MEDIA_DIR` (di base `apps/api/data/media`).

Dopo un reset, ripetere il passo 2 dell'avvio (database).

---

## Configurazione delle porte

Per cambiare una porta, copiare `.env.example` in `.env` nella cartella
principale e modificare la variabile corrispondente (`WEB_PORT`,
`POSTGRES_PORT`, `REDIS_PORT`, `PGADMIN_PORT`).

La porta dell'API (`3000`) **non va modificata**: l'applicazione la usa
come indirizzo fisso.

Le altre impostazioni dell'API stanno in `apps/api/.env`, descritte una per
una in `apps/api/.env.example` (per esempio `RATE_LIMIT_MAX`, le richieste al
minuto accettate da uno stesso indirizzo: 300 di base, `verify.ps1` lo porta
a 3000 per i test nel browser).

**Prima della messa in produzione** impostare `LOAN_DEBUG=false` (nel file
`.env` principale per Docker, in `apps/api/.env` per l'API avviata a mano):
spegne il pulsante di debug che, nella pagina dei prestiti, fa avanzare un
prestito di un passo anche al posto dell'altra persona. Serve solo per le
prove.

La ricerca dei dati di un volume dall'ISBN usa Open Library e, se servono,
Google Books. Senza chiave Google Books ha una quota condivisa spesso
esaurita: una chiave gratuita della «Books API» va in
`GOOGLE_BOOKS_API_KEY` (facoltativa). La lettura del codice a barre con la
fotocamera funziona solo su `localhost` o in https.

---

## Problemi comuni

| Sintomo | Soluzione |
|---|---|
| `error during connect` o `Cannot connect to the Docker daemon` | Docker Desktop non è avviato |
| `port is already allocated` | Una porta è occupata da un altro programma: liberarla o cambiarla (vedi sopra) |
| L'accesso con gli account di prova non funziona | Eseguire `npm run db:seed -w apps/api` |
| `/api/health` risponde `degraded` | PostgreSQL o Redis non sono pronti: attendere qualche secondo e verificare con `docker compose --profile backend ps` |
| Le modifiche non si vedono nel browser | Ricaricare senza cache (Ctrl+F5) |

---

## Licenza

GNU General Public License versione 3 (GPL-3.0): testo completo nel file
[LICENSE](LICENSE). Caratteri e librerie in `apps/web/vendor` mantengono le
rispettive licenze, incluse nelle loro cartelle.

### Dati di terze parti

- **Comuni italiani** (ricerca per luogo in Esplora): confini amministrativi
  © ISTAT, licenza [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/),
  nella versione GeoJSON di Openpolis
  ([geojson-italy](https://github.com/guglielmo/geojson-italy)). Sono caricati nel
  database dalla migrazione `20261125150000_places`, generata con
  `apps/api/scripts/build-places-migration.mjs` (istruzioni nel file).
- **Mappe**: © contributori di OpenStreetMap, licenza ODbL.
- **Copertine dei volumi senza foto caricata**: cercate con l'ISBN su
  [Open Library](https://openlibrary.org) (immagini sui server dell'Internet
  Archive) e, se lì mancano, su [Google Books](https://books.google.it). Le
  carica il browser di chi guarda: Lookup non le conserva.
- **Dati dei volumi dall'ISBN** (titolo, autore, anno, pagine, lingua),
  proposti a chi pubblica: [Open Library](https://openlibrary.org) (dati CC0)
  e [Google Books](https://books.google.it), chiesti dal server di Lookup e
  conservati in cache per qualche giorno.
- **Volumi dei dati di prova di Bari, Roma, Milano e Pisa** (account
  dimostrativi compresi): titoli,
  ISBN-13, anno dell'edizione e pagine delle edizioni italiane verificati su
  [Open Library](https://openlibrary.org) (dati CC0); le note sullo stato delle
  copie e le librerie sono inventate.
- **Foto del profilo dei lettori nei dati di prova**: volti generati da
  [This Person Does Not Exist](https://thispersondoesnotexist.com) (immagini
  create da una rete generativa, non ritraggono persone reali), ridotti a
  256×256 in `apps/api/prisma/seed-assets/avatars/`; per sostituirli:
  `apps/api/scripts/volti-seed.mjs --force`.
- **Lettore dei codici a barre**: [barcode-detector](https://github.com/Sec-ant/barcode-detector)
  e [zxing-wasm](https://github.com/Sec-ant/zxing-wasm) (MIT), build in
  WebAssembly di [ZXing-C++](https://github.com/zxing-cpp/zxing-cpp)
  (Apache 2.0), in `apps/web/vendor`.
