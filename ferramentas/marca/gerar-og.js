// Gera a imagem de compartilhamento (1200x630) de cada página, com o título da página e a marca.
// Uso (na raiz): node ferramentas/site/gerar.js && node ferramentas/marca/gerar-og.js && node ferramentas/site/gerar.js
// Só refaz as imagens cujo título mudou (o registro fica em assets/img/og/indice.json).
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const RAIZ = path.resolve(__dirname, '..', '..');
const MARCA = path.join(RAIZ, 'marca');
const PASTA = path.join(RAIZ, 'assets', 'img', 'og');
const LISTA = JSON.parse(fs.readFileSync(path.join(RAIZ, 'ferramentas', 'site', 'og-paginas.json'), 'utf8'));
const INDICE = path.join(PASTA, 'indice.json');
const MODELO = '2'; // mude para refazer todas
fs.mkdirSync(PASTA, { recursive: true });
const indice = fs.existsSync(INDICE) ? JSON.parse(fs.readFileSync(INDICE, 'utf8')) : {};

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const C = { creme: '#F8F2EC', cobre: '#A57865', barra: '#976759', dourado: '#FBC97E' };
const mono = fs.readFileSync(path.join(MARCA, 'monograma-cobre.svg'), 'utf8');
const logoH = fs.readFileSync(path.join(MARCA, 'logo-horizontal-cobre.svg'), 'utf8');
const css = fs.readFileSync(path.join(RAIZ, 'assets', 'css', 'marca.css'), 'utf8').replace(/\.\.\/fontes\//g, 'file://' + path.join(RAIZ, 'assets', 'fontes') + '/');

function html({ titulo, rotulo }) {
  const t = titulo.length > 46 ? 58 : titulo.length > 28 ? 70 : 84;
  return `<style>${css}
  html,body{margin:0}
  .og{width:1200px;height:630px;position:relative;overflow:hidden;background:${C.creme};font-family:var(--fonte-texto);color:var(--tinta);box-sizing:border-box;padding:70px 90px 0}
  .og .g{position:absolute;right:-120px;top:-60px;width:640px;opacity:.09}
  .og .g svg{width:100%;height:auto}
  .og .rotulo{font-size:21px;letter-spacing:.24em;text-transform:uppercase;color:var(--cobre,#A57865);font-weight:600;min-height:26px}
  .og h1{font-family:var(--fonte-titulo);font-weight:500;font-size:${t}px;line-height:1.05;color:var(--marrom);margin:26px 0 0;max-width:900px}
  .og .linha{width:84px;height:2px;background:${C.dourado};margin:34px 0 0}
  .og .pe{position:absolute;left:90px;right:90px;bottom:62px;display:flex;align-items:center;justify-content:space-between}
  .og .logo{width:380px}.og .logo svg{width:100%;height:auto;display:block}
  .og small{font-size:18px;letter-spacing:.2em;text-transform:uppercase;color:var(--tinta-suave)}
  .og .barra{position:absolute;left:0;right:0;bottom:0;height:16px;background:${C.barra};border-top:4px solid ${C.dourado}}
  </style><div class="og"><div class="g">${mono}</div>
  <div class="rotulo">${esc(rotulo || 'Estética avançada')}</div><h1>${esc(titulo)}</h1><div class="linha"></div>
  <div class="pe"><div class="logo">${logoH}</div><small>Cascavel – PR</small></div><div class="barra"></div></div>`;
}

(async () => {
  const nav = await chromium.launch();
  const pg = await nav.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  let feitas = 0;
  const usados = new Set();
  for (const item of LISTA) {
    const chave = MODELO + '|' + item.titulo + '|' + item.rotulo;
    const nome = path.basename(item.arquivo);
    usados.add(nome);
    const destino = path.join(RAIZ, item.arquivo);
    if (indice[nome] === chave && fs.existsSync(destino)) continue;
    const tmp = path.join(PASTA, '_render.html');
    fs.writeFileSync(tmp, '<!doctype html><meta charset="utf-8">' + html(item));
    await pg.goto('file://' + tmp);
    await pg.evaluate(() => document.fonts.ready);
    await pg.screenshot({ path: destino, type: 'jpeg', quality: 80 });
    fs.unlinkSync(tmp);
    indice[nome] = chave; feitas++;
  }
  for (const f of fs.readdirSync(PASTA)) if (f.endsWith('.jpg') && !usados.has(f)) { fs.unlinkSync(path.join(PASTA, f)); delete indice[f]; }
  fs.writeFileSync(INDICE, JSON.stringify(indice, null, 1) + '\n');
  await nav.close();
  console.log(`${feitas} imagens de compartilhamento geradas (${LISTA.length} páginas).`);
})();
