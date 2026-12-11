// V1.9 no navegador, com o código REAL do servidor (Google simulado):
// Financeiro › Lucro e divisão (dia, semana, mês; custos x despesas; 50% poupança / 50% conta; registrar o que foi guardado),
// Agenda com todos os horários do dia (livres e ocupados) e a volta completa por TODAS as telas do painel,
// no computador e no celular: sem erro de JavaScript, sem problema de acessibilidade, sem rolagem lateral. Prints.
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
const somar = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const inicioSemana = (s) => { const dia = new Date(s + 'T12:00:00').getDay(); return somar(s, dia === 0 ? -6 : 1 - dia); };
const brl = (v) => v < 0 ? '-' + brl(-v) : 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const limpo = (t) => String(t).replace(/\s+/g, ' ');

(async () => {
  const site = await servidorEstatico();
  const nav = await chromium.launch();
  const g = S.novo({ soEmail: true });
  g.definirAgora(Date.now());
  g.config('enderecoSite', site.url + '/');
  const P = (op, d) => g.post(Object.assign({ acao: 'painel', op }, d || {}));
  const adm = P('entrar', { email: C });

  // ---------------------------------------------------------------- dados do financeiro
  const HOJE = iso(new Date());
  // outro dia na mesma semana e no mesmo mês; e um dia do mesmo mês em outra semana
  const OUTRO = [somar(HOJE, 1), somar(HOJE, -1)].find((d) => inicioSemana(d) === inicioSemana(HOJE) && d.slice(0, 7) === HOJE.slice(0, 7));
  const ult = iso(new Date(+HOJE.slice(0, 4), +HOJE.slice(5, 7), 0));
  const LONGE = [HOJE.slice(0, 7) + '-01', ult].find((d) => inicioSemana(d) !== inicioSemana(HOJE));
  let n = 0;
  const lanc = (data, tipo, categoria, valor, status, descricao) => ({ id: 'FT8' + (++n), criadoEm: data, data, vencimento: data, pagoEm: status === 'Pendente' ? '' : data, tipo, categoria, valor, status: status || 'Pago', descricao: descricao || categoria, forma: 'Pix', updatedAt: Date.now() });
  const fin = [
    lanc(HOJE, 'Entrada', 'Atendimentos', 500, 'Pago', 'Microagulhamento'),
    lanc(HOJE, 'Saída', 'Produtos e insumos', 80),
    lanc(HOJE, 'Saída', 'Aluguel', 120, 'Pago', 'Aluguel (parte do dia)'),
    lanc(HOJE, 'Saída', 'Retirada da dona', 50),
    lanc(HOJE, 'Entrada', 'Atendimentos', 1000, 'Pendente', 'Ainda não recebido'),
    lanc(OUTRO, 'Entrada', 'Atendimentos', 200),
    lanc(OUTRO, 'Saída', 'Comissões', 40),
    lanc(LONGE, 'Saída', 'Equipamentos', 1000, 'Pago', 'Aparelho novo'),
  ];
  const s0 = P('sync', { token: adm.token, desde: 0, mudancas: { financeiro: fin } });
  verificar(s0.ok && !s0.rejeitados.length, 'preparo: lançamentos do teste gravados na planilha');

  // ---------------------------------------------------------------- agenda
  const amanha = new Date(Date.now() + 864e5); if (amanha.getDay() === 0) amanha.setDate(amanha.getDate() + 1);
  const DIA = iso(amanha);
  g.post({ acao: 'agendar', procedimento: 'microagulhamento', data: DIA, hora: '10:00', nome: 'Maria Site', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true });
  g.post({ acao: 'agendar', procedimento: 'limpeza-de-pele', data: DIA, hora: '15:00', nome: 'Paula Pedido', telefone: '(45) 99900-3344', email: 'paula@example.com', aceite: true });
  const ags = g.ags().sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
  P('agendamento', { token: adm.token, id: ags[0].id, acaoAg: 'confirmar' });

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
  const valor = async (pg, k) => limpo(await pg.textContent('[data-r="' + k + '"]'));
  const fecharJanelas = (pg) => pg.evaluate(() => document.querySelectorAll('.fundo').forEach((f) => f.remove()));

  try {
    console.log('Financeiro › Lucro e divisão');
    const ctx = await contexto(COMPUTADOR);
    let pg = await abrir(ctx, '/gestao/');
    verificar((await pg.textContent('.versao')).includes('V1.19'), 'versão V1.19 na entrada');
    await entrar(pg, C);
    verificar((await pg.textContent('.menu .rodape')).includes('V1.19'), 'versão V1.19 no painel');
    await ir(pg, 'financeiro', '[data-per]');
    verificar(await pg.getAttribute('[data-aba="resultado"]', 'aria-selected') === 'true', 'Financeiro abre em "Lucro e divisão"');
    verificar(await pg.getAttribute('[data-per="dia"]', 'aria-pressed') === 'true', 'começa no dia de hoje');
    verificar(await valor(pg, 'entradas') === brl(500), 'dia: entradas só do que já foi recebido (R$ 500, o pendente não conta)');
    verificar(await valor(pg, 'custos') === brl(80), 'dia: custos = insumos (R$ 80)');
    verificar(await valor(pg, 'despesas') === brl(120), 'dia: despesas = aluguel (R$ 120); retirada da dona não entra');
    verificar(await valor(pg, 'lucro') === brl(300), 'dia: lucro = 500 − 80 − 120 = R$ 300');
    verificar(await valor(pg, 'poupanca') === brl(150) && await valor(pg, 'conta') === brl(150), 'dia: 50% poupança (R$ 150) e 50% conta (R$ 150)');
    verificar(await valor(pg, 'falta') === brl(150), 'dia: falta guardar R$ 150');
    let tx = limpo(await pg.textContent('[data-conteudo]'));
    verificar(tx.includes('margem 60%') && tx.includes('Movimento do dia') && tx.includes('Microagulhamento'), 'dia: margem e movimento do dia');
    verificar(tx.includes('Retirada da dona no período: ' + brl(50)), 'dia: retirada da dona aparece à parte');
    await conferir(pg, 'Lucro (dia)');
    await pg.screenshot({ path: path.join(SAIDA, 'v18-lucro-dia-computador.png'), fullPage: true });

    await pg.click('[data-per="semana"]');
    await pg.waitForSelector('table tfoot');
    verificar(await valor(pg, 'entradas') === brl(700) && await valor(pg, 'custos') === brl(120) && await valor(pg, 'despesas') === brl(120), 'semana: entradas 700, custos 120 (insumos + comissões), despesas 120');
    verificar(await valor(pg, 'lucro') === brl(460) && await valor(pg, 'poupanca') === brl(230) && await valor(pg, 'conta') === brl(230), 'semana: lucro R$ 460 → R$ 230 poupança / R$ 230 conta');
    verificar((await pg.$$('tbody tr[data-ir-dia]')).length === 7, 'semana: tabela dia a dia (7 dias)');
    const linhaOutro = limpo(await pg.textContent('tr[data-ir-dia="' + OUTRO + '"]'));
    verificar(linhaOutro.includes(brl(200)) && linhaOutro.includes(brl(160)) && linhaOutro.includes(brl(80)), 'semana: linha do outro dia com lucro R$ 160 e R$ 80 para a poupança');
    await conferir(pg, 'Lucro (semana)');
    await pg.screenshot({ path: path.join(SAIDA, 'v18-lucro-semana-computador.png'), fullPage: true });

    await pg.click('[data-per="mes"]');
    await pg.waitForSelector('table tfoot');
    verificar(await valor(pg, 'lucro') === brl(-540), 'mês: aparelho de R$ 1.000 em outra semana → prejuízo de R$ 540');
    tx = limpo(await pg.textContent('[data-conteudo]'));
    verificar(tx.includes('Prejuízo') && tx.includes('Sem lucro neste período') && !(await pg.$('[data-r="poupanca"]')), 'mês: com prejuízo não há divisão');
    verificar((await pg.$$('tbody tr[data-ir-dia]')).length >= 4 && tx.includes('Semana a semana'), 'mês: tabela semana a semana');
    await conferir(pg, 'Lucro (mês)');
    await pg.screenshot({ path: path.join(SAIDA, 'v18-lucro-mes-computador.png'), fullPage: true });
    await pg.click('[data-per-nav="-1"]');
    verificar(limpo(await pg.textContent('[data-conteudo] h2')).length > 3 && await valor(pg, 'entradas') === brl(0), 'mês anterior: navega e zera');
    await pg.click('[data-per-nav="0"]');

    // da semana para o dia, pela tabela; e guardar na poupança
    await pg.click('[data-per="semana"]');
    await pg.click('button[data-ir-dia="' + HOJE + '"]');
    await pg.waitForSelector('[data-per="dia"][aria-pressed="true"]');
    verificar(await valor(pg, 'lucro') === brl(300), 'tocar no dia da tabela abre o dia');
    await pg.click('[data-guardar]');
    await pg.waitForSelector('.janela [name="valor"]');
    verificar(await pg.inputValue('.janela [name="valor"]') === '150,00', 'guardar: já vem com o valor que falta (R$ 150,00)');
    await conferir(pg, 'Guardar na poupança (janela)');
    await pg.fill('.janela [name="valor"]', '100,00');
    await pg.click('.janela [type="submit"]');
    await pg.waitForFunction(() => !document.querySelector('.janela'));
    await espera(300);
    verificar(await valor(pg, 'guardado') === brl(100) && await valor(pg, 'falta') === brl(50) && await valor(pg, 'lucro') === brl(300), 'guardar R$ 100: falta R$ 50 e o lucro continua R$ 300');
    await pg.click('[data-guardar]');
    await pg.click('.janela [type="submit"]');
    await pg.waitForFunction(() => !document.querySelector('.janela'));
    await espera(300);
    verificar(!(await pg.$('[data-guardar]')) && (await pg.textContent('[data-conteudo]')).includes('já foi guardada'), 'guardado tudo: some o botão e avisa');
    await espera(900); await pg.evaluate(() => window.CGP.sincronizar()); await sincronizado(pg);
    const poup = g.linhas('Financeiro').filter((f) => f.categoria === 'Poupança (reserva)' && !f.deletedAt);
    verificar(poup.length === 2 && poup.reduce((s, f) => s + Number(f.valor), 0) === 150 && poup.every((f) => f.status === 'Pago' && f.tipo === 'Saída'), 'planilha: 2 transferências para a poupança (R$ 150), pagas');
    await pg.click('[data-aba="categorias"]');
    tx = await pg.textContent('[data-conteudo]');
    verificar(tx.includes('Poupança (reserva)'), 'a transferência aparece nas categorias');
    await pg.screenshot({ path: path.join(SAIDA, 'v18-lucro-guardado-computador.png'), fullPage: false });

    console.log('Agenda: todos os horários do dia');
    await ir(pg, 'agenda', '.grade-dia');
    verificar((await pg.getAttribute('[data-vista="dia"]', 'aria-pressed')) === 'true', 'Agenda abre no dia (hoje)');
    await ir(pg, 'agenda/dia/' + DIA, '.grade-dia');
    await espera(300);
    const horas = await pg.$$eval('.grade-dia .slot-h', (l) => l.map((x) => x.textContent));
    verificar(horas.length === 22 && horas[0] === '08:00' && horas[21] === '18:30', 'dia: 22 horários de 30 em 30 min (08:00 a 18:30)');
    const ocup = await pg.$$eval('.slot--ocupado .slot-h', (l) => l.map((x) => x.textContent));
    verificar(ocup.join(',') === '10:00,15:00', 'dia: ocupados 10:00 (confirmado) e 15:00 (pedido)');
    verificar(await pg.$$eval('.slot--cont', (l) => l.length) >= 2, 'dia: atendimento longo ocupa os horários seguintes (continuação)');
    const livres = await pg.$$eval('[data-livre]', (l) => l.length);
    const ncont = await pg.$$eval('.slot--cont', (l) => l.length);
    verificar(livres === 22 - 2 - ncont, 'dia: todos os outros horários aparecem livres (' + livres + ')');
    tx = limpo(await pg.textContent('[data-resumo-dia]'));
    verificar(tx.startsWith(livres + ' horários livres'), 'dia: resumo com a contagem de livres');
    verificar((await pg.$$('.dia-lista .ev')).length === 2, 'os 2 atendimentos continuam clicáveis');
    await conferir(pg, 'Agenda (dia com horários)');
    await pg.evaluate(() => document.querySelectorAll('.toast').forEach((t) => t.remove()));
    await pg.screenshot({ path: path.join(SAIDA, 'v18-agenda-dia-computador.png'), fullPage: true });
    await pg.click('[data-livre="08:00"]');
    await pg.waitForSelector('.janela [name="hora"]');
    verificar(await pg.inputValue('.janela [name="hora"]') === '08:00' && await pg.inputValue('.janela [name="data"]') === DIA, 'tocar num livre abre o agendamento já com data e hora');
    await pg.fill('.janela [name="cliente"]', 'Maria Site');
    await pg.selectOption('.janela [name="proc"]', { index: 1 });
    await pg.click('.janela [type="submit"]');
    await pg.waitForFunction(() => !document.querySelector('.janela'), null, { timeout: 10000 });
    await espera(300);
    verificar((await pg.$$eval('.slot--ocupado .slot-h', (l) => l.map((x) => x.textContent)))[0] === '08:00', 'o horário das 08:00 passa a ocupado');
    await ir(pg, 'agenda/semana/' + DIA, '.semana');
    verificar(/\d+ livres/.test(await pg.textContent('.semana')), 'semana: cada dia mostra quantos horários estão livres');
    await conferir(pg, 'Agenda (semana)');
    await ctx.close();

    console.log('Painel inteiro: computador');
    const ROTAS = ['inicio', 'clientes', 'clientes/' + ags[0].clienteId, 'agenda', 'agenda/semana/' + DIA, 'agenda/mes/' + DIA, 'atendimento', 'atendimento/' + ags[0].id,
      'financeiro/resultado', 'financeiro/lancamentos', 'financeiro/receber', 'financeiro/pagar', 'financeiro/fluxo', 'financeiro/clientes', 'financeiro/categorias',
      'financeiro/caixa', 'orcamentos', 'relatorios', 'relacionamento/campanhas', 'configuracoes/despesas',
      'procedimentos', 'relacionamento', 'site', 'tarefas', 'controles', 'controles/limpeza', 'controles/relatorio', 'documentos', 'lgpd', 'resultado', 'parceria', 'calculadoras',
      'configuracoes', 'configuracoes/sistema', 'configuracoes/registro', 'ajuda'];
    const pc = await contexto(COMPUTADOR);
    pg = await abrir(pc, '/gestao/');
    await entrar(pg, C);
    const menu = await pg.$$eval('.menu a.item', (l) => l.map((a) => a.getAttribute('href')));
    for (const r of ROTAS) {
      await ir(pg, r); await espera(500);
      await conferir(pg, r);
      await fecharJanelas(pg);
    }
    const semRota = menu.filter((h) => !ROTAS.some((r) => r === h.slice(1) || r.startsWith(h.slice(1) + '/')));
    verificar(!semRota.length, 'todos os itens do menu foram visitados' + (semRota.length ? ' → faltou ' + semRota.join(', ') : ''));
    await pc.close();

    console.log('Painel inteiro: celular');
    const cel = await contexto(CELULAR);
    pg = await abrir(cel, '/gestao/');
    await entrar(pg, C);
    for (const r of ROTAS) {
      await ir(pg, r); await espera(500);
      await conferir(pg, r, 'celular');
      await fecharJanelas(pg);
    }
    await ir(pg, 'financeiro/resultado', '[data-per]'); await espera(300);
    await pg.screenshot({ path: path.join(SAIDA, 'v18-lucro-dia-celular.png'), fullPage: true });
    await pg.click('[data-per="semana"]'); await espera(300);
    await pg.screenshot({ path: path.join(SAIDA, 'v18-lucro-semana-celular.png'), fullPage: true });
    await ir(pg, 'agenda/dia/' + DIA, '.grade-dia'); await espera(300);
    await pg.screenshot({ path: path.join(SAIDA, 'v18-agenda-dia-celular.png'), fullPage: true });
    verificar(erros.length === 0, 'nenhum erro de JavaScript em todo o painel' + (erros.length ? ' → ' + erros.join(' | ') : ''));
    await cel.close();
  } catch (e) {
    verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | '));
  } finally {
    await nav.close();
    site.fechar && site.fechar();
    terminar();
  }
})();
