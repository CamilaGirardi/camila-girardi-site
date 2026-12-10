// V1.14 no navegador, com o código REAL do servidor (Google simulado): página da cliente com tudo dela, por abas.
// Resumo, Agenda, Prontuário, Saúde e anamnese, Financeiro, Fotos, Documentos, Histórico; ligações com Início,
// Agenda, Atendimento e Financeiro; impressão do prontuário; parceira; computador e celular.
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
    procedimentos: [{ id: 'harmonizacao-facial', nome: 'Harmonização facial', duracaoMin: 90, preco: 1500, materiais: JSON.stringify([{ produto: 'Ultravolume', qtd: 1 }]), updatedAt: agora },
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

  const ABAS = ['resumo', 'agenda', 'prontuario', 'saude', 'financeiro', 'fotos', 'documentos', 'historico'];
  try {
    const comp = await contexto(COMPUTADOR);
    let pg = await abrir(comp, '/gestao/');
    await entrar(pg, C);

    console.log('Do Início para a página da cliente');
    await ir(pg, 'inicio', '.nome-cli');
    await pg.click('.nome-cli[href="#clientes/CANA00001"]');
    await pg.waitForSelector('.pagina-cli');
    let t = limpo(await pg.textContent('.pagina-cli'));
    verificar(t.includes('Ana Teste') && /\d{2} anos/.test(t), 'nome do Início abre a página dela (com a idade)');
    verificar(await pg.isVisible('.cli-acoes a[href="#atendimento/AHARMO001"]'), 'atendimento de hoje: botão “Atender agora” no topo');
    verificar(!(await pg.$('[data-cli]')), 'a página ocupa a tela toda (sem a lista ao lado)');
    verificar(t.includes('Prefere horários de manhã.') && t.includes('Boa resposta, sem edema.') && t.includes('Malar 1 ml') && t.includes('3 sessões'), 'Resumo: anotações, último atendimento por região e pacote ativo');
    verificar(t.includes('Em aberto') && t.includes('vencido R$ 200,00'), 'Resumo: valor em aberto e vencido');

    console.log('Abas');
    for (const a of ABAS) {
      await pg.click('[data-aba="' + a + '"]');
      if (a === 'historico') await pg.waitForFunction(() => /E-mails enviados/.test(document.querySelector('[role=tabpanel]').textContent));
      else await espera(250);
      verificar(await pg.evaluate((x) => location.hash.endsWith('/' + x), a) && await pg.getAttribute('[data-aba="' + a + '"]', 'aria-selected') === 'true', 'aba ' + a + ': abre e fica no endereço');
      await conferir(pg, 'Página da cliente / ' + a);
      if (['resumo', 'prontuario', 'financeiro', 'agenda'].includes(a)) { await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v114-cliente-' + a + '.png'), fullPage: true }); }
      if (a === 'agenda') { t = limpo(await pg.textContent('[role=tabpanel]')); verificar(t.includes('Próximos') && t.includes('Toxina botulínica full face') && t.includes('Anteriores'), 'Agenda: próximos e anteriores dela'); }
      if (a === 'prontuario') { t = limpo(await pg.textContent('[role=tabpanel]')); verificar((await pg.$$('.pront')).length === 1 && t.includes('Termo assinado') && t.includes('UV-2231') && t.includes('Frontal'), 'Prontuário: atendimento com termo, lote e regiões'); }
      if (a === 'financeiro') { t = limpo(await pg.textContent('[role=tabpanel]')); verificar(t.includes('Lançamentos') && t.includes('R$ 1.500,00') && t.includes('Vencido') && t.includes('Pacotes') && t.includes('Orçamentos'), 'Financeiro: lançamentos, pacotes e orçamentos dela'); }
    }
    console.log('Ligações');
    await ir(pg, 'clientes/CANA00001/financeiro', '.cli-corpo [data-lancar]');
    verificar(await pg.getAttribute('[data-aba="financeiro"]', 'aria-selected') === 'true', 'endereço direto abre a aba certa');
    await pg.click('.cli-corpo [data-lancar]');
    await pg.waitForSelector('.janela [name="clienteId"]');
    verificar(await pg.inputValue('.janela [name="clienteId"]') === 'CANA00001', 'novo lançamento já vem com a cliente');
    await pg.keyboard.press('Escape');
    await pg.click('.mais-acoes summary');
    verificar(await pg.isVisible('.mais-menu [data-excluir]'), 'menu “Mais” com as ações menos usadas');
    await conferir(pg, 'Menu Mais aberto');
    await pg.keyboard.press('Escape'); await pg.click('.mais-acoes summary');
    await ir(pg, 'clientes/CANA00001/prontuario', '[data-imprimir-pront]');
    await pg.emulateMedia({ media: 'print' });
    verificar(await pg.isHidden('.menu') && await pg.isHidden('.cli-acoes') && await pg.isHidden('.abas') && await pg.isVisible('.so-impressao h2'), 'impressão do prontuário: só o conteúdo, com título e assinatura');
    await pg.pdf({ path: path.join(SAIDA, 'v114-prontuario.pdf'), format: 'A4' });
    await pg.emulateMedia({ media: 'screen' });
    await pg.evaluate(() => window.CGP.abrirAgendamento('AFUTURO01'));
    await pg.waitForSelector('.janela a[href="#clientes/CANA00001/prontuario"]');
    verificar(true, 'agendamento aberto leva à página e ao prontuário dela');
    await pg.keyboard.press('Escape');
    await ir(pg, 'atendimento/AHARMO001', '[data-concluir]');
    verificar(!!(await pg.$('a[href="#clientes/CANA00001/prontuario"]')), 'no atendimento: atalho para o prontuário');
    await pg.click('[data-concluir] [type="submit"]');
    await pg.click('.janela [data-sim]');
    await pg.waitForSelector('[data-retorno]', { timeout: 15000 });
    await pg.click('[data-retorno]');
    await pg.waitForSelector('.janela form');
    verificar((await pg.inputValue('.janela [name="cliente"]').catch(() => '')).includes('Ana Teste'), 'concluiu: “Agendar retorno” já com a cliente');
    await pg.keyboard.press('Escape');
    verificar(erros.length === 0, 'nenhum erro de JavaScript (computador)' + (erros.length ? ' → ' + erros.join(' | ') : ''));
    await comp.close();

    console.log('Celular');
    const cel = await contexto(CELULAR);
    pg = await abrir(cel, '/gestao/');
    await entrar(pg, C);
    await ir(pg, 'clientes/CANA00001', '.pagina-cli');
    for (const a of ['resumo', 'prontuario', 'financeiro']) {
      await pg.click('[data-aba="' + a + '"]'); await espera(250);
      await conferir(pg, 'Página da cliente / ' + a, 'celular');
      await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v114-cliente-' + a + '-celular.png'), fullPage: true });
    }
    verificar(erros.length === 0, 'nenhum erro de JavaScript (celular)' + (erros.length ? ' → ' + erros.join(' | ') : ''));
    await cel.close();

    console.log('Parceira');
    const pc = await contexto(CELULAR);
    pg = await abrir(pc, '/gestao/');
    await entrar(pg, JULIA);
    await ir(pg, 'clientes/CBETE0001', '.pagina-cli');
    const abasJ = await pg.$$eval('[data-aba]', (bs) => bs.map((b) => b.getAttribute('data-aba')));
    verificar(!abasJ.includes('financeiro') && !abasJ.includes('historico') && abasJ.includes('prontuario') && !(await pg.$('.mais-acoes')), 'parceira: sem Financeiro, Histórico e ações de cadastro');
    await pg.click('[data-aba="prontuario"]'); await espera(250);
    verificar(!!(await pg.$('[data-regioes-pront="AJULIA001"]')), 'parceira preenche a aplicação do atendimento dela pelo prontuário');
    await conferir(pg, 'Página da cliente (parceira)', 'celular');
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
