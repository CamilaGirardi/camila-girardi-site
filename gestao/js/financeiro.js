// Financeiro: lucro do dia, da semana e do mês (com a divisão poupança/conta), lançamentos, a receber, a pagar,
// fluxo de caixa, por cliente e categorias.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, aba = 'resultado', mes = null, per = 'dia', ref = null, cxDia = null;
  var ABAS = [['resultado', 'Lucro e divisão'], ['caixa', 'Caixa do dia'], ['lancamentos', 'Lançamentos'], ['receber', 'A receber'], ['pagar', 'A pagar'], ['fluxo', 'Fluxo de caixa'], ['clientes', 'Por cliente'], ['categorias', 'Categorias']];
  var CAT = P.CATEGORIAS;
  // custo = o que o atendimento consome; destino = para onde vai o lucro (não diminui o lucro)
  var CUSTOS = ['produtos e insumos', 'repasse parceira', 'comissoes', 'insumos', 'produtos'];
  var POUPANCA = 'Poupança (reserva)', PCT_POUPANCA = 50;
  function chaveCat(f) { return P.normal(f.categoria || ''); }
  function ehPoupanca(f) { return chaveCat(f).indexOf('poupanca') === 0; }
  function ehDestino(f) { return ehPoupanca(f) || chaveCat(f) === 'retirada da dona'; }
  function ehCusto(f) { return CUSTOS.indexOf(chaveCat(f)) >= 0; }
  var FORMAS = ['Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito', 'Cartão de crédito parcelado', 'Transferência', 'Boleto'];

  function num(s) { s = String(s || '').trim(); if (!s) return NaN; return Number(s.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); }
  function soma(l) { return l.reduce(function (s, f) { return s + Number(f.valor || 0); }, 0); }
  function quando(f) { return f.status === 'Pago' ? (f.pagoEm || f.data) : (f.vencimento || f.data); }
  function todos() { return P.lista('financeiro'); }
  function doMes(l) { return l.filter(function (f) { return String(quando(f)).slice(0, 7) === mes; }); }
  function situacao(f) {
    if (f.status === 'Pago') return '<span class="selo selo--verde">' + (f.tipo === 'Entrada' ? 'Recebido' : 'Pago') + '</span>';
    var v = P.vencido(f);
    return '<button type="button" class="selo selo--' + (v ? 'vermelho' : 'amarelo') + '" data-baixa="' + esc(f.id) + '" aria-label="' + (v ? 'Vencido' : f.tipo === 'Entrada' ? 'A receber' : 'A pagar') + ': marcar como ' + (f.tipo === 'Entrada' ? 'recebido' : 'pago') + '">' + (v ? 'Vencido' : f.tipo === 'Entrada' ? 'A receber' : 'A pagar') + '</button>';
  }
  function tabela(l, vazio) {
    if (!l.length) return '<div class="cartao"><p class="vazio">' + vazio + '</p></div>';
    return '<div class="cartao tabela" tabindex="0" role="region" aria-label="Tabela (arraste para o lado)"><table><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Cliente</th><th>Forma</th><th>Situação</th><th class="valor">Valor</th></tr></thead><tbody>' +
      l.map(function (f) {
        return '<tr class="clicavel" data-editar="' + esc(f.id) + '"><td>' + P.br(quando(f)) + '</td><td><button type="button" class="bt bt--link" style="padding:0;text-align:left;white-space:normal" data-editar="' + esc(f.id) + '">' + esc(f.descricao) + '</button>' + (f.parcela ? ' <span class="suave pequeno">' + esc(f.parcela) + '</span>' : '') + '</td><td>' + esc(f.categoria || '') + '</td><td>' + esc(P.nomeCliente(f.clienteId)) + '</td><td>' + esc(f.forma || '') + '</td><td>' + situacao(f) + '</td>' +
          '<td class="valor ' + (f.tipo === 'Entrada' ? 'entrada' : 'saida') + '">' + (f.tipo === 'Entrada' ? '+ ' : '− ') + P.moeda(f.valor) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function ordenar(l, desc) { return l.sort(function (a, b) { var x = String(quando(a)).localeCompare(String(quando(b))); return desc ? -x : x; }); }
  function barras(itens) {
    var max = Math.max.apply(null, itens.map(function (x) { return Math.abs(x[1]); }).concat([1]));
    return '<div class="barras">' + itens.map(function (x) { return '<div class="b"><span>' + esc(x[0]) + '</span><span class="trilho"><i style="width:' + Math.round(Math.abs(x[1]) / max * 100) + '%;' + (x[2] ? 'background:' + x[2] : '') + '"></i></span><b>' + P.moeda(x[1]) + '</b></div>'; }).join('') + '</div>';
  }
  // ------------------------------------------------------------ lucro e divisão (dia, semana, mês)
  function inicioSemana(s) { var d = P.dataDe(s), dia = d.getDay(); return P.somarDias(s, dia === 0 ? -6 : 1 - dia); }
  function faixa() {
    if (per === 'dia') return [ref, ref];
    if (per === 'semana') { var i = inicioSemana(ref); return [i, P.somarDias(i, 6)]; }
    var m = ref.slice(0, 7), ult = new Date(+m.slice(0, 4), +m.slice(5), 0).getDate();
    return [m + '-01', m + '-' + P.dois(ult)];
  }
  function nomeFaixa() {
    var f = faixa(), d = P.dataDe(ref);
    if (per === 'dia') return P.SEMANA_LONGA[d.getDay()] + ', ' + P.br(ref);
    if (per === 'semana') return P.brCurta(f[0]) + ' a ' + P.brCurta(f[1]);
    return P.MESES[d.getMonth()] + ' de ' + d.getFullYear();
  }
  // conta o que já foi recebido/pago, pela data do pagamento
  function calcular(ini, fim, l) {
    var r = { entradas: 0, custos: 0, despesas: 0, taxas: 0, guardado: 0, retirado: 0, n: 0, catCusto: {}, catDesp: {}, catEnt: {} };
    l.forEach(function (f) {
      if (f.status !== 'Pago') return;
      var d = String(quando(f)).slice(0, 10); if (d < ini || d > fim) return;
      var v = Number(f.valor || 0), k = f.categoria || (f.tipo === 'Entrada' ? 'Outras entradas' : 'Outras saídas'); r.n++;
      if (f.tipo === 'Entrada') {
        r.entradas += v; r.catEnt[k] = (r.catEnt[k] || 0) + v;
        var tx = P.taxaDe(f); if (tx) { r.taxas += tx; r.custos += tx; r.catCusto['Taxas da maquininha'] = (r.catCusto['Taxas da maquininha'] || 0) + tx; }
      }
      else if (ehPoupanca(f)) r.guardado += v;
      else if (ehDestino(f)) r.retirado += v;
      else if (ehCusto(f)) { r.custos += v; r.catCusto[k] = (r.catCusto[k] || 0) + v; }
      else { r.despesas += v; r.catDesp[k] = (r.catDesp[k] || 0) + v; }
    });
    r.custos = Math.round(r.custos * 100) / 100; r.taxas = Math.round(r.taxas * 100) / 100;
    r.lucro = Math.round((r.entradas - r.custos - r.despesas) * 100) / 100;
    var base = Math.max(r.lucro, 0);
    r.poupanca = Math.round(base * PCT_POUPANCA) / 100;
    r.conta = Math.round((base - r.poupanca) * 100) / 100;
    r.falta = Math.max(Math.round((r.poupanca - r.guardado) * 100) / 100, 0);
    r.margem = r.entradas > 0 ? Math.round(r.lucro / r.entradas * 100) : null;
    return r;
  }
  P.lucroPeriodo = function (ini, fim) { return calcular(ini, fim || ini, todos()); };
  function linhasPeriodo() {
    var f = faixa(), out = [];
    if (per === 'semana') for (var i = 0; i < 7; i++) { var d = P.somarDias(f[0], i); out.push([P.SEMANA[P.dataDe(d).getDay()] + ' ' + P.brCurta(d), d, d]); }
    else if (per === 'mes') {
      for (var s = inicioSemana(f[0]); s <= f[1]; s = P.somarDias(s, 7)) {
        var a = s < f[0] ? f[0] : s, b = P.somarDias(s, 6) > f[1] ? f[1] : P.somarDias(s, 6);
        out.push(['Semana ' + P.brCurta(a) + ' a ' + P.brCurta(b), a, b]);
      }
    }
    return out;
  }
  function listaCat(o, cls) {
    var k = Object.keys(o).sort(function (a, b) { return o[b] - o[a]; });
    return k.length ? '<div class="lista-linhas">' + k.map(function (x) { return '<div><span style="flex:1">' + esc(x) + '</span><b class="' + cls + '">' + P.moeda(o[x]) + '</b></div>'; }).join('') + '</div>' : '<p class="vazio pequeno">Nada no período.</p>';
  }
  function resultado() {
    var f = faixa(), l = todos(), r = calcular(f[0], f[1], l), sobra = r.lucro >= 0;
    var nav = '<div class="cabeca"><div class="acoes" style="align-items:center"><button class="bt bt--contorno bt--pequeno" data-per-nav="-1" aria-label="Período anterior">‹</button><button class="bt bt--contorno bt--pequeno" data-per-nav="0">Hoje</button><button class="bt bt--contorno bt--pequeno" data-per-nav="1" aria-label="Próximo período">›</button><h2 style="font-size:1.1rem;margin-left:6px" aria-live="polite">' + nomeFaixa() + '</h2></div>' +
      '<div class="segmentos" role="group" aria-label="Período">' + [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']].map(function (v) { return '<button type="button" data-per="' + v[0] + '" aria-pressed="' + (per === v[0]) + '">' + v[1] + '</button>'; }).join('') + '</div></div>';
    var numeros = '<div class="numeros">' +
      '<div class="cartao numero verde"><span>Entradas</span><strong data-r="entradas">' + P.moeda(r.entradas) + '</strong></div>' +
      '<div class="cartao numero vermelho"><span>Custos (insumos, repasses, taxas)</span><strong data-r="custos">' + P.moeda(r.custos) + '</strong></div>' +
      '<div class="cartao numero vermelho"><span>Despesas (aluguel, contas…)</span><strong data-r="despesas">' + P.moeda(r.despesas) + '</strong></div>' +
      '<div class="cartao numero ' + (sobra ? 'verde' : 'vermelho') + '"><span>' + (sobra ? 'Lucro' : 'Prejuízo') + (r.margem != null ? ' · margem ' + r.margem + '%' : '') + '</span><strong data-r="lucro">' + P.moeda(r.lucro) + '</strong></div></div>';
    var divisao = '<div class="cartao divisao"><h2>Divisão do lucro</h2>' + (r.lucro > 0 ?
      '<div class="blocos">' +
        '<div class="bloco"><span>' + PCT_POUPANCA + '% para a poupança</span><strong data-r="poupanca">' + P.moeda(r.poupanca) + '</strong></div>' +
        '<div class="bloco"><span>' + (100 - PCT_POUPANCA) + '% fica na conta</span><strong data-r="conta">' + P.moeda(r.conta) + '</strong></div>' +
        '<div class="bloco"><span>Já guardado na poupança</span><strong data-r="guardado">' + P.moeda(r.guardado) + '</strong></div>' +
        '<div class="bloco"><span>Falta guardar</span><strong data-r="falta" class="' + (r.falta > 0 ? 'saida' : 'entrada') + '">' + P.moeda(r.falta) + '</strong></div>' +
      '</div>' +
      (r.falta > 0 ? '<div class="botoes" style="justify-content:flex-start"><button type="button" class="bt" data-guardar="' + r.falta + '">Registrar que guardei ' + P.moeda(r.falta) + '</button></div>' : '<p class="aviso-info" style="margin:0">A parte da poupança deste período já foi guardada.</p>')
      : '<p class="vazio" style="margin:0">' + (r.n ? 'Sem lucro neste período, então não há o que dividir.' : 'Nada recebido ou pago neste período.') + '</p>' + (r.guardado ? '<p class="pequeno suave" style="margin:0">Guardado na poupança no período: ' + P.moeda(r.guardado) + '.</p>' : '')) +
      (r.retirado ? '<p class="pequeno suave" style="margin:0">Retirada da dona no período: ' + P.moeda(r.retirado) + ' (não entra como custo).</p>' : '') +
      '</div>';
    var lp = linhasPeriodo(), tab = '';
    if (lp.length) {
      var tot = { e: 0, c: 0, d: 0 };
      tab = '<div class="cartao tabela" tabindex="0" role="region" aria-label="' + (per === 'semana' ? 'Dia a dia' : 'Semana a semana') + ' (arraste para o lado)"><h2 style="margin-bottom:8px">' + (per === 'semana' ? 'Dia a dia' : 'Semana a semana') + '</h2><table><thead><tr><th>' + (per === 'semana' ? 'Dia' : 'Semana') + '</th><th class="valor">Entradas</th><th class="valor">Custos + despesas</th><th class="valor">Lucro</th><th class="valor">Poupança ' + PCT_POUPANCA + '%</th><th class="valor">Conta ' + (100 - PCT_POUPANCA) + '%</th></tr></thead><tbody>' +
        lp.map(function (x) {
          var q = calcular(x[1], x[2], l); tot.e += q.entradas; tot.c += q.custos + q.despesas;
          return '<tr class="clicavel" data-ir-dia="' + x[1] + '" data-ir-per="' + (per === 'semana' ? 'dia' : 'semana') + '"><td><button type="button" class="bt bt--link" style="padding:0" data-ir-dia="' + x[1] + '" data-ir-per="' + (per === 'semana' ? 'dia' : 'semana') + '">' + esc(x[0]) + '</button></td><td class="valor entrada">' + P.moeda(q.entradas) + '</td><td class="valor saida">' + P.moeda(q.custos + q.despesas) + '</td>' +
            '<td class="valor ' + (q.lucro >= 0 ? 'entrada' : 'saida') + '">' + P.moeda(q.lucro) + '</td><td class="valor">' + (q.lucro > 0 ? P.moeda(q.poupanca) : '—') + '</td><td class="valor">' + (q.lucro > 0 ? P.moeda(q.conta) : '—') + '</td></tr>';
        }).join('') + '</tbody><tfoot><tr><th>Total</th><th class="valor entrada">' + P.moeda(tot.e) + '</th><th class="valor saida">' + P.moeda(tot.c) + '</th><th class="valor">' + P.moeda(r.lucro) + '</th><th class="valor">' + (r.lucro > 0 ? P.moeda(r.poupanca) : '—') + '</th><th class="valor">' + (r.lucro > 0 ? P.moeda(r.conta) : '—') + '</th></tr></tfoot></table>' +
        (per === 'mes' ? '<p class="pequeno suave" style="margin:8px 0 0">A divisão de cada semana é só referência: o que vale é a divisão do mês inteiro, porque uma semana pode cobrir o prejuízo de outra.</p>' : '') + '</div>';
    } else {
      var movs = ordenar(l.filter(function (x) { return x.status === 'Pago' && String(quando(x)).slice(0, 10) === ref; }), true);
      tab = '<h2 style="margin:4px 0 8px">Movimento do dia</h2>' + tabela(movs, 'Nada recebido ou pago neste dia.');
    }
    var cats = '<div class="colunas"><div class="cartao"><h2>Entradas por categoria</h2>' + listaCat(r.catEnt, 'entrada') + '</div>' +
      '<div class="cartao"><h2>Custos</h2>' + listaCat(r.catCusto, 'saida') + '</div>' +
      '<div class="cartao"><h2>Despesas</h2>' + listaCat(r.catDesp, 'saida') + '</div></div>';
    return nav + numeros + '<div class="colunas"><div class="larga">' + divisao + '</div><div class="estreita"><div class="cartao"><h2>Como é calculado</h2><p class="pequeno" style="margin:0">Lucro = entradas − custos − despesas, contando só o que já foi recebido ou pago, pela data do pagamento.</p><p class="pequeno" style="margin:0"><b>Custos:</b> Produtos e insumos, Repasse parceira, Comissões e as taxas da maquininha (Configurações › Despesas e taxas). <b>Despesas:</b> as outras saídas.</p><p class="pequeno" style="margin:0">Poupança e Retirada da dona são destino do lucro: não diminuem o lucro.</p></div></div></div>' +
      tab + cats;
  }
  // registrar a ida para a poupança: uma saída paga na categoria Poupança (reserva)
  function guardar(valor) {
    var f = faixa(), h = P.hoje(), d = f[1] < h ? f[1] : h < f[0] ? f[0] : h;
    var j = P.janela({ titulo: 'Guardar na poupança', estreita: true, html: '<form class="grade-form" novalidate>' +
      '<p class="inteiro" style="margin:0">Registra a transferência da conta para a poupança (' + esc(nomeFaixa()) + '). Ela aparece como saída na categoria “' + POUPANCA + '” e não diminui o lucro.</p>' +
      '<label class="campo"><span>Valor (R$)</span><input name="valor" required inputmode="decimal" value="' + esc(String(valor.toFixed(2)).replace('.', ',')) + '"></label>' +
      '<label class="campo"><span>Data</span><input name="data" type="date" required value="' + d + '"></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div>' +
      '<div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Registrar</button></div></form>' });
    var form = j.el.querySelector('form');
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = num(form.valor.value), dt = form.data.value, erro = j.el.querySelector('[data-erro]');
      if (!(v > 0)) { erro.textContent = 'Informe um valor maior que zero.'; erro.hidden = false; form.valor.focus(); return; }
      if (!dt) { erro.textContent = 'Informe a data.'; erro.hidden = false; return; }
      j.fechar();
      P.comDesfazer('Guardado na poupança: ' + P.moeda(v) + '.', 'financeiro', [{ antes: null, depois: { tipo: 'Saída', descricao: 'Transferência para a poupança (' + nomeFaixa() + ')', categoria: POUPANCA, valor: Math.round(v * 100) / 100, data: dt, vencimento: dt, pagoEm: dt, status: 'Pago', forma: 'Transferência' } }]);
    });
  }

  // ------------------------------------------------------------ caixa do dia: o que entrou e saiu por forma de pagamento
  function idForma(fo) { return 'cx-' + P.normal(fo).replace(/[^a-z0-9]+/g, '-'); }
  function caixaDia() {
    var d = cxDia, movs = todos().filter(function (f) { return f.status === 'Pago' && String(quando(f)).slice(0, 10) === d; });
    var formas = FORMAS.slice(), por = {};
    movs.forEach(function (f) { var fo = f.forma || 'Sem forma'; if (formas.indexOf(fo) < 0) formas.push(fo); });
    formas.forEach(function (fo) { por[fo] = { e: 0, s: 0, t: 0 }; });
    movs.forEach(function (f) { var p = por[f.forma || 'Sem forma'], v = Number(f.valor || 0); if (f.tipo === 'Entrada') { p.e += v; p.t += P.taxaDe(f); } else p.s += v; });
    var usadas = formas.filter(function (fo) { return por[fo].e || por[fo].s || fo === 'Dinheiro'; });
    var fech = P.item('caixa', d), contado = {};
    try { contado = fech ? JSON.parse(fech.contado || '{}') : {}; } catch (e) { contado = {}; }
    var tot = { e: 0, s: 0, t: 0 };
    var linhas = usadas.map(function (fo) {
      var p = por[fo], liq = Math.round((p.e - p.t - p.s) * 100) / 100; tot.e += p.e; tot.s += p.s; tot.t += p.t;
      return '<tr><td>' + esc(fo) + '</td><td class="valor entrada">' + P.moeda(p.e) + '</td><td class="valor saida">' + P.moeda(p.s) + '</td><td class="valor saida">' + (p.t ? P.moeda(p.t) : '—') + '</td><td class="valor"><b data-cx-liq="' + esc(fo) + '">' + P.moeda(liq) + '</b></td>' +
        '<td><label class="visually-hidden" for="' + idForma(fo) + '">Conferido em ' + esc(fo) + '</label><input id="' + idForma(fo) + '" style="max-width:120px" data-contado="' + esc(fo) + '" data-esperado="' + liq + '" inputmode="decimal" placeholder="' + esc(liq.toFixed(2).replace('.', ',')) + '" value="' + esc(contado[fo] != null ? String(contado[fo]).replace('.', ',') : '') + '"' + (fech ? ' disabled' : '') + '></td></tr>';
    }).join('');
    var dd = P.dataDe(d);
    return '<div class="cabeca"><div class="acoes" style="align-items:center"><button class="bt bt--contorno bt--pequeno" data-cx-nav="-1" aria-label="Dia anterior">‹</button><button class="bt bt--contorno bt--pequeno" data-cx-nav="0">Hoje</button><button class="bt bt--contorno bt--pequeno" data-cx-nav="1" aria-label="Próximo dia">›</button><h2 style="font-size:1.1rem;margin-left:6px" aria-live="polite">' + P.SEMANA_LONGA[dd.getDay()] + ', ' + P.br(d) + '</h2></div>' +
      (fech ? '<span class="selo selo--verde" data-caixa-fechado>Caixa fechado · ' + (Number(fech.diferenca) ? 'diferença ' + P.moeda(fech.diferenca) : 'sem diferença') + '</span>' : '') + '</div>' +
      '<div class="cartao tabela" tabindex="0" role="region" aria-label="Caixa do dia por forma de pagamento (arraste para o lado)"><table><thead><tr><th>Forma</th><th class="valor">Entrou</th><th class="valor">Saiu</th><th class="valor">Taxa</th><th class="valor">Esperado</th><th>Conferido</th></tr></thead><tbody>' + linhas + '</tbody>' +
      '<tfoot><tr><th>Total</th><th class="valor entrada">' + P.moeda(tot.e) + '</th><th class="valor saida">' + P.moeda(tot.s) + '</th><th class="valor">' + P.moeda(tot.t) + '</th><th class="valor" data-cx-esperado>' + P.moeda(tot.e - tot.t - tot.s) + '</th><th></th></tr></tfoot></table></div>' +
      '<div class="cartao"><p class="pequeno suave" style="margin:0">Confira cada forma com o extrato do banco, a maquininha e a gaveta. “Esperado” já desconta a taxa da maquininha. Deixe em branco o que bateu certinho.</p>' +
      (fech ? '<p style="margin:8px 0 0">Fechado por ' + esc(fech.quem || '') + (fech.observacao ? ' · ' + esc(fech.observacao) : '') + '.</p>' + (P.admin() ? '<div class="botoes" style="justify-content:flex-start"><button type="button" class="bt bt--link" data-cx-reabrir>Reabrir o caixa</button></div>' : '') :
        '<label class="campo" style="margin-top:8px"><span>Observação (opcional)</span><input data-cx-obs maxlength="300"></label><div class="botoes" style="justify-content:flex-start;margin-top:8px"><button type="button" class="bt" data-cx-fechar>Fechar o caixa do dia</button></div>') + '</div>' +
      '<h2 style="margin:4px 0 8px">Lançamentos do dia</h2>' + tabela(ordenar(movs, true), 'Nada recebido ou pago neste dia.');
  }
  function fecharCaixa() {
    var cont = {}, dif = 0;
    P.$$('[data-contado]', area).forEach(function (i) {
      var esp = Number(i.getAttribute('data-esperado')), v = i.value.trim(), n = v ? num(v) : esp;
      if (!isFinite(n)) n = esp;
      if (v) cont[i.getAttribute('data-contado')] = Math.round(n * 100) / 100;
      dif += n - esp;
    });
    dif = Math.round(dif * 100) / 100;
    var obs = ((area.querySelector('[data-cx-obs]') || {}).value || '').trim(), s = P.sessao() || {}, dia = cxDia;
    var gravar = function () {
      P.salvar('caixa', { id: dia, restaurar: true, data: dia, contado: JSON.stringify(cont), diferenca: dif, quem: s.nome || s.email || '', observacao: obs });
      P.aviso('Caixa de ' + P.br(dia) + ' fechado' + (dif ? ' com diferença de ' + P.moeda(dif) : ', sem diferença') + '.');
    };
    if (dif) P.confirmar('Diferença no caixa', 'O conferido ficou ' + P.moeda(Math.abs(dif)) + (dif > 0 ? ' acima' : ' abaixo') + ' do esperado. Fechar assim mesmo?', 'Fechar assim mesmo').then(function (sim) { if (sim) gravar(); });
    else gravar();
  }

  function corpo() {
    var l = todos(), m = doMes(l);
    if (aba === 'resultado') return resultado();
    if (aba === 'caixa') return caixaDia();
    if (aba === 'lancamentos') return tabela(ordenar(m, true), 'Nenhum lançamento em ' + nomeMes() + '.');
    if (aba === 'receber' || aba === 'pagar') {
      var t = aba === 'receber' ? 'Entrada' : 'Saída';
      return tabela(ordenar(l.filter(function (f) { return f.tipo === t && f.status === 'Pendente'; })), aba === 'receber' ? 'Nada a receber.' : 'Nada a pagar.');
    }
    if (aba === 'fluxo') {
      var meses = []; for (var i = -5; i <= 0; i++) meses.push(P.somarMeses(mes + '-01', i).slice(0, 7));
      var pagos = l.filter(function (f) { return f.status === 'Pago'; });
      var h = P.hoje(), prox = l.filter(function (f) { return f.status === 'Pendente' && quando(f) <= P.somarDias(h, 30); });
      return '<div class="colunas"><div class="cartao larga"><h2 style="margin-bottom:12px">Últimos 6 meses (o que entrou e saiu de fato)</h2>' + meses.map(function (mm) {
        var e = soma(pagos.filter(function (f) { return f.tipo === 'Entrada' && String(quando(f)).slice(0, 7) === mm; })), s = soma(pagos.filter(function (f) { return f.tipo === 'Saída' && String(quando(f)).slice(0, 7) === mm; }));
        return '<h3 class="pequeno" style="margin:12px 0 6px">' + P.MESES[+mm.slice(5) - 1] + ' ' + mm.slice(0, 4) + ' · saldo <span class="' + (e - s >= 0 ? 'entrada' : 'saida') + '">' + P.moeda(e - s) + '</span></h3>' + barras([['Entradas', e, 'var(--sucesso)'], ['Saídas', s, 'var(--erro)']]);
      }).join('') + '</div><div class="cartao estreita"><h2>Próximos 30 dias</h2><div class="blocos">' +
        '<div class="bloco"><span>Previsto entrar</span><strong class="entrada">' + P.moeda(soma(prox.filter(function (f) { return f.tipo === 'Entrada'; }))) + '</strong></div>' +
        '<div class="bloco"><span>Previsto sair</span><strong class="saida">' + P.moeda(soma(prox.filter(function (f) { return f.tipo === 'Saída'; }))) + '</strong></div></div>' +
        '<p class="suave pequeno" style="margin:0">Inclui contas vencidas que ainda não foram baixadas.</p></div></div>';
    }
    if (aba === 'clientes') {
      var por = {};
      l.filter(function (f) { return f.tipo === 'Entrada' && f.clienteId; }).forEach(function (f) { var p = por[f.clienteId] = por[f.clienteId] || { pago: 0, aberto: 0, n: 0 }; p[f.status === 'Pago' ? 'pago' : 'aberto'] += Number(f.valor || 0); p.n++; });
      var ids = Object.keys(por).sort(function (a, b) { return por[b].pago - por[a].pago; });
      return ids.length ? '<div class="cartao tabela" tabindex="0" role="region" aria-label="Tabela (arraste para o lado)"><table><thead><tr><th>Cliente</th><th>Lançamentos</th><th class="valor">Pago</th><th class="valor">Em aberto</th></tr></thead><tbody>' + ids.map(function (id) {
        return '<tr><td><a href="#clientes/' + encodeURIComponent(id) + '">' + esc(P.nomeCliente(id) || '(cadastro excluído)') + '</a></td><td>' + por[id].n + '</td><td class="valor entrada">' + P.moeda(por[id].pago) + '</td><td class="valor">' + P.moeda(por[id].aberto) + '</td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="cartao"><p class="vazio">Nenhuma entrada ligada a cliente ainda.</p></div>';
    }
    // categorias do mês
    var cats = function (t) { var o = {}; m.filter(function (f) { return f.tipo === t; }).forEach(function (f) { var k = f.categoria || 'Sem categoria'; o[k] = (o[k] || 0) + Number(f.valor || 0); }); return Object.keys(o).sort(function (a, b) { return o[b] - o[a]; }).map(function (k) { return [k, o[k]]; }); };
    var ce = cats('Entrada'), cs = cats('Saída');
    return '<div class="colunas"><div class="cartao larga"><h2 style="margin-bottom:12px">Entradas de ' + nomeMes() + '</h2>' + (ce.length ? barras(ce.map(function (x) { return x.concat(['var(--sucesso)']); })) : '<p class="vazio">Nenhuma.</p>') + '</div>' +
      '<div class="cartao larga"><h2 style="margin-bottom:12px">Saídas de ' + nomeMes() + '</h2>' + (cs.length ? barras(cs.map(function (x) { return x.concat(['var(--erro)']); })) : '<p class="vazio">Nenhuma.</p>') + '</div></div>';
  }
  function nomeMes() { return P.MESES[+mes.slice(5) - 1] + ' de ' + mes.slice(0, 4); }
  function desenhar() {
    var m = doMes(todos()), pagos = m.filter(function (f) { return f.status === 'Pago'; });
    var ent = soma(pagos.filter(function (f) { return f.tipo === 'Entrada'; })), sai = soma(pagos.filter(function (f) { return f.tipo === 'Saída'; }));
    var venc = todos().filter(function (f) { return f.tipo === 'Entrada' && P.vencido(f); });
    var res = aba === 'resultado' || aba === 'caixa';
    var fixas = P.despesasFixas ? P.despesasFixas() : [];
    area.innerHTML = '<div class="cabeca"><h1>Financeiro</h1><div class="acoes">' + (fixas.length ? '<button class="bt bt--contorno" data-fixas>Despesas fixas do mês</button>' : '') + '<button class="bt bt--verde" data-novo="Entrada">+ Entrada</button><button class="bt bt--vermelho" data-novo="Saída">+ Saída</button></div></div>' +
      (res ? '' : '<div class="cabeca"><div class="acoes" style="align-items:center"><button class="bt bt--contorno bt--pequeno" data-mes="-1" aria-label="Mês anterior">‹</button><h2 style="font-size:1.1rem;min-width:150px;text-align:center" aria-live="polite">' + nomeMes() + '</h2><button class="bt bt--contorno bt--pequeno" data-mes="1" aria-label="Próximo mês">›</button></div></div>' +
      '<div class="numeros">' +
        '<div class="cartao numero verde"><span>Recebido no mês</span><strong>' + P.moeda(ent) + '</strong></div>' +
        '<div class="cartao numero vermelho"><span>Pago no mês</span><strong>' + P.moeda(sai) + '</strong></div>' +
        '<div class="cartao numero"><span>Saldo do mês</span><strong>' + P.moeda(ent - sai) + '</strong></div>' +
        '<div class="cartao numero' + (venc.length ? ' vermelho' : '') + '"><span>Vencido a receber</span><strong>' + P.moeda(soma(venc)) + '</strong></div>' +
      '</div>') +
      '<div class="abas" role="tablist" aria-label="Visões do financeiro">' + ABAS.map(function (a) { return '<button type="button" role="tab" data-aba="' + a[0] + '" aria-selected="' + (aba === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' +
      '<div role="tabpanel">' + corpo() + '</div>';
  }

  // baixa: escolher a data em que o dinheiro entrou/saiu
  P.baixa = function (id) { baixa(id); };
  function baixa(id) {
    var f = P.item('financeiro', id); if (!f) return;
    var h = P.hoje(), venc = f.vencimento || f.data, ent = f.tipo === 'Entrada';
    var j = P.janela({ titulo: ent ? 'Data do recebimento' : 'Data do pagamento', estreita: true, html: '<p style="margin:0">' + esc(f.descricao) + ' · <b>' + P.moeda(f.valor) + '</b></p>' +
      [['hoje', 'Hoje (' + P.brCurta(h) + ')', h], ['ontem', 'Ontem (' + P.brCurta(P.somarDias(h, -1)) + ')', P.somarDias(h, -1)], ['venc', 'No vencimento (' + P.brCurta(venc) + ')', venc]].map(function (o) { return '<button type="button" class="opcao" data-data="' + o[2] + '">' + o[1] + '</button>'; }).join('') +
      '<form data-outra style="display:flex;gap:8px;align-items:flex-end"><label class="campo" style="flex:1"><span>Outra data</span><input type="date" name="d" required max="' + P.somarDias(h, 1) + '"></label><button class="bt bt--contorno" type="submit">Usar</button></form>' +
      '<label class="campo"><span>Forma</span><select name="forma">' + FORMAS.map(function (x) { return '<option' + (x === (f.forma || 'Pix') ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' });
    function feito(d) {
      var forma = j.el.querySelector('[name=forma]').value; j.fechar();
      P.comDesfazer((ent ? 'Recebimento' : 'Pagamento') + ' registrado em ' + P.br(d) + '.', 'financeiro', [{ antes: f, depois: Object.assign({}, f, { status: 'Pago', pagoEm: d, forma: forma }) }]);
    }
    P.$$('[data-data]', j.el).forEach(function (b) { b.addEventListener('click', function () { feito(b.getAttribute('data-data')); }); });
    j.el.querySelector('[data-outra]').addEventListener('submit', function (e) { e.preventDefault(); if (e.target.d.value) feito(e.target.d.value); });
  }

  // novo lançamento ou edição; parcelas e repetição mensal criam vários lançamentos do mesmo grupo
  // abre um lançamento (novo, já com a cliente, ou um existente) de qualquer tela
  P.lancamento = function (id, pre) { var f = id && P.item('financeiro', id); formulario(f ? null : 'Entrada', f || null, pre); };
  function formulario(tipo, f, pre) {
    f = f || null; tipo = f ? f.tipo : tipo; var cliPre = f ? f.clienteId : (pre && pre.clienteId) || '';
    var ent = tipo === 'Entrada', h = P.hoje(), clientes = P.lista('clientes').sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    var parceiras = P.equipe().filter(function (m) { return m.papel === 'parceira'; });
    var j = P.janela({ titulo: (f ? 'Editar ' : 'Nova ') + (ent ? 'entrada' : 'saída'), html: '<form class="grade-form" novalidate>' +
      '<label class="campo inteiro"><span>Descrição</span><input name="descricao" required maxlength="160" value="' + esc(f ? f.descricao : '') + '"></label>' +
      '<label class="campo"><span>Valor (R$)' + (f ? '' : ' — total, se parcelado') + '</span><input name="valor" required inputmode="decimal" value="' + esc(f ? String(f.valor).replace('.', ',') : '') + '"></label>' +
      '<label class="campo"><span>Categoria</span><select name="categoria" data-cat>' + P.opcoesCategoria(tipo, f ? f.categoria || '' : CAT[tipo][0], true) + '</select></label>' +
      '<label class="campo" data-cat-outra hidden><span>Nome da categoria nova</span><input name="categoriaOutra" maxlength="60"></label>' +
      '<label class="campo"><span>' + (ent ? 'Data / vencimento' : 'Vencimento') + '</span><input name="vencimento" type="date" required value="' + esc(f ? f.vencimento || f.data : h) + '"></label>' +
      '<label class="campo"><span>Situação</span><select name="status"><option value="Pago"' + (f && f.status === 'Pago' || !f ? ' selected' : '') + '>' + (ent ? 'Já recebido' : 'Já pago') + '</option><option value="Pendente"' + (f && f.status === 'Pendente' ? ' selected' : '') + '>' + (ent ? 'A receber' : 'A pagar') + '</option></select></label>' +
      '<label class="campo"><span>Forma</span><select name="forma"><option value="">—</option>' + FORMAS.map(function (x) { return '<option' + (f && f.forma === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
      (ent ? '<div class="campo"><label for="fin-cliente">Cliente</label><div style="display:flex;gap:6px"><select id="fin-cliente" name="clienteId" style="flex:1;min-width:0"><option value="">— nenhuma —</option>' + clientes.map(function (c) { return '<option value="' + esc(c.id) + '"' + (cliPre && cliPre === c.id ? ' selected' : '') + '>' + esc(c.nome) + '</option>'; }).join('') + '</select><button type="button" class="bt bt--contorno bt--pequeno" data-nova-cliente>+ Nova cliente</button></div></div>' : '') +
      (parceiras.length ? '<label class="campo"><span>' + (ent ? 'Atendido por (comissão)' : 'Parceira (repasse)') + '</span><select name="profissional"><option value="">— a clínica —</option>' + parceiras.map(function (m) { return '<option value="' + esc(m.email) + '"' + (f && f.profissional === m.email ? ' selected' : '') + '>' + esc(m.nome) + (ent ? ' (' + m.comissaoPct + '%)' : '') + '</option>'; }).join('') + '</select></label>' : '') +
      (f ? '' : '<label class="campo"><span>Repetir</span><select name="repetir"><option value="1">Não (uma vez)</option>' + [2, 3, 4, 5, 6, 10, 12].map(function (n) { return '<option value="p' + n + '">Parcelar em ' + n + 'x (mensal)</option>'; }).join('') + [3, 6, 12].map(function (n) { return '<option value="r' + n + '">Repetir todo mês por ' + n + ' meses</option>'; }).join('') + '</select></label>') +
      '<label class="campo inteiro"><span>Observação</span><input name="observacao" maxlength="500" value="' + esc(f ? f.observacao || '' : '') + '"></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div>' +
      (f && ent && f.status === 'Pago' && f.clienteId ? '<div class="botoes inteiro" style="justify-content:flex-start"><button type="button" class="bt bt--contorno bt--pequeno" data-recibo>Recibo' + (f.reciboEm ? ' (enviado ' + P.brCurta(f.reciboEm) + ')' : '') + '</button><button type="button" class="bt bt--contorno bt--pequeno" data-recibo>Emitir NFS-e</button></div>' : '') +
      '<div class="botoes inteiro">' + (f ? '<button type="button" class="bt bt--link" data-excluir style="margin-right:auto">Excluir</button>' : '') + '<button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Salvar</button></div></form>' });
    var form = j.el.querySelector('form'), erro = j.el.querySelector('[data-erro]');
    P.$$('[data-recibo]', j.el).forEach(function (b) { b.addEventListener('click', function () { j.fechar(); P.abrirDocumento('recibo', f.clienteId, f.id); }); });
    var nc = j.el.querySelector('[data-nova-cliente]');
    if (nc) nc.addEventListener('click', function () {
      P.novaCliente().then(function (c) {
        if (!c) return;
        var sel = form.clienteId, op = document.createElement('option'); op.value = c.id; op.textContent = c.nome; sel.appendChild(op); sel.value = c.id; sel.focus();
      });
    });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    form.categoria.addEventListener('change', function () { var o = j.el.querySelector('[data-cat-outra]'); o.hidden = form.categoria.value !== '__outra'; if (!o.hidden) form.categoriaOutra.focus(); });
    if (f && f.status !== 'Pago') {
      var bx = document.createElement('button'); bx.type = 'button'; bx.className = 'bt bt--verde'; bx.setAttribute('data-ja-recebido', '');
      bx.textContent = ent ? 'Marcar como recebido' : 'Marcar como pago';
      var bts = j.el.querySelector('[data-cancelar]').parentNode; bts.insertBefore(bx, bts.firstChild);
      bx.addEventListener('click', function () { j.fechar(); baixa(f.id); });
    }
    if (f) j.el.querySelector('[data-excluir]').addEventListener('click', function () {
      j.fechar(); P.comDesfazer('Lançamento excluído.', 'financeiro', [{ antes: f, depois: Object.assign({}, f, { deletedAt: Date.now() }) }]);
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = P.dadosForm(form), v = num(d.valor);
      function err(t, campo) { erro.textContent = t; erro.hidden = false; if (campo) form[campo].focus(); }
      if (d.descricao.length < 2) return err('Preencha a descrição.', 'descricao');
      if (!(v > 0)) return err('Informe um valor maior que zero.', 'valor');
      if (!d.vencimento) return err('Informe a data.', 'vencimento');
      if (d.categoria === '__outra') { d.categoria = (d.categoriaOutra || '').slice(0, 60); if (!d.categoria) return err('Escreva o nome da categoria nova.', 'categoriaOutra'); }
      var base = { tipo: tipo, descricao: d.descricao, categoria: d.categoria, status: d.status, forma: d.forma, clienteId: d.clienteId || '', observacao: d.observacao };
      if (parceiras.length) {
        base.profissional = d.profissional || '';
        var pm = parceiras.filter(function (m) { return m.email === d.profissional; })[0];
        if (ent) base.comissao = pm && pm.comissaoPct ? -1 : ''; // calculado por lançamento abaixo
      }
      if (f) {
        var pago = d.status === 'Pago';
        if (base.comissao === -1) base.comissao = Math.round(v * pm.comissaoPct) / 100;
        P.comDesfazer('Lançamento atualizado.', 'financeiro', [{ antes: f, depois: Object.assign({}, f, base, { valor: Math.round(v * 100) / 100, vencimento: d.vencimento, data: f.data || d.vencimento, pagoEm: pago ? (f.pagoEm || d.vencimento) : '' }) }]);
        j.fechar(); return;
      }
      var rep = d.repetir || '1', n = rep === '1' ? 1 : +rep.slice(1), parcelado = rep[0] === 'p', grupo = n > 1 ? P.novoId('G') : '';
      var cent = Math.round(v * 100), cada = parcelado ? Math.floor(cent / n) : cent, mud = [];
      for (var i = 0; i < n; i++) {
        var venc = P.somarMeses(d.vencimento, i), valor = (parcelado && i === n - 1 ? cent - cada * (n - 1) : cada) / 100;
        var primeiro = i === 0, st = primeiro ? d.status : 'Pendente';
        mud.push({ antes: null, depois: Object.assign({}, base, base.comissao === -1 ? { comissao: Math.round(valor * pm.comissaoPct) / 100 } : {}, { status: st, data: venc, vencimento: venc, pagoEm: st === 'Pago' ? venc : '', valor: valor, grupo: grupo, parcela: parcelado ? (i + 1) + '/' + n : '', recorrencia: !parcelado && n > 1 ? 'mensal' : '' }) });
      }
      P.comDesfazer(n > 1 ? n + ' lançamentos criados.' : (ent ? 'Entrada' : 'Saída') + ' lançada.', 'financeiro', mud);
      j.fechar();
    });
  }
  P.novoLancamento = formulario;

  // lança de uma vez as despesas fixas (Configurações) que ainda não estão no mês mostrado
  function lancarFixas() {
    var todas = P.despesasFixas(), ja = todos().filter(function (f) { return f.tipo === 'Saída' && String(quando(f)).slice(0, 7) === mes; });
    var faltam = todas.filter(function (x) { return !ja.some(function (f) { return P.normal(f.descricao).indexOf(P.normal(x.descricao)) >= 0; }); });
    if (!faltam.length) { P.aviso('As despesas fixas de ' + nomeMes() + ' já estão lançadas.'); return; }
    var ult = new Date(+mes.slice(0, 4), +mes.slice(5), 0).getDate();
    P.confirmar('Despesas fixas de ' + nomeMes(), 'Lançar como “a pagar”: ' + faltam.map(function (x) { return x.descricao + ' (' + P.moeda(x.valor) + ')'; }).join(', ') + '.', 'Lançar').then(function (sim) {
      if (!sim) return;
      P.comDesfazer(faltam.length + ' despesa(s) fixa(s) lançada(s).', 'financeiro', faltam.map(function (x) {
        var d = mes + '-' + P.dois(Math.min(Number(x.dia) || 10, ult));
        return { antes: null, depois: { tipo: 'Saída', descricao: x.descricao, categoria: x.categoria || 'Outras saídas', valor: Number(x.valor), data: d, vencimento: d, status: 'Pendente', pagoEm: '', recorrencia: 'fixa' } };
      }));
    });
  }

  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button, tr[data-editar], tr[data-ir-dia]'); if (!b) return;
      if (b.hasAttribute('data-baixa')) { e.stopPropagation(); baixa(b.getAttribute('data-baixa')); }
      else if (b.hasAttribute('data-editar')) formulario(null, P.item('financeiro', b.getAttribute('data-editar')));
      else if (b.hasAttribute('data-novo')) formulario(b.getAttribute('data-novo'));
      else if (b.hasAttribute('data-fixas')) lancarFixas();
      else if (b.hasAttribute('data-per')) { per = b.getAttribute('data-per'); desenhar(); var t2 = area.querySelector('[data-per="' + per + '"]'); if (t2) t2.focus(); }
      else if (b.hasAttribute('data-per-nav')) {
        var n = +b.getAttribute('data-per-nav');
        ref = n === 0 ? P.hoje() : per === 'mes' ? P.somarMeses(ref.slice(0, 7) + '-01', n) : P.somarDias(ref, n * (per === 'semana' ? 7 : 1));
        desenhar();
      }
      else if (b.hasAttribute('data-ir-dia')) { ref = b.getAttribute('data-ir-dia'); per = b.getAttribute('data-ir-per'); desenhar(); }
      else if (b.hasAttribute('data-guardar')) guardar(Number(b.getAttribute('data-guardar')));
      else if (b.hasAttribute('data-cx-nav')) { var k = +b.getAttribute('data-cx-nav'); cxDia = k === 0 ? P.hoje() : P.somarDias(cxDia, k); desenhar(); }
      else if (b.hasAttribute('data-cx-fechar')) fecharCaixa();
      else if (b.hasAttribute('data-cx-reabrir')) { var fc = P.item('caixa', cxDia); if (fc) P.comDesfazer('Caixa reaberto.', 'caixa', [{ antes: fc, depois: Object.assign({}, fc, { deletedAt: Date.now() }) }]); }
      else if (b.hasAttribute('data-aba')) { aba = b.getAttribute('data-aba'); history.replaceState(null, '', '#financeiro/' + aba); desenhar(); var t = area.querySelector('[data-aba="' + aba + '"]'); if (t) t.focus(); }
      else if (b.hasAttribute('data-mes')) { mes = P.somarMeses(mes + '-01', +b.getAttribute('data-mes')).slice(0, 7); desenhar(); }
    });
  }
  P.registrar('financeiro', {
    titulo: 'Financeiro',
    mostrar: function (el, args) {
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area);
      mes = mes || P.hoje().slice(0, 7); ref = ref || P.hoje(); cxDia = cxDia || P.hoje();
      if (ABAS.some(function (a) { return a[0] === args[0]; })) aba = args[0];
      desenhar(); ligar();
      if (args[0] === 'novo') { history.replaceState(null, '', '#financeiro'); formulario('Entrada'); }
    },
    atualizar: function () { desenhar(); },
  });
})();
