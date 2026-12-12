-- =============================================================================
-- Lookup — struttura del database (PostgreSQL 16 + PostGIS)
-- =============================================================================
-- Generato da apps/api/scripts/export-sql.mjs a partire dalle migrazioni in
-- apps/api/prisma/migrations (28, fino a 20261215100000_dsa_notices_active_months). Non modificare a mano:
-- si rigenera con lo script.
--
-- Contiene estensioni (postgis, pg_trgm, citext), tabelle, campi geografici
-- (users.location e users.public_location, geography(Point, 4326) con indice
-- GiST), funzioni e trigger che li calcolano, indici e vincoli.
--
-- Uso, su un database vuoto:
--   psql -d <database> -f 01-schema.sql
--   psql -d <database> -f 02-comuni.sql
--   psql -d <database> -f 03-dati-di-prova.sql
-- L'applicazione invece crea il database con le migrazioni (prisma migrate
-- deploy, eseguito da scripts/verify.ps1): questi file servono a leggerlo o a
-- crearlo senza Node.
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
-- Name: citext; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS citext WITH SCHEMA public;

--
-- Name: EXTENSION citext; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION citext IS 'data type for case-insensitive character strings';

--
-- Name: pg_trgm; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;

--
-- Name: EXTENSION pg_trgm; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION pg_trgm IS 'text similarity measurement and index searching based on trigrams';

--
-- Name: postgis; Type: EXTENSION; Schema: -; Owner: -
--

CREATE EXTENSION IF NOT EXISTS postgis WITH SCHEMA public;

--
-- Name: EXTENSION postgis; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON EXTENSION postgis IS 'PostGIS geometry and geography spatial types and functions';

--
-- Name: sync_user_location_from_latlng(); Type: FUNCTION; Schema: public; Owner: -
--

CREATE FUNCTION public.sync_user_location_from_latlng() RETURNS trigger
    LANGUAGE plpgsql
    AS $$
DECLARE
  step_lng DOUBLE PRECISION;
BEGIN
  -- Predefinito: persone "zona", enti "esatta" (luoghi pubblici)
  IF NEW.location_precision IS NULL THEN
    NEW.location_precision := CASE WHEN NEW.account_type = 'organization' THEN 3 ELSE 2 END;
  END IF;

  IF NEW.lat IS NOT NULL AND NEW.lng IS NOT NULL THEN
    NEW.location := ST_SetSRID(ST_MakePoint(NEW.lng, NEW.lat), 4326)::geography;
  ELSE
    NEW.location := NULL;
  END IF;

  -- Citta' visibile agli altri salvo posizione nascosta
  NEW.public_city := CASE WHEN NEW.location_precision = 0 THEN NULL ELSE NEW.city END;

  IF NEW.location IS NULL OR NEW.location_precision < 2 THEN
    NEW.public_lat := NULL;
    NEW.public_lng := NULL;
  ELSIF NEW.location_precision = 2 THEN
    -- Zona: centro di una cella di circa 220 m di lato (0,002 gradi di
    -- latitudine; in longitudine lo stesso passo in metri). Punto fisso per
    -- cella: richieste ripetute non permettono di ricostruire la posizione.
    NEW.public_lat := (floor(NEW.lat / 0.002) + 0.5) * 0.002;
    step_lng := 0.002 / GREATEST(cos(radians(NEW.public_lat)), 0.01);
    NEW.public_lng := LEAST(180, GREATEST(-180, (floor(NEW.lng / step_lng) + 0.5) * step_lng));
  ELSE
    NEW.public_lat := NEW.lat;
    NEW.public_lng := NEW.lng;
  END IF;

  IF NEW.public_lat IS NULL THEN
    NEW.public_location := NULL;
  ELSE
    NEW.public_location := ST_SetSRID(ST_MakePoint(NEW.public_lng, NEW.public_lat), 4326)::geography;
  END IF;

  RETURN NEW;
END;
$$;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: account; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.account (
    id text NOT NULL,
    user_id text NOT NULL,
    account_id text NOT NULL,
    provider_id character varying(30) NOT NULL,
    access_token text,
    refresh_token text,
    id_token text,
    access_token_expires_at timestamp with time zone,
    refresh_token_expires_at timestamp with time zone,
    scope text,
    password text,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);

--
-- Name: admin_audit_log; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.admin_audit_log (
    id text NOT NULL,
    admin_id character varying(40) NOT NULL,
    action character varying(60) NOT NULL,
    target_type character varying(30),
    target_id character varying(60),
    payload jsonb,
    ip_address character varying(45),
    user_agent character varying(500),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: banned_emails; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.banned_emails (
    email_hash character varying(64) NOT NULL,
    banned_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expires_at timestamp with time zone NOT NULL
);

--
-- Name: book_categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.book_categories (
    book_id integer NOT NULL,
    category_id integer NOT NULL,
    is_primary boolean DEFAULT false NOT NULL
);

--
-- Name: book_likes; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.book_likes (
    user_id text NOT NULL,
    book_id integer NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: book_view_days; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.book_view_days (
    book_id integer NOT NULL,
    day date NOT NULL,
    count integer DEFAULT 0 NOT NULL
);

--
-- Name: book_watches; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.book_watches (
    user_id text NOT NULL,
    book_id integer NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: books; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.books (
    id integer NOT NULL,
    owner_id text NOT NULL,
    title character varying(500) NOT NULL,
    author character varying(300) NOT NULL,
    year integer,
    language character varying(50) DEFAULT 'Italiano'::character varying NOT NULL,
    isbn character varying(13),
    pages integer,
    description text,
    condition character varying(30) DEFAULT 'buone condizioni'::character varying NOT NULL,
    available boolean DEFAULT true NOT NULL,
    view_count integer DEFAULT 0 NOT NULL,
    request_count integer DEFAULT 0 NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    cover_key character varying(40)
);

--
-- Name: books_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.books_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: books_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.books_id_seq OWNED BY public.books.id;

--
-- Name: case_jurors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.case_jurors (
    case_id integer NOT NULL,
    juror_id text NOT NULL,
    vote character varying(10),
    comment text,
    assigned_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    voted_at timestamp with time zone,
    expired_at timestamp with time zone
);

--
-- Name: catalog_download_days; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.catalog_download_days (
    owner_id text NOT NULL,
    day date NOT NULL,
    format character varying(10) NOT NULL,
    count integer DEFAULT 0 NOT NULL
);

--
-- Name: categories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.categories (
    id integer NOT NULL,
    name character varying(80) NOT NULL,
    slug character varying(80) NOT NULL,
    description text,
    sort_order smallint DEFAULT 0 NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    bisac_code character varying(20),
    parent_id integer
);

--
-- Name: categories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.categories_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: categories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.categories_id_seq OWNED BY public.categories.id;

--
-- Name: dsa_notices; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.dsa_notices (
    id text NOT NULL,
    content_url character varying(500) NOT NULL,
    category character varying(20) NOT NULL,
    explanation character varying(4000) NOT NULL,
    notifier_name character varying(120),
    notifier_email character varying(254),
    status character varying(20) DEFAULT 'received'::character varying NOT NULL,
    decision_note character varying(2000),
    decided_at timestamp with time zone,
    decided_by character varying(40),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: jurors; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.jurors (
    user_id text NOT NULL,
    status character varying(20) DEFAULT 'candidate'::character varying NOT NULL,
    motivation text,
    applied_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    decided_at timestamp with time zone,
    decided_by character varying(40),
    status_note text
);

--
-- Name: library_picks; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.library_picks (
    user_id text NOT NULL,
    book_id integer NOT NULL,
    "position" smallint NOT NULL,
    note character varying(160),
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: library_reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.library_reports (
    id integer NOT NULL,
    case_id integer NOT NULL,
    reporter_id text NOT NULL,
    reason character varying(30) NOT NULL,
    note text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: library_reports_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.library_reports_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: library_reports_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.library_reports_id_seq OWNED BY public.library_reports.id;

--
-- Name: library_story_views; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.library_story_views (
    user_id text NOT NULL,
    library_id text NOT NULL,
    seen_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: loan_messages; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.loan_messages (
    id integer NOT NULL,
    loan_id integer NOT NULL,
    sender_id text NOT NULL,
    body text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: loan_messages_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.loan_messages_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: loan_messages_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.loan_messages_id_seq OWNED BY public.loan_messages.id;

--
-- Name: loan_requests; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.loan_requests (
    id integer NOT NULL,
    book_id integer NOT NULL,
    requester_id text NOT NULL,
    lender_id text NOT NULL,
    message text,
    status character varying(20) DEFAULT 'requested'::character varying NOT NULL,
    requested_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    confirmed_at timestamp with time zone,
    borrowed_at timestamp with time zone,
    returning_at timestamp with time zone,
    returned_at timestamp with time zone,
    rejected_at timestamp with time zone,
    cancelled_at timestamp with time zone,
    days_requested integer,
    deadline timestamp with time zone,
    reminder_sent_at timestamp with time zone,
    pre_reminder_sent_at timestamp with time zone,
    reject_reason text,
    requester_last_read_at timestamp with time zone,
    lender_last_read_at timestamp with time zone,
    closed_at timestamp with time zone
);

--
-- Name: loan_requests_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.loan_requests_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: loan_requests_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.loan_requests_id_seq OWNED BY public.loan_requests.id;

--
-- Name: moderation_cases; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.moderation_cases (
    id integer NOT NULL,
    target_id text NOT NULL,
    status character varying(20) DEFAULT 'open'::character varying NOT NULL,
    defense text,
    defense_at timestamp with time zone,
    defense_due_at timestamp with time zone NOT NULL,
    decided_at timestamp with time zone,
    decided_by character varying(10),
    decision_note text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    review_mode character varying(10),
    admin_reason character varying(20),
    jury_drawn_at timestamp with time zone,
    voting_due_at timestamp with time zone
);

--
-- Name: moderation_cases_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.moderation_cases_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: moderation_cases_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.moderation_cases_id_seq OWNED BY public.moderation_cases.id;

--
-- Name: notifications; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.notifications (
    id integer NOT NULL,
    user_id text NOT NULL,
    type character varying(40) NOT NULL,
    actor_id text,
    book_id integer,
    message text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    read_at timestamp with time zone,
    loan_id integer
);

--
-- Name: notifications_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.notifications_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: notifications_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.notifications_id_seq OWNED BY public.notifications.id;

--
-- Name: organization_profiles; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.organization_profiles (
    user_id text NOT NULL,
    legal_name character varying(200) NOT NULL,
    org_category character varying(30) DEFAULT 'altro'::character varying NOT NULL,
    contact_person character varying(120),
    website character varying(300),
    public_email character varying(255),
    public_phone character varying(30),
    public_address character varying(200),
    opening_hours text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    representation_declared_at timestamp with time zone
);

--
-- Name: place_names; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.place_names (
    place_code character varying(6) NOT NULL,
    name_norm text NOT NULL
);

--
-- Name: places; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.places (
    code character varying(6) NOT NULL,
    name text NOT NULL,
    province_code character varying(2) NOT NULL,
    province_name text NOT NULL,
    region_name text NOT NULL,
    lat double precision NOT NULL,
    lng double precision NOT NULL,
    area_km2 double precision NOT NULL
);

--
-- Name: post_reactions; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.post_reactions (
    post_id character varying(40) NOT NULL,
    user_id text NOT NULL,
    emoji character varying(16) NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: post_reports; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.post_reports (
    id integer NOT NULL,
    post_id character varying(40) NOT NULL,
    reporter_id text NOT NULL,
    reason character varying(40) NOT NULL,
    note text,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: post_reports_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.post_reports_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: post_reports_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.post_reports_id_seq OWNED BY public.post_reports.id;

--
-- Name: posts; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.posts (
    id character varying(40) NOT NULL,
    author_id text NOT NULL,
    content text NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone NOT NULL
);

--
-- Name: reviews; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.reviews (
    id integer NOT NULL,
    target_user_id text NOT NULL,
    reviewer_id text NOT NULL,
    rating smallint NOT NULL,
    text text NOT NULL,
    created_at timestamp without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp without time zone
);

--
-- Name: reviews_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.reviews_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: reviews_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.reviews_id_seq OWNED BY public.reviews.id;

--
-- Name: session; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.session (
    id text NOT NULL,
    user_id text NOT NULL,
    token text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    ip_address character varying(45),
    user_agent text,
    created_at timestamp with time zone NOT NULL,
    updated_at timestamp with time zone NOT NULL
);

--
-- Name: user_active_months; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_active_months (
    user_id text NOT NULL,
    month date NOT NULL
);

--
-- Name: user_follows; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_follows (
    follower_id text NOT NULL,
    followed_id text NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);

--
-- Name: user_preferences; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_preferences (
    user_id text NOT NULL,
    view_mode character varying(20) DEFAULT 'grid'::character varying NOT NULL,
    theme character varying(20) DEFAULT 'classic'::character varying NOT NULL,
    sort_by character varying(20) DEFAULT 'recent'::character varying NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    background character varying(20) DEFAULT 'carta'::character varying NOT NULL
);

--
-- Name: user_warnings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.user_warnings (
    id integer NOT NULL,
    user_id text NOT NULL,
    case_id integer NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    revoked_at timestamp with time zone,
    appeal_text text,
    appeal_at timestamp with time zone,
    appeal_decided_at timestamp with time zone,
    appeal_outcome character varying(10),
    appeal_note text
);

--
-- Name: user_warnings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.user_warnings_id_seq
    AS integer
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;

--
-- Name: user_warnings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.user_warnings_id_seq OWNED BY public.user_warnings.id;

--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id text NOT NULL,
    username character varying(30) NOT NULL,
    email character varying(255) NOT NULL,
    display_name character varying(100) NOT NULL,
    bio text,
    avatar_url character varying(500),
    avatar_data_url text,
    city character varying(150),
    account_type character varying(20) DEFAULT 'person'::character varying NOT NULL,
    lat double precision,
    lng double precision,
    location public.geography(Point,4326),
    role character varying(20) DEFAULT 'user'::character varying NOT NULL,
    status character varying(20) DEFAULT 'active'::character varying NOT NULL,
    email_verified boolean DEFAULT false NOT NULL,
    public_profile boolean DEFAULT true NOT NULL,
    welcome_index integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone NOT NULL,
    last_login_at timestamp with time zone,
    location_precision smallint,
    public_city character varying(150),
    public_lat double precision,
    public_lng double precision,
    public_location public.geography(Point,4326),
    terms_accepted_at timestamp with time zone,
    accepts_loans boolean DEFAULT true NOT NULL,
    banned_at timestamp with time zone,
    deletion_due_at timestamp with time zone,
    organization_since timestamp with time zone,
    avatar_icon character varying(30)
);

--
-- Name: verification; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.verification (
    id text NOT NULL,
    identifier character varying(255) NOT NULL,
    value text NOT NULL,
    expires_at timestamp with time zone NOT NULL,
    created_at timestamp with time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    updated_at timestamp with time zone NOT NULL
);

--
-- Name: books id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.books ALTER COLUMN id SET DEFAULT nextval('public.books_id_seq'::regclass);

--
-- Name: categories id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories ALTER COLUMN id SET DEFAULT nextval('public.categories_id_seq'::regclass);

--
-- Name: library_reports id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_reports ALTER COLUMN id SET DEFAULT nextval('public.library_reports_id_seq'::regclass);

--
-- Name: loan_messages id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loan_messages ALTER COLUMN id SET DEFAULT nextval('public.loan_messages_id_seq'::regclass);

--
-- Name: loan_requests id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loan_requests ALTER COLUMN id SET DEFAULT nextval('public.loan_requests_id_seq'::regclass);

--
-- Name: moderation_cases id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moderation_cases ALTER COLUMN id SET DEFAULT nextval('public.moderation_cases_id_seq'::regclass);

--
-- Name: notifications id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications ALTER COLUMN id SET DEFAULT nextval('public.notifications_id_seq'::regclass);

--
-- Name: post_reports id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_reports ALTER COLUMN id SET DEFAULT nextval('public.post_reports_id_seq'::regclass);

--
-- Name: reviews id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews ALTER COLUMN id SET DEFAULT nextval('public.reviews_id_seq'::regclass);

--
-- Name: user_warnings id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_warnings ALTER COLUMN id SET DEFAULT nextval('public.user_warnings_id_seq'::regclass);

--
-- Name: account account_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_pkey PRIMARY KEY (id);

--
-- Name: admin_audit_log admin_audit_log_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.admin_audit_log
    ADD CONSTRAINT admin_audit_log_pkey PRIMARY KEY (id);

--
-- Name: banned_emails banned_emails_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.banned_emails
    ADD CONSTRAINT banned_emails_pkey PRIMARY KEY (email_hash);

--
-- Name: book_categories book_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_categories
    ADD CONSTRAINT book_categories_pkey PRIMARY KEY (book_id, category_id);

--
-- Name: book_likes book_likes_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_likes
    ADD CONSTRAINT book_likes_pkey PRIMARY KEY (user_id, book_id);

--
-- Name: book_view_days book_view_days_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_view_days
    ADD CONSTRAINT book_view_days_pkey PRIMARY KEY (book_id, day);

--
-- Name: book_watches book_watches_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_watches
    ADD CONSTRAINT book_watches_pkey PRIMARY KEY (user_id, book_id);

--
-- Name: books books_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.books
    ADD CONSTRAINT books_pkey PRIMARY KEY (id);

--
-- Name: case_jurors case_jurors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.case_jurors
    ADD CONSTRAINT case_jurors_pkey PRIMARY KEY (case_id, juror_id);

--
-- Name: catalog_download_days catalog_download_days_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalog_download_days
    ADD CONSTRAINT catalog_download_days_pkey PRIMARY KEY (owner_id, day, format);

--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);

--
-- Name: dsa_notices dsa_notices_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.dsa_notices
    ADD CONSTRAINT dsa_notices_pkey PRIMARY KEY (id);

--
-- Name: jurors jurors_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jurors
    ADD CONSTRAINT jurors_pkey PRIMARY KEY (user_id);

--
-- Name: library_picks library_picks_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_picks
    ADD CONSTRAINT library_picks_pkey PRIMARY KEY (user_id, book_id);

--
-- Name: library_reports library_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_reports
    ADD CONSTRAINT library_reports_pkey PRIMARY KEY (id);

--
-- Name: library_story_views library_story_views_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_story_views
    ADD CONSTRAINT library_story_views_pkey PRIMARY KEY (user_id, library_id);

--
-- Name: loan_messages loan_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loan_messages
    ADD CONSTRAINT loan_messages_pkey PRIMARY KEY (id);

--
-- Name: loan_requests loan_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loan_requests
    ADD CONSTRAINT loan_requests_pkey PRIMARY KEY (id);

--
-- Name: moderation_cases moderation_cases_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moderation_cases
    ADD CONSTRAINT moderation_cases_pkey PRIMARY KEY (id);

--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);

--
-- Name: organization_profiles organization_profiles_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organization_profiles
    ADD CONSTRAINT organization_profiles_pkey PRIMARY KEY (user_id);

--
-- Name: place_names place_names_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.place_names
    ADD CONSTRAINT place_names_pkey PRIMARY KEY (place_code, name_norm);

--
-- Name: places places_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.places
    ADD CONSTRAINT places_pkey PRIMARY KEY (code);

--
-- Name: post_reactions post_reactions_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_reactions
    ADD CONSTRAINT post_reactions_pkey PRIMARY KEY (post_id, user_id, emoji);

--
-- Name: post_reports post_reports_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_reports
    ADD CONSTRAINT post_reports_pkey PRIMARY KEY (id);

--
-- Name: posts posts_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts
    ADD CONSTRAINT posts_pkey PRIMARY KEY (id);

--
-- Name: reviews reviews_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_pkey PRIMARY KEY (id);

--
-- Name: session session_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session
    ADD CONSTRAINT session_pkey PRIMARY KEY (id);

--
-- Name: user_active_months user_active_months_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_active_months
    ADD CONSTRAINT user_active_months_pkey PRIMARY KEY (user_id, month);

--
-- Name: user_follows user_follows_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_follows
    ADD CONSTRAINT user_follows_pkey PRIMARY KEY (follower_id, followed_id);

--
-- Name: user_preferences user_preferences_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_preferences
    ADD CONSTRAINT user_preferences_pkey PRIMARY KEY (user_id);

--
-- Name: user_warnings user_warnings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_warnings
    ADD CONSTRAINT user_warnings_pkey PRIMARY KEY (id);

--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);

--
-- Name: verification verification_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.verification
    ADD CONSTRAINT verification_pkey PRIMARY KEY (id);

--
-- Name: account_provider_id_account_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX account_provider_id_account_id_key ON public.account USING btree (provider_id, account_id);

--
-- Name: account_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX account_user_id_idx ON public.account USING btree (user_id);

--
-- Name: admin_audit_log_action_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX admin_audit_log_action_idx ON public.admin_audit_log USING btree (action);

--
-- Name: admin_audit_log_admin_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX admin_audit_log_admin_id_idx ON public.admin_audit_log USING btree (admin_id);

--
-- Name: admin_audit_log_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX admin_audit_log_created_at_idx ON public.admin_audit_log USING btree (created_at);

--
-- Name: admin_audit_log_target_type_target_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX admin_audit_log_target_type_target_id_idx ON public.admin_audit_log USING btree (target_type, target_id);

--
-- Name: banned_emails_expires_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX banned_emails_expires_at_idx ON public.banned_emails USING btree (expires_at);

--
-- Name: book_categories_category_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX book_categories_category_id_idx ON public.book_categories USING btree (category_id);

--
-- Name: book_likes_book_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX book_likes_book_id_idx ON public.book_likes USING btree (book_id);

--
-- Name: book_watches_book_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX book_watches_book_id_idx ON public.book_watches USING btree (book_id);

--
-- Name: books_available_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX books_available_idx ON public.books USING btree (available);

--
-- Name: books_owner_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX books_owner_id_idx ON public.books USING btree (owner_id);

--
-- Name: books_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX books_status_idx ON public.books USING btree (status);

--
-- Name: case_jurors_juror_id_assigned_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX case_jurors_juror_id_assigned_at_idx ON public.case_jurors USING btree (juror_id, assigned_at);

--
-- Name: categories_name_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX categories_name_key ON public.categories USING btree (name);

--
-- Name: categories_parent_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX categories_parent_id_idx ON public.categories USING btree (parent_id);

--
-- Name: categories_slug_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX categories_slug_key ON public.categories USING btree (slug);

--
-- Name: dsa_notices_status_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX dsa_notices_status_created_at_idx ON public.dsa_notices USING btree (status, created_at);

--
-- Name: jurors_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX jurors_status_idx ON public.jurors USING btree (status);

--
-- Name: library_picks_book_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX library_picks_book_id_idx ON public.library_picks USING btree (book_id);

--
-- Name: library_picks_user_id_position_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX library_picks_user_id_position_key ON public.library_picks USING btree (user_id, "position");

--
-- Name: library_reports_case_id_reporter_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX library_reports_case_id_reporter_id_key ON public.library_reports USING btree (case_id, reporter_id);

--
-- Name: library_reports_reporter_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX library_reports_reporter_id_created_at_idx ON public.library_reports USING btree (reporter_id, created_at);

--
-- Name: loan_messages_loan_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX loan_messages_loan_id_created_at_idx ON public.loan_messages USING btree (loan_id, created_at);

--
-- Name: loan_requests_book_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX loan_requests_book_id_idx ON public.loan_requests USING btree (book_id);

--
-- Name: loan_requests_lender_id_requested_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX loan_requests_lender_id_requested_at_idx ON public.loan_requests USING btree (lender_id, requested_at DESC);

--
-- Name: loan_requests_requester_id_requested_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX loan_requests_requester_id_requested_at_idx ON public.loan_requests USING btree (requester_id, requested_at DESC);

--
-- Name: loan_requests_status_deadline_pre_reminder_sent_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX loan_requests_status_deadline_pre_reminder_sent_at_idx ON public.loan_requests USING btree (status, deadline, pre_reminder_sent_at);

--
-- Name: loan_requests_status_deadline_reminder_sent_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX loan_requests_status_deadline_reminder_sent_at_idx ON public.loan_requests USING btree (status, deadline, reminder_sent_at);

--
-- Name: loan_requests_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX loan_requests_status_idx ON public.loan_requests USING btree (status);

--
-- Name: moderation_cases_status_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX moderation_cases_status_created_at_idx ON public.moderation_cases USING btree (status, created_at);

--
-- Name: moderation_cases_target_id_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX moderation_cases_target_id_status_idx ON public.moderation_cases USING btree (target_id, status);

--
-- Name: notifications_user_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX notifications_user_id_created_at_idx ON public.notifications USING btree (user_id, created_at DESC);

--
-- Name: organization_profiles_org_category_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX organization_profiles_org_category_idx ON public.organization_profiles USING btree (org_category);

--
-- Name: place_names_name_norm_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX place_names_name_norm_idx ON public.place_names USING btree (name_norm);

--
-- Name: place_names_name_norm_trgm; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX place_names_name_norm_trgm ON public.place_names USING gin (name_norm public.gin_trgm_ops);

--
-- Name: post_reactions_post_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX post_reactions_post_id_idx ON public.post_reactions USING btree (post_id);

--
-- Name: post_reports_post_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX post_reports_post_id_idx ON public.post_reports USING btree (post_id);

--
-- Name: posts_author_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts_author_id_created_at_idx ON public.posts USING btree (author_id, created_at DESC);

--
-- Name: posts_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX posts_created_at_idx ON public.posts USING btree (created_at DESC);

--
-- Name: reviews_reviewer_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reviews_reviewer_id_created_at_idx ON public.reviews USING btree (reviewer_id, created_at DESC);

--
-- Name: reviews_target_user_id_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX reviews_target_user_id_created_at_idx ON public.reviews USING btree (target_user_id, created_at DESC);

--
-- Name: reviews_target_user_id_reviewer_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX reviews_target_user_id_reviewer_id_key ON public.reviews USING btree (target_user_id, reviewer_id);

--
-- Name: session_expires_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_expires_at_idx ON public.session USING btree (expires_at);

--
-- Name: session_token_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX session_token_key ON public.session USING btree (token);

--
-- Name: session_user_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX session_user_id_idx ON public.session USING btree (user_id);

--
-- Name: user_active_months_month_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_active_months_month_idx ON public.user_active_months USING btree (month);

--
-- Name: user_follows_followed_id_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_follows_followed_id_idx ON public.user_follows USING btree (followed_id);

--
-- Name: user_warnings_appeal_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_warnings_appeal_at_idx ON public.user_warnings USING btree (appeal_at);

--
-- Name: user_warnings_case_id_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX user_warnings_case_id_key ON public.user_warnings USING btree (case_id);

--
-- Name: user_warnings_user_id_expires_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX user_warnings_user_id_expires_at_idx ON public.user_warnings USING btree (user_id, expires_at);

--
-- Name: users_account_type_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_account_type_idx ON public.users USING btree (account_type);

--
-- Name: users_deletion_due_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_deletion_due_at_idx ON public.users USING btree (deletion_due_at);

--
-- Name: users_email_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);

--
-- Name: users_location_gist; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_location_gist ON public.users USING gist (location);

--
-- Name: users_public_location_gist; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_public_location_gist ON public.users USING gist (public_location);

--
-- Name: users_status_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX users_status_idx ON public.users USING btree (status);

--
-- Name: users_username_key; Type: INDEX; Schema: public; Owner: -
--

CREATE UNIQUE INDEX users_username_key ON public.users USING btree (username);

--
-- Name: verification_expires_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX verification_expires_at_idx ON public.verification USING btree (expires_at);

--
-- Name: verification_identifier_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX verification_identifier_idx ON public.verification USING btree (identifier);

--
-- Name: users sync_user_location_trigger; Type: TRIGGER; Schema: public; Owner: -
--

CREATE TRIGGER sync_user_location_trigger BEFORE INSERT OR UPDATE OF lat, lng, city, account_type, location_precision ON public.users FOR EACH ROW EXECUTE FUNCTION public.sync_user_location_from_latlng();

--
-- Name: account account_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.account
    ADD CONSTRAINT account_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: book_categories book_categories_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_categories
    ADD CONSTRAINT book_categories_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: book_categories book_categories_category_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_categories
    ADD CONSTRAINT book_categories_category_id_fkey FOREIGN KEY (category_id) REFERENCES public.categories(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: book_likes book_likes_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_likes
    ADD CONSTRAINT book_likes_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: book_likes book_likes_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_likes
    ADD CONSTRAINT book_likes_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: book_view_days book_view_days_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_view_days
    ADD CONSTRAINT book_view_days_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: book_watches book_watches_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_watches
    ADD CONSTRAINT book_watches_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: book_watches book_watches_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.book_watches
    ADD CONSTRAINT book_watches_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: books books_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.books
    ADD CONSTRAINT books_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: case_jurors case_jurors_case_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.case_jurors
    ADD CONSTRAINT case_jurors_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.moderation_cases(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: case_jurors case_jurors_juror_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.case_jurors
    ADD CONSTRAINT case_jurors_juror_id_fkey FOREIGN KEY (juror_id) REFERENCES public.jurors(user_id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: catalog_download_days catalog_download_days_owner_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.catalog_download_days
    ADD CONSTRAINT catalog_download_days_owner_id_fkey FOREIGN KEY (owner_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: categories categories_parent_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_parent_id_fkey FOREIGN KEY (parent_id) REFERENCES public.categories(id) ON UPDATE CASCADE ON DELETE SET NULL;

--
-- Name: jurors jurors_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.jurors
    ADD CONSTRAINT jurors_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: library_picks library_picks_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_picks
    ADD CONSTRAINT library_picks_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: library_picks library_picks_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_picks
    ADD CONSTRAINT library_picks_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: library_reports library_reports_case_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_reports
    ADD CONSTRAINT library_reports_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.moderation_cases(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: library_reports library_reports_reporter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_reports
    ADD CONSTRAINT library_reports_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: library_story_views library_story_views_library_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_story_views
    ADD CONSTRAINT library_story_views_library_id_fkey FOREIGN KEY (library_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: library_story_views library_story_views_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.library_story_views
    ADD CONSTRAINT library_story_views_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: loan_messages loan_messages_loan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loan_messages
    ADD CONSTRAINT loan_messages_loan_id_fkey FOREIGN KEY (loan_id) REFERENCES public.loan_requests(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: loan_messages loan_messages_sender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loan_messages
    ADD CONSTRAINT loan_messages_sender_id_fkey FOREIGN KEY (sender_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: loan_requests loan_requests_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loan_requests
    ADD CONSTRAINT loan_requests_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: loan_requests loan_requests_lender_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loan_requests
    ADD CONSTRAINT loan_requests_lender_id_fkey FOREIGN KEY (lender_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: loan_requests loan_requests_requester_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.loan_requests
    ADD CONSTRAINT loan_requests_requester_id_fkey FOREIGN KEY (requester_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: moderation_cases moderation_cases_target_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.moderation_cases
    ADD CONSTRAINT moderation_cases_target_id_fkey FOREIGN KEY (target_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: notifications notifications_actor_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_actor_id_fkey FOREIGN KEY (actor_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: notifications notifications_book_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_book_id_fkey FOREIGN KEY (book_id) REFERENCES public.books(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: notifications notifications_loan_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_loan_id_fkey FOREIGN KEY (loan_id) REFERENCES public.loan_requests(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: notifications notifications_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: organization_profiles organization_profiles_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.organization_profiles
    ADD CONSTRAINT organization_profiles_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: place_names place_names_place_code_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.place_names
    ADD CONSTRAINT place_names_place_code_fkey FOREIGN KEY (place_code) REFERENCES public.places(code) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: post_reactions post_reactions_post_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_reactions
    ADD CONSTRAINT post_reactions_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.posts(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: post_reactions post_reactions_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_reactions
    ADD CONSTRAINT post_reactions_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: post_reports post_reports_post_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_reports
    ADD CONSTRAINT post_reports_post_id_fkey FOREIGN KEY (post_id) REFERENCES public.posts(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: post_reports post_reports_reporter_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.post_reports
    ADD CONSTRAINT post_reports_reporter_id_fkey FOREIGN KEY (reporter_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: posts posts_author_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.posts
    ADD CONSTRAINT posts_author_id_fkey FOREIGN KEY (author_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: reviews reviews_reviewer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_reviewer_id_fkey FOREIGN KEY (reviewer_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: reviews reviews_target_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.reviews
    ADD CONSTRAINT reviews_target_user_id_fkey FOREIGN KEY (target_user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: session session_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.session
    ADD CONSTRAINT session_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: user_active_months user_active_months_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_active_months
    ADD CONSTRAINT user_active_months_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: user_follows user_follows_followed_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_follows
    ADD CONSTRAINT user_follows_followed_id_fkey FOREIGN KEY (followed_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: user_follows user_follows_follower_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_follows
    ADD CONSTRAINT user_follows_follower_id_fkey FOREIGN KEY (follower_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: user_preferences user_preferences_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_preferences
    ADD CONSTRAINT user_preferences_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: user_warnings user_warnings_case_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_warnings
    ADD CONSTRAINT user_warnings_case_id_fkey FOREIGN KEY (case_id) REFERENCES public.moderation_cases(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- Name: user_warnings user_warnings_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.user_warnings
    ADD CONSTRAINT user_warnings_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;

--
-- PostgreSQL database dump complete
--
