// Páginas do painel de gestão (/gestao/): entrada (login) e o painel. Chamado por ferramentas/site/gerar.js.
const fs = require('fs');
const path = require('path');

const ICONES = {
  inicio: 'M3 11l9-7 9 7v9H3z',
  clientes: 'M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  agenda: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  financeiro: 'M12 3v18M17 7H9.5a2.5 2.5 0 0 0 0 5h5a2.5 2.5 0 0 1 0 5H6',
  atendimento: 'M9 3h6v4H9zM5 5h4M15 5h4v16H5V5M9 12h6M12 9v6',
  procedimentos: 'M4 7l8-4 8 4-8 4zM4 12l8 4 8-4M4 17l8 4 8-4',
  relacionamento: 'M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z',
  tarefas: 'M9 6h11M9 12h11M9 18h11M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2',
  controles: 'M14 14.8V5a2 2 0 0 0-4 0v9.8a4 4 0 1 0 4 0zM12 17.5V11M17 6h3M17 10h3',
  documentos: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7',
  lgpd: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6zM9 12l2 2 4-4',
  orcamentos: 'M7 3h10v18l-2.5-1.5L12 21l-2.5-1.5L7 21zM10 8h4M10 12h4M10 16h2',
  relatorios: 'M4 4h16v16H4zM8 16v-4M12 16V8M16 16v-6',
  resultado: 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  parceria: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 11a3 3 0 1 0 0-6M2 20v-1a5 5 0 0 1 10 0v1M14 15a5 5 0 0 1 8 4v1',
  calculadoras: 'M6 3h12v18H6zM9 7h6M9 11h1M14 11h1M9 15h1M14 15h1M9 18h1M14 18h1',
  configuracoes: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.8 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.8-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 15H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 9 3.6V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.8 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 9v0a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  site: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9S9.5 5.7 12 3z',
  ajuda: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17.5v.01',
};
const svg = (d) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

function cabeca(V, titulo) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#3E2A22">
<title>${titulo}</title>
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="manifest" href="painel.webmanifest">
<link rel="apple-touch-icon" href="../apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Gestão CG">
<link rel="stylesheet" href="../assets/css/marca.css?v=${V}">
<link rel="stylesheet" href="painel.css?v=${V}">
</head>`;
}

function entrada(V) {
  return `${cabeca(V, 'Entrar · Gestão · Camila Girardi')}
<body>
<main class="entrada-pagina">
  <div class="entrada-caixa">
    <img class="logo" src="../marca/logo-horizontal-cobre.svg" alt="Camila Girardi Estética Avançada" width="220" height="42">
    <h1>Painel de gestão</h1>
    <div class="aviso-info" data-msg role="status" hidden></div>
    <div class="erro-form" data-erro role="alert" hidden></div>

    <form data-etapa="senha" novalidate>
      <label class="campo"><span>E-mail</span><input name="email" type="email" autocomplete="username" required maxlength="120"></label>
      <label class="campo"><span>Senha</span><input name="senha" type="password" autocomplete="current-password" required maxlength="200"></label>
      <button class="bt" type="submit">Entrar</button>
      <button class="bt bt--link" type="button" data-ir="link">Primeiro acesso / esqueci a senha</button>
    </form>

    <form data-etapa="codigo" novalidate hidden>
      <p style="margin:0">Enviamos um código de 6 números para o seu e-mail. Ele vale por 10 minutos.</p>
      <label class="campo"><span>Código</span><input class="codigo-input" name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label>
      <label class="marcar"><input type="checkbox" name="lembrar"><span>Lembrar este aparelho por 30 dias (não pedir o código de novo). Só marque no seu celular ou computador.</span></label>
      <button class="bt" type="submit">Confirmar</button>
      <button class="bt bt--link" type="button" data-ir="senha">Voltar</button>
    </form>

    <form data-etapa="link" novalidate hidden>
      <p style="margin:0">Informe o seu e-mail. Se ele tiver acesso ao painel, chega um link para criar ou trocar a senha (vale 1 hora).</p>
      <label class="campo"><span>E-mail</span><input name="email" type="email" autocomplete="username" required maxlength="120"></label>
      <button class="bt" type="submit">Enviar link</button>
      <button class="bt bt--link" type="button" data-ir="senha">Voltar</button>
    </form>

    <form data-etapa="nova" novalidate hidden>
      <p style="margin:0">Crie a sua senha: pelo menos 10 caracteres, com letras e números.</p>
      <label class="campo"><span>Nova senha</span><input name="senha" type="password" autocomplete="new-password" required minlength="10" maxlength="200"></label>
      <label class="campo"><span>Repita a senha</span><input name="senha2" type="password" autocomplete="new-password" required maxlength="200"></label>
      <button class="bt" type="submit">Salvar senha</button>
    </form>
    <p class="versao">V${V} · <a href="../">voltar ao site</a></p>
  </div>
</main>
<script src="../assets/js/config.js?v=${V}"></script>
<script src="js/entrar.js?v=${V}"></script>
</body>
</html>
`;
}

function painel(V) {
  // menu em grupos: o de todo dia em cima; o que é raro fica em "Mais" (fechado)
  const GRUPOS = [['Dia a dia', ['inicio', 'agenda', 'atendimento', 'clientes']], ['Clínica', ['controles', 'procedimentos', 'tarefas']], ['Dinheiro', ['financeiro', 'orcamentos']],
    ['Crescer', ['relacionamento', 'relatorios', 'resultado']], ['Mais', ['site', 'documentos', 'lgpd', 'parceria', 'calculadoras', 'configuracoes', 'ajuda'], true]];
  const itens = [['inicio', 'Início'], ['clientes', 'Clientes'], ['agenda', 'Agenda'], ['atendimento', 'Atendimento'], ['orcamentos', 'Orçamentos'], ['financeiro', 'Financeiro'],
    ['procedimentos', 'Procedimentos e estoque'], ['relacionamento', 'Relacionamento'], ['site', 'Site'], ['tarefas', 'Tarefas'], ['controles', 'Geladeira e limpeza'], ['documentos', 'Documentos'], ['lgpd', 'Pedidos LGPD'],
    ['resultado', 'Meu resultado'], ['relatorios', 'Relatórios'], ['parceria', 'Parceria'], ['calculadoras', 'Calculadoras'], ['configuracoes', 'Configurações'], ['ajuda', 'Como usar']];
  return `${cabeca(V, 'Painel · Gestão · Camila Girardi')}
<body>
<div class="app">
  <nav class="menu" aria-label="Módulos do painel">
    <a class="marca" href="#inicio"><img src="../marca/monograma-branco.svg" alt="" width="38" height="38"><span>Gestão</span></a>
    ${GRUPOS.map(([titulo, ids, fechado]) => {
      const links = ids.map((id) => { const nome = itens.find((x) => x[0] === id)[1]; return `<a class="item" href="#${id}">${svg(ICONES[id])}<span>${nome}</span></a>`; }).join('\n      ');
      return fechado ? `<details class="menu-grupo menu-mais" data-grupo><summary>${titulo}</summary>\n      ${links}\n    </details>` : `<div class="menu-grupo" data-grupo><p class="menu-titulo">${titulo}</p>\n      ${links}\n    </div>`;
    }).join('\n    ')}
    <div class="rodape"><span>Painel V${V}</span><button type="button" data-sair>Sair</button></div>
  </nav>
  <div class="principal">
    <header class="topo">
      <button type="button" class="abrir-menu" data-abrir-menu aria-label="Abrir o menu"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
      <button type="button" class="buscar" data-buscar title="Buscar (Ctrl+K)"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><span>Buscar</span><kbd aria-hidden="true">Ctrl K</kbd></button>
      <span class="status" data-status role="status">Carregando…</span>
      <span class="avatar" data-usuario aria-hidden="true"></span>
    </header>
    <main class="conteudo" data-conteudo></main>
  </div>
</div>
<script src="../assets/js/config.js?v=${V}"></script>
<script src="js/nucleo.js?v=${V}"></script>
<script src="js/textos.js?v=${V}"></script>
<script src="js/inicio.js?v=${V}"></script>
<script src="js/clientes.js?v=${V}"></script>
<script src="js/agenda.js?v=${V}"></script>
<script src="js/financeiro.js?v=${V}"></script>
${['regioes', 'fotos', 'atendimento', 'orcamentos', 'procedimentos', 'relacionamento', 'site', 'tarefas', 'controles', 'documentos', 'resultado', 'relatorios', 'parceria', 'calculadoras', 'configuracoes', 'lgpd', 'ajuda'].map((m) => `<script src="js/${m}.js?v=${V}"></script>`).join('\n')}
<script src="js/iniciar.js?v=${V}"></script>
</body>
</html>
`;
}

// Aplicativo instalável (PWA): manifesto e service worker do painel
function manifesto() {
  return JSON.stringify({
    id: './painel.html', name: 'Gestão · Camila Girardi', short_name: 'Gestão CG', lang: 'pt-BR', description: 'Painel de gestão da Camila Girardi Estética Avançada',
    start_url: './painel.html', scope: './', display: 'standalone', orientation: 'any', background_color: '#F8F2EC', theme_color: '#3E2A22',
    icons: [
      { src: '../icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '../icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '../icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }, null, 2) + '\n';
}
// Rede primeiro para as páginas (versão nova chega na hora); arquivos com ?v= vêm do cache. Sem internet, abre o que está guardado.
// Nada do servidor (script.google.com) passa por aqui: os dados ficam no localStorage, como antes.
function servico(V, arquivos) {
  return `// Service worker do painel V${V} (gerado por ferramentas/painel/paginas.js)
const CACHE = 'cgp-${V}';
const ARQUIVOS = ${JSON.stringify(arquivos, null, 2)};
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
    if (res.ok && (u.search.includes('v=') || /\.(woff2|svg|png|jpg)$/.test(u.pathname))) { const copia = res.clone(); caches.open(CACHE).then((c) => c.put(r, copia)); }
    return res;
  })));
});
`;
}
const MODULOS = ['nucleo', 'textos', 'inicio', 'clientes', 'agenda', 'financeiro', 'regioes', 'fotos', 'atendimento', 'orcamentos', 'procedimentos', 'relacionamento', 'site', 'tarefas', 'controles', 'documentos', 'resultado', 'relatorios', 'parceria', 'calculadoras', 'configuracoes', 'lgpd', 'ajuda', 'iniciar', 'entrar'];

module.exports = function gerarPainel(RAIZ, V) {
  const pasta = path.join(RAIZ, 'gestao');
  fs.mkdirSync(path.join(pasta, 'js'), { recursive: true });
  fs.writeFileSync(path.join(pasta, 'index.html'), entrada(V));
  fs.writeFileSync(path.join(pasta, 'painel.html'), painel(V));
  fs.writeFileSync(path.join(pasta, 'painel.webmanifest'), manifesto());
  const fontes = fs.readdirSync(path.join(RAIZ, 'assets', 'fontes')).filter((f) => f.endsWith('.woff2')).map((f) => '../assets/fontes/' + f);
  const arquivos = ['./', 'index.html', 'painel.html', 'painel.webmanifest', `painel.css?v=${V}`, `../assets/css/marca.css?v=${V}`, `../assets/js/config.js?v=${V}`]
    .concat(MODULOS.map((m) => `js/${m}.js?v=${V}`))
    .concat(['../marca/logo-horizontal-cobre.svg', '../marca/monograma-branco.svg', '../marca/estampa.svg', '../favicon.svg', '../icon-192.png', '../icon-512.png'])
    .concat(fontes);
  arquivos.forEach((a) => { const f = path.join(pasta, a.split('?')[0]); if (a !== './' && !fs.existsSync(f)) throw new Error('PWA: arquivo não existe: ' + a); });
  fs.writeFileSync(path.join(pasta, 'sw.js'), servico(V, arquivos));
};
