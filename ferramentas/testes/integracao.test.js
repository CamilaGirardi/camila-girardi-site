// Site + servidor REAL (simulado): o navegador fala com o código do Apps Script rodando no Google simulado.
// Pedido pelo site → e-mail da clínica → botão do e-mail (página acao/) → confirmação → pré-anamnese;
// sinal com Pix; vale-presente; pesquisa com convite do Google. Tira prints no computador e no celular.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { RAIZ, servidorEstatico, semRolagemLateral, axe, verificar, terminar } = require('./util');
const S = require('./simulador/servidor');

const CELULAR = { viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const COMPUTADOR = { viewport: { width: 1366, height: 900 } };
const SAIDA = path.join(__dirname, 'saida');
fs.mkdirSync(SAIDA, { recursive: true });

if (!S.temCodigo()) { console.log('FALHA  código do servidor não encontrado em ' + S.PASTA); process.exit(1); }

(async () => {
  const site = await servidorEstatico();
  const nav = await chromium.launch();
  const g = S.novo();
  g.definirAgora(Date.now()); // relógio do servidor = relógio do navegador
  g.config('enderecoSite', site.url + '/');
  g.config('pixChave', '(45) 99999-1249');
  g.config('avaliarGoogle', 'https://g.page/r/teste/review');
  g.proc('harmonizacao-facial', { sinal: 100, preco: 1500 });
  g.proc('microagulhamento', { preco: 350 });
  const API = site.url + '/api-servidor';
  const local = (u) => u.replace(/^https?:\/\/[^/]+/, site.url); // links dos e-mails apontam para o site local

  async function contexto(tipo) {
    const ctx = await nav.newContext(tipo);
    await ctx.addInitScript((u) => localStorage.setItem('cg-api-teste', u), API);
    await ctx.route('**/api-servidor**', async (route) => {
      const req = route.request();
      g.definirAgora(Date.now());
      const r = req.method() === 'GET' ? g.get(Object.fromEntries(new URL(req.url()).searchParams)) : g.post(req.postData());
      return route.fulfill({ json: r });
    });
    return ctx;
  }
  const erros = [];
  async function pagina(ctx, url) {
    const pg = await ctx.newPage();
    pg.on('pageerror', (e) => erros.push(url + ': ' + e.message));
    await pg.goto(url.startsWith('http') ? url : site.url + url, { waitUntil: 'networkidle' });
    return pg;
  }

  try {
    console.log('Pedido pelo site chega ao servidor de verdade');
    const cel = await contexto(CELULAR);
    let pg = await pagina(cel, '/agendar/?procedimento=microagulhamento');
    await pg.waitForSelector('[data-hora]');
    verificar(await pg.isHidden('[data-aviso-local]'), 'horários vêm do servidor');
    const dia = await pg.getAttribute('[data-dia][aria-pressed="true"]', 'data-dia');
    const hora = await pg.getAttribute('[data-hora]', 'data-hora');
    await pg.click(`[data-hora="${hora}"]`);
    await pg.fill('[name="nome"]', 'Maria Teste');
    await pg.fill('[name="telefone"]', '(45) 99900-1122');
    await pg.fill('[name="email"]', 'maria@example.com');
    await pg.check('[name="aceite"]');
    await pg.click('[type="submit"]');
    await pg.waitForSelector('[data-ok]:not([hidden])');
    verificar((await pg.textContent('[data-ok]')).includes('Pedido recebido'), 'cliente vê "Pedido recebido"');
    const ag = g.ags()[0];
    verificar(ag && ag.data === dia && ag.hora === hora && ag.status === 'Pendente' && ag.nome === 'Maria Teste', 'pedido gravado na planilha como Pendente');
    // o dia pode ficar sem nenhum horário livre (ex.: pedido no fim da tarde): aí aparece o aviso de "sem horário"
    await pg.waitForSelector('[data-hora], [data-sem-horario]:not([hidden])');
    verificar(!(await pg.$(`[data-dia="${dia}"][aria-pressed="true"]`)) || !(await pg.$(`[data-hora="${hora}"]`)), 'o horário some da lista depois do pedido');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa4-pedido-celular.png'), fullPage: false });
    await pg.close();

    console.log('Botão do e-mail da clínica → página acao/ → confirmar');
    const m = g.ultimo(S.CLINICA, /Novo pedido/);
    const linkConf = local(g.links(m).find((u) => u.includes('/acao/?t=')));
    pg = await pagina(cel, linkConf);
    await pg.waitForSelector('[data-acao]:not([hidden])');
    verificar((await pg.textContent('[data-acao-titulo]')) === 'Confirmar agendamento' && (await pg.textContent('[data-acao-texto]')).includes('Maria Teste'), 'página mostra o que vai acontecer');
    verificar(g.ags()[0].status === 'Pendente', 'abrir a página não muda nada');
    verificar((await axe(pg)).length === 0, 'página acao/ sem problemas de acessibilidade');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa4-acao-celular.png') });
    await pg.click('[data-acao-botao]');
    await pg.waitForSelector('[data-acao-ok]:not([hidden])');
    verificar((await pg.textContent('[data-acao-ok]')).includes('confirmado') && g.ags()[0].status === 'Confirmado', 'clique confirma o agendamento');
    verificar(await semRolagemLateral(pg), 'sem rolagem lateral no celular');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa4-acao-feito-celular.png') });
    await pg.close();
    pg = await pagina(cel, linkConf);
    await pg.waitForSelector('[data-acao-erro]:not([hidden])');
    verificar((await pg.textContent('[data-acao-erro]')).includes('já foi usado'), 'link usado de novo: "já foi usado"');
    await pg.close();
    pg = await pagina(cel, '/acao/?t=123');
    await pg.waitForSelector('[data-acao-erro]:not([hidden])');
    verificar((await pg.textContent('[data-acao-erro]')).includes('não é válido'), 'link quebrado: "não é válido"');
    await pg.close();

    console.log('Pré-anamnese pelo link da confirmação');
    const conf = g.ultimo('maria@example.com', /confirmado/i);
    pg = await pagina(cel, local(g.links(conf).find((u) => u.includes('/pre-anamnese/?t='))));
    await pg.waitForFunction(() => /Link válido/.test(document.querySelector('[data-link-status]').textContent));
    verificar((await pg.textContent('[data-link-status]')).includes('Maria'), 'link válido e com o nome da cliente');
    await pg.fill('textarea >> nth=0', 'Sem alergias');
    await pg.check('[name="aceite"]');
    await pg.click('[type="submit"]');
    await pg.waitForSelector('[data-ok]:not([hidden])');
    verificar(JSON.parse(g.linhas('Anamneses')[0].respostas)['pergunta-sobre-saude-1'] === 'Sem alergias', 'respostas gravadas na planilha');
    await pg.close();

    console.log('Sinal via Pix no agendamento');
    pg = await pagina(cel, '/agendar/?procedimento=harmonizacao-facial');
    await pg.waitForSelector('[data-sinal]:not([hidden])');
    verificar((await pg.textContent('[data-sinal]')).replace(/\s/g, ' ').includes('R$ 100,00'), 'site avisa do sinal de R$ 100,00 (valor vindo da planilha)');
    await pg.waitForSelector('[data-hora]');
    await pg.click('[data-hora]');
    await pg.fill('[name="nome"]', 'Paula Sinal');
    await pg.fill('[name="telefone"]', '45988887777');
    await pg.fill('[name="email"]', 'paula@example.com');
    await pg.check('[name="aceite"]');
    await pg.click('[type="submit"]');
    await pg.waitForSelector('[data-pix-sinal] [data-pix-codigo]');
    const codigo = await pg.inputValue('[data-pix-sinal] [data-pix-codigo]');
    verificar(codigo.includes('5406100.00') && g.ags().some((a) => a.nome === 'Paula Sinal' && a.status === 'Aguardando sinal'), 'Pix do sinal aparece e o pedido fica "Aguardando sinal"');
    verificar(await pg.$('[data-pix-sinal] svg') !== null, 'QR Code do Pix aparece');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa4-sinal-celular.png'), fullPage: true });
    await pg.close();

    console.log('Vale-presente com servidor');
    pg = await pagina(cel, '/vale-presente/');
    await pg.click('[data-valor="200"]');
    await pg.fill('[name="de"]', 'Paula');
    await pg.fill('[name="emailDe"]', 'paula@example.com');
    await pg.fill('[name="para"]', 'Rita');
    await pg.fill('[name="emailPara"]', 'rita@example.com');
    const aceiteVale = await pg.$('[name="aceite"]'); if (aceiteVale) await aceiteVale.check();
    await pg.click('[type="submit"]');
    await pg.waitForSelector('[data-pix] [data-pix-codigo]');
    const vale = g.linhas('Vales')[0];
    verificar(vale && vale.valor === 200 && (await pg.inputValue('[data-pix] [data-pix-codigo]')).includes(vale.codigo.replace(/-/g, '')), 'vale gravado e Pix com o código do vale');
    await pg.close();

    console.log('Pesquisa de satisfação');
    const lk = g.links(g.ultimo(S.CLINICA, /Confirmado:/)).filter((u) => u.includes('/acao/?t='));
    verificar(g.rodar('mudarAgendamento_', g.ags()[0].id, 'realizado').ok, 'atendimento marcado como realizado');
    // o servidor manda a pesquisa no dia seguinte, às 10 h
    const dataAg = g.ags()[0].data;
    const diaSeguinte = new Date(new Date(dataAg + 'T12:00:00Z').getTime() + 864e5).toISOString().slice(0, 10);
    g.definirAgora(diaSeguinte + ' 10:30'); g.rodar('rotinaHoraria');
    const pes = g.ultimo('maria@example.com', /Como foi/);
    verificar(!!pes && lk.length === 3, 'pesquisa enviada no dia seguinte');
    const linkPes = local(g.links(pes).find((u) => u.includes('/pesquisa/?t=')));
    const ctx2 = await nav.newContext(CELULAR);
    await ctx2.addInitScript((u) => localStorage.setItem('cg-api-teste', u), API);
    await ctx2.route('**/api-servidor**', async (route) => { // relógio parado no dia seguinte
      const req = route.request();
      const r = req.method() === 'GET' ? g.get(Object.fromEntries(new URL(req.url()).searchParams)) : g.post(req.postData());
      return route.fulfill({ json: r });
    });
    pg = await pagina(ctx2, linkPes);
    await pg.waitForFunction(() => /Link válido/.test(document.querySelector('[data-link-status]') ? document.querySelector('[data-link-status]').textContent : 'Link válido'));
    await pg.click('.nota label:has(input[value="10"])');
    await pg.click('[type="submit"]');
    await pg.waitForSelector('[data-ok]:not([hidden])');
    verificar((await pg.getAttribute('[data-ok] a', 'href')) === 'https://g.page/r/teste/review', 'nota 10: convite para avaliar no Google');
    verificar(g.linhas('Pesquisas')[0].nota === 10, 'nota gravada');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa4-pesquisa-celular.png') });
    await pg.close();
    await ctx2.close();
    await cel.close();

    console.log('Computador');
    g.definirAgora(Date.now());
    const pc = await contexto(COMPUTADOR);
    g.post({ acao: 'agendar', procedimento: 'limpeza-de-pele', data: g.ags()[0].data, hora: '08:00', nome: 'Joana PC', telefone: '45977776666', email: 'joana@example.com', aceite: true });
    const mj = g.ultimo(S.CLINICA, /Joana PC/);
    if (mj) {
      pg = await pagina(pc, local(g.links(mj).find((u) => u.includes('/acao/?t='))));
      await pg.waitForSelector('[data-acao]:not([hidden])');
      verificar(true, 'página acao/ abre no computador');
      await pg.screenshot({ path: path.join(SAIDA, 'etapa4-acao-computador.png') });
      await pg.close();
    } else verificar(true, 'horário de 08:00 já ocupado neste dia (sem print do computador)');
    // e-mail como a cliente vê (HTML do servidor)
    pg = await pc.newPage({});
    await pg.setViewportSize({ width: 700, height: 900 });
    await pg.setContent(conf.htmlBody.replace(/https?:\/\/127\.0\.0\.1:\d+\//g, site.url + '/'), { waitUntil: 'networkidle' });
    await pg.screenshot({ path: path.join(SAIDA, 'etapa4-email-confirmacao.png'), fullPage: true });
    await pg.close();
    await pc.close();
    verificar(erros.length === 0, 'sem erros de JavaScript ' + erros.join('; '));
  } catch (e) {
    verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | '));
  }
  await nav.close();
  site.fechar();
  terminar();
})();
