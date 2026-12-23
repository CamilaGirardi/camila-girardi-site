// V1.24 no navegador, com o código REAL do servidor (Google simulado): depoimento autorizado na pesquisa vira sugestão
// no painel; site sem internet (páginas visitadas abrem, pedido de agendamento vai pelo WhatsApp); cuidados em PDF.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { servidorEstatico, axe, verificar, terminar } = require('./util');
const S = require('./simulador/servidor');

const CELULAR = { viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const COMPUTADOR = { viewport: { width: 1366, height: 900 } };
const SAIDA = path.join(__dirname, 'saida');
fs.mkdirSync(SAIDA, { recursive: true });
if (!S.temCodigo()) { console.log('FALHA  código do servidor não encontrado em ' + S.PASTA); process.exit(1); }
const C = S.CLINICA;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const site = await servidorEstatico();
  const nav = await chromium.launch();
  const g = S.novo({ soEmail: true });
  g.config('enderecoSite', site.url + '/');
  // Maria fez o atendimento e recebeu a pesquisa
  g.definirAgora('2026-12-20 09:00');
  g.post({ acao: 'agendar', procedimento: 'microagulhamento', data: '2026-12-21', hora: '10:00', nome: 'Maria Tereza Alves', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true, origem: 'teste' });
  g.post({ acao: 'executar', t: g.token(g.ultimo(C, /Novo pedido/), 'acao/') });
  const at = g.links(g.ultimo(C, /Confirmado:/)).filter((u) => u.includes('acao/')).map((u) => u.split('t=')[1]);
  g.definirAgora('2026-12-21 11:30'); g.post({ acao: 'executar', t: at[0] });
  g.definirAgora('2026-12-22 10:00'); g.rodar('rotinaHoraria');
  const tPesq = g.token(g.ultimo('maria@example.com', /Como foi/), 'pesquisa/');

  const API = site.url + '/api-servidor';
  async function contexto(tipo, extra) {
    const ctx = await nav.newContext(tipo);
    await ctx.addInitScript((o) => { try { localStorage.setItem('cg-api-teste', o.api); if (o.sw) localStorage.setItem('cg-sw-teste', '1'); } catch (e) { /* quadro isolado */ } }, { api: API, sw: !!(extra && extra.sw) });
    await ctx.route('**/api-servidor**', async (route) => {
      const req = route.request();
      g.definirAgora(Date.now());
      return route.fulfill({ json: req.method() === 'GET' ? g.get(Object.fromEntries(new URL(req.url()).searchParams)) : g.post(req.postData()) });
    });
    return ctx;
  }
  const erros = [];
  async function abrir(ctx, url) {
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => erros.push(url + ': ' + e.message));
    await pg.goto(site.url + url, { waitUntil: 'networkidle' });
    return pg;
  }
  async function conferir(pg, nome) {
    const v = await axe(pg);
    verificar(v.length === 0, nome + ': sem problemas de acessibilidade' + (v.length ? ' → ' + v.map((x) => x.id).join(' | ') : ''));
  }

  try {
    console.log('Pesquisa: a cliente autoriza publicar o comentário');
    const cel = await contexto(CELULAR);
    let sp = await abrir(cel, '/pesquisa/?t=' + tPesq);
    await sp.waitForSelector('[data-form="pesquisa"] [name="nota"]');
    await sp.check('[name="nota"][value="10"]', { force: true });
    await sp.fill('[name="comentario"]', 'A Camila é cuidadosa e explica tudo. Resultado natural!');
    verificar(await sp.isVisible('[name="autorizaPublicar"]') && !(await sp.isChecked('[name="autorizaPublicar"]')), 'autorização para publicar aparece desmarcada (opcional)');
    await sp.check('[name="autorizaPublicar"]');
    await conferir(sp, 'Pesquisa');
    await sp.click('[data-form="pesquisa"] [type="submit"]');
    await sp.waitForSelector('[data-ok]:not([hidden])');
    verificar(g.linhas('Pesquisas')[0].autorizaPublicar === 'Sim', 'resposta gravada com a autorização');
    await sp.close();

    console.log('Painel › Site › Textos: sugestão vinda da pesquisa');
    const comp = await contexto(COMPUTADOR);
    const pg = await abrir(comp, '/gestao/');
    await pg.waitForFunction(() => document.querySelector('form[data-etapa="senha"] [type=submit]').textContent.includes('e-mail'));
    await pg.fill('form[data-etapa="senha"] [name="email"]', C);
    await pg.click('form[data-etapa="senha"] [type="submit"]');
    await pg.waitForURL(/painel\.html/);
    await pg.waitForFunction(() => /Sincronizado/.test(document.querySelector('[data-status]').textContent), null, { timeout: 15000 });
    await pg.evaluate(() => { location.hash = 'site/textos'; });
    await pg.waitForSelector('[data-sugestao]');
    const tx = await pg.textContent('[data-sugestoes]');
    verificar(/cuidadosa e explica tudo/.test(tx) && /Maria A\./.test(tx) && !/Tereza|maria@/.test(tx), 'sugestão com o comentário e só "Maria A."');
    await conferir(pg, 'Painel › Site › Textos com sugestão');
    await pg.screenshot({ path: path.join(SAIDA, 'v124-painel-sugestao.png'), fullPage: true });
    await pg.click('[data-usar-sugestao]');
    await pg.waitForFunction(() => !document.querySelector('[data-sugestao]'));
    const dep = await pg.$$eval('[data-dep]', (fs2) => fs2.map((f) => f.querySelector('[data-dep-nome]').value + '|' + f.querySelector('[data-dep-texto]').value));
    verificar(dep.length === 1 && dep[0].startsWith('Maria A.|A Camila é cuidadosa'), '"Usar no site" preenche uma avaliação');
    await pg.check('[name="depAutorizados"]');
    await pg.click('[data-form-textos] [type="submit"]');
    await pg.waitForFunction(() => /salv/i.test((document.querySelector('.avisos') || {}).textContent || ''), null, { timeout: 10000 });
    const vit = g.get({ acao: 'vitrine' });
    verificar(vit.depoimentos.length === 1 && vit.depoimentos[0].nome === 'Maria A.', 'avaliação publicada no site');
    verificar(/^publicada/.test(g.linhas('Pesquisas')[0].sugestaoVista), 'sugestão marcada como publicada');
    await pg.close();

    console.log('Site sem internet');
    const off = await contexto(CELULAR, { sw: true });
    sp = await abrir(off, '/procedimentos/microagulhamento/');
    await sp.evaluate(() => navigator.serviceWorker.ready);
    await sp.reload({ waitUntil: 'networkidle' });
    verificar(await sp.evaluate(() => !!navigator.serviceWorker.controller), 'service worker do site ativo');
    await off.setOffline(true);
    await sp.goto(site.url + '/procedimentos/microagulhamento/');
    verificar(/Microagulhamento/.test(await sp.textContent('h1')), 'sem internet: página já visitada abre');
    verificar(await sp.evaluate(() => getComputedStyle(document.body).fontFamily.length > 0 && !!document.querySelector('link[rel=stylesheet]').sheet), 'sem internet: com o visual do site');
    await sp.goto(site.url + '/glossario/');
    verificar(/sem internet/i.test(await sp.textContent('h1')) && !!(await sp.$('a[href^="https://wa.me/"]')), 'sem internet: página nunca aberta mostra o aviso com o WhatsApp');
    await sp.screenshot({ path: path.join(SAIDA, 'v124-sem-internet-celular.png') });
    verificar(!(await sp.evaluate(() => [...document.styleSheets].some((s) => { try { return !s.cssRules.length; } catch (e) { return true; } }))), 'aviso sem internet com o estilo carregado');
    await off.setOffline(false);
    await sp.close();

    console.log('Agendar sem internet: pedido pronto para o WhatsApp');
    const ag = await contexto(CELULAR);
    sp = await abrir(ag, '/agendar/?procedimento=microagulhamento');
    await sp.waitForSelector('[data-hora]');
    await sp.click('[data-hora]');
    await sp.fill('[name="nome"]', 'Lia Sem Sinal');
    await sp.fill('[name="telefone"]', '45988887777');
    await sp.fill('[name="email"]', 'lia@example.com');
    await sp.check('[name="aceite"]');
    await ag.setOffline(true);
    await ag.route('**/api-servidor**', (r) => r.abort('internetdisconnected')); // o simulador não sabe que caiu a internet
    await sp.click('[type="submit"]');
    await sp.waitForSelector('[data-erro]:not([hidden]) [data-whats-pedido]');
    const href = await sp.getAttribute('[data-erro] [data-whats-pedido]', 'href');
    verificar(/sem internet/i.test(await sp.textContent('[data-erro]')) && /wa\.me/.test(href) && decodeURIComponent(href).includes('Lia Sem Sinal'), 'sem internet: aviso claro e botão do WhatsApp com o pedido');
    await ag.setOffline(false);
    await sp.close();

    console.log('Cuidados: salvar em PDF ou imprimir');
    sp = await abrir(comp, '/cuidados/microagulhamento/');
    verificar(await sp.isVisible('[data-imprimir]') && !(await sp.isVisible('.impressao-topo')), 'na tela: botão "Salvar em PDF ou imprimir"; cabeçalho de impressão escondido');
    await sp.evaluate(() => { window.__impresso = 0; window.print = () => { window.__impresso++; }; });
    await sp.click('[data-imprimir]');
    verificar(await sp.evaluate(() => window.__impresso === 1), 'botão abre a impressão do navegador');
    await sp.emulateMedia({ media: 'print' });
    verificar(await sp.isVisible('.impressao-topo') && !(await sp.isVisible('.topo')) && !(await sp.isVisible('[data-imprimir]')) && !(await sp.isVisible('.rodape')), 'na impressão: marca e título no topo; menu, rodapé e botões somem');
    const pdf = await sp.pdf({ format: 'A4' });
    verificar(pdf.toString('latin1').match(/\/Type \/Page[^s]/g).length === 1, 'PDF dos cuidados cabe em 1 página A4');
    await conferir(sp, 'Cuidados (impressão)');
    await sp.close();

    verificar(erros.length === 0, 'nenhum erro de JavaScript' + (erros.length ? ': ' + erros.slice(0, 3).join(' | ') : ''));
  } catch (e) {
    verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | '));
  } finally {
    await nav.close(); site.fechar();
    terminar();
  }
})();
