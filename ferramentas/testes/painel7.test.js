// Etapa 7 no navegador, com o código REAL do servidor (Google simulado):
// pendências no Início (pré-anamnese, LGPD), agenda Google na Agenda, pré-anamnese pelo WhatsApp, Configurações › Sistema
// (cópia de segurança, agenda Google), registro de acesso, Pedidos LGPD (responder, baixar, apagar), câmera guiada
// (câmera falsa do Chromium), aplicativo instalável (manifesto, service worker, sem internet), celular, acessibilidade, prints.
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

(async () => {
  const site = await servidorEstatico();
  const nav = await chromium.launch({ args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream'] });
  const g = S.novo({ soEmail: true });
  g.definirAgora(Date.now());
  g.config('enderecoSite', site.url + '/');
  g.config('agendaGoogle', 'Sim');
  const P = (op, d) => g.post(Object.assign({ acao: 'painel', op }, d || {}));
  const adm = P('entrar', { email: C });
  const amanha = new Date(Date.now() + 864e5); if (amanha.getDay() === 0) amanha.setDate(amanha.getDate() + 1);
  const DIA = iso(amanha);
  g.post({ acao: 'agendar', procedimento: 'microagulhamento', data: DIA, hora: '10:00', nome: 'Maria Site', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true });
  g.post({ acao: 'agendar', procedimento: 'microagulhamento', data: DIA, hora: '16:00', nome: 'Paula Respondeu', telefone: '(45) 99900-3344', email: 'paula@example.com', aceite: true });
  g.post({ acao: 'agendar', procedimento: 'limpeza-de-pele', data: DIA, hora: '17:30', nome: 'Rita Apagar', telefone: '(45) 99900-5566', email: 'rita@example.com', aceite: true });
  const ags = g.ags().sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
  const [agMaria, agPaula, agRita] = ags;
  ags.forEach((a) => P('agendamento', { token: adm.token, id: a.id, acaoAg: 'confirmar' }));
  const t = /t=([a-f0-9]{64})/.exec(P('linkAnamnese', { token: adm.token, id: agPaula.id }).url)[1];
  verificar(g.post({ acao: 'anamnese', t, aceite: true, alergias: 'nenhuma' }).ok, 'preparo: Paula respondeu a pré-anamnese');
  const p14 = g.ctx.Utilities.parseDate(DIA + ' 14:00', 'America/Sao_Paulo', 'yyyy-MM-dd HH:mm');
  g.calendar.cals.primary.createEvent('Dentista', p14, new Date(p14.getTime() + 3600000));
  g.post({ acao: 'lgpd', tipo: 'Exclusão dos meus dados', nome: 'Rita Apagar', email: 'rita@example.com', detalhes: 'Não quero mais receber nada.' });
  P('salvarFicha', { token: adm.token, clienteId: agMaria.clienteId, ficha: { alergias: 'dipirona' } });
  // foto de um atendimento anterior (para aparecer em transparência)
  const JPEG = 'data:image/jpeg;base64,' + fs.readFileSync(path.join(__dirname, '..', '..', 'assets', 'img', 'og-image.jpg')).toString('base64');
  verificar(P('salvarFoto', { token: adm.token, clienteId: agMaria.clienteId, angulo: 'frente', consentimento: true, dados: JPEG }).ok, 'preparo: foto de um atendimento anterior');


  const API = site.url + '/api-servidor';
  async function contexto(tipo) {
    const ctx = await nav.newContext(Object.assign({ permissions: ['camera'], acceptDownloads: true }, tipo));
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
    verificar(v.length === 0, nome + ': sem problemas de acessibilidade' + (tipo ? ' (' + tipo + ')' : '') + (v.length ? ' → ' + v.map((x) => x.id + ' ' + x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')).join(' | ') : ''));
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
  const texto = (pg) => pg.textContent('[data-conteudo]');
  const fecharJanelas = (pg) => pg.evaluate(() => document.querySelectorAll('.fundo').forEach((f) => f.remove()));

  try {
    console.log('Início: pendências do servidor');
    const ctx = await contexto(COMPUTADOR);
    let pg = await abrir(ctx, '/gestao/');
    verificar((await pg.textContent('.versao')).includes('V1.21'), 'versão V1.21 na entrada');
    await entrar(pg, C);
    verificar((await pg.textContent('.menu .rodape')).includes('V1.21'), 'versão V1.21 no painel');
    await pg.waitForFunction(() => /Pré-anamnese/.test(document.querySelector('[data-conteudo]').textContent), null, { timeout: 10000 });
    let tx = await texto(pg);
    verificar(tx.includes('Paula Respondeu respondeu') && tx.includes('falta revisar'), 'Início: pré-anamnese para revisar');
    verificar(tx.includes('Maria Site ainda não respondeu') && tx.includes('Enviar pelo WhatsApp'), 'Início: quem não respondeu, com botão do WhatsApp');
    verificar(/1 pedido\(s\) sobre dados pessoais/.test(tx), 'Início: pedido LGPD em aberto');
    await pg.click('[data-anam="' + agMaria.id + '"]');
    await pg.waitForSelector('.janela [data-msg]');
    const msgW = await pg.inputValue('.janela [data-msg]');
    const linkW = await pg.getAttribute('.janela a.bt', 'href');
    verificar(/pre-anamnese\/\?t=[a-f0-9]{64}/.test(msgW) && /^https:\/\/wa\.me\/55\d+\?text=/.test(linkW), 'pré-anamnese pelo WhatsApp: mensagem com link pessoal');
    await conferir(pg, 'Pré-anamnese (janela)');
    await pg.keyboard.press('Escape');
    await conferir(pg, 'Início');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa7-inicio-computador.png'), fullPage: true });

    console.log('Agenda: compromissos da agenda Google');
    await pg.evaluate(() => window.CGP.carregarCatalogo());
    await ir(pg, 'agenda/dia/' + DIA);
    await pg.waitForSelector('.ev--google', { timeout: 10000 });
    tx = await texto(pg);
    verificar(tx.includes('Dentista') && tx.includes('14:00–15:00') && tx.includes('Agenda Google'), 'compromisso do Google aparece em cinza no dia');
    const ordem = await pg.$$eval('.dia-lista .ev b', (bs) => bs.map((b) => b.textContent.slice(0, 5)));
    verificar(ordem.join(',') === ['10:00', '14:00', '16:00', '17:30'].join(','), 'compromisso entra na ordem do horário');
    await pg.click('.ev--google');
    await pg.waitForSelector('.janela a[href*="calendar.google.com"]');
    verificar((await pg.textContent('.janela')).includes('bloqueia os horários do site'), '"Ver": abre o compromisso com o link para a agenda Google');
    await conferir(pg, 'Agenda Google (janela)');
    await pg.keyboard.press('Escape');
    await conferir(pg, 'Agenda (dia)');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa7-agenda-computador.png'), fullPage: true });
    await ir(pg, 'agenda/semana/' + DIA);
    await pg.waitForSelector('.semana .ev--google');
    verificar(true, 'compromisso também aparece na semana');
    await ir(pg, 'agenda/mes/' + DIA);
    await pg.waitForSelector('.mes .q.g');
    verificar(true, 'mês mostra a contagem de compromissos do Google');
    // detalhes do agendamento: pré-anamnese por e-mail
    await ir(pg, 'agenda/dia/' + DIA);
    await pg.click('[data-ag="' + agMaria.id + '"]');
    await pg.click('.janela [data-anam="email"]');
    await pg.waitForFunction(() => /Pré-anamnese enviada/.test(document.querySelector('.avisos') && document.querySelector('.avisos').textContent));
    verificar(!!g.ultimo('maria@example.com', /^Pré-anamnese/), 'pré-anamnese por e-mail a partir do agendamento');

    console.log('Configurações › Sistema e Registro de acesso');
    await ir(pg, 'configuracoes/sistema');
    await pg.waitForFunction(() => /Cópia de segurança/.test(document.querySelector('[data-conteudo]').textContent) && /nenhuma ainda/.test(document.querySelector('[data-conteudo]').textContent), null, { timeout: 10000 });
    verificar(true, 'Sistema mostra que ainda não há cópia');
    await pg.click('[data-backup]');
    await pg.waitForFunction(() => /Cópia feita/.test(document.querySelector('.avisos').textContent), null, { timeout: 10000 });
    await pg.waitForFunction(() => /Abrir no Google Drive/.test(document.querySelector('[data-conteudo]').textContent), null, { timeout: 10000 });
    verificar(g.props.BACKUP_ULTIMO && g.drive.DriveApp.getFolderById(g.props.PASTA_BACKUP).getFiles().hasNext(), '"Fazer uma cópia agora" cria a cópia no Drive e mostra a data e a pasta');
    await pg.click('[data-agenda-agora]');
    await pg.waitForFunction(() => /Agenda Google atualizada: 3 novo/.test(document.querySelector('.avisos').textContent), null, { timeout: 10000 });
    verificar(Object.values(g.calendar.cals.primary._events).filter((e) => e.getTag('cgAgendamento')).length === 3, '"Atualizar a agenda agora" copia os 3 atendimentos');
    tx = await texto(pg);
    verificar(tx.includes('Rotina automática') && tx.includes('Só com o e-mail'), 'Sistema mostra rotina e o aviso da entrada sem senha');
    await pg.uncheck('[name="agendaBloqueia"]');
    await pg.click('form:has([name="agendaBloqueia"]) [type="submit"]');
    await pg.waitForFunction(() => /Configurações salvas/.test(document.querySelector('.avisos').textContent));
    verificar(g.linhas('Config').find((r) => r.chave === 'agendaBloqueia').valor === 'Não', 'liga/desliga do bloqueio salvo');
    // Agenda da Camila: e-mail da agenda; antes de compartilhar dá erro claro; depois os atendimentos vão para lá
    const formAg = 'form:has([name="agendaId"])';
    await pg.fill('[name="agendaId"]', 'nao-e-email');
    await pg.click(formAg + ' [type="submit"]');
    await pg.waitForFunction(() => /Confira: E-mail da sua agenda Google/.test(document.querySelector('form:has([name="agendaId"]) [data-erro]').textContent));
    verificar(await pg.getAttribute('[name="agendaId"]', 'aria-invalid') === 'true', 'e-mail da agenda inválido: avisa e marca o campo');
    await pg.fill('[name="agendaId"]', 'Camila.Teste@Gmail.com');
    await pg.click(formAg + ' [type="submit"]');
    await pg.waitForFunction(() => /Configurações salvas/.test(document.querySelector('.avisos').textContent) && /camila\.teste@gmail\.com/.test(document.querySelector('[data-conteudo]').textContent), null, { timeout: 10000 });
    verificar(g.linhas('Config').find((r) => r.chave === 'agendaId').valor === 'camila.teste@gmail.com', 'e-mail da agenda salvo e mostrado em "Agenda usada"');
    await pg.click('[data-agenda-agora]');
    await pg.waitForFunction(() => /ainda não foi compartilhada/.test(document.querySelector('.avisos').textContent), null, { timeout: 10000 });
    await pg.waitForFunction(() => /Último erro[\s\S]*ainda não foi compartilhada/.test(document.querySelector('[data-conteudo]').textContent), null, { timeout: 10000 });
    verificar(true, 'agenda não compartilhada: aviso claro e erro na situação');
    const dela = g.calendar.cal('camila.teste@gmail.com', 'Camila', false); dela._listada = false;
    await pg.click('[data-agenda-agora]');
    await pg.waitForFunction(() => /Agenda Google atualizada: 3 novo/.test(document.querySelector('.avisos').textContent), null, { timeout: 10000 });
    verificar(Object.values(dela._events).filter((e) => e.getTag('cgAgendamento')).length === 3, 'compartilhada: os 3 atendimentos vão para a agenda dela');
    await pg.waitForFunction(() => !/Último erro/.test(document.querySelector('[data-conteudo]').textContent), null, { timeout: 10000 });
    verificar(true, 'o erro some da situação');
    await pg.click('details:has(> summary:text("Como ligar a sua agenda")) > summary');
    await conferir(pg, 'Configurações › Sistema');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa7-sistema-computador.png'), fullPage: true });
    await ir(pg, 'configuracoes/registro');
    await pg.waitForSelector('[data-conteudo] table tbody tr td');
    await pg.waitForFunction(() => /dipirona|abriu anamnese|alterou anamnese/.test(document.querySelector('[data-conteudo]').textContent), null, { timeout: 10000 });
    tx = await texto(pg);
    verificar(tx.includes('alterou anamnese') && tx.includes('Maria Site'), 'registro de acesso mostra quem mexeu nos dados de saúde de quem');
    await pg.fill('[data-reg-busca]', 'Maria');
    await espera(200);
    verificar((await pg.$$('[data-conteudo] tbody tr')).length >= 1, 'filtro do registro');
    await pg.click('[data-reg="sistema"]');
    await pg.waitForFunction(() => /painel:backup/.test(document.querySelector('[data-conteudo]').textContent), null, { timeout: 10000 });
    verificar(true, 'registro do sistema mostra as ações (cópia feita pelo painel)');
    await conferir(pg, 'Configurações › Registro');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa7-registro-computador.png'), fullPage: true });

    console.log('Câmera guiada (câmera falsa)');
    await ir(pg, 'atendimento/' + agMaria.id, '[data-galeria-at]');
    await pg.waitForSelector('[data-galeria-at] [data-nova-foto]');
    await pg.click('[data-galeria-at] [data-nova-foto]');
    await pg.waitForSelector('.janela [data-consent]');
    verificar(await pg.isDisabled('.janela [data-comecar]'), 'câmera só abre depois de marcar a autorização da cliente');
    await conferir(pg, 'Câmera (autorização)');
    await pg.check('.janela [data-consent]');
    await pg.click('.janela [data-comecar]');
    await pg.waitForFunction(() => { const v = document.querySelector('.janela [data-video]'); return v && v.videoWidth > 0; }, null, { timeout: 10000 });
    verificar((await pg.$eval('.janela [data-silhueta]', (s) => s.innerHTML)).includes('ellipse'), 'silhueta da frente aparece sobre a câmera');
    await pg.waitForSelector('.janela [data-anterior]:not([hidden])', { timeout: 10000 });
    verificar(await pg.isVisible('.janela [data-opac]'), 'a foto anterior do mesmo ângulo aparece em transparência, com controle');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa7-camera-computador.png') });
    await conferir(pg, 'Câmera');
    await pg.click('.janela [data-tirar]');
    await pg.waitForSelector('.janela [data-tirada]:not([hidden])');
    await pg.click('.janela [data-usar]');
    await pg.waitForFunction(() => /1 foto\(s\) salva/.test(document.querySelector('.janela [data-contagem]').textContent), null, { timeout: 15000 });
    const fotos = g.linhas('Fotos').filter((f) => f.agendamentoId === agMaria.id);
    verificar(fotos.length === 1 && fotos[0].angulo === 'frente', 'foto salva no servidor, com ângulo e atendimento');
    verificar((await pg.getAttribute('.janela [data-angulo="perfil-direito"]', 'aria-pressed')) === 'true', 'depois de salvar, passa para o próximo ângulo');
    verificar(await pg.isHidden('.janela [data-linha-anterior]'), 'perfil sem foto anterior: sem transparência');
    await pg.keyboard.press('Escape');
    await espera(300);
    verificar(await pg.evaluate(() => !document.querySelector('video')), 'fechar a janela desliga a câmera');
    await pg.waitForSelector('[data-galeria-at] .miniatura img[src^="data:image/jpeg"]', { timeout: 10000 });
    verificar(true, 'foto aparece na galeria do atendimento');
    await ir(pg, 'clientes/' + agMaria.clienteId);
    await pg.click('[data-aba="fotos"]');
    await pg.waitForSelector('[data-galeria] .miniatura img[src^="data:image/jpeg"]', { timeout: 10000 });
    await pg.click('[data-galeria] .miniatura');
    await pg.waitForSelector('.janela [data-a][src^="data:image"]');
    verificar(true, 'ficha da cliente › Fotos: abre a foto ampliada');
    await conferir(pg, 'Foto ampliada');
    await pg.keyboard.press('Escape');
    verificar(await pg.evaluate(() => !Object.keys(localStorage).some((k) => (localStorage.getItem(k) || '').includes('data:image/jpeg'))), 'as fotos não ficam guardadas no aparelho');
    await conferir(pg, 'Clientes › Fotos');

    console.log('Pedidos LGPD');
    await ir(pg, 'lgpd');
    await pg.waitForSelector('[data-responder]');
    tx = await texto(pg);
    verificar(tx.includes('Exclusão dos meus dados') && tx.includes('Rita Apagar') && tx.includes('prazo'), 'lista o pedido com o prazo');
    await conferir(pg, 'Pedidos LGPD');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa7-lgpd-computador.png'), fullPage: true });
    const [down] = await Promise.all([pg.waitForEvent('download'), pg.click('[data-exportar]')]);
    const arq = await down.path();
    const dadosRita = JSON.parse(fs.readFileSync(arq, 'utf8'));
    verificar(/^dados-rita-apagar-\d{4}-\d{2}-\d{2}\.json$/.test(down.suggestedFilename()) && dadosRita.cadastro.nome === 'Rita Apagar' && dadosRita.agendamentos.length === 1, '"Baixar os dados dela" gera o arquivo com tudo');
    await pg.click('[data-apagar]');
    await pg.waitForSelector('.janela [name="conf"]');
    await conferir(pg, 'Apagar dados (janela)');
    await pg.fill('.janela [name="conf"]', 'apagar');
    await pg.click('.janela [type="submit"]');
    await pg.waitForSelector('.janela [data-erro]:not([hidden])');
    verificar(true, 'confirmação errada não apaga');
    await pg.fill('.janela [name="conf"]', 'APAGAR');
    await pg.click('.janela [type="submit"]');
    await pg.waitForFunction(() => /Dados apagados/.test(document.querySelector('.avisos').textContent), null, { timeout: 10000 });
    verificar(g.linhas('Clientes').find((c) => c.id === agRita.clienteId).nome === 'Cliente removida (LGPD)', 'dados da cliente apagados no servidor');
    await sincronizado(pg);
    await pg.waitForFunction((id) => window.CGP.item('clientes', id).nome === 'Cliente removida (LGPD)', agRita.clienteId, { timeout: 15000 });
    verificar(true, 'o painel recebe a cliente já sem os dados');
    await pg.click('[data-responder]');
    await pg.waitForSelector('.janela [name="resposta"]');
    verificar((await pg.inputValue('.janela [name="resposta"]')).includes('foram apagados'), 'resposta com texto pronto para o tipo de pedido');
    await conferir(pg, 'Responder LGPD (janela)');
    await pg.click('.janela [type="submit"]');
    await pg.waitForFunction(() => /Resposta salva e enviada/.test(document.querySelector('.avisos').textContent), null, { timeout: 10000 });
    verificar(g.linhas('PedidosLGPD')[0].status === 'Respondido' && !!g.ultimo('rita@example.com', /Resposta ao seu pedido/), 'resposta salva e enviada por e-mail');
    await pg.waitForFunction(() => /Nenhum pedido em aberto/.test(document.querySelector('[data-conteudo]').textContent));
    verificar(true, 'pedido sai da lista dos abertos');
    verificar(erros.length === 0, 'nenhum erro de JavaScript (computador)' + (erros.length ? ' → ' + erros.join(' | ') : ''));

    console.log('Aplicativo instalável (PWA)');
    const man = await pg.evaluate(async () => { const l = document.querySelector('link[rel="manifest"]'); const r = await fetch(l.href); return { tipo: r.headers.get('content-type'), j: await r.json() }; });
    verificar(/manifest\+json/.test(man.tipo) && man.j.display === 'standalone' && man.j.start_url === './painel.html' && man.j.icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable'), 'manifesto do painel com ícones e tela cheia');
    await pg.evaluate(() => navigator.serviceWorker.ready);
    await pg.reload({ waitUntil: 'networkidle' });
    const controlado = await pg.evaluate(() => !!navigator.serviceWorker.controller && navigator.serviceWorker.controller.scriptURL);
    verificar(/\/gestao\/sw\.js$/.test(controlado || ''), 'service worker ativo no painel');
    const cdp = await ctx.newCDPSession(pg);
    const inst = await cdp.send('Page.getInstallabilityErrors');
    verificar(inst.installabilityErrors.length === 0, 'PWA instalável (Chrome não aponta nenhum impedimento)' + (inst.installabilityErrors.length ? ' → ' + JSON.stringify(inst.installabilityErrors) : ''));
    // sem internet: o site (GitHub Pages) fica inacessível; só o servidor simulado responde
    await ctx.route((u) => u.href.startsWith(site.url) && !u.href.includes('api-servidor'), (r) => r.abort('internetdisconnected'));
    const semRede = await pg.evaluate(() => fetch('../robots.txt?x=' + Date.now()).then(() => false, () => true));
    verificar(semRede, 'preparo: site fora do ar para este aparelho');
    await pg.reload({ waitUntil: 'domcontentloaded' });
    await pg.waitForSelector('[data-conteudo] h1', { timeout: 10000 });
    await espera(800);
    tx = await texto(pg);
    verificar(tx.length > 50 && (await pg.textContent('.menu .rodape')).includes('V1.21') && (await pg.$$eval('link[rel=stylesheet]', (ls) => ls.every((l) => l.sheet))), 'sem internet, o painel abre do aparelho (páginas, estilos e scripts guardados)');
    await ctx.close();

    console.log('Celular');
    const cel = await contexto(CELULAR);
    pg = await abrir(cel, '/gestao/');
    await entrar(pg, C);
    await pg.evaluate(() => window.CGP.carregarCatalogo());
    for (const r of ['inicio', 'agenda/dia/' + DIA, 'lgpd', 'configuracoes/sistema', 'configuracoes/registro', 'clientes/' + agMaria.clienteId, 'atendimento/' + agMaria.id, 'ajuda']) {
      await ir(pg, r); await espera(700);
      if (r.startsWith('clientes/')) { await pg.click('[data-aba="fotos"]'); await espera(700); }
      await conferir(pg, r, 'celular');
      if (['inicio', 'agenda/dia/' + DIA, 'lgpd', 'configuracoes/sistema'].includes(r)) await pg.screenshot({ path: path.join(SAIDA, 'etapa7-' + r.split('/').slice(0, 2).join('-').replace(/-\d{4}.*/, '') + '-celular.png') });
    }
    await ir(pg, 'atendimento/' + agMaria.id, '[data-galeria-at]');
    await pg.waitForSelector('[data-galeria-at] [data-nova-foto]');
    await pg.click('[data-galeria-at] [data-nova-foto]');
    await pg.check('.janela [data-consent]');
    await pg.click('.janela [data-comecar]');
    await pg.waitForFunction(() => { const v = document.querySelector('.janela [data-video]'); return v && v.videoWidth > 0; }, null, { timeout: 10000 });
    await espera(300);
    await conferir(pg, 'Câmera', 'celular');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa7-camera-celular.png') });
    await fecharJanelas(pg);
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
