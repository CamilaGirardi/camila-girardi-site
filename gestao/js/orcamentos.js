// Orçamentos (plano de tratamento): monta o plano depois da avaliação, envia por e-mail (com botão de aceite) ou pelo
// WhatsApp, acompanha quem não respondeu e, quando a cliente aceita, vira pacote de sessões + lançamento no Financeiro.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, filtro = 'abertos';
  var FILTROS = [['abertos', 'Em aberto'], ['aceitos', 'Aceitos'], ['fechados', 'Recusados e vencidos'], ['todos', 'Todos']];
  var COR = { Rascunho: 'cinza', Enviado: 'amarelo', Aceito: 'verde', Recusado: 'vermelho', Expirado: 'cinza' };
  var FORMAS = ['Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito', 'Cartão de crédito parcelado', 'Transferência', 'Boleto'];

  function num(s) { s = String(s == null ? '' : s).trim(); if (!s) return NaN; return Number(s.replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); }
  function itens(o) { try { var l = JSON.parse(o.itens || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; } }
  function subtotal(l) { return l.reduce(function (s, x) { return s + (Number(x.sessoes) || 1) * (Number(x.valor) || 0); }, 0); }
  // situação de verdade: enviado e com a validade passada = vencido
  function situacao(o) { return o.status === 'Enviado' && o.validade && o.validade < P.hoje() ? 'Expirado' : (o.status || 'Rascunho'); }
  function resumo(o) { return itens(o).map(function (x) { return x.procedimento + ((Number(x.sessoes) || 1) > 1 ? ' (' + x.sessoes + 'x)' : ''); }).join(', '); }
  function todos() { return P.lista('orcamentos').sort(function (a, b) { return String(b.criadoEm).localeCompare(String(a.criadoEm)); }); }
  // enviados há 7 dias ou mais sem resposta, e aceitos que ainda não viraram pacote
  P.orcamentosPendentes = function () {
    var lim = P.somarDias(P.hoje(), -7);
    return {
      semResposta: todos().filter(function (o) { return situacao(o) === 'Enviado' && String(o.enviadoEm || o.criadoEm).slice(0, 10) <= lim; }),
      aceitos: todos().filter(function (o) { return o.status === 'Aceito' && !o.pacotes; }),
    };
  };
  function textoWhats(o) {
    var c = P.item('clientes', o.clienteId) || { nome: o.nome };
    return 'Olá, ' + P.primeiroNome(c.nome) + '! Como combinamos na avaliação, segue o seu plano:\n' +
      itens(o).map(function (x) { var n = Number(x.sessoes) || 1; return '• ' + x.procedimento + (n > 1 ? ' — ' + n + ' sessões' : '') + ': ' + P.moeda(n * (Number(x.valor) || 0)); }).join('\n') +
      (Number(o.desconto) ? '\nDesconto: − ' + P.moeda(o.desconto) : '') + '\nTotal: ' + P.moeda(o.total) + (o.validade ? '\nVálido até ' + P.br(o.validade) + '.' : '') +
      (o.observacao ? '\n' + o.observacao : '') + '\nQualquer dúvida, é só me chamar!';
  }

  function lista() {
    var l = todos().filter(function (o) {
      var st = situacao(o);
      return filtro === 'todos' || (filtro === 'abertos' ? st === 'Rascunho' || st === 'Enviado' : filtro === 'aceitos' ? st === 'Aceito' : st === 'Recusado' || st === 'Expirado');
    });
    var pend = P.orcamentosPendentes();
    var aberto = todos().filter(function (o) { return ['Rascunho', 'Enviado'].indexOf(situacao(o)) >= 0; }).reduce(function (s, o) { return s + Number(o.total || 0); }, 0);
    var mes = P.hoje().slice(0, 7), doMes = todos().filter(function (o) { return String(o.criadoEm).slice(0, 7) === mes; });
    var aceitosMes = doMes.filter(function (o) { return o.status === 'Aceito'; }).length;
    return '<div class="numeros">' +
      '<div class="cartao numero"><span>Em aberto</span><strong>' + P.moeda(aberto) + '</strong></div>' +
      '<div class="cartao numero verde"><span>Aceitos no mês</span><strong>' + aceitosMes + ' de ' + doMes.length + '</strong></div>' +
      '<div class="cartao numero' + (pend.semResposta.length ? ' vermelho' : '') + '"><span>Sem resposta há 7 dias ou mais</span><strong>' + pend.semResposta.length + '</strong></div>' +
      '<div class="cartao numero' + (pend.aceitos.length ? ' vermelho' : '') + '"><span>Aceitos para virar pacote</span><strong>' + pend.aceitos.length + '</strong></div></div>' +
      '<div class="abas" role="tablist" aria-label="Filtro dos orçamentos">' + FILTROS.map(function (f) { return '<button type="button" role="tab" data-filtro="' + f[0] + '" aria-selected="' + (filtro === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<div role="tabpanel">' + (l.length ? '<div class="cartao tabela" tabindex="0" role="region" aria-label="Orçamentos (arraste para o lado)"><table><thead><tr><th>Cliente</th><th>Plano</th><th>Situação</th><th>Validade</th><th class="valor">Total</th></tr></thead><tbody>' + l.map(function (o) {
        var st = situacao(o), velho = pend.semResposta.indexOf(o) >= 0;
        return '<tr class="clicavel" data-orc="' + esc(o.id) + '"><td><button type="button" class="bt bt--link" style="padding:0;text-align:left" data-orc="' + esc(o.id) + '">' + esc(o.nome) + '</button><br><span class="suave pequeno">' + P.br(o.criadoEm) + '</span></td><td>' + esc(resumo(o)) + '</td>' +
          '<td><span class="selo selo--' + (COR[st] || 'cinza') + '">' + esc(st) + '</span>' + (velho ? ' <span class="selo selo--vermelho">sem resposta</span>' : '') + (o.status === 'Aceito' && !o.pacotes ? ' <span class="selo selo--amarelo">virar pacote</span>' : '') + '</td>' +
          '<td>' + (o.validade ? P.br(o.validade) : '—') + '</td><td class="valor"><b>' + P.moeda(o.total) + '</b></td></tr>';
      }).join('') + '</tbody></table></div>' : '<div class="cartao"><p class="vazio">Nenhum orçamento aqui.</p></div>') + '</div>';
  }
  function desenhar() {
    area.innerHTML = '<div class="cabeca"><h1>Orçamentos</h1><div class="acoes"><button class="bt" type="button" data-novo-orc>+ Novo orçamento</button></div></div>' +
      '<p class="suave" style="margin:0">Depois da avaliação, monte o plano de tratamento e envie. A cliente aceita pelo botão do e-mail (ou te responde no WhatsApp); aí é só tocar em “Virar pacote”.</p>' + lista();
  }

  // ------------------------------------------------------------ novo / editar
  P.novoOrcamento = function (pre, o) {
    pre = pre || {}; o = o || null;
    var procs = P.procedimentos(), clientes = P.lista('clientes').sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    var ls = o ? itens(o) : [{}], cid = o ? o.clienteId : pre.clienteId || '';
    var linha = function (x) {
      return '<div class="grade-form" data-item style="align-items:end;border-top:1px solid #F1E7DF;padding-top:10px">' +
        '<label class="campo"><span>Procedimento</span><select name="proc"><option value="">Escolha…</option>' + procs.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === x.procedimentoId ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select></label>' +
        '<label class="campo"><span>Sessões</span><input name="sessoes" inputmode="numeric" value="' + esc(x.sessoes || 1) + '"></label>' +
        '<label class="campo"><span>Valor por sessão (R$)</span><input name="valor" inputmode="decimal" value="' + esc(x.valor ? String(x.valor).replace('.', ',') : '') + '"></label>' +
        '<button type="button" class="bt bt--link" data-tirar-item>Remover</button></div>';
    };
    var j = P.janela({ titulo: o ? 'Editar orçamento' : 'Novo orçamento', html: '<form novalidate>' +
      '<div class="campo"><label for="orc-cliente">Cliente</label><div style="display:flex;gap:6px"><select id="orc-cliente" name="clienteId" required style="flex:1;min-width:0"><option value="">Escolha…</option>' + clientes.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === cid ? ' selected' : '') + '>' + esc(c.nome) + '</option>'; }).join('') + '</select><button type="button" class="bt bt--contorno bt--pequeno" data-nova-cliente>+ Nova cliente</button></div></div>' +
      '<div data-itens>' + ls.map(linha).join('') + '</div>' +
      '<div class="botoes" style="justify-content:flex-start;margin-top:6px"><button type="button" class="bt bt--contorno bt--pequeno" data-mais-item>+ Outro procedimento</button></div>' +
      '<div class="grade-form" style="margin-top:10px">' +
        '<label class="campo"><span>Desconto (R$)</span><input name="desconto" inputmode="decimal" value="' + esc(o && Number(o.desconto) ? String(o.desconto).replace('.', ',') : '') + '"></label>' +
        '<label class="campo"><span>Válido até</span><input name="validade" type="date" required value="' + esc(o && o.validade || P.somarDias(P.hoje(), 15)) + '"></label>' +
        '<label class="campo inteiro"><span>Observação para a cliente</span><input name="observacao" maxlength="500" value="' + esc(o ? o.observacao || '' : '') + '" placeholder="Ex.: sessões a cada 30 dias"></label>' +
      '</div>' +
      '<p class="total-orc" aria-live="polite" data-total style="font-size:1.1rem;margin:10px 0 0"></p>' +
      '<div class="erro-form" data-erro hidden></div>' +
      '<div class="botoes"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Salvar</button></div></form>' });
    var f = j.el.querySelector('form'), erro = j.el.querySelector('[data-erro]'), box = j.el.querySelector('[data-itens]');
    function ler() {
      return P.$$('[data-item]', f).map(function (ln) {
        var p = procs.filter(function (x) { return x.id === ln.querySelector('[name=proc]').value; })[0];
        return p ? { procedimentoId: p.id, procedimento: p.nome, sessoes: Math.max(1, Math.round(Number(ln.querySelector('[name=sessoes]').value) || 1)), valor: Math.round((num(ln.querySelector('[name=valor]').value) || 0) * 100) / 100 } : null;
      }).filter(Boolean);
    }
    function total() {
      var l = ler(), sub = subtotal(l), d = num(f.desconto.value) || 0;
      j.el.querySelector('[data-total]').innerHTML = 'Total: <b>' + P.moeda(Math.max(0, sub - d)) + '</b>' + (d ? ' <span class="suave pequeno">(' + P.moeda(sub) + ' − ' + P.moeda(d) + ')</span>' : '');
    }
    f.addEventListener('change', function (e) {
      if (e.target.name === 'proc') {
        var p = procs.filter(function (x) { return x.id === e.target.value; })[0], v = e.target.closest('[data-item]').querySelector('[name=valor]');
        if (p && p.preco > 0 && !v.value) v.value = String(p.preco).replace('.', ',');
      }
      total();
    });
    f.addEventListener('input', total);
    f.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-mais-item')) { var tmp = document.createElement('div'); tmp.innerHTML = linha({}); box.appendChild(tmp.firstChild); box.lastChild.querySelector('select').focus(); }
      else if (b.hasAttribute('data-tirar-item')) { if (box.children.length > 1) { b.closest('[data-item]').remove(); total(); } }
      else if (b.hasAttribute('data-cancelar')) j.fechar();
      else if (b.hasAttribute('data-nova-cliente')) P.novaCliente().then(function (c) { if (!c) return; var op = document.createElement('option'); op.value = c.id; op.textContent = c.nome; f.clienteId.appendChild(op); f.clienteId.value = c.id; });
    });
    total();
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var l = ler(), c = P.item('clientes', f.clienteId.value), d = num(f.desconto.value) || 0, sub = subtotal(l);
      function err(t) { erro.textContent = t; erro.hidden = false; }
      if (!c) return err('Escolha a cliente.');
      if (!l.length) return err('Escolha pelo menos um procedimento.');
      if (l.some(function (x) { return !(x.valor > 0); })) return err('Informe o valor de cada procedimento.');
      if (d < 0 || d >= sub) return err('O desconto precisa ser menor que o total.');
      if (!f.validade.value) return err('Informe a validade.');
      var item = Object.assign({}, o || {}, { clienteId: c.id, nome: c.nome, itens: JSON.stringify(l), desconto: Math.round(d * 100) / 100, total: Math.round((sub - d) * 100) / 100, validade: f.validade.value, observacao: f.observacao.value.trim(), status: o ? (o.status === 'Expirado' ? 'Enviado' : o.status) : 'Rascunho' });
      var salvo = P.salvar('orcamentos', item);
      j.fechar(); P.aviso(o ? 'Orçamento atualizado.' : 'Orçamento criado. Agora é só enviar.');
      if (!o) abrir(salvo.id);
    });
  };

  // ------------------------------------------------------------ detalhes
  function abrir(id) {
    var o = P.item('orcamentos', id); if (!o) return;
    var st = situacao(o), c = P.item('clientes', o.clienteId), l = itens(o), aberto = st === 'Rascunho' || st === 'Enviado' || st === 'Expirado';
    var j = P.janela({ titulo: 'Orçamento — ' + o.nome, html:
      '<p style="margin:0"><span class="selo selo--' + (COR[st] || 'cinza') + '">' + esc(st) + '</span>' + (o.enviadoEm ? ' <span class="suave pequeno">enviado em ' + P.br(o.enviadoEm) + '</span>' : '') + (o.respondidoEm ? ' <span class="suave pequeno">· respondido em ' + P.br(o.respondidoEm) + '</span>' : '') + '</p>' +
      '<div class="tabela" tabindex="0" role="region" aria-label="Itens do orçamento"><table><thead><tr><th>Procedimento</th><th>Sessões</th><th class="valor">Por sessão</th><th class="valor">Subtotal</th></tr></thead><tbody>' +
        l.map(function (x) { var n = Number(x.sessoes) || 1; return '<tr><td>' + esc(x.procedimento) + '</td><td>' + n + '</td><td class="valor">' + P.moeda(x.valor) + '</td><td class="valor">' + P.moeda(n * x.valor) + '</td></tr>'; }).join('') +
        '</tbody><tfoot>' + (Number(o.desconto) ? '<tr><th colspan="3">Desconto</th><th class="valor">− ' + P.moeda(o.desconto) + '</th></tr>' : '') + '<tr><th colspan="3">Total</th><th class="valor">' + P.moeda(o.total) + '</th></tr></tfoot></table></div>' +
      '<p class="pequeno" style="margin:0">Válido até ' + P.br(o.validade) + (o.observacao ? ' · ' + esc(o.observacao) : '') + '</p>' +
      (o.pacotes ? '<p class="aviso-info" style="margin:0">Já virou pacote e entrou no Financeiro.</p>' : '') +
      '<div class="botoes" style="justify-content:flex-start">' +
        (aberto ? (c && c.email ? '<button type="button" class="bt" data-enviar>' + (o.enviadoEm ? 'Reenviar por e-mail' : 'Enviar por e-mail') + '</button>' : '') + (c && c.telefone ? '<a class="bt bt--contorno" target="_blank" rel="noopener" data-whats-orc href="' + esc(P.whats(c.telefone, textoWhats(o))) + '">WhatsApp</a>' : '') : '') +
        (o.status === 'Aceito' && !o.pacotes ? '<button type="button" class="bt bt--verde" data-pacote>Virar pacote</button>' : '') +
      '</div>' +
      '<div class="botoes" style="justify-content:flex-start">' +
        (aberto ? '<button type="button" class="bt bt--contorno bt--pequeno" data-aceito>Ela aceitou (pelo WhatsApp)</button><button type="button" class="bt bt--contorno bt--pequeno" data-recusado>Ela recusou</button><button type="button" class="bt bt--link" data-editar>Editar</button>' : '') +
        (!o.pacotes ? '<button type="button" class="bt bt--link" data-excluir>Excluir</button>' : '') +
      '</div>' });
    function mudar(campos, txt) { var antes = P.item('orcamentos', id); P.comDesfazer(txt, 'orcamentos', [{ antes: antes, depois: Object.assign({}, antes, campos) }]); }
    j.el.addEventListener('click', function (e) {
      var b = e.target.closest('button, a'); if (!b) return;
      if (b.hasAttribute('data-whats-orc')) { j.fechar(); if (o.status === 'Rascunho') mudar({ status: 'Enviado', enviadoEm: P.agoraTxt() }, 'Marcado como enviado pelo WhatsApp.'); }
      else if (b.hasAttribute('data-enviar')) {
        if (!navigator.onLine) { P.aviso('Precisa de internet para enviar o e-mail.', { erro: true }); return; }
        b.disabled = true;
        (P.pendentes() ? P.sincronizar() : Promise.resolve()).then(function () { return P.chamar('enviarOrcamento', { id: id }); }).then(function (r) {
          b.disabled = false;
          if (!r.ok) { P.aviso({ semEmail: 'A cliente não tem e-mail: envie pelo WhatsApp.', usado: 'Este orçamento já foi respondido.', invalido: 'O orçamento ainda está sincronizando. Tente de novo em instantes.', rede: 'Sem internet.' }[r.erro] || 'Não foi possível enviar.', { erro: true }); return; }
          P.receber('orcamentos', r.item); j.fechar(); P.aviso('Orçamento enviado para ' + (c.email || 'a cliente') + '.');
        });
      }
      else if (b.hasAttribute('data-aceito')) { j.fechar(); mudar({ status: 'Aceito', respondidoEm: P.agoraTxt() }, 'Orçamento marcado como aceito.'); virarPacote(id); }
      else if (b.hasAttribute('data-recusado')) { j.fechar(); mudar({ status: 'Recusado', respondidoEm: P.agoraTxt() }, 'Orçamento marcado como recusado.'); }
      else if (b.hasAttribute('data-editar')) { j.fechar(); P.novoOrcamento({}, o); }
      else if (b.hasAttribute('data-pacote')) { j.fechar(); virarPacote(id); }
      else if (b.hasAttribute('data-excluir')) { j.fechar(); mudar({ deletedAt: Date.now() }, 'Orçamento excluído.'); }
    });
  }
  P.abrirOrcamento = abrir;

  // aceito: cria um pacote por procedimento (com a parte do desconto) e lança o pagamento no Financeiro
  function virarPacote(id) {
    var o = P.item('orcamentos', id); if (!o) return;
    var h = P.hoje();
    var j = P.janela({ titulo: 'Virar pacote', estreita: true, html: '<form class="grade-form" novalidate>' +
      '<p class="inteiro" style="margin:0">' + esc(resumo(o)) + ' · <b>' + P.moeda(o.total) + '</b></p>' +
      '<label class="campo"><span>Forma de pagamento</span><select name="forma">' + FORMAS.map(function (x) { return '<option>' + x + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span>Parcelas</span><select name="parcelas">' + [1, 2, 3, 4, 5, 6, 10, 12].map(function (n) { return '<option value="' + n + '">' + (n === 1 ? 'À vista' : n + 'x (uma por mês)') + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span>Primeiro pagamento</span><select name="status"><option value="Pago">Já recebido</option><option value="Pendente">A receber</option></select></label>' +
      '<label class="campo"><span>Data</span><input type="date" name="data" value="' + h + '"></label>' +
      '<label class="campo inteiro"><span>Validade do pacote</span><input type="date" name="validade" value="' + P.somarMeses(h, 12) + '"></label>' +
      '<p class="pequeno suave inteiro" style="margin:0">No cartão parcelado a maquininha costuma pagar tudo de uma vez: use “À vista” com a forma “Cartão de crédito parcelado”, e a taxa é descontada no lucro.</p>' +
      '<div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Agora não</button><button class="bt" type="submit">Criar pacote e lançar</button></div></form>' });
    var f = j.el.querySelector('form');
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var l = itens(o), sub = subtotal(l), fator = sub > 0 ? Number(o.total) / sub : 1, ids = [];
      l.forEach(function (x) {
        var n = Number(x.sessoes) || 1;
        var k = P.salvar('pacotes', { clienteId: o.clienteId, procedimentoId: x.procedimentoId, procedimento: x.procedimento, sessoes: n, valor: Math.round(n * x.valor * fator * 100) / 100, validade: f.validade.value, observacao: 'Orçamento ' + o.id }, true);
        ids.push(k.id);
      });
      var n = Number(f.parcelas.value) || 1, cent = Math.round(Number(o.total) * 100), cada = Math.floor(cent / n), grupo = n > 1 ? P.novoId('G') : '', d0 = f.data.value || h;
      for (var i = 0; i < n; i++) {
        var venc = P.somarMeses(d0, i), st = i === 0 ? f.status.value : 'Pendente', valor = (i === n - 1 ? cent - cada * (n - 1) : cada) / 100;
        P.salvar('financeiro', { tipo: 'Entrada', descricao: 'Pacote — ' + resumo(o), categoria: 'Pacotes', clienteId: o.clienteId, forma: f.forma.value, status: st, data: venc, vencimento: venc, pagoEm: st === 'Pago' ? venc : '', valor: valor, grupo: grupo, parcela: n > 1 ? (i + 1) + '/' + n : '', referencia: o.id }, true);
      }
      P.salvar('orcamentos', Object.assign({}, P.item('orcamentos', id), { status: 'Aceito', respondidoEm: o.respondidoEm || P.agoraTxt(), pacotes: ids.join(',') }));
      j.fechar(); P.aviso(ids.length + ' pacote(s) criado(s) e ' + (n > 1 ? n + ' parcelas lançadas' : 'pagamento lançado') + ' no Financeiro.');
    });
  }

  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button, tr[data-orc]'); if (!b) return;
      if (b.hasAttribute('data-novo-orc')) P.novoOrcamento();
      else if (b.hasAttribute('data-orc')) abrir(b.getAttribute('data-orc'));
      else if (b.hasAttribute('data-filtro')) { filtro = b.getAttribute('data-filtro'); desenhar(); area.querySelector('[data-filtro="' + filtro + '"]').focus(); }
    });
  }
  P.registrar('orcamentos', {
    titulo: 'Orçamentos',
    mostrar: function (el, args) {
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area);
      if (FILTROS.some(function (f) { return f[0] === args[0]; })) filtro = args[0];
      desenhar(); ligar();
      if (args[0] === 'novo') { history.replaceState(null, '', '#orcamentos'); P.novoOrcamento({ clienteId: args[1] || '' }); }
      else if (args[0] && P.item('orcamentos', args[0])) abrir(args[0]);
    },
    atualizar: function () { desenhar(); },
  });
})();
