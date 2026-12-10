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

INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since, avatar_icon) VALUES ('usr_chiara', 'chiara.morandi', 'c.morandi@mail.it', 'Chiara Morandi', 'Appassionata di letteratura italiana del Novecento e di saggistica filosofica.', NULL, NULL, 'Napoli, Chiaia', 'person', 40.8358, 14.2351, '0101000020E61000004694F6065F782C4097FF907EFB6A4440', 'user', 'active', true, true, 0, '2024-03-12 00:00:00+00', '2026-12-10 18:00:10.998+00', NULL, 2, 'Napoli, Chiaia', 40.835, 14.236135772607858, '0101000020E61000006B88B9C9E6782C407B14AE47E16A4440', NULL, true, NULL, NULL, NULL, 'occhiali');
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since, avatar_icon) VALUES ('usr_marco', 'marco.devito', 'm.devito@mail.it', 'Marco De Vito', 'Collezionista di gialli e noir, con particolare attenzione agli autori scandinavi.', NULL, NULL, 'Napoli, Vomero', 'person', 40.8488, 14.2295, '0101000020E61000002FDD240681752C40226C787AA56C4440', 'user', 'active', true, true, 0, '2024-01-22 00:00:00+00', '2026-12-10 18:00:11.007+00', NULL, 2, 'Napoli, Vomero', 40.849000000000004, 14.228567229913057, '0101000020E6100000EAD392C306752C40EA263108AC6C4440', NULL, true, NULL, NULL, NULL, 'lampada');
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since, avatar_icon) VALUES ('usr_anna', 'anna.russo', 'a.russo@mail.it', 'Anna Russo', 'Biblioteca di famiglia con edizioni ottocentesche di classici.', NULL, NULL, 'Napoli, Posillipo', 'person', 40.8145, 14.2055, '0101000020E6100000F0A7C64B37692C40C74B378941684440', 'user', 'active', true, true, 0, '2023-11-05 00:00:00+00', '2026-12-10 18:00:11.009+00', NULL, 2, 'Napoli, Posillipo', 40.815, 14.205416983212773, '0101000020E610000039E2316A2C692C40B81E85EB51684440', NULL, true, NULL, NULL, NULL, 'poltrona');
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since, avatar_icon) VALUES ('usr_luca', 'luca.esposito', 'l.esposito@mail.it', 'Luca Esposito', 'Saggi di storia locale e tradizioni campane.', NULL, NULL, 'Napoli, Centro Storico', 'person', 40.8518, 14.2681, '0101000020E61000007E1D386744892C40CC5D4BC8076D4440', 'user', 'active', true, true, 0, '2024-05-08 00:00:00+00', '2026-12-10 18:00:11.011+00', NULL, 2, 'Napoli, Centro Storico', 40.851, 14.268657574013035, '0101000020E6100000D96A4C7C8D892C40B0726891ED6C4440', NULL, true, NULL, NULL, NULL, 'libro');
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since, avatar_icon) VALUES ('usr_giulia', 'giulia.ferrari', 'g.ferrari@mail.it', 'Giulia Ferrari', 'Poesia contemporanea italiana e traduzioni dal tedesco.', NULL, NULL, 'Portici', 'person', 40.8147, 14.3417, '0101000020E61000001E166A4DF3AE2C408E06F01648684440', 'user', 'active', true, true, 0, '2024-02-18 00:00:00+00', '2026-12-10 18:00:11.012+00', NULL, 2, 'Portici', 40.815, 14.342833350644094, '0101000020E61000002DFD59DA87AF2C40B81E85EB51684440', NULL, true, NULL, NULL, NULL, 'piuma');
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since, avatar_icon) VALUES ('usr_roberto', 'roberto.mazzone', 'r.mazzone@mail.it', 'Roberto Mazzone', 'Fantascienza classica e distopie.', NULL, NULL, 'Pozzuoli', 'person', 40.824, 14.1204, '0101000020E610000076E09C11A53D2C40B6F3FDD478694440', 'user', 'active', true, true, 0, '2024-04-01 00:00:00+00', '2026-12-10 18:00:11.014+00', NULL, 2, 'Pozzuoli', 40.825, 14.120339051894538, '0101000020E61000002BA388149D3D2C409A99999999694440', NULL, true, NULL, NULL, NULL, 'luna');
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since, avatar_icon) VALUES ('usr_biblio_sanita', 'biblioteca.sanita', 'info@bibliosanita.org', 'Biblioteca di Comunità Rione Sanità', 'Biblioteca di comunità nata dal basso: un presidio culturale aperto nel cuore del Rione Sanità.', NULL, NULL, 'Napoli, Rione Sanità', 'organization', 40.8585, 14.2515, '0101000020E610000054E3A59BC4802C40D9CEF753E36D4440', 'user', 'active', true, true, 0, '2023-09-20 00:00:00+00', '2026-12-10 18:00:11.015+00', NULL, 3, 'Napoli, Rione Sanità', 40.8585, 14.2515, '0101000020E610000054E3A59BC4802C40D9CEF753E36D4440', NULL, true, NULL, NULL, NULL, 'colonnato');
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since, avatar_icon) VALUES ('usr_lettori_erranti', 'lettori.erranti', 'contatti@lettorierranti.it', 'Associazione I Lettori Erranti', 'Associazione culturale che promuove la lettura condivisa.', NULL, NULL, 'Napoli, Fuorigrotta', 'organization', 40.827, 14.192, '0101000020E6100000FCA9F1D24D622C4060E5D022DB694440', 'user', 'active', true, true, 0, '2024-01-10 00:00:00+00', '2026-12-10 18:00:11.016+00', NULL, 3, 'Napoli, Fuorigrotta', 40.827, 14.192, '0101000020E6100000FCA9F1D24D622C4060E5D022DB694440', NULL, true, NULL, NULL, NULL, 'lanterna');
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since, avatar_icon) VALUES ('usr_libreria_spacca', 'libreria.spaccanapoli', 'ciao@libreriaspaccanapoli.it', 'Libreria Indipendente Spaccanapoli', 'Libreria indipendente del centro storico, specializzata in editoria meridionale.', NULL, NULL, 'Napoli, Spaccanapoli', 'organization', 40.8497, 14.257, '0101000020E6100000DD24068195832C40A2B437F8C26C4440', 'user', 'active', true, true, 0, '2023-06-14 00:00:00+00', '2026-12-10 18:00:11.018+00', NULL, 3, 'Napoli, Spaccanapoli', 40.8497, 14.257, '0101000020E6100000DD24068195832C40A2B437F8C26C4440', NULL, true, NULL, NULL, NULL, 'bottega');
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since, avatar_icon) VALUES ('usr_centro_mezzo', 'centro.mezzogiorno', 'info@centromezzogiorno.it', 'Centro Culturale Mezzogiorno', 'Centro culturale che cura un fondo bibliografico dedicato al Mezzogiorno italiano.', NULL, NULL, 'Napoli, Sanità', 'organization', 40.858, 14.2535, '0101000020E61000006F1283C0CA812C40E7FBA9F1D26D4440', 'user', 'active', true, true, 0, '2024-03-01 00:00:00+00', '2026-12-10 18:00:11.019+00', NULL, 3, 'Napoli, Sanità', 40.858, 14.2535, '0101000020E61000006F1283C0CA812C40E7FBA9F1D26D4440', NULL, true, NULL, NULL, NULL, 'scaffale');
INSERT INTO public.users (id, username, email, display_name, bio, avatar_url, avatar_data_url, city, account_type, lat, lng, location, role, status, email_verified, public_profile, welcome_index, created_at, updated_at, last_login_at, location_precision, public_city, public_lat, public_lng, public_location, terms_accepted_at, accepts_loans, banned_at, deletion_due_at, organization_since, avatar_icon) VALUES ('usr_admin', 'admin', 'admin@lookup.local', 'Amministratore Lookup', 'Account amministrativo (seed).', NULL, NULL, 'Napoli', 'person', 40.8358, 14.2488, '0101000020E6100000567DAEB6627F2C4097FF907EFB6A4440', 'admin', 'active', true, true, 0, '2023-01-01 00:00:00+00', '2026-12-10 18:00:11.022+00', NULL, 2, 'Napoli', 40.835, 14.249352870159251, '0101000020E6100000D5FEEC2DAB7F2C407B14AE47E16A4440', NULL, true, NULL, NULL, NULL, NULL);

ALTER TABLE public.users ENABLE TRIGGER ALL;

--
-- Data for Name: account; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.account DISABLE TRIGGER ALL;

INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_chiara', 'usr_chiara', 'usr_chiara', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, '5b5ec78a7718b5ed8d076c9d08c43e71:bfaaab9c15bc961f5333c8f6153ce05dfd6645c48ef4680cb9e5d1440d43ce23a9216601e9f59ddb045d86dda7c89d2e4d1e8b3f3ad6d51e79a6c7af75f3d7fa', '2026-12-10 18:00:11.025+00', '2026-12-10 18:00:11.025+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_marco', 'usr_marco', 'usr_marco', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, '21bf53e54a6b874e65211c7c46929234:9666bf2c2d996a1cb7c3af5d252f74735cff49cf61fdf0487ab2114d4917dc816b45f39af366244ba17a8da6722a16b45f567437648ebad8399d7994eddea55f', '2026-12-10 18:00:11.025+00', '2026-12-10 18:00:11.025+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_anna', 'usr_anna', 'usr_anna', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, '64ec93ade2cc8fa2ef9f6d3ca27a1f7e:af7b36367570c1f407b16107e9c5f1f7256ed600846682715d99063bdb0d6b03158f30ab149d681865ebf357087abbabc09ca324fe7a2116579a116f23b6d4cd', '2026-12-10 18:00:11.025+00', '2026-12-10 18:00:11.025+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_luca', 'usr_luca', 'usr_luca', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, '06c67642d4555bafe98b54bc1430b525:dee24106c5ef8d9828070c0bfda8818fe5eeef8cd702a69a507e5c0d04c2a6212602dbcda071d80fd99088d7cbf5fc41369f8087d61a3949aed57f3a0913a710', '2026-12-10 18:00:11.025+00', '2026-12-10 18:00:11.025+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_giulia', 'usr_giulia', 'usr_giulia', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, 'eb16e610dc862ff895a3359162f34b9e:6de20bf8423d067fe708ef62e158e7aa949ca20b84d656ed48fb78645dd5937abb25419bdb71863dcd58ff9e2d42697858a9593566e7304850b88ac41fcf59ca', '2026-12-10 18:00:11.025+00', '2026-12-10 18:00:11.025+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_roberto', 'usr_roberto', 'usr_roberto', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, 'bd846b2016f2abcf5bc7c8dd8e055fe9:faab88386ddef2fbf1351f3471679eaef89f7cae1eb108642a0189710e3a9d8971530c8d03389a4b5b02ee361b165dcff2c148679b9eae3763fd83c46caaa304', '2026-12-10 18:00:11.025+00', '2026-12-10 18:00:11.025+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_biblio_sanita', 'usr_biblio_sanita', 'usr_biblio_sanita', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, 'e56f3de5e9c30ccf69eb308d1f37f419:f4199aab04ad319714b6cc866878e878369f6a2e6632063536e5b094234e91954ac2bf1178012c7558f5c9ad858b0038ab436bcacd52014d9fc9887f14e27226', '2026-12-10 18:00:11.025+00', '2026-12-10 18:00:11.025+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_lettori_erranti', 'usr_lettori_erranti', 'usr_lettori_erranti', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, 'f5c3b2f0ded2e55fdc2d38d580f3444a:e60d222ab03ea05e0020bca7cb7ea16ae669816dff10093b3b3ab0db8c5b86f3006ccb20c572e70de9191ef09424be9608b0fd569f2fdfa32173ad9e494f26d2', '2026-12-10 18:00:11.025+00', '2026-12-10 18:00:11.025+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_libreria_spacca', 'usr_libreria_spacca', 'usr_libreria_spacca', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, 'e08a7836350b3033934d55f776026e5a:fd57c52720f7732279ad8e173d495ed55d86864de20d9731010e568e3f6c107576bfaa4c5fb6d97db85064672fee6df65dd93f63afc35aed9f52443aaa3b1380', '2026-12-10 18:00:11.025+00', '2026-12-10 18:00:11.025+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_centro_mezzo', 'usr_centro_mezzo', 'usr_centro_mezzo', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, 'efd923f20247acde57cfb27537e5033c:cbdeb3ae64e3efa7b389ed4b3614c3927d05230a040aef9a2129c85cd9fce2d0a43b846a1b5fbde11a6d64b5bd993db66c6b9c2d2828e58e2639a7316770910b', '2026-12-10 18:00:11.025+00', '2026-12-10 18:00:11.025+00');
INSERT INTO public.account (id, user_id, account_id, provider_id, access_token, refresh_token, id_token, access_token_expires_at, refresh_token_expires_at, scope, password, created_at, updated_at) VALUES ('acc_usr_admin', 'usr_admin', 'usr_admin', 'credential', NULL, NULL, NULL, NULL, NULL, NULL, '6285d2d8d7f41172a38fe8fdea7087d6:4743a121e5b0d220aa4399b4ea56047b96c464dd5140eab211c739448799ae31ce3f3156acc7f4d2b06f1f1c69084c2238b7832ce50e682e0b7460d952c863c4', '2026-12-10 18:00:11.025+00', '2026-12-10 18:00:11.025+00');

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

INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (1, 'usr_chiara', 'Il Gattopardo', 'Giuseppe Tomasi di Lampedusa', 2013, 'Italiano', '9788807883828', 'Feltrinelli', 299, 'Romanzo storico ambientato in Sicilia durante l''Unità d''Italia, uscito postumo nel 1958. Edizione Universale Economica.', NULL, 'buone condizioni', true, 'loan', 14, 2, 'active', '2026-12-10 18:00:12.14+00', '2026-12-10 18:00:12.14+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (2, 'usr_chiara', 'La cognizione del dolore', 'Carlo Emilio Gadda', 1971, 'Italiano', '9788806031640', 'Einaudi', 270, NULL, NULL, 'buone condizioni', true, 'loan', 9, 0, 'active', '2026-12-10 18:00:12.149+00', '2026-12-10 18:00:12.149+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (3, 'usr_chiara', 'Conversazione in Sicilia', 'Elio Vittorini', 1986, 'Italiano', '9788817669207', 'Rizzoli', 236, NULL, NULL, 'buone condizioni', true, 'loan', 6, 0, 'active', '2026-12-10 18:00:12.153+00', '2026-12-10 18:00:12.153+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (4, 'usr_marco', 'Uomini che odiano le donne', 'Stieg Larsson', 2011, 'Italiano (tradotto)', '9788831710473', 'Marsilio', 676, NULL, NULL, 'buone condizioni', true, 'loan', 28, 4, 'active', '2026-12-10 18:00:12.159+00', '2026-12-10 18:00:12.159+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (5, 'usr_marco', 'La forma dell''acqua', 'Andrea Camilleri', 1994, 'Italiano', '9788838910173', 'Sellerio', 173, NULL, NULL, 'buone condizioni', true, 'loan', 22, 0, 'active', '2026-12-10 18:00:12.165+00', '2026-12-10 18:00:12.165+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (6, 'usr_marco', 'Il cane di terracotta', 'Andrea Camilleri', 2007, 'Italiano', '9788838922299', 'Sellerio', 279, NULL, NULL, 'buone condizioni', true, 'loan', 11, 0, 'active', '2026-12-10 18:00:12.169+00', '2026-12-10 18:00:12.169+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (7, 'usr_anna', 'I promessi sposi', 'Alessandro Manzoni', 1995, 'Italiano', '9788804394402', 'Mondadori', 746, 'Il romanzo nella versione definitiva del 1840.', NULL, 'buone condizioni', true, 'loan', 17, 1, 'active', '2026-12-10 18:00:12.174+00', '2026-12-10 18:00:12.174+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (8, 'usr_anna', 'Le avventure di Pinocchio', 'Carlo Collodi', 2022, 'Italiano', '9788817158619', 'Rizzoli', 331, NULL, NULL, 'buone condizioni', true, 'loan', 12, 0, 'active', '2026-12-10 18:00:12.178+00', '2026-12-10 18:00:12.178+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (9, 'usr_luca', 'Storia del Regno di Napoli', 'Benedetto Croce', 1992, 'Italiano', '9788845909498', 'Adelphi', 572, NULL, NULL, 'buone condizioni', true, 'loan', 8, 0, 'active', '2026-12-10 18:00:12.183+00', '2026-12-10 18:00:12.183+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (10, 'usr_luca', 'Il ventre di Napoli', 'Matilde Serao', 2002, 'Italiano', '9788883090950', 'Avagliano', 185, NULL, NULL, 'buone condizioni', true, 'loan', 14, 0, 'active', '2026-12-10 18:00:12.193+00', '2026-12-10 18:00:12.193+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (11, 'usr_giulia', 'Ossi di seppia', 'Eugenio Montale', 1991, 'Italiano', '9788804343592', 'Mondadori', 137, NULL, NULL, 'buone condizioni', true, 'loan', 19, 0, 'active', '2026-12-10 18:00:12.198+00', '2026-12-10 18:00:12.198+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (12, 'usr_giulia', 'Elegie duinesi', 'Rainer Maria Rilke', 1985, 'Italiano (tradotto)', '9788870180664', 'Il Melangolo', 151, NULL, NULL, 'buone condizioni', true, 'loan', 7, 0, 'active', '2026-12-10 18:00:12.205+00', '2026-12-10 18:00:12.205+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (13, 'usr_roberto', 'Cronache della galassia', 'Isaac Asimov', 1996, 'Italiano (tradotto)', '9788804395942', 'Mondadori', 207, NULL, NULL, 'buone condizioni', true, 'loan', 25, 3, 'active', '2026-12-10 18:00:12.211+00', '2026-12-10 18:00:12.211+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (14, 'usr_roberto', '1984', 'George Orwell', 2013, 'Italiano (tradotto)', '9788804627821', 'Mondadori', 424, NULL, NULL, 'buone condizioni', true, 'loan', 31, 2, 'active', '2026-12-10 18:00:12.215+00', '2026-12-10 18:00:12.215+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (15, 'usr_biblio_sanita', 'Noi del rione Sanità', 'Antonio Loffredo', 2013, 'Italiano', '9788804630715', 'Mondadori', 180, NULL, NULL, 'buone condizioni', true, 'loan', 33, 6, 'active', '2026-12-10 18:00:12.224+00', '2026-12-10 18:00:12.224+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (16, 'usr_biblio_sanita', 'L''arte della gioia', 'Goliarda Sapienza', 2009, 'Italiano', '9788806199609', 'Einaudi', 540, NULL, NULL, 'buone condizioni', true, 'loan', 18, 0, 'active', '2026-12-10 18:00:12.226+00', '2026-12-10 18:00:12.226+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (17, 'usr_lettori_erranti', 'Le otto montagne', 'Paolo Cognetti', 2018, 'Italiano', '9788806239831', 'Einaudi', 199, NULL, NULL, 'buone condizioni', true, 'loan', 24, 4, 'active', '2026-12-10 18:00:12.229+00', '2026-12-10 18:00:12.229+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (18, 'usr_libreria_spacca', 'Gomorra', 'Roberto Saviano', 2006, 'Italiano', '9788804554509', 'Mondadori', 331, NULL, NULL, 'buone condizioni', true, 'loan', 42, 7, 'active', '2026-12-10 18:00:12.238+00', '2026-12-10 18:00:12.238+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (19, 'usr_libreria_spacca', 'Le città invisibili', 'Italo Calvino', 1993, 'Italiano', '9788804425540', 'Mondadori', 166, NULL, NULL, 'buone condizioni', true, 'loan', 38, 5, 'active', '2026-12-10 18:00:12.241+00', '2026-12-10 18:00:12.241+00', NULL);
INSERT INTO public.books (id, owner_id, title, author, year, language, isbn, publisher, pages, description, tags, condition, available, loan_policy, view_count, request_count, status, created_at, updated_at, cover_key) VALUES (20, 'usr_centro_mezzo', 'I Viceré', 'Federico De Roberto', 2017, 'Italiano', '9788807902802', 'Feltrinelli', 664, NULL, NULL, 'buone condizioni', true, 'loan', 11, 0, 'active', '2026-12-10 18:00:12.249+00', '2026-12-10 18:00:12.249+00', NULL);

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
-- Data for Name: library_picks; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.library_picks DISABLE TRIGGER ALL;

INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_chiara', 2, 1, 'Il romanzo che rileggo ogni inverno: Gadda chiede pazienza e la ripaga tutta.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_chiara', 3, 2, 'Breve e durissimo, la Sicilia vista da un treno: si legge in un pomeriggio.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_marco', 5, 1, 'Il primo Montalbano: Vigàta, il commissario e una Sicilia che si sente in ogni pagina.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_marco', 4, 2, 'Per chi vuole cominciare con il noir scandinavo: lento all''inizio, poi non si lascia.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_anna', 7, 1, 'Un''edizione di famiglia, letta a voce alta per generazioni.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_luca', 10, 1, 'La Napoli vera raccontata da Matilde Serao: attualissimo.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_luca', 9, 2, 'Croce per capire da dove viene il Mezzogiorno.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_giulia', 11, 1, 'Montale giovane, il mare della Liguria in ogni verso.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_giulia', 12, 2, 'Rilke nella traduzione che preferisco: da leggere piano.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_roberto', 14, 1, 'Il classico delle distopie: oggi fa ancora più paura.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_biblio_sanita', 15, 1, 'La storia del nostro quartiere raccontata da chi l''ha cambiato.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_biblio_sanita', 16, 2, 'Il romanzo di Goliarda Sapienza, il più richiesto della biblioteca.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_lettori_erranti', 17, 1, 'Montagna, amicizia e silenzio: il libro che fa girare di più fra i soci.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_libreria_spacca', 19, 1, 'Calvino per chi ama le città: ognuna è un capitolo.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_libreria_spacca', 18, 2, 'Un libro necessario, scritto a pochi passi da qui.', '2026-12-10 18:00:12.255+00');
INSERT INTO public.library_picks (user_id, book_id, "position", note, created_at) VALUES ('usr_centro_mezzo', 20, 1, 'Il grande romanzo del Sud: la famiglia Uzeda e il potere che non cambia.', '2026-12-10 18:00:12.255+00');

ALTER TABLE public.library_picks ENABLE TRIGGER ALL;

--
-- Data for Name: library_reports; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.library_reports DISABLE TRIGGER ALL;

ALTER TABLE public.library_reports ENABLE TRIGGER ALL;

--
-- Data for Name: library_story_views; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.library_story_views DISABLE TRIGGER ALL;

ALTER TABLE public.library_story_views ENABLE TRIGGER ALL;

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

INSERT INTO public.organization_profiles (user_id, legal_name, org_category, contact_person, website, public_email, public_phone, public_address, opening_hours, created_at, updated_at, representation_declared_at) VALUES ('usr_biblio_sanita', 'Biblioteca di Comunità Rione Sanità APS', 'biblioteca_comunita', 'Mariarosaria Carfora', NULL, 'info@bibliosanita.org', '081 1234567', 'Via Sanità 130, 80136 Napoli', 'Lun–Ven 16:00–20:00 / Sab 10:00–13:00', '2026-12-10 18:00:12.094+00', '2026-12-10 18:00:12.094+00', NULL);
INSERT INTO public.organization_profiles (user_id, legal_name, org_category, contact_person, website, public_email, public_phone, public_address, opening_hours, created_at, updated_at, representation_declared_at) VALUES ('usr_lettori_erranti', 'Associazione I Lettori Erranti', 'associazione_culturale', 'Francesco Borrelli', 'https://lettorierranti.it', 'contatti@lettorierranti.it', NULL, 'Piazzale Tecchio 80, 80125 Napoli', 'Mer–Ven 17:00–19:30', '2026-12-10 18:00:12.097+00', '2026-12-10 18:00:12.097+00', NULL);
INSERT INTO public.organization_profiles (user_id, legal_name, org_category, contact_person, website, public_email, public_phone, public_address, opening_hours, created_at, updated_at, representation_declared_at) VALUES ('usr_libreria_spacca', 'Libreria Spaccanapoli SAS', 'libreria_indipendente', 'Antonio Cammarano', 'https://libreriaspaccanapoli.it', 'ciao@libreriaspaccanapoli.it', NULL, 'Spaccanapoli 22, 80138 Napoli', 'Mar–Sab 10:00–20:00 / Dom 11:00–14:00', '2026-12-10 18:00:12.099+00', '2026-12-10 18:00:12.099+00', NULL);
INSERT INTO public.organization_profiles (user_id, legal_name, org_category, contact_person, website, public_email, public_phone, public_address, opening_hours, created_at, updated_at, representation_declared_at) VALUES ('usr_centro_mezzo', 'Centro Culturale Mezzogiorno APS', 'associazione_culturale', 'Elena Bruno', NULL, 'info@centromezzogiorno.it', NULL, 'Via dei Vergini 14, 80137 Napoli', 'Lun–Ven 15:00–19:00', '2026-12-10 18:00:12.101+00', '2026-12-10 18:00:12.101+00', NULL);

ALTER TABLE public.organization_profiles ENABLE TRIGGER ALL;

--
-- Data for Name: posts; Type: TABLE DATA; Schema: public; Owner: -
--

ALTER TABLE public.posts DISABLE TRIGGER ALL;

INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_01', 'usr_biblio_sanita', 'Da questa settimana la biblioteca è aperta anche il sabato mattina, dalle 10 alle 13. Nello scaffale all''ingresso trovate «Noi del rione Sanità» di Antonio Loffredo: chi vuole conoscere il quartiere comincia da lì.', 'active', '2026-12-08 18:00:11.025+00', '2026-12-10 18:00:12.262+00');
INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_02', 'usr_biblio_sanita', 'Grazie a chi ci ha lasciato in dono una ventina di libri per ragazzi: li stiamo catalogando e a breve saranno disponibili al prestito.', 'active', '2026-11-28 18:00:11.025+00', '2026-12-10 18:00:12.265+00');
INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_03', 'usr_libreria_spacca', 'In libreria trovate «Le città invisibili» di Calvino, edizione Mondadori: è disponibile al prestito, basta chiederlo dalla scheda del volume.', 'active', '2026-12-09 18:00:11.025+00', '2026-12-10 18:00:12.267+00');
INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_04', 'usr_libreria_spacca', 'Giovedì sera lettura ad alta voce da «Gomorra», a vent''anni dall''uscita: posti limitati, prenotate in libreria.', 'active', '2026-12-01 18:00:11.025+00', '2026-12-10 18:00:12.268+00');
INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_05', 'usr_lettori_erranti', 'Il gruppo di lettura di dicembre legge «Le otto montagne» di Paolo Cognetti. Ci vediamo l''ultimo mercoledì del mese: la copia dell''associazione è disponibile al prestito.', 'active', '2026-12-07 18:00:11.025+00', '2026-12-10 18:00:12.269+00');
INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_06', 'usr_centro_mezzo', 'Il fondo sul Mezzogiorno si allarga: «I Viceré» di De Roberto è a disposizione di chi studia la Sicilia dell''Ottocento. Consultazione su appuntamento.', 'active', '2026-12-04 18:00:11.025+00', '2026-12-10 18:00:12.27+00');
INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_07', 'usr_chiara', 'Riletto «La cognizione del dolore» dopo vent''anni: Gadda pretende pazienza e la ripaga tutta. Se qualcuno vuole provarci, la mia copia è libera.', 'active', '2026-12-06 18:00:11.025+00', '2026-12-10 18:00:12.272+00');
INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_08', 'usr_chiara', 'Ho aggiunto alla libreria «Conversazione in Sicilia»: il mio Vittorini preferito.', 'active', '2026-11-25 18:00:11.025+00', '2026-12-10 18:00:12.278+00');
INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_09', 'usr_marco', 'Maratona Montalbano: «La forma dell''acqua» e «Il cane di terracotta» sono di nuovo sullo scaffale, pronti per chi vuole cominciare dall''inizio.', 'active', '2026-12-05 18:00:11.025+00', '2026-12-10 18:00:12.279+00');
INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_10', 'usr_luca', 'Per chi ama Napoli: «Il ventre di Napoli» della Serao è ancora attualissimo. Lo presto volentieri a chi abita in centro storico.', 'active', '2026-12-02 18:00:11.025+00', '2026-12-10 18:00:12.282+00');
INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_11', 'usr_giulia', 'Le «Elegie duinesi» di Rilke, edizione Il Melangolo: una lettura da fare piano, un''elegia a sera.', 'active', '2026-12-03 18:00:11.025+00', '2026-12-10 18:00:12.283+00');
INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_12', 'usr_roberto', 'Chi ha letto «1984» dovrebbe leggere anche le «Cronache della galassia» di Asimov: due futuri opposti, entrambi nella mia libreria a Pozzuoli.', 'active', '2026-11-30 18:00:11.025+00', '2026-12-10 18:00:12.284+00');
INSERT INTO public.posts (id, author_id, content, status, created_at, updated_at) VALUES ('p_seed_13', 'usr_anna', 'Nella mia libreria ci sono «I promessi sposi» nella versione definitiva del 1840: chi vuole rileggerli me lo chieda.', 'active', '2026-11-29 18:00:11.025+00', '2026-12-10 18:00:12.285+00');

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

INSERT INTO public.user_preferences (user_id, view_mode, theme, sort_by, updated_at, background) VALUES ('usr_chiara', 'showcase', 'classic', 'title', '2026-12-10 18:00:12.103+00', 'quaderno');
INSERT INTO public.user_preferences (user_id, view_mode, theme, sort_by, updated_at, background) VALUES ('usr_marco', 'shelf', 'midnight', 'author', '2026-12-10 18:00:12.105+00', 'notte');
INSERT INTO public.user_preferences (user_id, view_mode, theme, sort_by, updated_at, background) VALUES ('usr_anna', 'showcase', 'bordeaux', 'year', '2026-12-10 18:00:12.107+00', 'damasco');
INSERT INTO public.user_preferences (user_id, view_mode, theme, sort_by, updated_at, background) VALUES ('usr_luca', 'grid', 'sage', 'recent', '2026-12-10 18:00:12.108+00', 'mappa');
INSERT INTO public.user_preferences (user_id, view_mode, theme, sort_by, updated_at, background) VALUES ('usr_giulia', 'shelf', 'sage', 'title', '2026-12-10 18:00:12.109+00', 'lino');
INSERT INTO public.user_preferences (user_id, view_mode, theme, sort_by, updated_at, background) VALUES ('usr_roberto', 'grid', 'classic', 'year', '2026-12-10 18:00:12.111+00', 'carta');
INSERT INTO public.user_preferences (user_id, view_mode, theme, sort_by, updated_at, background) VALUES ('usr_biblio_sanita', 'showcase', 'bordeaux', 'recent', '2026-12-10 18:00:12.112+00', 'legno');
INSERT INTO public.user_preferences (user_id, view_mode, theme, sort_by, updated_at, background) VALUES ('usr_lettori_erranti', 'grid', 'sage', 'title', '2026-12-10 18:00:12.113+00', 'mappa');
INSERT INTO public.user_preferences (user_id, view_mode, theme, sort_by, updated_at, background) VALUES ('usr_libreria_spacca', 'shelf', 'bordeaux', 'author', '2026-12-10 18:00:12.114+00', 'damasco');
INSERT INTO public.user_preferences (user_id, view_mode, theme, sort_by, updated_at, background) VALUES ('usr_centro_mezzo', 'showcase', 'bordeaux', 'year', '2026-12-10 18:00:12.116+00', 'legno');
INSERT INTO public.user_preferences (user_id, view_mode, theme, sort_by, updated_at, background) VALUES ('usr_admin', 'grid', 'classic', 'recent', '2026-12-10 18:00:12.117+00', 'carta');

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
