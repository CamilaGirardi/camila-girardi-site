// V1.16 no navegador, com o código REAL do servidor (Google simulado): Categoria como lista para escolher
// (com "Outra…") e valores em R$ com "R$" na frente e formato de dinheiro (1.500,00), gravando o número certo.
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

    console.log('Lançamento: categoria e valor');
    await ir(pg, 'financeiro', '[data-novo="Entrada"]');
    await pg.click('[data-novo="Entrada"]');
    await pg.waitForSelector('.janela select[name="categoria"]');
    const opcoes = await pg.$$eval('.janela select[name="categoria"] option', (os) => os.map((o) => o.textContent));
    verificar(opcoes.includes('Atendimentos') && opcoes.includes('Pacotes') && opcoes.some((o) => /Outra/.test(o)), 'categoria é uma lista com as opções (' + opcoes.length + ')');
    verificar(await pg.isVisible('.janela .dinheiro'), 'campo de valor com “R$” na frente');
    await pg.fill('.janela [name="descricao"]', 'Venda de protetor');
    await pg.fill('.janela [name="valor"]', '1500');
    await pg.click('.janela [name="descricao"]');
    verificar(await pg.inputValue('.janela [name="valor"]') === '1.500,00', 'valor vira 1.500,00 ao sair do campo');
    await pg.selectOption('.janela select[name="categoria"]', '__outra');
    verificar(await pg.isVisible('.janela [name="categoriaOutra"]'), '“Outra…” abre o campo para escrever');
    await pg.fill('.janela [name="categoriaOutra"]', 'Venda de cosméticos');
    await conferir(pg, 'Lançamento novo', 'celular');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v116-lancamento-celular.png') });
    await pg.click('.janela [type="submit"]');
    await sincronizar(pg);
    const f = g.linhas('Financeiro').find((x) => x.descricao === 'Venda de protetor');
    verificar(f && Number(f.valor) === 1500 && f.categoria === 'Venda de cosméticos', 'grava 1500 e a categoria nova');
    await pg.click('[data-novo="Entrada"]');
    await pg.waitForSelector('.janela select[name="categoria"]');
    verificar((await pg.$$eval('.janela select[name="categoria"] option', (os) => os.map((o) => o.textContent))).includes('Venda de cosméticos'), 'categoria nova aparece na lista da próxima vez');
    await pg.fill('.janela [name="descricao"]', 'Centavos');
    await pg.fill('.janela [name="valor"]', '89,9');
    await pg.click('.janela [name="descricao"]');
    verificar(await pg.inputValue('.janela [name="valor"]') === '89,90', '89,9 vira 89,90');
    await pg.click('.janela [type="submit"]');
    await sincronizar(pg);
    verificar(Number(g.linhas('Financeiro').find((x) => x.descricao === 'Centavos').valor) === 89.9, 'grava 89,90 certo');

    console.log('Outros valores em R$');
    await ir(pg, 'atendimento/AHARMO001', '[data-concluir]');
    verificar(await pg.inputValue('[data-concluir] [name="valor"]') === '1.500,00' && !!(await pg.$('[data-concluir] .dinheiro')), 'atendimento: valor 1.500,00 com R$');
    await pg.evaluate(() => window.CGP.abrirAgendamento('AHARMO001'));
    await pg.waitForSelector('.janela [name="valor"]');
    await pg.fill('.janela [name="valor"]', '1.750,5');
    await pg.click('.janela [name="notas"]');
    verificar(await pg.inputValue('.janela [name="valor"]') === '1.750,50', 'agendamento: 1.750,5 vira 1.750,50');
    await pg.click('.janela [data-notas] [type="submit"]');
    await sincronizar(pg);
    verificar(Number(g.ags().find((a) => a.id === 'AHARMO001').valor) === 1750.5, 'agendamento grava 1750,50');
    await ir(pg, 'configuracoes/despesas', '[data-form-despesas]');
    const cats = await pg.$$eval('[data-form-despesas] select[name="categoria"] >> nth=0 >> option', (os) => os.length).catch(async () => (await pg.$$('[data-form-despesas] select[name="categoria"] option')).length);
    verificar(cats >= 10 && (await pg.$$('[data-form-despesas] .dinheiro')).length >= 1, 'despesas fixas: categoria em lista e valor com R$');
    await conferir(pg, 'Despesas fixas', 'celular');
    verificar(erros.length === 0, 'nenhum erro de JavaScript' + (erros.length ? ' → ' + erros.join(' | ') : ''));
    await cel.close();
  } catch (e) {
    verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | '));
  } finally {
    await nav.close();
    site.fechar && site.fechar();
    terminar();
  }
})();
