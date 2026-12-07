// Roda cada arquivo *.test.js num processo separado; repete uma vez o que falhar.
// Uso: node ferramentas/testes/run.js   (ou npm test)
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const pasta = __dirname;
const arquivos = fs.readdirSync(pasta).filter((f) => f.endsWith('.test.js')).sort();

function rodar(arquivo) {
  const r = spawnSync(process.execPath, [path.join(pasta, arquivo)], { encoding: 'utf8', timeout: 10 * 60 * 1000 });
  return { ok: r.status === 0, saida: (r.stdout || '') + (r.stderr || '') };
}

let passou = 0;
const falhas = [];
for (const arq of arquivos) {
  let r = rodar(arq);
  if (!r.ok) {
    console.log(`↻ ${arq} falhou; repetindo uma vez…`);
    r = rodar(arq);
  }
  if (r.ok) { passou++; console.log(`✔ ${arq}`); } else { falhas.push(arq); console.log(`✘ ${arq}\n${r.saida}`); }
}

const total = arquivos.length;
if (falhas.length === 0) {
  console.log(`\nTUDO PASSOU — ${passou}/${total}`);
} else {
  console.log(`\nFALHOU — ${passou}/${total} (falharam: ${falhas.join(', ')})`);
  process.exit(1);
}
