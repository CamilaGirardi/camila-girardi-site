// Relatórios: ocupação da agenda, faltas, ticket médio, clientes novas e que voltaram, de onde vêm as clientes,
// procedimentos que mais rendem, orçamentos e o DRE mês a mês (baixar planilha ou imprimir/PDF para a contadora).
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, periodo = 'mes';
  var PERIODOS = [['mes', 'Este mês'], ['anterior', 'Mês passado'], ['tri', 'Últimos 3 meses'], ['ano', 'Este ano']];

  function faixa() {
    var h = P.hoje(), m = h.slice(0, 7);
    var ultimo = function (mm) { return mm + '-' + P.dois(new Date(+mm.slice(0, 4), +mm.slice(5), 0).getDate()); };
    if (periodo === 'anterior') { var a = P.somarMeses(m + '-01', -1).slice(0, 7); return [a + '-01', ultimo(a)]; }
    if (periodo === 'tri') return [P.somarMeses(m + '-01', -2), ultimo(m)];
    if (periodo === 'ano') return [h.slice(0, 4) + '-01-01', h.slice(0, 4) + '-12-31'];
    return [m + '-01', ultimo(m)];
  }
  // minutos de atendimento disponíveis no período (horário das Configurações)
  function minutosAbertos(ini, fim) {
    var hs = (P.catalogo().config || {}).horarios || [], tot = 0;
    for (var d = ini; d <= fim; d = P.somarDias(d, 1)) {
      String(hs[P.dataDe(d).getDay()] || '').split(/[,;]/).forEach(function (f) { var m = /(\d{1,2}):(\d{2})\s*[-–a]+\s*(\d{1,2}):(\d{2})/.exec(f); if (m) tot += (+m[3] * 60 + +m[4]) - (+m[1] * 60 + +m[2]); });
    }
    return tot;
  }
  function duracao(a) { var i = P.paraMin(a.hora); return a.fim ? P.paraMin(a.fim) - i : Number(a.duracaoMin) || 60; }
  function pct(a, b) { return b ? Math.round(a / b * 100) : 0; }
  function barras(itens, cor) {
    var max = Math.max.apply(null, itens.map(function (x) { return x[1]; }).concat([1]));
    return '<div class="barras">' + itens.map(function (x) { return '<div class="b"><span>' + esc(x[0]) + '</span><span class="trilho"><i style="width:' + Math.round(x[1] / max * 100) + '%;background:' + (cor || 'var(--marrom)') + '"></i></span><b>' + (x[2] || x[1]) + '</b></div>'; }).join('') + '</div>';
  }

  function calcular() {
    var f = faixa(), ini = f[0], fim = f[1], ags = P.lista('agendamentos'), noPer = ags.filter(function (a) { return a.data >= ini && a.data <= fim; });
    var real = noPer.filter(function (a) { return a.status === 'Realizado'; }), faltas = noPer.filter(function (a) { return a.status === 'Faltou'; }), canc = noPer.filter(function (a) { return a.status === 'Cancelado'; });
    var ocupado = noPer.filter(function (a) { return ['Realizado', 'Confirmado', 'Pendente', 'Aguardando sinal', 'Faltou'].indexOf(a.status) >= 0; }).reduce(function (s, a) { return s + duracao(a); }, 0);
    var lucro = P.lucroPeriodo ? P.lucroPeriodo(ini, fim) : { entradas: 0 };
    // primeira visita de cada cliente (qualquer época)
    var primeira = {};
    ags.forEach(function (a) { if (a.status === 'Realizado' && (!primeira[a.clienteId] || a.data < primeira[a.clienteId])) primeira[a.clienteId] = a.data; });
    var atendidas = {}; real.forEach(function (a) { atendidas[a.clienteId] = 1; });
    var ids = Object.keys(atendidas), novas = ids.filter(function (id) { return primeira[id] >= ini; }), voltaram = ids.length - novas.length;
    // origem gravada pelo site: "Instagram · site (veio de Google)" → "Instagram"
    function origemDe(c) {
      var o = String(c.origem || '');
      if (c.indicadoPor || c.indicacao || /^Indicação/.test(o)) return 'Indicação';
      if (/ · site/.test(o)) return o.split(' · ')[0] === 'Direto' ? 'Site (direto)' : o.split(' · ')[0];
      if (o === 'site') return 'Site';
      if (!o || o === 'painel' || o === 'importação') return 'Cadastrada no painel';
      if (/^https?:/.test(o)) return 'Site';
      return o;
    }
    var origem = {};
    novas.forEach(function (id) { var c = P.item('clientes', id) || {}; var o = origemDe(c); origem[o] = (origem[o] || 0) + 1; });
    var procs = {};
    real.forEach(function (a) { var p = procs[a.procedimento] = procs[a.procedimento] || { n: 0, v: 0 }; p.n++; p.v += Number(a.valor) || 0; });
    var orcs = P.lista('orcamentos').filter(function (o) { var d = String(o.criadoEm).slice(0, 10); return d >= ini && d <= fim; });
    return { ini: ini, fim: fim, real: real.length, faltas: faltas.length, canc: canc.length, ocupacao: pct(ocupado, minutosAbertos(ini, fim)), entradas: lucro.entradas, lucro: lucro.lucro,
      ticket: real.length ? lucro.entradas / real.length : 0, atendidas: ids.length, novas: novas.length, voltaram: voltaram, origem: origem, procs: procs,
      orcEnviados: orcs.filter(function (o) { return o.status !== 'Rascunho'; }).length, orcAceitos: orcs.filter(function (o) { return o.status === 'Aceito'; }).length };
  }
  // DRE dos últimos 12 meses
  function dre() {
    var m = P.hoje().slice(0, 7), out = [];
    for (var i = 11; i >= 0; i--) {
      var mm = P.somarMeses(m + '-01', -i).slice(0, 7), ult = mm + '-' + P.dois(new Date(+mm.slice(0, 4), +mm.slice(5), 0).getDate()), r = P.lucroPeriodo(mm + '-01', ult);
      out.push({ mes: mm, nome: P.MESES[+mm.slice(5) - 1].slice(0, 3) + '/' + mm.slice(2, 4), receita: r.entradas, taxas: r.taxas || 0, custos: Math.round((r.custos - (r.taxas || 0)) * 100) / 100, despesas: r.despesas, lucro: r.lucro, margem: r.margem, poupanca: r.lucro > 0 ? r.poupanca : 0, conta: r.lucro > 0 ? r.conta : 0, guardado: r.guardado, retirado: r.retirado });
    }
    return out;
  }
  var LINHAS_DRE = [['receita', 'Receita (o que entrou)'], ['taxas', '(−) Taxas da maquininha'], ['custos', '(−) Custos (insumos, repasses, comissões)'], ['despesas', '(−) Despesas'], ['lucro', '(=) Lucro'], ['poupanca', 'Para a poupança (50%)'], ['conta', 'Fica na conta (50%)'], ['guardado', 'Guardado de fato na poupança'], ['retirado', 'Retiradas da dona']];
  function baixarDre() {
    var d = dre(), sep = ';', fmt = function (v) { return (Number(v) || 0).toFixed(2).replace('.', ','); };
    var csv = ['Linha' + sep + d.map(function (x) { return x.nome; }).join(sep) + sep + 'Total'].concat(LINHAS_DRE.map(function (l) {
      return '"' + l[1] + '"' + sep + d.map(function (x) { return fmt(x[l[0]]); }).join(sep) + sep + fmt(d.reduce(function (s, x) { return s + (Number(x[l[0]]) || 0); }, 0));
    })).join('\r\n');
    var a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
    a.download = 'DRE-' + d[0].mes + '-a-' + d[11].mes + '.csv'; a.hidden = true; a.setAttribute('aria-hidden', 'true'); a.tabIndex = -1;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    P.aviso('Planilha do DRE baixada.');
  }

  function desenhar() {
    var r = calcular(), d = dre();
    var origem = Object.keys(r.origem).sort(function (a, b) { return r.origem[b] - r.origem[a]; }).map(function (k) { return [k, r.origem[k]]; });
    var procs = Object.keys(r.procs).sort(function (a, b) { return r.procs[b].v - r.procs[a].v || r.procs[b].n - r.procs[a].n; }).slice(0, 8);
    area.innerHTML = '<div class="cabeca"><h1>Relatórios</h1><div class="acoes nao-imprimir"><button class="bt bt--contorno" type="button" data-baixar-dre>Baixar DRE (planilha)</button><button class="bt bt--contorno" type="button" data-imprimir>Imprimir / PDF</button></div></div>' +
      '<div class="segmentos" role="group" aria-label="Período">' + PERIODOS.map(function (p) { return '<button type="button" data-periodo="' + p[0] + '" aria-pressed="' + (periodo === p[0]) + '">' + p[1] + '</button>'; }).join('') + '</div>' +
      '<p class="suave pequeno" style="margin:0" aria-live="polite">' + P.br(r.ini) + ' a ' + P.br(r.fim) + '</p>' +
      '<div class="numeros">' +
        '<div class="cartao numero"><span>Ocupação da agenda</span><strong data-rel="ocupacao">' + r.ocupacao + '%</strong></div>' +
        '<div class="cartao numero"><span>Atendimentos realizados</span><strong data-rel="realizados">' + r.real + '</strong></div>' +
        '<div class="cartao numero' + (r.faltas ? ' vermelho' : '') + '"><span>Faltas · ' + pct(r.faltas, r.real + r.faltas) + '%</span><strong data-rel="faltas">' + r.faltas + '</strong></div>' +
        '<div class="cartao numero"><span>Ticket médio</span><strong data-rel="ticket">' + P.moeda(r.ticket) + '</strong></div>' +
        '<div class="cartao numero verde"><span>Clientes novas</span><strong data-rel="novas">' + r.novas + '</strong></div>' +
        '<div class="cartao numero"><span>Voltaram · ' + pct(r.voltaram, r.atendidas) + '% das atendidas</span><strong data-rel="voltaram">' + r.voltaram + '</strong></div>' +
        '<div class="cartao numero"><span>Cancelamentos</span><strong>' + r.canc + '</strong></div>' +
        '<div class="cartao numero"><span>Orçamentos aceitos</span><strong data-rel="orcamentos">' + r.orcAceitos + ' de ' + r.orcEnviados + '</strong></div>' +
      '</div>' +
      '<div class="colunas"><div class="cartao larga"><h2 style="margin-bottom:12px">Procedimentos que mais renderam</h2>' + (procs.length ? barras(procs.map(function (k) { return [k, r.procs[k].v, P.moeda(r.procs[k].v) + ' · ' + r.procs[k].n + 'x']; })) : '<p class="vazio">Nenhum atendimento realizado no período.</p>') + '</div>' +
        '<div class="cartao estreita"><h2 style="margin-bottom:12px">De onde vieram as clientes novas</h2>' + (origem.length ? barras(origem, 'var(--dourado)') : '<p class="vazio">Nenhuma cliente nova no período.</p>') + '</div></div>' +
      '<div class="cartao tabela" tabindex="0" role="region" aria-label="DRE dos últimos 12 meses (arraste para o lado)"><h2 style="margin-bottom:4px">DRE — últimos 12 meses</h2><p class="pequeno suave" style="margin:0 0 8px">Pelo que foi recebido e pago de fato (regime de caixa). Para a contadora: baixe a planilha ou imprima.</p>' +
        '<table class="dre"><thead><tr><th>Linha</th>' + d.map(function (x) { return '<th class="valor">' + esc(x.nome) + '</th>'; }).join('') + '<th class="valor">Total</th></tr></thead><tbody>' +
        LINHAS_DRE.map(function (l) {
          var tot = d.reduce(function (s, x) { return s + (Number(x[l[0]]) || 0); }, 0), forte = l[0] === 'lucro';
          return '<tr' + (forte ? ' class="dre-lucro"' : '') + '><th scope="row">' + esc(l[1]) + '</th>' + d.map(function (x) { var v = Number(x[l[0]]) || 0; return '<td class="valor' + (forte ? (v >= 0 ? ' entrada' : ' saida') : '') + '">' + (v ? P.moeda(v) : '—') + '</td>'; }).join('') + '<td class="valor"><b>' + P.moeda(tot) + '</b></td></tr>';
        }).join('') + '</tbody></table></div>';
  }
  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-periodo')) { periodo = b.getAttribute('data-periodo'); desenhar(); area.querySelector('[data-periodo="' + periodo + '"]').focus(); }
      else if (b.hasAttribute('data-baixar-dre')) baixarDre();
      else if (b.hasAttribute('data-imprimir')) window.print();
    });
  }
  P.registrar('relatorios', {
    titulo: 'Relatórios',
    mostrar: function (el, args) {
      if (PERIODOS.some(function (p) { return p[0] === args[0]; })) periodo = args[0];
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar();
    },
    atualizar: function () { desenhar(); },
  });
})();
