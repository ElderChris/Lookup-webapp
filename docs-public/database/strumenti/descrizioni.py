DESC = {
 # --- Utenti, profili e accesso
 'users': "Un account: persona o ente (`account_type`). Contiene i dati di accesso usati da Better Auth (`email`, `email_verified`), il profilo pubblico (`display_name`, `bio`, `city`, foto in `avatar_data_url` o icona in `avatar_icon`), il ruolo (`user`, `moderator`, `admin`) e lo stato (`pending` fino alla conferma dell'email, `active`, `suspended`, `banned`; `deleted` è un valore storico). La posizione vera (`lat`, `lng`, `location`) non esce mai dal server: il trigger `sync_user_location_from_latlng` ne ricava la versione pubblica (`public_city`, `public_lat`, `public_lng`, `public_location`) secondo `location_precision` (0 nascosta, 1 città, 2 zona di circa 220 m, 3 esatta). `accepts_loans` mette in pausa i prestiti; `banned_at` e `deletion_due_at` gestiscono il blocco al terzo avvertimento; `organization_since` registra il passaggio da persona a ente.",
 'user_preferences': "Aspetto della pagina della libreria, uno per account (relazione 1:1). `background` è lo sfondo scelto (sei per le persone, quattro in più per gli enti) e decide `theme`, il colore della copertina; `view_mode` è la disposizione dei volumi (`grid`, `shelf`, `showcase`, `catalog` solo per gli enti) e `sort_by` l'ordine.",
 'organization_profiles': "Dati dell'ente, solo per gli account di tipo ente (relazione 1:1 facoltativa): denominazione, categoria, referente, sito, contatti, indirizzo pubblico, orari e data della dichiarazione di rappresentarlo.",
 'account': "Credenziali di Better Auth: una riga per metodo di accesso. Oggi c'è solo `provider_id = 'credential'` (email e password, con l'impronta scrypt in `password`); le colonne dei token restano per eventuali accessi esterni, non attivi.",
 'session': "Sessioni di Better Auth: token del cookie, scadenza (7 giorni dall'ultimo uso), indirizzo IP e browser, mostrati in «Sicurezza dell'account». Le scadute si cancellano ogni notte.",
 'verification': "Token temporanei di Better Auth: conferma dell'email (24 ore), reimpostazione della password (un'ora) e link personale dell'account bloccato. Non ha chiavi esterne: `identifier` contiene l'oggetto del token.",
 'user_active_months': "Mesi in cui un account ha usato il servizio con una sessione valida, per la media dei destinatari attivi (Reg. UE 2022/2065, art. 24). Solo il mese, mai pagine o orari; cancellati dopo 12 mesi o con l'account.",
 # --- Volumi e generi
 'books': "Un volume pubblicato da un utente (`owner_id`). Dati bibliografici (titolo, autore, anno, lingua, ISBN, pagine), nota di chi presta (`description`) e stato di conservazione (`condition`). `available` è falso mentre è in prestito; `status` vale `active`, `hidden` (nascosto dall'amministrazione), `pending_email` (proprietario non ancora confermato) o `removed` (ritirato: resta per lo storico dei prestiti). `view_count` e `request_count` sono totali precalcolati; `cover_key` indica i file WebP della foto caricata.",
 'categories': "Generi: 11 macro-aree e i loro sottogeneri (gerarchia con `parent_id`, che punta a sé stessa). `slug` e `name` sono unici; `bisac_code` collega alla classificazione BISAC.",
 'book_categories': "Associazione molti-a-molti fra volumi e generi (da uno a tre per volume); `is_primary` indica il genere principale, mostrato sulle schede.",
 'book_likes': "«Mi piace» di un utente a un volume (molti-a-molti): il volume entra fra i preferiti e il suo proprietario non è avvisato chi è.",
 'book_watches': "Avviso «Avvisami» chiesto su un volume in prestito: vale una volta e si cancella dopo l'invio della notifica e dell'email.",
 'book_view_days': "Visualizzazioni di un volume per giorno, in forma anonima (nessun riferimento a chi ha guardato): alimentano l'andamento delle statistiche.",
 'library_picks': "«Consigliati da…»: fino a tre volumi propri in evidenza nella pagina della libreria, ciascuno con una nota di 160 caratteri al massimo e la posizione (unica per utente).",
 # --- Prestiti
 'loan_requests': "Un prestito, dalla richiesta alla chiusura. Collega il volume, chi lo chiede (`requester_id`) e il proprietario (`lender_id`). `status` segue il ciclo `requested` → `confirmed` → `borrowed` → `returning` → `returned`, con gli esiti `rejected`, `cancelled` e `closed` (chiuso senza restituzione con un account bloccato); ogni passaggio ha la sua data. `days_requested` (5–28) e `deadline` danno la scadenza; `reminder_sent_at` e `pre_reminder_sent_at` evitano solleciti doppi; `*_last_read_at` servono per i messaggi non letti.",
 'loan_messages': "Messaggi della chat di un prestito, compresi quelli di sistema che raccontano i cambi di stato. Li vedono solo le due persone del prestito.",
 # --- Comunità, notifiche e statistiche
 'reviews': "Recensione di un utente a un altro (voto da 1 a 5 e testo), possibile solo dopo un prestito concluso fra i due; una sola per coppia autore–destinatario (unicità su `target_user_id`, `reviewer_id`).",
 'user_follows': "Chi segue chi (molti-a-molti fra utenti): alimenta le novità e gli aggiornamenti nei preferiti.",
 'posts': "Aggiornamenti pubblicati da una libreria (fino a 500 caratteri). `status` vale `active`, `hidden` o `removed`.",
 'post_reactions': "Reazioni ai post: una per utente e post, con l'emoji (👍 ❤️ 👏 🤔) nella chiave.",
 'post_reports': "Segnalazioni di un post all'amministrazione, con motivo e nota; si archiviano o portano all'eliminazione del post.",
 'notifications': "Notifiche nell'app: destinatario (`user_id`), chi le ha generate (`actor_id`, facoltativo), volume e prestito coinvolti per il link diretto, tipo e testo; `read_at` le segna lette. Arrivano anche in tempo reale (SSE).",
 'library_story_views': "Ultima volta che un utente ha guardato la storia di una libreria nella home: se dopo ci sono novità l'anello è colorato.",
 'catalog_download_days': "Download del catalogo di una libreria per giorno e formato (`csv` o `print`), anonimi; il proprietario non viene contato.",
 # --- Moderazione, giuria e amministrazione
 'moderation_cases': "Un caso di moderazione su una libreria (`target_id`); al massimo uno aperto per libreria. Contiene la risposta della libreria (`defense`, entro `defense_due_at`), il modo d'esame (`review_mode`: giuria o amministrazione, con `admin_reason`), le scadenze del voto e la decisione (`status`: `open`, `warned`, `dismissed`; `decided_by`: `jury` o `admin`; `decision_note`).",
 'library_reports': "Segnalazioni che compongono un caso: chi segnala, motivo e nota. Un utente segnala la stessa libreria una volta per caso (unicità su `case_id`, `reporter_id`) e non più di una volta ogni 30 giorni (controllo dell'API).",
 'user_warnings': "Avvertimento dato alla fine di un caso (uno per caso, `case_id` unico): vale 12 mesi (`expires_at`), può essere annullato (`revoked_at`) e contiene il riesame chiesto dall'utente con l'esito (`appeal_outcome`: `upheld` o `annulled`).",
 'jurors': "Ruolo di giurato di un utente (1:1 facoltativa): candidatura con motivazione, stato (`candidate`, `active`, `rejected`, `revoked`, `withdrawn`) con la nota del rifiuto o della revoca, e chi ha deciso (`decided_by`: un amministratore, l'utente stesso per la rinuncia o `system` per la revoca automatica; riferimento logico a `users` senza chiave esterna).",
 'case_jurors': "Giurati estratti per un caso (cinque): voto (`warn` o `dismiss`), commento visto solo dall'amministrazione, scadenza e data del voto (`expired_at` se lasciato scadere, conta per l'affidabilità).",
 'banned_emails': "Impronta SHA-256 dell'email degli account eliminati dopo il blocco: impedisce di reiscriversi con la stessa email per 3 anni. Nessun altro dato.",
 'admin_audit_log': "Registro delle azioni amministrative: chi (`admin_id`), cosa (`action`), su quale oggetto (`target_type`, `target_id`), dettagli in JSON, indirizzo IP e browser. Volutamente senza chiavi esterne: resta anche se l'utente o il contenuto vengono cancellati; si cancella dopo 12 mesi.",
 # --- DSA e luoghi
 'dsa_notices': "Segnalazioni di contenuti illegali (Reg. UE 2022/2065, art. 16), aperte anche a chi non ha un account: indirizzo del contenuto, motivo, spiegazione, nome ed email di chi segnala (facoltativi per gli abusi su minori), esito con motivazione e chi ha deciso (`decided_by`, riferimento logico a `users`). Cancellate 12 mesi dopo la decisione.",
 'places': "Comuni italiani (codice ISTAT, provincia, regione, centro e superficie) per la ricerca per luogo; caricati da una migrazione con i dati ISTAT (CC BY 4.0).",
 'place_names': "Nomi con cui un comune si può cercare, normalizzati: ufficiale, versioni bilingui e nomi d'uso comune. Indice trigrammi (`pg_trgm`) per gli errori di battitura.",
}

AREA_INTRO = {
 '01-utenti-accesso': "Il centro dello schema è `users`: quasi tutte le altre tabelle vi puntano con una chiave esterna e `ON DELETE CASCADE`, così l'eliminazione di un account cancella i suoi dati in un colpo solo. Le tabelle di Better Auth (`account`, `session`, `verification`) gestiscono accesso e token.",
 '02-volumi-generi': "Un volume appartiene a un utente e ha da uno a cinque generi. Le tabelle con chiave composta (`book_likes`, `book_watches`, `library_picks`, `book_categories`) realizzano le relazioni molti-a-molti; `book_view_days` conta le visite in forma anonima.",
 '03-prestiti': "Ogni prestito collega un volume e due utenti con ruoli diversi (chi chiede e chi presta) e ha la sua chat. Le notifiche possono puntare a un prestito per il link diretto.",
 '04-social-notifiche': "Relazioni fra utenti (recensioni, follow), post con reazioni e segnalazioni, notifiche e le due tabelle di conteggi anonimi per le statistiche e le storie.",
 '05-moderazione': "Un caso raccoglie le segnalazioni su una libreria, la giuria estratta e l'eventuale avvertimento. `banned_emails` e `admin_audit_log` non hanno chiavi esterne di proposito: devono sopravvivere all'eliminazione degli account.",
 '06-dsa-luoghi': "Tabelle indipendenti dal resto: le segnalazioni DSA possono arrivare da chi non ha un account, e l'elenco dei comuni è un dato di riferimento.",
}
