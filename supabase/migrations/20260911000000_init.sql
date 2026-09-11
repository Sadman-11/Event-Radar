-- ============================================================================
-- EVENTRADAR: SUPABASE POSTGRESQL 16 INITIAL SCHEMA
-- Run this in your Supabase Project -> SQL Editor
-- ============================================================================

-- EXTENSIONS & CUSTOM TYPES
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";
CREATE EXTENSION IF NOT EXISTS "postgis";
CREATE EXTENSION IF NOT EXISTS "btree_gist";

DO $$ BEGIN
    CREATE TYPE event_format AS ENUM ('in_person', 'virtual', 'hybrid');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE event_status AS ENUM ('draft', 'published', 'cancelled', 'archived');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE event_pricing AS ENUM ('free', 'paid');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE source_type AS ENUM ('scraper', 'rss', 'ical', 'webhook', 'manual');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE source_health_status AS ENUM ('healthy', 'degraded', 'failed');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE submission_status AS ENUM ('pending', 'approved', 'rejected', 'merged');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

DO $$ BEGIN
    CREATE TYPE audit_action_type AS ENUM ('CREATE', 'UPDATE', 'DELETE', 'MERGE', 'REVERT');
EXCEPTION
    WHEN duplicate_object THEN null;
END $$;

-- 1. SOURCES TABLE
CREATE TABLE IF NOT EXISTS sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(128) NOT NULL,
    type source_type NOT NULL,
    url TEXT,
    config JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT true,
    health_status source_health_status NOT NULL DEFAULT 'healthy',
    last_run_at TIMESTAMPTZ,
    last_success_at TIMESTAMPTZ,
    error_rate_24h NUMERIC(5, 2) NOT NULL DEFAULT 0.00,
    events_ingested_last_run INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. ORGANIZERS TABLE
CREATE TABLE IF NOT EXISTS organizers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(128) NOT NULL UNIQUE,
    name VARCHAR(255) NOT NULL,
    website TEXT,
    twitter_handle VARCHAR(64),
    github_handle VARCHAR(64),
    logo_url TEXT,
    is_verified BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. CATEGORIES TABLE
CREATE TABLE IF NOT EXISTS categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(64) NOT NULL,
    description TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. LOCATIONS TABLE (Normalized Geocoded Venues)
CREATE TABLE IF NOT EXISTS locations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    venue_name VARCHAR(255),
    address_street TEXT,
    city VARCHAR(128) NOT NULL,
    state_province VARCHAR(128),
    postal_code VARCHAR(32),
    country VARCHAR(64) NOT NULL,
    country_code CHAR(2) NOT NULL,
    coordinates geometry(Point, 4326),
    raw_location_string TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 5. EVENTS TABLE
CREATE TABLE IF NOT EXISTS events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(255) NOT NULL UNIQUE,
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    start_time_utc TIMESTAMPTZ NOT NULL,
    end_time_utc TIMESTAMPTZ NOT NULL,
    timezone VARCHAR(64) NOT NULL DEFAULT 'UTC',
    format event_format NOT NULL DEFAULT 'in_person',
    pricing event_pricing NOT NULL DEFAULT 'free',
    price_min_cents INT DEFAULT 0,
    price_max_cents INT DEFAULT 0,
    currency CHAR(3) DEFAULT 'USD',
    is_free BOOLEAN GENERATED ALWAYS AS (pricing = 'free' OR (price_min_cents = 0 AND price_max_cents = 0)) STORED,
    website_url TEXT NOT NULL,
    registration_url TEXT,
    banner_image_url TEXT,
    status event_status NOT NULL DEFAULT 'published',
    is_featured BOOLEAN NOT NULL DEFAULT false,
    
    organizer_id UUID REFERENCES organizers(id) ON DELETE SET NULL,
    category_id UUID REFERENCES categories(id) ON DELETE RESTRICT,
    location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
    canonical_source_id UUID REFERENCES sources(id) ON DELETE SET NULL,

    tsv tsvector GENERATED ALWAYS AS (
        setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
        setweight(to_tsvector('english', coalesce(description, '')), 'B')
    ) STORED,

    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT chk_event_times CHECK (end_time_utc >= start_time_utc)
);

-- 6. TAGS & EVENT_TAGS TABLE
CREATE TABLE IF NOT EXISTS tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(64) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS event_tags (
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    tag_id UUID NOT NULL REFERENCES tags(id) ON DELETE CASCADE,
    PRIMARY KEY (event_id, tag_id)
);

-- 7. SOURCE_EVENTS (Provenance Tracking & Deduplication Linkages)
CREATE TABLE IF NOT EXISTS source_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    source_id UUID NOT NULL REFERENCES sources(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    external_id VARCHAR(255) NOT NULL,
    raw_payload JSONB NOT NULL,
    payload_hash CHAR(64) NOT NULL,
    ingested_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (source_id, external_id)
);

-- 8. SUBMISSIONS (Community Pre-Moderation Queue)
CREATE TABLE IF NOT EXISTS submissions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    raw_payload JSONB NOT NULL,
    submitter_email VARCHAR(255) NOT NULL,
    submitter_ip INET NOT NULL,
    status submission_status NOT NULL DEFAULT 'pending',
    rejection_reason TEXT,
    suggested_event_id UUID REFERENCES events(id) ON DELETE SET NULL,
    dedup_confidence NUMERIC(4, 3),
    reviewed_by VARCHAR(128),
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 9. SAVED_EVENTS (Bookmarks)
CREATE TABLE IF NOT EXISTS saved_events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    event_id UUID NOT NULL REFERENCES events(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_user_event UNIQUE (user_id, event_id)
);

-- 10. DEDUP_CLUSTERS & CANDIDATES
CREATE TABLE IF NOT EXISTS dedup_clusters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    status VARCHAR(32) NOT NULL DEFAULT 'pending',
    confidence_score NUMERIC(4, 3) NOT NULL,
    primary_event_id UUID REFERENCES events(id) ON DELETE CASCADE,
    candidate_event_id UUID REFERENCES events(id) ON DELETE CASCADE,
    signals JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMPTZ,
    resolved_by VARCHAR(128)
);

-- 11. EVENT_AUDIT_LOG
CREATE TABLE IF NOT EXISTS event_audit_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL,
    action audit_action_type NOT NULL,
    changed_by VARCHAR(128) NOT NULL,
    diff_json JSONB NOT NULL,
    snapshot_json JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 12. SLUG REDIRECTS FOR MERGED EVENTS
CREATE TABLE IF NOT EXISTS event_slug_redirects (
    old_slug VARCHAR(255) PRIMARY KEY,
    new_slug VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ROW LEVEL SECURITY (RLS)
ALTER TABLE events ENABLE ROW LEVEL SECURITY;
ALTER TABLE saved_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE event_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE dedup_clusters ENABLE ROW LEVEL SECURITY;
ALTER TABLE sources ENABLE ROW LEVEL SECURITY;

-- INDEXES
CREATE INDEX IF NOT EXISTS idx_events_filter_composite ON events (status, start_time_utc ASC, format, is_free);
CREATE INDEX IF NOT EXISTS idx_locations_coordinates_gist ON locations USING GIST (coordinates);
CREATE INDEX IF NOT EXISTS idx_events_title_trgm ON events USING GIN (title gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_organizers_name_trgm ON organizers USING GIN (name gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_events_tsv ON events USING GIN (tsv);
CREATE INDEX IF NOT EXISTS idx_events_organizer_id ON events (organizer_id);
CREATE INDEX IF NOT EXISTS idx_events_category_id ON events (category_id);
CREATE INDEX IF NOT EXISTS idx_events_location_id ON events (location_id);
CREATE INDEX IF NOT EXISTS idx_event_tags_tag_id ON event_tags (tag_id);
CREATE INDEX IF NOT EXISTS idx_source_events_event_id ON source_events (event_id);
CREATE INDEX IF NOT EXISTS idx_saved_events_user_id ON saved_events (user_id);
CREATE INDEX IF NOT EXISTS idx_dedup_clusters_status ON dedup_clusters (status) WHERE status = 'pending';
