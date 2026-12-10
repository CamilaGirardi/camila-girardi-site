// V1.15 no navegador, com o código REAL do servidor (Google simulado): ajustes do teste de dia a dia.
// Menu em grupos ("Mais" fechado); Início com o dia primeiro e alertas "Fazer hoje" / "Quando puder";
// atendimento com o termo antes do procedimento; retorno na data certa; "Recebido" direto; sem erro ao trocar produto.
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
const C = S.CLINICA, JULIA = 'julia@example.com';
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
  P('salvarMembro', { token: adm.token, membro: { nome: 'Júlia Parceira', email: JULIA, papel: 'parceira', comissaoPct: 40 } });
  const agora = Date.now(), HOJE = iso(new Date()), ONTEM = iso(new Date(agora - 864e5));
  P('sync', { token: adm.token, desde: 0, mudancas: {
    procedimentos: [{ id: 'harmonizacao-facial', nome: 'Harmonização facial', duracaoMin: 90, preco: 1500, retornoDias: 15, materiais: JSON.stringify([{ produto: 'Ultravolume', qtd: 1 }]), updatedAt: agora },
      { id: 'toxina-botulinica-full-face', nome: 'Toxina botulínica full face', duracaoMin: 60, preco: 1200, updatedAt: agora }],
    estoque: [{ id: 'EULTRA001', produto: 'Ultravolume', unidade: 'seringa', lote: 'UV-2231', validade: '2028-03-01', custo: 600, minimo: 1, updatedAt: agora }],
    financeiro: [{ id: 'FANA00001', data: ONTEM, tipo: 'Entrada', categoria: 'Atendimentos', descricao: 'Harmonização facial — Ana Teste', valor: 1500, forma: 'Pix', status: 'Pago', pagoEm: ONTEM, clienteId: 'CANA00001', referencia: 'AANTES001', updatedAt: agora },
      { id: 'FANA00002', data: ONTEM, vencimento: iso(new Date(agora - 3 * 864e5)), tipo: 'Entrada', categoria: 'Atendimentos', descricao: 'Retoque — Ana Teste', valor: 200, forma: 'Pix', status: 'Pendente', clienteId: 'CANA00001', updatedAt: agora }],
    pacotes: [{ id: 'KANA00001', clienteId: 'CANA00001', nome: 'Ana Teste', procedimentoId: 'toxina-botulinica-full-face', procedimento: 'Toxina botulínica full face', sessoes: 3, valor: 3000, validade: iso(new Date(agora + 200 * 864e5)), updatedAt: agora }],
    movimentos: [{ id: 'MULTRA001', data: HOJE, estoqueId: 'EULTRA001', produto: 'Ultravolume', lote: 'UV-2231', quantidade: 4, tipo: 'Compra', custo: 2400, updatedAt: agora }],
    clientes: [{ id: 'CANA00001', nome: 'Ana Teste', telefone: '45999001100', email: 'ana@example.com', nascimento: '1990-05-20', cpf: '123.456.789-09', notas: 'Prefere horários de manhã.', credito: 50, updatedAt: agora },
      { id: 'CBETE0001', nome: 'Bete Teste', telefone: '45999001101', updatedAt: agora }],
    agendamentos: [
      { id: 'AHARMO001', data: HOJE, hora: '09:00', fim: '10:30', procedimentoId: 'harmonizacao-facial', procedimento: 'Harmonização facial', clienteId: 'CANA00001', nome: 'Ana Teste', email: 'ana@example.com', status: 'Confirmado', updatedAt: agora },
      { id: 'AANTES001', data: ONTEM, hora: '10:00', fim: '11:30', procedimentoId: 'harmonizacao-facial', procedimento: 'Harmonização facial', clienteId: 'CANA00001', nome: 'Ana Teste', status: 'Realizado', notas: 'Boa resposta, sem edema.', profissional: C,
        regioes: JSON.stringify({ pre: [{ r: 'Malar', p: 'Volume', ml: 1 }], tox: [{ r: 'Frontal', u: 10 }], toxProduto: 'Botox', obs: '' }), materiais: JSON.stringify([{ produto: 'Ultravolume', lote: 'UV-2231', validade: '2028-03-01', qtd: 1, unidade: 'seringa' }]), termoEm: '2026-12-09 10:05', updatedAt: agora },
      { id: 'AFUTURO01', data: iso(new Date(agora + 20 * 864e5)), hora: '15:00', fim: '16:00', procedimentoId: 'toxina-botulinica-full-face', procedimento: 'Toxina botulínica full face', clienteId: 'CANA00001', nome: 'Ana Teste', status: 'Confirmado', updatedAt: agora },
      { id: 'AJULIA001', data: ONTEM, hora: '14:00', fim: '15:00', procedimentoId: 'toxina-botulinica-full-face', procedimento: 'Toxina botulínica full face', clienteId: 'CBETE0001', nome: 'Bete Teste', status: 'Realizado', profissional: JULIA, updatedAt: agora },
    ],
  } });

  const API = site.url + '/api-servidor';
  async function contexto(tipo) {
    const ctx = await nav.newContext(tipo);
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
  const semToasts = (pg) => pg.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
  const pre = (raiz, r) => `${raiz} [data-reg-pre]:has([data-r="${r}"])`;
  const tox = (raiz, r) => `${raiz} [data-reg-tox]:has([data-r="${r}"])`;
  const ag = (id) => g.ags().find((a) => a.id === id);

  try {
    const cel = await contexto(CELULAR);
    let pg = await abrir(cel, '/gestao/');
    await entrar(pg, C);

    console.log('Início no celular');
    const yHoje = await pg.evaluate(() => { const h = [...document.querySelectorAll('[data-conteudo] h2')].find((x) => /Hoje e amanhã/.test(x.textContent)); return h ? h.getBoundingClientRect().top : 9999; });
    verificar(yHoje < 330, 'atendimentos do dia aparecem logo no topo (' + Math.round(yHoje) + 'px)');
    const ordem = await pg.$$eval('[data-conteudo] h2', (hs) => hs.map((h) => h.textContent.replace(/\s*\(\d+\)/, '')));
    verificar(ordem[0] === 'Hoje e amanhã' && ordem.includes('Fazer hoje'), 'ordem: Hoje e amanhã primeiro, depois o resto (' + ordem.join(' › ') + ')');
    const numY = await pg.evaluate(() => document.querySelector('.numeros--compactos').getBoundingClientRect().height);
    verificar(numY < 260, 'números do mês compactos (2 por linha)');
    const hoje = limpo(await pg.textContent('.cartao:has(h2:text-is("Fazer hoje"))'));
    verificar(/Geladeira|temperatura/i.test(hoje), '“Fazer hoje” traz a geladeira');
    const det = await pg.$('details.quando-puder');
    verificar(!det || !(await det.evaluate((d) => d.open)), '“Quando puder” começa fechado');
    if (det) verificar(/Segurança|Estoque|Cópia/.test(limpo(await det.textContent())) && !/Geladeira/.test(limpo(await det.textContent())), '“Quando puder” só com o que pode esperar');
    await conferir(pg, 'Início V1.15', 'celular');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v115-inicio-celular.png'), fullPage: true });

    console.log('Menu');
    await pg.click('[data-abrir-menu]'); await espera(300);
    const grupos = await pg.$$eval('.menu [data-grupo]:not([hidden])', (gs) => gs.map((g) => (g.querySelector('.menu-titulo, summary') || {}).textContent));
    verificar(grupos.join('|') === 'Dia a dia|Clínica|Dinheiro|Crescer|Mais', 'menu em grupos: ' + grupos.join(', '));
    verificar(await pg.isVisible('.menu a[href="#agenda"]') && !(await pg.isVisible('.menu a[href="#lgpd"]')), '“Mais” fechado: o raro não aparece de cara');
    const altura = await pg.evaluate(() => Math.round(document.querySelector('.menu-mais > summary').getBoundingClientRect().bottom));
    verificar(altura < 760, 'menu cabe na tela do celular sem rolar (' + altura + 'px)');
    await conferir(pg, 'Menu aberto', 'celular');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v115-menu-celular.png') });
    await pg.click('.menu-mais summary');
    await pg.click('.menu a[href="#lgpd"]');
    await pg.waitForFunction(() => location.hash === '#lgpd');
    await pg.click('[data-abrir-menu]'); await espera(300);
    verificar(await pg.evaluate(() => document.querySelector('.menu-mais').open), 'página dentro de “Mais” deixa o grupo aberto');
    await pg.keyboard.press('Escape');
    await cel.close();

    console.log('Atendimento no tablet');
    const tab = await contexto({ viewport: { width: 820, height: 1180 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
    pg = await abrir(tab, '/gestao/');
    await entrar(pg, C);
    await ir(pg, 'atendimento/AHARMO001', '[data-concluir]');
    const blocos = await pg.$$eval('.modo-atendimento .cartao h2', (hs) => hs.map((h) => h.textContent));
    const iT = blocos.findIndex((x) => /Termo/.test(x)), iP = blocos.findIndex((x) => /Produtos/.test(x));
    verificar(iT >= 0 && iT < iP, 'termo vem antes dos produtos (' + blocos.join(' › ') + ')');
    await pg.click('[data-mais]');
    const ult = '[data-m="produto"] >> nth=-1';
    await pg.fill(ult, 'Ultravolume');
    await pg.click('[data-m="qtd"] >> nth=-1');
    await espera(400);
    await pg.fill('[data-m="produto"] >> nth=-1', 'Ultravolume');
    await pg.dispatchEvent('[data-m="produto"] >> nth=-1', 'change');
    await pg.click('[data-concluir] [name="notas"]'); await espera(400);
    verificar(erros.length === 0, 'trocar o produto e tocar em outro campo: sem erro' + (erros.length ? ' → ' + erros.join(' | ') : ''));
    await pg.click('[data-tirar] >> nth=-1');
    await pg.click('[data-concluir] [type="submit"]');
    await pg.click('.janela [data-sim]');
    await pg.waitForSelector('[data-retorno]', { timeout: 15000 });
    await pg.click('[data-retorno]');
    await pg.waitForSelector('.janela [name="data"]');
    const esperado = iso(new Date(new Date(HOJE + 'T12:00').getTime() + 15 * 864e5));
    const dRet = await pg.inputValue('.janela [name="data"]');
    verificar(dRet === esperado || (new Date(esperado + 'T12:00').getDay() === 0 && dRet > esperado), 'retorno já vem na data dos dias de retorno (' + dRet + ')');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v115-retorno-tablet.png') });
    await pg.keyboard.press('Escape');

    console.log('Recebido direto');
    await ir(pg, 'clientes/CANA00001/financeiro', '[data-recebido="FANA00002"]');
    await pg.click('[data-recebido="FANA00002"]');
    await pg.waitForSelector('.janela [data-data]');
    await conferir(pg, 'Janela de recebimento');
    await pg.click('.janela [data-data] >> nth=0');
    await sincronizar(pg);
    verificar(g.linhas('Financeiro').find((f) => f.id === 'FANA00002').status === 'Pago', 'página da cliente: “Recebido” baixa o valor em 2 toques');
    P('sync', { token: adm.token, desde: 0, mudancas: { financeiro: [{ id: 'FANA00003', data: HOJE, vencimento: HOJE, tipo: 'Entrada', categoria: 'Atendimentos', descricao: 'Retoque 2 — Ana Teste', valor: 150, status: 'Pendente', clienteId: 'CANA00001', updatedAt: Date.now() }] } });
    await pg.evaluate(() => window.CGP.sincronizar()); await espera(1500);
    await pg.evaluate(() => window.CGP.lancamento('FANA00003'));
    await pg.waitForSelector('.janela [data-ja-recebido]');
    verificar(/recebido/i.test(await pg.textContent('.janela [data-ja-recebido]')), 'lançamento pendente aberto tem “Marcar como recebido”');
    await pg.click('.janela [data-ja-recebido]');
    await pg.waitForSelector('.janela [data-data]');
    await pg.click('.janela [data-data] >> nth=0');
    await sincronizar(pg);
    verificar(g.linhas('Financeiro').find((f) => f.id === 'FANA00003').status === 'Pago', '“Marcar como recebido” no lançamento funciona');
    verificar(erros.length === 0, 'nenhum erro de JavaScript (tablet)' + (erros.length ? ' → ' + erros.join(' | ') : ''));
    await tab.close();

    console.log('Parceira');
    const pc = await contexto(CELULAR);
    pg = await abrir(pc, '/gestao/');
    await entrar(pg, JULIA);
    await pg.click('[data-abrir-menu]'); await espera(300);
    const gJ = await pg.$$eval('.menu [data-grupo]:not([hidden])', (gs) => gs.map((g) => (g.querySelector('.menu-titulo, summary') || {}).textContent));
    verificar(!gJ.includes('Dinheiro') && gJ.includes('Dia a dia'), 'parceira: grupo sem itens dela some (' + gJ.join(', ') + ')');
    await conferir(pg, 'Menu da parceira', 'celular');
    verificar(erros.length === 0, 'nenhum erro de JavaScript (parceira)' + (erros.length ? ' → ' + erros.join(' | ') : ''));
    await pc.close();
  } catch (e) {
    verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | '));
  } finally {
    await nav.close();
    site.fechar && site.fechar();
    terminar();
  }
})();
