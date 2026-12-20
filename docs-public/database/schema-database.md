# Schema del database di Lookup

Versione `3.0.0-beta.13` (dicembre 2026). PostgreSQL 16 con PostGIS 3.7 ed
estensioni `postgis`, `pg_trgm`, `citext`; struttura definita dalle 28
migrazioni Prisma in `apps/api/prisma/migrations` (modelli in
`apps/api/prisma/schema.prisma`). **34 tabelle, 266 colonne, 46 chiavi
esterne, 3 riferimenti logici senza chiave esterna**, un trigger.

Lo schema fisico qui sotto è ricavato dal database reale: le migrazioni sono
state applicate a un database vuoto e tabelle, colonne, chiavi e indici sono
stati letti dal catalogo di PostgreSQL (`information_schema`, `pg_constraint`,
`pg_indexes`). La tabella `spatial_ref_sys` di PostGIS non è riportata.

## Come leggere i diagrammi

**Schema concettuale (notazione di Chen)**

| Simbolo | Significato |
|---|---|
| Rettangolo | Entità |
| Rombo | Relazione fra entità |
| Ovale | Attributo; sottolineato se è la chiave |
| Triangolo «ISA» | Specializzazione (t, e = totale ed esclusiva: ogni utente è persona oppure ente) |
| (min, max) | Cardinalità: con quante istanze della relazione partecipa ciascuna istanza dell'entità |

**Schema fisico (notazione crow's foot)**

| Simbolo | Significato |
|---|---|
| Riquadro | Tabella: chiave primaria in alto, poi le altre colonne con il tipo |
| `*` / pallino pieno | Colonna obbligatoria (`NOT NULL`) |
| PK, FK, UQ | Chiave primaria, chiave esterna, valore unico |
| `\|\|` | Esattamente uno |
| `\|o` | Zero o uno |
| `o{` (zampa di gallina) | Zero o molti |
| Linea tratteggiata | Riferimento logico senza chiave esterna |

I colori dei riquadri indicano l'area: utenti e accesso (rosa), volumi
(sabbia), prestiti (verde), comunità (azzurro), moderazione (terracotta),
DSA e luoghi (lilla). Nei diagrammi per area le tabelle di altre aree
compaiono ridotte alla sola chiave primaria.

## Schema concettuale

![Schema concettuale in notazione di Chen](diagrammi/10-concettuale-chen.svg)

Lettura delle principali cardinalità:

- un **utente** possiede zero o più **volumi**; ogni volume ha esattamente un proprietario;
- un volume ha da uno a cinque **generi**; un genere può essere sottogenere di una macro-area;
- un **prestito** riguarda un solo volume e due utenti con ruoli diversi (chi chiede, chi presta) e contiene zero o più **messaggi**;
- fra utenti: **recensisce** (con voto e testo, una per coppia) e **segue** sono relazioni molti-a-molti dell'entità con sé stessa;
- fra utenti e volumi: **mi piace**, **avvisami** e **consiglia** (al massimo tre per utente, con nota e posizione);
- un **caso di moderazione** riguarda una libreria, raccoglie una o più **segnalazioni**, è votato da al massimo cinque **giurati** e produce al massimo un **avvertimento**;
- **profilo dell'ente** e **preferenze** sono in relazione 1:1 facoltativa con l'utente;
- **segnalazione DSA** e **comune** sono indipendenti dal resto.

## Schema fisico completo

![Schema fisico completo](diagrammi/00-schema-completo.svg)

## Area — Utenti, profili e accesso

![Area — Utenti, profili e accesso](diagrammi/01-utenti-accesso.svg)

Il centro dello schema è `users`: quasi tutte le altre tabelle vi puntano con una chiave esterna e `ON DELETE CASCADE`, così l'eliminazione di un account cancella i suoi dati in un colpo solo. Le tabelle di Better Auth (`account`, `session`, `verification`) gestiscono accesso e token.

#### `users`

Un account: persona o ente (`account_type`). Contiene i dati di accesso usati da Better Auth (`email`, `email_verified`), il profilo pubblico (`display_name`, `bio`, `city`, foto in `avatar_data_url` o icona in `avatar_icon`), il ruolo (`user`, `moderator`, `admin`) e lo stato (`pending` fino alla conferma dell'email, `active`, `suspended`, `banned`; `deleted` è un valore storico). La posizione vera (`lat`, `lng`, `location`) non esce mai dal server: il trigger `sync_user_location_from_latlng` ne ricava la versione pubblica (`public_city`, `public_lat`, `public_lng`, `public_location`) secondo `location_precision` (0 nascosta, 1 città, 2 zona di circa 220 m, 3 esatta). `accepts_loans` mette in pausa i prestiti; `banned_at` e `deletion_due_at` gestiscono il blocco al terzo avvertimento; `organization_since` registra il passaggio da persona a ente.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | text | no |  | PK |
| `username` | varchar(30) | no |  | UNIQUE |
| `email` | varchar(255) | no |  | UNIQUE |
| `display_name` | varchar(100) | no |  |  |
| `bio` | text | sì |  |  |
| `avatar_url` | varchar(500) | sì |  |  |
| `avatar_data_url` | text | sì |  |  |
| `city` | varchar(150) | sì |  |  |
| `account_type` | varchar(20) | no | `'person'` |  |
| `lat` | double precision | sì |  |  |
| `lng` | double precision | sì |  |  |
| `location` | geography(Point, 4326) | sì |  |  |
| `role` | varchar(20) | no | `'user'` |  |
| `status` | varchar(20) | no | `'active'` |  |
| `email_verified` | boolean | no | `false` |  |
| `public_profile` | boolean | no | `true` |  |
| `welcome_index` | integer | no | `0` |  |
| `created_at` | timestamptz | no | `now` |  |
| `updated_at` | timestamptz | no |  |  |
| `last_login_at` | timestamptz | sì |  |  |
| `location_precision` | smallint | sì |  |  |
| `public_city` | varchar(150) | sì |  |  |
| `public_lat` | double precision | sì |  |  |
| `public_lng` | double precision | sì |  |  |
| `public_location` | geography(Point, 4326) | sì |  |  |
| `terms_accepted_at` | timestamptz | sì |  |  |
| `accepts_loans` | boolean | no | `true` |  |
| `banned_at` | timestamptz | sì |  |  |
| `deletion_due_at` | timestamptz | sì |  |  |
| `organization_since` | timestamptz | sì |  |  |
| `avatar_icon` | varchar(30) | sì |  |  |

**Indici**: `users_account_type_idx` (indice): `btree (account_type)`; `users_deletion_due_at_idx` (indice): `btree (deletion_due_at)`; `users_email_key` (unico): `btree (email)`; `users_location_gist` (indice): `gist (location)`; `users_public_location_gist` (indice): `gist (public_location)`; `users_status_idx` (indice): `btree (status)`; `users_username_key` (unico): `btree (username)`.

#### `user_preferences`

Aspetto della pagina della libreria, uno per account (relazione 1:1). `background` è lo sfondo scelto (sei per le persone, quattro in più per gli enti) e decide `theme`, il colore della copertina; `view_mode` è la disposizione dei volumi (`grid`, `shelf`, `showcase`, `catalog` solo per gli enti) e `sort_by` l'ordine.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `user_id` | text | no |  | PK, FK → `users.id` |
| `view_mode` | varchar(20) | no | `'grid'` |  |
| `theme` | varchar(20) | no | `'classic'` |  |
| `sort_by` | varchar(20) | no | `'recent'` |  |
| `updated_at` | timestamptz | no |  |  |
| `background` | varchar(20) | no | `'carta'` |  |

#### `organization_profiles`

Dati dell'ente, solo per gli account di tipo ente (relazione 1:1 facoltativa): denominazione, categoria, referente, sito, contatti, indirizzo pubblico, orari e data della dichiarazione di rappresentarlo.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `user_id` | text | no |  | PK, FK → `users.id` |
| `legal_name` | varchar(200) | no |  |  |
| `org_category` | varchar(30) | no | `'altro'` |  |
| `contact_person` | varchar(120) | sì |  |  |
| `website` | varchar(300) | sì |  |  |
| `public_email` | varchar(255) | sì |  |  |
| `public_phone` | varchar(30) | sì |  |  |
| `public_address` | varchar(200) | sì |  |  |
| `opening_hours` | text | sì |  |  |
| `created_at` | timestamptz | no | `now` |  |
| `updated_at` | timestamptz | no |  |  |
| `representation_declared_at` | timestamptz | sì |  |  |

**Indici**: `organization_profiles_org_category_idx` (indice): `btree (org_category)`.

#### `account`

Credenziali di Better Auth: una riga per metodo di accesso. Oggi c'è solo `provider_id = 'credential'` (email e password, con l'impronta scrypt in `password`); le colonne dei token restano per eventuali accessi esterni, non attivi.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | text | no |  | PK |
| `user_id` | text | no |  | FK → `users.id` |
| `account_id` | text | no |  |  |
| `provider_id` | varchar(30) | no |  |  |
| `access_token` | text | sì |  |  |
| `refresh_token` | text | sì |  |  |
| `id_token` | text | sì |  |  |
| `access_token_expires_at` | timestamptz | sì |  |  |
| `refresh_token_expires_at` | timestamptz | sì |  |  |
| `scope` | text | sì |  |  |
| `password` | text | sì |  |  |
| `created_at` | timestamptz | no |  |  |
| `updated_at` | timestamptz | no |  |  |

**Indici**: `account_provider_id_account_id_key` (unico): `btree (provider_id, account_id)`; `account_user_id_idx` (indice): `btree (user_id)`.

#### `session`

Sessioni di Better Auth: token del cookie, scadenza (7 giorni dall'ultimo uso), indirizzo IP e browser, mostrati in «Sicurezza dell'account». Le scadute si cancellano ogni notte.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | text | no |  | PK |
| `user_id` | text | no |  | FK → `users.id` |
| `token` | text | no |  | UNIQUE |
| `expires_at` | timestamptz | no |  |  |
| `ip_address` | varchar(45) | sì |  |  |
| `user_agent` | text | sì |  |  |
| `created_at` | timestamptz | no |  |  |
| `updated_at` | timestamptz | no |  |  |

**Indici**: `session_expires_at_idx` (indice): `btree (expires_at)`; `session_token_key` (unico): `btree (token)`; `session_user_id_idx` (indice): `btree (user_id)`.

#### `verification`

Token temporanei di Better Auth: conferma dell'email (24 ore), reimpostazione della password (un'ora) e link personale dell'account bloccato. Non ha chiavi esterne: `identifier` contiene l'oggetto del token.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | text | no |  | PK |
| `identifier` | varchar(255) | no |  |  |
| `value` | text | no |  |  |
| `expires_at` | timestamptz | no |  |  |
| `created_at` | timestamptz | no | `now` |  |
| `updated_at` | timestamptz | no |  |  |

**Indici**: `verification_expires_at_idx` (indice): `btree (expires_at)`; `verification_identifier_idx` (indice): `btree (identifier)`.

#### `user_active_months`

Mesi in cui un account ha usato il servizio con una sessione valida, per la media dei destinatari attivi (Reg. UE 2022/2065, art. 24). Solo il mese, mai pagine o orari; cancellati dopo 12 mesi o con l'account.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `user_id` | text | no |  | PK, FK → `users.id` |
| `month` | date | no |  | PK |

**Indici**: `user_active_months_month_idx` (indice): `btree (month)`.

## Area — Volumi e generi

![Area — Volumi e generi](diagrammi/02-volumi-generi.svg)

Un volume appartiene a un utente e ha da uno a cinque generi. Le tabelle con chiave composta (`book_likes`, `book_watches`, `library_picks`, `book_categories`) realizzano le relazioni molti-a-molti; `book_view_days` conta le visite in forma anonima.

#### `books`

Un volume pubblicato da un utente (`owner_id`). Dati bibliografici (titolo, autore, anno, lingua, ISBN, pagine), nota di chi presta (`description`) e stato di conservazione (`condition`). `available` è falso mentre è in prestito; `status` vale `active`, `hidden` (nascosto dall'amministrazione), `pending_email` (proprietario non ancora confermato) o `removed` (ritirato: resta per lo storico dei prestiti). `view_count` e `request_count` sono totali precalcolati; `cover_key` indica i file WebP della foto caricata.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | integer | no | `sequenza` | PK |
| `owner_id` | text | no |  | FK → `users.id` |
| `title` | varchar(500) | no |  |  |
| `author` | varchar(300) | no |  |  |
| `year` | integer | sì |  |  |
| `language` | varchar(50) | no | `'Italiano'` |  |
| `isbn` | varchar(13) | sì |  |  |
| `pages` | integer | sì |  |  |
| `description` | text | sì |  |  |
| `condition` | varchar(30) | no | `'buone condizioni'` |  |
| `available` | boolean | no | `true` |  |
| `view_count` | integer | no | `0` |  |
| `request_count` | integer | no | `0` |  |
| `status` | varchar(20) | no | `'active'` |  |
| `created_at` | timestamptz | no | `now` |  |
| `updated_at` | timestamptz | no |  |  |
| `cover_key` | varchar(40) | sì |  |  |

**Indici**: `books_available_idx` (indice): `btree (available)`; `books_owner_id_idx` (indice): `btree (owner_id)`; `books_status_idx` (indice): `btree (status)`.

#### `categories`

Generi: 11 macro-aree e i loro sottogeneri (gerarchia con `parent_id`, che punta a sé stessa). `slug` e `name` sono unici; `bisac_code` collega alla classificazione BISAC.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | integer | no | `sequenza` | PK |
| `name` | varchar(80) | no |  | UNIQUE |
| `slug` | varchar(80) | no |  | UNIQUE |
| `description` | text | sì |  |  |
| `sort_order` | smallint | no | `0` |  |
| `is_active` | boolean | no | `true` |  |
| `bisac_code` | varchar(20) | sì |  |  |
| `parent_id` | integer | sì |  | FK → `categories.id` |

**Indici**: `categories_name_key` (unico): `btree (name)`; `categories_parent_id_idx` (indice): `btree (parent_id)`; `categories_slug_key` (unico): `btree (slug)`.

#### `book_categories`

Associazione molti-a-molti fra volumi e generi (da uno a tre per volume); `is_primary` indica il genere principale, mostrato sulle schede.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `book_id` | integer | no |  | PK, FK → `books.id` |
| `category_id` | integer | no |  | PK, FK → `categories.id` |
| `is_primary` | boolean | no | `false` |  |

**Indici**: `book_categories_category_id_idx` (indice): `btree (category_id)`.

#### `book_likes`

«Mi piace» di un utente a un volume (molti-a-molti): il volume entra fra i preferiti e il suo proprietario non è avvisato chi è.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `user_id` | text | no |  | PK, FK → `users.id` |
| `book_id` | integer | no |  | PK, FK → `books.id` |
| `created_at` | timestamptz | no | `now` |  |

**Indici**: `book_likes_book_id_idx` (indice): `btree (book_id)`.

#### `book_watches`

Avviso «Avvisami» chiesto su un volume in prestito: vale una volta e si cancella dopo l'invio della notifica e dell'email.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `user_id` | text | no |  | PK, FK → `users.id` |
| `book_id` | integer | no |  | PK, FK → `books.id` |
| `created_at` | timestamptz | no | `now` |  |

**Indici**: `book_watches_book_id_idx` (indice): `btree (book_id)`.

#### `book_view_days`

Visualizzazioni di un volume per giorno, in forma anonima (nessun riferimento a chi ha guardato): alimentano l'andamento delle statistiche.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `book_id` | integer | no |  | PK, FK → `books.id` |
| `day` | date | no |  | PK |
| `count` | integer | no | `0` |  |

#### `library_picks`

«Consigliati da…»: fino a tre volumi propri in evidenza nella pagina della libreria, ciascuno con una nota di 160 caratteri al massimo e la posizione (unica per utente).

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `user_id` | text | no |  | PK, FK → `users.id` |
| `book_id` | integer | no |  | PK, FK → `books.id` |
| `position` | smallint | no |  |  |
| `note` | varchar(160) | sì |  |  |
| `created_at` | timestamptz | no | `now` |  |

**Indici**: `library_picks_book_id_idx` (indice): `btree (book_id)`; `library_picks_user_id_position_key` (unico): `btree (user_id, "position")`.

## Area — Prestiti

![Area — Prestiti](diagrammi/03-prestiti.svg)

Ogni prestito collega un volume e due utenti con ruoli diversi (chi chiede e chi presta) e ha la sua chat. Le notifiche possono puntare a un prestito per il link diretto.

#### `loan_requests`

Un prestito, dalla richiesta alla chiusura. Collega il volume, chi lo chiede (`requester_id`) e il proprietario (`lender_id`). `status` segue il ciclo `requested` → `confirmed` → `borrowed` → `returning` → `returned`, con gli esiti `rejected`, `cancelled` e `closed` (chiuso senza restituzione con un account bloccato); ogni passaggio ha la sua data. `days_requested` (5–28) e `deadline` danno la scadenza; `reminder_sent_at` e `pre_reminder_sent_at` evitano solleciti doppi; `*_last_read_at` servono per i messaggi non letti.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | integer | no | `sequenza` | PK |
| `book_id` | integer | no |  | FK → `books.id` |
| `requester_id` | text | no |  | FK → `users.id` |
| `lender_id` | text | no |  | FK → `users.id` |
| `message` | text | sì |  |  |
| `status` | varchar(20) | no | `'requested'` |  |
| `requested_at` | timestamptz | no | `now` |  |
| `confirmed_at` | timestamptz | sì |  |  |
| `borrowed_at` | timestamptz | sì |  |  |
| `returning_at` | timestamptz | sì |  |  |
| `returned_at` | timestamptz | sì |  |  |
| `rejected_at` | timestamptz | sì |  |  |
| `cancelled_at` | timestamptz | sì |  |  |
| `days_requested` | integer | sì |  |  |
| `deadline` | timestamptz | sì |  |  |
| `reminder_sent_at` | timestamptz | sì |  |  |
| `pre_reminder_sent_at` | timestamptz | sì |  |  |
| `reject_reason` | text | sì |  |  |
| `requester_last_read_at` | timestamptz | sì |  |  |
| `lender_last_read_at` | timestamptz | sì |  |  |
| `closed_at` | timestamptz | sì |  |  |

**Indici**: `loan_requests_book_id_idx` (indice): `btree (book_id)`; `loan_requests_lender_id_requested_at_idx` (indice): `btree (lender_id, requested_at DESC)`; `loan_requests_requester_id_requested_at_idx` (indice): `btree (requester_id, requested_at DESC)`; `loan_requests_status_deadline_pre_reminder_sent_at_idx` (indice): `btree (status, deadline, pre_reminder_sent_at)`; `loan_requests_status_deadline_reminder_sent_at_idx` (indice): `btree (status, deadline, reminder_sent_at)`; `loan_requests_status_idx` (indice): `btree (status)`.

#### `loan_messages`

Messaggi della chat di un prestito, compresi quelli di sistema che raccontano i cambi di stato. Li vedono solo le due persone del prestito.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | integer | no | `sequenza` | PK |
| `loan_id` | integer | no |  | FK → `loan_requests.id` |
| `sender_id` | text | no |  | FK → `users.id` |
| `body` | text | no |  |  |
| `created_at` | timestamptz | no | `now` |  |

**Indici**: `loan_messages_loan_id_created_at_idx` (indice): `btree (loan_id, created_at)`.

## Area — Comunità, notifiche e statistiche

![Area — Comunità, notifiche e statistiche](diagrammi/04-social-notifiche.svg)

Relazioni fra utenti (recensioni, follow), post con reazioni e segnalazioni, notifiche e le due tabelle di conteggi anonimi per le statistiche e le storie.

#### `reviews`

Recensione di un utente a un altro (voto da 1 a 5 e testo), possibile solo dopo un prestito concluso fra i due; una sola per coppia autore–destinatario (unicità su `target_user_id`, `reviewer_id`).

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | integer | no | `sequenza` | PK |
| `target_user_id` | text | no |  | FK → `users.id` |
| `reviewer_id` | text | no |  | FK → `users.id` |
| `rating` | smallint | no |  |  |
| `text` | text | no |  |  |
| `created_at` | timestamp | no | `now` |  |
| `updated_at` | timestamp | sì |  |  |

**Indici**: `reviews_reviewer_id_created_at_idx` (indice): `btree (reviewer_id, created_at DESC)`; `reviews_target_user_id_created_at_idx` (indice): `btree (target_user_id, created_at DESC)`; `reviews_target_user_id_reviewer_id_key` (unico): `btree (target_user_id, reviewer_id)`.

#### `user_follows`

Chi segue chi (molti-a-molti fra utenti): alimenta le novità e gli aggiornamenti nei preferiti.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `follower_id` | text | no |  | PK, FK → `users.id` |
| `followed_id` | text | no |  | PK, FK → `users.id` |
| `created_at` | timestamptz | no | `now` |  |

**Indici**: `user_follows_followed_id_idx` (indice): `btree (followed_id)`.

#### `posts`

Aggiornamenti pubblicati da una libreria (fino a 500 caratteri). `status` vale `active`, `hidden` o `removed`.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | varchar(40) | no |  | PK |
| `author_id` | text | no |  | FK → `users.id` |
| `content` | text | no |  |  |
| `status` | varchar(20) | no | `'active'` |  |
| `created_at` | timestamptz | no | `now` |  |
| `updated_at` | timestamptz | no |  |  |

**Indici**: `posts_author_id_created_at_idx` (indice): `btree (author_id, created_at DESC)`; `posts_created_at_idx` (indice): `btree (created_at DESC)`.

#### `post_reactions`

Reazioni ai post: una per utente e post, con l'emoji (👍 ❤️ 👏 🤔) nella chiave.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `post_id` | varchar(40) | no |  | PK, FK → `posts.id` |
| `user_id` | text | no |  | PK, FK → `users.id` |
| `emoji` | varchar(16) | no |  | PK |
| `created_at` | timestamptz | no | `now` |  |

**Indici**: `post_reactions_post_id_idx` (indice): `btree (post_id)`.

#### `post_reports`

Segnalazioni di un post all'amministrazione, con motivo e nota; si archiviano o portano all'eliminazione del post.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | integer | no | `sequenza` | PK |
| `post_id` | varchar(40) | no |  | FK → `posts.id` |
| `reporter_id` | text | no |  | FK → `users.id` |
| `reason` | varchar(40) | no |  |  |
| `note` | text | sì |  |  |
| `created_at` | timestamptz | no | `now` |  |

**Indici**: `post_reports_post_id_idx` (indice): `btree (post_id)`.

#### `notifications`

Notifiche nell'app: destinatario (`user_id`), chi le ha generate (`actor_id`, facoltativo), volume e prestito coinvolti per il link diretto, tipo e testo; `read_at` le segna lette. Arrivano anche in tempo reale (SSE).

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | integer | no | `sequenza` | PK |
| `user_id` | text | no |  | FK → `users.id` |
| `type` | varchar(40) | no |  |  |
| `actor_id` | text | sì |  | FK → `users.id` |
| `book_id` | integer | sì |  | FK → `books.id` |
| `message` | text | no |  |  |
| `created_at` | timestamptz | no | `now` |  |
| `read_at` | timestamptz | sì |  |  |
| `loan_id` | integer | sì |  | FK → `loan_requests.id` |

**Indici**: `notifications_user_id_created_at_idx` (indice): `btree (user_id, created_at DESC)`.

#### `library_story_views`

Ultima volta che un utente ha guardato la storia di una libreria nella home: se dopo ci sono novità l'anello è colorato.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `user_id` | text | no |  | PK, FK → `users.id` |
| `library_id` | text | no |  | PK, FK → `users.id` |
| `seen_at` | timestamptz | no | `now` |  |

#### `catalog_download_days`

Download del catalogo di una libreria per giorno e formato (`csv` o `print`), anonimi; il proprietario non viene contato.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `owner_id` | text | no |  | PK, FK → `users.id` |
| `day` | date | no |  | PK |
| `format` | varchar(10) | no |  | PK |
| `count` | integer | no | `0` |  |

## Area — Moderazione, giuria e amministrazione

![Area — Moderazione, giuria e amministrazione](diagrammi/05-moderazione.svg)

Un caso raccoglie le segnalazioni su una libreria, la giuria estratta e l'eventuale avvertimento. `banned_emails` e `admin_audit_log` non hanno chiavi esterne di proposito: devono sopravvivere all'eliminazione degli account.

#### `moderation_cases`

Un caso di moderazione su una libreria (`target_id`); al massimo uno aperto per libreria. Contiene la risposta della libreria (`defense`, entro `defense_due_at`), il modo d'esame (`review_mode`: giuria o amministrazione, con `admin_reason`), le scadenze del voto e la decisione (`status`: `open`, `warned`, `dismissed`; `decided_by`: `jury` o `admin`; `decision_note`).

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | integer | no | `sequenza` | PK |
| `target_id` | text | no |  | FK → `users.id` |
| `status` | varchar(20) | no | `'open'` |  |
| `defense` | text | sì |  |  |
| `defense_at` | timestamptz | sì |  |  |
| `defense_due_at` | timestamptz | no |  |  |
| `decided_at` | timestamptz | sì |  |  |
| `decided_by` | varchar(10) | sì |  |  |
| `decision_note` | text | sì |  |  |
| `created_at` | timestamptz | no | `now` |  |
| `review_mode` | varchar(10) | sì |  |  |
| `admin_reason` | varchar(20) | sì |  |  |
| `jury_drawn_at` | timestamptz | sì |  |  |
| `voting_due_at` | timestamptz | sì |  |  |

**Indici**: `moderation_cases_status_created_at_idx` (indice): `btree (status, created_at)`; `moderation_cases_target_id_status_idx` (indice): `btree (target_id, status)`.

#### `library_reports`

Segnalazioni che compongono un caso: chi segnala, motivo e nota. Un utente segnala la stessa libreria una volta per caso (unicità su `case_id`, `reporter_id`) e non più di una volta ogni 30 giorni (controllo dell'API).

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | integer | no | `sequenza` | PK |
| `case_id` | integer | no |  | FK → `moderation_cases.id` |
| `reporter_id` | text | no |  | FK → `users.id` |
| `reason` | varchar(30) | no |  |  |
| `note` | text | sì |  |  |
| `created_at` | timestamptz | no | `now` |  |

**Indici**: `library_reports_case_id_reporter_id_key` (unico): `btree (case_id, reporter_id)`; `library_reports_reporter_id_created_at_idx` (indice): `btree (reporter_id, created_at)`.

#### `user_warnings`

Avvertimento dato alla fine di un caso (uno per caso, `case_id` unico): vale 12 mesi (`expires_at`), può essere annullato (`revoked_at`) e contiene il riesame chiesto dall'utente con l'esito (`appeal_outcome`: `upheld` o `annulled`).

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | integer | no | `sequenza` | PK |
| `user_id` | text | no |  | FK → `users.id` |
| `case_id` | integer | no |  | FK → `moderation_cases.id`, UNIQUE |
| `created_at` | timestamptz | no | `now` |  |
| `expires_at` | timestamptz | no |  |  |
| `revoked_at` | timestamptz | sì |  |  |
| `appeal_text` | text | sì |  |  |
| `appeal_at` | timestamptz | sì |  |  |
| `appeal_decided_at` | timestamptz | sì |  |  |
| `appeal_outcome` | varchar(10) | sì |  |  |
| `appeal_note` | text | sì |  |  |

**Indici**: `user_warnings_appeal_at_idx` (indice): `btree (appeal_at)`; `user_warnings_case_id_key` (unico): `btree (case_id)`; `user_warnings_user_id_expires_at_idx` (indice): `btree (user_id, expires_at)`.

#### `jurors`

Ruolo di giurato di un utente (1:1 facoltativa): candidatura con motivazione, stato (`candidate`, `active`, `rejected`, `revoked`, `withdrawn`) con la nota del rifiuto o della revoca, e chi ha deciso (`decided_by`: un amministratore, l'utente stesso per la rinuncia o `system` per la revoca automatica; riferimento logico a `users` senza chiave esterna).

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `user_id` | text | no |  | PK, FK → `users.id` |
| `status` | varchar(20) | no | `'candidate'` |  |
| `motivation` | text | sì |  |  |
| `applied_at` | timestamptz | no | `now` |  |
| `decided_at` | timestamptz | sì |  |  |
| `decided_by` | varchar(40) | sì |  |  |
| `status_note` | text | sì |  |  |

**Indici**: `jurors_status_idx` (indice): `btree (status)`.

#### `case_jurors`

Giurati estratti per un caso (cinque): voto (`warn` o `dismiss`), commento visto solo dall'amministrazione, scadenza e data del voto (`expired_at` se lasciato scadere, conta per l'affidabilità).

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `case_id` | integer | no |  | PK, FK → `moderation_cases.id` |
| `juror_id` | text | no |  | PK, FK → `jurors.user_id` |
| `vote` | varchar(10) | sì |  |  |
| `comment` | text | sì |  |  |
| `assigned_at` | timestamptz | no | `now` |  |
| `voted_at` | timestamptz | sì |  |  |
| `expired_at` | timestamptz | sì |  |  |

**Indici**: `case_jurors_juror_id_assigned_at_idx` (indice): `btree (juror_id, assigned_at)`.

#### `banned_emails`

Impronta SHA-256 dell'email degli account eliminati dopo il blocco: impedisce di reiscriversi con la stessa email per 3 anni. Nessun altro dato.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `email_hash` | varchar(64) | no |  | PK |
| `banned_at` | timestamptz | no | `now` |  |
| `expires_at` | timestamptz | no |  |  |

**Indici**: `banned_emails_expires_at_idx` (indice): `btree (expires_at)`.

#### `admin_audit_log`

Registro delle azioni amministrative: chi (`admin_id`), cosa (`action`), su quale oggetto (`target_type`, `target_id`), dettagli in JSON, indirizzo IP e browser. Volutamente senza chiavi esterne: resta anche se l'utente o il contenuto vengono cancellati; si cancella dopo 12 mesi.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | text | no |  | PK |
| `admin_id` | varchar(40) | no |  |  |
| `action` | varchar(60) | no |  |  |
| `target_type` | varchar(30) | sì |  |  |
| `target_id` | varchar(60) | sì |  |  |
| `payload` | jsonb | sì |  |  |
| `ip_address` | varchar(45) | sì |  |  |
| `user_agent` | varchar(500) | sì |  |  |
| `created_at` | timestamptz | no | `now` |  |

**Indici**: `admin_audit_log_action_idx` (indice): `btree (action)`; `admin_audit_log_admin_id_idx` (indice): `btree (admin_id)`; `admin_audit_log_created_at_idx` (indice): `btree (created_at)`; `admin_audit_log_target_type_target_id_idx` (indice): `btree (target_type, target_id)`.

## Area — Segnalazioni DSA e luoghi

![Area — Segnalazioni DSA e luoghi](diagrammi/06-dsa-luoghi.svg)

Tabelle indipendenti dal resto: le segnalazioni DSA possono arrivare da chi non ha un account, e l'elenco dei comuni è un dato di riferimento.

#### `dsa_notices`

Segnalazioni di contenuti illegali (Reg. UE 2022/2065, art. 16), aperte anche a chi non ha un account: indirizzo del contenuto, motivo, spiegazione, nome ed email di chi segnala (facoltativi per gli abusi su minori), esito con motivazione e chi ha deciso (`decided_by`, riferimento logico a `users`). Cancellate 12 mesi dopo la decisione.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `id` | text | no |  | PK |
| `content_url` | varchar(500) | no |  |  |
| `category` | varchar(20) | no |  |  |
| `explanation` | varchar(4000) | no |  |  |
| `notifier_name` | varchar(120) | sì |  |  |
| `notifier_email` | varchar(254) | sì |  |  |
| `status` | varchar(20) | no | `'received'` |  |
| `decision_note` | varchar(2000) | sì |  |  |
| `decided_at` | timestamptz | sì |  |  |
| `decided_by` | varchar(40) | sì |  |  |
| `created_at` | timestamptz | no | `now` |  |

**Indici**: `dsa_notices_status_created_at_idx` (indice): `btree (status, created_at)`.

#### `places`

Comuni italiani (codice ISTAT, provincia, regione, centro e superficie) per la ricerca per luogo; caricati da una migrazione con i dati ISTAT (CC BY 4.0).

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `code` | varchar(6) | no |  | PK |
| `name` | text | no |  |  |
| `province_code` | varchar(2) | no |  |  |
| `province_name` | text | no |  |  |
| `region_name` | text | no |  |  |
| `lat` | double precision | no |  |  |
| `lng` | double precision | no |  |  |
| `area_km2` | double precision | no |  |  |

#### `place_names`

Nomi con cui un comune si può cercare, normalizzati: ufficiale, versioni bilingui e nomi d'uso comune. Indice trigrammi (`pg_trgm`) per gli errori di battitura.

| Colonna | Tipo | Null | Predefinito | Chiave |
|---|---|---|---|---|
| `place_code` | varchar(6) | no |  | PK, FK → `places.code` |
| `name_norm` | text | no |  | PK |

**Indici**: `place_names_name_norm_idx` (indice): `btree (name_norm)`; `place_names_name_norm_trgm` (indice): `gin (name_norm gin_trgm_ops)`.

## Tutte le relazioni (chiavi esterne)

Cardinalità lette dalla struttura: lato padre «1» se la colonna è
obbligatoria, «0..1» se ammette `NULL`; lato figlio «0..1» se la colonna è
unica o coincide con la chiave primaria, altrimenti «0..N».

| Tabella padre | Tabella figlia e colonna | Cardinalità (padre : figlio) | Alla cancellazione del padre |
|---|---|---|---|
| `books` | `book_categories`.`book_id` | 1 : 0..N | CASCADE |
| `books` | `book_likes`.`book_id` | 1 : 0..N | CASCADE |
| `books` | `book_view_days`.`book_id` | 1 : 0..N | CASCADE |
| `books` | `book_watches`.`book_id` | 1 : 0..N | CASCADE |
| `books` | `library_picks`.`book_id` | 1 : 0..N | CASCADE |
| `books` | `loan_requests`.`book_id` | 1 : 0..N | CASCADE |
| `books` | `notifications`.`book_id` | 0..1 : 0..N | CASCADE |
| `categories` | `book_categories`.`category_id` | 1 : 0..N | CASCADE |
| `categories` | `categories`.`parent_id` | 0..1 : 0..N | SET NULL |
| `jurors` | `case_jurors`.`juror_id` | 1 : 0..N | CASCADE |
| `loan_requests` | `loan_messages`.`loan_id` | 1 : 0..N | CASCADE |
| `loan_requests` | `notifications`.`loan_id` | 0..1 : 0..N | CASCADE |
| `moderation_cases` | `case_jurors`.`case_id` | 1 : 0..N | CASCADE |
| `moderation_cases` | `library_reports`.`case_id` | 1 : 0..N | CASCADE |
| `moderation_cases` | `user_warnings`.`case_id` | 1 : 0..1 | CASCADE |
| `places` | `place_names`.`place_code` | 1 : 0..N | CASCADE |
| `posts` | `post_reactions`.`post_id` | 1 : 0..N | CASCADE |
| `posts` | `post_reports`.`post_id` | 1 : 0..N | CASCADE |
| `users` | `account`.`user_id` | 1 : 0..N | CASCADE |
| `users` | `book_likes`.`user_id` | 1 : 0..N | CASCADE |
| `users` | `book_watches`.`user_id` | 1 : 0..N | CASCADE |
| `users` | `books`.`owner_id` | 1 : 0..N | CASCADE |
| `users` | `catalog_download_days`.`owner_id` | 1 : 0..N | CASCADE |
| `users` | `jurors`.`user_id` | 1 : 0..1 | CASCADE |
| `users` | `library_picks`.`user_id` | 1 : 0..N | CASCADE |
| `users` | `library_reports`.`reporter_id` | 1 : 0..N | CASCADE |
| `users` | `library_story_views`.`user_id` | 1 : 0..N | CASCADE |
| `users` | `library_story_views`.`library_id` | 1 : 0..N | CASCADE |
| `users` | `loan_messages`.`sender_id` | 1 : 0..N | CASCADE |
| `users` | `loan_requests`.`requester_id` | 1 : 0..N | CASCADE |
| `users` | `loan_requests`.`lender_id` | 1 : 0..N | CASCADE |
| `users` | `moderation_cases`.`target_id` | 1 : 0..N | CASCADE |
| `users` | `notifications`.`user_id` | 1 : 0..N | CASCADE |
| `users` | `notifications`.`actor_id` | 0..1 : 0..N | CASCADE |
| `users` | `organization_profiles`.`user_id` | 1 : 0..1 | CASCADE |
| `users` | `post_reactions`.`user_id` | 1 : 0..N | CASCADE |
| `users` | `post_reports`.`reporter_id` | 1 : 0..N | CASCADE |
| `users` | `posts`.`author_id` | 1 : 0..N | CASCADE |
| `users` | `reviews`.`target_user_id` | 1 : 0..N | CASCADE |
| `users` | `reviews`.`reviewer_id` | 1 : 0..N | CASCADE |
| `users` | `session`.`user_id` | 1 : 0..N | CASCADE |
| `users` | `user_active_months`.`user_id` | 1 : 0..N | CASCADE |
| `users` | `user_follows`.`follower_id` | 1 : 0..N | CASCADE |
| `users` | `user_follows`.`followed_id` | 1 : 0..N | CASCADE |
| `users` | `user_preferences`.`user_id` | 1 : 0..1 | CASCADE |
| `users` | `user_warnings`.`user_id` | 1 : 0..N | CASCADE |

Riferimenti logici, senza chiave esterna per scelta (devono sopravvivere
alla cancellazione dell'utente o possono contenere valori diversi da un id):

| Colonna | Si riferisce a | Perché senza chiave esterna |
|---|---|---|
| `admin_audit_log.admin_id` | `users.id` | Il registro resta anche se l'amministratore viene eliminato |
| `dsa_notices.decided_by` | `users.id` | La decisione resta valida anche dopo l'eliminazione di chi l'ha presa |
| `jurors.decided_by` | `users.id` | Può valere anche `system` (revoca automatica) |

Non sono riferimenti, nonostante il nome: `moderation_cases.decided_by`
(`jury` o `admin`), `admin_audit_log.target_id` (id di qualsiasi tipo di
oggetto, indicato da `target_type`).

## Trigger e dati geografici

**`sync_user_location_trigger`** (`BEFORE INSERT OR UPDATE` su `users`) esegue
`sync_user_location_from_latlng()`:

1. se `location_precision` manca assegna il predefinito: 2 (zona) per le persone, 3 (esatta) per gli enti;
2. calcola `location` (`geography(Point, 4326)`) da `lat` e `lng`;
3. calcola la versione pubblica: `public_city` vuota se la posizione è nascosta; `public_lat`/`public_lng` vuote per «nascosta» e «città», al centro di una cella di circa 220 m per «zona» (punto fisso per cella: richieste ripetute non permettono di ricostruire la posizione), uguali alle vere per «esatta»; `public_location` di conseguenza.

Gli indici GiST `users_location_gist` e `users_public_location_gist` servono
alle ricerche per distanza (`ST_DWithin`), che usano solo
`public_location`. L'indice GIN a trigrammi su `place_names.name_norm`
permette di trovare i comuni anche con errori di battitura.

## Conservazione dei dati

Il job notturno `retention` (3:00 UTC) cancella: `admin_audit_log` dopo 12
mesi; account `pending` mai confermati dopo 30 giorni; `session` e
`verification` scaduti; account bloccati 30 giorni dopo il blocco e
`banned_emails` scadute (3 anni); file delle copertine non più usati;
`dsa_notices` decise da oltre 12 mesi; `user_active_months` oltre 12 mesi.
L'eliminazione di un account cancella in cascata tutte le righe collegate,
tranne il registro delle azioni e le segnalazioni DSA.

## Rigenerare questo documento

Gli script sono in `strumenti/` (Python 3 con il pacchetto `markdown`,
PlantUML e Graphviz):

| File | Cosa fa |
|---|---|
| `estrai-schema.sql` | Legge dal catalogo di PostgreSQL tabelle, colonne, vincoli, indici e trigger e li restituisce come JSON |
| `schema.json` | Risultato dell'estrazione usato per questa versione |
| `descrizioni.py` | Descrizioni delle tabelle e delle aree (testo scritto a mano) |
| `genera-diagrammi.py` | Scrive i diagrammi fisici `.puml` (completo e per area) e `areas.json` |
| `genera-documento.py` | Scrive `schema-database.md` |
| `genera-html.py` | Scrive `schema-database.html` con i diagrammi incorporati |

```bash
# 1. database vuoto con tutte le migrazioni (PostgreSQL 16 con PostGIS)
createdb lookup_schema
psql -d lookup_schema -c "create extension postgis; create extension pg_trgm; create extension citext;"
for m in apps/api/prisma/migrations/*/migration.sql; do psql -d lookup_schema -f "$m"; done
# 2. estrazione dello schema
cd docs-public/database/strumenti
psql -d lookup_schema -At -f estrai-schema.sql > schema.json
# 3. diagrammi, documento e pagina HTML
python genera-diagrammi.py
plantuml -tsvg ../diagrammi/0*.puml
dot -Kneato -Tsvg ../diagrammi/10-concettuale-chen.dot -o ../diagrammi/10-concettuale-chen.svg
python genera-documento.py
python genera-html.py
```

Lo schema concettuale (`10-concettuale-chen.dot`) e le descrizioni in
`descrizioni.py` sono scritti a mano: vanno aggiornati quando cambiano
entità, relazioni o tabelle. `genera-documento.py` si ferma se una tabella
non ha descrizione.
