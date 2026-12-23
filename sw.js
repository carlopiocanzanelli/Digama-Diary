// Rete prima (così gli aggiornamenti arrivano), cache se offline o se il sito ha un guasto.
const SHELL = ['./', 'index.html', 'manifest.json', 'icon-192.png', 'icon-512.png', 'logo-white.png'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open('shell').then(c => c.addAll(SHELL))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  // Si risponde solo per i file dell'app: mai dalla memoria dei documenti, dove un file caricato potrebbe spacciarsi per una pagina.
  const path = new URL(e.request.url).pathname;
  if (!SHELL.some(p => new URL(p, self.registration.scope).pathname === path)) return;
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const saved = () => caches.open('shell').then(c => c.match(e.request, { ignoreSearch: true }));
  e.respondWith(
    // Aprendo l'app si chiede sempre al sito se c'è una versione nuova, senza fidarsi della copia del browser.
    (e.request.mode === 'navigate' ? fetch(e.request, { cache: 'no-cache' }) : fetch(e.request))
      .then(async r => {
        if (r.ok && !r.redirected) { const copy = r.clone(); caches.open('shell').then(c => c.put(new URL(path, location.origin).href, copy)); return r; } // mai salvare una pagina di errore
        return r.status >= 500 && await saved() || r;
      }, saved)
  );
});
