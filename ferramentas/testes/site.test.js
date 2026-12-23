// Site público: todas as páginas carregam sem erro, celular sem rolagem lateral, acessibilidade (axe),
// links internos, SEO e os fluxos guia → horário → pedido (sem servidor e com servidor simulado).
const fs = require('fs');
const path = require('path');
const { chromium, devices } = require('playwright');
const { RAIZ, servidorEstatico, semRolagemLateral, axe, verificar, terminar } = require('./util');

const paginas = JSON.parse(fs.readFileSync(path.join(RAIZ, 'ferramentas/site/paginas.json'), 'utf8'));
const CELULAR = { viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const COMPUTADOR = { viewport: { width: 1366, height: 900 } };

function linksInternos() {
  console.log('Links internos e arquivos');
  const faltando = [];
  for (const c of [...paginas, '404']) {
    const arq = c === '404' ? path.join(RAIZ, '404.html') : path.join(RAIZ, c, 'index.html');
    const html = fs.readFileSync(arq, 'utf8');
    const base = c === '404' ? RAIZ : path.join(RAIZ, c);
    for (const m of html.matchAll(/(?:href|src)="([^"#][^"]*)"/g)) {
      let u = m[1];
      if (/^(https?:|mailto:|tel:|data:)/.test(u) || /['+]/.test(u)) continue;
      u = u.split('#')[0].split('?')[0];
      if (!u) continue;
      let alvo = path.resolve(base, u);
      if (u.endsWith('/') || u === './' || u === '.') alvo = path.join(alvo, 'index.html');
      if (!fs.existsSync(alvo)) faltando.push(`${c} → ${m[1]}`);
    }
  }
  verificar(faltando.length === 0, `todos os links e arquivos existem ${faltando.slice(0, 5).join(' | ')}`);
}

function seo() {
  console.log('SEO');
  const sitemap = fs.readFileSync(path.join(RAIZ, 'sitemap.xml'), 'utf8');
  verificar(sitemap.includes('/procedimentos/microagulhamento/'), 'sitemap tem páginas de procedimento');
  { // imagem de compartilhamento própria de cada página pública
    const ogDe = (c) => (fs.readFileSync(path.join(RAIZ, c, 'index.html'), 'utf8').match(/property="og:image" content="([^"]+)"/) || [])[1] || '';
    const semImagem = paginas.filter((c) => c && !/name="robots" content="noindex/.test(fs.readFileSync(path.join(RAIZ, c, 'index.html'), 'utf8')))
      .filter((c) => { const u = ogDe(c); return !u.includes('/assets/img/og/') || !fs.existsSync(path.join(RAIZ, u.replace(/^https:\/\/[^/]+\//, ''))); });
    verificar(semImagem.length === 0, 'cada página pública tem a sua imagem de compartilhamento (WhatsApp) ' + semImagem.slice(0, 3).join(' '));
    verificar(ogDe('procedimentos/microagulhamento/').endsWith('/assets/img/og/procedimentos--microagulhamento.jpg') && ogDe('').endsWith('/assets/img/og-image.jpg'), 'procedimento usa a imagem dele; início usa a da marca');
  }
  verificar(!sitemap.includes('pre-anamnese') && !sitemap.includes('/pesquisa/') && sitemap.includes('o-que-esperar-da-primeira-avaliacao'), 'sitemap sem páginas privadas e com os artigos publicados');
  verificar(/Sitemap: https:\/\/esteticacamilagirardi\.com\.br\/sitemap\.xml/.test(fs.readFileSync(path.join(RAIZ, 'robots.txt'), 'utf8')), 'robots.txt aponta o sitemap');
  const man = JSON.parse(fs.readFileSync(path.join(RAIZ, 'site.webmanifest'), 'utf8'));
  verificar(man.icons.length === 3 && man.theme_color, 'site.webmanifest válido');
  const titulos = new Set(); let semDesc = 0, dup = 0;
  for (const c of paginas) {
    const h = fs.readFileSync(path.join(RAIZ, c, 'index.html'), 'utf8');
    const t = (h.match(/<title>([^<]+)<\/title>/) || [])[1];
    if (titulos.has(t)) dup++; titulos.add(t);
    if (!/<meta name="description" content="[^"]{30,}">/.test(h)) semDesc++;
  }
  verificar(dup === 0, 'títulos únicos');
  verificar(semDesc === 0, 'todas as páginas com descrição');
  const home = fs.readFileSync(path.join(RAIZ, 'index.html'), 'utf8');
  const ld = [...home.matchAll(/<script type="application\/ld\+json">([^<]+)<\/script>/g)].map((m) => JSON.parse(m[1]));
  verificar(ld.some((o) => [].concat(o['@type']).includes('MedicalBusiness') && o.address.postalCode === '85819-520'), 'dados estruturados MedicalBusiness com endereço');
  verificar(!/\bBotox\b/i.test(paginas.map((c) => fs.readFileSync(path.join(RAIZ, c, 'index.html'), 'utf8')).join('')), 'nenhuma página usa a marca "Botox"');
}

async function abrir(nav, url, opts) {
  const pg = await nav.newPage(opts);
  const erros = [];
  pg.on('pageerror', (e) => erros.push('JS: ' + e.message));
  pg.on('console', (m) => { if (m.type() === 'error') erros.push('console: ' + m.text()); });
  pg.on('response', (r) => { if (r.status() >= 400 && r.url().startsWith(url.split('/').slice(0, 3).join('/'))) erros.push(`${r.status()} ${r.url()}`); });
  await pg.goto(url, { waitUntil: 'networkidle' });
  return { pg, erros };
}

(async () => {
  linksInternos();
  seo();
  const srv = await servidorEstatico();
  const nav = await chromium.launch();
  try {
    console.log(`Todas as ${paginas.length} páginas no celular (erros, rolagem lateral, axe)`);
    const problemas = [];
    for (const c of paginas) {
      const { pg, erros } = await abrir(nav, `${srv.url}/${c}`, CELULAR);
      if (erros.length) problemas.push(`${c || '/'}: ${erros.join('; ')}`);
      if (!(await semRolagemLateral(pg))) problemas.push(`${c || '/'}: rolagem lateral`);
      const v = await axe(pg);
      if (v.length) problemas.push(`${c || '/'}: axe ${v.map((x) => `${x.id} (${x.nodes[0].target})`).join(', ')}`);
      await pg.close();
    }
    verificar(problemas.length === 0, 'celular: sem erro, sem rolagem lateral, axe ok ' + problemas.slice(0, 6).join(' | '));

    console.log('Páginas principais no computador');
    const prob2 = [];
    for (const c of ['', 'procedimentos/', 'procedimentos/microagulhamento/', 'agendar/', 'vale-presente/', 'primeira-visita/', 'glossario/', 'privacidade/']) {
      const { pg, erros } = await abrir(nav, `${srv.url}/${c}`, COMPUTADOR);
      const v = await axe(pg);
      if (erros.length || v.length) prob2.push(`${c || '/'}: ${erros.join('; ')} ${v.map((x) => x.id).join(',')}`);
      await pg.close();
    }
    verificar(prob2.length === 0, 'computador: sem erro e axe ok ' + prob2.join(' | '));
    const p404 = await abrir(nav, `${srv.url}/404.html`, CELULAR);
    verificar(p404.erros.length === 0 && (await p404.pg.textContent('h1')).includes('não foi encontrada'), 'página 404 com a marca');
    await p404.pg.close();

    console.log('Movimento ao rolar');
    {
      const { pg, erros } = await abrir(nav, `${srv.url}/`, COMPUTADOR);
      verificar(await pg.$('.valores') === null, 'faixa rolante de valores removida');
      const escondidos = await pg.$$eval('.revelar:not(.visivel)', (els) => els.length);
      verificar(escondidos > 10, 'elementos abaixo da tela esperam para aparecer: ' + escondidos);
      const antes = await pg.$eval('[data-parallax]', (el) => getComputedStyle(el).transform);
      for (let y = 0; y <= 9000; y += 600) { await pg.mouse.wheel(0, 600); await pg.waitForTimeout(60); }
      await pg.waitForTimeout(1200);
      const restantes = await pg.$$eval('.revelar:not(.visivel)', (els) => els.length);
      verificar(restantes === 0, 'ao rolar até o fim, tudo aparece (faltando: ' + restantes + ')');
      await pg.mouse.wheel(0, -9000); await pg.waitForTimeout(300); await pg.mouse.wheel(0, 300); await pg.waitForTimeout(300);
      const depois = await pg.$eval('[data-parallax]', (el) => getComputedStyle(el).transform);
      verificar(antes !== depois, 'monograma do topo desliza com a rolagem');
      verificar(await pg.$eval('.topo', (el) => el.classList.contains('rolou')), 'topo ganha sombra ao rolar');
      verificar(erros.length === 0, 'sem erros ' + erros.join('; '));
      await pg.close();
      const calmo = await nav.newContext({ ...COMPUTADOR, reducedMotion: 'reduce' });
      const p2 = await calmo.newPage();
      await p2.goto(`${srv.url}/`, { waitUntil: 'networkidle' });
      verificar(await p2.$$eval('.revelar', (els) => els.length) === 0, 'com "reduzir movimento" ligado, nada fica escondido');
      await calmo.close();
    }

    console.log('Menu do celular');
    {
      const { pg } = await abrir(nav, `${srv.url}/`, CELULAR);
      await pg.click('[data-abrir-menu]');
      verificar(await pg.isVisible('#gaveta nav'), 'gaveta abre');
      await pg.keyboard.press('Escape');
      verificar(!(await pg.isVisible('#gaveta nav')), 'Esc fecha');
      await pg.close();
    }

    console.log('Fluxo sem servidor: guia → horário → pedido pelo WhatsApp');
    {
      const { pg, erros } = await abrir(nav, `${srv.url}/`, CELULAR);
      await pg.click('[data-objetivo="pele"]');
      await pg.waitForSelector('[data-guia-horarios] a');
      const href = await pg.getAttribute('[data-guia-horarios] a', 'href');
      verificar(/agendar\/\?procedimento=avaliacao-facial&data=\d{4}-\d\d-\d\d&hora=\d\d:\d\d/.test(href), 'guia mostra horário livre com link pronto: ' + href);
      const [data, hora] = [href.match(/data=([\d-]+)/)[1], href.match(/hora=([\d:]+)/)[1]];
      await pg.click('[data-guia-horarios] a');
      await pg.waitForSelector('[data-hora][aria-pressed="true"]');
      verificar(await pg.inputValue('[name="procedimento"]') === 'avaliacao-facial', 'formulário vem com o procedimento');
      verificar(await pg.getAttribute(`[data-dia="${data}"]`, 'aria-pressed') === 'true' && await pg.textContent('[data-hora][aria-pressed="true"]') === hora, 'formulário vem com dia e horário');
      await pg.click('[type="submit"]');
      verificar(await pg.isVisible('[data-erro]'), 'sem dados: mostra erro');
      await pg.fill('[name="nome"]', 'Maria Teste');
      await pg.fill('[name="telefone"]', '(45) 98888-7777');
      await pg.fill('[name="email"]', 'maria@exemplo.com');
      await pg.check('[name="aceite"]');
      await pg.click('[type="submit"]');
      const wa = await pg.getAttribute('[data-whats-pedido]', 'href');
      const texto = decodeURIComponent(wa.split('text=')[1]);
      verificar(wa.startsWith('https://wa.me/5545999991249') && texto.includes('Avaliação facial') && texto.includes(hora) && texto.includes('Maria Teste'), 'mensagem do WhatsApp pronta com o pedido');
      verificar(await semRolagemLateral(pg), 'sem rolagem lateral depois do envio');
      verificar(erros.length === 0, 'sem erros ' + erros.join('; '));
      await pg.close();
    }

    console.log('Fluxo com servidor simulado: pedido chega ao servidor; ocupado; lista de espera');
    {
      const ctx = await nav.newContext(CELULAR);
      const api = srv.url + '/api-simulada';
      await ctx.addInitScript((u) => localStorage.setItem('cg-api-teste', u), api);
      const pedidos = []; let ocupar = false; let diaCheio = null;
      await ctx.route('**/api-simulada**', async (route) => {
        const req = route.request();
        if (req.method() === 'GET') {
          const u = new URL(req.url());
          if (u.searchParams.get('acao') === 'precos') return route.fulfill({ json: { ok: true, precos: { 'avaliacao-facial': 'Cortesia', microagulhamento: 350 } } });
          if (u.searchParams.get('acao') === 'vitrine') return route.fulfill({ json: { ok: true, sobre: { texto: '', formacao: [] }, depoimentos: [], temas: [], biblioteca: [], galeria: [] } });
          const ini = u.searchParams.get('inicio');
          const datas = {}; const d = new Date(ini + 'T12:00:00');
          for (let i = 0; i < 20; i++) { const s = d.toISOString().slice(0, 10); if (d.getDay() !== 0) datas[s] = ['09:00', '10:30', '15:00']; d.setDate(d.getDate() + 1); }
          diaCheio = Object.keys(datas)[1]; datas[diaCheio] = [];
          return route.fulfill({ json: { ok: true, datas } });
        }
        const corpo = JSON.parse(req.postData());
        pedidos.push(corpo);
        if (corpo.acao === 'agendar' && ocupar) return route.fulfill({ json: { ok: false, erro: 'ocupado' } });
        return route.fulfill({ json: { ok: true } });
      });
      const pg = await ctx.newPage();
      const erros = []; pg.on('pageerror', (e) => erros.push(e.message));
      await pg.goto(`${srv.url}/agendar/?procedimento=microagulhamento&utm_source=google`, { waitUntil: 'networkidle' });
      await pg.waitForSelector('[data-hora]');
      verificar(await pg.isHidden('[data-aviso-local]'), 'com servidor: horários vêm do servidor');
      await pg.click('[data-hora="10:30"]');
      await pg.fill('[name="nome"]', 'Ana Servidor');
      await pg.fill('[name="telefone"]', '45988887777');
      await pg.fill('[name="email"]', 'ana@exemplo.com');
      await pg.check('[name="aceite"]');
      ocupar = true;
      await pg.click('[type="submit"]');
      await pg.waitForSelector('[data-erro]:not([hidden])');
      verificar((await pg.textContent('[data-erro]')).includes('acabou de ser ocupado'), 'dois pedidos no mesmo horário: "horário acabou de ser ocupado"');
      verificar(pedidos.filter((p) => p.acao === 'agendar').pop().origem === 'Google · site', 'origem do pedido: visita veio do Google → "Google · site"');
      ocupar = false;
      await pg.waitForSelector('[data-hora]');
      await pg.click('[data-hora="15:00"]');
      await pg.selectOption('[name="conheceu"]', 'Instagram');
      await pg.click('[type="submit"]');
      await pg.waitForSelector('[data-ok]:not([hidden])');
      const ult = pedidos.filter((p) => p.acao === 'agendar').pop();
      verificar(ult && ult.procedimento === 'microagulhamento' && ult.hora === '15:00' && ult.nome === 'Ana Servidor' && ult.email === 'ana@exemplo.com' && ult.aceite === true, 'pedido chega ao servidor com os dados');
      verificar(ult.origem === 'Instagram · site (veio de Google)', 'origem: resposta "Como conheceu" vale mais, e guarda de onde veio a visita (' + ult.origem + ')');
      verificar((await pg.textContent('[data-ok]')).includes('Pedido recebido'), 'cliente vê "Pedido recebido"');
      // lista de espera no dia cheio
      await pg.fill('[name="nome"]', 'Bia Espera');
      await pg.fill('[name="email"]', 'bia@exemplo.com');
      await pg.click(`[data-dia="${diaCheio}"]`);
      verificar(await pg.isVisible('[data-sem-horario]'), 'dia sem horário mostra "Me avise se abrir um horário"');
      await pg.click('[data-lista-espera]');
      await pg.waitForFunction(() => document.querySelector('[data-ok]').textContent.includes('lista de espera'));
      const esp = pedidos.find((p) => p.acao === 'listaEspera');
      verificar(esp && esp.data === diaCheio && esp.nome === 'Bia Espera' && esp.procedimento === 'microagulhamento', 'lista de espera chega ao servidor');
      // honeypot: robô não envia
      const antes = pedidos.length;
      await pg.evaluate(() => { document.querySelector('[name="empresa"]').value = 'robo'; });
      await pg.click(`[data-dia]:not(.sem-horario)`);
      await pg.click('[data-hora]');
      await pg.fill('[name="telefone"]', '45988887777');
      await pg.check('[name="aceite"]');
      await pg.click('[type="submit"]');
      verificar(pedidos.length === antes, 'campo invisível anti-robô bloqueia o envio');
      // preços vindos do servidor
      const p2 = await ctx.newPage();
      await p2.goto(`${srv.url}/procedimentos/microagulhamento/`, { waitUntil: 'networkidle' });
      await p2.waitForFunction(() => document.querySelector('[data-preco]').textContent.includes('R$'));
      verificar((await p2.textContent('[data-preco]')).includes('350'), 'preço definido no painel aparece na página');
      verificar(erros.length === 0, 'sem erros ' + erros.join('; '));
      await ctx.close();
    }

    console.log('Vale-presente');
    {
      const { pg, erros } = await abrir(nav, `${srv.url}/vale-presente/`, CELULAR);
      await pg.click('[data-valor="300"]');
      await pg.fill('[name="de"]', 'Luísa');
      await pg.fill('[name="emailDe"]', 'luisa@exemplo.com');
      await pg.fill('[name="para"]', 'Mariana');
      await pg.fill('[name="emailPara"]', 'mariana@exemplo.com');
      verificar((await pg.textContent('[data-previa-valor]')).includes('300') && (await pg.textContent('[data-previa-para]')).includes('Mariana'), 'prévia do cartão acompanha o formulário');
      await pg.check('[name="aceite"]');
      await pg.click('[type="submit"]');
      verificar(await pg.isVisible('[data-whats-vale]'), 'sem chave Pix: pedido segue pelo WhatsApp');
      await pg.evaluate(() => { window.CG.pix.chave = '+5545999991249'; });
      await pg.click('[type="submit"]');
      await pg.waitForSelector('[data-pix-codigo]');
      const cod = await pg.inputValue('[data-pix-codigo]');
      verificar(await pg.evaluate((c) => window.CGPix.validar(c), cod) && cod.includes('5406300.00'), 'com chave: Pix copia-e-cola válido com o valor');
      verificar(await pg.isVisible('[data-pix] svg'), 'QR Code do Pix aparece');
      verificar(await semRolagemLateral(pg), 'sem rolagem lateral com o Pix');
      verificar((await axe(pg)).length === 0, 'axe ok com o Pix na tela');
      verificar(erros.length === 0, 'sem erros ' + erros.join('; '));
      await pg.close();
    }

    console.log('Formulários com link pessoal e LGPD');
    {
      const { pg } = await abrir(nav, `${srv.url}/pesquisa/`, CELULAR);
      verificar(await pg.isDisabled('[type="submit"]'), 'pesquisa sem link pessoal não envia');
      await pg.close();
      const r = await abrir(nav, `${srv.url}/meus-dados/`, CELULAR);
      await r.pg.selectOption('[name="tipo"]', 'Exclusão dos meus dados');
      await r.pg.fill('[name="nome"]', 'Carla');
      await r.pg.fill('[name="email"]', 'carla@exemplo.com');
      await r.pg.click('[type="submit"]');
      verificar((await r.pg.getAttribute('[data-mailto]', 'href')).startsWith('mailto:girardi531@hotmail.com'), 'pedido LGPD sem servidor vira e-mail pronto');
      await r.pg.close();
    }
  } finally {
    await nav.close();
    srv.fechar();
  }
  terminar();
})().catch((e) => { console.error(e); process.exit(1); });
