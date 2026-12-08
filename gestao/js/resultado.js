// Meu resultado: quanto entrou, quanto saiu, quanto sobrou (antes e depois das retiradas), previsão do mês, metas e
// quais procedimentos dão mais resultado (com custo de material, comissão e lucro por hora).
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, mes = P.hoje().slice(0, 7), modo = 'mes';
  var RETIRADA = 'Retirada da dona';

  function cfg() { return P.catalogo().config || {}; }
  function quando(f) { return f.status === 'Pago' ? (f.pagoEm || f.data) : (f.vencimento || f.data); }
  function noPeriodo(d) { return d && (modo === 'ano' ? d.slice(0, 4) === mes.slice(0, 4) : d.slice(0, 7) === mes); }
  function soma(l) { return Math.round(l.reduce(function (s, f) { return s + Number(f.valor || 0); }, 0) * 100) / 100; }
  P.despesasFixas = function () {
    try { var l = JSON.parse(cfg().despesasFixas || '[]'); return Array.isArray(l) ? l.filter(function (x) { return x && x.descricao && Number(x.valor) > 0; }) : []; } catch (e) { return []; }
  };
  P.numerosPeriodo = function (pMes, pModo) {
    var salvo = [mes, modo]; mes = pMes || mes; modo = pModo || modo;
    var fs = P.lista('financeiro'), r = {};
    var pagos = fs.filter(function (f) { return f.status === 'Pago' && noPeriodo(quando(f)); });
    r.receitas = soma(pagos.filter(function (f) { return f.tipo === 'Entrada'; }));
    r.despesas = soma(pagos.filter(function (f) { return f.tipo === 'Saída' && f.categoria !== RETIRADA; }));
    r.retiradas = soma(pagos.filter(function (f) { return f.tipo === 'Saída' && f.categoria === RETIRADA; }));
    r.lucro = Math.round((r.receitas - r.despesas) * 100) / 100;
    var pend = fs.filter(function (f) { return f.status === 'Pendente' && noPeriodo(quando(f)); });
    r.aReceber = soma(pend.filter(function (f) { return f.tipo === 'Entrada'; }));
    r.aPagar = soma(pend.filter(function (f) { return f.tipo === 'Saída'; }));
    // despesas fixas que ainda não foram lançadas no mês (comparando a descrição)
    r.fixasFaltando = modo === 'mes' && mes >= P.hoje().slice(0, 7) ? P.despesasFixas().filter(function (x) {
      return !fs.some(function (f) { return f.tipo === 'Saída' && noPeriodo(quando(f)) && P.normal(f.descricao).indexOf(P.normal(x.descricao)) >= 0; });
    }) : [];
    r.previsto = Math.round((r.lucro + r.aReceber - r.aPagar - soma(r.fixasFaltando)) * 100) / 100;
    r.atendimentos = P.lista('agendamentos').filter(function (a) { return a.status === 'Realizado' && noPeriodo(a.data); });
    mes = salvo[0]; modo = salvo[1];
    return r;
  };

  function ranking(ags) {
    var fin = {}, mat = {}, g = {};
    P.lista('financeiro').forEach(function (f) { if (f.referencia && f.tipo === 'Entrada') (fin[f.referencia] = fin[f.referencia] || []).push(f); });
    P.lista('movimentos').forEach(function (m) { if (m.tipo === 'Uso' && m.agendamentoId) mat[m.agendamentoId] = (mat[m.agendamentoId] || 0) + Number(m.custo || 0); });
    ags.forEach(function (a) {
      var k = a.procedimento || 'Sem nome', x = g[k] = g[k] || { nome: k, qtd: 0, receita: 0, material: 0, comissao: 0, min: 0 };
      var fs = fin[a.id] || [];
      x.qtd++;
      x.receita += fs.length ? fs.reduce(function (s, f) { return s + Number(f.valor || 0); }, 0) : (a.pacoteId ? 0 : Number(a.valor || 0));
      x.comissao += fs.reduce(function (s, f) { return s + Number(f.comissao || 0); }, 0);
      x.material += mat[a.id] || 0;
      x.min += Number(a.duracaoMin) || P.paraMin(a.fim) - P.paraMin(a.hora) || 60;
    });
    return Object.keys(g).map(function (k) { var x = g[k]; x.lucro = x.receita - x.material - x.comissao; x.porHora = x.min ? x.lucro / (x.min / 60) : 0; return x; })
      .sort(function (a, b) { return b.lucro - a.lucro; });
  }
  function meta(rotulo, feito, alvo, fmt) {
    if (!(alvo > 0)) return '';
    var pct = Math.min(100, Math.round(feito / alvo * 100));
    return '<div style="margin:10px 0"><div style="display:flex;justify-content:space-between;gap:8px;font-size:.9rem"><span>' + rotulo + '</span><b>' + fmt(feito) + ' de ' + fmt(alvo) + ' (' + pct + '%)</b></div>' +
      '<div class="progresso" role="progressbar" aria-label="' + rotulo + '" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + pct + '"><i style="width:' + pct + '%"></i></div></div>';
  }
  P.metasHtml = function (n) {
    var c = cfg();
    var h = meta('Faturamento do mês', n.receitas, Number(c.metaFaturamento), P.moeda) + meta('Atendimentos do mês', n.atendimentos.length, Number(c.metaAtendimentos), String);
    return h;
  };
  function evolucao() {
    var ult = [], m = mes;
    for (var i = 5; i >= 0; i--) ult.push(P.somarMeses(m + '-01', -i).slice(0, 7));
    var ns = ult.map(function (x) { return [x, P.numerosPeriodo(x, 'mes')]; });
    var max = Math.max.apply(null, ns.map(function (x) { return Math.max(x[1].receitas, x[1].despesas, 1); }));
    return '<div class="cartao"><h2>Últimos 6 meses</h2><div class="barras">' + ns.map(function (x) {
      var nome = P.MESES[+x[0].slice(5) - 1].slice(0, 3) + '/' + x[0].slice(2, 4);
      return '<div class="b"><span>' + nome + ' entradas</span><span class="trilho"><i style="width:' + Math.round(x[1].receitas / max * 100) + '%;background:var(--sucesso)"></i></span><span>' + P.moeda(x[1].receitas) + '</span></div>' +
        '<div class="b"><span class="suave">' + nome + ' saídas</span><span class="trilho"><i style="width:' + Math.round(x[1].despesas / max * 100) + '%;background:var(--erro)"></i></span><span>' + P.moeda(x[1].despesas) + '</span></div>';
    }).join('') + '</div></div>';
  }
  function desenhar() {
    var n = P.numerosPeriodo(), rk = ranking(n.atendimentos);
    var nomeP = modo === 'ano' ? mes.slice(0, 4) : P.MESES[+mes.slice(5) - 1] + ' de ' + mes.slice(0, 4);
    area.innerHTML = '<div class="cabeca"><h1>Meu resultado</h1><div class="acoes">' +
      '<div class="segmentos" role="group" aria-label="Período">' + [['mes', 'Mês'], ['ano', 'Ano']].map(function (v) { return '<button type="button" data-modo="' + v[0] + '" aria-pressed="' + (modo === v[0]) + '">' + v[1] + '</button>'; }).join('') + '</div>' +
      '<button class="bt bt--contorno bt--pequeno" data-mover="-1" aria-label="Período anterior">‹</button><b style="min-width:150px;text-align:center">' + esc(nomeP) + '</b><button class="bt bt--contorno bt--pequeno" data-mover="1" aria-label="Próximo período">›</button></div></div>' +
      '<div class="numeros">' +
      '<div class="cartao numero verde"><span>Entrou (recebido)</span><strong>' + P.moeda(n.receitas) + '</strong></div>' +
      '<div class="cartao numero vermelho"><span>Saiu (despesas)</span><strong>' + P.moeda(n.despesas) + '</strong></div>' +
      '<div class="cartao numero' + (n.lucro >= 0 ? ' verde' : ' vermelho') + '"><span>Sobrou (resultado)</span><strong>' + P.moeda(n.lucro) + '</strong></div>' +
      '<div class="cartao numero"><span>Retiradas da dona</span><strong>' + P.moeda(n.retiradas) + '</strong></div>' +
      '<div class="cartao numero"><span>Ficou na clínica</span><strong>' + P.moeda(n.lucro - n.retiradas) + '</strong></div></div>' +
      '<div class="colunas">' +
      (modo === 'mes' ? '<div class="cartao"><h2>Previsão do mês</h2><div class="lista-linhas">' +
        '<div><span style="flex:1">Resultado até agora</span><b>' + P.moeda(n.lucro) + '</b></div>' +
        '<div><span style="flex:1">+ A receber no mês</span><b class="entrada">' + P.moeda(n.aReceber) + '</b></div>' +
        '<div><span style="flex:1">− A pagar no mês</span><b class="saida">' + P.moeda(n.aPagar) + '</b></div>' +
        (n.fixasFaltando.length ? '<div><span style="flex:1">− Despesas fixas ainda não lançadas <span class="suave pequeno">(' + n.fixasFaltando.map(function (x) { return esc(x.descricao); }).join(', ') + ')</span></span><b class="saida">' + P.moeda(soma(n.fixasFaltando)) + '</b></div>' : '') +
        '<div><span style="flex:1"><b>Previsto no fim do mês</b></span><b>' + P.moeda(n.previsto) + '</b></div></div></div>' : '') +
      '<div class="cartao"><h2>Metas</h2>' + (P.metasHtml(n) || '<p class="vazio">Nenhuma meta definida. <a href="#configuracoes/clinica">Definir metas</a></p>') +
      '<p class="pequeno suave">' + n.atendimentos.length + ' atendimento' + (n.atendimentos.length !== 1 ? 's' : '') + ' realizado' + (n.atendimentos.length !== 1 ? 's' : '') + ' no período' + (n.atendimentos.length ? ' · tíquete médio ' + P.moeda(n.receitas / n.atendimentos.length) : '') + '.</p></div></div>' +
      '<div class="cartao tabela" tabindex="0" role="region" aria-label="Tabela (arraste para o lado)"><table><caption class="visually-hidden">Procedimentos que mais dão resultado</caption><thead><tr><th>Procedimento</th><th class="valor">Qtd.</th><th class="valor">Receita</th><th class="valor">Material</th><th class="valor">Comissão</th><th class="valor">Lucro</th><th class="valor">Lucro por hora</th></tr></thead><tbody>' +
      (rk.length ? rk.map(function (x) {
        return '<tr><td>' + esc(x.nome) + '</td><td class="valor">' + x.qtd + '</td><td class="valor">' + P.moeda(x.receita) + '</td><td class="valor">' + P.moeda(x.material) + '</td><td class="valor">' + P.moeda(x.comissao) + '</td><td class="valor">' + P.moeda(x.lucro) + '</td><td class="valor">' + P.moeda(x.porHora) + '</td></tr>';
      }).join('') : '<tr><td colspan="7" class="vazio">Nenhum atendimento realizado no período.</td></tr>') + '</tbody></table></div>' +
      '<p class="pequeno suave">Receita de cada procedimento = o que foi lançado no Financeiro para aquele atendimento (sessões de pacote entram como R$ 0, porque o pacote é pago à parte). Material = custo dos produtos usados (pela entrada de compra). Despesas da clínica (aluguel etc.) não entram no lucro por procedimento.</p>' +
      evolucao();
  }
  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-modo')) { modo = b.getAttribute('data-modo'); desenhar(); }
      else if (b.hasAttribute('data-mover')) { var d = +b.getAttribute('data-mover'); mes = P.somarMeses(mes + '-01', modo === 'ano' ? 12 * d : d).slice(0, 7); desenhar(); }
    });
  }
  P.registrar('resultado', {
    titulo: 'Meu resultado',
    mostrar: function (el) { area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar(); },
    atualizar: function () { desenhar(); },
  });
})();
