// Service worker do site 1.24 (gerado por ferramentas/site/gerar.js). Não mexe no painel (/gestao/) nem no servidor.
const CACHE = 'cgs-1.24';
const ESSENCIAIS = ["sem-internet.html","assets/css/marca.css?v=1.24","assets/css/site.css?v=1.24","assets/js/config.js?v=1.24","assets/js/site.js?v=1.24","marca/monograma-cobre.svg","marca/logo-horizontal-cobre.svg","favicon.svg","assets/fontes/cormorant-garamond-latin-500-normal.woff2","assets/fontes/montserrat-latin-400-normal.woff2"];
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ESSENCIAIS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('cgs-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || u.pathname.includes('/gestao/')) return;
  if (r.mode === 'navigate') {
    // página: tenta a internet primeiro (sempre a versão nova); sem internet, a cópia guardada ou o aviso
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const c2 = res.clone(); caches.open(CACHE).then((c) => c.put(u.pathname, c2)); } return res; })
      .catch(() => caches.match(u.pathname).then((m) => m || caches.match('sem-internet.html'))));
    return;
  }
  if (!(u.search.includes('v=') || /.(woff2|svg|png|jpg|webp|ico)$/.test(u.pathname))) return;
  e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok) { const c2 = res.clone(); caches.open(CACHE).then((c) => c.put(r, c2)); } return res; })));
});
