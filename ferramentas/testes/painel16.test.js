// V1.19 no navegador, com o código REAL do servidor (Google simulado): painel › Site › Textos › "Seus dados" — a Camila
// preenche só os dados e o site completa as frases prontas (início, sobre, procedimento, primeira visita, faltas).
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
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
const JPEG_BYTES = Buffer.from(JPEG.split(',')[1], 'base64');

(async () => {
  const site = await servidorEstatico();
  const nav = await chromium.launch();
  const g = S.novo({ soEmail: true });
  g.definirAgora(Date.now());
  g.config('enderecoSite', site.url + '/');
  const P = (op, d) => g.post(Object.assign({ acao: 'painel', op }, d || {}));
  const adm = P('entrar', { email: C });
  P('salvarMembro', { token: adm.token, membro: { nome: 'Júlia Parceira', email: JULIA, papel: 'parceira' } });
  const agora = Date.now();
  P('sync', { token: adm.token, desde: 0, mudancas: {
    procedimentos: [{ id: 'harmonizacao-facial', nome: 'Harmonização facial', duracaoMin: 90, preco: 1500, updatedAt: agora }],
    clientes: [{ id: 'CANA00001', nome: 'Ana Teste', telefone: '45999001100', email: 'ana@example.com', updatedAt: agora }],
  } });
  P('salvarFoto', { token: adm.token, clienteId: 'CANA00001', angulo: 'frente', consentimento: true, dados: JPEG });
  P('salvarFoto', { token: adm.token, clienteId: 'CANA00001', angulo: 'frente', consentimento: true, dados: JPEG });

  const API = site.url + '/api-servidor';
  async function contexto(tipo) {
    const ctx = await nav.newContext(tipo);
    await ctx.addInitScript((u) => { try { localStorage.setItem('cg-api-teste', u); } catch (e) { /* quadro isolado */ } }, API);
    await ctx.route('**/api-servidor**', async (route) => {
      const req = route.request();
      g.definirAgora(Date.now());
      return route.fulfill({ json: req.method() === 'GET' ? g.get(Object.fromEntries(new URL(req.url()).searchParams)) : g.post(req.postData()) });
    });
    // sem internet de verdade: imagens públicas do Drive e o Instagram respondem aqui
    await ctx.route('https://lh3.googleusercontent.com/**', (route) => route.fulfill({ body: JPEG_BYTES, contentType: 'image/jpeg' }));
    await ctx.route('https://www.instagram.com/**', (route) => route.fulfill({ body: '<!doctype html><title>Instagram</title><p>post</p>', contentType: 'text/html' }));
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
  const aviso = (pg, re) => pg.waitForFunction((s) => { const a = document.querySelector('.avisos'); return !!a && new RegExp(s).test(a.textContent); }, re.source, { timeout: 10000 });


  try {
    const comp = await contexto(COMPUTADOR);
    let pg = await abrir(comp, '/gestao/');
    await entrar(pg, C);
    console.log('Painel › Site › Textos › Seus dados');
    await ir(pg, 'site/textos', '[data-form-dados]');
    verificar(await pg.isVisible('[data-previa-sobre] [data-previa-texto]'), 'prévia da apresentação aberta');
    await pg.fill('[data-form-dados] [name="anos"]', 'oito');
    await pg.click('[data-form-dados] [type="submit"]');
    await pg.waitForFunction(() => /só números/.test(document.querySelector('[data-form-dados] [data-erro]').textContent));
    verificar(await pg.getAttribute('[data-form-dados] [name="anos"]', 'aria-invalid') === 'true', 'anos com letras: erro claro no campo');
    await pg.fill('[data-form-dados] [name="anos"]', '8');
    await pg.fill('[data-form-dados] [name="graduacao"]', 'Enfermagem pela Unioeste');
    await pg.fill('[data-form-dados] [name="especializacoes"]', 'Estética Avançada\nHarmonização Orofacial');
    await pg.fill('[data-form-dados] [name="foco"]', 'Resultados naturais, que respeitam os traços de cada mulher');
    const previa = await pg.textContent('[data-previa-texto]');
    verificar(previa.includes('há 8 anos') && previa.includes('formada em Enfermagem pela Unioeste') && previa.includes('Estética Avançada e Harmonização Orofacial') && previa.includes('resultados naturais'), 'prévia muda enquanto digita');
    await pg.fill('[data-form-dados] [name="estacionamento"]', 'vagas gratuitas em frente ao prédio');
    await pg.fill('[data-form-dados] [name="levar"]', 'Óculos de sol');
    await pg.check('[name="pg-pix"]'); await pg.check('[name="pg-credito"]');
    await pg.fill('[data-form-dados] [name="parcelas"]', '3');
    await pg.fill('[data-form-dados] [name="toleranciaMin"]', '15');
    await pg.selectOption('[data-form-dados] [name="sinal"]', 'credito');
    await pg.selectOption('[data-proc-sel]', 'microagulhamento');
    await pg.fill('[name="pSessoes"]', '3 a 4 sessões');
    await pg.fill('[name="pIntervalo"]', '30 dias');
    await pg.fill('[name="pRotina"]', 'No mesmo dia, sem maquiagem por 24 horas');
    await pg.selectOption('[data-proc-sel]', 'peeling-quimico');
    verificar(await pg.inputValue('[name="pSessoes"]') === '' && (await pg.textContent('[data-procs-preenchidos]')).includes('Microagulhamento'), 'troca de procedimento guarda o anterior e limpa os campos');
    await pg.selectOption('[data-proc-sel]', 'microagulhamento');
    verificar(await pg.inputValue('[name="pSessoes"]') === '3 a 4 sessões', 'voltar ao procedimento mostra o que foi preenchido');
    await conferir(pg, 'Site › Seus dados');
    await pg.click('[data-form-dados] [type="submit"]');
    await aviso(pg, /Seus dados foram salvos/);
    const cfg = Object.fromEntries(g.linhas('Config').map((r) => [r.chave, r.valor]));
    const d = JSON.parse(cfg.dadosSite || '{}');
    verificar(d.anos === '8' && d.pagamento.pix && d.pagamento.credito && d.pagamento.parcelas === '3' && d.sinal === 'credito' && d.proc.microagulhamento.intervalo === '30 dias', 'dados gravados na planilha');
    await pg.screenshot({ path: path.join(SAIDA, 'v119-painel-seus-dados-computador.png'), fullPage: true });
    await pg.close();

    console.log('Site com os dados (servidor real simulado)');
    const cel = await contexto(CELULAR);
    let sp = await abrir(cel, '/');
    await sp.waitForFunction(() => /há 8 anos/.test(document.querySelector('[data-vitrine="sobre"]').textContent));
    verificar((await sp.textContent('[data-pagamento]')).includes('Pix e cartão de crédito, com parcelamento em até 3x'), 'início: apresentação e formas de pagamento');
    await conferir(sp, 'Início com os dados', 'celular');
    await sp.screenshot({ path: path.join(SAIDA, 'v119-inicio-celular.png'), fullPage: true });
    await sp.close();
    sp = await abrir(cel, '/procedimentos/microagulhamento/');
    await sp.waitForFunction(() => /3 a 4 sessões/.test(document.querySelector('[data-proc-sessoes]').textContent));
    verificar(true, 'procedimento: sessões e intervalo da Camila');
    await sp.screenshot({ path: path.join(SAIDA, 'v119-procedimento-celular.png'), fullPage: true });
    await sp.close();
    sp = await abrir(cel, '/politica-de-faltas/');
    await sp.waitForFunction(() => /15 minutos/.test(document.querySelector('[data-politica="atraso"]').textContent));
    verificar(true, 'política de faltas com a tolerância');
    await sp.close();

    console.log('Painel no celular');
    const pc = await abrir(cel, '/gestao/');
    await entrar(pc, C);
    await ir(pc, 'site/textos', '[data-form-dados]');
    verificar(await pc.inputValue('[data-form-dados] [name="anos"]') === '8', 'formulário volta preenchido');
    await conferir(pc, 'Site › Seus dados', 'celular');
    await pc.screenshot({ path: path.join(SAIDA, 'v119-painel-seus-dados-celular.png'), fullPage: true });
    await pc.close();

    verificar(erros.length === 0, 'nenhum erro de JavaScript' + (erros.length ? ' → ' + erros.join(' | ') : ''));
  } catch (e) {
    verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | '));
  } finally {
    await nav.close();
    site.fechar && site.fechar();
    terminar();
  }
})();
