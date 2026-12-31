/* Shows reminders. It keeps no pages and no data: the site itself always comes from the network. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let message = {};
  try {
    message = event.data.json();
  } catch {
    // Browsers insist on showing something for every push.
  }
  const { title = 'Event Radar', body = '', path = '/me', tag } = message;
  event.waitUntil(self.registration.showNotification(title, { body, tag, data: { path }, icon: '/brand/icon-192.png', badge: '/brand/badge-96.png' }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.path ?? '/me', self.location.origin);
  // Only ever our own pages, whatever the message says.
  const target = url.origin === self.location.origin ? url.href : self.location.origin;
  event.waitUntil((async () => {
    const open = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const same = open.find((c) => c.url === target) ?? open.find((c) => c.visibilityState === 'visible');
    if (!same) return self.clients.openWindow(target);
    await same.focus();
    if (same.url !== target) await same.navigate(target).catch(() => self.clients.openWindow(target));
  })());
});
