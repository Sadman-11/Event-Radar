/** A row as the view `event_cards` gives it. */
export const row = (more: object = {}) => ({
  id: 'e1', slug: 'bitfest', title: 'KUET BitFest', description: 'Bring a laptop.', category: 'hackathons',
  starts_at: '2027-01-08T04:00:00+00:00', ends_at: '2027-01-08T12:00:00+00:00', all_day: false, online: false,
  city: 'khulna', area: 'Fulbarigate', venue: 'KUET', price_min: 0, price_max: 0,
  website_url: 'https://example.com/bitfest', registration_url: 'https://example.com/register', image_url: null,
  going: 12, capacity: null, status: 'published', previous_starts_at: null, featured: false,
  team_id: null, host_slug: null, host_name: 'KUET', host_verified: false, ...more,
});
