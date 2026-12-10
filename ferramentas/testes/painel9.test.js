// V1.9 no navegador, com o código REAL do servidor (Google simulado):
// 1. Orçamento: criar, enviar por e-mail, a cliente aceita pelo link, virar pacote + Financeiro.
// 2. Taxas da maquininha (Configurações) descontadas no lucro; caixa do dia por forma, com fechamento.
// 3. Relatórios: números do período e DRE (baixar planilha).
// 4. Página "Meu horário": a cliente remarca e cancela sozinha.
// 5. Pré-anamnese com o termo assinado no celular → Modo atendimento mostra o termo já assinado.
// 6. Campanhas: filtro por procedimento, bloqueio do Cofen, envio, WhatsApp.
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
const somar = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const limpo = (t) => String(t).replace(/\s+/g, ' ');
const brl = (v) => v < 0 ? '-' + brl(-v) : 'R$ ' + v.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

(async () => {
  const site = await servidorEstatico();
  const nav = await chromium.launch();
  const g = S.novo({ soEmail: true });
  g.definirAgora(Date.now());
  g.config('enderecoSite', site.url + '/');
  const P = (op, d) => g.post(Object.assign({ acao: 'painel', op }, d || {}));
  const adm = P('entrar', { email: C });
  const HOJE = iso(new Date());
  const t0 = Date.now();
  let n = 0;
  // clientes e histórico: Ana (com e-mail) fez microagulhamento há 5 meses; Bia sem e-mail; Carla pediu para sair
  const cli = (id, nome, email, extra) => Object.assign({ id, nome, email, telefone: '4599900' + String(1000 + (++n)), origem: 'site', updatedAt: t0 + n }, extra || {});
  const clientes = [cli('CP9ANA01', 'Ana Retorno', 'ana@example.com'), cli('CP9BIA01', 'Bia Sem Email', ''), cli('CP9CAR01', 'Carla Saiu', 'carla@example.com', { semMarketing: 'Sim' }), cli('CP9DEB01', 'Débora Orçamento', 'debora@example.com', { indicadoPor: 'CP9ANA01' })];
  const passado = somar(HOJE, -150);
  const agPass = (id, cid, nome, proc, data, valor) => ({ id, clienteId: cid, nome, procedimentoId: proc, procedimento: proc === 'microagulhamento' ? 'Microagulhamento' : 'Limpeza de pele', data, hora: '10:00', duracaoMin: 60, status: 'Realizado', valor, origem: 'painel', updatedAt: t0 + (++n) });
  const ags = [agPass('AP9ANA01', 'CP9ANA01', 'Ana Retorno', 'microagulhamento', passado, 350), agPass('AP9BIA01', 'CP9BIA01', 'Bia Sem Email', 'microagulhamento', somar(passado, 3), 350),
    agPass('AP9CAR01', 'CP9CAR01', 'Carla Saiu', 'microagulhamento', somar(passado, 5), 350), agPass('AP9DEB01', 'CP9DEB01', 'Débora Orçamento', 'limpeza-de-pele', HOJE, 180)];
  // financeiro de hoje: 300 no cartão de crédito, 200 no Pix, 100 em dinheiro; saída 50 de insumos em dinheiro
  const lanc = (tipo, categoria, valor, forma) => ({ id: 'FP9' + (++n), data: HOJE, vencimento: HOJE, pagoEm: HOJE, tipo, categoria, valor, forma, status: 'Pago', descricao: categoria + ' ' + forma, updatedAt: t0 + n });
  const fin = [lanc('Entrada', 'Atendimentos', 300, 'Cartão de crédito'), lanc('Entrada', 'Atendimentos', 200, 'Pix'), lanc('Entrada', 'Atendimentos', 100, 'Dinheiro'), lanc('Saída', 'Produtos e insumos', 50, 'Dinheiro')];
  const s0 = P('sync', { token: adm.token, desde: 0, mudancas: { clientes, agendamentos: ags, financeiro: fin } });
  verificar(s0.ok && !s0.rejeitados.length, 'preparo: clientes, histórico e lançamentos gravados' + (s0.rejeitados && s0.rejeitados.length ? ' → ' + JSON.stringify(s0.rejeitados) : ''));
  // agendamento confirmado de amanhã (Maria), para a página "Meu horário" e a pré-anamnese
  const amanha = new Date(Date.now() + 2 * 864e5); while (amanha.getDay() === 0) amanha.setDate(amanha.getDate() + 1);
  const DIA = iso(amanha);
  g.post({ acao: 'agendar', procedimento: 'microagulhamento', data: DIA, hora: '10:00', nome: 'Maria Site', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true });
  const agMaria = g.ags().find((a) => a.nome === 'Maria Site');
  P('agendamento', { token: adm.token, id: agMaria.id, acaoAg: 'confirmar' });
  const conf = g.ultimo('maria@example.com', /confirmado/i);
  const tMeu = g.token(conf, 'meu-horario/'), tAnam = g.token(conf, 'pre-anamnese/');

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

  try {
    // ---------------------------------------------------------------- site: termo na pré-anamnese (celular)
    console.log('Pré-anamnese com o termo assinado pelo celular');
    const celSite = await contexto(CELULAR);
    let pg = await abrir(celSite, '/pre-anamnese/?t=' + tAnam);
    await pg.waitForFunction(() => /Link válido/.test(document.querySelector('[data-link-status]').textContent));
    await pg.check('[name="aceite"]');
    await pg.check('[name="termo"]');
    await pg.click('button[type="submit"]');
    verificar(/Assine o termo/.test(await pg.textContent('[data-erro]')), 'termo marcado sem assinatura: pede para assinar');
    const cv = await pg.$('[data-assinatura]'), box = await cv.boundingBox();
    await pg.mouse.move(box.x + 20, box.y + 40); await pg.mouse.down();
    for (let i = 1; i <= 12; i++) await pg.mouse.move(box.x + 20 + i * 20, box.y + 40 + (i % 2 ? 25 : -10));
    await pg.mouse.up();
    verificar(/^data:image\/png;base64,/.test(await pg.inputValue('[name="assinatura"]')), 'assinatura com o dedo vira imagem');
    verificar(await pg.isHidden('[data-erro]'), 'depois de assinar, o aviso some');
    await conferir(pg, 'Pré-anamnese com termo', 'celular');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v19-termo-celular.png'), fullPage: true });
    await pg.click('button[type="submit"]');
    await pg.waitForSelector('[data-ok]:not([hidden])');
    verificar(/termo assinado/.test(await pg.textContent('[data-ok]')), 'enviado: respostas e termo assinado');
    verificar(/^data:image\/png/.test(g.ags().find((a) => a.id === agMaria.id).assinatura), 'planilha: assinatura no agendamento');

    // ---------------------------------------------------------------- site: meu horário (celular)
    console.log('Meu horário: a cliente remarca sozinha');
    pg = await abrir(celSite, '/meu-horario/?t=' + tMeu);
    await pg.waitForSelector('[data-mh] [data-dia]');
    verificar((await texto(pg, '[data-mh-atual]')).includes('Microagulhamento') && (await texto(pg, '[data-mh-atual]')).includes('10:00'), 'mostra o horário atual');
    const novoDia = await pg.$$eval('[data-mh] [data-dia]', (bs) => bs.map((b) => b.getAttribute('data-dia')).find((d) => d > bs[0].getAttribute('data-dia')));
    await pg.click('[data-dia="' + novoDia + '"]');
    await pg.click('[data-hora="15:00"]');
    await conferir(pg, 'Meu horário', 'celular');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v19-meu-horario-celular.png'), fullPage: true });
    await pg.click('[data-remarcar]');
    await pg.waitForSelector('[data-mh-ok]:not([hidden])');
    let ag = g.ags().find((a) => a.id === agMaria.id);
    verificar(ag.data === novoDia && ag.hora === '15:00' && ag.status === 'Confirmado', 'remarcado para o novo dia às 15:00');
    verificar(!!g.ultimo(C, /Remarcado pela cliente/) && !!g.ultimo('maria@example.com', /Horário remarcado/), 'e-mails para a cliente e para a Camila');
    const tMeu2 = g.token(g.ultimo('maria@example.com', /Horário remarcado/), 'meu-horario/');
    pg = await abrir(celSite, '/meu-horario/?t=' + tMeu);
    await pg.waitForSelector('[data-mh-erro]:not([hidden])');
    verificar(/já foi usado/.test(await pg.textContent('[data-mh-erro]')), 'link antigo: avisa que já foi usado');
    await celSite.close();

    // ---------------------------------------------------------------- painel (computador)
    const ctx = await contexto(COMPUTADOR);
    pg = await abrir(ctx, '/gestao/');
    verificar((await pg.textContent('.versao')).includes('V1.16'), 'versão V1.16 na entrada');
    await entrar(pg, C);
    await pg.evaluate(() => window.CGP.carregarCatalogo());

    console.log('Atendimento: termo já assinado');
    await ir(pg, 'atendimento/' + agMaria.id, '[data-termo-previo]');
    verificar(/já assinou o termo pelo celular/.test(await pg.textContent('[data-termo-previo]')) && !(await pg.$('[data-assinatura]')), 'Modo atendimento: termo já assinado, sem pedir de novo');

    console.log('Configurações: taxas da maquininha');
    await ir(pg, 'configuracoes/despesas', '[data-form-taxas]');
    await pg.waitForSelector('[data-form-taxas] [name="credito"]');
    await pg.fill('[data-form-taxas] [name="debito"]', '1,99');
    await pg.fill('[data-form-taxas] [name="credito"]', '3,5');
    await pg.fill('[data-form-taxas] [name="parcelado"]', '5');
    await pg.click('[data-form-taxas] [type="submit"]');
    await pg.waitForFunction(() => /Configurações salvas/.test([].map.call(document.querySelectorAll('.toast'), (t) => t.textContent).join(' ')));
    await pg.waitForFunction(() => JSON.parse(window.CGP.catalogo().config.taxasCartao || '{}').credito === 3.5);
    verificar(true, 'taxas salvas no servidor e lidas pelo painel');
    await conferir(pg, 'Configurações › Despesas e taxas');

    console.log('Financeiro: lucro com taxa e caixa do dia');
    await ir(pg, 'financeiro/resultado', '[data-r="lucro"]');
    await pg.click('[data-per="dia"]');
    // entradas 600, taxa 3,5% de 300 = 10,50, insumos 50 → custos 60,50, lucro 539,50
    verificar(limpo(await pg.textContent('[data-r="custos"]')) === brl(60.5) && limpo(await pg.textContent('[data-r="lucro"]')) === brl(539.5), 'lucro desconta a taxa do cartão (R$ 10,50)');
    verificar((await texto(pg)).includes('Taxas da maquininha'), 'a taxa aparece nos custos');
    await pg.click('[data-aba="caixa"]');
    await pg.waitForSelector('[data-cx-fechar]');
    verificar(limpo(await pg.textContent('[data-cx-liq="Cartão de crédito"]')) === brl(289.5) && limpo(await pg.textContent('[data-cx-liq="Dinheiro"]')) === brl(50) && limpo(await pg.textContent('[data-cx-esperado]')) === brl(539.5), 'caixa: esperado por forma, já sem a taxa');
    await conferir(pg, 'Caixa do dia');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v19-caixa-computador.png'), fullPage: true });
    await pg.fill('[data-contado="Dinheiro"]', '45,00');
    await pg.click('[data-cx-fechar]');
    await pg.waitForSelector('.janela [data-sim]');
    verificar(/R\$\s5,00 abaixo/.test(await pg.textContent('.janela')), 'diferença no caixa: avisa antes de fechar');
    await pg.click('.janela [data-sim]');
    await pg.waitForSelector('[data-caixa-fechado]');
    await sincronizar(pg);
    const cx = g.linhas('Caixa').find((x) => x.id === HOJE);
    verificar(cx && Number(cx.diferenca) === -5 && JSON.parse(cx.contado).Dinheiro === 45, 'planilha: caixa fechado com a diferença de R$ 5,00');
    await pg.click('[data-cx-reabrir]');
    await pg.waitForSelector('[data-cx-fechar]');
    await pg.click('[data-cx-fechar]');
    await pg.waitForSelector('[data-caixa-fechado]');
    await sincronizar(pg);
    verificar(Number(g.linhas('Caixa').find((x) => x.id === HOJE).diferenca) === 0 && !g.linhas('Caixa').find((x) => x.id === HOJE).deletedAt, 'reabrir e fechar de novo (sem diferença) vale na planilha');
    await semToasts(pg);

    console.log('Orçamento: criar, enviar, aceite, virar pacote');
    await ir(pg, 'clientes/CP9DEB01', '.mais-acoes');
    await pg.click('.mais-acoes summary');
    await pg.click('.mais-menu [data-orcar]');
    await pg.waitForSelector('.janela [data-item]');
    verificar(await pg.inputValue('.janela [name="clienteId"]') === 'CP9DEB01', 'pela ficha: orçamento já com a cliente');
    await pg.selectOption('.janela [data-item] [name="proc"]', 'microagulhamento');
    await pg.fill('.janela [data-item] [name="sessoes"]', '3');
    await pg.fill('.janela [data-item] [name="valor"]', '350,00');
    await pg.click('.janela [data-mais-item]');
    await pg.selectOption('.janela [data-item]:nth-child(2) [name="proc"]', 'peeling-quimico');
    await pg.fill('.janela [data-item]:nth-child(2) [name="valor"]', '250,00');
    await pg.fill('.janela [name="desconto"]', '100');
    await pg.fill('.janela [name="observacao"]', 'Sessões a cada 30 dias.');
    verificar(limpo(await pg.textContent('.janela [data-total]')).includes(brl(1200)), 'total calculado na hora: 3 × 350 + 250 − 100 = R$ 1.200,00');
    await conferir(pg, 'Novo orçamento (janela)');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v19-orcamento-novo-computador.png') });
    await pg.click('.janela [type="submit"]');
    await pg.waitForSelector('.janela [data-enviar]');
    await pg.click('.janela [data-enviar]');
    await pg.waitForFunction(() => /Orçamento enviado/.test([].map.call(document.querySelectorAll('.toast'), (t) => t.textContent).join(' ')), null, { timeout: 15000 });
    const orc = g.linhas('Orcamentos')[0];
    verificar(orc && orc.status === 'Enviado' && Number(orc.total) === 1200, 'planilha: orçamento enviado');
    const mOrc = g.ultimo('debora@example.com', /orçamento/i);
    verificar(mOrc && /Aceito o orçamento/.test(mOrc.htmlBody), 'a cliente recebe o e-mail com "Aceito o orçamento"');
    // a cliente aceita pelo site
    const ctxCli = await contexto(CELULAR);
    const pc = await abrir(ctxCli, '/acao/?t=' + g.token(mOrc, 'acao/'));
    await pc.waitForSelector('[data-acao]:not([hidden])');
    verificar((await pc.textContent('[data-acao-titulo]')) === 'Aceitar orçamento', 'página do aceite mostra o orçamento');
    await pc.click('[data-acao-botao]');
    await pc.waitForSelector('[data-acao-ok]:not([hidden])');
    await ctxCli.close();
    verificar(g.linhas('Orcamentos')[0].status === 'Aceito' && !!g.ultimo(C, /Orçamento aceito/), 'aceito pelo link; a Camila é avisada');
    await sincronizar(pg);
    await ir(pg, 'inicio');
    await pg.waitForFunction(() => /orçamento\(s\) aceito\(s\) para virar pacote/.test(document.querySelector('[data-conteudo]').textContent), null, { timeout: 10000 });
    verificar(true, 'Início avisa o orçamento aceito para virar pacote');
    await ir(pg, 'orcamentos/aceitos', 'tr[data-orc]');
    await conferir(pg, 'Orçamentos');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v19-orcamentos-computador.png'), fullPage: true });
    await pg.click('tr[data-orc] button');
    await pg.click('.janela [data-pacote]');
    await pg.waitForSelector('.janela [name="parcelas"]');
    await pg.selectOption('.janela [name="parcelas"]', '3');
    await pg.selectOption('.janela [name="forma"]', 'Pix');
    await conferir(pg, 'Virar pacote (janela)');
    await pg.click('.janela [type="submit"]');
    await pg.waitForFunction(() => /pacote\(s\) criado/.test([].map.call(document.querySelectorAll('.toast'), (t) => t.textContent).join(' ')));
    await sincronizar(pg);
    const pacs = g.linhas('Pacotes').filter((k) => k.clienteId === 'CP9DEB01');
    const parc = g.linhas('Financeiro').filter((f) => f.categoria === 'Pacotes' && f.clienteId === 'CP9DEB01');
    verificar(pacs.length === 2 && pacs.find((k) => k.procedimentoId === 'microagulhamento').sessoes == 3 && Math.round(pacs.reduce((s, k) => s + Number(k.valor), 0)) === 1200, 'virou 2 pacotes (3 sessões + 1), somando R$ 1.200 com o desconto');
    verificar(parc.length === 3 && parc.filter((f) => f.status === 'Pago').length === 1 && parc.every((f) => Number(f.valor) === 400), 'Financeiro: 3 parcelas de R$ 400, a primeira recebida');
    verificar(!!g.linhas('Orcamentos')[0].pacotes, 'orçamento guarda os pacotes criados');

    console.log('Relatórios e DRE');
    await ir(pg, 'relatorios', '[data-rel="realizados"]');
    verificar(limpo(await pg.textContent('[data-rel="realizados"]')) === '1' && limpo(await pg.textContent('[data-rel="novas"]')) === '1', 'este mês: 1 atendimento realizado, 1 cliente nova');
    verificar(limpo(await pg.textContent('[data-rel="orcamentos"]')) === '1 de 1', 'orçamentos aceitos: 1 de 1');
    const tdre = await texto(pg, 'table.dre');
    verificar(tdre.includes('(−) Taxas da maquininha') && tdre.includes('(=) Lucro') && tdre.includes('Para a poupança (50%)'), 'DRE com taxas, lucro e a divisão');
    await conferir(pg, 'Relatórios');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v19-relatorios-computador.png'), fullPage: true });
    const [down] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-baixar-dre]')]);
    const csv = fs.readFileSync(await down.path(), 'utf8');
    verificar(/^﻿Linha;/.test(csv) && csv.split('\r\n').length === 10 && /"\(=\) Lucro"/.test(csv), 'baixa o DRE em planilha (CSV para o Excel)');
    await pg.click('[data-periodo="ano"]');
    verificar(Number(limpo(await pg.textContent('[data-rel="realizados"]'))) >= 1, 'troca o período');

    console.log('Campanhas');
    await ir(pg, 'relacionamento/campanhas', '[data-form-camp]');
    await pg.selectOption('[data-form-camp] [name="proc"]', 'microagulhamento');
    await pg.fill('[data-form-camp] [name="de"]', '4');
    await pg.fill('[data-form-camp] [name="ate"]', '6');
    await pg.click('[data-form-camp] [type="submit"]');
    await pg.waitForSelector('[data-publico]');
    let tc = await texto(pg, '[data-publico]');
    verificar(tc.includes('Ana Retorno') && tc.includes('Bia Sem Email') && tc.includes('Carla Saiu') && !tc.includes('Débora'), 'quem fez microagulhamento há 4 a 6 meses');
    verificar(tc.includes('sem e-mail') && tc.includes('pediu para não receber'), 'mostra quem não tem e-mail e quem saiu da lista');
    verificar(/para 1$/.test(limpo(await pg.textContent('[data-enviar-camp]'))), 'e-mail só para quem pode receber (1)');
    const wa = await pg.getAttribute('[data-publico] [data-whats-sumida="CP9ANA01"]', 'href');
    verificar(/text=Ol%C3%A1%2C%20Ana!/.test(wa) && !(await pg.$('[data-whats-sumida="CP9CAR01"]')), 'WhatsApp com a mensagem pronta e o nome; nada para quem saiu da lista');
    await pg.fill('[data-form-texto] [name="texto"]', 'Olá, {nome}! Resultado garantido na primeira sessão.');
    await pg.waitForSelector('[data-cofen]');
    verificar(await pg.isDisabled('[data-enviar-camp]') && /promessa de resultado/.test(await pg.textContent('[data-cofen]')), 'Cofen: promessa de resultado bloqueia o envio');
    await pg.fill('[data-form-texto] [name="texto"]', 'Olá, {nome}! Já faz alguns meses desde o seu último cuidado. Quer agendar uma avaliação?');
    await pg.waitForFunction(() => !document.querySelector('[data-cofen]'));
    await conferir(pg, 'Campanhas');
    await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v19-campanhas-computador.png'), fullPage: true });
    await pg.click('[data-enviar-camp]');
    await pg.click('.janela [data-sim]');
    await pg.waitForFunction(() => /Campanha enviada: 1/.test([].map.call(document.querySelectorAll('.toast'), (t) => t.textContent).join(' ')), null, { timeout: 15000 });
    verificar(!!g.ultimo('ana@example.com', /Que tal agendar/) && !g.ultimo('carla@example.com'), 'e-mail para a Ana; a Carla (saiu) não recebe');
    await ctx.close();

    console.log('Celular');
    const cel = await contexto(CELULAR);
    pg = await abrir(cel, '/gestao/');
    await entrar(pg, C);
    for (const r of ['orcamentos/todos', 'financeiro/caixa', 'relatorios', 'relacionamento/campanhas', 'configuracoes/despesas', 'configuracoes/horarios']) {
      await ir(pg, r); await espera(600);
      await conferir(pg, r, 'celular');
      if (['orcamentos/todos', 'financeiro/caixa', 'relatorios', 'relacionamento/campanhas'].includes(r)) await semToasts(pg); await pg.screenshot({ path: path.join(SAIDA, 'v19-' + r.split('/')[0] + '-celular.png'), fullPage: true });
    }
    verificar((await texto(pg)).includes('A cliente remarca ou cancela sozinha até'), 'Configurações › Horários: prazo para a cliente remarcar');
    await ir(pg, 'orcamentos', '[data-novo-orc]');
    await pg.click('[data-novo-orc]');
    await pg.waitForSelector('.janela [data-item]');
    await conferir(pg, 'Novo orçamento', 'celular');
    verificar(erros.length === 0, 'nenhum erro de JavaScript' + (erros.length ? ' → ' + erros.join(' | ') : ''));
    await cel.close();
    void tMeu2;
  } catch (e) {
    verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | '));
  } finally {
    await nav.close();
    site.fechar && site.fechar();
    terminar();
  }
})();
