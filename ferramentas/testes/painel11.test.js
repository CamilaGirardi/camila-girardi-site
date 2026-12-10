// V1.13 no navegador, com o código REAL do servidor (Google simulado): aplicação por região no prontuário.
// 1. Modo atendimento: produto e ml por região (preenchimento) e unidades por músculo (toxina), com totais e conferência.
// 2. Concluir leva a tabela para o atendimento (servidor) e ela aparece na ficha da cliente e no atendimento (com o lote).
// 3. Corrigir depois (passar a ficha de papel para o sistema).
// 4. A parceira preenche o atendimento dela pelo celular; o servidor não deixa mexer no dos outros.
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
    movimentos: [{ id: 'MULTRA001', data: HOJE, estoqueId: 'EULTRA001', produto: 'Ultravolume', lote: 'UV-2231', quantidade: 4, tipo: 'Compra', custo: 2400, updatedAt: agora }],
    clientes: [{ id: 'CANA00001', nome: 'Ana Teste', telefone: '45999001100', email: 'ana@example.com', updatedAt: agora },
      { id: 'CBETE0001', nome: 'Bete Teste', telefone: '45999001101', updatedAt: agora }],
    agendamentos: [
      { id: 'AHARMO001', data: HOJE, hora: '09:00', fim: '10:30', procedimentoId: 'harmonizacao-facial', procedimento: 'Harmonização facial', clienteId: 'CANA00001', nome: 'Ana Teste', email: 'ana@example.com', status: 'Confirmado', updatedAt: agora },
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
    const comp = await contexto(COMPUTADOR);
    let pg = await abrir(comp, '/gestao/');
    await entrar(pg, C);

    console.log('Modo atendimento: aplicação por região');
    await ir(pg, 'atendimento/AHARMO001', '[data-regioes]');
    const abertos = await pg.$$eval('[data-regioes] details', (ds) => ds.map((d) => d.open));
    verificar(abertos.length === 2 && abertos.every(Boolean), 'harmonização abre preenchimento e toxina');
    const linhas = await pg.$$eval('[data-regioes] [data-reg-pre] [data-r]', (xs) => xs.map((x) => x.getAttribute('data-r') || 'outros'));
    verificar(linhas.includes('Têmpora') && linhas.includes('Pré-jowls') && linhas.includes('Mandíbula') && linhas.filter((x) => x === 'outros').length === 2, 'regiões da ficha de papel + 2 linhas “Outros”');
    const R = '[data-regioes]';
    for (const [r, p, q] of [['Têmpora', 'Restylane', '1'], ['Malar', 'Volume + Ultravolume', '1,5'], ['Mento', 'Ultravolume', '1'], ['Mandíbula', 'Ultravolume', '2']]) {
      await pg.fill(pre(R, r) + ' [data-p]', p); await pg.fill(pre(R, r) + ' [data-q]', q);
    }
    await pg.fill(R + ' [data-tox-produto]', 'Botox');
    for (const [r, q] of [['Frontal', '10'], ['Glabela (prócero/corrugadores)', '20'], ['Orbicular dos olhos', '12']]) await pg.fill(tox(R, r) + ' [data-q]', q);
    verificar(limpo(await pg.textContent('[data-total-ml]')) === '5,5 ml' && limpo(await pg.textContent('[data-total-u]')) === '42 U', 'totais ao vivo: 5,5 ml e 42 U');
    // rascunho guardado no aparelho (sobrevive a recarregar)
    await pg.reload({ waitUntil: 'networkidle' }); await pg.waitForSelector('[data-regioes]'); await espera(300);
    verificar(await pg.inputValue(pre(R, 'Malar') + ' [data-q]') === '1,5' && await pg.inputValue(R + ' [data-tox-produto]') === 'Botox', 'rascunho da tabela fica no aparelho');
    await conferir(pg, 'Atendimento com aplicação por região');
    await pg.$eval('[data-regioes]', (e) => e.scrollIntoView({ block: 'start' }));
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v113-atendimento-regioes.png'), fullPage: true });
    // conferência: ml fora do razoável
    await pg.fill(pre(R, 'Nariz') + ' [data-q]', '80');
    await pg.fill('[data-concluir] [name="valor"]', '1500');
    await pg.click('[data-concluir] [type="submit"]');
    await pg.waitForSelector('[data-concluir] [data-erro]:not([hidden])');
    verificar(/ml de Nariz/.test(await pg.textContent('[data-concluir] [data-erro]')), 'ml fora do razoável é barrado');
    await pg.fill(pre(R, 'Nariz') + ' [data-q]', '');
    await pg.click('[data-concluir] [type="submit"]');
    await pg.click('.janela [data-sim]');
    await pg.waitForFunction(() => /Já concluído/.test(document.querySelector('[data-conteudo]').textContent), null, { timeout: 15000 });
    let reg = JSON.parse(ag('AHARMO001').regioes || '{}');
    verificar(ag('AHARMO001').status === 'Realizado' && reg.pre.length === 4 && reg.tox.length === 3 && reg.toxProduto === 'Botox' && reg.pre.find((x) => x.r === 'Malar').ml === 1.5, 'concluir grava a tabela por região no servidor');
    const t = limpo(await pg.textContent('[data-conteudo]'));
    verificar(t.includes('Preenchimento') && t.includes('5,5 ml') && t.includes('42 U'), 'atendimento concluído mostra a tabela (somente leitura)');

    console.log('Prontuário (ficha da cliente)');
    await ir(pg, 'clientes/CANA00001', '[data-aba="prontuario"]');
    const resumo = limpo(await pg.textContent('[role="tabpanel"]'));
    verificar(resumo.includes('Têmpora 1 ml') && resumo.includes('toxina 42 U'), 'resumo da cliente mostra o último atendimento por região');
    await pg.click('[data-aba="prontuario"]'); await espera(300);
    const linha = limpo(await pg.textContent('[role="tabpanel"]'));
    verificar(linha.includes('Têmpora') && linha.includes('42 U') && linha.includes('UV-2231') && /termo/i.test(linha), 'prontuário mostra a tabela por região e o lote');
    await pg.click('[data-pront="AHARMO001"] [data-ag="AHARMO001"]');
    await pg.waitForSelector('.janela .reg-resumo');
    const jan = limpo(await pg.textContent('.janela'));
    verificar(jan.includes('Rastreabilidade dos produtos') && jan.includes('UV-2231') && jan.includes('Mandíbula') && jan.includes('Botox'), 'atendimento aberto: tabela por região + lote usado');
    await conferir(pg, 'Atendimento aberto com a tabela');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v113-prontuario.png'), fullPage: false });
    console.log('Corrigir depois');
    await pg.click('.janela [data-regioes-ag]');
    await pg.waitForSelector('.janela [data-form-regioes]');
    await pg.fill(pre('.janela', 'Nariz') + ' [data-p]', 'Restylane');
    await pg.fill(pre('.janela', 'Nariz') + ' [data-q]', '0,5');
    await pg.fill('.janela [data-reg-pre]:has(input[data-r]) input[data-r]', 'Pescoço');
    await pg.fill('.janela [data-reg-pre]:has(input[data-r]) [data-q]', '1');
    await conferir(pg, 'Janela de correção');
    await pg.click('.janela [type="submit"]');
    await sincronizar(pg);
    reg = JSON.parse(ag('AHARMO001').regioes || '{}');
    verificar(reg.pre.length === 6 && reg.pre.some((x) => x.r === 'Pescoço' && x.ml === 1) && reg.tox.length === 3, 'correção salva (inclusive “Outros” com nome)');
    verificar(erros.length === 0, 'nenhum erro de JavaScript (computador)' + (erros.length ? ' → ' + erros.join(' | ') : ''));
    await comp.close();

    console.log('Parceira pelo celular');
    const cel = await contexto(CELULAR);
    pg = await abrir(cel, '/gestao/');
    await entrar(pg, JULIA);
    await pg.evaluate(() => window.CGP.abrirAgendamento('AJULIA001'));
    await pg.waitForSelector('.janela [data-regioes-ag]');
    await pg.click('.janela [data-regioes-ag]');
    await pg.waitForSelector('.janela [data-form-regioes]');
    const abertosT = await pg.$$eval('.janela [data-regioes] details', (ds) => ds.map((d) => d.open));
    verificar(abertosT[1] === true, 'toxina abre a parte de unidades');
    await pg.fill('.janela [data-tox-produto]', 'Dysport');
    await pg.fill(tox('.janela', 'Frontal') + ' [data-q]', '8');
    await pg.fill(tox('.janela', 'Masseter') + ' [data-q]', '25');
    await conferir(pg, 'Aplicação por região', 'celular');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v113-regioes-celular.png'), fullPage: true });
    await pg.click('.janela [type="submit"]');
    await sincronizar(pg);
    reg = JSON.parse(ag('AJULIA001').regioes || '{}');
    verificar(reg.tox && reg.tox.length === 2 && reg.toxProduto === 'Dysport', 'a parceira grava a tabela do atendimento dela');
    const julia = P('entrar', { email: JULIA });
    const antes = ag('AHARMO001').regioes;
    P('sync', { token: julia.token, desde: 0, mudancas: { agendamentos: [{ id: 'AHARMO001', regioes: '{"pre":[],"tox":[]}', updatedAt: Date.now() + 10 }] } });
    verificar(ag('AHARMO001').regioes === antes, 'servidor: a parceira não mexe no atendimento de outra profissional');
    const ruim = P('sync', { token: adm.token, desde: 0, mudancas: { agendamentos: [{ id: 'AHARMO001', regioes: '{quebrado', updatedAt: Date.now() + 20 }] } });
    verificar(ag('AHARMO001').regioes === antes && ruim, 'servidor: recusa tabela que não é JSON');
    verificar(erros.length === 0, 'nenhum erro de JavaScript (celular)' + (erros.length ? ' → ' + erros.join(' | ') : ''));
    await cel.close();
  } catch (e) {
    verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | '));
  } finally {
    await nav.close();
    site.fechar && site.fechar();
    terminar();
  }
})();
