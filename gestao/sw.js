// Service worker do painel V1.20 (gerado por ferramentas/painel/paginas.js)
const CACHE = 'cgp-1.20';
const ARQUIVOS = [
  "./",
  "index.html",
  "painel.html",
  "painel.webmanifest",
  "painel.css?v=1.20",
  "../assets/css/marca.css?v=1.20",
  "../assets/js/config.js?v=1.20",
  "js/nucleo.js?v=1.20",
  "js/textos.js?v=1.20",
  "js/inicio.js?v=1.20",
  "js/clientes.js?v=1.20",
  "js/agenda.js?v=1.20",
  "js/financeiro.js?v=1.20",
  "js/regioes.js?v=1.20",
  "js/fotos.js?v=1.20",
  "js/atendimento.js?v=1.20",
  "js/orcamentos.js?v=1.20",
  "js/procedimentos.js?v=1.20",
  "js/relacionamento.js?v=1.20",
  "js/site.js?v=1.20",
  "js/tarefas.js?v=1.20",
  "js/controles.js?v=1.20",
  "js/documentos.js?v=1.20",
  "js/resultado.js?v=1.20",
  "js/relatorios.js?v=1.20",
  "js/parceria.js?v=1.20",
  "js/calculadoras.js?v=1.20",
  "js/configuracoes.js?v=1.20",
  "js/lgpd.js?v=1.20",
  "js/ajuda.js?v=1.20",
  "js/iniciar.js?v=1.20",
  "js/entrar.js?v=1.20",
  "../marca/logo-horizontal-cobre.svg",
  "../marca/monograma-branco.svg",
  "../marca/estampa.svg",
  "../favicon.svg",
  "../icon-192.png",
  "../icon-512.png",
  "../assets/fontes/cormorant-garamond-latin-400-normal.woff2",
  "../assets/fontes/cormorant-garamond-latin-500-italic.woff2",
  "../assets/fontes/cormorant-garamond-latin-500-normal.woff2",
  "../assets/fontes/cormorant-garamond-latin-600-normal.woff2",
  "../assets/fontes/italiana-latin-400-normal.woff2",
  "../assets/fontes/marcellus-latin-400-normal.woff2",
  "../assets/fontes/montserrat-latin-400-normal.woff2",
  "../assets/fontes/montserrat-latin-500-normal.woff2",
  "../assets/fontes/montserrat-latin-600-normal.woff2"
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('cgp-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  if (r.mode === 'navigate') {
    e.respondWith(fetch(r).then((res) => { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(r, copia)); return res; })
      .catch(() => caches.match(r, { ignoreSearch: true }).then((m) => m || caches.match('painel.html'))));
    return;
  }
  e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => {
    if (res.ok && (u.search.includes('v=') || /.(woff2|svg|png|jpg)$/.test(u.pathname))) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(r, copia)); }
    return res;
  })));
});
