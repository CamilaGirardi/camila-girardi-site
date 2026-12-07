// Gera estampa, favicons, ícones, og-image e cabeçalho de documentos a partir do monograma vetorizado.
// Uso (na raiz do repositório): node ferramentas/marca/gerar-imagens.js
// Requer: playwright (pré-instalado) e ImageMagick (convert) para o .ico.
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { chromium } = require('playwright');

const RAIZ = path.resolve(__dirname, '..', '..');
const MARCA = path.join(RAIZ, 'marca');
const IMG = path.join(RAIZ, 'assets', 'img');
fs.mkdirSync(IMG, { recursive: true });

const C = { creme: '#F8F2EC', cobre: '#A57865', barra: '#976759', marrom: '#7A4E3E', tinta: '#3E2A22', dourado: '#FBC97E' };

// Conteúdo interno do monograma (paths), viewBox original
const mono = fs.readFileSync(path.join(MARCA, 'monograma-cobre.svg'), 'utf8');
const vb = mono.match(/viewBox="([^"]+)"/)[1].split(' ').map(Number);
const [, , MW, MH] = vb;
const monoPaths = mono.match(/<g fill="[^"]+">([\s\S]*)<\/g><\/svg>/)[1];

function monogramaSVG(cor, extra = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${MW} ${MH}" ${extra}><g fill="${cor}">${monoPaths}</g></svg>`;
}

// 1) Estampa (bloco que se repete): dois monogramas em diagonal
const T = 400; const s = 0.32; const w = MW * s; const h = MH * s;
const estampa = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${T} ${T}" width="${T}" height="${T}">
<defs><g id="m" fill="${C.cobre}" opacity=".55">${monoPaths}</g></defs>
<use href="#m" transform="translate(${T * .25 - w / 2} ${T * .25 - h / 2}) scale(${s})"/>
<use href="#m" transform="translate(${T * .75 - w / 2} ${T * .75 - h / 2}) scale(${s})"/>
</svg>\n`;
fs.writeFileSync(path.join(MARCA, 'estampa.svg'), estampa);

// 2) favicon.svg (fundo da faixa do receituário + G branco)
function iconeSVG(tamanho, fracao, raio) {
  const lado = tamanho * fracao; const esc = lado / Math.max(MW, MH);
  const dx = (tamanho - MW * esc) / 2; const dy = (tamanho - MH * esc) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${tamanho} ${tamanho}" width="${tamanho}" height="${tamanho}">
<rect width="${tamanho}" height="${tamanho}" rx="${raio}" fill="${C.barra}"/>
<g transform="translate(${dx} ${dy}) scale(${esc})" fill="#FFFFFF">${monoPaths}</g></svg>`;
}
fs.writeFileSync(path.join(RAIZ, 'favicon.svg'), iconeSVG(64, 0.72, 14) + '\n');

(async () => {
  const navegador = await chromium.launch();

  async function renderizar(html, largura, altura, saida, tipo = 'png') {
    const p = await navegador.newPage({ viewport: { width: largura, height: altura }, deviceScaleFactor: 1 });
    const tmp = path.join(MARCA, '_render.html');
    fs.writeFileSync(tmp, `<!doctype html><meta charset="utf-8"><style>html,body{margin:0;padding:0}</style>${html}`);
    await p.goto('file://' + tmp);
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: saida, type: tipo, quality: tipo === 'jpeg' ? 88 : undefined, omitBackground: false });
    await p.close();
    fs.unlinkSync(tmp);
  }

  // 3) Ícones PNG (favicon 16/32/48 com G maior; apple 180; PWA 192/512; maskable 512 com área segura)
  const icones = [
    ['favicon-16.png', 16, 0.86, 3], ['favicon-32.png', 32, 0.80, 6], ['favicon-48.png', 48, 0.76, 9],
    ['apple-touch-icon.png', 180, 0.62, 0], ['icon-192.png', 192, 0.64, 0], ['icon-512.png', 512, 0.64, 0],
    ['icon-maskable-512.png', 512, 0.50, 0],
  ];
  for (const [nome, t, f, r] of icones) {
    const destino = nome.startsWith('favicon-') ? path.join(IMG, nome) : path.join(RAIZ, nome);
    await renderizar(iconeSVG(t, f, r), t, t, destino);
  }
  execFileSync('convert', [path.join(IMG, 'favicon-16.png'), path.join(IMG, 'favicon-32.png'), path.join(IMG, 'favicon-48.png'), path.join(RAIZ, 'favicon.ico')]);

  // 4) Imagem de compartilhamento 1200x630
  const css = fs.readFileSync(path.join(RAIZ, 'assets', 'css', 'marca.css'), 'utf8').replace(/\.\.\/fontes\//g, 'file://' + path.join(RAIZ, 'assets', 'fontes') + '/');
  const logoV = fs.readFileSync(path.join(MARCA, 'logo-vertical-cobre.svg'), 'utf8');
  const og = `<style>${css}
  .og{width:1200px;height:630px;position:relative;overflow:hidden;background:${C.creme};display:flex;align-items:center;justify-content:center;flex-direction:column;font-family:var(--fonte-texto);color:var(--tinta)}
  .og .g{position:absolute;right:-90px;top:-40px;width:620px;opacity:.10}
  .og .g2{position:absolute;left:-140px;bottom:-200px;width:480px;opacity:.07}
  .og .logo{width:560px}
  .og .linha{width:84px;height:2px;background:${C.dourado};margin:34px 0 26px}
  .og p{margin:0;font-family:var(--fonte-titulo);font-style:italic;font-weight:500;font-size:40px;color:var(--marrom)}
  .og small{margin-top:22px;font-size:19px;letter-spacing:.22em;text-transform:uppercase;color:var(--tinta-suave)}
  .og .barra{position:absolute;left:0;right:0;bottom:0;height:16px;background:${C.barra};border-top:4px solid ${C.dourado}}
  </style>
  <div class="og">${monogramaSVG(C.cobre, 'class="g"')}${monogramaSVG(C.cobre, 'class="g2"')}
  <div class="logo">${logoV}</div><div class="linha"></div>
  <p>Cuidado com leveza, segurança e respeito à individualidade.</p>
  <small>Cascavel – PR · Enfermeira Esteta · COREN-PR 499884</small><div class="barra"></div></div>`;
  await renderizar(og, 1200, 630, path.join(IMG, 'og-image.jpg'), 'jpeg');

  // 5) Cabeçalho e rodapé dos documentos (modelo do receituário), 2x para impressão nítida
  const logoH = fs.readFileSync(path.join(MARCA, 'logo-horizontal-cobre.svg'), 'utf8');
  const cab = `<style>.c{width:1240px;height:220px;background:#fff;position:relative}
  .c .b{height:18px;background:${C.barra}}.c .l{width:640px;margin:40px auto 0}</style>
  <div class="c"><div class="b"></div><div class="l">${logoH}</div></div>`;
  await renderizar(cab, 1240, 220, path.join(IMG, 'cabecalho-documento.png'));
  const rod = `<style>${css}.r{width:1240px;height:110px;background:#fff;display:flex;flex-direction:column;justify-content:flex-end}
  .r .o{height:6px;background:${C.dourado}}.r .f{height:84px;background:${C.barra};display:flex;align-items:center;justify-content:center;gap:56px;font:500 22px var(--fonte-texto);color:#fff;letter-spacing:.02em}</style>
  <div class="r"><div class="o"></div><div class="f"><span>(45) 99999-1249</span><span>@enfcamilagirardi</span><span>R. do Comércio, 713 · Cascavel – PR</span></div></div>`;
  await renderizar(rod, 1240, 110, path.join(IMG, 'rodape-documento.png'));

  // 6) Logo dos e-mails (fundo creme, 2x para telas nítidas; o e-mail mostra com 220 px)
  {
    const p = await navegador.newPage({ viewport: { width: 440, height: 300 }, deviceScaleFactor: 1 });
    await p.setContent(`<style>html,body{margin:0;background:${C.creme}}div{width:440px;padding:0;line-height:0}svg{width:100%;height:auto;display:block}</style><div>${logoH}</div>`);
    await (await p.$('div')).screenshot({ path: path.join(IMG, 'email-logo.png') });
    await p.close();
  }

  await navegador.close();
  // WebP do og para uso interno (o og:image fica em JPG para compatibilidade com WhatsApp/Facebook)
  console.log('Imagens geradas.');
})();
