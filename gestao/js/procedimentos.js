// Procedimentos (catálogo), pacotes de sessões, estoque com lote e validade, retornos.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, aba = 'catalogo';
  var ABAS = [['catalogo', 'Catálogo'], ['pacotes', 'Pacotes'], ['estoque', 'Estoque'], ['retornos', 'Retornos']];
  function num(v) { var n = Number(String(v == null ? '' : v).replace(/\./g, '').replace(',', '.')); return String(v == null ? '' : v).trim() === '' ? '' : n; }
  function br(n) { return n === '' || n == null ? '' : String(n).replace('.', ','); }
  function q3(n) { return Math.round(n * 1000) / 1000; }

  // ------------------------------------------------------------ ajudas usadas por outros módulos
  P.materiaisDe = function (p) { try { var m = JSON.parse(p && p.materiais || '[]'); return Array.isArray(m) ? m : []; } catch (e) { return []; } };
  P.procedimentoPorId = function (id) { return P.item('procedimentos', id) || P.procedimentos().filter(function (p) { return p.id === id; })[0] || null; };
  P.saldos = function () { var s = {}; P.lista('movimentos').forEach(function (m) { s[m.estoqueId] = (s[m.estoqueId] || 0) + Number(m.quantidade || 0); }); return s; };
  // produtos agrupados (lotes por validade: o que vence primeiro sai primeiro)
  P.produtos = function () {
    var s = P.saldos(), out = {};
    P.lista('estoque').forEach(function (e) {
      var p = out[e.produto] = out[e.produto] || { produto: e.produto, unidade: e.unidade, minimo: 0, saldo: 0, custo: 0, lotes: [] };
      var q = q3(s[e.id] || 0);
      p.minimo = Math.max(p.minimo, Number(e.minimo) || 0); p.saldo = q3(p.saldo + q);
      p.lotes.push(Object.assign({}, e, { saldo: q }));
    });
    Object.keys(out).forEach(function (k) { out[k].lotes.sort(function (a, b) { return String(a.validade || '9999').localeCompare(String(b.validade || '9999')); }); });
    return out;
  };
  P.loteSugerido = function (produto) { var p = P.produtos()[produto]; return p ? p.lotes.filter(function (l) { return l.saldo > 0; })[0] || null : null; };
  P.alertasEstoque = function () {
    var lim = P.somarDias(P.hoje(), 30), out = { baixo: [], vencendo: [] };
    var ps = P.produtos();
    Object.keys(ps).forEach(function (k) {
      var p = ps[k];
      if (p.minimo > 0 && p.saldo <= p.minimo) out.baixo.push(p);
      p.lotes.forEach(function (l) { if (l.saldo > 0 && l.validade && l.validade <= lim) out.vencendo.push(l); });
    });
    return out;
  };
  P.sessoesUsadas = function (pacoteId) { return P.lista('agendamentos').filter(function (a) { return a.pacoteId === pacoteId && a.status === 'Realizado'; }).length; };
  P.pacotesAtivos = function (clienteId) {
    return P.lista('pacotes').filter(function (k) { return (!clienteId || k.clienteId === clienteId) && P.sessoesUsadas(k.id) < Number(k.sessoes) && (!k.validade || k.validade >= P.hoje()); });
  };
  // atendimentos realizados cujo retorno chega nos próximos 15 dias (ou já passou) e sem novo horário marcado
  P.retornos = function () {
    var h = P.hoje(), lim = P.somarDias(h, 15), ags = P.lista('agendamentos'), ultimos = {};
    ags.filter(function (a) { return a.status === 'Realizado'; }).forEach(function (a) {
      var k = a.clienteId + '|' + a.procedimentoId;
      if (!ultimos[k] || ultimos[k].data < a.data) ultimos[k] = a;
    });
    return Object.keys(ultimos).map(function (k) {
      var a = ultimos[k], p = P.procedimentoPorId(a.procedimentoId), dias = p && Number(p.retornoDias);
      if (!dias) return null;
      var volta = P.somarDias(a.data, dias);
      if (volta > lim || volta < P.somarDias(h, -60)) return null;
      var marcado = ags.some(function (x) { return x.clienteId === a.clienteId && x.data >= h && P.ocupa(x) && x.status !== 'Realizado'; });
      return marcado ? null : { ag: a, volta: volta, proc: p };
    }).filter(Boolean).sort(function (x, y) { return x.volta.localeCompare(y.volta); });
  };

  // ------------------------------------------------------------ catálogo
  function catalogo() {
    var ps = P.lista('procedimentos').sort(function (a, b) { return String(a.categoria + a.nome).localeCompare(String(b.categoria + b.nome)); });
    if (!ps.length) return '<div class="cartao"><p class="vazio">O catálogo chega na primeira sincronização.</p></div>';
    return '<div class="cartao tabela" tabindex="0" role="region" aria-label="Tabela (arraste para o lado)"><table><thead><tr><th>Procedimento</th><th>Categoria</th><th>Duração</th><th class="valor">Preço</th><th class="valor">Sinal</th><th>Retorno</th><th>Materiais</th><th>Site</th></tr></thead><tbody>' +
      ps.map(function (p) {
        var m = P.materiaisDe(p);
        return '<tr class="clicavel" data-proc="' + esc(p.id) + '"><td><button type="button" class="bt bt--link" style="padding:0;text-align:left;white-space:normal" data-proc="' + esc(p.id) + '">' + esc(p.nome) + '</button></td><td>' + esc(p.categoria || '') + '</td><td>' + esc(p.duracaoMin) + ' min</td>' +
          '<td class="valor">' + (Number(p.preco) > 0 ? P.moeda(p.preco) : '<span class="suave">—</span>') + '</td><td class="valor">' + (Number(p.sinal) > 0 ? P.moeda(p.sinal) : '—') + '</td>' +
          '<td>' + (Number(p.retornoDias) > 0 ? p.retornoDias + ' dias' : '—') + '</td><td>' + (m.length ? m.length + ' item(ns)' : '—') + '</td><td>' + (String(p.ativo) === 'Não' ? '<span class="selo selo--cinza">Desativado</span>' : '<span class="selo selo--verde">No site</span>') + '</td></tr>';
      }).join('') + '</tbody></table></div>';
  }
  function editarProc(id) {
    var p = P.item('procedimentos', id); if (!p) return;
    var mats = P.materiaisDe(p), prods = Object.keys(P.produtos()).sort();
    var j = P.janela({ titulo: p.nome, html: '<form class="grade-form" novalidate>' +
      '<label class="campo inteiro"><span>Nome</span><input name="nome" required maxlength="120" value="' + esc(p.nome) + '"></label>' +
      '<label class="campo"><span>Duração (min)</span><input name="duracaoMin" type="number" min="5" max="600" step="5" value="' + esc(p.duracaoMin) + '"></label>' +
      '<label class="campo"><span>Preço (R$)</span><input name="preco" inputmode="decimal" value="' + esc(br(p.preco)) + '"></label>' +
      '<label class="campo"><span>Sinal pelo Pix (R$, vazio = sem sinal)</span><input name="sinal" inputmode="decimal" value="' + esc(br(p.sinal)) + '"></label>' +
      '<label class="campo"><span>Retorno sugerido (dias)</span><input name="retornoDias" type="number" min="0" max="730" value="' + esc(p.retornoDias || '') + '"></label>' +
      '<label class="campo"><span>No site e na agenda</span><select name="ativo"><option' + (String(p.ativo) !== 'Não' ? ' selected' : '') + '>Sim</option><option' + (String(p.ativo) === 'Não' ? ' selected' : '') + '>Não</option></select></label>' +
      '<label class="campo inteiro"><span>Cuidados depois (vai no e-mail pós-atendimento; texto da Camila)</span><textarea name="cuidados" maxlength="3000" placeholder="[Texto da Camila — enquanto vazio, o e-mail leva só o link do guia de cuidados do site]">' + esc(p.cuidados || '') + '</textarea></label>' +
      '<fieldset class="inteiro" style="border:1px solid var(--areia);border-radius:12px;padding:12px"><legend class="pequeno">Materiais usados em cada atendimento (baixa automática do estoque)</legend><div data-mats style="display:flex;flex-direction:column;gap:8px"></div>' +
      '<button type="button" class="bt bt--contorno bt--pequeno" data-mais style="margin-top:8px">+ Material</button><datalist id="prods">' + prods.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist></fieldset>' +
      '<div class="erro-form inteiro" data-erro hidden></div>' +
      '<div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Salvar</button></div></form>' });
    var box = j.el.querySelector('[data-mats]');
    function linha(m) {
      var d = document.createElement('div'); d.style.cssText = 'display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap';
      d.innerHTML = '<label class="campo" style="flex:2 1 160px"><span>Produto</span><input name="mp" list="prods" maxlength="120" value="' + esc(m.produto || '') + '"></label><label class="campo" style="flex:1 1 80px"><span>Quantidade</span><input name="mq" inputmode="decimal" value="' + esc(br(m.qtd)) + '"></label><button type="button" class="bt bt--link" data-tirar>Tirar</button>';
      d.querySelector('[data-tirar]').addEventListener('click', function () { d.remove(); });
      box.appendChild(d);
    }
    mats.forEach(linha);
    j.el.querySelector('[data-mais]').addEventListener('click', function () { linha({}); box.lastChild.querySelector('input').focus(); });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    j.el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, erro = j.el.querySelector('[data-erro]');
      var preco = num(f.preco.value), sinal = num(f.sinal.value), dur = Number(f.duracaoMin.value);
      var m = P.$$('[data-mats] > div', j.el).map(function (d) { return { produto: d.querySelector('[name=mp]').value.trim(), qtd: num(d.querySelector('[name=mq]').value) }; }).filter(function (x) { return x.produto; });
      if (f.nome.value.trim().length < 2) { erro.textContent = 'Preencha o nome.'; erro.hidden = false; return; }
      if (!(dur >= 5)) { erro.textContent = 'Confira a duração.'; erro.hidden = false; return; }
      if ((preco !== '' && !(preco >= 0)) || (sinal !== '' && !(sinal >= 0))) { erro.textContent = 'Confira preço e sinal.'; erro.hidden = false; return; }
      if (m.some(function (x) { return !(x.qtd > 0); })) { erro.textContent = 'Cada material precisa de uma quantidade.'; erro.hidden = false; return; }
      P.comDesfazer('Procedimento salvo. Site e agenda já usam os dados novos.', 'procedimentos', [{ antes: p, depois: Object.assign({}, p, {
        nome: f.nome.value.trim(), duracaoMin: dur, preco: preco, sinal: sinal, retornoDias: f.retornoDias.value ? Number(f.retornoDias.value) : '', ativo: f.ativo.value, cuidados: f.cuidados.value.trim(), materiais: m.length ? JSON.stringify(m) : '' }) }]);
      j.fechar();
    });
  }

  // ------------------------------------------------------------ pacotes
  function pacotes() {
    var ks = P.lista('pacotes').sort(function (a, b) { return String(b.criadoEm).localeCompare(String(a.criadoEm)); });
    return '<div class="cartao tabela" tabindex="0" role="region" aria-label="Tabela (arraste para o lado)"><table><thead><tr><th>Cliente</th><th>Procedimento</th><th>Sessões</th><th>Validade</th><th class="valor">Valor</th><th></th></tr></thead><tbody>' +
      (ks.length ? ks.map(function (k) {
        var u = P.sessoesUsadas(k.id), t = Number(k.sessoes), falta = t - u;
        return '<tr><td><a href="#clientes/' + encodeURIComponent(k.clienteId) + '">' + esc(P.nomeCliente(k.clienteId) || '—') + '</a></td><td>' + esc(k.procedimento) + '</td>' +
          '<td>' + u + ' de ' + t + ' feitas ' + (falta <= 0 ? '<span class="selo selo--cinza">Concluído</span>' : falta <= 2 ? '<span class="selo selo--amarelo">Faltam ' + falta + '</span>' : '') + '</td>' +
          '<td>' + (k.validade ? P.br(k.validade) + (k.validade < P.hoje() ? ' <span class="selo selo--vermelho">Vencido</span>' : '') : '—') + '</td><td class="valor">' + (Number(k.valor) ? P.moeda(k.valor) : '—') + '</td>' +
          '<td><button type="button" class="bt bt--link" data-excluir-pacote="' + esc(k.id) + '">Excluir</button></td></tr>';
      }).join('') : '<tr><td colspan="6" class="vazio">Nenhum pacote vendido ainda.</td></tr>') + '</tbody></table></div>';
  }
  P.novoPacote = function (clienteId) {
    var cs = P.lista('clientes').sort(function (a, b) { return a.nome.localeCompare(b.nome); }), procs = P.procedimentos();
    var j = P.janela({ titulo: 'Novo pacote', html: '<form class="grade-form" novalidate>' +
      '<label class="campo inteiro"><span>Cliente</span><select name="cliente" required><option value="">Escolha…</option>' + cs.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === clienteId ? ' selected' : '') + '>' + esc(c.nome) + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo inteiro"><span>Procedimento</span><select name="proc" required><option value="">Escolha…</option>' + procs.map(function (p, i) { return '<option value="' + i + '">' + esc(p.nome) + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span>Número de sessões</span><input name="sessoes" type="number" min="1" max="100" value="10"></label>' +
      '<label class="campo"><span>Valor total (R$)</span><input name="valor" inputmode="decimal"></label>' +
      '<label class="campo"><span>Validade</span><input name="validade" type="date" value="' + P.somarMeses(P.hoje(), 12) + '"></label>' +
      '<label class="campo"><span>Pagamento</span><select name="pag"><option value="1">À vista (já recebido)</option><option value="0">A receber (uma vez)</option>' + [2, 3, 4, 5, 6, 10].map(function (n) { return '<option value="p' + n + '">Parcelado em ' + n + 'x</option>'; }).join('') + '<option value="">Não lançar no Financeiro</option></select></label>' +
      '<label class="campo inteiro"><span>Observação</span><input name="observacao" maxlength="500"></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div>' +
      '<div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Salvar pacote</button></div></form>' });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    j.el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, erro = j.el.querySelector('[data-erro]'), p = procs[f.proc.value], v = num(f.valor.value), n = Number(f.sessoes.value);
      if (!f.cliente.value || !p) { erro.textContent = 'Escolha a cliente e o procedimento.'; erro.hidden = false; return; }
      if (!(n >= 1)) { erro.textContent = 'Confira o número de sessões.'; erro.hidden = false; return; }
      if (v !== '' && !(v >= 0)) { erro.textContent = 'Confira o valor.'; erro.hidden = false; return; }
      var k = P.salvar('pacotes', { clienteId: f.cliente.value, procedimentoId: p.id, procedimento: p.nome, sessoes: n, valor: v, validade: f.validade.value, observacao: f.observacao.value.trim() }, true);
      var pag = f.pag.value, mud = [];
      if (v > 0 && pag !== '') {
        var parcelas = pag[0] === 'p' ? Number(pag.slice(1)) : 1, cent = Math.round(v * 100), cada = Math.floor(cent / parcelas), grupo = parcelas > 1 ? P.novoId('G') : '';
        for (var i = 0; i < parcelas; i++) {
          var venc = P.somarMeses(P.hoje(), i), pago = pag === '1' || (pag[0] === 'p' && false);
          mud.push({ antes: null, depois: { tipo: 'Entrada', categoria: 'Pacotes', descricao: 'Pacote ' + n + 'x ' + p.nome + ' — ' + P.nomeCliente(f.cliente.value), valor: (i === parcelas - 1 ? cent - cada * (parcelas - 1) : cada) / 100,
            data: venc, vencimento: venc, status: pago ? 'Pago' : 'Pendente', pagoEm: pago ? venc : '', clienteId: f.cliente.value, referencia: k.id, grupo: grupo, parcela: parcelas > 1 ? (i + 1) + '/' + parcelas : '' } });
        }
        mud.forEach(function (m) { P.salvar('financeiro', m.depois, true); });
      }
      P.mudou(); j.fechar();
      P.aviso('Pacote salvo' + (mud.length ? ' e lançado no Financeiro.' : '.'));
    });
  };

  // ------------------------------------------------------------ estoque
  function estoque() {
    var ps = P.produtos(), al = P.alertasEstoque(), nomes = Object.keys(ps).sort(), lim = P.somarDias(P.hoje(), 30);
    return (al.baixo.length || al.vencendo.length ? '<div class="aviso">' + (al.baixo.length ? '<b>Estoque baixo:</b> ' + al.baixo.map(function (p) { return esc(p.produto) + ' (' + p.saldo + ' ' + esc(p.unidade || '') + ')'; }).join(', ') + '. ' : '') +
      (al.vencendo.length ? '<b>Validade próxima:</b> ' + al.vencendo.map(function (l) { return esc(l.produto) + ' lote ' + esc(l.lote || '—') + ' (' + P.br(l.validade) + ')'; }).join(', ') + '.' : '') + '</div>' : '') +
      '<div class="cartao tabela" tabindex="0" role="region" aria-label="Tabela (arraste para o lado)"><table><thead><tr><th>Produto</th><th>Lotes (o que vence primeiro sai primeiro)</th><th class="valor">Em estoque</th><th class="valor">Mínimo</th><th></th></tr></thead><tbody>' +
      (nomes.length ? nomes.map(function (n) {
        var p = ps[n];
        return '<tr><td><b>' + esc(n) + '</b></td><td>' + p.lotes.map(function (l) {
          var v = l.validade && l.validade <= lim && l.saldo > 0;
          return '<div class="pequeno">' + esc(l.lote || 'sem lote') + ' · ' + (l.validade ? 'val. ' + P.br(l.validade) : 'sem validade') + ' · ' + l.saldo + ' ' + esc(l.unidade || '') + (v ? ' <span class="selo selo--vermelho">vence logo</span>' : '') + '</div>';
        }).join('') + '</td><td class="valor' + (p.minimo && p.saldo <= p.minimo ? ' saida' : '') + '">' + p.saldo + ' ' + esc(p.unidade || '') + '</td><td class="valor">' + (p.minimo || '—') + '</td>' +
          '<td><button type="button" class="bt bt--link" data-baixa-prod="' + esc(n) + '">Baixa manual</button></td></tr>';
      }).join('') : '<tr><td colspan="5" class="vazio">Nenhum produto. Use "+ Entrada de compra".</td></tr>') + '</tbody></table></div>' +
      '<details class="cartao"><summary>Movimentos recentes</summary><div class="lista-linhas" style="margin-top:8px">' + P.lista('movimentos').sort(function (a, b) { return String(b.criadoEm || b.data).localeCompare(String(a.criadoEm || a.data)); }).slice(0, 60).map(function (m) {
        return '<div><span style="min-width:90px">' + P.br(m.data) + '</span><span style="flex:1 1 160px">' + esc(m.produto) + ' · lote ' + esc(m.lote || '—') + '</span><span class="selo">' + esc(m.tipo) + '</span><b class="' + (m.quantidade < 0 ? 'saida' : 'entrada') + '">' + (m.quantidade > 0 ? '+' : '') + m.quantidade + '</b>' + (m.clienteId ? '<span class="suave pequeno">' + esc(P.nomeCliente(m.clienteId)) + '</span>' : '') + '</div>';
      }).join('') + '</div></details>';
  }
  function compra() {
    var nomes = Object.keys(P.produtos()).sort();
    var j = P.janela({ titulo: 'Entrada de compra', html: '<form class="grade-form" novalidate>' +
      '<label class="campo inteiro"><span>Produto ou insumo</span><input name="produto" list="prods2" required maxlength="120" autocomplete="off"></label><datalist id="prods2">' + nomes.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
      '<label class="campo"><span>Unidade (un, ml, frasco…)</span><input name="unidade" maxlength="20" value="un"></label>' +
      '<label class="campo"><span>Quantidade</span><input name="qtd" inputmode="decimal" required></label>' +
      '<label class="campo"><span>Lote</span><input name="lote" maxlength="60"></label>' +
      '<label class="campo"><span>Validade</span><input name="validade" type="date"></label>' +
      '<label class="campo"><span>Custo por unidade (R$)</span><input name="custo" inputmode="decimal"></label>' +
      '<label class="campo"><span>Estoque mínimo (aviso)</span><input name="minimo" inputmode="decimal"></label>' +
      '<label class="campo"><span>Fornecedor</span><input name="fornecedor" maxlength="120"></label>' +
      '<label class="marcar inteiro"><input type="checkbox" name="lancar" checked><span>Lançar a compra como saída no Financeiro (a pagar hoje)</span></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div>' +
      '<div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Registrar entrada</button></div></form>' });
    var f = j.el.querySelector('form');
    f.produto.addEventListener('change', function () { var p = P.produtos()[f.produto.value.trim()]; if (p) { f.unidade.value = p.unidade || f.unidade.value; f.minimo.value = p.minimo || ''; var l = p.lotes[p.lotes.length - 1]; if (l && l.custo) f.custo.value = br(l.custo); } });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var erro = j.el.querySelector('[data-erro]'), q = num(f.qtd.value), c = num(f.custo.value), nome = f.produto.value.trim();
      if (nome.length < 2) { erro.textContent = 'Informe o produto.'; erro.hidden = false; return; }
      if (!(q > 0)) { erro.textContent = 'Informe a quantidade.'; erro.hidden = false; return; }
      if (c !== '' && !(c >= 0)) { erro.textContent = 'Confira o custo.'; erro.hidden = false; return; }
      var lote = f.lote.value.trim(), existente = P.lista('estoque').filter(function (x) { return x.produto === nome && (x.lote || '') === lote; })[0];
      var est = existente ? P.salvar('estoque', Object.assign({}, existente, { validade: f.validade.value || existente.validade, custo: c === '' ? existente.custo : c, minimo: num(f.minimo.value), unidade: f.unidade.value.trim() }), true)
        : P.salvar('estoque', { produto: nome, unidade: f.unidade.value.trim(), lote: lote, validade: f.validade.value, custo: c, minimo: num(f.minimo.value), fornecedor: f.fornecedor.value.trim() }, true);
      P.salvar('movimentos', { data: P.hoje(), estoqueId: est.id, produto: nome, lote: lote, quantidade: q, tipo: 'Compra', custo: c === '' ? '' : Math.round(c * q * 100) / 100, quem: (P.sessao() || {}).email || '' }, true);
      if (f.lancar.checked && c > 0) P.salvar('financeiro', { tipo: 'Saída', categoria: 'Produtos e insumos', descricao: 'Compra: ' + nome + (f.fornecedor.value.trim() ? ' — ' + f.fornecedor.value.trim() : ''), valor: Math.round(c * q * 100) / 100, data: P.hoje(), vencimento: P.hoje(), status: 'Pendente' }, true);
      P.mudou(); j.fechar(); P.aviso('Entrada registrada: ' + q + ' ' + f.unidade.value + ' de ' + nome + '.');
    });
  }
  function baixaManual(produto) {
    var p = P.produtos()[produto]; if (!p) return;
    var lotes = p.lotes.filter(function (l) { return l.saldo > 0; });
    var j = P.janela({ titulo: 'Baixa manual — ' + produto, estreita: true, html: '<form class="grade-form" novalidate>' +
      '<label class="campo inteiro"><span>Lote</span><select name="lote">' + lotes.map(function (l) { return '<option value="' + esc(l.id) + '">' + esc(l.lote || 'sem lote') + ' · ' + l.saldo + ' ' + esc(l.unidade || '') + (l.validade ? ' · val. ' + P.br(l.validade) : '') + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span>Quantidade (pode ser fração)</span><input name="qtd" inputmode="decimal" required></label>' +
      '<label class="campo"><span>Motivo</span><select name="tipo"><option>Uso</option><option>Perda</option><option>Ajuste</option></select></label>' +
      '<label class="campo inteiro"><span>Observação</span><input name="obs" maxlength="300"></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div>' +
      '<div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Dar baixa</button></div></form>' });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    j.el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, q = num(f.qtd.value), l = lotes.filter(function (x) { return x.id === f.lote.value; })[0], erro = j.el.querySelector('[data-erro]');
      if (!l) { erro.textContent = 'Não há lote com saldo.'; erro.hidden = false; return; }
      if (!(q > 0) || q > l.saldo) { erro.textContent = 'A quantidade precisa ser maior que zero e no máximo ' + l.saldo + '.'; erro.hidden = false; return; }
      P.comDesfazer('Baixa registrada.', 'movimentos', [{ antes: null, depois: { data: P.hoje(), estoqueId: l.id, produto: produto, lote: l.lote, quantidade: -q, tipo: f.tipo.value, custo: Number(l.custo) ? Math.round(l.custo * q * 100) / 100 : '', observacao: f.obs.value.trim(), quem: (P.sessao() || {}).email || '' } }]);
      j.fechar();
    });
  }

  // ------------------------------------------------------------ retornos
  function retornos() {
    var r = P.retornos();
    return '<div class="cartao"><h2>Retorno vencendo</h2><p class="suave pequeno" style="margin:4px 0 0">Clientes cujo retorno sugerido chega nos próximos 15 dias e que ainda não marcaram horário. A Camila também recebe uma tarefa por e-mail.</p><div class="lista-linhas">' +
      (r.length ? r.map(function (x) {
        var a = x.ag, txt = 'Olá, ' + P.primeiroNome(a.nome) + '! Está chegando a hora do retorno do seu ' + a.procedimento + '. Quer que eu reserve um horário para você?';
        return '<div><div style="flex:1 1 200px;min-width:0"><b>' + esc(a.nome) + '</b><br><span class="suave pequeno">' + esc(a.procedimento) + ' em ' + P.br(a.data) + ' · retorno por volta de ' + P.br(x.volta) + '</span></div>' +
          (x.volta < P.hoje() ? '<span class="selo selo--vermelho">Passou</span>' : '<span class="selo selo--amarelo">Em breve</span>') +
          (a.telefone ? '<a class="bt bt--contorno bt--pequeno" target="_blank" rel="noopener" href="' + esc(P.whats(a.telefone, txt)) + '">WhatsApp</a>' : '') +
          '<button class="bt bt--pequeno" data-agendar-ret="' + esc(a.id) + '">Agendar</button></div>';
      }).join('') : '<p class="vazio">Nenhum retorno vencendo. Defina o "Retorno sugerido" de cada procedimento no Catálogo.</p>') + '</div></div>';
  }

  function desenhar() {
    var botoes = aba === 'estoque' ? '<button class="bt" data-compra>+ Entrada de compra</button>' : aba === 'pacotes' ? '<button class="bt" data-pacote>+ Novo pacote</button>' : '';
    area.innerHTML = '<div class="cabeca"><h1>Procedimentos e estoque</h1><div class="acoes">' + botoes + '</div></div>' +
      '<div class="abas" role="tablist" aria-label="Partes">' + ABAS.map(function (a) { return '<button type="button" role="tab" data-aba="' + a[0] + '" aria-selected="' + (aba === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' +
      '<div role="tabpanel">' + (aba === 'pacotes' ? pacotes() : aba === 'estoque' ? estoque() : aba === 'retornos' ? retornos() : catalogo()) + '</div>';
  }
  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button, tr[data-proc]'); if (!b) return;
      if (b.hasAttribute('data-aba')) { aba = b.getAttribute('data-aba'); history.replaceState(null, '', '#procedimentos/' + aba); desenhar(); area.querySelector('[data-aba="' + aba + '"]').focus(); }
      else if (b.hasAttribute('data-proc')) editarProc(b.getAttribute('data-proc'));
      else if (b.hasAttribute('data-compra')) compra();
      else if (b.hasAttribute('data-pacote')) P.novoPacote();
      else if (b.hasAttribute('data-baixa-prod')) baixaManual(b.getAttribute('data-baixa-prod'));
      else if (b.hasAttribute('data-agendar-ret')) { var a = P.item('agendamentos', b.getAttribute('data-agendar-ret')); P.novoAgendamento({ clienteId: a.clienteId, procedimentoId: a.procedimentoId }); }
      else if (b.hasAttribute('data-excluir-pacote')) { var k = P.item('pacotes', b.getAttribute('data-excluir-pacote')); P.comDesfazer('Pacote excluído.', 'pacotes', [{ antes: k, depois: Object.assign({}, k, { deletedAt: Date.now() }) }]); }
    });
  }
  P.registrar('procedimentos', {
    titulo: 'Procedimentos e estoque',
    mostrar: function (el, args) {
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area);
      if (ABAS.some(function (a) { return a[0] === args[0]; })) aba = args[0];
      desenhar(); ligar();
    },
    atualizar: function () { desenhar(); },
  });
})();
