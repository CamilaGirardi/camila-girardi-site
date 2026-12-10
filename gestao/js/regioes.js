// Aplicação por região (V1.13): produto e ml por região (preenchimento) e unidades por músculo (toxina),
// como na ficha "Plano de aplicação" de papel. Fica no atendimento (campo regioes, JSON) e aparece no prontuário.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  P.REGIOES_PREENCH = ['Têmpora', 'Malar', 'Olheira', 'Nariz', 'Sulco nasogeniano', 'Lábios', 'Linha de marionete', 'Pré-jowls', 'Mento', 'Mandíbula'];
  P.REGIOES_TOXINA = ['Frontal', 'Glabela (prócero/corrugadores)', 'Orbicular dos olhos', 'Nasal', 'Levantador do lábio sup. e asa do nariz', 'Orbicular da boca',
    'Depressor do ângulo da boca', 'Mentual', 'Masseter', 'Platisma'];
  var OUTROS = 2; // linhas "Outros" com o nome livre
  function num(v) { var n = Number(String(v == null ? '' : v).trim().replace(',', '.')); return String(v == null ? '' : v).trim() === '' ? null : n; }
  function fmt(n) { return String(Math.round(n * 100) / 100).replace('.', ','); }

  P.regioesLer = function (txt) {
    var d = null;
    try { d = typeof txt === 'string' ? (txt ? JSON.parse(txt) : null) : txt; } catch (e) { d = null; }
    d = d && typeof d === 'object' ? d : {};
    return { pre: Array.isArray(d.pre) ? d.pre : [], tox: Array.isArray(d.tox) ? d.tox : [], toxProduto: String(d.toxProduto || ''), obs: String(d.obs || '') };
  };
  P.regioesTem = function (d) { d = P.regioesLer(d); return !!(d.pre.length || d.tox.length || d.obs); };
  P.regioesTotais = function (d) {
    d = P.regioesLer(d);
    return { ml: d.pre.reduce(function (s, x) { return s + (Number(x.ml) || 0); }, 0), u: d.tox.reduce(function (s, x) { return s + (Number(x.u) || 0); }, 0) };
  };
  // preenchimento e toxina abertos de cara conforme o procedimento
  P.regioesTipo = function (proc) {
    var t = P.normal ? P.normal(proc || '') : String(proc || '').toLowerCase();
    return { pre: /preench|harmoniz|bioestim|labial|skinbooster|mento|mandib|rinomod/.test(t), tox: /toxina|botox|botul|microtox|harmoniz/.test(t) };
  };

  // formulário (editavel = false mostra só leitura)
  P.regioesForm = function (dados, opc) {
    opc = opc || {};
    var d = P.regioesLer(dados), tipo = P.regioesTipo(opc.procedimento), dis = opc.editavel === false ? ' disabled' : '';
    var prods = Object.keys(P.produtos ? P.produtos() : {}).sort();
    function achar(lst, r) { return lst.filter(function (x) { return x.r === r; })[0] || {}; }
    var extrasP = d.pre.filter(function (x) { return P.REGIOES_PREENCH.indexOf(x.r) < 0; }), extrasT = d.tox.filter(function (x) { return P.REGIOES_TOXINA.indexOf(x.r) < 0; });
    function linhaP(r, x, i) {
      return '<div class="reg-linha" data-reg-pre>' + (r === null ? '<input class="reg-nome" data-r value="' + esc(x.r || '') + '" placeholder="Outros" aria-label="Outra região ' + (i + 1) + '"' + dis + '>' : '<span class="reg-nome" data-r="' + esc(r) + '">' + esc(r) + '</span>') +
        '<input data-p list="reg-prods" value="' + esc(x.p || '') + '" aria-label="Produto' + (r ? ' — ' + esc(r) : '') + '"' + dis + '>' +
        '<input data-q inputmode="decimal" value="' + esc(x.ml == null ? '' : fmt(x.ml)) + '" aria-label="ml' + (r ? ' — ' + esc(r) : '') + '"' + dis + '></div>';
    }
    function linhaT(r, x, i) {
      return '<div class="reg-linha reg-linha--tox" data-reg-tox>' + (r === null ? '<input class="reg-nome" data-r value="' + esc(x.r || '') + '" placeholder="Outros" aria-label="Outro músculo ' + (i + 1) + '"' + dis + '>' : '<span class="reg-nome" data-r="' + esc(r) + '">' + esc(r) + '</span>') +
        '<input data-q inputmode="decimal" value="' + esc(x.u == null ? '' : fmt(x.u)) + '" aria-label="Unidades' + (r ? ' — ' + esc(r) : '') + '"' + dis + '></div>';
    }
    var outrosP = [], outrosT = [];
    for (var i = 0; i < Math.max(OUTROS, extrasP.length); i++) outrosP.push(linhaP(null, extrasP[i] || {}, i));
    for (var k = 0; k < Math.max(OUTROS, extrasT.length); k++) outrosT.push(linhaT(null, extrasT[k] || {}, k));
    var tot = P.regioesTotais(d);
    return '<div class="regioes" data-regioes>' +
      '<details class="reg-bloco"' + (d.pre.length || tipo.pre || (!tipo.tox && !d.tox.length) ? ' open' : '') + '><summary>Preenchimento e bioestimulador (ml)</summary>' +
        '<div class="reg-cab" aria-hidden="true"><span>Região</span><span>Produto</span><span>ml</span></div>' +
        P.REGIOES_PREENCH.map(function (r) { return linhaP(r, achar(d.pre, r)); }).join('') + outrosP.join('') +
        '<p class="reg-total">Total: <b data-total-ml>' + fmt(tot.ml) + ' ml</b></p></details>' +
      '<details class="reg-bloco"' + (d.tox.length || tipo.tox ? ' open' : '') + '><summary>Toxina botulínica (unidades)</summary>' +
        '<label class="campo" style="margin:8px 0"><span>Produto da toxina</span><input data-tox-produto list="reg-prods" value="' + esc(d.toxProduto) + '"' + dis + '></label>' +
        '<div class="reg-cab reg-cab--tox" aria-hidden="true"><span>Região / músculo</span><span>Unidades</span></div>' +
        P.REGIOES_TOXINA.map(function (r) { return linhaT(r, achar(d.tox, r)); }).join('') + outrosT.join('') +
        '<p class="reg-total">Total: <b data-total-u>' + fmt(tot.u) + ' U</b></p></details>' +
      '<label class="campo" style="margin-top:8px"><span>Observações / etiquetas dos produtos</span><textarea data-reg-obs maxlength="500"' + dis + '>' + esc(d.obs) + '</textarea></label>' +
      '<datalist id="reg-prods">' + prods.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist></div>';
  };

  // lê o formulário; devolve { dados } ou { erro }
  P.regioesColher = function (el) {
    var d = { pre: [], tox: [], toxProduto: '', obs: '' }, erro = '';
    P.$$('[data-reg-pre]', el).forEach(function (l) {
      var rEl = l.querySelector('[data-r]'), r = (rEl.tagName === 'INPUT' ? rEl.value : rEl.getAttribute('data-r')).trim(), p = l.querySelector('[data-p]').value.trim(), q = num(l.querySelector('[data-q]').value);
      if (!p && q === null) return;
      if (q !== null && !(q > 0 && q <= 50)) erro = erro || 'Confira os ml de ' + (r || 'Outros') + ' (entre 0 e 50).';
      if (!r) erro = erro || 'Escreva o nome da região em “Outros”.';
      d.pre.push({ r: r.slice(0, 60), p: p.slice(0, 80), ml: q });
    });
    P.$$('[data-reg-tox]', el).forEach(function (l) {
      var rEl = l.querySelector('[data-r]'), r = (rEl.tagName === 'INPUT' ? rEl.value : rEl.getAttribute('data-r')).trim(), q = num(l.querySelector('[data-q]').value);
      if (q === null) return;
      if (!(q > 0 && q <= 500)) erro = erro || 'Confira as unidades de ' + (r || 'Outros') + '.';
      if (!r) erro = erro || 'Escreva o nome do músculo em “Outros”.';
      d.tox.push({ r: r.slice(0, 60), u: q });
    });
    var tp = el.querySelector('[data-tox-produto]'), ob = el.querySelector('[data-reg-obs]');
    d.toxProduto = tp ? tp.value.trim().slice(0, 80) : ''; d.obs = ob ? ob.value.trim().slice(0, 500) : '';
    return erro ? { erro: erro } : { dados: d };
  };
  P.regioesJson = function (d) { return P.regioesTem(d) ? JSON.stringify(d) : ''; };
  // totais ao vivo
  P.regioesTotaisVivo = function (el) {
    var r = P.regioesColher(el); if (!r.dados) return;
    var t = P.regioesTotais(r.dados), a = el.querySelector('[data-total-ml]'), b = el.querySelector('[data-total-u]');
    if (a) a.textContent = fmt(t.ml) + ' ml'; if (b) b.textContent = fmt(t.u) + ' U';
  };

  // resumo para o prontuário
  P.regioesResumo = function (dados, materiais) {
    var d = P.regioesLer(dados), t = P.regioesTotais(d), h = '';
    var mats = []; try { mats = JSON.parse(materiais || '[]'); } catch (e) { mats = []; }
    if (d.pre.length) h += '<table class="reg-tab"><caption>Preenchimento</caption><thead><tr><th scope="col">Região</th><th scope="col">Produto</th><th scope="col">ml</th></tr></thead><tbody>' +
      d.pre.map(function (x) { return '<tr><td>' + esc(x.r) + '</td><td>' + esc(x.p || '—') + '</td><td>' + (x.ml == null ? '—' : fmt(x.ml)) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><th scope="row" colspan="2">Total</th><td>' + fmt(t.ml) + ' ml</td></tr></tfoot></table>';
    if (d.tox.length) h += '<table class="reg-tab"><caption>Toxina' + (d.toxProduto ? ' — ' + esc(d.toxProduto) : '') + '</caption><thead><tr><th scope="col">Região / músculo</th><th scope="col">Unidades</th></tr></thead><tbody>' +
      d.tox.map(function (x) { return '<tr><td>' + esc(x.r) + '</td><td>' + fmt(x.u) + '</td></tr>'; }).join('') +
      '</tbody><tfoot><tr><th scope="row">Total</th><td>' + fmt(t.u) + ' U</td></tr></tfoot></table>';
    if (Array.isArray(mats) && mats.length) h += '<table class="reg-tab"><caption>Rastreabilidade dos produtos</caption><thead><tr><th scope="col">Produto</th><th scope="col">Lote</th><th scope="col">Validade</th><th scope="col">Qtd.</th></tr></thead><tbody>' +
      mats.map(function (m) { return '<tr><td>' + esc(m.produto) + '</td><td>' + esc(m.lote || '—') + '</td><td>' + (m.validade ? P.br(m.validade) : '—') + '</td><td>' + esc(String(m.qtd).replace('.', ',')) + (m.unidade ? ' ' + esc(m.unidade) : '') + '</td></tr>'; }).join('') + '</tbody></table>';
    if (d.obs) h += '<p class="pequeno" style="margin:6px 0 0"><b>Observações:</b> ' + esc(d.obs) + '</p>';
    return h ? '<div class="reg-resumo">' + h + '</div>' : '';
  };
  P.regioesLinha = function (dados) {
    var d = P.regioesLer(dados), t = P.regioesTotais(d), p = [];
    if (d.pre.length) p.push(d.pre.map(function (x) { return x.r + (x.ml != null ? ' ' + fmt(x.ml) + ' ml' : ''); }).join(', '));
    if (d.tox.length) p.push('toxina ' + fmt(t.u) + ' U');
    return p.join(' · ');
  };

  // janela para preencher depois (ex.: passar a ficha de papel para o sistema)
  P.editarRegioes = function (id) {
    var a = P.item('agendamentos', id); if (!a) return;
    var j = P.janela({ titulo: 'Aplicação por região — ' + a.nome, html: '<form novalidate data-form-regioes><p class="suave pequeno" style="margin:0 0 8px">' + esc(a.procedimento) + ' · ' + P.br(a.data) + '</p>' +
      P.regioesForm(a.regioes, { procedimento: a.procedimento }) +
      '<div class="erro-form" data-erro hidden></div><div class="botoes" style="margin-top:12px"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Salvar</button></div></form>' });
    var f = j.el.querySelector('form');
    f.addEventListener('input', function () { P.regioesTotaisVivo(f); });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var r = P.regioesColher(f), er = j.el.querySelector('[data-erro]');
      if (r.erro) { er.textContent = r.erro; er.hidden = false; return; }
      P.salvar('agendamentos', Object.assign({}, P.item('agendamentos', id), { regioes: P.regioesJson(r.dados) }));
      j.fechar(); P.aviso('Aplicação por região salva no prontuário.');
    });
  };
})();
