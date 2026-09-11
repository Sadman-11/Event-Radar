export type EventFormat = 'in_person' | 'virtual' | 'hybrid';
export type EventStatus = 'draft' | 'published' | 'cancelled' | 'archived';
export type EventPricing = 'free' | 'paid';
export type SourceType = 'scraper' | 'rss' | 'ical' | 'webhook' | 'manual';
export type SourceHealthStatus = 'healthy' | 'degraded' | 'failed';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected' | 'merged';

export interface Organizer {
  id: string;
  slug: string;
  name: string;
  website?: string;
  twitter_handle?: string;
  github_handle?: string;
  logo_url?: string;
  is_verified: boolean;
}

export interface Category {
  id: string;
  slug: string;
  name: string;
  description?: string;
}

export interface Tag {
  id: string;
  slug: string;
  name: string;
}

export interface Location {
  id: string;
  venue_name?: string;
  address_street?: string;
  city: string;
  state_province?: string;
  postal_code?: string;
  country: string;
  country_code: string;
  latitude?: number;
  longitude?: number;
  raw_location_string?: string;
}

export interface Event {
  id: string;
  slug: string;
  title: string;
  description: string;
  start_time_utc: string; // ISO-8601
  end_time_utc: string;   // ISO-8601
  timezone: string;
  format: EventFormat;
  pricing: EventPricing;
  price_min_cents?: number;
  price_max_cents?: number;
  currency: string;
  is_free: boolean;
  website_url: string;
  registration_url?: string;
  banner_image_url?: string;
  status: EventStatus;
  is_featured: boolean;
  organizer?: Organizer;
  category?: Category;
  location?: Location;
  tags: Tag[];
  canonical_source_id?: string;
  created_at: string;
  updated_at: string;
}

export interface IngestionSource {
  id: string;
  slug: string;
  name: string;
  type: SourceType;
  url?: string;
  is_active: boolean;
  health_status: SourceHealthStatus;
  last_run_at?: string;
  last_success_at?: string;
  error_rate_24h: number;
  events_ingested_last_run: number;
  hours_since_last_new_event: number;
}

export interface EventSubmission {
  id: string;
  raw_payload: {
    title: string;
    description: string;
    start_time_utc: string;
    end_time_utc: string;
    timezone: string;
    format: EventFormat;
    pricing: EventPricing;
    website_url: string;
    venue_name?: string;
    city?: string;
    country_code?: string;
    tags: string[];
    category: string;
    banner_image_url?: string;
  };
  submitter_email: string;
  submitter_ip: string;
  status: SubmissionStatus;
  rejection_reason?: string;
  dedup_confidence?: number;
  suggested_event?: Partial<Event>;
  created_at: string;
}

export interface DedupCandidate {
  confidence_score: number;
  title_sim: number;
  date_sim: number;
  loc_sim: number;
  action: 'auto_merge' | 'manual_triage' | 'distinct';
  matched_event?: Event;
}

export interface AuditLogEntry {
  id: string;
  event_id: string;
  action: 'CREATE' | 'UPDATE' | 'DELETE' | 'MERGE' | 'REVERT';
  changed_by: string;
  diff_json: Record<string, { old: unknown; new: unknown }>;
  snapshot_json: Event;
  created_at: string;
}
