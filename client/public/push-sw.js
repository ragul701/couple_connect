self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data.json()
  } catch {
    /* ignore */
  }

  event.waitUntil(
    (async () => {
      // Message popup: app paathundu irundha thevai illa
      if (data.kind === 'message') {
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
        if (windows.some((w) => w.visibilityState === 'visible')) return
      }

      await self.registration.showNotification(data.title || 'Couple Connect', {
        body: data.body || '',
        tag: data.tag,
        renotify: !!data.tag,
        icon: '/icon-192.png',
        badge: '/favicon-32.png',
        data: { url: data.url || '/' },
        actions: data.actions || [],
        requireInteraction: data.kind !== 'message',
      })
    })()
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()

  const base = event.notification.data?.url || '/'
  const url = event.action
    ? `${base}${base.includes('?') ? '&' : '?'}a=${event.action}`
    : base

  event.waitUntil(
    (async () => {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const client = list[0]
      if (client) {
        try {
          await client.focus()
          await client.navigate(url)
          return
        } catch {
          /* adutha vazhi */
        }
      }
      await self.clients.openWindow(url)
    })()
  )
})