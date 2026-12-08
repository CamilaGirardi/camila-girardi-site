// Pedidos LGPD (feitos pela página "Meus dados" do site): prazo de 15 dias, resposta por e-mail, cópia dos dados da cliente
// (arquivo para enviar) e exclusão dos dados pessoais e de saúde. Só a administradora. Tudo fica no registro de acesso.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, dados = null, filtro = 'abertos';
  var ABERTO = { Aberto: 1, 'Em andamento': 1 };

  function carregar() {
    dados = null;
    P.chamar('lgpd').then(function (r) { dados = r.ok ? r : { erro: r.erro || 'erro' }; if (area && area.isConnected) desenhar(); });
  }
  function selo(p) {
    var h = P.hoje();
    if (!ABERTO[p.status]) return '<span class="selo ' + (p.status === 'Respondido' ? 'selo--verde' : 'selo--cinza') + '">' + esc(p.status) + '</span>';
    return '<span class="selo ' + (p.prazo < h ? 'selo--vermelho' : p.prazo <= P.somarDias(h, 3) ? 'selo--amarelo' : '') + '">' + esc(p.status) + ' · prazo ' + P.brCurta(p.prazo) + '</span>';
  }
  function cartao(p) {
    var cid = p.clienteId || p.sugestao, c = cid && P.item('clientes', cid);
    return '<div class="cartao"><div class="linha-acoes" style="justify-content:space-between"><h2 style="margin:0">' + esc(p.tipo) + '</h2>' + selo(p) + '</div>' +
      '<p style="margin:6px 0 0"><b>' + esc(p.nome) + '</b> · ' + esc(p.email) + (p.telefone ? ' · ' + esc(P.telefoneBr(p.telefone)) : '') + '</p>' +
      '<p class="suave pequeno" style="margin:2px 0 0">Pedido ' + esc(p.id) + ' · recebido em ' + esc(P.br(p.criadoEm) + p.criadoEm.slice(10)) + '</p>' +
      (p.detalhes ? '<p style="margin:8px 0 0">“' + esc(p.detalhes) + '”</p>' : '') +
      (c ? '<p class="pequeno" style="margin:8px 0 0">Cliente: <a href="#clientes/' + encodeURIComponent(c.id) + '">' + esc(c.nome) + '</a>' + (p.clienteId ? '' : ' <span class="suave">(achada pelo e-mail; confirme)</span>') + '</p>' : '<p class="pequeno suave" style="margin:8px 0 0">Nenhuma cliente com este e-mail no cadastro.</p>') +
      (p.resposta ? '<details style="margin-top:8px"><summary class="pequeno">Resposta' + (p.respondidoEm ? ' (' + esc(P.br(p.respondidoEm)) + ')' : '') + '</summary><p style="white-space:pre-wrap;margin:6px 0 0">' + esc(p.resposta) + '</p></details>' : '') +
      '<div class="botoes" style="justify-content:flex-start;margin-top:10px"><button type="button" class="bt bt--pequeno" data-responder="' + esc(p.id) + '">Responder</button>' +
        (c ? '<button type="button" class="bt bt--contorno bt--pequeno" data-exportar="' + esc(c.id) + '">Baixar os dados dela</button>' : '') +
        (c && /Exclus/.test(p.tipo) ? '<button type="button" class="bt bt--contorno bt--pequeno" data-apagar="' + esc(c.id) + '">Apagar os dados dela</button>' : '') + '</div></div>';
  }
  function desenhar() {
    var corpo;
    if (!dados) corpo = '<p class="vazio">Carregando…</p>';
    else if (dados.erro) corpo = '<p class="aviso">' + (dados.erro === 'rede' ? 'Sem internet: os pedidos ficam no servidor.' : 'Não foi possível carregar.') + ' <button class="bt bt--link" data-recarregar>Tentar de novo</button></p>';
    else {
      var l = dados.pedidos.filter(function (p) { return filtro === 'todos' || ABERTO[p.status]; });
      corpo = l.length ? l.map(cartao).join('') : '<p class="vazio">' + (filtro === 'todos' ? 'Nenhum pedido ainda.' : 'Nenhum pedido em aberto.') + '</p>';
    }
    area.innerHTML = '<div class="cabeca"><h1>Pedidos LGPD</h1></div>' +
      '<p class="suave" style="margin:0">Pedidos feitos pela página “Meus dados” do site. A lei pede resposta em até 15 dias. Cada pedido também vira uma tarefa e um e-mail para você.</p>' +
      '<div class="filtros" role="group" aria-label="Filtrar"><button type="button" data-filtro="abertos" aria-pressed="' + (filtro === 'abertos') + '">Em aberto</button><button type="button" data-filtro="todos" aria-pressed="' + (filtro === 'todos') + '">Todos</button></div>' + corpo;
  }
  function pedido(id) { return (dados && dados.pedidos || []).filter(function (p) { return p.id === id; })[0]; }
  function responder(p) {
    var clientes = P.lista('clientes').sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); }), cid = p.clienteId || p.sugestao;
    var modelo = /Cópia/.test(p.tipo) ? 'Olá! Segue em anexo a cópia dos seus dados que temos na clínica.' : /Exclus/.test(p.tipo) ? 'Olá! Os seus dados pessoais e de saúde foram apagados do nosso sistema. Os registros financeiros ficam guardados pelo prazo exigido por lei, sem os seus contatos.' : '';
    var j = P.janela({ titulo: 'Responder pedido', html: '<form class="grade-form" novalidate>' +
      '<p class="inteiro" style="margin:0"><b>' + esc(p.tipo) + '</b> — ' + esc(p.nome) + ' (' + esc(p.email) + ')</p>' +
      '<label class="campo"><span>Situação</span><select name="status">' + ['Aberto', 'Em andamento', 'Respondido', 'Recusado'].map(function (s) { return '<option' + (s === (ABERTO[p.status] ? 'Respondido' : p.status) ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span>Cliente no cadastro</span><select name="clienteId"><option value="">— não é cliente —</option>' + clientes.map(function (c) { return '<option value="' + esc(c.id) + '"' + (c.id === cid ? ' selected' : '') + '>' + esc(c.nome) + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo inteiro"><span>Resposta</span><textarea name="resposta" rows="6" maxlength="3000">' + esc(p.resposta || modelo) + '</textarea></label>' +
      '<label class="marcar inteiro"><input type="checkbox" name="enviar" checked><span>Enviar esta resposta por e-mail para ' + esc(p.email) + '</span></label>' +
      (/Cópia/.test(p.tipo) ? '<p class="pequeno suave inteiro" style="margin:0">O e-mail automático não leva anexo. Baixe os dados (botão no pedido) e envie o arquivo pelo seu e-mail, respondendo à cliente.</p>' : '') +
      '<div class="erro-form inteiro" data-erro hidden></div><div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Salvar</button></div></form>' });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    j.el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, er = j.el.querySelector('[data-erro]'), bt = f.querySelector('[type=submit]');
      if (f.enviar.checked && f.resposta.value.trim().length < 5) { er.textContent = 'Escreva a resposta para enviar.'; er.hidden = false; return; }
      bt.disabled = true;
      P.chamar('lgpdResponder', { id: p.id, status: f.status.value, clienteId: f.clienteId.value, resposta: f.resposta.value.trim(), enviar: f.enviar.checked }).then(function (r) {
        bt.disabled = false;
        if (!r.ok) { er.textContent = r.erro === 'rede' ? 'Sem internet.' : 'Não foi possível salvar (' + r.erro + ').'; er.hidden = false; return; }
        j.fechar(); P.aviso(r.enviado ? 'Resposta salva e enviada.' : 'Resposta salva.'); carregar();
      });
    });
  }
  P.exportarCliente = function (cid) {
    P.chamar('exportarCliente', { clienteId: cid }).then(function (r) {
      if (!r.ok) { P.aviso(r.erro === 'rede' ? 'Sem internet.' : r.erro === 'cliente' ? 'Esta cliente ainda não chegou ao servidor.' : 'Não foi possível gerar.', { erro: true }); return; }
      var nome = P.normal(r.dados.cadastro.nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'cliente';
      var blob = new Blob([JSON.stringify(r.dados, null, 2)], { type: 'application/json' }), a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'dados-' + nome + '-' + P.hoje() + '.json';
      a.hidden = true; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      P.aviso('Arquivo com os dados baixado. Envie para a cliente e apague do computador depois.');
    });
  };
  P.apagarCliente = function (cid, depois) {
    var c = P.item('clientes', cid); if (!c) return;
    var j = P.janela({ titulo: 'Apagar os dados de ' + c.nome, estreita: true, html: '<form novalidate style="display:flex;flex-direction:column;gap:12px">' +
      '<p style="margin:0">Isto apaga <b>de vez</b> o nome, contatos, CPF, endereço, ficha de saúde, pré-anamneses, assinaturas e fotos desta cliente. Os lançamentos financeiros continuam (obrigação fiscal), sem os contatos. <b>Não dá para desfazer.</b></p>' +
      '<p class="pequeno suave" style="margin:0">Dica: antes, baixe os dados se a cliente pediu uma cópia.</p>' +
      '<label class="campo"><span>Para confirmar, escreva APAGAR</span><input name="conf" autocomplete="off" maxlength="10"></label>' +
      '<div class="erro-form" data-erro hidden></div><div class="botoes"><button type="button" class="bt bt--contorno" data-cancelar>Voltar</button><button class="bt bt--vermelho" type="submit">Apagar os dados</button></div></form>' });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    j.el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, er = j.el.querySelector('[data-erro]'), bt = f.querySelector('[type=submit]');
      if (f.conf.value.trim() !== 'APAGAR') { er.textContent = 'Escreva APAGAR (em maiúsculas) para confirmar.'; er.hidden = false; return; }
      bt.disabled = true;
      (P.pendentes() ? P.sincronizar() : Promise.resolve()).then(function () { return P.chamar('anonimizarCliente', { clienteId: cid, confirmacao: 'APAGAR' }); }).then(function (r) {
        bt.disabled = false;
        if (!r.ok) { er.textContent = r.erro === 'rede' ? 'Sem internet.' : 'Não foi possível apagar (' + r.erro + ').'; er.hidden = false; return; }
        j.fechar(); P.aviso('Dados apagados' + (r.fotos ? ' (incluindo ' + r.fotos + ' foto(s))' : '') + '.');
        P.sincronizar(); if (depois) depois();
      });
    });
  };
  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-filtro')) { filtro = b.getAttribute('data-filtro'); desenhar(); }
      else if (b.hasAttribute('data-recarregar')) { carregar(); desenhar(); }
      else if (b.hasAttribute('data-responder')) { var p = pedido(b.getAttribute('data-responder')); if (p) responder(p); }
      else if (b.hasAttribute('data-exportar')) P.exportarCliente(b.getAttribute('data-exportar'));
      else if (b.hasAttribute('data-apagar')) P.apagarCliente(b.getAttribute('data-apagar'), carregar);
    });
  }
  P.registrar('lgpd', {
    titulo: 'Pedidos LGPD',
    mostrar: function (el) { area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar(); carregar(); },
    atualizar: function () { if (dados) desenhar(); },
  });
})();
