import { Event, EventSubmission, IngestionSource, AuditLogEntry } from '@/types/event';
import { SEED_EVENTS, SEED_SOURCES, SEED_SUBMISSIONS } from './seed-events';
import { computeTitleSimilarity } from '../dedup/algorithm';

export interface EventFilterParams {
  format?: string;
  category?: string;
  priority?: string;
  tags?: string[];
  date_start?: string;
  date_end?: string;
  is_free?: boolean;
  q?: string;
  limit?: number;
  cursor?: string;
  show_ended?: boolean;
}

// Storage Keys (v5 with empty seed data)
const STORAGE_KEYS = {
  EVENTS: 'eventradar_events_v5',
  SUBMISSIONS: 'eventradar_submissions_v5',
  SOURCES: 'eventradar_sources_v5',
  AUDIT: 'eventradar_audit_v5',
  BOOKMARKS: 'eventradar_bookmarks_v5',
};

function loadStorage<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const item = localStorage.getItem(key);
    if (!item) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(item);
  } catch (err) {
    console.error(`Failed to load ${key} from storage:`, err);
    return fallback;
  }
}

function saveStorage<T>(key: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.error(`Failed to save ${key} to storage:`, err);
  }
}

// Working copies
let memoryEvents: Event[] = [...SEED_EVENTS];
let memorySubmissions: EventSubmission[] = [...SEED_SUBMISSIONS];
let memorySources: IngestionSource[] = [...SEED_SOURCES];
let memoryAuditLog: AuditLogEntry[] = [];
let memoryBookmarks: Set<string> = new Set();
let isInitialized = false;

function ensureInitialized() {
  if (typeof window !== 'undefined' && !isInitialized) {
    // Clear out legacy v4 cached seed data if present
    ['eventradar_events_v4', 'eventradar_submissions_v4', 'eventradar_sources_v4'].forEach((oldKey) => {
      try {
        localStorage.removeItem(oldKey);
      } catch {
        // Ignore
      }
    });

    memoryEvents = loadStorage(STORAGE_KEYS.EVENTS, [...SEED_EVENTS]);
    memorySubmissions = loadStorage(STORAGE_KEYS.SUBMISSIONS, [...SEED_SUBMISSIONS]);
    memorySources = loadStorage(STORAGE_KEYS.SOURCES, [...SEED_SOURCES]);
    memoryAuditLog = loadStorage(STORAGE_KEYS.AUDIT, []);
    const savedBookmarks = loadStorage<string[]>(STORAGE_KEYS.BOOKMARKS, []);
    memoryBookmarks = new Set(savedBookmarks);
    isInitialized = true;
  }
}

export const EventRepository = {
  async getEvents(params: EventFilterParams = {}): Promise<{
    events: Event[];
    has_more: boolean;
    next_cursor?: string;
  }> {
    ensureInitialized();
    let result = memoryEvents.filter((e) => e.status === 'published');

    // Hide ended events by default
    if (!params.show_ended) {
      const nowMs = Date.now();
      result = result.filter((e) => {
        const endMs = e.end_time_utc
          ? new Date(e.end_time_utc).getTime()
          : new Date(e.start_time_utc).getTime() + 4 * 3600 * 1000;
        return endMs >= nowMs;
      });
    }

    // Priority / Featured Filter
    if (params.priority === 'featured') {
      result = result.filter((e) => e.is_featured);
    }

    // Format Filter
    if (params.format && params.format !== 'all') {
      result = result.filter((e) => e.format === params.format);
    }

    // Pricing Filter
    if (params.is_free !== undefined && params.is_free) {
      result = result.filter((e) => e.is_free);
    }

    // Category Filter
    if (params.category && params.category !== 'all') {
      result = result.filter((e) => e.category?.slug === params.category);
    }

    // Tag Filter
    if (params.tags && params.tags.length > 0) {
      result = result.filter((e) =>
        e.tags.some((t) => params.tags!.includes(t.slug))
      );
    }

    // Date Horizon Filter
    if (params.date_start) {
      const startMs = new Date(params.date_start).getTime();
      result = result.filter((e) => new Date(e.start_time_utc).getTime() >= startMs);
    }
    if (params.date_end) {
      const endMs = new Date(params.date_end).getTime();
      result = result.filter((e) => new Date(e.start_time_utc).getTime() <= endMs);
    }

    // Search Query Filter (Fuzzy Trigram + Substring)
    if (params.q && params.q.trim()) {
      const query = params.q.trim().toLowerCase();
      result = result.filter((e) => {
        const titleMatch = e.title.toLowerCase().includes(query);
        const descMatch = e.description.toLowerCase().includes(query);
        const orgMatch = e.organizer?.name.toLowerCase().includes(query) ?? false;
        const venueMatch = e.location?.venue_name?.toLowerCase().includes(query) ?? false;
        const cityMatch = e.location?.city.toLowerCase().includes(query) ?? false;
        const tagMatch = e.tags.some((t) => t.name.toLowerCase().includes(query));

        if (titleMatch || descMatch || orgMatch || venueMatch || cityMatch || tagMatch) {
          return true;
        }

        return computeTitleSimilarity(query, e.title) > 0.25;
      });
    }

    // Chronological order: upcoming events first
    result.sort((a, b) => new Date(a.start_time_utc).getTime() - new Date(b.start_time_utc).getTime());

    const limit = params.limit || 50;
    const paginated = result.slice(0, limit);
    const hasMore = result.length > limit;

    return {
      events: paginated,
      has_more: hasMore,
      next_cursor: hasMore ? paginated[paginated.length - 1].id : undefined,
    };
  },

  async getEventById(idOrSlug: string): Promise<Event | null> {
    ensureInitialized();
    return memoryEvents.find((e) => e.id === idOrSlug || e.slug === idOrSlug) || null;
  },

  async toggleBookmark(eventId: string): Promise<boolean> {
    ensureInitialized();
    let isNowSaved = false;
    if (memoryBookmarks.has(eventId)) {
      memoryBookmarks.delete(eventId);
      isNowSaved = false;
    } else {
      memoryBookmarks.add(eventId);
      isNowSaved = true;
    }
    saveStorage(STORAGE_KEYS.BOOKMARKS, Array.from(memoryBookmarks));
    return isNowSaved;
  },

  async getBookmarkedIds(): Promise<string[]> {
    ensureInitialized();
    return Array.from(memoryBookmarks);
  },

  async createSubmission(payload: EventSubmission['raw_payload'], submitterEmail: string): Promise<EventSubmission> {
    ensureInitialized();
    const newSubmission: EventSubmission = {
      id: `sub-${Date.now()}`,
      raw_payload: payload,
      submitter_email: submitterEmail,
      submitter_ip: '127.0.0.1',
      status: 'pending',
      dedup_confidence: 0.05,
      created_at: new Date().toISOString(),
    };
    memorySubmissions.unshift(newSubmission);
    saveStorage(STORAGE_KEYS.SUBMISSIONS, memorySubmissions);
    return newSubmission;
  },

  async getSubmissions(): Promise<EventSubmission[]> {
    ensureInitialized();
    return memorySubmissions;
  },

  async updateSubmission(
    submissionId: string,
    updates: Partial<EventSubmission['raw_payload']>
  ): Promise<EventSubmission | null> {
    ensureInitialized();
    const subIndex = memorySubmissions.findIndex((s) => s.id === submissionId);
    if (subIndex === -1) return null;

    memorySubmissions[subIndex] = {
      ...memorySubmissions[subIndex],
      raw_payload: {
        ...memorySubmissions[subIndex].raw_payload,
        ...updates,
      },
    };

    saveStorage(STORAGE_KEYS.SUBMISSIONS, memorySubmissions);
    return memorySubmissions[subIndex];
  },

  async approveSubmission(submissionId: string): Promise<Event | null> {
    ensureInitialized();
    const subIndex = memorySubmissions.findIndex((s) => s.id === submissionId);
    if (subIndex === -1) return null;

    const sub = memorySubmissions[subIndex];
    sub.status = 'approved';

    const categorySlug = sub.raw_payload.category || 'exams';
    const categoryName =
      categorySlug === 'exams'
        ? 'Exams & Quizzes'
        : categorySlug === 'hackathons'
        ? 'Hackathons'
        : categorySlug === 'meetups'
        ? 'Local Meetups'
        : categorySlug === 'conferences'
        ? 'Conferences'
        : 'Events';

    const newEvent: Event = {
      id: `evt-${Date.now()}`,
      slug: sub.raw_payload.title.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-'),
      title: sub.raw_payload.title,
      description: sub.raw_payload.description,
      start_time_utc: sub.raw_payload.start_time_utc,
      end_time_utc: sub.raw_payload.end_time_utc || sub.raw_payload.start_time_utc,
      timezone: sub.raw_payload.timezone || 'Asia/Dhaka',
      format: sub.raw_payload.format,
      pricing: sub.raw_payload.pricing,
      currency: 'BDT',
      is_free: sub.raw_payload.pricing === 'free',
      website_url: sub.raw_payload.website_url || 'https://northsouth.edu',
      banner_image_url: sub.raw_payload.banner_image_url,
      status: 'published',
      is_featured: false,
      category: {
        id: `cat-${categorySlug}`,
        slug: categorySlug,
        name: categoryName,
      },
      location: sub.raw_payload.city || sub.raw_payload.venue_name
        ? {
            id: `loc-${Date.now()}`,
            city: sub.raw_payload.city || 'Dhaka',
            venue_name: sub.raw_payload.venue_name || 'Dhaka, Bangladesh',
            country: 'Bangladesh',
            country_code: sub.raw_payload.country_code || 'BD',
          }
        : undefined,
      tags: (sub.raw_payload.tags || []).map((t, idx) => ({ id: `t-${idx}`, slug: t, name: t })),
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    memoryEvents.unshift(newEvent);

    // Record audit log
    const auditEntry: AuditLogEntry = {
      id: `aud-${Date.now()}`,
      event_id: newEvent.id,
      action: 'CREATE',
      changed_by: 'admin@eventradar.dev',
      diff_json: { status: { old: 'pending', new: 'published' } },
      snapshot_json: newEvent,
      created_at: new Date().toISOString(),
    };
    memoryAuditLog.unshift(auditEntry);

    saveStorage(STORAGE_KEYS.SUBMISSIONS, memorySubmissions);
    saveStorage(STORAGE_KEYS.EVENTS, memoryEvents);
    saveStorage(STORAGE_KEYS.AUDIT, memoryAuditLog);

    return newEvent;
  },

  async rejectSubmission(submissionId: string, reason?: string): Promise<boolean> {
    ensureInitialized();
    const sub = memorySubmissions.find((s) => s.id === submissionId);
    if (!sub) return false;
    sub.status = 'rejected';
    sub.rejection_reason = reason || 'Declined by moderator';

    saveStorage(STORAGE_KEYS.SUBMISSIONS, memorySubmissions);
    return true;
  },

  async addEvent(eventData: Partial<Event>): Promise<Event> {
    ensureInitialized();
    const title = eventData.title || 'Untitled Event';
    const newEvent: Event = {
      id: `evt-${Date.now()}`,
      slug: title.toLowerCase().replace(/[^\w\s-]/g, '').replace(/\s+/g, '-'),
      title,
      description: eventData.description || '',
      start_time_utc: eventData.start_time_utc || new Date().toISOString(),
      end_time_utc: eventData.end_time_utc || eventData.start_time_utc || new Date().toISOString(),
      timezone: eventData.timezone || 'Asia/Dhaka',
      format: eventData.format || 'in_person',
      pricing: eventData.pricing || 'free',
      currency: eventData.currency || 'BDT',
      is_free: eventData.is_free ?? true,
      website_url: eventData.website_url || '',
      banner_image_url: eventData.banner_image_url,
      status: 'published',
      is_featured: eventData.is_featured ?? false,
      organizer: eventData.organizer,
      category: eventData.category || { id: 'cat-exams', slug: 'exams', name: 'Exams & Quizzes' },
      location: eventData.location || {
        id: `loc-${Date.now()}`,
        city: 'Dhaka',
        country: 'Bangladesh',
        country_code: 'BD',
      },
      tags: eventData.tags || [],
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    memoryEvents.unshift(newEvent);

    memoryAuditLog.unshift({
      id: `aud-${Date.now()}`,
      event_id: newEvent.id,
      action: 'CREATE',
      changed_by: 'admin@eventradar.dev',
      diff_json: { action: { old: null, new: 'Direct admin creation' } },
      snapshot_json: newEvent,
      created_at: new Date().toISOString(),
    });

    saveStorage(STORAGE_KEYS.EVENTS, memoryEvents);
    saveStorage(STORAGE_KEYS.AUDIT, memoryAuditLog);

    return newEvent;
  },

  async updateEvent(eventId: string, updates: Partial<Event>): Promise<Event | null> {
    ensureInitialized();
    const eventIndex = memoryEvents.findIndex((e) => e.id === eventId);
    if (eventIndex === -1) return null;

    const prevSnapshot = { ...memoryEvents[eventIndex] };
    memoryEvents[eventIndex] = {
      ...memoryEvents[eventIndex],
      ...updates,
      updated_at: new Date().toISOString(),
    };

    memoryAuditLog.unshift({
      id: `aud-${Date.now()}`,
      event_id: eventId,
      action: 'UPDATE',
      changed_by: 'admin@eventradar.dev',
      diff_json: { updates: { old: prevSnapshot, new: updates } } as Record<string, { old: unknown; new: unknown }>,
      snapshot_json: memoryEvents[eventIndex],
      created_at: new Date().toISOString(),
    });

    saveStorage(STORAGE_KEYS.EVENTS, memoryEvents);
    saveStorage(STORAGE_KEYS.AUDIT, memoryAuditLog);

    return memoryEvents[eventIndex];
  },

  async deleteEvent(eventId: string): Promise<boolean> {
    ensureInitialized();
    const eventIndex = memoryEvents.findIndex((e) => e.id === eventId);
    if (eventIndex === -1) return false;

    memoryEvents.splice(eventIndex, 1);
    saveStorage(STORAGE_KEYS.EVENTS, memoryEvents);
    return true;
  },

  async mergeEvents(
    canonicalId: string,
    candidateId: string,
    fieldSelections: Record<string, 'canonical' | 'candidate'>
  ): Promise<Event | null> {
    ensureInitialized();
    const canonical = memoryEvents.find((e) => e.id === canonicalId);
    const candidate =
      memoryEvents.find((e) => e.id === candidateId) ||
      (memorySubmissions.find((s) => s.id === candidateId)?.suggested_event as Event);

    if (!canonical || !candidate) return null;

    const prevSnapshot = { ...canonical };

    if (fieldSelections.title === 'candidate' && candidate.title) canonical.title = candidate.title;
    if (fieldSelections.description === 'candidate' && candidate.description) canonical.description = candidate.description;
    if (fieldSelections.banner_image_url === 'candidate' && candidate.banner_image_url) canonical.banner_image_url = candidate.banner_image_url;

    canonical.updated_at = new Date().toISOString();

    const targetCandidate = memoryEvents.find((e) => e.id === candidateId);
    if (targetCandidate) targetCandidate.status = 'archived';

    const sub = memorySubmissions.find((s) => s.id === candidateId);
    if (sub) sub.status = 'merged';

    memoryAuditLog.unshift({
      id: `aud-${Date.now()}`,
      event_id: canonical.id,
      action: 'MERGE',
      changed_by: 'admin@eventradar.dev',
      diff_json: { merged_from: { old: null, new: candidateId } },
      snapshot_json: prevSnapshot,
      created_at: new Date().toISOString(),
    });

    saveStorage(STORAGE_KEYS.EVENTS, memoryEvents);
    saveStorage(STORAGE_KEYS.SUBMISSIONS, memorySubmissions);
    saveStorage(STORAGE_KEYS.AUDIT, memoryAuditLog);

    return canonical;
  },

  async getSources(): Promise<IngestionSource[]> {
    ensureInitialized();
    return memorySources;
  },

  async addSource(payload: {
    name: string;
    type: 'scraper' | 'rss' | 'ical' | 'webhook' | 'manual';
    url?: string;
  }): Promise<IngestionSource> {
    ensureInitialized();
    const cleanSlug = payload.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || 'source';

    const newSource: IngestionSource = {
      id: `src-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      slug: `${cleanSlug}-${Date.now().toString().slice(-4)}`,
      name: payload.name,
      type: payload.type,
      url: payload.url || undefined,
      is_active: true,
      health_status: 'healthy',
      last_run_at: new Date().toISOString(),
      last_success_at: new Date().toISOString(),
      error_rate_24h: 0.0,
      events_ingested_last_run: 0,
      hours_since_last_new_event: 0,
    };

    memorySources = [newSource, ...memorySources];
    saveStorage(STORAGE_KEYS.SOURCES, memorySources);
    return newSource;
  },

  async deleteSource(sourceId: string): Promise<boolean> {
    ensureInitialized();
    const prevCount = memorySources.length;
    memorySources = memorySources.filter((s) => s.id !== sourceId);
    if (memorySources.length !== prevCount) {
      saveStorage(STORAGE_KEYS.SOURCES, memorySources);
      return true;
    }
    return false;
  },

  async toggleSource(sourceId: string): Promise<IngestionSource | null> {
    ensureInitialized();
    const src = memorySources.find((s) => s.id === sourceId);
    if (!src) return null;
    src.is_active = !src.is_active;
    saveStorage(STORAGE_KEYS.SOURCES, memorySources);
    return src;
  },

  async syncSource(sourceId: string): Promise<IngestionSource | null> {
    ensureInitialized();
    const src = memorySources.find((s) => s.id === sourceId);
    if (!src) return null;
    src.last_run_at = new Date().toISOString();
    src.last_success_at = new Date().toISOString();
    src.health_status = 'healthy';
    saveStorage(STORAGE_KEYS.SOURCES, memorySources);
    return src;
  },

  async getAuditLog(eventId?: string): Promise<AuditLogEntry[]> {
    ensureInitialized();
    return eventId ? memoryAuditLog.filter((a) => a.event_id === eventId) : memoryAuditLog;
  },

  async revertAuditLog(auditId: string): Promise<Event | null> {
    ensureInitialized();
    const log = memoryAuditLog.find((a) => a.id === auditId);
    if (!log) return null;

    const eventIndex = memoryEvents.findIndex((e) => e.id === log.event_id);
    if (eventIndex === -1) return null;

    memoryEvents[eventIndex] = { ...log.snapshot_json, updated_at: new Date().toISOString() };
    saveStorage(STORAGE_KEYS.EVENTS, memoryEvents);
    return memoryEvents[eventIndex];
  },

  clearAllData(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.EVENTS);
      localStorage.removeItem(STORAGE_KEYS.SUBMISSIONS);
      localStorage.removeItem(STORAGE_KEYS.SOURCES);
      localStorage.removeItem(STORAGE_KEYS.AUDIT);
    }
    memoryEvents = [];
    memorySubmissions = [];
    memorySources = [];
    memoryAuditLog = [];
    isInitialized = false;
    ensureInitialized();
  },

  resetToSeeds(): void {
    if (typeof window !== 'undefined') {
      localStorage.removeItem(STORAGE_KEYS.EVENTS);
      localStorage.removeItem(STORAGE_KEYS.SUBMISSIONS);
      localStorage.removeItem(STORAGE_KEYS.AUDIT);
    }
    memoryEvents = [...SEED_EVENTS];
    memorySubmissions = [...SEED_SUBMISSIONS];
    memoryAuditLog = [];
    isInitialized = false;
    ensureInitialized();
  },
};
