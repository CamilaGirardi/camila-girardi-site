// Início: números do dia e do mês, próximos atendimentos, pedidos do site, tarefas, alertas e pendências do servidor
// (pré-anamneses para revisar ou que faltam, pedidos LGPD, cópia de segurança atrasada).
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, pend = null;
  function carregarPend() {
    if (!navigator.onLine) return;
    P.chamar('pendencias').then(function (r) { if (!r.ok) return; pend = r; if (area && area.isConnected) desenhar(); });
  }
  function pendencias() {
    var out = [], p = pend; if (!p) return out;
    (p.revisar || []).forEach(function (a) { out.push('<div><span class="selo selo--amarelo">Pré-anamnese</span><span style="flex:1">' + esc(a.nome) + ' respondeu · atendimento ' + P.brCurta(a.data) + ' ' + esc(a.hora) + ' — falta revisar</span><a class="bt bt--link" href="#atendimento/' + encodeURIComponent(a.id) + '">Revisar</a></div>'); });
    (p.semAnamnese || []).forEach(function (a) { out.push('<div><span class="selo">Pré-anamnese</span><span style="flex:1">' + esc(a.nome) + ' ainda não respondeu · ' + P.brCurta(a.data) + ' ' + esc(a.hora) + '</span><button class="bt bt--link" data-anam="' + esc(a.id) + '">Enviar pelo WhatsApp</button></div>'); });
    if (p.lgpd && p.lgpd.abertos) out.push('<div><span class="selo selo--vermelho">LGPD</span><span style="flex:1">' + p.lgpd.abertos + ' pedido(s) sobre dados pessoais em aberto' + (p.lgpd.prazo ? ' · prazo ' + P.brCurta(p.lgpd.prazo) : '') + '</span><a class="bt bt--link" href="#lgpd">Responder</a></div>');
    if (p.backup && p.backup.atrasado) out.push('<div><span class="selo selo--vermelho">Cópia</span><span style="flex:1">A cópia de segurança não roda há mais de 2 dias' + (p.backup.ultimo ? ' (última ' + P.brCurta(p.backup.ultimo) + ')' : '') + '</span><a class="bt bt--link" href="#configuracoes/sistema">Ver</a></div>');
    return out;
  }

  P.vencido = function (f) { return f.status === 'Pendente' && (f.vencimento || f.data) < P.hoje(); };
  function nums() {
    var h = P.hoje(), mes = h.slice(0, 7), fin = P.lista('financeiro');
    var hoje = P.agendamentos(function (a) { return a.data === h && P.ocupa(a); });
    var fat = fin.filter(function (f) { return f.tipo === 'Entrada' && f.status === 'Pago' && String(f.pagoEm || f.data).slice(0, 7) === mes; }).reduce(function (s, f) { return s + Number(f.valor || 0); }, 0);
    var receber = fin.filter(function (f) { return f.tipo === 'Entrada' && f.status === 'Pendente'; }).reduce(function (s, f) { return s + Number(f.valor || 0); }, 0);
    return { hoje: hoje, pedidos: P.pedidosAbertos(), fat: fat, receber: receber };
  }
  function linhaAg(a) {
    return '<div><b style="width:52px">' + esc(a.hora) + '</b><div style="flex:1 1 160px;min-width:0">' + (a.clienteId && P.item('clientes', a.clienteId) ? '<a class="nome-cli" href="#clientes/' + encodeURIComponent(a.clienteId) + '"><b>' + esc(a.nome) + '</b></a>' : '<b>' + esc(a.nome) + '</b>') + '<br><span class="suave pequeno">' + esc(a.procedimento) + (a.data !== P.hoje() ? ' · ' + P.SEMANA[P.dataDe(a.data).getDay()] + ' ' + P.brCurta(a.data) : '') + '</span></div>' +
      P.selo(a.status) + (a.status === 'Confirmado' && a.data === P.hoje() ? '<a class="bt bt--pequeno" href="#atendimento/' + encodeURIComponent(a.id) + '">Atender</a>' : '') + '<button class="bt bt--link" data-ag="' + esc(a.id) + '">Abrir</button></div>';
  }
  function alertas() {
    var out = [], h = P.hoje(), fin = P.lista('financeiro');
    out = out.concat(pendencias());
    if ((P.sessao() || {}).soEmail) out.push('<div><span class="selo selo--vermelho">Segurança</span><span style="flex:1">O painel está entrando só com o e-mail, sem senha (temporário). Quem souber o e-mail entra.</span></div>');
    var orc = P.orcamentosPendentes ? P.orcamentosPendentes() : { semResposta: [], aceitos: [] };
    if (orc.aceitos.length) out.push('<div><span class="selo selo--verde">Orçamento</span><span style="flex:1">' + orc.aceitos.length + ' orçamento(s) aceito(s) para virar pacote: ' + orc.aceitos.slice(0, 3).map(function (o) { return esc(P.primeiroNome(o.nome)); }).join(', ') + '</span><a class="bt bt--link" href="#orcamentos/aceitos">Ver</a></div>');
    if (orc.semResposta.length) out.push('<div><span class="selo selo--amarelo">Orçamento</span><span style="flex:1">' + orc.semResposta.length + ' orçamento(s) sem resposta há 7 dias ou mais: ' + orc.semResposta.slice(0, 3).map(function (o) { return esc(P.primeiroNome(o.nome)); }).join(', ') + '</span><a class="bt bt--link" href="#orcamentos">Ver</a></div>');
    var venc = fin.filter(P.vencido);
    if (venc.length) out.push('<div><span class="selo selo--vermelho">Financeiro</span><span style="flex:1">' + venc.length + ' conta(s) vencida(s) · ' + P.moeda(venc.reduce(function (s, f) { return s + Number(f.valor || 0); }, 0)) + '</span><a class="bt bt--link" href="#financeiro/receber">Ver</a></div>');
    var sinais = P.agendamentos(function (a) { return a.status === 'Aguardando sinal' && a.data >= h; });
    if (sinais.length) out.push('<div><span class="selo selo--amarelo">Sinal</span><span style="flex:1">' + sinais.length + ' pedido(s) esperando o Pix do sinal</span><a class="bt bt--link" href="#agenda">Ver</a></div>');
    var ontem = P.agendamentos(function (a) { return a.status === 'Confirmado' && a.data < h; });
    if (ontem.length) out.push('<div><span class="selo">Agenda</span><span style="flex:1">' + ontem.length + ' atendimento(s) passado(s) sem marcar se foi realizado ou falta</span><button class="bt bt--link" data-ag="' + esc(ontem[0].id) + '">Marcar</button></div>');
    var md = h.slice(5), fim = P.somarDias(h, 7).slice(5);
    var aniv = P.lista('clientes').filter(function (c) { var n = String(c.nascimento || '').slice(5); return n && (fim >= md ? n >= md && n <= fim : n >= md || n <= fim); });
    var ret = P.retornos ? P.retornos() : [];
    if (ret.length) out.push('<div><span class="selo">Retorno</span><span style="flex:1">' + ret.length + ' cliente(s) com retorno chegando sem horário marcado</span><a class="bt bt--link" href="#procedimentos/retornos">Ver</a></div>');
    if (P.alertasControles) out = out.concat(P.alertasControles());
    var est = P.alertasEstoque ? P.alertasEstoque() : { baixo: [], vencendo: [] };
    if (est.baixo.length) out.push('<div><span class="selo selo--amarelo">Estoque</span><span style="flex:1">Estoque baixo: ' + est.baixo.slice(0, 4).map(function (p) { return esc(p.produto); }).join(', ') + (est.baixo.length > 4 ? '…' : '') + '</span><a class="bt bt--link" href="#procedimentos/estoque">Ver</a></div>');
    if (est.vencendo.length) out.push('<div><span class="selo selo--vermelho">Validade</span><span style="flex:1">' + est.vencendo.length + ' lote(s) vencendo em até 30 dias</span><a class="bt bt--link" href="#procedimentos/estoque">Ver</a></div>');
    var pac = P.lista('pacotes').filter(function (k) { var r = Number(k.sessoes) - P.sessoesUsadas(k.id); return r > 0 && r <= 1 && (!k.validade || k.validade >= h); });
    if (pac.length) out.push('<div><span class="selo">Pacote</span><span style="flex:1">' + pac.length + ' pacote(s) com 1 sessão restante: hora de oferecer a renovação</span><a class="bt bt--link" href="#procedimentos/pacotes">Ver</a></div>');
    var sum = P.sumidas ? P.sumidas().filter(function (x) { return !x.c.contatoEm || x.c.contatoEm < P.somarDias(h, -30); }) : [];
    if (sum.length) out.push('<div><span class="selo selo--cinza">Sumidas</span><span style="flex:1">' + sum.length + ' cliente(s) sem voltar há meses: ' + sum.slice(0, 3).map(function (x) { return esc(P.primeiroNome(x.c.nome)); }).join(', ') + (sum.length > 3 ? '…' : '') + '</span><a class="bt bt--link" href="#relacionamento/sumidas">Chamar</a></div>');
    aniv.forEach(function (c) { out.push('<div><span class="selo selo--verde">Aniversário</span><span style="flex:1">' + esc(c.nome) + ' · ' + P.brCurta('0000-' + c.nascimento.slice(5)) + '</span>' + (c.telefone ? '<a class="bt bt--link" target="_blank" rel="noopener" href="' + esc(P.whats(c.telefone, 'Feliz aniversário, ' + P.primeiroNome(c.nome) + '! 🎉 Um abraço da Camila Girardi Estética Avançada.')) + '">Parabenizar</a>' : '') + '</div>'); });
    return out;
  }
  // "Fazer hoje": o que tem hora (pré-anamnese, pedido de dados com prazo legal, Pix do sinal, agenda sem marcar, geladeira e limpeza).
  // O resto (estoque, aniversários, sumidas, cópia de segurança…) fica em "Quando puder", fechado.
  var DE_HOJE = /class="selo[^"]*">(Pré-anamnese|LGPD|Sinal|Agenda|Geladeira|Limpeza)</;
  function separar(lst) { return { hoje: lst.filter(function (x) { return DE_HOJE.test(x); }), depois: lst.filter(function (x) { return !DE_HOJE.test(x); }) }; }
  function metas() {
    var c = P.catalogo().config || {};
    if (!(Number(c.metaFaturamento) > 0 || Number(c.metaAtendimentos) > 0) || !P.numerosPeriodo) return '';
    var n = P.numerosPeriodo(P.hoje().slice(0, 7), 'mes'), d = new Date(), dias = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    var proj = n.receitas / d.getDate() * dias;
    return '<div class="cartao"><h2>Metas do mês</h2>' + P.metasHtml(n) + (Number(c.metaFaturamento) > 0 ? '<p class="pequeno suave" style="margin:4px 0 0">No ritmo atual, o mês fecha em <b>' + P.moeda(proj) + '</b>' + (proj >= Number(c.metaFaturamento) ? ' — acima da meta. 👏' : '.') + '</p>' : '') + '</div>';
  }
  function tarefas() {
    var eu = (P.sessao() || {}).email;
    var t = P.lista('tarefas').filter(function (x) { return x.status !== 'Feita' && (P.admin() || x.responsavel === eu); }).sort(function (a, b) { return String(a.prazo || '9999').localeCompare(String(b.prazo || '9999')); });
    return t.length ? t.map(function (x) {
      var atr = x.prazo && x.prazo < P.hoje();
      return '<div><label class="marcar" style="flex:1;min-width:0"><input type="checkbox" data-feita="' + esc(x.id) + '"><span>' + esc(x.titulo) + (x.prazo ? ' <span class="selo' + (atr ? ' selo--vermelho' : '') + '">' + P.brCurta(x.prazo) + '</span>' : '') + '</span></label><button class="bt bt--link" data-excluir-tarefa="' + esc(x.id) + '" aria-label="Excluir tarefa ' + esc(x.titulo) + '">Excluir</button></div>';
    }).join('') : '<p class="vazio">Nenhuma tarefa aberta.</p>';
  }
  function desenhar() {
    var n = nums(), h = P.hoje(), d = new Date(), s = P.sessao() || {};
    var prox = P.agendamentos(function (a) { return a.data >= h && a.data <= P.somarDias(h, 1) && P.ocupa(a) && a.status !== 'Realizado' && a.status !== 'Faltou'; });
    var adm = P.admin(), al = adm ? separar(alertas()) : null;
    var saud = d.getHours() < 12 ? 'Bom dia' : d.getHours() < 18 ? 'Boa tarde' : 'Boa noite';
    area.innerHTML = '<div class="cabeca"><div><h1>' + saud + ', ' + esc(P.primeiroNome(s.nome) || 'Camila') + '</h1><p class="suave" style="margin:4px 0 0">' + P.SEMANA_LONGA[d.getDay()] + ', ' + d.getDate() + ' de ' + P.MESES[d.getMonth()] + '</p></div>' +
      (adm ? '<div class="acoes"><button class="bt" data-novo-ag>+ Agendamento</button><button class="bt bt--contorno" data-nova-cli>+ Cliente</button><a class="bt bt--contorno" href="#financeiro/novo">+ Lançamento</a></div>' : '<div class="acoes"><a class="bt" href="#atendimento">Modo atendimento</a><a class="bt bt--contorno" href="#parceria">Meu extrato</a></div>') + '</div>' +
      '<div class="colunas"><div class="larga" style="display:flex;flex-direction:column;gap:18px">' +
        '<div class="cartao"><h2>Hoje e amanhã</h2><div class="lista-linhas">' + (prox.length ? prox.map(linhaAg).join('') : '<p class="vazio">Nenhum atendimento hoje nem amanhã.</p>') + '</div></div>' +
      (!adm ? '' : '<div class="numeros numeros--compactos">' +
        '<a class="cartao numero" href="#agenda/dia/' + h + '" style="text-decoration:none;color:inherit"><span>Atendimentos hoje</span><strong>' + n.hoje.length + '</strong></a>' +
        '<a class="cartao numero" href="#agenda" style="text-decoration:none;color:inherit"><span>Pedidos esperando resposta</span><strong>' + n.pedidos.length + '</strong></a>' +
        '<a class="cartao numero verde" href="#financeiro" style="text-decoration:none;color:inherit"><span>Recebido no mês</span><strong>' + P.moeda(n.fat) + '</strong></a>' +
        '<a class="cartao numero" href="#financeiro/receber" style="text-decoration:none;color:inherit"><span>A receber</span><strong>' + P.moeda(n.receber) + '</strong></a>' +
      '</div>') +

        (!adm ? '' : '<div class="cartao"><h2>Pedidos do site</h2><div class="lista-linhas">' + (n.pedidos.length ? n.pedidos.map(function (a) { return linhaAg(a).replace('<button class="bt bt--link"', '<button class="bt bt--verde bt--pequeno" data-confirmar="' + esc(a.id) + '">Confirmar</button><button class="bt bt--link"'); }).join('') : '<p class="vazio">Nenhum pedido esperando.</p>') + '</div></div>') +
      '</div><div class="estreita">' +
        (!adm && pendencias().length ? '<div class="cartao"><h2>Pendências</h2><div class="lista-linhas">' + pendencias().join('') + '</div></div>' : '') +
        (!adm && P.alertasControles && P.alertasControles().length ? '<div class="cartao"><h2>Geladeira e limpeza</h2><div class="lista-linhas">' + P.alertasControles().join('') + '</div></div>' : '') +
        (adm ? '<div class="cartao"><h2>Fazer hoje</h2><div class="lista-linhas">' + (al.hoje.length ? al.hoje.join('') : '<p class="vazio">Tudo em dia. 🌿</p>') + '</div></div>' +
          (al.depois.length ? '<details class="cartao quando-puder"><summary><h2>Quando puder (' + al.depois.length + ')</h2></summary><div class="lista-linhas">' + al.depois.join('') + '</div></details>' : '') + metas() : '') +
        '<div class="cartao"><h2>Tarefas</h2><form data-tarefa style="display:flex;gap:8px;margin:10px 0 4px"><label class="visually-hidden" for="nova-tarefa">Nova tarefa</label><input id="nova-tarefa" name="titulo" maxlength="160" placeholder="Nova tarefa…" style="flex:1;min-width:0;min-height:44px;border:1px solid #D9C6B9;border-radius:12px;padding:0 12px;font-size:1rem"><button class="bt bt--pequeno" type="submit">Adicionar</button></form><div class="lista-linhas" data-tarefas>' + tarefas() + '</div></div>' +
      '</div></div>';
  }
  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-ag')) P.abrirAgendamento(b.getAttribute('data-ag'));
      else if (b.hasAttribute('data-anam')) P.preAnamnese(b.getAttribute('data-anam'), false);
      else if (b.hasAttribute('data-confirmar')) P.acaoAg(b.getAttribute('data-confirmar'), 'confirmar');
      else if (b.hasAttribute('data-novo-ag')) P.novoAgendamento({});
      else if (b.hasAttribute('data-nova-cli')) P.novaCliente().then(function (c) { if (c) P.ir('clientes/' + c.id); });
      else if (b.hasAttribute('data-excluir-tarefa')) { var id = b.getAttribute('data-excluir-tarefa'), t = P.item('tarefas', id); P.comDesfazer('Tarefa excluída.', 'tarefas', [{ antes: t, depois: Object.assign({}, t, { deletedAt: Date.now() }) }]); }
    });
    area.addEventListener('change', function (e) {
      var id = e.target.getAttribute('data-feita'); if (!id) return;
      var t = P.item('tarefas', id);
      P.comDesfazer('Tarefa concluída.', 'tarefas', [{ antes: t, depois: Object.assign({}, t, { status: 'Feita' }) }]);
    });
    area.addEventListener('submit', function (e) {
      if (!e.target.hasAttribute('data-tarefa')) return;
      e.preventDefault();
      var t = e.target.titulo.value.trim(); if (!t) return;
      e.target.titulo.value = '';
      P.salvar('tarefas', { titulo: t, status: 'Aberta', origem: 'painel', responsavel: (P.sessao() || {}).email });
      P.aviso('Tarefa adicionada.');
      setTimeout(function () { var i = P.$('#nova-tarefa'); if (i) i.focus(); }, 10);
    });
  }
  P.registrar('inicio', {
    titulo: 'Início', parceira: true,
    mostrar: function (el) { area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar(); carregarPend(); },
    atualizar: function () {
      // não redesenha enquanto se digita uma tarefa
      var foco = document.activeElement, txt = foco && foco.id === 'nova-tarefa' ? foco.value : null;
      desenhar();
      if (txt !== null) { var i = P.$('#nova-tarefa'); i.value = txt; i.focus(); }
    },
  });
})();
