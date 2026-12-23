// Confere se o site e o servidor estão no ar. Usado pelo GitHub Actions (.github/workflows/vigia.yml).
// Sai com erro (e o GitHub avisa por e-mail) se alguma coisa não responder como deveria.
'use strict';
const fs = require('fs');
const path = require('path');
const SITE = 'https://esteticacamilagirardi.com.br/';
const cfg = fs.readFileSync(path.join(__dirname, '..', 'assets', 'js', 'config.js'), 'utf8');
const SERVIDOR = (cfg.match(/https:\/\/script\.google\.com\/macros\/s\/[^'"]+\/exec/) || [])[0];

async function pegar(url, tentativas = 3) {
  let ultimo;
  for (let i = 0; i < tentativas; i++) {
    try {
      const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(30000) });
      const t = await r.text();
      if (r.ok) return t;
      ultimo = new Error('HTTP ' + r.status);
    } catch (e) { ultimo = e; }
    await new Promise((ok) => setTimeout(ok, 20000));
  }
  throw ultimo;
}

(async () => {
  const falhas = [];
  const checar = async (nome, fn) => {
    try { await fn(); console.log('ok   ' + nome); } catch (e) { falhas.push(nome); console.log('FALHOU ' + nome + ': ' + e.message); }
  };
  await checar('página inicial', async () => {
    const t = await pegar(SITE);
    if (!/Camila Girardi/.test(t)) throw new Error('página sem o nome da clínica');
  });
  await checar('página de agendamento', async () => {
    const t = await pegar(SITE + 'agendar/');
    if (!/<form/.test(t)) throw new Error('página sem o formulário');
  });
  await checar('servidor (ping)', async () => {
    if (!SERVIDOR) throw new Error('endereço do servidor não encontrado em config.js');
    const j = JSON.parse(await pegar(SERVIDOR + '?acao=ping'));
    if (!j.ok) throw new Error('resposta sem ok');
    console.log('     versão do servidor: ' + j.versao);
  });
  await checar('preços (servidor lendo a planilha)', async () => {
    const j = JSON.parse(await pegar(SERVIDOR + '?acao=precos'));
    if (!j || j.ok === false) throw new Error('servidor não devolveu os preços');
  });
  if (falhas.length) { console.log('\nAlgo não respondeu: ' + falhas.join(', ')); process.exit(1); }
  console.log('\nTudo no ar.');
})();
