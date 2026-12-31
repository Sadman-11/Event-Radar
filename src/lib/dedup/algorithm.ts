export interface EventComparisonTarget {
  title: string;
  start_time_utc: string; // ISO-8601
  format: 'in_person' | 'virtual' | 'hybrid';
  latitude?: number;
  longitude?: number;
  city?: string;
  country?: string;
  venue_name?: string;
}

const STOP_WORDS = new Set([
  'conference', 'hackathon', 'meetup', 'annual', '2025', '2026', '2027', 'v1', 'summit', 'dev'
]);

export function extractTrigrams(input: string): Set<string> {
  const normalized = input
    .toLowerCase()
    .normalize('NFC')
    // Letters of every script. With only Latin ones kept, any two Bangla titles looked the same.
    .replace(/[^\p{L}\p{M}\p{N}\s]/gu, '')
    .split(/\s+/)
    .filter((w) => !STOP_WORDS.has(w) && w.length > 0)
    .join(' ');

  const trigrams = new Set<string>();
  if (normalized.length < 3) {
    if (normalized.length > 0) trigrams.add(normalized);
    return trigrams;
  }

  for (let i = 0; i <= normalized.length - 3; i++) {
    trigrams.add(normalized.slice(i, i + 3));
  }
  return trigrams;
}

export function computeTitleSimilarity(titleA: string, titleB: string): number {
  const triA = extractTrigrams(titleA);
  const triB = extractTrigrams(titleB);

  if (triA.size === 0 && triB.size === 0) return 1.0;
  if (triA.size === 0 || triB.size === 0) return 0.0;

  let intersectionCount = 0;
  triA.forEach((item) => {
    if (triB.has(item)) intersectionCount++;
  });

  const unionCount = triA.size + triB.size - intersectionCount;
  return unionCount === 0 ? 0.0 : intersectionCount / unionCount;
}

export function computeTemporalSimilarity(dateA: string, dateB: string): number {
  const tA = new Date(dateA).getTime();
  const tB = new Date(dateB).getTime();
  if (isNaN(tA) || isNaN(tB)) return 0.0;

  const deltaHours = Math.abs(tA - tB) / (1000 * 60 * 60);

  if (deltaHours === 0) return 1.0;
  if (deltaHours <= 12) {
    return Math.max(0, 1.0 - deltaHours / 24);
  }
  if (deltaHours <= 48) {
    return Math.max(0, 0.5 * (1.0 - (deltaHours - 12) / 36));
  }
  return 0.0;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function computeLocationSimilarity(
  a: EventComparisonTarget,
  b: EventComparisonTarget
): number {
  if (a.format === 'virtual' && b.format === 'virtual') {
    return 1.0;
  }
  if (
    (a.format === 'virtual' && b.format === 'in_person') ||
    (a.format === 'in_person' && b.format === 'virtual')
  ) {
    return 0.1;
  }
  if (a.format === 'hybrid' || b.format === 'hybrid') {
    return 0.8;
  }

  // Both in-person with coordinates
  if (
    a.latitude !== undefined &&
    a.longitude !== undefined &&
    b.latitude !== undefined &&
    b.longitude !== undefined
  ) {
    const d = haversineKm(a.latitude, a.longitude, b.latitude, b.longitude);
    if (d <= 0.5) return 1.0;
    if (d <= 10.0) return Math.max(0, 1.0 - d / 20);
    if (d <= 50.0) return Math.max(0, 0.5 - (d - 10) / 80);
    return 0.0;
  }

  // Fallback to text similarity on city + country + venue
  const strA = `${a.city || ''} ${a.country || ''} ${a.venue_name || ''}`.trim().toLowerCase();
  const strB = `${b.city || ''} ${b.country || ''} ${b.venue_name || ''}`.trim().toLowerCase();
  if (!strA || !strB) return 0.5;

  return computeTitleSimilarity(strA, strB);
}

export interface DedupScoreResult {
  title_similarity: number;
  date_similarity: number;
  location_similarity: number;
  composite_score: number;
  action: 'auto_merge' | 'manual_triage' | 'distinct';
}

export function computeDeduplicationScore(
  draft: EventComparisonTarget,
  candidate: EventComparisonTarget
): DedupScoreResult {
  const sTitle = computeTitleSimilarity(draft.title, candidate.title);
  const sDate = computeTemporalSimilarity(draft.start_time_utc, candidate.start_time_utc);
  const sLoc = computeLocationSimilarity(draft, candidate);

  let composite = 0.5 * sTitle + 0.3 * sDate + 0.2 * sLoc;

  // Annual conference guardrail: if date similarity is very low, clamp composite
  if (sDate < 0.2) {
    composite = Math.min(composite, 0.35);
  }

  // Round to 3 decimal places
  composite = Math.round(composite * 1000) / 1000;

  let action: 'auto_merge' | 'manual_triage' | 'distinct';
  if (composite >= 0.88) {
    action = 'auto_merge';
  } else if (composite >= 0.65) {
    action = 'manual_triage';
  } else {
    action = 'distinct';
  }

  return {
    title_similarity: Math.round(sTitle * 1000) / 1000,
    date_similarity: Math.round(sDate * 1000) / 1000,
    location_similarity: Math.round(sLoc * 1000) / 1000,
    composite_score: composite,
    action,
  };
}
