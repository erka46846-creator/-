self.addEventListener('push', function (event) {
  let payload = {
    title: '⚡ Цахилгаан Залуус',
    body: 'Шинэ мэдэгдэл ирлээ.',
    url: '/',
    tag: 'tz-push'
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: typeof parsed.title === 'string' && parsed.title ? parsed.title : payload.title,
          body: typeof parsed.body === 'string' && parsed.body ? parsed.body : payload.body,
          url: typeof parsed.url === 'string' && parsed.url.startsWith('/') ? parsed.url : '/',
          tag: typeof parsed.tag === 'string' && parsed.tag ? parsed.tag : payload.tag
        };
      }
    } catch (_e) {
      try {
        const text = event.data.text();
        if (text) payload.body = text;
      } catch (_e2) {}
    }
  }

  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: '/notif-bolt-icon.png',
      badge: '/notif-badge-bolt.png',
      vibrate: [200, 100, 200],
      tag: payload.tag,
      renotify: true,
      requireInteraction: false,
      data: { url: payload.url }
    })
  );
});

self.addEventListener('notificationclick', function (event) {
  event.notification.close();
  const targetUrl =
    event.notification && event.notification.data && typeof event.notification.data.url === 'string' && event.notification.data.url.startsWith('/')
      ? event.notification.data.url
      : '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if ('focus' in client) {
          if (typeof client.navigate === 'function' && client.url && !client.url.endsWith(targetUrl)) {
            try { client.navigate(targetUrl); } catch (_e) {}
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
