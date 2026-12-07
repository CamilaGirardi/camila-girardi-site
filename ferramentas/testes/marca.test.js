// Etapa 2 — identidade visual: arquivos, tamanhos, contraste (axe) e celular sem rolagem lateral.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');
const { RAIZ, servidorEstatico, semRolagemLateral, axe, verificar, terminar } = require('./util');

function tamanho(arq) {
  return execFileSync('identify', ['-format', '%wx%h ', arq], { encoding: 'utf8' }).trim();
}

(async () => {
  console.log('Arquivos da marca');
  for (const cor of ['cobre', 'escuro', 'tinta', 'branco', 'dourado']) {
    for (const peca of ['monograma', 'logo-vertical', 'logo-horizontal']) {
      const arq = path.join(RAIZ, 'marca', `${peca}-${cor}.svg`);
      const ok = fs.existsSync(arq) && /<svg[\s\S]*<path/.test(fs.readFileSync(arq, 'utf8'));
      verificar(ok, `${peca}-${cor}.svg existe e tem vetor`);
    }
  }
  verificar(tamanho(path.join(RAIZ, 'favicon.ico')) === '16x16 32x32 48x48', 'favicon.ico com 16/32/48');
  verificar(tamanho(path.join(RAIZ, 'apple-touch-icon.png')) === '180x180', 'apple-touch-icon 180');
  verificar(tamanho(path.join(RAIZ, 'icon-192.png')) === '192x192', 'ícone 192');
  verificar(tamanho(path.join(RAIZ, 'icon-512.png')) === '512x512', 'ícone 512');
  verificar(tamanho(path.join(RAIZ, 'icon-maskable-512.png')) === '512x512', 'ícone maskable 512');
  verificar(tamanho(path.join(RAIZ, 'assets/img/og-image.jpg')) === '1200x630', 'og-image 1200x630');

  console.log('Variáveis CSS na raiz');
  const css = fs.readFileSync(path.join(RAIZ, 'assets/css/marca.css'), 'utf8');
  for (const v of ['--creme', '--cobre', '--marrom', '--tinta', '--dourado', '--fonte-titulo', '--fonte-texto']) {
    verificar(css.includes(v + ':'), `${v} definida`);
  }

  const srv = await servidorEstatico();
  const nav = await chromium.launch();
  try {
    for (const [nome, opts] of [['computador', { viewport: { width: 1366, height: 900 } }], ['celular', { viewport: { width: 375, height: 800 }, isMobile: true, hasTouch: true }]]) {
      console.log(`Página da marca no ${nome}`);
      const pg = await nav.newPage(opts);
      const erros = [];
      pg.on('pageerror', (e) => erros.push(e.message));
      pg.on('response', (r) => { if (r.status() >= 400) erros.push(`${r.status()} ${r.url()}`); });
      await pg.goto(srv.url + '/marca/', { waitUntil: 'networkidle' });
      await pg.evaluate(() => document.fonts.ready);
      verificar(erros.length === 0, 'carrega sem erro ' + erros.join(' | '));
      verificar(await semRolagemLateral(pg), 'sem rolagem lateral');
      const fontes = await pg.evaluate(() => [document.fonts.check('500 20px "Cormorant Garamond"'), document.fonts.check('400 16px Montserrat')]);
      verificar(fontes.every(Boolean), 'fontes da marca carregadas');
      const v = await axe(pg);
      verificar(v.length === 0, 'axe: nenhum problema sério/crítico ' + v.map((x) => x.id).join(', '));
      await pg.close();
    }
  } finally {
    await nav.close();
    srv.fechar();
  }
  terminar();
})().catch((e) => { console.error(e); process.exit(1); });
