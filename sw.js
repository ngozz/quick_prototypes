/* GitHub Pages tells browsers to keep files for 10 minutes, so a new version can show up late.
   This asks the server about every file on every load. Files that have not changed are not downloaded again. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(fetch(r, { cache: 'no-cache' })
    .catch(() => fetch(r, { cache: 'force-cache' }))         // no connection: use the saved copy
    .then(res => {
      if (res.type !== 'basic' || res.status !== 200) return res;
      const headers = new Headers(res.headers);
      headers.set('Cache-Control', 'no-cache');              // otherwise the browser reuses scripts from memory without asking here
      return new Response(res.body, { status: 200, headers });
    }));
});
