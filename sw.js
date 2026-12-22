// Rete prima (così gli aggiornamenti arrivano), cache se offline o se il sito ha un guasto.
const SHELL = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'logo-white.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open('shell').then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin || e.request.url.includes('/media/')) return;
  const saved = () => caches.match(e.request, { ignoreSearch: true });
  e.respondWith(
    // Aprendo l'app si chiede sempre al sito se c'è una versione nuova, senza fidarsi della copia del browser.
    (e.request.mode === 'navigate' ? fetch(e.request, { cache: 'no-cache' }) : fetch(e.request))
      .then(async r => {
        if (r.ok) { const copy = r.clone(); caches.open('shell').then(c => c.put(e.request, copy)); return r; } // mai salvare una pagina di errore
        return r.status >= 500 && await saved() || r;
      }, saved)
  );
});
