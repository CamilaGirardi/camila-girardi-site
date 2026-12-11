// Painel no navegador falando com o código REAL do servidor (Google simulado).
// Primeiro acesso → senha → código → cada módulo; sincronização, offline, desfazer; celular sem rolagem lateral; acessibilidade; prints.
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
const C = S.CLINICA, SENHA = 'Clinica2026segura';
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

(async () => {
  const site = await servidorEstatico();
  const nav = await chromium.launch();
  const g = S.novo();
  g.definirAgora(Date.now());
  g.config('enderecoSite', site.url + '/');
  g.proc('microagulhamento', { preco: 350 });
  const API = site.url + '/api-servidor';
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const amanha = new Date(Date.now() + 864e5);
  if (amanha.getDay() === 0) amanha.setDate(amanha.getDate() + 1);
  const DIA = iso(amanha);
  // pedido vindo do site, para o painel mostrar
  g.post({ acao: 'agendar', procedimento: 'microagulhamento', data: DIA, hora: '10:00', nome: 'Maria Site', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true });
  let offline = false;

  async function contexto(tipo) {
    const ctx = await nav.newContext(tipo);
    await ctx.addInitScript((u) => localStorage.setItem('cg-api-teste', u), API);
    await ctx.route('**/api-servidor**', async (route) => {
      if (offline) return route.abort('internetdisconnected');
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
    pg.on('dialog', (d) => d.accept());
    await pg.goto(url.startsWith('http') ? url : site.url + url, { waitUntil: 'networkidle' });
    return pg;
  }
  const sincronizado = (pg) => pg.waitForFunction(() => /Sincronizado/.test(document.querySelector('[data-status]').textContent), null, { timeout: 15000 });
  async function conferir(pg, nome, tipo) {
    const v = await axe(pg);
    verificar(v.length === 0, nome + ': sem problemas de acessibilidade' + (tipo ? ' (' + tipo + ')' : '') + (v.length ? ' → ' + v.map((x) => x.id + ' ' + x.nodes.slice(0, 2).map((n) => n.target.join(' ')).join(', ')).join(' | ') : ''));
    if (tipo === 'celular') verificar(await semRolagemLateral(pg), nome + ': sem rolagem lateral no celular');
  }

  try {
    console.log('Primeiro acesso: criar a senha pelo link do e-mail');
    const pc = await contexto(COMPUTADOR);
    let pg = await abrir(pc, '/gestao/');
    verificar(await pg.isVisible('form[data-etapa="senha"]'), 'tela de entrada aparece');
    verificar((await pg.textContent('.versao')).includes('V1.22'), 'versão visível na entrada');
    await conferir(pg, 'entrada');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa5-entrada-computador.png') });
    await pg.click('[data-ir="link"]');
    await pg.fill('form[data-etapa="link"] [name="email"]', C);
    await pg.click('form[data-etapa="link"] [type="submit"]');
    await pg.waitForSelector('[data-msg]:not([hidden])');
    const m = g.ultimo(C, /senha do painel/i);
    const t = m && /senha=([a-f0-9]{64})/.exec(m.htmlBody)[1];
    verificar(!!t, 'link para criar a senha chega por e-mail');
    await pg.goto(site.url + '/gestao/?senha=' + t, { waitUntil: 'networkidle' });
    verificar(await pg.isVisible('form[data-etapa="nova"]') && !(await pg.url()).includes('senha='), 'link abre "criar senha" e some da barra de endereço');
    await pg.fill('form[data-etapa="nova"] [name="senha"]', 'fraca');
    await pg.fill('form[data-etapa="nova"] [name="senha2"]', 'fraca');
    await pg.click('form[data-etapa="nova"] [type="submit"]');
    verificar((await pg.textContent('[data-erro]')).includes('10 caracteres'), 'senha fraca: explica a regra');
    await pg.fill('form[data-etapa="nova"] [name="senha"]', SENHA);
    await pg.fill('form[data-etapa="nova"] [name="senha2"]', SENHA);
    await pg.click('form[data-etapa="nova"] [type="submit"]');
    await pg.waitForSelector('form[data-etapa="senha"]:not([hidden])');
    verificar((await pg.inputValue('form[data-etapa="senha"] [name="email"]')) === C, 'senha salva; e-mail já preenchido para entrar');

    console.log('Entrar com senha + código');
    await pg.fill('form[data-etapa="senha"] [name="senha"]', 'errada123456');
    await pg.click('form[data-etapa="senha"] [type="submit"]');
    await pg.waitForSelector('[data-erro]:not([hidden])');
    verificar((await pg.textContent('[data-erro]')).includes('incorretos'), 'senha errada: mensagem clara');
    await pg.fill('form[data-etapa="senha"] [name="senha"]', SENHA);
    await pg.click('form[data-etapa="senha"] [type="submit"]');
    await pg.waitForSelector('form[data-etapa="codigo"]:not([hidden])');
    const cod = /(\d{6})$/.exec(g.ultimo(C, /Código de acesso/).subject)[1];
    await pg.fill('[name="codigo"]', cod);
    await pg.check('[name="lembrar"]');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa5-codigo-computador.png') });
    await pg.click('form[data-etapa="codigo"] [type="submit"]');
    await pg.waitForURL(/painel\.html/);
    await sincronizado(pg);
    verificar(await pg.evaluate(() => !!localStorage.getItem('cgp-aparelho')), 'aparelho lembrado');

    console.log('Início');
    await pg.waitForSelector('[data-confirmar]');
    verificar((await pg.textContent('.menu .rodape')).includes('V1.22'), 'versão visível no painel');
    verificar((await pg.textContent('[data-conteudo]')).includes('Maria Site'), 'pedido do site aparece no Início');
    await pg.fill('#nova-tarefa', 'Comprar luvas');
    await pg.press('#nova-tarefa', 'Enter');
    await pg.waitForSelector('[data-feita]');
    await sincronizado(pg);
    await pg.waitForFunction(() => /Sincronizado/.test(document.querySelector('[data-status]').textContent) && !JSON.parse(localStorage.getItem('cgp-pendentes')).tarefas[Object.keys(JSON.parse(localStorage.getItem('cgp-pendentes')).tarefas)[0]]);
    verificar(g.linhas('Tarefas').some((x) => x.titulo === 'Comprar luvas' && x.status === 'Aberta'), 'tarefa nova chega na planilha');
    await conferir(pg, 'Início');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa5-inicio-computador.png'), fullPage: true });
    await pg.click('[data-confirmar]');
    await pg.waitForFunction(() => !document.querySelector('[data-confirmar]'));
    verificar(g.ags()[0].status === 'Confirmado' && !!g.ultimo('maria@example.com', /confirmado/i), 'Confirmar no painel: planilha atualizada e cliente avisada');

    console.log('Clientes');
    await pg.click('.menu a[href="#clientes"]');
    await pg.waitForSelector('[data-cli]');
    await pg.click('[data-nova]');
    await pg.fill('.janela [name="nome"]', 'Ana Painel');
    await pg.fill('.janela [name="telefone"]', '(45) 99900-1122');
    await pg.fill('.janela [name="nascimento"]', '1990-' + DIA.slice(5));
    await pg.click('.janela [type="submit"]');
    await pg.waitForSelector('.ficha-topo');
    verificar((await pg.textContent('.ficha-topo')).includes('Ana Painel'), 'cliente nova abre a ficha');
    await sincronizado(pg);
    await espera(900); await pg.evaluate(() => window.CGP.sincronizar()); await sincronizado(pg);
    verificar(g.linhas('Clientes').some((c) => c.nome === 'Ana Painel' && String(c.telefone).endsWith('999001122')), 'cliente chega na planilha');
    await pg.click('[data-voltar]').catch(() => {});
    await pg.goto(site.url + '/gestao/painel.html#clientes', { waitUntil: 'networkidle' });
    await pg.waitForSelector('.aviso');
    verificar((await pg.textContent('.aviso')).includes('Cadastro repetido'), 'mesmo WhatsApp: avisa cadastro repetido');
    await pg.click('[data-juntar]');
    await pg.click('.janela [data-sim]');
    await pg.waitForSelector('.ficha-topo');
    verificar(!(await pg.$('.aviso')) && (await pg.evaluate(() => window.CGP.lista('clientes').length)) === 1, 'Juntar deixa um cadastro só');
    await pg.click('[data-aba="saude"]');
    await pg.click('[data-abrir-saude]');
    await pg.waitForSelector('[data-saude]');
    await pg.fill('[data-saude] [name="alergias"]', 'Lidocaína');
    await pg.click('[data-saude] [type="submit"]');
    await pg.waitForSelector('.alerta-saude');
    verificar((await pg.textContent('.alerta-saude')).includes('Lidocaína'), 'alerta de saúde aparece na ficha');
    verificar(g.linhas('RegistroAcesso').filter((r) => r.quem === C).length >= 3, 'aberturas da ficha registradas');
    verificar(!(await pg.evaluate(() => JSON.stringify(localStorage))).includes('Lidocaína'), 'dado de saúde não fica guardado no aparelho');
    await conferir(pg, 'Clientes');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa5-clientes-computador.png'), fullPage: true });

    console.log('Agenda');
    await pg.click('.menu a[href="#agenda"]');
    await pg.waitForSelector('.grade-dia');
    verificar(true, 'Agenda abre no dia, com todos os horários');
    await pg.click('[data-vista="semana"]');
    await pg.waitForSelector('.semana');
    verificar((await pg.textContent('.semana')).includes('Maria Site') || DIA > iso(new Date(Date.now() + 6 * 864e5)), 'atendimento aparece na semana');
    await pg.click('[data-novo]');
    await pg.fill('.janela [name="cliente"]', 'Maria Site');
    await pg.selectOption('.janela [name="proc"]', { label: 'Microagulhamento' });
    await pg.fill('.janela [name="data"]', DIA);
    await pg.fill('.janela [name="hora"]', '10:30');
    await pg.click('.janela [type="submit"]');
    await pg.waitForSelector('.janela [data-sim]');
    verificar((await pg.locator('.janela').last().textContent()).includes('Horário ocupado'), 'avisa conflito de horário');
    await pg.click('.janela [data-nao]');
    await pg.fill('.janela [name="hora"]', '14:00');
    await pg.click('.janela [type="submit"]');
    await pg.waitForFunction(() => !document.querySelector('.janela'));
    verificar(g.ags().some((a) => a.hora === '14:00' && a.status === 'Confirmado' && a.origem === 'painel'), 'novo agendamento gravado como Confirmado');
    verificar(g.ags().find((a) => a.hora === '14:00').clienteId === g.ags()[0].clienteId, 'ligado à cliente existente');
    await pg.click('[data-vista="mes"]');
    await pg.waitForSelector('.mes');
    await conferir(pg, 'Agenda (mês)');
    await pg.click(`[data-dia="${DIA}"]`);
    await pg.waitForSelector('.dia-lista');
    verificar((await pg.$$('.dia-lista .ev')).length === 2, 'visão do dia mostra os 2 atendimentos');
    await pg.click('[data-vista="semana"]');
    await pg.waitForSelector('.semana');
    await conferir(pg, 'Agenda');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa5-agenda-computador.png'), fullPage: true });

    console.log('Financeiro');
    await pg.click('.menu a[href="#financeiro"]');
    await pg.waitForSelector('[data-novo="Entrada"]');
    await pg.click('[data-novo="Entrada"]');
    await pg.fill('.janela [name="descricao"]', 'Pacote microagulhamento');
    await pg.fill('.janela [name="valor"]', '1.050,00');
    await pg.selectOption('.janela [name="status"]', 'Pendente');
    await pg.selectOption('.janela [name="repetir"]', 'p3');
    await pg.click('.janela [type="submit"]');
    await pg.waitForSelector('.toast');
    verificar((await pg.locator('.toast').last().textContent()).includes('3 lançamentos'), 'parcelado em 3x cria 3 lançamentos');
    await pg.click('[data-aba="receber"]');
    await pg.waitForSelector('[data-baixa]');
    verificar((await pg.$$('[data-baixa]')).length === 3 && /R\$\s350,00/.test(await pg.textContent('.tabela')), 'a receber: 3 parcelas de R$ 350,00');
    await pg.click('[data-baixa]');
    await pg.click('.janela [data-data]');
    await pg.waitForFunction(() => document.querySelectorAll('[data-baixa]').length === 2);
    verificar(true, 'baixa pelo selo "A receber" (Data do recebimento → Hoje)');
    await espera(900); await pg.evaluate(() => window.CGP.sincronizar()); await sincronizado(pg);
    const fin = g.linhas('Financeiro');
    verificar(fin.length === 3 && fin.filter((f) => f.status === 'Pago').length === 1 && fin.every((f) => Number(f.valor) === 350 && f.grupo), 'planilha: 3 parcelas do mesmo grupo, 1 paga');
    await pg.click('[data-aba="lancamentos"]');
    await pg.click('tr[data-editar] button[data-editar]');
    await pg.click('.janela [data-excluir]');
    await pg.waitForSelector('.toast:has-text("excluído") button');
    await pg.click('.toast:has-text("excluído") button');
    await espera(900); await pg.evaluate(() => window.CGP.sincronizar()); await sincronizado(pg);
    verificar(g.linhas('Financeiro').every((f) => !f.deletedAt), 'Excluir + Desfazer: nada sumiu');
    await conferir(pg, 'Financeiro');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa5-financeiro-computador.png'), fullPage: true });
    for (const a of ['fluxo', 'clientes', 'categorias']) { await pg.click(`[data-aba="${a}"]`); await conferir(pg, 'Financeiro/' + a); }

    console.log('Sem internet');
    offline = true;
    await pc.setOffline(true);
    await pg.evaluate(() => window.dispatchEvent(new Event('offline')));
    await pg.click('.menu a[href="#inicio"]');
    await pg.fill('#nova-tarefa', 'Tarefa sem internet');
    await pg.press('#nova-tarefa', 'Enter');
    await pg.waitForFunction(() => /Sem internet/.test(document.querySelector('[data-status]').textContent));
    verificar(!g.linhas('Tarefas').some((x) => x.titulo === 'Tarefa sem internet'), 'sem internet: guarda no aparelho');
    offline = false;
    await pc.setOffline(false);
    await pg.evaluate(() => window.dispatchEvent(new Event('online')));
    await pg.waitForFunction(() => /Sincronizado/.test(document.querySelector('[data-status]').textContent) && !Object.keys(JSON.parse(localStorage.getItem('cgp-pendentes')).tarefas).length, null, { timeout: 15000 });
    verificar(g.linhas('Tarefas').some((x) => x.titulo === 'Tarefa sem internet'), 'internet volta: envia sozinho');

    console.log('Sair e entrar de novo (aparelho lembrado)');
    await pg.click('[data-sair]');
    await pg.waitForURL(/gestao\/(\?|$)/);
    verificar(await pg.evaluate(() => !localStorage.getItem('cgp-dados') && !localStorage.getItem('cgp-sessao')), 'sair apaga os dados do aparelho');
    const n = g.mails.length;
    await pg.fill('form[data-etapa="senha"] [name="email"]', C);
    await pg.fill('form[data-etapa="senha"] [name="senha"]', SENHA);
    await pg.click('form[data-etapa="senha"] [type="submit"]');
    await pg.waitForURL(/painel\.html/);
    verificar(g.mails.length === n, 'aparelho lembrado entra sem código');
    await sincronizado(pg);
    await pg.close();

    console.log('Celular');
    const cel = await contexto(CELULAR);
    pg = await abrir(cel, '/gestao/');
    await conferir(pg, 'entrada', 'celular');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa5-entrada-celular.png') });
    await pg.fill('form[data-etapa="senha"] [name="email"]', C);
    await pg.fill('form[data-etapa="senha"] [name="senha"]', SENHA);
    await pg.click('form[data-etapa="senha"] [type="submit"]');
    await pg.waitForSelector('form[data-etapa="codigo"]:not([hidden])');
    await pg.fill('[name="codigo"]', /(\d{6})$/.exec(g.ultimo(C, /Código de acesso/).subject)[1]);
    await pg.click('form[data-etapa="codigo"] [type="submit"]');
    await pg.waitForURL(/painel\.html/);
    await sincronizado(pg);
    verificar(await pg.evaluate(() => !localStorage.getItem('cgp-aparelho')), 'sem marcar "lembrar": aparelho não fica lembrado');
    for (const [rota, sel, nome] of [['inicio', '.numeros', 'inicio'], ['clientes', '[data-cli]', 'clientes'], ['agenda', '.grade-dia', 'agenda'], ['financeiro', '.abas', 'financeiro']]) {
      await pg.evaluate((r) => { location.hash = r; }, rota);
      await pg.waitForSelector(sel);
      await conferir(pg, nome, 'celular');
      await pg.screenshot({ path: path.join(SAIDA, `etapa5-${nome}-celular.png`) });
    }
    await pg.evaluate(() => { location.hash = 'clientes'; });
    await pg.click('[data-cli]');
    await pg.waitForSelector('.ficha-topo');
    verificar(await pg.isHidden('.clientes .lado') && await pg.isVisible('.voltar-cli'), 'celular: página da cliente ocupa a tela, com "Todas as clientes"');
    await conferir(pg, 'ficha', 'celular');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa5-ficha-celular.png') });
    await pg.click('[data-abrir-menu]');
    await espera(300);
    verificar(await pg.isVisible('.menu a[href="#agenda"]'), 'celular: menu abre pelo botão');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa5-menu-celular.png') });
    await pg.click('.menu a[href="#agenda"]');
    await pg.waitForSelector('.grade-dia');
    await pg.click('[data-vista="semana"]');
    await pg.waitForSelector('.semana');
    await pg.click('.semana .ev');
    await pg.waitForSelector('.janela');
    await conferir(pg, 'detalhe do agendamento', 'celular');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa5-agendamento-celular.png') });
    verificar((await pg.getAttribute('.janela a[href*="wa.me"]', 'href')).includes('text='), '"Lembrar pelo WhatsApp" abre o wa.me com a mensagem pronta');

    console.log('Sessão vencida');
    await pg.evaluate(() => { const s = JSON.parse(localStorage.getItem('cgp-sessao')); s.expira = 1; localStorage.setItem('cgp-sessao', JSON.stringify(s)); });
    await pg.goto(site.url + '/gestao/painel.html', { waitUntil: 'networkidle' });
    verificar((await pg.textContent('[data-msg]')).includes('sessão terminou'), 'sessão vencida volta para a entrada com aviso');

    verificar(erros.length === 0, 'nenhum erro de JavaScript' + (erros.length ? ': ' + erros.join(' | ') : ''));
  } catch (e) {
    verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | '));
  } finally {
    await nav.close();
    site.fechar();
  }
  terminar();
})();
