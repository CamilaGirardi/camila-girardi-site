// Financeiro: lançamentos, a receber, a pagar, fluxo de caixa, por cliente e categorias.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, aba = 'lancamentos', mes = null;
  var ABAS = [['lancamentos', 'Lançamentos'], ['receber', 'A receber'], ['pagar', 'A pagar'], ['fluxo', 'Fluxo de caixa'], ['clientes', 'Por cliente'], ['categorias', 'Categorias']];
  var CAT = { Entrada: ['Atendimentos', 'Pacotes', 'Vale-presente', 'Produtos', 'Outras entradas'], 'Saída': ['Aluguel', 'Produtos e insumos', 'Equipamentos', 'Marketing', 'Impostos', 'Contas (luz, água, internet)', 'Cursos', 'Repasse parceira', 'Retirada da dona', 'Outras saídas'] };
  var FORMAS = ['Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito', 'Transferência', 'Boleto'];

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
  function corpo() {
    var l = todos(), m = doMes(l);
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
    var mostraMes = ['lancamentos', 'categorias'].indexOf(aba) >= 0;
    var fixas = P.despesasFixas ? P.despesasFixas() : [];
    area.innerHTML = '<div class="cabeca"><h1>Financeiro</h1><div class="acoes">' + (fixas.length ? '<button class="bt bt--contorno" data-fixas>Despesas fixas do mês</button>' : '') + '<button class="bt bt--verde" data-novo="Entrada">+ Entrada</button><button class="bt bt--vermelho" data-novo="Saída">+ Saída</button></div></div>' +
      '<div class="cabeca"><div class="acoes" style="align-items:center"><button class="bt bt--contorno bt--pequeno" data-mes="-1" aria-label="Mês anterior">‹</button><h2 style="font-size:1.1rem;min-width:150px;text-align:center" aria-live="polite">' + nomeMes() + '</h2><button class="bt bt--contorno bt--pequeno" data-mes="1" aria-label="Próximo mês">›</button></div></div>' +
      '<div class="numeros">' +
        '<div class="cartao numero verde"><span>Recebido no mês</span><strong>' + P.moeda(ent) + '</strong></div>' +
        '<div class="cartao numero vermelho"><span>Pago no mês</span><strong>' + P.moeda(sai) + '</strong></div>' +
        '<div class="cartao numero"><span>Saldo do mês</span><strong>' + P.moeda(ent - sai) + '</strong></div>' +
        '<div class="cartao numero' + (venc.length ? ' vermelho' : '') + '"><span>Vencido a receber</span><strong>' + P.moeda(soma(venc)) + '</strong></div>' +
      '</div>' +
      '<div class="abas" role="tablist" aria-label="Visões do financeiro">' + ABAS.map(function (a) { return '<button type="button" role="tab" data-aba="' + a[0] + '" aria-selected="' + (aba === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' +
      (mostraMes ? '' : '') + '<div role="tabpanel">' + corpo() + '</div>';
  }

  // baixa: escolher a data em que o dinheiro entrou/saiu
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
  function formulario(tipo, f) {
    f = f || null; tipo = f ? f.tipo : tipo;
    var ent = tipo === 'Entrada', h = P.hoje(), clientes = P.lista('clientes').sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    var parceiras = P.equipe().filter(function (m) { return m.papel === 'parceira'; });
    var j = P.janela({ titulo: (f ? 'Editar ' : 'Nova ') + (ent ? 'entrada' : 'saída'), html: '<form class="grade-form" novalidate>' +
      '<label class="campo inteiro"><span>Descrição</span><input name="descricao" required maxlength="160" value="' + esc(f ? f.descricao : '') + '"></label>' +
      '<label class="campo"><span>Valor (R$)' + (f ? '' : ' — total, se parcelado') + '</span><input name="valor" required inputmode="decimal" value="' + esc(f ? String(f.valor).replace('.', ',') : '') + '"></label>' +
      '<label class="campo"><span>Categoria</span><input name="categoria" list="cats" maxlength="60" value="' + esc(f ? f.categoria || '' : CAT[tipo][0]) + '"></label><datalist id="cats">' + CAT[tipo].map(function (c) { return '<option value="' + esc(c) + '">'; }).join('') + '</datalist>' +
      '<label class="campo"><span>' + (ent ? 'Data / vencimento' : 'Vencimento') + '</span><input name="vencimento" type="date" required value="' + esc(f ? f.vencimento || f.data : h) + '"></label>' +
      '<label class="campo"><span>Situação</span><select name="status"><option value="Pago"' + (f && f.status === 'Pago' || !f ? ' selected' : '') + '>' + (ent ? 'Já recebido' : 'Já pago') + '</option><option value="Pendente"' + (f && f.status === 'Pendente' ? ' selected' : '') + '>' + (ent ? 'A receber' : 'A pagar') + '</option></select></label>' +
      '<label class="campo"><span>Forma</span><select name="forma"><option value="">—</option>' + FORMAS.map(function (x) { return '<option' + (f && f.forma === x ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
      (ent ? '<div class="campo"><label for="fin-cliente">Cliente</label><div style="display:flex;gap:6px"><select id="fin-cliente" name="clienteId" style="flex:1;min-width:0"><option value="">— nenhuma —</option>' + clientes.map(function (c) { return '<option value="' + esc(c.id) + '"' + (f && f.clienteId === c.id ? ' selected' : '') + '>' + esc(c.nome) + '</option>'; }).join('') + '</select><button type="button" class="bt bt--contorno bt--pequeno" data-nova-cliente>+ Nova cliente</button></div></div>' : '') +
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
      var b = e.target.closest('button, tr[data-editar]'); if (!b) return;
      if (b.hasAttribute('data-baixa')) { e.stopPropagation(); baixa(b.getAttribute('data-baixa')); }
      else if (b.hasAttribute('data-editar')) formulario(null, P.item('financeiro', b.getAttribute('data-editar')));
      else if (b.hasAttribute('data-novo')) formulario(b.getAttribute('data-novo'));
      else if (b.hasAttribute('data-fixas')) lancarFixas();
      else if (b.hasAttribute('data-aba')) { aba = b.getAttribute('data-aba'); history.replaceState(null, '', '#financeiro/' + aba); desenhar(); var t = area.querySelector('[data-aba="' + aba + '"]'); if (t) t.focus(); }
      else if (b.hasAttribute('data-mes')) { mes = P.somarMeses(mes + '-01', +b.getAttribute('data-mes')).slice(0, 7); desenhar(); }
    });
  }
  P.registrar('financeiro', {
    titulo: 'Financeiro',
    mostrar: function (el, args) {
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area);
      mes = mes || P.hoje().slice(0, 7);
      if (ABAS.some(function (a) { return a[0] === args[0]; })) aba = args[0];
      desenhar(); ligar();
      if (args[0] === 'novo') { history.replaceState(null, '', '#financeiro'); formulario('Entrada'); }
    },
    atualizar: function () { desenhar(); },
  });
})();
