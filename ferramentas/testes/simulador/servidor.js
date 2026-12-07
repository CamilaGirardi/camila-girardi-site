// Atalhos para testar o código REAL do servidor (pasta privada servidor/src) no Google simulado.
'use strict';
const path = require('path'), fs = require('fs'), google = require('./google');
const PASTA = process.env.SERVIDOR_SRC || path.join(__dirname, '..', '..', '..', 'servidor', 'src');
const CLINICA = 'girardi531@hotmail.com';
function temCodigo() { return fs.existsSync(path.join(PASTA, 'Codigo.js')); }

// Cada chamada é uma execução nova no Apps Script: limpa o que o código guarda em variáveis globais.
const NOVA_EXECUCAO = '_ss = null; _cfg = null; _cab = {};';

function novo(opts) {
  opts = opts || {};
  if (!temCodigo()) throw new Error('Código do servidor não encontrado em ' + PASTA);
  const g = google(PASTA, opts);
  g.definirAgora(opts.agora || '2026-12-07 09:00'); // segunda-feira
  const vm = require('vm');
  const rodar = (fn, ...a) => { vm.runInContext(NOVA_EXECUCAO, g.ctx); return g.ctx[fn](...a); };
  const get0 = g.get, post0 = g.post;
  g.get = (p) => { vm.runInContext(NOVA_EXECUCAO, g.ctx); return get0(p); };
  g.post = (c) => { vm.runInContext(NOVA_EXECUCAO, g.ctx); return post0(c); };
  g.rodar = rodar;
  g.url = rodar('configurar');
  // os testes antigos usam a entrada protegida (senha + código); { soEmail: true } testa a entrada só com e-mail
  if (!opts.soEmail) g.props.LOGIN_SO_EMAIL = 'Não';
  g.config = (chave, valor) => {
    const a = g.aba('Config'), v = a.getDataRange().getValues();
    const i = v.findIndex((r) => r[0] === chave);
    if (i < 0) a.appendRow([chave, valor, '']); else a.getRange(i + 1, 2).setValue(valor);
  };
  g.proc = (id, campos) => {
    const a = g.aba('Procedimentos'), v = a.getDataRange().getValues(), cab = v[0];
    const i = v.findIndex((r) => r[0] === id);
    if (i < 0) throw new Error('procedimento ' + id);
    Object.entries(campos).forEach(([k, val]) => a.getRange(i + 1, cab.indexOf(k) + 1).setValue(val));
  };
  g.CLINICA = CLINICA;
  // links dos e-mails
  g.links = (m) => [...String(m.htmlBody || '').matchAll(/href="([^"]+)"/g)].map((x) => x[1].replace(/&amp;/g, '&'));
  g.token = (m, trecho) => { const l = g.links(m).find((u) => u.includes(trecho)); const r = l && /[?&]t=([a-f0-9]{64})/.exec(l); return r ? r[1] : null; };
  g.ultimo = (para, re) => g.mails.filter((m) => m.to === para && (!re || re.test(m.subject))).pop();
  g.ags = () => g.linhas('Agendamentos');
  return g;
}
module.exports = { novo, temCodigo, PASTA, CLINICA };
