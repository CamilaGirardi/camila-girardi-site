// Relacionamento: indicações (código de cada cliente, crédito), clientes sumidas, campanhas por procedimento (e-mail e WhatsApp),
// vales-presente e lista de espera.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, aba = 'sumidas', vales = null, espera = null, carregando = false;
  var ABAS = [['sumidas', 'Clientes sumidas'], ['campanhas', 'Campanhas'], ['indicacoes', 'Indicações'], ['vales', 'Vales-presente'], ['espera', 'Lista de espera']];

  function cfg() { return P.catalogo().config || {}; }
  function preencher(txt, o) { return String(txt || '').replace(/\{(\w+)\}/g, function (m, k) { return o[k] != null ? o[k] : m; }); }

  // ---------- clientes sumidas
  P.ultimaVisita = function (cid) {
    return P.lista('agendamentos').filter(function (a) { return a.clienteId === cid && a.status === 'Realizado'; })
      .reduce(function (m, a) { return a.data > m ? a.data : m; }, '');
  };
  P.sumidas = function () {
    var meses = Number(cfg().sumidaMeses) || 4, limite = P.somarMeses(P.hoje(), -meses), hoje = P.hoje();
    var futuro = {};
    P.lista('agendamentos').forEach(function (a) { if (a.data >= hoje && ['Cancelado', 'Recusado', 'Faltou'].indexOf(a.status) < 0) futuro[a.clienteId] = 1; });
    return P.lista('clientes').map(function (c) { return { c: c, ultima: P.ultimaVisita(c.id) }; })
      .filter(function (x) { return x.ultima && x.ultima < limite && !futuro[x.c.id]; })
      .sort(function (a, b) { return b.ultima.localeCompare(a.ultima); });
  };
  function textoSumida(c) {
    return preencher(cfg().msgSumida || 'Oi, {nome}! Sentimos sua falta por aqui. Que tal reservar um momento de cuidado para você? É só responder esta mensagem.', { nome: P.primeiroNome(c.nome) });
  }
  function sumidas() {
    var l = P.sumidas(), meses = Number(cfg().sumidaMeses) || 4;
    return '<p class="suave">Clientes que já foram atendidas e não voltam há mais de ' + meses + ' meses, sem horário marcado. (O prazo muda em Configurações.)</p>' +
      '<div class="cartao"><div class="lista-linhas">' + (l.length ? l.map(function (x) {
        var c = x.c, recente = c.contatoEm && c.contatoEm >= P.somarDias(P.hoje(), -30);
        return '<div><a href="#clientes/' + esc(c.id) + '" style="flex:1 1 200px;min-width:0"><b>' + esc(c.nome) + '</b><br><span class="suave pequeno">Última visita ' + P.br(x.ultima) + (c.contatoEm ? ' · contato em ' + P.br(c.contatoEm) : '') + '</span></a>' +
          (recente ? '<span class="selo selo--verde">Contatada</span>' : '') +
          (c.telefone ? '<a class="bt bt--contorno bt--pequeno" target="_blank" rel="noopener" data-whats-sumida="' + esc(c.id) + '" href="' + esc(P.whats(c.telefone, textoSumida(c))) + '">WhatsApp</a>' : '') +
          (c.email ? '<button class="bt bt--pequeno" data-email-sumida="' + esc(c.id) + '">Enviar e-mail</button>' : '') + '</div>';
      }).join('') : '<p class="vazio">Nenhuma cliente sumida. 🎉</p>') + '</div></div>';
  }

  // ---------- campanhas: quem fez um procedimento há X a Y meses (e não tem horário marcado)
  var camp = { proc: '', de: 4, ate: 6, assunto: '', texto: '', fora: {} };
  var PROIBIDAS = [[/garant/i, 'promessa de resultado ("garantido")'], [/antes e depois/i, '"antes e depois"'], [/\bbotox\b/i, '"botox" (use "toxina botulínica")'], [/resultado[s]? (certo|definitivo|imediato)/i, 'promessa de resultado'], [/100\s*%/, '"100%"']];
  P.alertasCofen = function (t) { return PROIBIDAS.filter(function (x) { return x[0].test(t); }).map(function (x) { return x[1]; }); };
  function textoPadrao() {
    var p = camp.proc ? (P.procedimentos().filter(function (x) { return x.id === camp.proc; })[0] || {}).nome : '';
    return 'Olá, {nome}! Já faz alguns meses desde o seu último ' + (p ? 'atendimento de ' + p : 'cuidado') + ' aqui na clínica.\n\nSe quiser, podemos agendar um horário para avaliar como está a sua pele e conversar sobre os próximos passos. É só escolher o horário no site ou responder pelo WhatsApp.';
  }
  P.publicoCampanha = function (proc, de, ate) {
    var hoje = P.hoje(), ini = P.somarMeses(hoje, -ate), fim = P.somarMeses(hoje, -de), ult = {}, futuro = {};
    P.lista('agendamentos').forEach(function (a) {
      if (a.data >= hoje && ['Cancelado', 'Recusado', 'Faltou', 'Expirado'].indexOf(a.status) < 0) futuro[a.clienteId] = 1;
      if (a.status !== 'Realizado' || (proc && a.procedimentoId !== proc)) return;
      if (!ult[a.clienteId] || a.data > ult[a.clienteId]) ult[a.clienteId] = a.data;
    });
    return Object.keys(ult).filter(function (id) { return ult[id] >= ini && ult[id] <= fim && !futuro[id]; })
      .map(function (id) { return { c: P.item('clientes', id), ultima: ult[id] }; }).filter(function (x) { return x.c; })
      .sort(function (a, b) { return b.ultima.localeCompare(a.ultima); });
  };
  function campanhas() {
    if (!camp.texto) camp.texto = textoPadrao();
    if (!camp.assunto) camp.assunto = 'Que tal agendar o seu próximo cuidado?';
    var l = P.publicoCampanha(camp.proc, camp.de, camp.ate), alertas = P.alertasCofen(camp.assunto + ' ' + camp.texto);
    var marcadas = l.filter(function (x) { return !camp.fora[x.c.id]; }), comEmail = marcadas.filter(function (x) { return x.c.email && x.c.semMarketing !== 'Sim'; });
    var procs = P.procedimentos();
    var msgWhats = function (c) { return camp.texto.replace(/\{nome\}/g, P.primeiroNome(c.nome)); };
    return '<p class="suave">Escolha um procedimento e há quanto tempo foi o último atendimento. A lista mostra quem não tem horário marcado. O e-mail leva o link “Não quero mais receber”; o WhatsApp abre com a mensagem pronta.</p>' +
      '<form class="cartao" data-form-camp novalidate><div class="grade-form">' +
        '<label class="campo"><span>Procedimento</span><select name="proc"><option value="">Qualquer procedimento</option>' + procs.map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === camp.proc ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select></label>' +
        '<label class="campo"><span>Último atendimento há (de, em meses)</span><input name="de" inputmode="numeric" value="' + camp.de + '"></label>' +
        '<label class="campo"><span>até (meses)</span><input name="ate" inputmode="numeric" value="' + camp.ate + '"></label>' +
      '</div><div class="botoes" style="margin-top:8px"><button class="bt bt--contorno" type="submit">Ver quem entra</button></div></form>' +
      '<div class="colunas"><div class="cartao larga"><h2>' + l.length + ' cliente' + (l.length === 1 ? '' : 's') + '</h2>' +
        (l.length ? '<div class="lista-linhas" data-publico>' + l.map(function (x) {
          var c = x.c, fora = !!camp.fora[c.id];
          return '<div><label class="marcar" style="flex:1 1 220px;min-width:0"><input type="checkbox" data-camp-cli="' + esc(c.id) + '"' + (fora ? '' : ' checked') + '><span><b>' + esc(c.nome) + '</b><br><span class="suave pequeno">Último atendimento ' + P.br(x.ultima) + (c.email ? '' : ' · sem e-mail') + (c.semMarketing === 'Sim' ? ' · pediu para não receber e-mails' : '') + '</span></span></label>' +
            (c.telefone && c.semMarketing !== 'Sim' ? '<a class="bt bt--contorno bt--pequeno" target="_blank" rel="noopener" data-whats-sumida="' + esc(c.id) + '" href="' + esc(P.whats(c.telefone, msgWhats(c))) + '">WhatsApp</a>' : '') + '</div>';
        }).join('') + '</div>' : '<p class="vazio">Ninguém neste filtro.</p>') + '</div>' +
      '<form class="cartao estreita" data-form-texto novalidate><h2>Mensagem</h2>' +
        '<label class="campo"><span>Assunto do e-mail</span><input name="assunto" maxlength="120" value="' + esc(camp.assunto) + '"></label>' +
        '<label class="campo"><span>Texto (use {nome})</span><textarea name="texto" rows="8" maxlength="2000">' + esc(camp.texto) + '</textarea></label>' +
        (alertas.length ? '<p class="erro-form" data-cofen>Pelas regras do Cofen, tire do texto: ' + esc(alertas.join(', ')) + '.</p>' : '<p class="pequeno suave" style="margin:0">Sem promessa de resultado e sem fotos de antes e depois (regras do Cofen).</p>') +
        '<div class="botoes"><button class="bt" type="submit"' + (comEmail.length && !alertas.length ? '' : ' disabled') + ' data-enviar-camp>Enviar e-mail para ' + comEmail.length + '</button></div></form></div>';
  }
  function lerTexto() { var f = area.querySelector('[data-form-texto]'); if (f) { camp.assunto = f.assunto.value; camp.texto = f.texto.value; } }
  function enviarCampanha() {
    lerTexto();
    var alvo = P.publicoCampanha(camp.proc, camp.de, camp.ate).filter(function (x) { return !camp.fora[x.c.id] && x.c.email && x.c.semMarketing !== 'Sim'; });
    if (!alvo.length) return;
    P.confirmar('Enviar campanha', 'Enviar “' + camp.assunto + '” por e-mail para ' + alvo.length + ' cliente' + (alvo.length > 1 ? 's' : '') + '?', 'Enviar').then(function (sim) {
      if (!sim) return;
      P.chamar('campanha', { ids: alvo.map(function (x) { return x.c.id; }), assunto: camp.assunto, texto: camp.texto }).then(function (r) {
        if (!r.ok) { P.aviso({ cofen: 'O texto tem termos que o Cofen não permite.', cota: 'O limite de e-mails do Google para hoje não dá para todas (' + (r.cota || 0) + ' restantes).', rede: 'Sem internet.' }[r.erro] || 'Não foi possível enviar.', { erro: true }); return; }
        P.aviso('Campanha enviada: ' + r.enviados + ' e-mail(s).' + (r.naoQuer ? ' ' + r.naoQuer + ' pediram para não receber.' : '') + (r.semEmail ? ' ' + r.semEmail + ' sem e-mail.' : ''));
        P.sincronizar();
      });
    });
  }

  // ---------- indicações
  function quemIndicou(c) {
    var ref = String(c.indicadoPor || '').toUpperCase(); if (!ref) return null;
    return P.lista('clientes').filter(function (x) { return x.id.toUpperCase() === ref || (x.codigo && x.codigo.toUpperCase() === ref); })[0] || null;
  }
  P.gerarCodigo = function (c) {
    var base = P.normal(P.primeiroNome(c.nome)).replace(/[^a-z]/g, '').toUpperCase().slice(0, 8) || 'CLIENTE', usados = {};
    P.lista('clientes').forEach(function (x) { if (x.codigo) usados[x.codigo.toUpperCase()] = 1; });
    for (var i = 0; i < 50; i++) { var cod = base + (10 + Math.floor(Math.random() * 90)); if (!usados[cod]) return cod; }
    return base + Date.now().toString(36).slice(-4).toUpperCase();
  };
  function indicacoes() {
    var grupos = {};
    P.lista('clientes').forEach(function (c) {
      var q = quemIndicou(c); if (!q) return;
      (grupos[q.id] = grupos[q.id] || { q: q, ind: [] }).ind.push(c);
    });
    var lista = Object.keys(grupos).map(function (k) { return grupos[k]; }).sort(function (a, b) { return b.ind.length - a.ind.length; });
    var r = cfg().recompensaIndicacao;
    return '<p class="suave">Cada cliente pode ter um código de indicação. Quando a amiga indicada faz o primeiro atendimento, quem indicou ganha ' +
      (Number(cfg().recompensaValor) > 0 ? 'um crédito de ' + P.moeda(cfg().recompensaValor) : 'a recompensa') + (r ? ' (' + esc(r) + ')' : '') + ' e aparece uma tarefa para você.</p>' +
      '<div class="cartao"><h2>Quem mais indica</h2><div class="lista-linhas">' + (lista.length ? lista.map(function (g) {
        var feitas = g.ind.filter(function (c) { return P.ultimaVisita(c.id); }).length;
        return '<div><a href="#clientes/' + esc(g.q.id) + '" style="flex:1 1 200px;min-width:0"><b>' + esc(g.q.nome) + '</b><br><span class="suave pequeno">' +
          g.ind.map(function (c) { return esc(c.nome) + (P.ultimaVisita(c.id) ? ' ✓' : ''); }).join(', ') + '</span></a>' +
          '<span class="selo">' + g.ind.length + ' indicada' + (g.ind.length > 1 ? 's' : '') + ' · ' + feitas + ' atendida' + (feitas !== 1 ? 's' : '') + '</span>' +
          (Number(g.q.credito) > 0 ? '<span class="selo selo--verde">Crédito ' + P.moeda(g.q.credito) + '</span><button class="bt bt--link" data-usar-credito="' + esc(g.q.id) + '">Usar crédito</button>' : '') + '</div>';
      }).join('') : '<p class="vazio">Nenhuma indicação registrada ainda.</p>') + '</div>' +
      '<div class="botoes" style="margin-top:12px"><button class="bt" data-nova-indicacao>+ Registrar indicação</button></div></div>';
  }
  function novaIndicacao() {
    var cs = P.lista('clientes').sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    var op = cs.map(function (c) { return '<option value="' + esc(c.id) + '">' + esc(c.nome) + '</option>'; }).join('');
    var j = P.janela({ titulo: 'Registrar indicação', estreita: true, html: '<form class="grade-form" novalidate>' +
      '<label class="campo inteiro"><span>Cliente que foi indicada</span><select name="indicada" required><option value="">Escolha…</option>' + op + '</select></label>' +
      '<label class="campo inteiro"><span>Quem indicou</span><select name="quem" required><option value="">Escolha…</option>' + op + '</select></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div><div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt">Salvar</button></div></form>' });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    j.el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var d = P.dadosForm(e.target), er = j.el.querySelector('[data-erro]');
      if (!d.indicada || !d.quem || d.indicada === d.quem) { er.textContent = 'Escolha duas clientes diferentes.'; er.hidden = false; return; }
      var quem = P.item('clientes', d.quem), ind = P.item('clientes', d.indicada);
      if (!quem.codigo) quem = P.salvar('clientes', Object.assign({}, quem, { codigo: P.gerarCodigo(quem) })) || P.item('clientes', d.quem);
      P.salvar('clientes', Object.assign({}, ind, { indicadoPor: quem.codigo || quem.id }));
      j.fechar(); P.aviso('Indicação registrada.');
    });
  }
  function usarCredito(c) {
    var j = P.janela({ titulo: 'Usar crédito de ' + P.primeiroNome(c.nome), estreita: true, html: '<form class="grade-form" novalidate>' +
      '<p class="inteiro">Crédito disponível: <b>' + P.moeda(c.credito) + '</b></p>' +
      '<label class="campo inteiro"><span>Valor usado (R$)</span><input name="valor" inputmode="decimal" value="' + esc(String(c.credito).replace('.', ',')) + '"></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div><div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt">Usar</button></div></form>' });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    j.el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var v = Number(String(P.dadosForm(e.target).valor).replace(/\./g, '').replace(',', '.'));
      if (!(v > 0) || v > Number(c.credito) + 0.001) { var er = j.el.querySelector('[data-erro]'); er.textContent = 'Valor inválido.'; er.hidden = false; return; }
      j.fechar();
      P.comDesfazer('Crédito usado: ' + P.moeda(v) + '.', 'clientes', [{ antes: c, depois: Object.assign({}, c, { credito: Math.round((Number(c.credito) - v) * 100) / 100 }) }]);
    });
  }

  // ---------- vales e lista de espera (lidos do servidor, precisam de internet)
  function carregar(op, chave) {
    if (carregando) return;
    carregando = true;
    P.chamar(op).then(function (r) {
      carregando = false;
      if (r.ok) { if (chave === 'vales') vales = r.vales; else espera = r.espera; }
      else if (chave === 'vales') vales = { erro: r.erro }; else espera = { erro: r.erro };
      if (area && area.isConnected) desenhar();
    });
  }
  function semDados(x, op) {
    if (x === null) { carregar(op, op === 'vales' ? 'vales' : 'espera'); return '<p class="vazio">Carregando…</p>'; }
    if (x.erro) return '<p class="aviso">' + (x.erro === 'rede' ? 'Sem internet: esta parte precisa de conexão.' : 'Não foi possível carregar.') + ' <button class="bt bt--link" data-recarregar>Tentar de novo</button></p>';
    return '';
  }
  var COR_VALE = { 'Aguardando pagamento': 'amarelo', Pago: 'verde', 'Usado parcialmente': 'verde', Usado: 'cinza', Vencido: 'vermelho' };
  function listaVales() {
    var s = semDados(vales, 'vales'); if (s) return s;
    return '<p class="suave">Vales comprados pelo site. Quando o Pix cair, confirme o pagamento: o vale é enviado na hora para a presenteada.</p>' +
      '<div class="cartao tabela" tabindex="0" role="region" aria-label="Tabela (arraste para o lado)"><table><thead><tr><th>Código</th><th>De → Para</th><th>Vale</th><th>Situação</th><th>Validade</th><th class="valor">Saldo</th><th></th></tr></thead><tbody>' +
      (vales.length ? vales.map(function (v) {
        return '<tr><td><b>' + esc(v.codigo) + '</b><br><span class="suave pequeno">' + P.br(v.criadoEm) + '</span></td><td>' + esc(v.de) + ' → ' + esc(v.para) + '</td>' +
          '<td>' + (v.tipo === 'valor' ? P.moeda(v.valor) : esc(v.procedimento)) + '</td><td><span class="selo selo--' + (COR_VALE[v.status] || 'cinza') + '">' + esc(v.status) + '</span></td>' +
          '<td>' + P.br(v.validade) + '</td><td class="valor">' + (v.saldo ? P.moeda(v.saldo) : '—') + '</td><td>' +
          (v.status === 'Aguardando pagamento' ? '<button class="bt bt--verde bt--pequeno" data-vale-pago="' + esc(v.codigo) + '">Pagamento recebido</button>' : '') +
          (v.status === 'Pago' || v.status === 'Usado parcialmente' ? '<button class="bt bt--pequeno" data-usar-vale="' + esc(v.codigo) + '">Usar</button>' : '') +
          (v.usos ? '<details><summary class="pequeno">Usos</summary><pre class="pequeno" style="white-space:pre-wrap;margin:4px 0">' + esc(v.usos) + '</pre></details>' : '') + '</td></tr>';
      }).join('') : '<tr><td colspan="7" class="vazio">Nenhum vale ainda.</td></tr>') + '</tbody></table></div>';
  }
  function usarVale(v) {
    var proc = v.tipo === 'procedimento' && !(v.saldo > 0);
    var j = P.janela({ titulo: 'Usar o vale ' + v.codigo, estreita: true, html: '<form class="grade-form" novalidate>' +
      '<p class="inteiro">' + (proc ? 'Vale de <b>' + esc(v.procedimento) + '</b>: é usado de uma vez.' : 'Saldo: <b>' + P.moeda(v.saldo) + '</b>') + '</p>' +
      (proc ? '' : '<label class="campo inteiro"><span>Valor usado (R$)</span><input name="valor" inputmode="decimal" value="' + esc(String(v.saldo).replace('.', ',')) + '"></label>') +
      '<label class="campo inteiro"><span>Observação</span><input name="nota" maxlength="100" placeholder="Ex.: limpeza de pele em 10/12"></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div><div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt">Confirmar uso</button></div></form>' });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    j.el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var d = P.dadosForm(e.target), er = j.el.querySelector('[data-erro]');
      var valor = proc ? 0 : Number(String(d.valor || '').replace(/\./g, '').replace(',', '.'));
      P.chamar('usarVale', { codigo: v.codigo, valor: valor, nota: d.nota }).then(function (r) {
        if (!r.ok) { er.textContent = { valor: 'Valor maior que o saldo ou inválido.', expirado: 'Este vale venceu.', usado: 'Este vale já foi usado.', rede: 'Sem internet.' }[r.erro] || 'Não foi possível usar o vale.'; er.hidden = false; return; }
        j.fechar(); P.aviso(r.saldo > 0 ? 'Uso registrado. Saldo: ' + P.moeda(r.saldo) + '.' : 'Vale usado por completo.'); vales = null; desenhar();
      });
    });
  }
  var COR_ESPERA = { Aguardando: 'amarelo', Avisado: 'verde', Agendado: 'verde', Encerrado: 'cinza' };
  function listaEspera() {
    var s = semDados(espera, 'espera'); if (s) return s;
    var ativos = espera.filter(function (l) { return l.data >= P.hoje(); }).sort(function (a, b) { return a.data.localeCompare(b.data) || a.criadoEm.localeCompare(b.criadoEm); });
    return '<p class="suave">Quem pediu para ser avisada se abrir um horário. Quando um horário é cancelado, o sistema já manda e-mail; aqui você também pode chamar pelo WhatsApp.</p>' +
      '<div class="cartao"><div class="lista-linhas">' + (ativos.length ? ativos.map(function (l) {
        var txt = 'Oi, ' + P.primeiroNome(l.nome) + '! Aqui é da ' + (cfg().nomeClinica || 'clínica') + '. Abriu um horário no dia ' + P.br(l.data) + ' para ' + l.procedimento + '. Quer que eu reserve para você?';
        return '<div><span style="flex:1 1 220px;min-width:0"><b>' + esc(l.nome) + '</b> — ' + esc(l.procedimento) + '<br><span class="suave pequeno">Dia ' + P.br(l.data) + (l.observacao ? ' · ' + esc(l.observacao) : '') + '</span></span>' +
          '<span class="selo selo--' + (COR_ESPERA[l.status] || 'cinza') + '">' + esc(l.status) + '</span>' +
          (l.telefone ? '<a class="bt bt--contorno bt--pequeno" target="_blank" rel="noopener" href="' + esc(P.whats(l.telefone, txt)) + '">WhatsApp</a>' : '') +
          '<label class="visually-hidden" for="esp-' + esc(l.id) + '">Situação de ' + esc(l.nome) + '</label><select id="esp-' + esc(l.id) + '" data-espera="' + esc(l.id) + '" style="min-height:36px;border-radius:10px">' +
          ['Aguardando', 'Avisado', 'Agendado', 'Encerrado'].map(function (s) { return '<option' + (s === l.status ? ' selected' : '') + '>' + s + '</option>'; }).join('') + '</select></div>';
      }).join('') : '<p class="vazio">Ninguém na lista de espera.</p>') + '</div></div>';
  }

  function desenhar() {
    area.innerHTML = '<div class="cabeca"><h1>Relacionamento</h1></div>' +
      '<div class="abas" role="tablist" aria-label="Partes">' + ABAS.map(function (a) { return '<button type="button" role="tab" data-aba="' + a[0] + '" aria-selected="' + (aba === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' +
      '<div role="tabpanel">' + (aba === 'campanhas' ? campanhas() : aba === 'indicacoes' ? indicacoes() : aba === 'vales' ? listaVales() : aba === 'espera' ? listaEspera() : sumidas()) + '</div>';
  }
  function ligar() {
    area.addEventListener('click', function (e) {
      var a = e.target.closest('[data-whats-sumida]');
      if (a) { var c0 = P.item('clientes', a.getAttribute('data-whats-sumida')); if (c0) P.salvar('clientes', Object.assign({}, c0, { contatoEm: P.hoje() }), true); return; }
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-aba')) { aba = b.getAttribute('data-aba'); history.replaceState(null, '', '#relacionamento/' + aba); desenhar(); area.querySelector('[data-aba="' + aba + '"]').focus(); }
      else if (b.hasAttribute('data-recarregar')) { if (aba === 'vales') vales = null; else espera = null; desenhar(); }
      else if (b.hasAttribute('data-nova-indicacao')) novaIndicacao();
      else if (b.hasAttribute('data-usar-credito')) usarCredito(P.item('clientes', b.getAttribute('data-usar-credito')));
      else if (b.hasAttribute('data-email-sumida')) {
        b.disabled = true;
        P.chamar('mensagemSumida', { clienteId: b.getAttribute('data-email-sumida'), canal: 'email' }).then(function (r) {
          b.disabled = false;
          if (r.ok) { if (r.item) P.receber('clientes', r.item); P.aviso('E-mail “Sentimos sua falta” enviado.'); }
          else P.aviso(r.erro === 'rede' ? 'Sem internet: tente mais tarde.' : r.erro === 'semEmail' ? 'Esta cliente não tem e-mail válido.' : 'Não foi possível enviar.');
        });
      } else if (b.hasAttribute('data-vale-pago')) {
        var cod = b.getAttribute('data-vale-pago');
        P.confirmar('Confirmar pagamento', 'Confira no extrato se o Pix do vale ' + cod + ' caiu. Ao confirmar, o vale é enviado para a presenteada e o valor entra no Financeiro.', 'Confirmar').then(function (ok) {
          if (!ok) return;
          P.chamar('valePago', { codigo: cod }).then(function (r) { P.aviso(r.ok ? r.mensagem : 'Não foi possível confirmar.'); vales = null; desenhar(); if (r.ok) P.sincronizar(); });
        });
      } else if (b.hasAttribute('data-usar-vale')) usarVale(vales.filter(function (v) { return v.codigo === b.getAttribute('data-usar-vale'); })[0]);
    });
    area.addEventListener('submit', function (e) {
      var f = e.target;
      if (f.hasAttribute('data-form-camp')) {
        e.preventDefault(); lerTexto();
        var velho = camp.proc;
        camp.proc = f.proc.value; camp.de = Math.max(0, Math.round(Number(f.de.value) || 0)); camp.ate = Math.max(camp.de + 1, Math.round(Number(f.ate.value) || camp.de + 1));
        if (velho !== camp.proc && camp.texto.indexOf('Já faz alguns meses') === 0) camp.texto = textoPadrao();
        camp.fora = {}; desenhar();
      } else if (f.hasAttribute('data-form-texto')) { e.preventDefault(); enviarCampanha(); }
    });
    area.addEventListener('input', function (e) {
      var f = e.target.closest('[data-form-texto]'); if (!f) return;
      lerTexto();
      var al = P.alertasCofen(camp.assunto + ' ' + camp.texto), b = f.querySelector('[data-enviar-camp]'), avisoEl = f.querySelector('[data-cofen]');
      if (b) b.disabled = !!al.length || /para 0$/.test(b.textContent);
      if (al.length && !avisoEl) { lerTexto(); desenhar(); var t = area.querySelector('[data-form-texto] [name="' + e.target.name + '"]'); if (t) { t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }
      else if (!al.length && avisoEl) { desenhar(); var t2 = area.querySelector('[data-form-texto] [name="' + e.target.name + '"]'); if (t2) { t2.focus(); t2.setSelectionRange(t2.value.length, t2.value.length); } }
    });
    area.addEventListener('change', function (e) {
      var cc = e.target.getAttribute('data-camp-cli');
      if (cc) { lerTexto(); if (e.target.checked) delete camp.fora[cc]; else camp.fora[cc] = 1; desenhar(); var cb = area.querySelector('[data-camp-cli="' + cc + '"]'); if (cb) cb.focus(); return; }
      var id = e.target.getAttribute('data-espera'); if (!id) return;
      P.chamar('esperaStatus', { id: id, status: e.target.value }).then(function (r) {
        if (r.ok) { espera.forEach(function (l) { if (l.id === id) l.status = e.target.value; }); P.aviso('Situação atualizada.'); desenhar(); }
        else P.aviso('Não foi possível salvar.');
      });
    });
  }
  P.registrar('relacionamento', {
    titulo: 'Relacionamento',
    mostrar: function (el, args) {
      if (ABAS.some(function (a) { return a[0] === args[0]; })) aba = args[0];
      vales = null; espera = null;
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar();
    },
    atualizar: function () { if (aba === 'sumidas' || aba === 'indicacoes') desenhar(); else if (aba === 'campanhas' && !area.contains(document.activeElement)) { lerTexto(); desenhar(); } },
  });
})();
