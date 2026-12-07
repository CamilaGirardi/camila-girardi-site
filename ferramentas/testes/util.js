// Utilidades dos testes: servidor estático local, verificação de rolagem lateral e axe-core.
const http = require('http');
const fs = require('fs');
const path = require('path');

const RAIZ = path.resolve(__dirname, '..', '..');
const TIPOS = {
  '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml', '.txt': 'text/plain',
};

function servidorEstatico() {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
      if (p.endsWith('/')) p += 'index.html';
      const arq = path.join(RAIZ, p);
      if (!arq.startsWith(RAIZ) || !fs.existsSync(arq) || fs.statSync(arq).isDirectory()) {
        res.writeHead(404); return res.end('404');
      }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(arq)] || 'application/octet-stream' });
      // Nos testes o site nunca fala com o servidor real: sem servidor, ou o simulado (cg-api-teste)
      if (p === '/assets/js/config.js') return res.end(fs.readFileSync(arq, 'utf8').replace(/"api": "[^"]*"/, '"api": ""'));
      fs.createReadStream(arq).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${srv.address().port}`, fechar: () => srv.close() }));
  });
}

async function semRolagemLateral(pagina) {
  // clientWidth = largura da tela; no celular innerWidth cresce junto com o conteúdo e esconderia o problema
  return pagina.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
}

async function axe(pagina) {
  // confere o estado final da página: tudo revelado e sem animação pela metade
  await pagina.evaluate(() => document.querySelectorAll('.revelar').forEach((el) => el.classList.add('visivel')));
  await pagina.addStyleTag({ content: '*,*::before,*::after{transition:none!important;animation:none!important}' });
  await pagina.addScriptTag({ path: require.resolve('axe-core/axe.min.js', { paths: [RAIZ] }) });
  const r = await pagina.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
  return r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
}

let falhas = 0;
function verificar(cond, msg) {
  if (cond) console.log('  ok  ' + msg); else { falhas++; console.log('  FALHA  ' + msg); }
}
function terminar() { if (falhas) { console.log(`${falhas} falha(s)`); process.exit(1); } }

module.exports = { RAIZ, servidorEstatico, semRolagemLateral, axe, verificar, terminar };
