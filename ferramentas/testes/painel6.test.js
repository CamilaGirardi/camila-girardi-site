// Etapa 6 no navegador, com o código REAL do servidor (Google simulado):
// entrada só com e-mail; cada módulo novo; modo atendimento de ponta a ponta (concluir → estoque, financeiro, e-mails);
// busca Ctrl+K; despesas fixas; configurações; visão da parceira; celular sem rolagem lateral; acessibilidade; prints.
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

(async () => {
  const site = await servidorEstatico();
  const nav = await chromium.launch();
  const g = S.novo({ soEmail: true });
  g.definirAgora(Date.now());
  g.config('enderecoSite', site.url + '/');
  g.config('metaFaturamento', '5000');
  g.config('metaAtendimentos', '20');
  g.config('despesasFixas', JSON.stringify([{ descricao: 'Aluguel da sala', valor: 1200, dia: 10, categoria: 'Aluguel' }, { descricao: 'Internet', valor: 120, dia: 15, categoria: 'Contas (luz, água, internet)' }]));
  const P = (op, d) => g.post(Object.assign({ acao: 'painel', op }, d || {}));
  const adm = P('entrar', { email: C });
  const agora = Date.now();
  const amanha = new Date(agora + 864e5); if (amanha.getDay() === 0) amanha.setDate(amanha.getDate() + 1);
  const DIA = iso(amanha), ANTIGO = iso(new Date(agora - 240 * 864e5)), VALIDADE = iso(new Date(agora + 20 * 864e5));
  P('sync', { token: adm.token, desde: 0, mudancas: {
    procedimentos: [{ id: 'microagulhamento', nome: 'Microagulhamento', duracaoMin: 60, preco: 350, retornoDias: 30, materiais: JSON.stringify([{ produto: 'Agulha 36G', qtd: 1 }]), updatedAt: agora }],
    estoque: [
      { id: 'EAGULHA01', produto: 'Agulha 36G', unidade: 'un', lote: 'L-NOVO', validade: '2028-06-01', custo: 4, minimo: 5, updatedAt: agora },
      { id: 'EAGULHA02', produto: 'Agulha 36G', unidade: 'un', lote: 'L-VELHO', validade: VALIDADE, custo: 4, minimo: 5, updatedAt: agora },
    ],
    movimentos: [
      { id: 'MCOMPRA01', data: iso(new Date()), estoqueId: 'EAGULHA01', produto: 'Agulha 36G', lote: 'L-NOVO', quantidade: 2, tipo: 'Compra', custo: 8, updatedAt: agora },
      { id: 'MCOMPRA02', data: iso(new Date()), estoqueId: 'EAGULHA02', produto: 'Agulha 36G', lote: 'L-VELHO', quantidade: 3, tipo: 'Compra', custo: 12, updatedAt: agora },
    ],
    clientes: [{ id: 'CSUMIDA01', nome: 'Bia Sumida', telefone: '45999002233', email: 'bia@example.com', codigo: 'BIA10', updatedAt: agora },
      { id: 'CINDIC001', nome: 'Carla Indicada', telefone: '45999002244', indicadoPor: 'BIA10', updatedAt: agora }],
    agendamentos: [{ id: 'AANTIGO01', data: ANTIGO, hora: '10:00', fim: '11:00', procedimentoId: 'microagulhamento', procedimento: 'Microagulhamento', clienteId: 'CSUMIDA01', nome: 'Bia Sumida', status: 'Realizado', valor: 350, updatedAt: agora }],
  } });
  g.post({ acao: 'agendar', procedimento: 'microagulhamento', data: DIA, hora: '10:00', nome: 'Maria Site', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true });
  g.post({ acao: 'agendar', procedimento: 'microagulhamento', data: DIA, hora: '15:00', nome: 'Paula Julia', telefone: '(45) 99900-3344', email: 'paula@example.com', aceite: true });
  const [agMaria, agPaula] = g.ags().filter((a) => a.data === DIA || String(a.data).startsWith(DIA)).sort((a, b) => String(a.hora).localeCompare(String(b.hora)));
  P('agendamento', { token: adm.token, id: agMaria.id, acaoAg: 'confirmar' });
  P('agendamento', { token: adm.token, id: agPaula.id, acaoAg: 'confirmar' });
  P('salvarMembro', { token: adm.token, membro: { nome: 'Júlia Parceira', email: JULIA, papel: 'parceira', comissaoPct: 40 } });
  P('sync', { token: adm.token, desde: 0, mudancas: { agendamentos: [{ id: agPaula.id, profissional: JULIA, updatedAt: Date.now() + 5 }] } });
  verificar(g.ags().find((a) => a.id === agPaula.id).profissional === JULIA, 'preparo: atendimento da parceira');

  const API = site.url + '/api-servidor';
  async function contexto(tipo) {
    const ctx = await nav.newContext(tipo);
    await ctx.addInitScript((u) => { try { localStorage.setItem('cg-api-teste', u); } catch (e) { /* quadro isolado (prévia do e-mail) */ } }, API);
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
    await espera(250);
  }
  const texto = (pg) => pg.textContent('[data-conteudo]');

  try {
    console.log('Entrada só com e-mail');
    const ctx = await contexto(COMPUTADOR);
    let pg = await abrir(ctx, '/gestao/');
    await pg.waitForFunction(() => document.querySelector('form[data-etapa="senha"] [type=submit]').textContent.includes('e-mail'));
    verificar(!(await pg.isVisible('form[data-etapa="senha"] [name="senha"]')), 'a senha some da tela de entrada');
    verificar((await pg.textContent('.versao')).includes('V1.21'), 'versão V1.21 na entrada');
    await pg.fill('form[data-etapa="senha"] [name="email"]', 'estranha@example.com');
    await pg.click('form[data-etapa="senha"] [type="submit"]');
    await pg.waitForSelector('[data-erro]:not([hidden])');
    verificar((await pg.textContent('[data-erro]')).includes('não tem acesso'), 'e-mail de fora: mensagem clara');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa6-entrada-computador.png') });
    await entrar(pg, C);
    verificar((await pg.textContent('.menu .rodape')).includes('V1.21'), 'versão V1.21 no painel');

    console.log('Início: metas e alertas');
    await pg.waitForSelector('[role="progressbar"]');
    let t = await texto(pg);
    verificar(t.includes('Metas do mês') && t.includes('Segurança'), 'Início mostra metas e o aviso da entrada sem senha');
    verificar(t.includes('Sumidas') && t.includes('Bia'), 'Início avisa das clientes sumidas');
    verificar(/lote\(s\) vencendo|Estoque baixo/.test(t), 'Início avisa do estoque');
    await conferir(pg, 'Início');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa6-inicio-computador.png'), fullPage: true });

    console.log('Busca Ctrl+K');
    await pg.keyboard.press('Control+k');
    await pg.waitForSelector('.janela [data-q]');
    await pg.fill('.janela [data-q]', 'Bia');
    await pg.waitForFunction(() => /Bia Sumida/.test(document.querySelector('.janela [data-res]').textContent));
    verificar(true, 'Ctrl+K acha a cliente');
    await conferir(pg, 'Busca');
    await pg.keyboard.press('Escape');

    console.log('Procedimentos e estoque');
    await ir(pg, 'procedimentos/estoque');
    t = await texto(pg);
    verificar(t.includes('Agulha 36G') && t.includes('L-VELHO'), 'estoque lista produto e lotes');
    await conferir(pg, 'Procedimentos/estoque');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa6-estoque-computador.png'), fullPage: true });
    for (const a of ['catalogo', 'pacotes', 'retornos']) { await ir(pg, 'procedimentos/' + a); await conferir(pg, 'Procedimentos/' + a); }

    console.log('Modo atendimento de ponta a ponta');
    await ir(pg, 'atendimento/' + agMaria.id, '[data-concluir]');
    const lote = await pg.$eval('[data-m="estoqueId"]', (s) => s.options[s.selectedIndex].textContent);
    verificar(lote.includes('L-VELHO'), 'sugere o lote que vence primeiro');
    await pg.$eval('[data-mapa]', (e) => e.scrollIntoView({ block: 'center' })); await espera(200);
    const caixa = await pg.$('[data-mapa]').then((e) => e.boundingBox());
    await pg.mouse.click(caixa.x + caixa.width * 0.35, caixa.y + caixa.height * 0.3);
    await pg.waitForSelector('.janela [name="q"]');
    await pg.fill('.janela [name="q"]', '4U');
    await pg.click('.janela [type="submit"]');
    await pg.waitForSelector('[data-ponto]');
    await pg.$eval('[data-assinatura]', (e) => e.scrollIntoView({ block: 'center' })); await espera(200);
    const cv = await pg.$('[data-assinatura]').then((e) => e.boundingBox());
    await pg.mouse.move(cv.x + 30, cv.y + 100); await pg.mouse.down();
    for (let i = 1; i <= 10; i++) await pg.mouse.move(cv.x + 30 + i * 30, cv.y + 100 + (i % 2 ? -30 : 30));
    await pg.mouse.up();
    await conferir(pg, 'Modo atendimento');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa6-atendimento-computador.png'), fullPage: true });
    await pg.fill('[data-concluir] [name="valor"]', '350');
    await pg.fill('[data-concluir] [name="notas"]', 'Pele reagiu bem.');
    await pg.click('[data-concluir] [type="submit"]');
    await pg.click('.janela [data-sim]');
    await pg.waitForFunction(() => /Já concluído/.test(document.querySelector('[data-conteudo]').textContent), null, { timeout: 15000 });
    const ag = g.ags().find((a) => a.id === agMaria.id);
    verificar(ag.status === 'Realizado' && JSON.parse(ag.mapa || '[]').length === 1 && /^sim$|^data:image/.test(String(ag.assinatura) || '') !== null && !!ag.termoEm, 'concluir: Realizado, mapa e termo assinado salvos');
    const uso = g.linhas('Movimentos').find((m) => m.tipo === 'Uso' && m.agendamentoId === agMaria.id);
    verificar(uso && uso.lote === 'L-VELHO' && Number(uso.quantidade) === -1, 'concluir: estoque baixado no lote certo');
    const fin = g.linhas('Financeiro').find((f) => f.referencia === agMaria.id);
    verificar(fin && Number(fin.valor) === 350 && fin.status === 'Pago', 'concluir: lançamento no Financeiro');
    verificar(!!g.ultimo('maria@example.com', /cuidados/i), 'concluir: e-mail de cuidados para a cliente');

    console.log('Relacionamento');
    await ir(pg, 'relacionamento/sumidas');
    t = await texto(pg);
    verificar(t.includes('Bia Sumida'), 'clientes sumidas lista quem não volta');
    await pg.click('[data-email-sumida]');
    await pg.waitForFunction(() => /Sentimos sua falta|enviado/i.test(document.querySelector('.avisos').textContent));
    verificar(!!g.ultimo('bia@example.com', /Sentimos sua falta/), '“Sentimos sua falta” enviado por e-mail');
    await conferir(pg, 'Relacionamento/sumidas');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa6-relacionamento-computador.png'), fullPage: true });
    await ir(pg, 'relacionamento/indicacoes');
    verificar((await texto(pg)).includes('Carla Indicada'), 'indicações: quem indicou quem');
    await conferir(pg, 'Relacionamento/indicações');
    for (const a of ['vales', 'espera']) { await ir(pg, 'relacionamento/' + a); await pg.waitForFunction(() => !/Carregando/.test(document.querySelector('[data-conteudo]').textContent)); await conferir(pg, 'Relacionamento/' + a); }

    console.log('Tarefas');
    await ir(pg, 'tarefas');
    await pg.click('[data-nova]');
    await pg.fill('.janela [name="titulo"]', 'Ligar para a Júlia');
    await pg.selectOption('.janela [name="responsavel"]', JULIA);
    await pg.click('.janela [type="submit"]');
    await sincronizado(pg); await espera(900); await pg.evaluate(() => window.CGP.sincronizar()); await sincronizado(pg);
    verificar(g.linhas('Tarefas').some((x) => x.titulo === 'Ligar para a Júlia' && x.responsavel === JULIA) && !!g.ultimo(JULIA, /Nova tarefa/), 'tarefa atribuída chega e avisa por e-mail');
    await pg.click('[data-vista="quadro"]');
    await conferir(pg, 'Tarefas (quadro)');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa6-tarefas-computador.png'), fullPage: true });

    console.log('Documentos');
    await ir(pg, 'documentos/recibo/' + ag.clienteId + '/' + fin.id, '.documento');
    verificar((await pg.textContent('.documento')).includes('350'), 'recibo preenchido com o pagamento');
    await pg.click('[data-enviar-recibo]');
    await pg.waitForFunction(() => /Recibo enviado/.test(document.querySelector('.avisos').textContent));
    verificar(!!g.ultimo('maria@example.com', /Recibo/), 'recibo enviado por e-mail');
    verificar(g.linhas('RegistroAcesso').some((r) => /documento/.test(r.acao)), 'abertura do documento fica registrada');
    await conferir(pg, 'Documentos/recibo');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa6-recibo-computador.png'), fullPage: true });
    await ir(pg, 'documentos/consentimento/' + ag.clienteId, '.documento');
    verificar(!(await pg.$('.documento .placeholder')) && /não há garantia de resultado/.test(await pg.textContent('.documento')), 'termo com o texto-base pronto (sem espaço reservado)');
    await conferir(pg, 'Documentos/termo');

    console.log('Financeiro: despesas fixas');
    await ir(pg, 'financeiro');
    await pg.click('[data-fixas]');
    await pg.click('.janela [data-sim]');
    await sincronizado(pg); await espera(900); await pg.evaluate(() => window.CGP.sincronizar()); await sincronizado(pg);
    verificar(g.linhas('Financeiro').filter((f) => /Aluguel da sala|Internet/.test(f.descricao) && f.status === 'Pendente').length === 2, 'despesas fixas lançadas como a pagar');
    await pg.click('[data-novo="Entrada"]');
    await pg.click('.janela [data-nova-cliente]');
    await pg.fill('.fundo:last-child [name="nome"]', 'Cliente do Lançamento');
    await pg.click('.fundo:last-child [type="submit"]');
    await pg.waitForFunction(() => document.querySelectorAll('.fundo').length === 1);
    verificar(await pg.$eval('.janela [name="clienteId"]', (s) => s.options[s.selectedIndex].textContent === 'Cliente do Lançamento'), '“+ Nova cliente” dentro do lançamento já seleciona a cliente');
    await conferir(pg, 'Financeiro/lançamento');
    await pg.keyboard.press('Escape');

    console.log('Clientes: filtros, abas novas');
    await ir(pg, 'clientes/' + ag.clienteId, '.ficha-topo');
    for (const a of ['agenda', 'prontuario', 'financeiro', 'documentos', 'historico']) {
      await pg.click('[data-aba="' + a + '"]');
      if (a === 'historico') await pg.waitForFunction(() => /E-mails enviados/.test(document.querySelector('[role=tabpanel]').textContent));
      await conferir(pg, 'Clientes/' + a);
    }
    verificar((await pg.textContent('[role=tabpanel]')).includes('Recibo'), 'histórico da cliente mostra os e-mails');
    await ir(pg, 'clientes', '[data-filtro="incompleto"]');
    await pg.click('[data-filtro="incompleto"]');
    await conferir(pg, 'Clientes/filtros');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa6-clientes-computador.png'), fullPage: true });

    console.log('Meu resultado, Parceria, Calculadoras, Ajuda');
    await ir(pg, 'resultado');
    t = await texto(pg);
    verificar(t.includes('Microagulhamento') && t.includes('Lucro por hora'), 'ranking de procedimentos com lucro por hora');
    await conferir(pg, 'Meu resultado');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa6-resultado-computador.png'), fullPage: true });
    await ir(pg, 'parceria');
    await pg.waitForFunction(() => /Júlia/.test(document.querySelector('[data-conteudo]').textContent));
    await conferir(pg, 'Parceria');
    await ir(pg, 'calculadoras');
    await pg.fill('[data-calc="pacote"] [name="preco"]', '350');
    await pg.waitForFunction(() => /1\.575,00/.test(document.querySelector('[data-calc="pacote"] [data-res]').textContent));
    verificar(true, 'calculadora de pacote: 5 × 350 com 10% = R$ 1.575,00');
    await conferir(pg, 'Calculadoras');
    await ir(pg, 'ajuda');
    await conferir(pg, 'Como usar');

    console.log('Configurações');
    await ir(pg, 'configuracoes/clinica', '[data-form-config]');
    await pg.fill('[name="metaAtendimentos"]', '25');
    await pg.click('[data-form-config] [type="submit"]');
    await pg.waitForFunction(() => /Configurações salvas/.test(document.querySelector('.avisos').textContent));
    verificar(g.linhas('Config').find((r) => r.chave === 'metaAtendimentos').valor == 25, 'configuração salva na planilha');
    await conferir(pg, 'Configurações/clínica');
    await ir(pg, 'configuracoes/mensagens', '[data-form-msg]');
    await pg.click('[data-form-msg="msgPos"] [data-previa]');
    await pg.waitForSelector('[data-form-msg="msgPos"] iframe');
    verificar(true, 'prévia do e-mail aparece');
    await conferir(pg, 'Configurações/mensagens');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa6-mensagens-computador.png'), fullPage: true });
    for (const a of ['equipe', 'despesas', 'sistema', 'horarios']) { await ir(pg, 'configuracoes/' + a); await espera(500); await conferir(pg, 'Configurações/' + a); }
    verificar((await texto(pg)).length > 0 && erros.length === 0, 'nenhum erro de JavaScript (administradora)' + (erros.length ? ' → ' + erros.join(' | ') : ''));

    console.log('Parceira');
    const ctxJ = await contexto(COMPUTADOR);
    pg = await abrir(ctxJ, '/gestao/');
    await entrar(pg, JULIA);
    const menu = await pg.$$eval('.menu a.item:not([hidden])', (as) => as.map((a) => a.getAttribute('href')));
    verificar(!menu.includes('#financeiro') && !menu.includes('#resultado') && menu.includes('#agenda') && menu.includes('#parceria'), 'parceira: menu só com o que é dela');
    t = await texto(pg);
    verificar(!t.includes('Recebido no mês') && !t.includes('Pedidos do site'), 'parceira: Início sem números da clínica');
    await conferir(pg, 'Parceira/Início');
    await ir(pg, 'financeiro');
    verificar((await pg.textContent('[data-conteudo] h1')).match(/Bom|Boa/), 'parceira: Financeiro bloqueado (volta ao Início)');
    await ir(pg, 'parceria');
    verificar((await pg.textContent('[data-conteudo] h1')) === 'Meu extrato', 'parceira vê o próprio extrato');
    await conferir(pg, 'Parceira/extrato');
    await ir(pg, 'clientes');
    t = await texto(pg);
    verificar(t.includes('Paula Julia') && !t.includes('Bia Sumida'), 'parceira: só as clientes dela');
    await pg.screenshot({ path: path.join(SAIDA, 'etapa6-parceira-computador.png'), fullPage: true });
    await ctxJ.close();

    console.log('Celular');
    const cel = await contexto(CELULAR);
    pg = await abrir(cel, '/gestao/');
    await entrar(pg, C);
    for (const r of ['inicio', 'atendimento/' + agPaula.id, 'procedimentos/estoque', 'relacionamento/sumidas', 'tarefas', 'documentos/consentimento/' + ag.clienteId, 'resultado', 'parceria', 'calculadoras', 'configuracoes/mensagens', 'ajuda', 'clientes/' + ag.clienteId]) {
      await ir(pg, r); await espera(400);
      await conferir(pg, r, 'celular');
      if (['inicio', 'atendimento/' + agPaula.id, 'resultado', 'configuracoes/mensagens'].includes(r)) await pg.screenshot({ path: path.join(SAIDA, 'etapa6-' + r.split('/')[0] + '-celular.png') });
    }
    verificar(erros.length === 0, 'nenhum erro de JavaScript' + (erros.length ? ' → ' + erros.join(' | ') : ''));
  } catch (e) {
    verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | '));
  } finally {
    await nav.close();
    site.fechar && site.fechar();
    terminar();
  }
})();
