// Service worker do App RH Tabela Salarial v6.2
// Cache-first para os arquivos do app; stale-while-revalidate para os CDNs (Tailwind e XLSX).
const CACHE = 'tabela-salarial-v62';
const CORE = ['./', 'index.html', 'manifest.json', 'icon.svg'];
const CDN_HOSTS = ['cdn.tailwindcss.com', 'cdnjs.cloudflare.com'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);

  if (CDN_HOSTS.includes(url.hostname)) {
    // Stale-while-revalidate: entrega o cache na hora e atualiza em segundo plano.
    e.respondWith(
      caches.open(CACHE).then(async cache => {
        const cached = await cache.match(e.request);
        const network = fetch(e.request)
          .then(res => {
            if (res.ok || res.type === 'opaque') cache.put(e.request, res.clone());
            return res;
          })
          .catch(() => cached);
        return cached || network;
      })
    );
    return;
  }

  if (url.origin === location.origin) {
    // Cache-first para os arquivos do app; navegação offline cai para o index.html.
    e.respondWith(
      caches.match(e.request, { ignoreSearch: true }).then(cached => {
        if (cached) return cached;
        return fetch(e.request)
          .then(res => {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(e.request, copy));
            return res;
          })
          .catch(() => e.request.mode === 'navigate'
            ? caches.match('index.html')
            : Response.error());
      })
    );
  }
});
