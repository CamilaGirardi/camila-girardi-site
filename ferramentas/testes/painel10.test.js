// V1.12 no navegador, com o código REAL do servidor (Google simulado): Geladeira e limpeza.
// 1. Geladeira: anotar mínima, máxima e atual por período; conferência dos números; fora da faixa pede a providência.
// 2. Limpeza diária e terminal com a lista de itens; editar.
// 3. Relatório do dia e do mês para imprimir e assinar (gera também o PDF).
// 4. Alertas no Início; a parceira registra pelo celular e não mexe no que a Camila anotou.
// Acessibilidade, celular sem rolagem lateral, nenhum erro de JavaScript, prints.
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
const C = S.CLINICA;
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const limpo = (t) => String(t).replace(/\s+/g, ' ');

(async () => {
  const site = await servidorEstatico();
  const nav = await chromium.launch();
  const g = S.novo({ soEmail: true });
  g.definirAgora(Date.now());
  g.config('enderecoSite', site.url + '/');
  const P = (op, d) => g.post(Object.assign({ acao: 'painel', op }, d || {}));
  const adm = P('entrar', { email: C });
  P('salvarMembro', { token: adm.token, membro: { nome: 'Júlia Parceira', email: 'julia@example.com', papel: 'parceira', comissaoPct: 40 } });
  const HOJE = iso(new Date()), MES = HOJE.slice(0, 7);

  const API = site.url + '/api-servidor';
  async function contexto(tipo) {
    const ctx = await nav.newContext(Object.assign({ acceptDownloads: true }, tipo));
    await ctx.addInitScript((u) => { try { localStorage.setItem('cg-api-teste', u); } catch (e) { /* quadro isolado */ } }, API);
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
    pg.on('pageerror', (e) => erros.push(url + ': ' + e.message + ' @ ' + String(e.stack).split('\n').slice(1, 3).join(' ')));
    await pg.goto(site.url + url, { waitUntil: 'networkidle' });
    return pg;
  }
  const sincronizado = (pg) => pg.waitForFunction(() => /Sincronizado/.test(document.querySelector('[data-status]').textContent), null, { timeout: 15000 });
  const sincronizar = async (pg) => { await espera(900); await pg.evaluate(() => window.CGP.sincronizar()); await sincronizado(pg); };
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
  const texto = async (pg, sel) => limpo(await pg.textContent(sel || '[data-conteudo]'));
  const semToasts = (pg) => pg.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
  const toast = async (pg) => limpo(await pg.evaluate(() => [].map.call(document.querySelectorAll('.toast'), (t) => t.textContent).join(' | ')));
  async function anotar(pg, periodo, v) {
    const f = `form[data-temp="${periodo}"]`;
    for (const k of ['minima', 'maxima', 'atual', 'providencia']) if (k in v) await pg.fill(`${f} [name="${k}"]`, v[k]);
    await pg.click(`${f} [type="submit"]`);
    await espera(200);
  }

  try {
    console.log('Geladeira (computador)');
    const comp = await contexto(COMPUTADOR);
    let pg = await abrir(comp, '/gestao/');
    await entrar(pg, C);
    verificar(await pg.isVisible('.menu a[href="#controles"]'), 'menu: Geladeira e limpeza');
    await ir(pg, 'controles', 'form[data-temp="manha"]');
    verificar((await texto(pg)).includes('Faixa permitida: 2 °C a 8 °C'), 'mostra a faixa permitida (padrão 2 °C a 8 °C)');
    await conferir(pg, 'Geladeira');
    // conferências dos números
    await anotar(pg, 'manha', { minima: '', maxima: '6', atual: '4' });
    verificar(/Preencha a mínima/.test(await texto(pg, 'form[data-temp="manha"] [data-erro]')), 'sem a mínima: pede para preencher');
    await anotar(pg, 'manha', { minima: '3,5', maxima: '6', atual: '7' });
    verificar(/entre a mínima e a máxima/.test(await texto(pg, 'form[data-temp="manha"] [data-erro]')), 'atual fora do intervalo do termômetro: avisa');
    await anotar(pg, 'manha', { minima: '3,5', maxima: '6', atual: '4,5' });
    await pg.waitForSelector('form[data-temp="manha"] .selo--verde');
    verificar(/Manhã: temperatura anotada/.test(await toast(pg)), 'manhã anotada: Na faixa');
    // fora da faixa
    await anotar(pg, 'tarde', { minima: '4', maxima: '9,5', atual: '9' });
    verificar(/providência/.test(await texto(pg, 'form[data-temp="tarde"] [data-erro]')), 'fora da faixa sem providência: pede a providência');
    await anotar(pg, 'tarde', { minima: '4', maxima: '9,5', atual: '9', providencia: 'Porta encostada; fechada e conferida 30 min depois (5 °C).' });
    await pg.waitForSelector('form[data-temp="tarde"] .selo--vermelho');
    verificar(/FORA DA FAIXA/.test(await toast(pg)), 'tarde anotada com aviso de fora da faixa');
    verificar((await texto(pg, '.tab-controle')).includes('4,5 °C') && (await pg.$$('.tab-controle td.fora')).length === 1, 'últimos 7 dias: valores e o fora da faixa marcado');
    await sincronizar(pg);
    const temps = g.linhas('Temperaturas');
    verificar(temps.length === 2 && temps.some((x) => x.id === HOJE + '-tarde' && x.foraFaixa === 'Sim' && /Porta/.test(x.providencia) && Number(x.atual) === 9), 'planilha: as duas anotações, a da tarde fora da faixa com a providência');
    verificar(temps.every((x) => x.registradoPor === C && x.quem), 'planilha: quem anotou');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v112-geladeira.png'), fullPage: true });
    // corrigir: mesmo período, sem duplicar
    await anotar(pg, 'manha', { minima: '3,5', maxima: '6', atual: '5' });
    await sincronizar(pg);
    verificar(g.linhas('Temperaturas').length === 2 && Number(g.linhas('Temperaturas').find((x) => x.id === HOJE + '-manha').atual) === 5, 'corrigir a manhã não duplica');

    console.log('Limpeza (computador)');
    await ir(pg, 'controles/limpeza', 'form[data-limp="Diária"]');
    await conferir(pg, 'Limpeza');
    await pg.click('form[data-limp="Diária"] [type="submit"]');
    verificar(/Marque o que foi limpo/.test(await texto(pg, 'form[data-limp="Diária"] [data-erro]')), 'sem itens marcados: pede para marcar');
    await pg.click('form[data-limp="Diária"] [data-todos]');
    await pg.fill('form[data-limp="Diária"] [name="produtos"]', 'Detergente neutro e álcool 70%');
    await pg.click('form[data-limp="Diária"] [type="submit"]');
    await pg.waitForSelector('form[data-limp="Diária"] .selo--verde');
    const nTerm = (await pg.$$('form[data-limp="Terminal"] [name="item"]')).length;
    const caixas = await pg.$$('form[data-limp="Terminal"] [name="item"]');
    await caixas[0].check(); await caixas[2].check();
    await pg.fill('form[data-limp="Terminal"] [name="quem"]', 'Rosa Limpeza');
    await pg.fill('form[data-limp="Terminal"] [name="observacao"]', 'Ar-condicionado fica para a próxima semana (técnico).');
    await pg.click('form[data-limp="Terminal"] [type="submit"]');
    await pg.waitForFunction(() => /Rosa Limpeza/.test(document.querySelector('[data-conteudo]').textContent));
    verificar(/2 de 8 itens/.test(await texto(pg)) && nTerm === 8, 'histórico: terminal com 2 de 8 itens');
    await sincronizar(pg);
    let limps = g.linhas('Limpezas');
    verificar(limps.length === 2 && limps.some((x) => x.tipo === 'Diária' && JSON.parse(x.itens).every((i) => i.ok) && /álcool/.test(x.produtos)), 'planilha: diária com todos os itens e os produtos');
    verificar(limps.some((x) => x.tipo === 'Terminal' && x.quem === 'Rosa Limpeza' && JSON.parse(x.itens).filter((i) => i.ok).length === 2), 'planilha: terminal com quem fez e os itens marcados');
    // editar a terminal
    const idT = limps.find((x) => x.tipo === 'Terminal').id;
    await pg.click(`[data-editar-limp="${idT}"]`);
    await pg.waitForSelector('form[data-limp="Terminal"] [data-cancelar-edicao]');
    await pg.click('form[data-limp="Terminal"] [data-todos]');
    await pg.click('form[data-limp="Terminal"] [type="submit"]');
    await sincronizar(pg);
    limps = g.linhas('Limpezas');
    verificar(limps.length === 2 && JSON.parse(limps.find((x) => x.id === idT).itens).every((i) => i.ok), 'editar a terminal: todos os itens, sem duplicar');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v112-limpeza.png'), fullPage: true });

    console.log('Relatórios para imprimir');
    await ir(pg, 'controles/relatorio', '.relatorio-controle');
    verificar(await pg.getAttribute('[data-rel-modo="dia"]', 'aria-pressed') === 'true' && !!(await pg.$('[data-rel-dia]')), 'relatório abre no dia (o que se imprime todo dia)');
    await pg.click('[data-rel-modo="mes"]'); await pg.waitForSelector('[data-rel-mes]');
    let rel = await texto(pg, '.relatorio-controle');
    verificar(rel.includes('Controle de temperatura da geladeira') && rel.includes('Registro de limpeza da sala'), 'relatório do mês: geladeira e limpeza');
    verificar(rel.includes('COREN-PR 499884') && rel.includes('Data: ____/____/________'), 'com a responsável técnica e espaço para assinar');
    verificar(rel.includes('fora da faixa (mín. 4, máx. 9,5, atual 9)') && rel.includes('Porta encostada'), 'ocorrências: o fora da faixa com a providência');
    verificar((await pg.$$('.rel-folha')).length === 2 && (await pg.$$eval('.rel-folha:first-child tbody tr', (t) => t.length)) >= 28, 'uma folha por assunto, um dia por linha');
    verificar(rel.includes('Rosa Limpeza · 2 de 8 itens') === false && /Rosa Limpeza · 8 de 8 itens/.test(rel) && rel.includes('Ar-condicionado fica para a próxima semana'), 'limpeza terminal do mês: quem, itens e observação');
    await conferir(pg, 'Relatório do mês');
    await pg.emulateMedia({ media: 'print' });
    verificar(await pg.isHidden('.menu') && await pg.isHidden('[data-imprimir]') && await pg.isHidden('.abas') && await pg.isVisible('.rel-folha'), 'na impressão: sem menu nem botões');
    await pg.pdf({ path: path.join(SAIDA, 'v112-relatorio-mes.pdf'), format: 'A4', printBackground: true });
    await pg.screenshot({ path: path.join(SAIDA, 'v112-relatorio-mes-impressao.png'), fullPage: true });
    await pg.emulateMedia({ media: 'screen' });
    await pg.click('[data-rel-modo="dia"]');
    await pg.waitForSelector('[data-rel-dia]');
    rel = await texto(pg, '.relatorio-controle');
    verificar(rel.includes('Controle diário: geladeira e limpeza') && rel.includes('Fora da faixa') && rel.includes('Na faixa') && /Noite\s*não anotado/.test(rel), 'relatório do dia: os três períodos (noite ainda não anotada)');
    verificar((await pg.$$('.rel-limp')).length === 2, 'relatório do dia: as duas limpezas com a lista de itens');
    await conferir(pg, 'Relatório do dia');
    await pg.emulateMedia({ media: 'print' });
    await pg.pdf({ path: path.join(SAIDA, 'v112-relatorio-dia.pdf'), format: 'A4', printBackground: true });
    await pg.emulateMedia({ media: 'screen' });
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v112-relatorio-dia.png'), fullPage: true });

    console.log('Alertas no Início');
    await ir(pg, 'inicio', '[data-conteudo] h1');
    const ini = await texto(pg);
    verificar(/Temperatura fora da faixa hoje \(tarde\)/.test(ini), 'Início: temperatura fora da faixa hoje');
    verificar(!/limpeza terminal/i.test(ini), 'Início: terminal em dia, sem alerta');

    console.log('Configurações: faixa e itens');
    await ir(pg, 'configuracoes', '[name="tempMin"]');
    await pg.fill('[name="tempMax"]', '10');
    await pg.click('form[data-form-config] [type="submit"]');
    await pg.waitForFunction(() => /Configurações salvas/.test([].map.call(document.querySelectorAll('.toast'), (t) => t.textContent).join(' ')), null, { timeout: 15000 });
    await espera(800);
    await ir(pg, 'controles/geladeira', 'form[data-temp="tarde"]');
    verificar((await texto(pg)).includes('Faixa permitida: 2 °C a 10 °C') && await pg.isVisible('form[data-temp="tarde"] .selo--verde'), 'faixa nova (2 a 10 °C): a tarde passa a ficar na faixa');
    verificar(erros.length === 0, 'nenhum erro de JavaScript (computador)' + (erros.length ? ' → ' + erros.join(' | ') : ''));
    await comp.close();

    console.log('Parceira no celular');
    const cel = await contexto(CELULAR);
    pg = await abrir(cel, '/gestao/');
    await entrar(pg, 'julia@example.com');
    verificar(await pg.evaluate(() => !document.querySelector('.menu a[href="#controles"]').hidden), 'a parceira vê Geladeira e limpeza');
    await ir(pg, 'controles', 'form[data-temp="noite"]');
    verificar(await pg.isDisabled('form[data-temp="manha"] [type="submit"]'), 'não altera a anotação da Camila (botão desligado)');
    await anotar(pg, 'noite', { minima: '3', maxima: '5', atual: '4' });
    await pg.waitForSelector('form[data-temp="noite"] .selo--verde');
    await sincronizar(pg);
    const noite = g.linhas('Temperaturas').find((x) => x.id === HOJE + '-noite');
    verificar(noite && noite.registradoPor === 'julia@example.com' && noite.quem === 'Júlia Parceira', 'a noite anotada pela Júlia, no nome dela');
    await conferir(pg, 'Geladeira', 'celular');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v112-geladeira-celular.png'), fullPage: true });
    await ir(pg, 'controles/limpeza', 'form[data-limp="Diária"]');
    await conferir(pg, 'Limpeza', 'celular');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v112-limpeza-celular.png'), fullPage: true });
    await ir(pg, 'controles/relatorio', '.relatorio-controle');
    await conferir(pg, 'Relatório', 'celular');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v112-relatorio-celular.png'), fullPage: false });
    verificar(erros.length === 0, 'nenhum erro de JavaScript (celular)' + (erros.length ? ' → ' + erros.join(' | ') : ''));
    await cel.close();
    void MES;
  } catch (e) {
    verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | '));
  } finally {
    await nav.close();
    site.fechar && site.fechar();
    terminar();
  }
})();
