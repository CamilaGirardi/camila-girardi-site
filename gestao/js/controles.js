// Geladeira e limpeza (controles sanitários): temperatura da geladeira em 3 períodos por dia (mínima, máxima e atual do
// termômetro), limpeza diária da sala e limpeza terminal semanal, com o relatório do dia ou do mês para imprimir e assinar.
// Funciona sem internet como o resto do painel. A parceira também registra (e só mexe no que ela registrou).
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc, CG = window.CG || {};
  var area = null, aba = 'geladeira', dia = null, relModo = 'mes', relDia = null, relMes = null, relGel = true, relLimp = true, editLimp = null;
  var ABAS = [['geladeira', 'Geladeira'], ['limpeza', 'Limpeza'], ['relatorio', 'Relatório para imprimir']];
  // [chave do id, nome, hora em que começa, hora em que termina]
  var PERIODOS = [['manha', 'Manhã', 0, 12], ['tarde', 'Tarde', 12, 18], ['noite', 'Noite', 18, 24]];
  var PADRAO_DIARIA = ['Bancadas e superfícies', 'Maca e apoio de braço', 'Equipamentos e ponteiras', 'Pia, torneira e dispensers (sabonete, papel, álcool)', 'Maçanetas e interruptores', 'Piso', 'Lixo comum e infectante retirados'];
  var PADRAO_TERMINAL = ['Teto, paredes e luminárias', 'Portas, janelas e persianas', 'Maca por inteiro (inclusive por baixo)', 'Armários e gavetas por dentro e por fora', 'Equipamentos por inteiro', 'Ar-condicionado (filtro)', 'Piso com os móveis afastados', 'Lixeiras lavadas'];

  // ---------------------------------------------------------------- regras
  function cfg() { return P.catalogo().config || {}; }
  function numero(v) { var s = String(v == null ? '' : v).trim().replace(',', '.'); return s === '' || !/^-?\d+(\.\d+)?$/.test(s) ? NaN : Number(s); }
  function faixa() {
    var c = cfg(), a = numero(c.tempMin), b = numero(c.tempMax);
    return { min: isFinite(a) ? a : 2, max: isFinite(b) ? b : 8 };
  }
  function graus(n) { return n === '' || n == null || !isFinite(Number(n)) ? '—' : String(Math.round(Number(n) * 10) / 10).replace('.', ',') + ' °C'; }
  function soNum(n) { return n === '' || n == null || !isFinite(Number(n)) ? '' : String(Math.round(Number(n) * 10) / 10).replace('.', ','); }
  P.temperaturaFora = function (r) {
    var f = faixa();
    return [r.minima, r.maxima, r.atual].some(function (v) { var n = Number(v); return v !== '' && v != null && isFinite(n) && (n < f.min || n > f.max); });
  };
  function itensDe(tipo) {
    var t = String(cfg()[tipo === 'Terminal' ? 'itensLimpezaTerminal' : 'itensLimpezaDiaria'] || '').split('\n').map(function (x) { return x.trim(); }).filter(Boolean);
    return t.length ? t : (tipo === 'Terminal' ? PADRAO_TERMINAL : PADRAO_DIARIA);
  }
  function itensFeitos(l) { try { var x = JSON.parse(l.itens || '[]'); return Array.isArray(x) ? x : []; } catch (e) { return []; } }
  // a clínica abre neste dia? (Configurações › Horários; sem configuração: segunda a sábado)
  function aberto(data) {
    var dw = P.dataDe(data).getDay(), h = cfg().horarios;
    if (Array.isArray(h) && h.length === 7) return !!String(h[dw] || '').trim();
    var dias = (CG.agenda && CG.agenda.dias) || {};
    return Object.keys(dias).length ? !!dias[dw] : dw !== 0;
  }
  function temp(data, chave) { return P.item('temperaturas', data + '-' + chave); }
  function limpezasDo(data, tipo) { return P.lista('limpezas').filter(function (l) { return l.data === data && (!tipo || l.tipo === tipo); }).sort(function (a, b) { return String(a.hora).localeCompare(String(b.hora)); }); }
  function ultimaTerminal() { return P.lista('limpezas').filter(function (l) { return l.tipo === 'Terminal'; }).map(function (l) { return l.data; }).sort().pop() || ''; }
  function agoraHora() { var d = new Date(); return P.dois(d.getHours()) + ':' + P.dois(d.getMinutes()); }
  function eu() { return P.sessao() || {}; }
  function nomeQuem(r) { return r.quem || P.nomeMembro(r.registradoPor) || ''; }

  // alertas para o Início
  P.alertasControles = function () {
    var out = [], h = P.hoje(), hora = new Date().getHours(), ontem = P.somarDias(h, -1);
    var gel = '#controles/geladeira', limp = '#controles/limpeza';
    if (aberto(h)) {
      var faltam = PERIODOS.filter(function (p) { return hora >= p[3] && !temp(h, p[0]); });
      if (faltam.length) out.push('<div><span class="selo selo--vermelho">Geladeira</span><span style="flex:1">Temperatura não anotada hoje: ' + faltam.map(function (p) { return p[1].toLowerCase(); }).join(', ') + '</span><a class="bt bt--link" href="' + gel + '">Anotar</a></div>');
      var agora = PERIODOS.filter(function (p) { return hora >= p[2] && hora < p[3]; })[0];
      if (agora && !temp(h, agora[0])) out.push('<div><span class="selo selo--amarelo">Geladeira</span><span style="flex:1">Anotar a temperatura da ' + agora[1].toLowerCase() + '</span><a class="bt bt--link" href="' + gel + '">Anotar</a></div>');
      if (hora >= 17 && !limpezasDo(h, 'Diária').length) out.push('<div><span class="selo selo--amarelo">Limpeza</span><span style="flex:1">Limpeza diária da sala ainda não registrada hoje</span><a class="bt bt--link" href="' + limp + '">Registrar</a></div>');
    }
    if (aberto(ontem)) {
      var faltouOntem = PERIODOS.filter(function (p) { return !temp(ontem, p[0]); });
      if (faltouOntem.length && P.lista('temperaturas').length) out.push('<div><span class="selo selo--vermelho">Geladeira</span><span style="flex:1">Ontem ficou sem anotar: ' + faltouOntem.map(function (p) { return p[1].toLowerCase(); }).join(', ') + '</span><a class="bt bt--link" href="' + gel + '/' + ontem + '">Ver</a></div>');
    }
    var fora = PERIODOS.map(function (p) { return temp(h, p[0]); }).filter(function (r) { return r && P.temperaturaFora(r); });
    if (fora.length) out.push('<div><span class="selo selo--vermelho">Geladeira</span><span style="flex:1">Temperatura fora da faixa hoje (' + fora.map(function (r) { return r.periodo.toLowerCase(); }).join(', ') + ')</span><a class="bt bt--link" href="' + gel + '">Ver</a></div>');
    var ult = ultimaTerminal();
    if (!ult || ult <= P.somarDias(h, -7)) out.push('<div><span class="selo selo--amarelo">Limpeza</span><span style="flex:1">' + (ult ? 'Última limpeza terminal em ' + P.brCurta(ult) + ': já passou uma semana' : 'Nenhuma limpeza terminal registrada ainda') + '</span><a class="bt bt--link" href="' + limp + '">Registrar</a></div>');
    return out;
  };

  // ---------------------------------------------------------------- geladeira
  function formPeriodo(p) {
    var r = temp(dia, p[0]) || {}, fora = r.id && P.temperaturaFora(r), id = 'tp-' + p[0];
    var hora = r.hora || (dia === P.hoje() ? agoraHora() : '');
    return '<form class="cartao" data-temp="' + p[0] + '" novalidate aria-labelledby="' + id + '"><div class="cabeca" style="margin:0"><h2 id="' + id + '" style="margin:0">' + p[1] + '</h2>' +
      (r.id ? '<span class="selo ' + (fora ? 'selo--vermelho' : 'selo--verde') + '">' + (fora ? 'Fora da faixa' : 'Na faixa') + '</span>' : '<span class="selo selo--cinza">Não anotado</span>') + '</div>' +
      '<div class="grade-form" style="margin-top:8px">' +
      '<label class="campo"><span>Hora</span><input name="hora" type="time" value="' + esc(hora) + '"></label>' +
      '<label class="campo"><span>Mínima (°C)</span><input name="minima" inputmode="decimal" maxlength="6" autocomplete="off" value="' + esc(soNum(r.minima)) + '"></label>' +
      '<label class="campo"><span>Máxima (°C)</span><input name="maxima" inputmode="decimal" maxlength="6" autocomplete="off" value="' + esc(soNum(r.maxima)) + '"></label>' +
      '<label class="campo"><span>Atual (°C)</span><input name="atual" inputmode="decimal" maxlength="6" autocomplete="off" value="' + esc(soNum(r.atual)) + '"></label>' +
      '<label class="campo inteiro"><span>Quem anotou</span><input name="quem" maxlength="120" value="' + esc(r.quem || eu().nome || '') + '"></label>' +
      '<label class="campo inteiro"><span>Providência (obrigatória se sair da faixa)</span><textarea name="providencia" maxlength="500" rows="2">' + esc(r.providencia || '') + '</textarea></label>' +
      '</div><div class="erro-form" data-erro hidden></div>' +
      (r.id ? '<p class="pequeno suave" style="margin:6px 0 0">Anotado' + (r.hora ? ' às ' + esc(r.hora) : '') + (nomeQuem(r) ? ' por ' + esc(nomeQuem(r)) : '') + '.</p>' : '') +
      '<div class="botoes" style="margin-top:8px">' + (r.id && podeMexer(r) ? '<button type="button" class="bt bt--link" data-apagar-temp="' + p[0] + '" style="margin-right:auto">Apagar</button>' : '') +
      '<button class="bt" type="submit"' + (r.id && !podeMexer(r) ? ' disabled' : '') + '>' + (r.id ? 'Atualizar' : 'Salvar') + '</button></div></form>';
  }
  function podeMexer(r) { return P.admin() || !r.registradoPor || r.registradoPor === eu().email; }
  function celulaTemp(r) {
    if (!r) return '<td class="suave">—</td>';
    var fora = P.temperaturaFora(r);
    return '<td' + (fora ? ' class="fora"' : '') + '><b>' + graus(r.atual) + '</b><br><span class="pequeno suave">' + soNum(r.minima) + ' a ' + soNum(r.maxima) + (r.hora ? ' · ' + esc(r.hora) : '') + '</span>' + (fora ? '<span class="visually-hidden"> (fora da faixa)</span>' : '') + '</td>';
  }
  function semana() {
    var linhas = [];
    for (var i = 0; i < 7; i++) {
      var d = P.somarDias(P.hoje(), -i), regs = PERIODOS.map(function (p) { return temp(d, p[0]); });
      linhas.push('<tr><th scope="row">' + P.SEMANA[P.dataDe(d).getDay()] + ' ' + P.brCurta(d) + '</th>' + (regs.some(Boolean) || aberto(d) ? regs.map(celulaTemp).join('') : '<td colspan="3" class="suave">Fechado</td>') + '</tr>');
    }
    return '<div class="cartao tabela" tabindex="0" role="region" aria-label="Últimos 7 dias (arraste para o lado)"><table class="tab-controle"><caption class="visually-hidden">Temperatura dos últimos 7 dias</caption><thead><tr><th scope="col">Dia</th>' + PERIODOS.map(function (p) { return '<th scope="col">' + p[1] + '</th>'; }).join('') + '</tr></thead><tbody>' + linhas.join('') + '</tbody></table></div>';
  }
  function geladeira() {
    var f = faixa();
    return '<div class="cartao nao-imprimir"><div class="cabeca" style="margin:0;align-items:end"><label class="campo" style="max-width:220px"><span>Dia</span><input type="date" data-dia value="' + esc(dia) + '" max="' + P.hoje() + '"></label>' +
      '<div class="acoes"><button type="button" class="bt bt--contorno bt--pequeno" data-andar="-1" aria-label="Dia anterior">‹ Anterior</button><button type="button" class="bt bt--contorno bt--pequeno" data-andar="1" aria-label="Próximo dia"' + (dia >= P.hoje() ? ' disabled' : '') + '>Próximo ›</button></div></div>' +
      '<p class="pequeno suave" style="margin:8px 0 0">Faixa permitida: <b>' + graus(f.min) + ' a ' + graus(f.max) + '</b>' + (P.admin() ? ' (muda em Configurações › Clínica)' : '') + '. Anote a mínima, a máxima e a atual do termômetro em cada período; se o termômetro tiver botão de zerar, zere depois de anotar.' + (aberto(dia) ? '' : ' <b>A clínica não abre neste dia.</b>') + '</p></div>' +
      '<div class="grade-controle">' + PERIODOS.map(formPeriodo).join('') + '</div>' +
      '<h2 style="margin:6px 0 0">Últimos 7 dias</h2>' + semana();
  }
  function salvarTemp(form) {
    var chave = form.getAttribute('data-temp'), p = PERIODOS.filter(function (x) { return x[0] === chave; })[0], d = P.dadosForm(form), er = form.querySelector('[data-erro]');
    var mi = numero(d.minima), ma = numero(d.maxima), at = numero(d.atual);
    function erro(m, campo) { er.textContent = m; er.hidden = false; if (campo && form[campo]) { form[campo].setAttribute('aria-invalid', 'true'); form[campo].focus(); } }
    P.$$('[aria-invalid]', form).forEach(function (i) { i.removeAttribute('aria-invalid'); });
    if (!isFinite(mi)) return erro('Preencha a mínima (ex.: 3,5).', 'minima');
    if (!isFinite(ma)) return erro('Preencha a máxima (ex.: 6).', 'maxima');
    if (!isFinite(at)) return erro('Preencha a atual (ex.: 4,5).', 'atual');
    if ([mi, ma, at].some(function (n) { return n < -30 || n > 50; })) return erro('Confira os números: parecem fora do possível para uma geladeira.');
    if (mi > ma) return erro('A mínima não pode ser maior que a máxima.', 'minima');
    if (at < mi || at > ma) return erro('A atual precisa ficar entre a mínima e a máxima.', 'atual');
    var item = Object.assign({}, temp(dia, chave) || {}, { id: dia + '-' + chave, data: dia, periodo: p[1], hora: /^\d{2}:\d{2}$/.test(d.hora) ? d.hora : '', minima: mi, maxima: ma, atual: at, quem: d.quem, providencia: d.providencia });
    item.foraFaixa = P.temperaturaFora(item) ? 'Sim' : 'Não';
    if (item.foraFaixa === 'Sim' && d.providencia.length < 3) return erro('Fora da faixa (' + graus(faixa().min) + ' a ' + graus(faixa().max) + '): escreva a providência tomada.', 'providencia');
    if (!item.registradoPor) item.registradoPor = eu().email || '';
    P.salvar('temperaturas', item);
    P.aviso(p[1] + ': temperatura ' + (item.foraFaixa === 'Sim' ? 'anotada — FORA DA FAIXA.' : 'anotada.'), { erro: item.foraFaixa === 'Sim' });
  }

  // ---------------------------------------------------------------- limpeza
  function formLimpeza(tipo) {
    var e = editLimp && editLimp.tipo === tipo ? editLimp : null, feitos = {};
    if (e) itensFeitos(e).forEach(function (x) { if (x.ok) feitos[x.item] = 1; });
    var itens = itensDe(tipo), id = 'lp-' + (tipo === 'Terminal' ? 't' : 'd');
    if (e) itensFeitos(e).forEach(function (x) { if (itens.indexOf(x.item) < 0) itens.push(x.item); });
    var status = tipo === 'Diária' ? (function () { var hj = limpezasDo(P.hoje(), 'Diária'); return hj.length ? '<span class="selo selo--verde">Feita hoje às ' + esc(hj[hj.length - 1].hora || '') + '</span>' : '<span class="selo selo--amarelo">Hoje ainda não</span>'; })()
      : (function () { var u = ultimaTerminal(); return u ? '<span class="selo ' + (u <= P.somarDias(P.hoje(), -7) ? 'selo--amarelo' : 'selo--verde') + '">Última: ' + P.brCurta(u) + '</span>' : '<span class="selo selo--amarelo">Nenhuma ainda</span>'; })();
    return '<form class="cartao" data-limp="' + tipo + '" novalidate aria-labelledby="' + id + '"><div class="cabeca" style="margin:0"><h2 id="' + id + '" style="margin:0">' + (tipo === 'Terminal' ? 'Limpeza terminal (semanal)' : 'Limpeza diária da sala') + '</h2>' + status + '</div>' +
      (e ? '<p class="aviso-info" style="margin:8px 0 0">Editando o registro de ' + P.br(e.data) + '. <button type="button" class="bt bt--link" data-cancelar-edicao>Cancelar edição</button></p>' : '') +
      '<div class="grade-form" style="margin-top:8px"><label class="campo"><span>Data</span><input name="data" type="date" max="' + P.hoje() + '" value="' + esc(e ? e.data : P.hoje()) + '"></label>' +
      '<label class="campo"><span>Hora</span><input name="hora" type="time" value="' + esc(e ? e.hora : agoraHora()) + '"></label></div>' +
      '<fieldset class="lista-itens"><legend>O que foi limpo</legend>' + itens.map(function (it, i) {
        return '<label class="marcar"><input type="checkbox" name="item" value="' + esc(it) + '"' + (feitos[it] ? ' checked' : '') + ' id="' + id + '-' + i + '"><span>' + esc(it) + '</span></label>';
      }).join('') + '<button type="button" class="bt bt--link" data-todos style="padding-left:0">Marcar todos</button></fieldset>' +
      '<div class="grade-form"><label class="campo inteiro"><span>Produtos usados (ex.: detergente neutro, álcool 70%, hipoclorito)</span><input name="produtos" maxlength="300" value="' + esc(e ? e.produtos : (ultimoProduto(tipo) || '')) + '"></label>' +
      '<label class="campo"><span>Quem fez</span><input name="quem" maxlength="120" value="' + esc(e ? e.quem : (eu().nome || '')) + '"></label>' +
      '<label class="campo"><span>Observação</span><input name="observacao" maxlength="500" value="' + esc(e ? e.observacao : '') + '"></label></div>' +
      '<div class="erro-form" data-erro hidden></div><div class="botoes" style="margin-top:8px"><button class="bt" type="submit">' + (e ? 'Salvar alterações' : 'Registrar limpeza') + '</button></div></form>';
  }
  function ultimoProduto(tipo) { var l = P.lista('limpezas').filter(function (x) { return x.tipo === tipo && x.produtos; }).sort(function (a, b) { return (a.data + a.hora).localeCompare(b.data + b.hora); }).pop(); return l ? l.produtos : ''; }
  function historicoLimpeza() {
    var ls = P.lista('limpezas').sort(function (a, b) { return (b.data + (b.hora || '')).localeCompare(a.data + (a.hora || '')); }).slice(0, 30);
    return '<div class="cartao"><h2>Últimos registros</h2><div class="lista-linhas">' + (ls.length ? ls.map(function (l) {
      var it = itensFeitos(l), ok = it.filter(function (x) { return x.ok; }).length;
      return '<div><span style="flex:1 1 220px;min-width:0"><b>' + P.SEMANA[P.dataDe(l.data).getDay()] + ' ' + P.br(l.data) + (l.hora ? ' · ' + esc(l.hora) : '') + '</b><br><span class="suave pequeno">' + esc(nomeQuem(l)) + ' · ' + ok + ' de ' + it.length + ' itens' + (l.produtos ? ' · ' + esc(l.produtos) : '') + '</span></span>' +
        '<span class="selo ' + (l.tipo === 'Terminal' ? '' : 'selo--cinza') + '">' + esc(l.tipo) + '</span>' +
        (podeMexer(l) ? '<button class="bt bt--link" data-editar-limp="' + esc(l.id) + '">Editar</button><button class="bt bt--link" data-apagar-limp="' + esc(l.id) + '">Apagar</button>' : '') + '</div>';
    }).join('') : '<p class="vazio">Nenhuma limpeza registrada ainda.</p>') + '</div></div>';
  }
  function limpeza() { return '<div class="grade-controle grade-controle--2">' + formLimpeza('Diária') + formLimpeza('Terminal') + '</div>' + historicoLimpeza(); }
  function salvarLimpeza(form) {
    var tipo = form.getAttribute('data-limp'), d = P.dadosForm(form), er = form.querySelector('[data-erro]');
    var marcados = P.$$('[name="item"]', form).map(function (c) { return { item: c.value, ok: c.checked }; });
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data) || d.data > P.hoje()) { er.textContent = 'Confira a data.'; er.hidden = false; return; }
    if (!marcados.some(function (x) { return x.ok; })) { er.textContent = 'Marque o que foi limpo.'; er.hidden = false; return; }
    if (d.quem.length < 2) { er.textContent = 'Escreva quem fez a limpeza.'; er.hidden = false; form.quem.focus(); return; }
    var base = editLimp && editLimp.tipo === tipo ? editLimp : {};
    var item = Object.assign({}, base, { data: d.data, hora: /^\d{2}:\d{2}$/.test(d.hora) ? d.hora : '', tipo: tipo, itens: JSON.stringify(marcados), produtos: d.produtos, quem: d.quem, observacao: d.observacao });
    if (!item.registradoPor) item.registradoPor = eu().email || '';
    if (!item.id) item.id = P.novoId('L');
    editLimp = null;
    P.salvar('limpezas', item);
    P.aviso((tipo === 'Terminal' ? 'Limpeza terminal' : 'Limpeza diária') + ' registrada.');
  }

  // ---------------------------------------------------------------- relatório para imprimir
  function diasDoMes(mes) { var p = mes.split('-'), n = new Date(+p[0], +p[1], 0).getDate(), out = []; for (var i = 1; i <= n; i++) out.push(mes + '-' + P.dois(i)); return out; }
  function nomeMes(mes) { var p = mes.split('-'); return P.MESES[+p[1] - 1] + ' de ' + p[0]; }
  function cabecalho(titulo, sub) {
    var c = cfg();
    return '<header class="rel-cab"><div><b>' + esc(c.nomeClinica || CG.nome || 'Camila Girardi Estética Avançada') + '</b><br><span class="pequeno">' + esc(c.endereco || '') + '</span></div>' +
      '<div style="text-align:right"><span class="pequeno">Responsável técnica: ' + esc(CG.profissional || 'Camila Girardi') + (CG.conselho ? ' · ' + esc(CG.conselho) : '') + '</span></div></header>' +
      '<h2 class="rel-titulo">' + esc(titulo) + '</h2><p class="rel-sub">' + sub + '</p>';
  }
  function assinatura() {
    return '<div class="rel-fecho"><div class="rel-assina"><div><span></span>Responsável técnica: ' + esc(CG.profissional || 'Camila Girardi') + (CG.conselho ? ' — <b style="white-space:nowrap;font-weight:inherit">' + esc(CG.conselho) + '</b>' : '') + '</div><div><span></span>Data: ____/____/________</div></div>' +
      '<p class="rel-rodape">Gerado pelo painel em ' + P.br(P.hoje()) + ' às ' + agoraHora() + '. Guardar assinado junto aos registros da clínica.</p></div>';
  }
  function relGeladeiraMes(mes) {
    var f = faixa(), prov = [];
    var linhas = diasDoMes(mes).map(function (d) {
      var regs = PERIODOS.map(function (p) { return temp(d, p[0]); });
      regs.forEach(function (r) { if (r && (r.providencia || P.temperaturaFora(r))) prov.push(r); });
      if (!regs.some(Boolean) && !aberto(d)) return '<tr class="rel-fechado"><th scope="row">' + d.slice(8) + '</th><td>' + P.SEMANA[P.dataDe(d).getDay()] + '</td><td colspan="13">fechado</td></tr>';
      return '<tr><th scope="row">' + d.slice(8) + '</th><td>' + P.SEMANA[P.dataDe(d).getDay()] + '</td>' + regs.map(function (r) {
        if (!r) return '<td></td><td></td><td></td><td class="rel-fim"></td>';
        var fora = P.temperaturaFora(r), cl = function (v) { var n = Number(v); return fora && (n < f.min || n > f.max) ? ' class="fora"' : ''; };
        return '<td>' + esc(r.hora || '') + '</td><td' + cl(r.minima) + '>' + soNum(r.minima) + '</td><td' + cl(r.maxima) + '>' + soNum(r.maxima) + '</td><td class="rel-fim' + (cl(r.atual) ? ' fora' : '') + '"><b>' + soNum(r.atual) + '</b></td>';
      }).join('') + '<td class="rel-visto"></td></tr>';
    });
    return '<section class="rel-folha">' + cabecalho('Controle de temperatura da geladeira', nomeMes(mes) + ' · faixa permitida: ' + graus(f.min) + ' a ' + graus(f.max) + ' · valores em °C (mínima, máxima e atual do termômetro)') +
      '<div class="tabela" tabindex="0" role="region" aria-label="Temperaturas do mês (arraste para o lado)"><table class="rel-tab"><caption class="visually-hidden">Temperaturas de ' + nomeMes(mes) + '</caption><thead><tr><th rowspan="2" scope="col">Dia</th><th rowspan="2" scope="col">Sem.</th>' +
      PERIODOS.map(function (p) { return '<th colspan="4" scope="colgroup" class="rel-fim">' + p[1] + '</th>'; }).join('') + '<th rowspan="2" scope="col">Visto</th></tr><tr>' +
      PERIODOS.map(function () { return '<th scope="col">Hora</th><th scope="col">Mín.</th><th scope="col">Máx.</th><th scope="col" class="rel-fim">Atual</th>'; }).join('') + '</tr></thead><tbody>' + linhas.join('') + '</tbody></table></div>' +
      '<h3 class="rel-h3">Ocorrências e providências</h3>' + (prov.length ? '<ul class="rel-lista">' + prov.map(function (r) { return '<li><b>' + P.br(r.data) + ' · ' + esc(r.periodo) + (r.hora ? ' ' + esc(r.hora) : '') + '</b>: ' + (P.temperaturaFora(r) ? 'fora da faixa (mín. ' + soNum(r.minima) + ', máx. ' + soNum(r.maxima) + ', atual ' + soNum(r.atual) + '). ' : '') + esc(r.providencia || 'sem providência anotada') + (nomeQuem(r) ? ' — ' + esc(nomeQuem(r)) : '') + '</li>'; }).join('') + '</ul>' : '<p class="pequeno">Nenhuma temperatura fora da faixa no mês.</p>') +
      assinatura() + '</section>';
  }
  function resumoLimp(ls) {
    if (!ls.length) return '';
    return ls.map(function (l) { var it = itensFeitos(l); return esc(l.hora || '') + ' · ' + esc(nomeQuem(l)) + ' · ' + it.filter(function (x) { return x.ok; }).length + '/' + it.length + ' itens'; }).join('<br>');
  }
  function relLimpezaMes(mes) {
    var terms = P.lista('limpezas').filter(function (l) { return l.tipo === 'Terminal' && l.data.slice(0, 7) === mes; }).sort(function (a, b) { return a.data.localeCompare(b.data); });
    var linhas = diasDoMes(mes).map(function (d) {
      var di = limpezasDo(d, 'Diária'), te = limpezasDo(d, 'Terminal');
      if (!di.length && !te.length && !aberto(d)) return '<tr class="rel-fechado"><th scope="row">' + d.slice(8) + '</th><td>' + P.SEMANA[P.dataDe(d).getDay()] + '</td><td colspan="3">fechado</td></tr>';
      return '<tr><th scope="row">' + d.slice(8) + '</th><td>' + P.SEMANA[P.dataDe(d).getDay()] + '</td><td>' + (resumoLimp(di) || '') + '</td><td>' + (resumoLimp(te) || '') + '</td><td class="rel-visto"></td></tr>';
    });
    return '<section class="rel-folha">' + cabecalho('Registro de limpeza da sala', nomeMes(mes) + ' · limpeza diária e limpeza terminal (semanal)') +
      '<div class="tabela" tabindex="0" role="region" aria-label="Limpezas do mês (arraste para o lado)"><table class="rel-tab"><caption class="visually-hidden">Limpezas de ' + nomeMes(mes) + '</caption><thead><tr><th scope="col">Dia</th><th scope="col">Sem.</th><th scope="col">Limpeza diária (hora · quem · itens)</th><th scope="col">Limpeza terminal (hora · quem · itens)</th><th scope="col">Visto</th></tr></thead><tbody>' + linhas.join('') + '</tbody></table></div>' +
      '<h3 class="rel-h3">Limpezas terminais do mês</h3>' + (terms.length ? '<ul class="rel-lista">' + terms.map(linhaTerminal).join('') + '</ul>' : '<p class="pequeno">Nenhuma limpeza terminal registrada no mês.</p>') +
      assinatura() + '</section>';
  }
  function linhaTerminal(l) {
    var it = itensFeitos(l), nao = it.filter(function (x) { return !x.ok; }).map(function (x) { return x.item; });
    return '<li><b>' + P.br(l.data) + (l.hora ? ' às ' + esc(l.hora) : '') + '</b> · ' + esc(nomeQuem(l)) + ' · ' + (it.length - nao.length) + ' de ' + it.length + ' itens' +
      (nao.length ? ' · <b>não feito:</b> ' + esc(nao.join(', ')) : '') + (l.produtos ? ' · produtos: ' + esc(l.produtos) : '') + (l.observacao ? ' · ' + esc(l.observacao) : '') + '</li>';
  }
  function detalheLimpeza(l) {
    var it = itensFeitos(l);
    return '<div class="rel-limp"><b>' + esc(l.tipo === 'Terminal' ? 'Limpeza terminal' : 'Limpeza diária') + ' · ' + P.br(l.data) + (l.hora ? ' às ' + esc(l.hora) : '') + ' · ' + esc(nomeQuem(l)) + '</b>' +
      '<ul class="rel-itens">' + it.map(function (x) { return '<li><span aria-hidden="true">' + (x.ok ? '☑' : '☐') + '</span> ' + esc(x.item) + '<span class="visually-hidden">' + (x.ok ? ': feito' : ': não feito') + '</span></li>'; }).join('') + '</ul>' +
      (l.produtos ? '<p class="pequeno" style="margin:2px 0">Produtos: ' + esc(l.produtos) + '</p>' : '') + (l.observacao ? '<p class="pequeno" style="margin:2px 0">Observação: ' + esc(l.observacao) + '</p>' : '') + '</div>';
  }
  function relDiaHtml(d) {
    var f = faixa(), partes = [];
    var sub = P.SEMANA_LONGA[P.dataDe(d).getDay()] + ', ' + P.br(d) + (aberto(d) ? '' : ' (a clínica não abre neste dia)');
    var corpo = '';
    if (relGel) corpo += '<h3 class="rel-h3">Temperatura da geladeira <span class="pequeno">(faixa permitida: ' + graus(f.min) + ' a ' + graus(f.max) + ')</span></h3>' +
      '<div class="tabela" tabindex="0" role="region" aria-label="Temperaturas do dia (arraste para o lado)"><table class="rel-tab"><caption class="visually-hidden">Temperaturas do dia</caption><thead><tr><th scope="col">Período</th><th scope="col">Hora</th><th scope="col">Mínima</th><th scope="col">Máxima</th><th scope="col">Atual</th><th scope="col">Situação</th><th scope="col">Quem anotou</th><th scope="col">Providência</th></tr></thead><tbody>' +
      PERIODOS.map(function (p) {
        var r = temp(d, p[0]);
        if (!r) return '<tr><th scope="row">' + p[1] + '</th><td colspan="7">não anotado</td></tr>';
        var fora = P.temperaturaFora(r);
        return '<tr><th scope="row">' + p[1] + '</th><td>' + esc(r.hora || '') + '</td><td>' + graus(r.minima) + '</td><td>' + graus(r.maxima) + '</td><td><b>' + graus(r.atual) + '</b></td><td' + (fora ? ' class="fora"' : '') + '>' + (fora ? 'Fora da faixa' : 'Na faixa') + '</td><td>' + esc(nomeQuem(r)) + '</td><td>' + esc(r.providencia || '') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    if (relLimp) { var ls = limpezasDo(d); corpo += '<h3 class="rel-h3">Limpeza da sala</h3>' + (ls.length ? ls.map(detalheLimpeza).join('') : '<p class="pequeno">Nenhuma limpeza registrada neste dia.</p>'); }
    partes.push('<section class="rel-folha">' + cabecalho('Controle diário: geladeira e limpeza', sub) + corpo + assinatura() + '</section>');
    return partes.join('');
  }
  function relatorio() {
    var ctl = '<div class="cartao nao-imprimir"><div class="grade-form" style="align-items:end">' +
      '<div class="campo"><span id="rel-modo">Relatório</span><div class="segmentos" role="group" aria-labelledby="rel-modo">' + [['dia', 'Do dia'], ['mes', 'Do mês']].map(function (m) { return '<button type="button" data-rel-modo="' + m[0] + '" aria-pressed="' + (relModo === m[0]) + '">' + m[1] + '</button>'; }).join('') + '</div></div>' +
      (relModo === 'dia' ? '<label class="campo"><span>Dia</span><input type="date" data-rel-dia value="' + esc(relDia) + '" max="' + P.hoje() + '"></label>' : '<label class="campo"><span>Mês</span><input type="month" data-rel-mes value="' + esc(relMes) + '" max="' + P.hoje().slice(0, 7) + '"></label>') +
      '<fieldset class="campo" style="border:0;padding:0;margin:0"><legend class="pequeno">Incluir</legend><div class="filtros"><label class="marcar"><input type="checkbox" data-rel-gel' + (relGel ? ' checked' : '') + '><span>Geladeira</span></label><label class="marcar"><input type="checkbox" data-rel-limp' + (relLimp ? ' checked' : '') + '><span>Limpeza</span></label></div></fieldset>' +
      '</div><div class="botoes" style="margin-top:10px"><button type="button" class="bt" data-imprimir' + (relGel || relLimp ? '' : ' disabled') + '>Imprimir / salvar PDF</button></div>' +
      '<p class="pequeno suave" style="margin:8px 0 0">Imprima, assine e guarde. ' + (relModo === 'mes' ? 'O do mês sai em uma folha para a geladeira e outra para a limpeza, com uma coluna “Visto” para rubricar.' : 'O do dia junta a geladeira e a limpeza numa folha só.') + '</p></div>';
    var doc = !relGel && !relLimp ? '<p class="vazio">Escolha o que incluir.</p>' : relModo === 'dia' ? relDiaHtml(relDia) : (relGel ? relGeladeiraMes(relMes) : '') + (relLimp ? relLimpezaMes(relMes) : '');
    return ctl + '<article class="cartao documento relatorio-controle">' + doc + '</article>';
  }

  // ---------------------------------------------------------------- tela
  function desenhar() {
    area.innerHTML = '<div class="cabeca"><h1>Geladeira e limpeza</h1></div>' +
      '<div class="abas nao-imprimir" role="tablist" aria-label="Partes">' + ABAS.map(function (a) { return '<button type="button" role="tab" data-aba="' + a[0] + '" aria-selected="' + (aba === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' +
      (aba === 'geladeira' ? geladeira() : aba === 'limpeza' ? limpeza() : relatorio());
  }
  function ligar() {
    area.addEventListener('submit', function (e) {
      e.preventDefault();
      if (e.target.hasAttribute('data-temp')) salvarTemp(e.target);
      else if (e.target.hasAttribute('data-limp')) salvarLimpeza(e.target);
    });
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-aba')) { aba = b.getAttribute('data-aba'); editLimp = null; if (aba === 'geladeira') dia = P.hoje(); history.replaceState(null, '', '#controles/' + aba); desenhar(); }
      else if (b.hasAttribute('data-andar')) { dia = P.somarDias(dia, Number(b.getAttribute('data-andar'))); if (dia > P.hoje()) dia = P.hoje(); history.replaceState(null, '', '#controles/geladeira/' + dia); desenhar(); }
      else if (b.hasAttribute('data-apagar-temp')) { var r = temp(dia, b.getAttribute('data-apagar-temp')); if (r) P.comDesfazer(r.periodo + ': anotação apagada.', 'temperaturas', [{ antes: r, depois: Object.assign({}, r, { deletedAt: Date.now() }) }]); }
      else if (b.hasAttribute('data-todos')) { var cs = P.$$('[name="item"]', b.closest('form')), todos = cs.every(function (c) { return c.checked; }); cs.forEach(function (c) { c.checked = !todos; }); }
      else if (b.hasAttribute('data-editar-limp')) { editLimp = P.item('limpezas', b.getAttribute('data-editar-limp')); desenhar(); var f = area.querySelector('[data-limp="' + editLimp.tipo + '"]'); if (f) { f.scrollIntoView({ block: 'start' }); f.querySelector('input').focus(); } }
      else if (b.hasAttribute('data-cancelar-edicao')) { editLimp = null; desenhar(); }
      else if (b.hasAttribute('data-apagar-limp')) { var l = P.item('limpezas', b.getAttribute('data-apagar-limp')); if (l) P.comDesfazer('Limpeza apagada.', 'limpezas', [{ antes: l, depois: Object.assign({}, l, { deletedAt: Date.now() }) }]); }
      else if (b.hasAttribute('data-rel-modo')) { relModo = b.getAttribute('data-rel-modo'); desenhar(); }
      else if (b.hasAttribute('data-imprimir')) window.print();
    });
    area.addEventListener('change', function (e) {
      var t = e.target;
      if (t.hasAttribute('data-dia') && /^\d{4}-\d{2}-\d{2}$/.test(t.value)) { dia = t.value > P.hoje() ? P.hoje() : t.value; history.replaceState(null, '', '#controles/geladeira/' + dia); desenhar(); }
      else if (t.hasAttribute('data-rel-dia') && t.value) { relDia = t.value; desenhar(); }
      else if (t.hasAttribute('data-rel-mes') && /^\d{4}-\d{2}$/.test(t.value)) { relMes = t.value; desenhar(); }
      else if (t.hasAttribute('data-rel-gel')) { relGel = t.checked; desenhar(); }
      else if (t.hasAttribute('data-rel-limp')) { relLimp = t.checked; desenhar(); }
    });
  }
  // não redesenha enquanto se digita num formulário (a sincronização chega no meio)
  function digitando() { var a = document.activeElement; return a && area && area.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a.type !== 'checkbox' && a.type !== 'date' && a.type !== 'month'; }
  P.registrar('controles', {
    titulo: 'Geladeira e limpeza', parceira: true,
    mostrar: function (el, args) {
      aba = ABAS.some(function (a) { return a[0] === args[0]; }) ? args[0] : 'geladeira';
      dia = aba === 'geladeira' && /^\d{4}-\d{2}-\d{2}$/.test(args[1] || '') && args[1] <= P.hoje() ? args[1] : P.hoje();
      relDia = relDia || P.hoje(); relMes = relMes || P.hoje().slice(0, 7);
      if (aba === 'relatorio' && /^\d{4}-\d{2}(-\d{2})?$/.test(args[1] || '')) { if (args[1].length === 7) { relModo = 'mes'; relMes = args[1]; } else { relModo = 'dia'; relDia = args[1]; } }
      editLimp = null;
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar();
    },
    atualizar: function () { if (!digitando()) desenhar(); },
  });
})();
