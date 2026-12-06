-- =============================================================================
-- Lookup — dati di prova
-- =============================================================================
-- Generato da apps/api/scripts/export-sql.mjs eseguendo prisma/seed.mjs: 81
-- generi, 11 utenti (6 persone, 4 enti con il loro profilo e l'amministratore),
-- 20 volumi con i generi, le preferenze. Password di tutti gli account:
-- Lookup2026! (solo per prove in locale). Da caricare dopo 01-schema.sql e
-- 02-comuni.sql. --disable-triggers: le posizioni geografiche sono gia'
-- calcolate nei dati, i trigger non devono ricalcolarle; serve un utente
-- con i permessi per disattivarli (il proprietario del database).
-- =============================================================================

--
-- PostgreSQL database dump
--

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

SET SESSION AUTHORIZATION DEFAULT;

ALTER TABLE public.users DISABLE TRIGGER ALL;

INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, library_role, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since) VALUES ('usr_chiara', 'chiara.morandi', 'c.morandi@mail.it', 'Chiara Morandi', 'Appassionata di letteratura italiana del Novecento e di saggistica filosofica.', NULL, NULL, 'Napoli, Chiaia', 'person', 40.8358, 14.2351, '0101000020E61000004694F6065F782C4097FF907EFB6A4440', 'curator', 'user', 'active', true, true, 0, '2024-03-12 00:00:00+00', '2026-12-06 19:44:48.398+00', NULL, 2, 'Napoli, Chiaia', 40.835, 14.236135772607858, '0101000020E61000006B88B9C9E6782C407B14AE47E16A4440', NULL, true, NULL, NULL, NULL);
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, library_role, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since) VALUES ('usr_marco', 'marco.devito', 'm.devito@mail.it', 'Marco De Vito', 'Collezionista di gialli e noir, con particolare attenzione agli autori scandinavi.', NULL, NULL, 'Napoli, Vomero', 'person', 40.8488, 14.2295, '0101000020E61000002FDD240681752C40226C787AA56C4440', 'curator', 'user', 'active', true, true, 0, '2024-01-22 00:00:00+00', '2026-12-06 19:44:48.413+00', NULL, 2, 'Napoli, Vomero', 40.849000000000004, 14.228567229913057, '0101000020E6100000EAD392C306752C40EA263108AC6C4440', NULL, true, NULL, NULL, NULL);
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, library_role, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since) VALUES ('usr_anna', 'anna.russo', 'a.russo@mail.it', 'Anna Russo', 'Biblioteca di famiglia con edizioni ottocentesche di classici.', NULL, NULL, 'Napoli, Posillipo', 'person', 40.8145, 14.2055, '0101000020E6100000F0A7C64B37692C40C74B378941684440', 'curator', 'user', 'active', true, true, 0, '2023-11-05 00:00:00+00', '2026-12-06 19:44:48.415+00', NULL, 2, 'Napoli, Posillipo', 40.815, 14.205416983212773, '0101000020E610000039E2316A2C692C40B81E85EB51684440', NULL, true, NULL, NULL, NULL);
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, library_role, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since) VALUES ('usr_luca', 'luca.esposito', 'l.esposito@mail.it', 'Luca Esposito', 'Saggi di storia locale e tradizioni campane.', NULL, NULL, 'Napoli, Centro Storico', 'person', 40.8518, 14.2681, '0101000020E61000007E1D386744892C40CC5D4BC8076D4440', 'curator', 'user', 'active', true, true, 0, '2024-05-08 00:00:00+00', '2026-12-06 19:44:48.417+00', NULL, 2, 'Napoli, Centro Storico', 40.851, 14.268657574013035, '0101000020E6100000D96A4C7C8D892C40B0726891ED6C4440', NULL, true, NULL, NULL, NULL);
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, library_role, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since) VALUES ('usr_giulia', 'giulia.ferrari', 'g.ferrari@mail.it', 'Giulia Ferrari', 'Poesia contemporanea italiana e traduzioni dal tedesco.', NULL, NULL, 'Portici', 'person', 40.8147, 14.3417, '0101000020E61000001E166A4DF3AE2C408E06F01648684440', 'curator', 'user', 'active', true, true, 0, '2024-02-18 00:00:00+00', '2026-12-06 19:44:48.419+00', NULL, 2, 'Portici', 40.815, 14.342833350644094, '0101000020E61000002DFD59DA87AF2C40B81E85EB51684440', NULL, true, NULL, NULL, NULL);
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, library_role, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since) VALUES ('usr_roberto', 'roberto.mazzone', 'r.mazzone@mail.it', 'Roberto Mazzone', 'Fantascienza classica e distopie.', NULL, NULL, 'Pozzuoli', 'person', 40.824, 14.1204, '0101000020E610000076E09C11A53D2C40B6F3FDD478694440', 'curator', 'user', 'active', true, true, 0, '2024-04-01 00:00:00+00', '2026-12-06 19:44:48.422+00', NULL, 2, 'Pozzuoli', 40.825, 14.120339051894538, '0101000020E61000002BA388149D3D2C409A99999999694440', NULL, true, NULL, NULL, NULL);
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, library_role, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since) VALUES ('usr_biblio_sanita', 'biblioteca.sanita', 'info@bibliosanita.org', 'Biblioteca di Comunità Rione Sanità', 'Biblioteca di comunità nata dal basso: un presidio culturale aperto nel cuore del Rione Sanità.', NULL, NULL, 'Napoli, Rione Sanità', 'organization', 40.8585, 14.2515, '0101000020E610000054E3A59BC4802C40D9CEF753E36D4440', 'curator', 'user', 'active', true, true, 0, '2023-09-20 00:00:00+00', '2026-12-06 19:44:48.423+00', NULL, 3, 'Napoli, Rione Sanità', 40.8585, 14.2515, '0101000020E610000054E3A59BC4802C40D9CEF753E36D4440', NULL, true, NULL, NULL, NULL);
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, library_role, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since) VALUES ('usr_lettori_erranti', 'lettori.erranti', 'contatti@lettorierranti.it', 'Associazione I Lettori Erranti', 'Associazione culturale che promuove la lettura condivisa.', NULL, NULL, 'Napoli, Fuorigrotta', 'organization', 40.827, 14.192, '0101000020E6100000FCA9F1D24D622C4060E5D022DB694440', 'curator', 'user', 'active', true, true, 0, '2024-01-10 00:00:00+00', '2026-12-06 19:44:48.425+00', NULL, 3, 'Napoli, Fuorigrotta', 40.827, 14.192, '0101000020E6100000FCA9F1D24D622C4060E5D022DB694440', NULL, true, NULL, NULL, NULL);
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, library_role, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since) VALUES ('usr_libreria_spacca', 'libreria.spaccanapoli', 'ciao@libreriaspaccanapoli.it', 'Libreria Indipendente Spaccanapoli', 'Libreria indipendente del centro storico, specializzata in editoria meridionale.', NULL, NULL, 'Napoli, Spaccanapoli', 'organization', 40.8497, 14.257, '0101000020E6100000DD24068195832C40A2B437F8C26C4440', 'curator', 'user', 'active', true, true, 0, '2023-06-14 00:00:00+00', '2026-12-06 19:44:48.427+00', NULL, 3, 'Napoli, Spaccanapoli', 40.8497, 14.257, '0101000020E6100000DD24068195832C40A2B437F8C26C4440', NULL, true, NULL, NULL, NULL);
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, library_role, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since) VALUES ('usr_centro_mezzo', 'centro.mezzogiorno', 'info@centromezzogiorno.it', 'Centro Culturale Mezzogiorno', 'Centro culturale che cura un fondo bibliografico dedicato al Mezzogiorno italiano.', NULL, NULL, 'Napoli, Sanità', 'organization', 40.858, 14.2535, '0101000020E61000006F1283C0CA812C40E7FBA9F1D26D4440', 'curator', 'user', 'active', true, true, 0, '2024-03-01 00:00:00+00', '2026-12-06 19:44:48.429+00', NULL, 3, 'Napoli, Sanità', 40.858, 14.2535, '0101000020E61000006F1283C0CA812C40E7FBA9F1D26D4440', NULL, true, NULL, NULL, NULL);
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, library_role, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since) VALUES ('usr_admin', 'admin', 'admin@lookup.local', 'Amministratore Lookup', 'Account amministrativo (seed).', NULL, NULL, 'Napoli', 'person', 40.8358, 14.2488, '0101000020E6100000567DAEB6627F2C4097FF907EFB6A4440', 'curator', 'admin', 'active', true, true, 0, '2023-01-01 00:00:00+00', '2026-12-06 19:44:48.438+00', NULL, 2, 'Napoli', 40.835, 14.249352870159251, '0101000020E6100000D5FEEC2DAB7F2C407B14AE47E16A4440', NULL, true, NULL, NULL, NULL);

ALTER TABLE public.users ENABLE TRIGGER ALL;

--
-- Data for Name: account; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.account DISABLE TRIGGER ALL;

INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_chiara', 'usr_chiara', 'usr_chiara', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, '2db35514eba491331767dc3fb32fcaf7:18d9442574fcd824200f470709e5270fef69f74bf47963cc4f12ee48cff048997ddbc7dcf7bc35da610d04d075a870ae94b5aaf4719346f82465d74876f3dae6', '2026-12-06 19:44:48.445+00', '2026-12-06 19:44:48.445+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_marco', 'usr_marco', 'usr_marco', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, '7d35269e7494b443c84d49ef2238a560:5aa637d821b942a19995b11a0da0e8e67f848ae838a5631a57743cb4c494413939c1438100c24786fc20fc1cb58d2021f6e98d8fa179128e47c152db63bb6dd5', '2026-12-06 19:44:48.445+00', '2026-12-06 19:44:48.445+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_anna', 'usr_anna', 'usr_anna', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, 'c7e340064b3c24addf20978a3e35e10a:581b592ca1c486a65720568a80a2873ed5825275e191b8986c305bcbc15a274ab67276f11b4f8b27f2f02164336b786769fd9cfdac1baa94648d7888650ed6bf', '2026-12-06 19:44:48.445+00', '2026-12-06 19:44:48.445+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_luca', 'usr_luca', 'usr_luca', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, '1ee9ea7e113383ea97da3574a93367da:5e5d239875ee415830ea190d0617707a6dd88294b7d292a891bc0e5a0d157e8998e8434e2bbbbd7d1e375b9b80e816c89c0c0cf0e8ca503e55ec98b61aeb468e', '2026-12-06 19:44:48.445+00', '2026-12-06 19:44:48.445+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_giulia', 'usr_giulia', 'usr_giulia', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, 'fbde47b2ae4d082a0373b775a8243737:7174f38f6c4ae03a5a070e9e4b912584ff020a12ebd81fb590fde6c27fa9562a4ebc865c4cf2a8755b2fb060b42a9673a69e067809fbfa19597b6619e73dab83', '2026-12-06 19:44:48.445+00', '2026-12-06 19:44:48.445+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_roberto', 'usr_roberto', 'usr_roberto', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, '7175a20b9ce7a4157b0b28bcaf7a8443:7f6b8975286a2ff94e5db8b8dde59cdcf85fa6236a18cafa2ff8e92197a5bf29cc29b0a94658482cae840e9c854ffbb3440904080c91d32882dd63ef0cbb9971', '2026-12-06 19:44:48.445+00', '2026-12-06 19:44:48.445+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_biblio_sanita', 'usr_biblio_sanita', 'usr_biblio_sanita', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, '6ebd5e3032ae9c9478e2d29ed18ea717:e2e212d3d1c4198ee6ac5cabc2abc0e3a1eb8fbb35fe1394d5cd5c06bcf4211081dcd29de16b7914a75d4e3a74b5ca68645cb2bbe0e371a4e795453ce166431a', '2026-12-06 19:44:48.445+00', '2026-12-06 19:44:48.445+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_lettori_erranti', 'usr_lettori_erranti', 'usr_lettori_erranti', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, 'ad362b63706d49a611ab3d54b7dbefce:4b983022519320041b050c953da23255ba26da58add35a85700af5c484e35d4d802dfe913ebc8ad5519196ca657c631056f63646d6ff680ee03faf527456d90a', '2026-12-06 19:44:48.445+00', '2026-12-06 19:44:48.445+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_libreria_spacca', 'usr_libreria_spacca', 'usr_libreria_spacca', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, '01366a1dd3593be6083297fcefe188ba:1d4ecbd11eec2669373a3dc0ce11e872c9a9045057ecb6536fe5143774ff5244a86f2679b09a1c957c462adb281f2917bd6b2f069a18cebca99406bd6e527d0d', '2026-12-06 19:44:48.445+00', '2026-12-06 19:44:48.445+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_centro_mezzo', 'usr_centro_mezzo', 'usr_centro_mezzo', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, 'f37553b3099bb9b5564f0849027efb9a:59b95bb3f57c04f09950d3ab7a1e312f089ce71786b96255a1ea6ef0e3001e856a5d4928d39ee86c8c8c0d10653d3b3e2346ac4c2bf208142a27c1ddf6bef09c', '2026-12-06 19:44:48.445+00', '2026-12-06 19:44:48.445+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_admin', 'usr_admin', 'usr_admin', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, '09e8d3c0bd158d9927c6d2f1a93ad7cf:c928597f3bd7a43b714d4ac1ddb783bdd56e028869fe0a1fc4dbd3dd9166a0c78eabb6913a6c83f02bc21fb24efdb9e4079d1e50d4ee468a17a213949f5ba48f', '2026-12-06 19:44:48.445+00', '2026-12-06 19:44:48.445+00');

ALTER TABLE public.account ENABLE TRIGGER ALL;

--
-- Data for Name: admin_audit_log; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.admin_audit_log DISABLE TRIGGER ALL;

ALTER TABLE public.admin_audit_log ENABLE TRIGGER ALL;

--
-- Data for Name: banned_emails; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.banned_emails DISABLE TRIGGER ALL;

ALTER TABLE public.banned_emails ENABLE TRIGGER ALL;

--
-- Data for Name: books; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.books DISABLE TRIGGER ALL;

INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (1, 'usr_chiara', 'Il Gattopardo', 'Giuseppe Tomasi di Lampedusa', 2013, 'Italiano', '9788807883828', 'Feltrinelli', 299, 'Romanzo storico ambientato in Sicilia durante l''Unità d''Italia, uscito postumo nel 1958. Edizione Universale Economica.', NULL, 'buone condizioni', true, 'loan', 14, 2, 'active', '2026-12-06 19:44:49.33+00', '2026-12-06 19:44:49.33+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (2, 'usr_chiara', 'La cognizione del dolore', 'Carlo Emilio Gadda', 1971, 'Italiano', '9788806031640', 'Einaudi', 270, NULL, NULL, 'buone condizioni', true, 'loan', 9, 0, 'active', '2026-12-06 19:44:49.337+00', '2026-12-06 19:44:49.337+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (3, 'usr_chiara', 'Conversazione in Sicilia', 'Elio Vittorini', 1986, 'Italiano', '9788817669207', 'Rizzoli', 236, NULL, NULL, 'buone condizioni', true, 'loan', 6, 0, 'active', '2026-12-06 19:44:49.34+00', '2026-12-06 19:44:49.34+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (4, 'usr_marco', 'Uomini che odiano le donne', 'Stieg Larsson', 2011, 'Italiano (tradotto)', '9788831710473', 'Marsilio', 676, NULL, NULL, 'buone condizioni', true, 'loan', 28, 4, 'active', '2026-12-06 19:44:49.347+00', '2026-12-06 19:44:49.347+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (5, 'usr_marco', 'La forma dell''acqua', 'Andrea Camilleri', 1994, 'Italiano', '9788838910173', 'Sellerio', 173, NULL, NULL, 'buone condizioni', true, 'loan', 22, 0, 'active', '2026-12-06 19:44:49.352+00', '2026-12-06 19:44:49.352+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (6, 'usr_marco', 'Il cane di terracotta', 'Andrea Camilleri', 2007, 'Italiano', '9788838922299', 'Sellerio', 279, NULL, NULL, 'buone condizioni', true, 'loan', 11, 0, 'active', '2026-12-06 19:44:49.357+00', '2026-12-06 19:44:49.357+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (7, 'usr_anna', 'I promessi sposi', 'Alessandro Manzoni', 1995, 'Italiano', '9788804394402', 'Mondadori', 746, 'Il romanzo nella versione definitiva del 1840.', NULL, 'buone condizioni', true, 'loan', 17, 1, 'active', '2026-12-06 19:44:49.361+00', '2026-12-06 19:44:49.361+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (8, 'usr_anna', 'Le avventure di Pinocchio', 'Carlo Collodi', 2022, 'Italiano', '9788817158619', 'Rizzoli', 331, NULL, NULL, 'buone condizioni', true, 'loan', 12, 0, 'active', '2026-12-06 19:44:49.364+00', '2026-12-06 19:44:49.364+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (9, 'usr_luca', 'Storia del Regno di Napoli', 'Benedetto Croce', 1992, 'Italiano', '9788845909498', 'Adelphi', 572, NULL, NULL, 'buone condizioni', true, 'loan', 8, 0, 'active', '2026-12-06 19:44:49.368+00', '2026-12-06 19:44:49.368+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (10, 'usr_luca', 'Il ventre di Napoli', 'Matilde Serao', 2002, 'Italiano', '9788883090950', 'Avagliano', 185, NULL, NULL, 'buone condizioni', true, 'loan', 14, 0, 'active', '2026-12-06 19:44:49.373+00', '2026-12-06 19:44:49.373+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (11, 'usr_giulia', 'Ossi di seppia', 'Eugenio Montale', 1991, 'Italiano', '9788804343592', 'Mondadori', 137, NULL, NULL, 'buone condizioni', true, 'loan', 19, 0, 'active', '2026-12-06 19:44:49.377+00', '2026-12-06 19:44:49.377+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (12, 'usr_giulia', 'Elegie duinesi', 'Rainer Maria Rilke', 1985, 'Italiano (tradotto)', '9788870180664', 'Il Melangolo', 151, NULL, NULL, 'buone condizioni', true, 'loan', 7, 0, 'active', '2026-12-06 19:44:49.385+00', '2026-12-06 19:44:49.385+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (13, 'usr_roberto', 'Cronache della galassia', 'Isaac Asimov', 1996, 'Italiano (tradotto)', '9788804395942', 'Mondadori', 207, NULL, NULL, 'buone condizioni', true, 'loan', 25, 3, 'active', '2026-12-06 19:44:49.389+00', '2026-12-06 19:44:49.389+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (14, 'usr_roberto', '1984', 'George Orwell', 2013, 'Italiano (tradotto)', '9788804627821', 'Mondadori', 424, NULL, NULL, 'buone condizioni', true, 'loan', 31, 2, 'active', '2026-12-06 19:44:49.393+00', '2026-12-06 19:44:49.393+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (15, 'usr_biblio_sanita', 'Noi del rione Sanità', 'Antonio Loffredo', 2013, 'Italiano', '9788804630715', 'Mondadori', 180, NULL, NULL, 'buone condizioni', true, 'loan', 33, 6, 'active', '2026-12-06 19:44:49.4+00', '2026-12-06 19:44:49.4+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (16, 'usr_biblio_sanita', 'L''arte della gioia', 'Goliarda Sapienza', 2009, 'Italiano', '9788806199609', 'Einaudi', 540, NULL, NULL, 'buone condizioni', true, 'loan', 18, 0, 'active', '2026-12-06 19:44:49.403+00', '2026-12-06 19:44:49.403+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (17, 'usr_lettori_erranti', 'Le otto montagne', 'Paolo Cognetti', 2018, 'Italiano', '9788806239831', 'Einaudi', 199, NULL, NULL, 'buone condizioni', true, 'loan', 24, 4, 'active', '2026-12-06 19:44:49.405+00', '2026-12-06 19:44:49.405+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (18, 'usr_libreria_spacca', 'Gomorra', 'Roberto Saviano', 2006, 'Italiano', '9788804554509', 'Mondadori', 331, NULL, NULL, 'buone condizioni', true, 'loan', 42, 7, 'active', '2026-12-06 19:44:49.413+00', '2026-12-06 19:44:49.413+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (19, 'usr_libreria_spacca', 'Le città invisibili', 'Italo Calvino', 1993, 'Italiano', '9788804425540', 'Mondadori', 166, NULL, NULL, 'buone condizioni', true, 'loan', 38, 5, 'active', '2026-12-06 19:44:49.415+00', '2026-12-06 19:44:49.415+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (20, 'usr_centro_mezzo', 'I Viceré', 'Federico De Roberto', 2017, 'Italiano', '9788807902802', 'Feltrinelli', 664, NULL, NULL, 'buone condizioni', true, 'loan', 11, 0, 'active', '2026-12-06 19:44:49.418+00', '2026-12-06 19:44:49.418+00', NULL);

ALTER TABLE public.books ENABLE TRIGGER ALL;

--
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.categories DISABLE TRIGGER ALL;

INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (1, 'Narrativa', 'narrativa', NULL, 1, true, 'FIC000000', NULL);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (2, 'Saggistica', 'saggistica', NULL, 2, true, 'NON000000', NULL);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (3, 'Poesia', 'poesia', NULL, 3, true, 'POE000000', NULL);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (4, 'Ragazzi', 'ragazzi', NULL, 4, true, 'JUV000000', NULL);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (5, 'Gialli e noir', 'gialli-noir', NULL, 1, true, 'FIC022000', 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (6, 'Fantascienza', 'fantascienza', NULL, 2, true, 'FIC028000', 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (7, 'Letteratura italiana', 'letteratura-italiana', NULL, 3, true, 'FIC019000', 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (8, 'Letteratura straniera', 'letteratura-straniera', NULL, 4, true, 'FIC019100', 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (9, 'Classici', 'classici', NULL, 5, true, 'FIC004000', 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (10, 'Storia', 'storia', NULL, 1, true, 'HIS000000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (11, 'Filosofia', 'filosofia', NULL, 2, true, 'PHI000000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (12, 'Storia locale', 'storia-locale', NULL, 3, true, 'HIS037000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (13, 'Politica e società', 'politica-societa', NULL, 4, true, 'POL000000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (14, 'Poesia italiana', 'poesia-italiana', NULL, 1, true, 'POE005000', 3);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (15, 'Poesia straniera', 'poesia-straniera', NULL, 2, true, 'POE008000', 3);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (16, 'Biografie', 'biografie', NULL, 5, true, 'BIO000000', NULL);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (17, 'Teatro', 'teatro', NULL, 6, true, 'DRA000000', NULL);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (18, 'Arte e fotografia', 'arte-e-fotografia', NULL, 7, true, 'ART000000', NULL);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (19, 'Fumetti e graphic novel', 'fumetti-e-graphic-novel', NULL, 8, true, 'CGN000000', NULL);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (20, 'Cucina e casa', 'cucina-e-casa', NULL, 9, true, NULL, NULL);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (21, 'Viaggi', 'viaggi', NULL, 10, true, 'TRV000000', NULL);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (22, 'Salute e benessere', 'salute-e-benessere', NULL, 11, true, 'HEA000000', NULL);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (23, 'Narrativa contemporanea', 'narrativa-contemporanea', NULL, 6, true, NULL, 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (24, 'Narrativa letteraria', 'narrativa-letteraria', NULL, 7, true, NULL, 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (25, 'Narrativa storica', 'narrativa-storica', NULL, 8, true, 'FIC014000', 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (26, 'Thriller', 'thriller', NULL, 9, true, 'FIC031000', 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (27, 'Fantasy', 'fantasy', NULL, 10, true, 'FIC009000', 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (28, 'Romanzo rosa', 'romanzo-rosa', NULL, 11, true, 'FIC027000', 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (29, 'Avventura', 'avventura', NULL, 12, true, 'FIC002000', 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (30, 'Racconti', 'racconti', NULL, 13, true, 'FIC029000', 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (31, 'Distopia', 'distopia', NULL, 14, true, NULL, 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (32, 'Romanzo di formazione', 'romanzo-di-formazione', NULL, 15, true, NULL, 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (33, 'Satira e umorismo', 'satira-e-umorismo', NULL, 16, true, 'FIC016000', 1);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (34, 'Saggistica generale', 'saggistica-generale', NULL, 5, true, NULL, 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (35, 'Economia', 'economia', NULL, 6, true, 'BUS069000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (36, 'Sociologia', 'sociologia', NULL, 7, true, 'SOC000000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (37, 'Antropologia', 'antropologia', NULL, 8, true, 'SOC002000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (38, 'Scienze', 'scienze', NULL, 9, true, 'SCI000000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (39, 'Tecnologia', 'tecnologia', NULL, 10, true, 'TEC000000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (40, 'Critica letteraria', 'critica-letteraria', NULL, 11, true, 'LIT000000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (41, 'Religione e spiritualità', 'religione-e-spiritualita', NULL, 12, true, 'REL000000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (42, 'Psicologia', 'psicologia', NULL, 13, true, 'PSY000000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (43, 'Educazione', 'educazione', NULL, 14, true, 'EDU000000', 2);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (44, 'Biografie storiche', 'biografie-storiche', NULL, 1, true, NULL, 16);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (45, 'Autobiografie', 'autobiografie', NULL, 2, true, NULL, 16);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (46, 'Memorie', 'memorie', NULL, 3, true, 'BIO026000', 16);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (47, 'Personaggi politici', 'personaggi-politici', NULL, 4, true, NULL, 16);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (48, 'Artisti e scrittori', 'artisti-e-scrittori', NULL, 5, true, NULL, 16);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (49, 'Sportivi e musicisti', 'sportivi-e-musicisti', NULL, 6, true, NULL, 16);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (50, 'Poesia contemporanea', 'poesia-contemporanea', NULL, 3, true, NULL, 3);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (51, 'Poesia classica', 'poesia-classica', NULL, 4, true, NULL, 3);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (52, 'Teatro classico', 'teatro-classico', NULL, 1, true, NULL, 17);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (53, 'Teatro contemporaneo', 'teatro-contemporaneo', NULL, 2, true, NULL, 17);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (54, 'Sceneggiature', 'sceneggiature', NULL, 3, true, NULL, 17);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (55, 'Pittura', 'pittura', NULL, 1, true, NULL, 18);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (56, 'Scultura', 'scultura', NULL, 2, true, NULL, 18);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (57, 'Architettura', 'architettura', NULL, 3, true, 'ARC000000', 18);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (58, 'Fotografia', 'fotografia', NULL, 4, true, 'PHO000000', 18);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (59, 'Design', 'design', NULL, 5, true, 'DES000000', 18);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (60, 'Storia dell''arte', 'storia-dell-arte', NULL, 6, true, 'ART015000', 18);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (61, 'Cataloghi di mostre', 'cataloghi-di-mostre', NULL, 7, true, NULL, 18);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (62, 'Graphic novel', 'graphic-novel', NULL, 1, true, NULL, 19);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (63, 'Manga', 'manga', NULL, 2, true, NULL, 19);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (64, 'Fumetto franco-belga', 'fumetto-franco-belga', NULL, 3, true, NULL, 19);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (65, 'Fumetto italiano', 'fumetto-italiano', NULL, 4, true, NULL, 19);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (66, 'Supereroi', 'supereroi', NULL, 5, true, NULL, 19);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (67, 'Albi illustrati', 'albi-illustrati', NULL, 1, true, NULL, 4);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (68, 'Narrativa per ragazzi', 'narrativa-per-ragazzi', NULL, 2, true, NULL, 4);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (69, 'Young adult', 'young-adult', NULL, 3, true, 'YAF000000', 4);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (70, 'Educativi per bambini', 'educativi-per-bambini', NULL, 4, true, NULL, 4);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (71, 'Cucina', 'cucina', NULL, 1, true, 'CKB000000', 20);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (72, 'Giardinaggio', 'giardinaggio', NULL, 2, true, 'GAR000000', 20);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (73, 'Fai-da-te', 'fai-da-te', NULL, 3, true, NULL, 20);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (74, 'Decorazione d''interni', 'decorazione-d-interni', NULL, 4, true, NULL, 20);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (75, 'Guide di viaggio', 'guide-di-viaggio', NULL, 1, true, NULL, 21);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (76, 'Letteratura di viaggio', 'letteratura-di-viaggio', NULL, 2, true, NULL, 21);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (77, 'Diari di viaggio', 'diari-di-viaggio', NULL, 3, true, NULL, 21);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (78, 'Salute', 'salute', NULL, 1, true, NULL, 22);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (79, 'Alimentazione', 'alimentazione', NULL, 2, true, NULL, 22);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (80, 'Sport e fitness', 'sport-e-fitness', NULL, 3, true, NULL, 22);
INSERT INTO public.categories (id, name, slug, description, sort_order, is_active, bisac_code, parent_id) VALUES (81, 'Mindfulness', 'mindfulness', NULL, 4, true, NULL, 22);

ALTER TABLE public.categories ENABLE TRIGGER ALL;

--
-- Data for Name: book_categories; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.book_categories DISABLE TRIGGER ALL;

INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (1, 9, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (1, 7, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (2, 7, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (3, 7, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (4, 5, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (4, 8, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (5, 5, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (5, 7, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (6, 5, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (6, 7, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (7, 9, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (7, 7, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (8, 9, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (8, 4, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (9, 10, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (9, 12, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (10, 10, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (10, 12, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (10, 7, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (11, 3, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (11, 14, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (12, 3, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (12, 15, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (13, 6, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (13, 8, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (14, 6, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (14, 8, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (14, 9, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (15, 12, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (15, 13, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (16, 7, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (17, 7, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (18, 7, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (18, 13, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (19, 7, true);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (19, 9, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (20, 9, false);
INSERT INTO public.book_categories (book_id, category_id, is_primary) VALUES (20, 7, true);

ALTER TABLE public.book_categories ENABLE TRIGGER ALL;

--
-- Data for Name: book_likes; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.book_likes DISABLE TRIGGER ALL;

ALTER TABLE public.book_likes ENABLE TRIGGER ALL;

--
-- Data for Name: book_view_days; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.book_view_days DISABLE TRIGGER ALL;

ALTER TABLE public.book_view_days ENABLE TRIGGER ALL;

--
-- Data for Name: jurors; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.jurors DISABLE TRIGGER ALL;

ALTER TABLE public.jurors ENABLE TRIGGER ALL;

--
-- Data for Name: moderation_cases; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.moderation_cases DISABLE TRIGGER ALL;

ALTER TABLE public.moderation_cases ENABLE TRIGGER ALL;

--
-- Data for Name: case_jurors; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.case_jurors DISABLE TRIGGER ALL;

ALTER TABLE public.case_jurors ENABLE TRIGGER ALL;

--
-- Data for Name: catalog_download_days; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.catalog_download_days DISABLE TRIGGER ALL;

ALTER TABLE public.catalog_download_days ENABLE TRIGGER ALL;

--
-- Data for Name: library_reports; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.library_reports DISABLE TRIGGER ALL;

ALTER TABLE public.library_reports ENABLE TRIGGER ALL;

--
-- Data for Name: loan_requests; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.loan_requests DISABLE TRIGGER ALL;

ALTER TABLE public.loan_requests ENABLE TRIGGER ALL;

--
-- Data for Name: loan_messages; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.loan_messages DISABLE TRIGGER ALL;

ALTER TABLE public.loan_messages ENABLE TRIGGER ALL;

--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.notifications DISABLE TRIGGER ALL;

ALTER TABLE public.notifications ENABLE TRIGGER ALL;

--
-- Data for Name: organization_profiles; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.organization_profiles DISABLE TRIGGER ALL;

INSERT INTO public.organization_profiles (user_id, legal_name, org_category, contact_person, website, public_email, public_phone, public_address, opening_hours, created_at, updated_at, representation_declared_at) VALUES ('usr_biblio_sanita', 'Biblioteca di Comunità Rione Sanità APS', 'biblioteca_comunita', 'Mariarosaria Carfora', NULL, 'info@bibliosanita.org', '081 1234567', 'Via Sanità 130, 80136 Napoli', 'Lun–Ven 16:00–20:00 / Sab 10:00–13:00', '2026-12-06 19:44:49.292+00', '2026-12-06 19:44:49.292+00', NULL);
INSERT INTO public.organization_profiles (user_id, legal_name, org_category, contact_person, website, public_email, public_phone, public_address, opening_hours, created_at, updated_at, representation_declared_at) VALUES ('usr_lettori_erranti', 'Associazione I Lettori Erranti', 'associazione_culturale', 'Francesco Borrelli', 'https://lettorierranti.it', 'contatti@lettorierranti.it', NULL, 'Piazzale Tecchio 80, 80125 Napoli', 'Mer–Ven 17:00–19:30', '2026-12-06 19:44:49.294+00', '2026-12-06 19:44:49.294+00', NULL);
INSERT INTO public.organization_profiles (user_id, legal_name, org_category, contact_person, website, public_email, public_phone, public_address, opening_hours, created_at, updated_at, representation_declared_at) VALUES ('usr_libreria_spacca', 'Libreria Spaccanapoli SAS', 'libreria_indipendente', 'Antonio Cammarano', 'https://libreriaspaccanapoli.it', 'ciao@libreriaspaccanapoli.it', NULL, 'Spaccanapoli 22, 80138 Napoli', 'Mar–Sab 10:00–20:00 / Dom 11:00–14:00', '2026-12-06 19:44:49.296+00', '2026-12-06 19:44:49.296+00', NULL);
INSERT INTO public.organization_profiles (user_id, legal_name, org_category, contact_person, website, public_email, public_phone, public_address, opening_hours, created_at, updated_at, representation_declared_at) VALUES ('usr_centro_mezzo', 'Centro Culturale Mezzogiorno APS', 'associazione_culturale', 'Elena Bruno', NULL, 'info@centromezzogiorno.it', NULL, 'Via dei Vergini 14, 80137 Napoli', 'Lun–Ven 15:00–19:00', '2026-12-06 19:44:49.298+00', '2026-12-06 19:44:49.298+00', NULL);

ALTER TABLE public.organization_profiles ENABLE TRIGGER ALL;

--
-- Data for Name: posts; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.posts DISABLE TRIGGER ALL;

ALTER TABLE public.posts ENABLE TRIGGER ALL;

--
-- Data for Name: post_reactions; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.post_reactions DISABLE TRIGGER ALL;

ALTER TABLE public.post_reactions ENABLE TRIGGER ALL;

--
-- Data for Name: post_reports; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.post_reports DISABLE TRIGGER ALL;

ALTER TABLE public.post_reports ENABLE TRIGGER ALL;

--
-- Data for Name: reviews; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.reviews DISABLE TRIGGER ALL;

ALTER TABLE public.reviews ENABLE TRIGGER ALL;

--
-- Data for Name: session; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.session DISABLE TRIGGER ALL;

ALTER TABLE public.session ENABLE TRIGGER ALL;

--
-- Data for Name: spatial_ref_sys; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.spatial_ref_sys DISABLE TRIGGER ALL;

ALTER TABLE public.spatial_ref_sys ENABLE TRIGGER ALL;

--
-- Data for Name: user_follows; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.user_follows DISABLE TRIGGER ALL;

ALTER TABLE public.user_follows ENABLE TRIGGER ALL;

--
-- Data for Name: user_preferences; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.user_preferences DISABLE TRIGGER ALL;

INSERT INTO public.user_preferences (user_id, view_mode, theme, motto, sort_by, updated_at) VALUES ('usr_chiara', 'grid', 'classic', NULL, 'recent', '2026-12-06 19:44:49.3+00');
INSERT INTO public.user_preferences (user_id, view_mode, theme, motto, sort_by, updated_at) VALUES ('usr_marco', 'grid', 'classic', NULL, 'recent', '2026-12-06 19:44:49.301+00');
INSERT INTO public.user_preferences (user_id, view_mode, theme, motto, sort_by, updated_at) VALUES ('usr_anna', 'grid', 'classic', NULL, 'recent', '2026-12-06 19:44:49.303+00');
INSERT INTO public.user_preferences (user_id, view_mode, theme, motto, sort_by, updated_at) VALUES ('usr_luca', 'grid', 'classic', NULL, 'recent', '2026-12-06 19:44:49.304+00');
INSERT INTO public.user_preferences (user_id, view_mode, theme, motto, sort_by, updated_at) VALUES ('usr_giulia', 'grid', 'classic', NULL, 'recent', '2026-12-06 19:44:49.306+00');
INSERT INTO public.user_preferences (user_id, view_mode, theme, motto, sort_by, updated_at) VALUES ('usr_roberto', 'grid', 'classic', NULL, 'recent', '2026-12-06 19:44:49.307+00');
INSERT INTO public.user_preferences (user_id, view_mode, theme, motto, sort_by, updated_at) VALUES ('usr_biblio_sanita', 'grid', 'bordeaux', NULL, 'recent', '2026-12-06 19:44:49.308+00');
INSERT INTO public.user_preferences (user_id, view_mode, theme, motto, sort_by, updated_at) VALUES ('usr_lettori_erranti', 'grid', 'bordeaux', NULL, 'recent', '2026-12-06 19:44:49.309+00');
INSERT INTO public.user_preferences (user_id, view_mode, theme, motto, sort_by, updated_at) VALUES ('usr_libreria_spacca', 'grid', 'bordeaux', NULL, 'recent', '2026-12-06 19:44:49.311+00');
INSERT INTO public.user_preferences (user_id, view_mode, theme, motto, sort_by, updated_at) VALUES ('usr_centro_mezzo', 'grid', 'bordeaux', NULL, 'recent', '2026-12-06 19:44:49.312+00');
INSERT INTO public.user_preferences (user_id, view_mode, theme, motto, sort_by, updated_at) VALUES ('usr_admin', 'grid', 'classic', NULL, 'recent', '2026-12-06 19:44:49.313+00');

ALTER TABLE public.user_preferences ENABLE TRIGGER ALL;

--
-- Data for Name: user_warnings; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.user_warnings DISABLE TRIGGER ALL;

ALTER TABLE public.user_warnings ENABLE TRIGGER ALL;

--
-- Data for Name: verification; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.verification DISABLE TRIGGER ALL;

ALTER TABLE public.verification ENABLE TRIGGER ALL;

--
-- Name: books_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.books_id_seq', 20, true);

--
-- Name: categories_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.categories_id_seq', 81, true);

--
-- Name: library_reports_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.library_reports_id_seq', 1, false);

--
-- Name: loan_messages_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.loan_messages_id_seq', 1, false);

--
-- Name: loan_requests_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.loan_requests_id_seq', 1, false);

--
-- Name: moderation_cases_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.moderation_cases_id_seq', 1, false);

--
-- Name: notifications_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.notifications_id_seq', 1, false);

--
-- Name: post_reports_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.post_reports_id_seq', 1, false);

--
-- Name: reviews_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.reviews_id_seq', 1, false);

--
-- Name: user_warnings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.user_warnings_id_seq', 1, false);

--
-- PostgreSQL database dump complete
--
