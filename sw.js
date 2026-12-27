/* Shows a reminder on the phone and opens Schedule when it is tapped. Keeps no copy of the page, so a new version is never held back. */
self.addEventListener('push', e => {
  /* tag: a message that is sent once more takes the place of the first one. */
  let n = null; try { n = e.data.json().notification; } catch { /* shown without words below: a phone takes the permission away from an app that stays silent */ } n = n || {};
  e.waitUntil(self.registration.showNotification(n.title || 'Schedule', { body: n.body || '', icon: 'icon-192.png?v=15', ...(n.tag ? { tag: n.tag } : {}), data: { open: n.navigate } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const home = self.registration.scope, asked = String((e.notification.data || {}).open || ''), url = asked.startsWith(home) ? asked : home;
  e.waitUntil((async () => {
    /* An open window is told where to go instead of being loaded again: something may be half-written there. */
    const w = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find(c => c.url.startsWith(home)); if (!w) return self.clients.openWindow(url);
    await w.focus(); w.postMessage({ open: new URL(url).searchParams.get('open') });
  })());
});
