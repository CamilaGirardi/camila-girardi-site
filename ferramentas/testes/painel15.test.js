// V1.18 no navegador, com o código REAL do servidor (Google simulado): tela "Site" do painel (biblioteca do Instagram,
// antes e depois com autorização, textos do site) e as páginas do site que mostram isso (Sobre, Biblioteca, Antes e depois,
// início e procedimento), além da barra fixa de agendar no celular.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { servidorEstatico, semRolagemLateral, axe, verificar, terminar } = require('./util');
const S = require('./simulador/servidor');

const CELULAR = { viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const COMPUTADOR = { viewport: { width: 1366, height: 900 } };
const SAIDA = path.join(__dirname, 'saida');
fs.mkdirSync(SAIDA, { recursive: true });
if (!S.temCodigo()) { console.log('FALHA  código do servidor não encontrado em ' + S.PASTA); process.exit(1); }
const C = S.CLINICA, JULIA = 'julia@example.com';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
const JPEG_BYTES = Buffer.from(JPEG.split(',')[1], 'base64');

(async () => {
  const site = await servidorEstatico();
  const nav = await chromium.launch();
  const g = S.novo({ soEmail: true });
  g.definirAgora(Date.now());
  g.config('enderecoSite', site.url + '/');
  const P = (op, d) => g.post(Object.assign({ acao: 'painel', op }, d || {}));
  const adm = P('entrar', { email: C });
  P('salvarMembro', { token: adm.token, membro: { nome: 'Júlia Parceira', email: JULIA, papel: 'parceira' } });
  const agora = Date.now();
  P('sync', { token: adm.token, desde: 0, mudancas: {
    procedimentos: [{ id: 'harmonizacao-facial', nome: 'Harmonização facial', duracaoMin: 90, preco: 1500, updatedAt: agora }],
    clientes: [{ id: 'CANA00001', nome: 'Ana Teste', telefone: '45999001100', email: 'ana@example.com', updatedAt: agora }],
  } });
  P('salvarFoto', { token: adm.token, clienteId: 'CANA00001', angulo: 'frente', consentimento: true, dados: JPEG });
  P('salvarFoto', { token: adm.token, clienteId: 'CANA00001', angulo: 'frente', consentimento: true, dados: JPEG });

  const API = site.url + '/api-servidor';
  async function contexto(tipo) {
    const ctx = await nav.newContext(tipo);
    await ctx.addInitScript((u) => { try { localStorage.setItem('cg-api-teste', u); } catch (e) { /* quadro isolado */ } }, API);
    await ctx.route('**/api-servidor**', async (route) => {
      const req = route.request();
      g.definirAgora(Date.now());
      return route.fulfill({ json: req.method() === 'GET' ? g.get(Object.fromEntries(new URL(req.url()).searchParams)) : g.post(req.postData()) });
    });
    // sem internet de verdade: imagens públicas do Drive e o Instagram respondem aqui
    await ctx.route('https://lh3.googleusercontent.com/**', (route) => route.fulfill({ body: JPEG_BYTES, contentType: 'image/jpeg' }));
    await ctx.route('https://www.instagram.com/**', (route) => route.fulfill({ body: '<!doctype html><title>Instagram</title><p>post</p>', contentType: 'text/html' }));
    return ctx;
  }
  const erros = [];
  async function abrir(ctx, url) {
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => erros.push(url + ': ' + e.message + ' @ ' + String(e.stack).split('\n').slice(1, 3).join(' ')));
    await pg.goto(site.url + url, { waitUntil: 'networkidle' });
    return pg;
  }
  const sincronizado = (pg) => pg.waitForFunction(() => /Sincronizado/.test(document.querySelector('[data-status]').textContent), null, { timeout: 15000 });
  async function conferir(pg, nome, tipo) {
    const v = await axe(pg);
    verificar(v.length === 0, nome + ': sem problemas de acessibilidade' + (tipo ? ' (' + tipo + ')' : '') + (v.length ? ' → ' + v.map((x) => x.id + ' ' + x.nodes.slice(0, 2).map((nn) => nn.target.join(' ')).join(', ')).join(' | ') : ''));
    if (tipo === 'celular') verificar(await semRolagemLateral(pg), nome + ': sem rolagem lateral no celular');
  }
  async function entrar(pg, email) {
    await pg.waitForFunction(() => document.querySelector('form[data-etapa="senha"] [type=submit]').textContent.includes('e-mail'));
    await pg.fill('form[data-etapa="senha"] [name="email"]', email);
    await pg.click('form[data-etapa="senha"] [type="submit"]');
    await pg.waitForURL(/painel\.html/);
    await sincronizado(pg);
  }
  async function ir(pg, rota, seletor) {
    await pg.evaluate((r) => { location.hash = r; }, rota);
    await pg.waitForSelector(seletor || '[data-conteudo] h1');
    await espera(300);
  }
  const aviso = (pg, re) => pg.waitForFunction((s) => { const a = document.querySelector('.avisos'); return !!a && new RegExp(s).test(a.textContent); }, re.source, { timeout: 10000 });

  try {
    // ------------------------------------------------------------------ painel (computador)
    const comp = await contexto(COMPUTADOR);
    let pg = await abrir(comp, '/gestao/');
    await entrar(pg, C);
    console.log('Painel › Site › Biblioteca');
    await pg.click('.menu-mais > summary');
    verificar(await pg.isVisible('.menu a.item[href="#site"]'), '"Site" aparece no menu (em Mais)');
    await ir(pg, 'site', '[data-novo-bib]');
    await conferir(pg, 'Site › Biblioteca vazia');
    await pg.click('[data-novo-bib]');
    await pg.fill('.janela [name="link"]', 'https://exemplo.com/p/abc');
    await pg.click('.janela [type="submit"]');
    await pg.waitForFunction(() => /Confira: Link do Instagram, Título, Tema/.test(document.querySelector('.janela [data-erro]').textContent));
    verificar(await pg.getAttribute('.janela [name="link"]', 'aria-invalid') === 'true', 'link errado, sem título e sem tema: avisa e marca os campos');
    await conferir(pg, 'Novo conteúdo (janela)');
    await pg.fill('.janela [name="link"]', 'https://www.instagram.com/reel/DReel12345/?igsh=xyz');
    await pg.fill('.janela [name="titulo"]', 'Harmonização: como é feita');
    await pg.fill('.janela [name="resumo"]', 'O passo a passo do procedimento.');
    await pg.selectOption('.janela [name="tema"]', 'Harmonização');
    await pg.selectOption('.janela [name="procedimentoId"]', 'harmonizacao-facial');
    await pg.check('.janela [name="destaque"]');
    await pg.click('.janela [type="submit"]');
    await aviso(pg, /publicado na biblioteca/);
    await pg.click('[data-novo-bib]');
    await pg.fill('.janela [name="link"]', 'https://www.instagram.com/p/CPost98765/');
    await pg.fill('.janela [name="titulo"]', 'Protetor solar no inverno');
    await pg.selectOption('.janela [name="tema"]', 'Cuidados');
    await pg.click('.janela [type="submit"]');
    await pg.waitForFunction(() => document.querySelectorAll('[data-editar-bib]').length === 2, null, { timeout: 10000 });
    const bib = g.linhas('Biblioteca');
    verificar(bib.length === 2 && bib[0].link === 'https://www.instagram.com/reel/DReel12345/' && bib[0].procedimentoId === 'harmonizacao-facial' && bib[0].destaque === 'Sim', 'dois conteúdos salvos (link limpo, procedimento e destaque)');
    await pg.waitForFunction(() => document.querySelectorAll('[data-editar-bib]').length === 2, null, { timeout: 10000 });
    verificar(true, 'lista mostra os dois');
    await pg.selectOption('[data-filtro-tema]', 'Cuidados');
    verificar((await pg.$$('[data-editar-bib]')).length === 1, 'filtro por tema');
    await pg.selectOption('[data-filtro-tema]', '');
    await pg.screenshot({ path: path.join(SAIDA, 'v118-painel-biblioteca-computador.png'), fullPage: true });

    console.log('Painel › Site › Textos do site');
    await pg.click('[data-aba="textos"]');
    await pg.waitForSelector('[data-form-textos]');
    await pg.fill('[name="sobreTexto"]', 'Sou enfermeira esteta e cuido de cada pele com calma.\nAcredito em resultados naturais.');
    await pg.fill('[name="sobreFormacao"]', 'Enfermagem\nPós-graduação em Estética Avançada');
    await pg.click('[data-mais-dep]');
    await pg.fill('[data-dep-texto] >> nth=0', 'Atendimento maravilhoso, explicou tudo.');
    await pg.fill('[data-dep-nome] >> nth=0', 'Ana P.');
    await pg.click('[data-form-textos] [type="submit"]');
    await pg.waitForFunction(() => /reais e autorizadas/.test(document.querySelector('[data-form-textos] [data-erro]').textContent));
    verificar(true, 'avaliações só salvam com a confirmação de que são reais e autorizadas');
    await pg.check('[name="depAutorizados"]');
    await pg.click('[data-form-textos] [type="submit"]');
    await aviso(pg, /Textos do site salvos/);
    const cfg = Object.fromEntries(g.linhas('Config').map((r) => [r.chave, r.valor]));
    verificar(cfg.sobreTexto.startsWith('Sou enfermeira') && cfg.sobreFormacao.includes('Pós-graduação') && JSON.parse(cfg.depoimentos)[0].nome === 'Ana P.', 'textos, formação e avaliação gravados');
    await conferir(pg, 'Site › Textos do site');

    console.log('Antes e depois: publicar a partir das fotos da cliente');
    await ir(pg, 'clientes/CANA00001/fotos', '[data-galeria] [data-foto]');
    await pg.click('[data-galeria] [data-foto] >> nth=0');
    await pg.waitForSelector('.janela [data-comparar]');
    verificar(!(await pg.isVisible('.janela [data-publicar]')), '"Publicar no site" só aparece ao comparar duas fotos');
    const outra = await pg.$eval('.janela [data-comparar] option:nth-child(2)', (o) => o.value);
    await pg.selectOption('.janela [data-comparar]', outra);
    await pg.click('.janela [data-publicar]');
    await pg.waitForSelector('.janela [name="autorizacao"]');
    await pg.selectOption('.janela:has([name="autorizacao"]) [name="procedimentoId"]', 'harmonizacao-facial');
    await pg.fill('.janela [name="legenda"]', 'Depois de 1 sessão');
    await pg.fill('.janela [name="autorizacao"]', 'Termo de uso de imagem assinado em 10/12/2026');
    await pg.click('.janela:has([name="autorizacao"]) [type="submit"]');
    await pg.waitForFunction(() => /autorização assinada/.test(document.querySelector('.janela:has([name="autorizacao"]) [data-erro]').textContent));
    verificar(g.linhas('Galeria').length === 0, 'sem marcar a autorização, não publica');
    await conferir(pg, 'Publicar antes e depois (janela)');
    await pg.check('.janela [name="autorizada"]');
    await pg.click('.janela:has([name="autorizacao"]) [type="submit"]');
    await aviso(pg, /Publicado no site/);
    verificar(g.linhas('Galeria').length === 1 && g.linhas('Galeria')[0].autorizacao.includes('Termo'), 'publicado com a autorização anotada');
    await pg.keyboard.press('Escape');
    await ir(pg, 'site/antes-depois', '[data-despublicar]');
    const tx = await pg.textContent('[data-conteudo]');
    verificar(tx.includes('Harmonização facial') && tx.includes('Depois de 1 sessão') && tx.includes('Ana Teste'), 'Antes e depois no painel mostra o par, o procedimento e a cliente');
    await conferir(pg, 'Site › Antes e depois');
    await pg.screenshot({ path: path.join(SAIDA, 'v118-painel-antes-depois-computador.png'), fullPage: true });
    await comp.close();

    // ------------------------------------------------------------------ site (computador)
    console.log('Site: início, Biblioteca, Sobre, Antes e depois, procedimento');
    g.cache && Object.keys(g.cache).forEach((k) => delete g.cache[k]);
    const sc = await contexto(COMPUTADOR);
    let sp = await abrir(sc, '/');
    await sp.waitForSelector('[data-vitrine="biblioteca"] .bib-cartao');
    verificar(/Sou enfermeira esteta/.test(await sp.textContent('#sobre')), 'início: texto da Camila no lugar do espaço reservado');
    verificar(/Atendimento maravilhoso/.test(await sp.textContent('.depoimentos')) && !(await sp.textContent('.depoimentos')).includes('[Avaliação real'), 'início: avaliação publicada');
    verificar((await sp.$$('[data-vitrine="biblioteca"] .bib-cartao')).length === 1 && /Harmonização: como é feita/.test(await sp.textContent('[data-vitrine="biblioteca"]')), 'início: só o destaque da biblioteca');
    verificar((await sp.$$('[data-vitrine="galeria"] .antes-depois')).length === 1, 'início: antes e depois aparece');
    await conferir(sp, 'Início com a vitrine', 'computador');
    await sp.close();

    sp = await abrir(sc, '/biblioteca/');
    await sp.waitForSelector('[data-vitrine="biblioteca"] .bib-cartao');
    verificar((await sp.$$('.bib-cartao')).length === 2 && (await sp.$$('[data-bib-filtros] [data-tema]')).length === 3, 'biblioteca: 2 conteúdos e filtros Todos/Harmonização/Cuidados');
    verificar(!(await sp.$('iframe[src*="instagram"]')), 'nada do Instagram carrega antes de tocar');
    await sp.click('[data-bib-filtros] [data-tema="Cuidados"]');
    verificar((await sp.$$('.bib-cartao')).length === 1 && /Protetor solar/.test(await sp.textContent('[data-vitrine="biblioteca"]')), 'filtro por tema no site');
    await sp.click('[data-bib-filtros] [data-tema=""]');
    await sp.fill('[data-bib-busca]', 'harmonizacao');
    verificar((await sp.$$('.bib-cartao')).length === 1 && /1 conteúdo/.test(await sp.textContent('[data-bib-total]')), 'busca sem acento acha "Harmonização"');
    await sp.fill('[data-bib-busca]', '');
    verificar(await sp.getAttribute('a.bib-midia[href="https://www.instagram.com/reel/DReel12345/"]', 'target') === '_blank', '"Assistir no Instagram": a capa do reel abre o Instagram em outra aba');
    verificar(await sp.getAttribute('a.bib-midia[href="https://www.instagram.com/p/CPost98765/"]', 'rel') === 'noopener', '"Ver no Instagram": post abre em outra aba, com rel=noopener');
    verificar(!(await sp.$('iframe')), 'nenhum iframe do Instagram (ele bloqueia a incorporação)');
    await conferir(sp, 'Biblioteca', 'computador');
    await sp.screenshot({ path: path.join(SAIDA, 'v118-site-biblioteca-computador.png'), fullPage: true });
    await sp.close();

    sp = await abrir(sc, '/sobre/');
    await sp.waitForSelector('.formacao li');
    verificar(/Acredito em resultados naturais/.test(await sp.textContent('main')) && (await sp.$$('.formacao li')).length === 2, 'Sobre: apresentação e formação vindas do painel');
    await conferir(sp, 'Sobre', 'computador');
    await sp.screenshot({ path: path.join(SAIDA, 'v118-site-sobre-computador.png'), fullPage: true });
    await sp.close();

    sp = await abrir(sc, '/antes-e-depois/');
    await sp.waitForSelector('.antes-depois img');
    const alt = await sp.$$eval('.antes-depois img', (is) => is.map((i) => i.alt + '|' + i.naturalWidth));
    verificar(alt.length === 2 && alt.some((a) => a.startsWith('Antes: Harmonização facial')) && alt.some((a) => a.startsWith('Depois: Harmonização facial')) && alt.every((a) => !a.endsWith('|0')), 'Antes e depois: par com descrição e imagens carregadas');
    { // comparador deslizante
      const corte = () => sp.$eval('.comparar-antes', (i) => getComputedStyle(i).clipPath);
      verificar(/50%/.test(await corte()), 'comparador começa na metade');
      await sp.focus('[data-comparar]');
      for (let i = 0; i < 20; i++) await sp.keyboard.press('ArrowRight');
      verificar(/30%/.test(await corte()) && /70% antes/.test(await sp.getAttribute('[data-comparar]', 'aria-valuetext')), 'setas do teclado movem a barra (70% antes) e o leitor de tela é avisado');
      const cx = await sp.$eval('.comparar', (c) => { const r = c.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
      await sp.mouse.click(cx.x + cx.w * 0.2, cx.y + cx.h / 2);
      const v = Number(await sp.$eval('[data-comparar]', (i) => i.value));
      verificar(v >= 15 && v <= 25, 'tocar/arrastar na foto move a barra até o ponto (' + v + '%)');
      await sp.screenshot({ path: path.join(SAIDA, 'v123-site-comparador-computador.png') });
    }
    verificar(!(await sp.textContent('main')).includes('Ana'), 'Antes e depois: sem o nome da cliente');
    await conferir(sp, 'Antes e depois', 'computador');
    await sp.screenshot({ path: path.join(SAIDA, 'v118-site-antes-depois-computador.png'), fullPage: true });
    await sp.close();

    sp = await abrir(sc, '/procedimentos/harmonizacao-facial/');
    await sp.waitForSelector('[data-vitrine="galeria"] .antes-depois');
    await sp.waitForSelector('[data-vitrine="biblioteca"] .bib-cartao');
    verificar((await sp.$$('[data-vitrine="biblioteca"] .bib-cartao')).length === 1, 'procedimento: mostra o antes e depois e o conteúdo ligado a ele');
    await conferir(sp, 'Procedimento com vitrine', 'computador');
    await sp.close();
    sp = await abrir(sc, '/procedimentos/microagulhamento/');
    await espera(500);
    verificar(await sp.$$eval('[data-vitrine-bloco]', (bs) => bs.every((b) => b.hidden)), 'procedimento sem conteúdo: as seções novas ficam escondidas');
    await sp.close();
    await sc.close();

    // ------------------------------------------------------------------ site (celular)
    console.log('Site no celular: barra fixa de agendar');
    const scel = await contexto(CELULAR);
    sp = await abrir(scel, '/');
    verificar(!(await sp.isVisible('[data-barra-agendar] .botao')) && await sp.isVisible('.whats'), 'no topo: sem barra, com o botão do WhatsApp');
    await sp.evaluate(() => window.scrollTo(0, 900));
    await sp.waitForFunction(() => document.querySelector('[data-barra-agendar]').classList.contains('visivel'));
    await espera(400);
    verificar(await sp.isVisible('[data-barra-agendar] .botao') && !(await sp.isVisible('.whats')), 'ao rolar: barra "Agendar avaliação" + WhatsApp fixa embaixo');
    await conferir(sp, 'Início com a barra', 'celular');
    await sp.screenshot({ path: path.join(SAIDA, 'v118-site-inicio-celular.png') });
    await sp.close();
    for (const u of ['/biblioteca/', '/sobre/', '/antes-e-depois/', '/procedimentos/harmonizacao-facial/']) {
      sp = await abrir(scel, u);
      await espera(700);
      await conferir(sp, u, 'celular');
      if (u === '/biblioteca/') { verificar(await semRolagemLateral(sp), 'biblioteca no celular sem rolagem lateral'); await sp.screenshot({ path: path.join(SAIDA, 'v118-site-biblioteca-celular.png'), fullPage: true }); }
      if (u === '/antes-e-depois/') await sp.screenshot({ path: path.join(SAIDA, 'v118-site-antes-depois-celular.png'), fullPage: true });
      if (u === '/sobre/') await sp.screenshot({ path: path.join(SAIDA, 'v118-site-sobre-celular.png'), fullPage: true });
      await sp.close();
    }
    sp = await abrir(scel, '/agendar/');
    await sp.evaluate(() => window.scrollTo(0, 900));
    await espera(300);
    verificar(!(await sp.$('[data-barra-agendar]')), 'na página de agendar não tem a barra');
    await sp.close();

    // ------------------------------------------------------------------ painel no celular e parceira
    sp = await abrir(scel, '/gestao/');
    await entrar(sp, C);
    await ir(sp, 'site/biblioteca', '[data-novo-bib]');
    await conferir(sp, 'Site › Biblioteca', 'celular');
    await sp.screenshot({ path: path.join(SAIDA, 'v118-painel-biblioteca-celular.png'), fullPage: true });
    await scel.close();
    const pj = await contexto(CELULAR);
    sp = await abrir(pj, '/gestao/');
    await entrar(sp, JULIA);
    verificar(!(await sp.isVisible('.menu a.item[href="#site"]')), 'parceira não vê "Site" no menu');
    await sp.evaluate(() => { location.hash = 'site'; });
    await espera(500);
    verificar(!(await sp.$('[data-novo-bib]')), 'parceira não abre a tela Site pelo endereço');
    await pj.close();

    verificar(erros.length === 0, 'nenhum erro de JavaScript' + (erros.length ? ' → ' + erros.join(' | ') : ''));
  } catch (e) {
    verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | '));
  } finally {
    await nav.close();
    site.fechar && site.fechar();
    terminar();
  }
})();
