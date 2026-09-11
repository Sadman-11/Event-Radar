import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTitleSimilarity,
  computeTemporalSimilarity,
  haversineKm,
  computeLocationSimilarity,
  computeDeduplicationScore,
} from './algorithm.ts';

test('Title Trigram Similarity matches identical strings and variations', () => {
  const sim1 = computeTitleSimilarity('DEF CON 34', 'DEF CON 34');
  assert.equal(sim1, 1.0);

  const sim2 = computeTitleSimilarity('NYC Rust Hack Night', 'New York Rust Hack Night');
  assert.ok(sim2 > 0.4, 'NYC Rust vs New York Rust should have partial similarity');

  const sim3 = computeTitleSimilarity('DEF CON 34', 'KubeCon North America');
  assert.ok(sim3 < 0.1, 'Completely different events should have near-zero title similarity');
});

test('Temporal Proximity calculates correct decay', () => {
  const dateA = '2026-08-06T17:00:00.000Z';
  const dateSame = '2026-08-06T17:00:00.000Z';
  assert.equal(computeTemporalSimilarity(dateA, dateSame), 1.0);

  const date6Hours = '2026-08-06T23:00:00.000Z';
  const sim6h = computeTemporalSimilarity(dateA, date6Hours);
  assert.equal(sim6h, 0.75); // 1.0 - 6/24 = 0.75

  const date3Days = '2026-08-09T17:00:00.000Z'; // 72h > 48h
  assert.equal(computeTemporalSimilarity(dateA, date3Days), 0.0);
});

test('Location Proximity handles virtual, hybrid, and geodesic coordinates', () => {
  assert.equal(
    computeLocationSimilarity({ format: 'virtual' }, { format: 'virtual' }),
    1.0
  );

  assert.equal(
    computeLocationSimilarity({ format: 'virtual' }, { format: 'in_person' }),
    0.1
  );

  // Las Vegas Convention Center to nearby venue (< 0.5km)
  const lv1 = { format: 'in_person', latitude: 36.1317, longitude: -115.1517 };
  const lv2 = { format: 'in_person', latitude: 36.1320, longitude: -115.1520 };
  assert.equal(computeLocationSimilarity(lv1, lv2), 1.0);
});

test('Composite Deduplication Score applies annual guardrail and boundaries', () => {
  // Same event across different years (1 year apart)
  const defcon2026 = {
    title: 'DEF CON 34',
    start_time_utc: '2026-08-06T17:00:00.000Z',
    format: 'in_person',
    latitude: 36.1317,
    longitude: -115.1517,
  };
  const defcon2027 = {
    title: 'DEF CON 35',
    start_time_utc: '2027-08-05T17:00:00.000Z',
    format: 'in_person',
    latitude: 36.1317,
    longitude: -115.1517,
  };

  const annualResult = computeDeduplicationScore(defcon2026, defcon2027);
  assert.ok(
    annualResult.composite_score <= 0.35,
    'Annual guardrail must clamp score to <= 0.35'
  );
  assert.equal(annualResult.action, 'distinct');

  // Exact duplicate from another scraper feed
  const feedA = {
    title: 'DEF CON 34',
    start_time_utc: '2026-08-06T17:00:00.000Z',
    format: 'in_person',
    latitude: 36.1317,
    longitude: -115.1517,
  };
  const feedB = {
    title: 'DEF CON 34 (2026)',
    start_time_utc: '2026-08-06T17:00:00.000Z',
    format: 'in_person',
    latitude: 36.1317,
    longitude: -115.1517,
  };

  const dupResult = computeDeduplicationScore(feedA, feedB);
  assert.ok(dupResult.composite_score >= 0.88, 'Should be auto-merge');
  assert.equal(dupResult.action, 'auto_merge');
});
