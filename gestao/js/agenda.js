// Agenda: mês, semana e dia (o dia mostra todos os horários, livres e ocupados); pedidos do site; lembretes de amanhã; novo agendamento; compromissos da agenda Google (em cinza);
// link da pré-anamnese por e-mail ou WhatsApp.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var OCUPA = ['Pendente', 'Aguardando sinal', 'Confirmado', 'Realizado', 'Faltou'];
  var SELO = { Pendente: 'amarelo', 'Aguardando sinal': 'amarelo', Confirmado: 'verde', Realizado: 'cinza', Faltou: 'vermelho', Cancelado: 'cinza', Recusado: 'cinza', Expirado: 'cinza' };

  // ------------------------------------------------------------ ajudas usadas por outros módulos
  P.selo = function (st) { return '<span class="selo selo--' + (SELO[st] || 'cinza') + '">' + esc(st || '—') + '</span>'; };
  P.agendamentos = function (filtro) {
    return P.lista('agendamentos').filter(filtro || function () { return true; })
      .sort(function (a, b) { return (a.data + a.hora).localeCompare(b.data + b.hora); });
  };
  P.ocupa = function (a) { return OCUPA.indexOf(a.status) >= 0; };
  P.pedidosAbertos = function () { var h = P.hoje(); return P.agendamentos(function (a) { return (a.status === 'Pendente' || a.status === 'Aguardando sinal') && a.data >= h; }); };
  P.procedimentos = function () {
    var l = P.lista('procedimentos').filter(function (p) { return String(p.ativo) !== 'Não'; });
    if (l.length) return l.map(function (p) { return { id: p.id, nome: p.nome, min: Number(p.duracaoMin) || 60, preco: Number(p.preco) || 0, sinal: Number(p.sinal) || 0, retornoDias: p.retornoDias, materiais: p.materiais }; })
      .sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    var c = P.catalogo().procedimentos || [];
    if (c.length) return c.filter(function (p) { return String(p.ativo) !== 'Não'; });
    return ((window.CG || {}).procedimentos || []).map(function (p) { return { id: p.id, nome: p.nome, min: p.min }; });
  };
  P.textoLembrete = function (a) {
    var d = P.dataDe(a.data);
    return 'Olá, ' + P.primeiroNome(a.nome) + '! Passando para lembrar do seu horário de ' + a.procedimento + ' ' +
      (a.data === P.somarDias(P.hoje(), 1) ? 'amanhã' : 'na ' + P.SEMANA_LONGA[d.getDay()] + ', ' + P.brCurta(a.data)) + ', às ' + a.hora +
      ', na Camila Girardi Estética Avançada (R. do Comércio, 713 — Maria Luíza, Cascavel). Posso confirmar a sua presença?';
  };
  function precisaRede() { if (navigator.onLine) return false; P.aviso('Esta ação precisa de internet: ela avisa a cliente por e-mail.', { erro: true }); return true; }
  var ERROS = { usado: 'Este agendamento já mudou de situação. Atualize a agenda.', invalido: 'Agendamento não encontrado no servidor (ainda sincronizando?).', ocupado: 'O servidor está ocupado. Tente de novo em alguns segundos.', rede: 'Sem conexão com o servidor.', conflito: 'Já existe atendimento neste horário.' };
  P.erroTxt = function (e) { return ERROS[e] || 'Não foi possível concluir (' + e + ').'; };

  // confirmar, recusar, cancelar, sinal, realizado, faltou (o servidor manda os e-mails)
  P.acaoAg = function (id, op) {
    var a = P.item('agendamentos', id); if (!a) return Promise.resolve();
    if (precisaRede()) return Promise.resolve();
    var perguntas = {
      recusar: ['Recusar pedido', 'A cliente recebe um e-mail dizendo que o horário não está disponível, com o link para escolher outro.', 'Recusar', true],
      cancelar: ['Cancelar agendamento', 'A cliente recebe um e-mail de cancelamento e o horário volta a ficar livre.', 'Cancelar agendamento', true],
      faltou: ['Registrar falta', a.nome + ' não compareceu em ' + P.br(a.data) + ' às ' + a.hora + '?', 'Registrar falta', true],
      sinal: ['Sinal recebido', 'Confirmar que o sinal de ' + P.moeda(a.sinalValor) + ' chegou? Ele entra no Financeiro e a cliente recebe a confirmação.', 'Sinal recebido', false],
    };
    var q = perguntas[op];
    return (q ? P.confirmar(q[0], q[1], q[2], q[3]) : Promise.resolve(true)).then(function (sim) {
      if (!sim) return;
      return P.chamar('agendamento', { id: id, acaoAg: op }).then(function (r) {
        if (!r.ok) { P.aviso(P.erroTxt(r.erro), { erro: true }); return; }
        if (r.item) P.receber('agendamentos', r.item);
        P.aviso(r.mensagem || 'Feito.');
        if (op === 'sinal') P.sincronizar();
      });
    });
  };

  // pré-anamnese: link novo (vale até o fim do atendimento), por e-mail ou WhatsApp
  P.preAnamnese = function (id, porEmail) {
    var a = P.item('agendamentos', id); if (!a) return;
    if (!navigator.onLine) { P.aviso('Precisa de internet para gerar o link.', { erro: true }); return; }
    P.chamar('linkAnamnese', { id: id, enviar: !!porEmail }).then(function (r) {
      if (!r.ok) { P.aviso({ situacao: 'O link só vale para atendimentos que ainda vão acontecer.', semEmail: 'A cliente não tem e-mail cadastrado.', rede: 'Sem conexão com o servidor.' }[r.erro] || P.erroTxt(r.erro), { erro: true }); return; }
      if (porEmail) { P.aviso(r.enviado ? 'Pré-anamnese enviada para ' + a.email + '.' : 'Não foi possível enviar o e-mail.', { erro: !r.enviado }); return; }
      var txt = 'Olá, ' + P.primeiroNome(a.nome) + '! Antes do seu atendimento de ' + a.procedimento + ' (' + P.brCurta(a.data) + ' às ' + a.hora + '), responda a pré-anamnese com calma, leva poucos minutos: ' + r.url;
      var j = P.janela({ titulo: 'Pré-anamnese pelo WhatsApp', estreita: true, html: '<p style="margin:0">O link é só desta cliente, vale uma vez e até o fim do atendimento.</p>' +
        '<label class="campo"><span>Mensagem</span><textarea rows="5" readonly data-msg>' + esc(txt) + '</textarea></label>' +
        '<div class="botoes"><button type="button" class="bt bt--contorno" data-copiar>Copiar</button>' + (a.telefone ? '<a class="bt" target="_blank" rel="noopener" href="' + esc(P.whats(a.telefone, txt)) + '">Abrir o WhatsApp</a>' : '') + '</div>' });
      j.el.querySelector('[data-copiar]').addEventListener('click', function () { var t = j.el.querySelector('[data-msg]'); t.select(); try { navigator.clipboard.writeText(t.value); } catch (e) { document.execCommand('copy'); } P.aviso('Mensagem copiada.'); });
      var w = j.el.querySelector('a.bt'); if (w) w.addEventListener('click', function () { j.fechar(); });
    });
  };

  // detalhes de um agendamento
  P.abrirAgendamento = function (id) {
    var a = P.item('agendamentos', id); if (!a) return;
    var bt = [], adm = P.admin();
    if (a.status === 'Confirmado' || (adm && (a.status === 'Pendente' || a.status === 'Aguardando sinal'))) bt.push('<a class="bt" href="#atendimento/' + encodeURIComponent(a.id) + '">Modo atendimento</a>');
    if (adm && (a.status === 'Pendente' || a.status === 'Aguardando sinal')) {
      bt.push('<button class="bt bt--verde" data-op="confirmar">Confirmar</button>');
      if (a.status === 'Aguardando sinal' || Number(a.sinalValor) > 0) bt.push('<button class="bt bt--contorno" data-op="sinal">Sinal recebido</button>');
      bt.push('<button class="bt bt--contorno" data-op="recusar">Recusar</button>');
    }
    if (adm && a.status === 'Confirmado') {
      bt.push('<button class="bt bt--verde" data-op="realizado">Realizado (sem baixa)</button>');
      bt.push('<button class="bt bt--contorno" data-op="faltou">Faltou</button>');
    }
    if (adm && ['Pendente', 'Aguardando sinal', 'Confirmado'].indexOf(a.status) >= 0) bt.push('<button class="bt bt--contorno" data-op="cancelar">Cancelar</button>', '<button class="bt bt--contorno" data-editar-ag>Remarcar / editar</button>');
    var j = P.janela({ titulo: a.nome, html:
      '<div class="blocos">' +
        '<div class="bloco"><span>Procedimento</span><strong>' + esc(a.procedimento) + '</strong>' + (a.profissional ? '<span>com ' + esc(P.nomeMembro(a.profissional)) + '</span>' : '') + (a.pacoteId ? '<span>Pacote</span>' : '') + '</div>' +
        '<div class="bloco"><span>Quando</span><strong>' + P.SEMANA[P.dataDe(a.data).getDay()] + ', ' + P.br(a.data) + ' · ' + esc(a.hora) + (a.fim ? '–' + esc(a.fim) : '') + '</strong></div>' +
        '<div class="bloco"><span>Situação</span><strong>' + P.selo(a.status) + (a.presenca ? ' <span class="selo">' + esc(a.presenca === 'Confirmada' ? 'Presença confirmada' : a.presenca) + '</span>' : '') + '</strong></div>' +
        '<div class="bloco"><span>Contato</span><strong>' + esc(P.telefoneBr(a.telefone)) + '</strong><span>' + esc(a.email || '') + '</span></div>' +
      '</div>' +
      (Number(a.sinalValor) > 0 ? '<p class="aviso-info" style="margin:0">Sinal: ' + P.moeda(a.sinalValor) + (a.sinalPrazo ? ' · prazo ' + esc(String(a.sinalPrazo).slice(0, 16)) : '') + '</p>' : '') +
      (a.observacao ? '<p style="margin:0"><b>Observação da cliente:</b> ' + esc(a.observacao) + '</p>' : '') +
      (a.status === 'Realizado' ? '<div class="reg-no-ag"><h3 style="font-size:.95rem;margin:0 0 6px">Aplicação por região</h3>' + (P.regioesResumo(a.regioes, a.materiais) || '<p class="suave pequeno" style="margin:0">Nada anotado por região.</p>') +
        (adm || a.profissional === ((P.sessao() || {}).email || '') ? '<button type="button" class="bt bt--contorno bt--pequeno" data-regioes-ag style="margin-top:8px">' + (P.regioesTem(a.regioes) ? 'Corrigir' : 'Preencher') + ' aplicação por região</button>' : '') + '</div>' : '') +
      '<form class="grade-form" data-notas>' + (adm ? '<label class="campo"><span>Valor do atendimento (R$)</span><input name="valor" inputmode="decimal" value="' + esc(a.valor === '' || a.valor == null ? '' : String(a.valor).replace('.', ',')) + '"></label>' : '') +
      '<label class="campo inteiro"><span>Anotações internas</span><textarea name="notas" maxlength="2000">' + esc(a.notas || '') + '</textarea></label>' +
      '<div class="botoes inteiro"><button class="bt bt--contorno bt--pequeno" type="submit">Salvar anotações</button></div></form>' +
      '<div class="botoes" style="justify-content:flex-start">' + bt.join('') + '</div>' +
      '<div class="botoes" style="justify-content:flex-start">' +
        (a.telefone ? '<a class="bt bt--link" target="_blank" rel="noopener" href="' + esc(P.whats(a.telefone, P.textoLembrete(a))) + '">Lembrar pelo WhatsApp</a>' : '') +
        (a.clienteId && P.item('clientes', a.clienteId) ? '<a class="bt bt--link" href="#clientes/' + encodeURIComponent(a.clienteId) + '">Página da cliente</a><a class="bt bt--link" href="#clientes/' + encodeURIComponent(a.clienteId) + '/prontuario">Prontuário</a>' : '') +
        (['Pendente', 'Aguardando sinal', 'Confirmado'].indexOf(a.status) >= 0 && a.data >= P.hoje() ? (a.email ? '<button type="button" class="bt bt--link" data-anam="email">Pré-anamnese por e-mail</button>' : '') + '<button type="button" class="bt bt--link" data-anam="whats">Pré-anamnese pelo WhatsApp</button>' : '') +
      '</div>' });
    P.$$('[data-anam]', j.el).forEach(function (b) { b.addEventListener('click', function () { j.fechar(); P.preAnamnese(id, b.getAttribute('data-anam') === 'email'); }); });
    P.$$('[data-op]', j.el).forEach(function (b) { b.addEventListener('click', function () { j.fechar(); P.acaoAg(id, b.getAttribute('data-op')); }); });
    var rg = j.el.querySelector('[data-regioes-ag]'); if (rg) rg.addEventListener('click', function () { j.fechar(); P.editarRegioes(id); });
    var ed = j.el.querySelector('[data-editar-ag]'); if (ed) ed.addEventListener('click', function () { j.fechar(); editarAg(id); });
    P.$$('a.bt', j.el).forEach(function (x) { x.addEventListener('click', function () { j.fechar(); }); });
    j.el.querySelector('[data-notas]').addEventListener('submit', function (e) {
      e.preventDefault();
      var d = P.dadosForm(e.target), v = d.valor == null ? a.valor : d.valor === '' ? '' : Number(d.valor.replace(/\./g, '').replace(',', '.'));
      if (v !== '' && !isFinite(v)) { P.aviso('Confira o valor.', { erro: true }); return; }
      P.salvar('agendamentos', Object.assign({}, P.item('agendamentos', id), { notas: d.notas, valor: v }));
      j.fechar(); P.aviso('Anotações salvas.');
    });
  };

  function editarAg(id) {
    var a = P.item('agendamentos', id); if (!a) return;
    var equipe = P.equipe();
    var j = P.janela({ titulo: 'Remarcar / editar', html: '<form class="grade-form" novalidate>' +
      '<label class="campo"><span>Data</span><input name="data" type="date" required value="' + esc(a.data) + '"></label>' +
      '<label class="campo"><span>Horário</span><input name="hora" type="time" step="300" required value="' + esc(a.hora) + '"></label>' +
      '<label class="campo"><span>Duração (min)</span><input name="duracao" type="number" min="5" max="600" step="5" value="' + esc(a.duracaoMin || 60) + '"></label>' +
      (equipe.length > 1 ? '<label class="campo"><span>Profissional</span><select name="profissional"><option value="">—</option>' + equipe.filter(function (m) { return m.ativo !== 'Não'; }).map(function (m) { return '<option value="' + esc(m.email) + '"' + (m.email === a.profissional ? ' selected' : '') + '>' + esc(m.nome) + '</option>'; }).join('') + '</select></label>' : '') +
      '<p class="suave pequeno inteiro" style="margin:0">Remarcar por aqui não envia e-mail. Avise a cliente pelo WhatsApp.</p>' +
      '<div class="erro-form inteiro" data-erro hidden></div>' +
      '<div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Salvar</button></div></form>' });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    j.el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, dur = Number(f.duracao.value) || 60, ini = P.paraMin(f.hora.value), erro = j.el.querySelector('[data-erro]');
      if (!f.data.value || !f.hora.value) { erro.textContent = 'Preencha data e horário.'; erro.hidden = false; return; }
      var choque = P.agendamentos(function (x) { return x.id !== id && x.data === f.data.value && P.ocupa(x) && x.status !== 'Realizado' && x.status !== 'Faltou'; })
        .filter(function (x) { var i2 = P.paraMin(x.hora), f2 = x.fim ? P.paraMin(x.fim) : i2 + (Number(x.duracaoMin) || 60); return ini < f2 && i2 < ini + dur; })[0];
      function salvar() {
        var novo = Object.assign({}, a, { data: f.data.value, hora: f.hora.value, duracaoMin: dur, fim: P.paraHora(ini + dur) });
        if (f.profissional) novo.profissional = f.profissional.value;
        P.comDesfazer('Agendamento atualizado.', 'agendamentos', [{ antes: a, depois: novo }]);
        j.fechar();
        if (a.telefone && (a.data !== novo.data || a.hora !== novo.hora)) P.aviso('Avise a cliente: toque em "Lembrar pelo WhatsApp" no agendamento.');
      }
      if (choque) P.confirmar('Horário ocupado', 'Encosta no atendimento de ' + choque.nome + ' (' + choque.hora + '). Salvar mesmo assim?', 'Salvar mesmo assim').then(function (sim) { if (sim) salvar(); });
      else salvar();
    });
  }

  // novo agendamento feito pelo painel (já entra Confirmado)
  // retorno: mesma cliente e procedimento, na data dos "dias de retorno" do procedimento (se preenchido)
  P.agendarRetorno = function (id) {
    var a = P.item('agendamentos', id); if (!a) return;
    var proc = P.procedimentoPorId ? P.procedimentoPorId(a.procedimentoId) || {} : {}, dias = Number(proc.retornoDias) || 0;
    var pre = { clienteId: a.clienteId, procedimentoId: a.procedimentoId };
    if (dias > 0) { var d = P.somarDias(a.data > P.hoje() ? a.data : P.hoje(), dias); if (P.dataDe(d).getDay() === 0) d = P.somarDias(d, 1); pre.data = d; }
    P.novoAgendamento(pre);
    if (!dias) P.aviso('Dica: preencha “Retorno sugerido (dias)” no procedimento (Procedimentos e estoque › Catálogo), que a data do retorno já vem certa.');
  };
  P.novoAgendamento = function (pre) {
    pre = pre || {};
    if (precisaRede()) return;
    var procs = P.procedimentos(), clientes = P.lista('clientes').sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    var cli = pre.clienteId ? P.item('clientes', pre.clienteId) : null;
    var j = P.janela({ titulo: 'Novo agendamento', html: '<form class="grade-form" novalidate>' +
      '<label class="campo inteiro"><span>Cliente (escolha ou digite um nome novo)</span><input name="cliente" list="lista-clientes" required maxlength="80" autocomplete="off" value="' + esc(cli ? cli.nome : '') + '"></label>' +
      '<datalist id="lista-clientes">' + clientes.map(function (c) { return '<option value="' + esc(c.nome) + '">'; }).join('') + '</datalist>' +
      '<label class="campo" data-novo-tel hidden><span>WhatsApp da cliente nova</span><input name="telefone" type="tel" inputmode="tel" maxlength="20"></label>' +
      '<label class="campo inteiro"><span>Procedimento</span><select name="proc" required><option value="">Escolha…</option>' + procs.map(function (p, i) { return '<option value="' + i + '"' + (p.id === pre.procedimentoId ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo inteiro" data-pacote hidden><span>Usar sessão do pacote</span><select name="pacote"></select></label>' +
      (P.equipe().length > 1 ? '<label class="campo"><span>Profissional</span><select name="profissional"><option value="">—</option>' + P.equipe().filter(function (m) { return m.ativo !== 'Não'; }).map(function (m) { return '<option value="' + esc(m.email) + '">' + esc(m.nome) + '</option>'; }).join('') + '</select></label>' : '') +
      '<label class="campo"><span>Data</span><input name="data" type="date" required value="' + esc(pre.data || P.hoje()) + '"></label>' +
      '<label class="campo"><span>Horário</span><input name="hora" type="time" step="300" required value="' + esc(pre.hora || '') + '"></label>' +
      '<label class="campo"><span>Duração (min)</span><input name="duracao" type="number" min="5" max="600" step="5" value="60"></label>' +
      '<label class="campo"><span>Valor (R$)</span><input name="valor" inputmode="decimal"></label>' +
      '<label class="campo inteiro"><span>Observação</span><input name="observacao" maxlength="500"></label>' +
      '<label class="marcar inteiro"><input type="checkbox" name="enviarEmail" checked><span>Enviar e-mail de confirmação para a cliente (se ela tiver e-mail)</span></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div>' +
      '<div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Agendar</button></div></form>' });
    var f = j.el.querySelector('form'), erro = j.el.querySelector('[data-erro]');
    function achar() { var n = P.normal(f.cliente.value); return clientes.filter(function (c) { return P.normal(c.nome) === n; })[0] || null; }
    f.cliente.addEventListener('input', function () { j.el.querySelector('[data-novo-tel]').hidden = !f.cliente.value.trim() || !!achar(); });
    function pacotes() {
      var c = achar(), p = procs[f.proc.value], ks = c && p ? P.pacotesAtivos(c.id).filter(function (k) { return k.procedimentoId === p.id; }) : [];
      j.el.querySelector('[data-pacote]').hidden = !ks.length;
      f.pacote.innerHTML = '<option value="">Não (avulso)</option>' + ks.map(function (k) { return '<option value="' + esc(k.id) + '" selected>Sim — ' + P.sessoesUsadas(k.id) + ' de ' + k.sessoes + ' feitas</option>'; }).join('');
      if (ks.length) f.valor.value = '';
    }
    function aoEscolher() { var p = procs[f.proc.value]; if (p) { f.duracao.value = p.min || 60; f.valor.value = p.preco > 0 ? String(p.preco).replace('.', ',') : ''; P.formatarDinheiro(f.valor); } pacotes(); }
    f.proc.addEventListener('change', aoEscolher);
    f.cliente.addEventListener('change', pacotes);
    if (f.proc.value) aoEscolher();
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    function mostrar(t) { erro.textContent = t; erro.hidden = !t; }
    function enviar(forcar) {
      var d = P.dadosForm(f), p = procs[d.proc], c = achar();
      if (d.cliente.length < 2) return mostrar('Escolha ou digite o nome da cliente.');
      if (!p) return mostrar('Escolha o procedimento.');
      if (!d.data || !d.hora) return mostrar('Preencha data e horário.');
      var valor = d.valor ? Number(d.valor.replace(/\./g, '').replace(',', '.')) : '';
      if (valor !== '' && !isFinite(valor)) return mostrar('Confira o valor.');
      mostrar('');
      if (!c) c = P.salvar('clientes', { nome: d.cliente, telefone: P.soDigitos(d.telefone), origem: 'painel' });
      var item = { id: P.novoId('A'), data: d.data, hora: d.hora, duracaoMin: Number(d.duracao) || p.min || 60, procedimentoId: p.id, procedimento: p.nome,
        clienteId: c.id, nome: c.nome, telefone: c.telefone || '', email: c.email || '', observacao: d.observacao, valor: valor, origem: 'painel',
        pacoteId: d.pacote || '', profissional: d.profissional || '' };
      var botao = f.querySelector('[type=submit]'); botao.disabled = true;
      // a cliente nova precisa chegar ao servidor antes
      (P.pendentes() ? P.sincronizar() : Promise.resolve()).then(function () {
        return P.chamar('novoAgendamento', { item: item, enviarEmail: !!f.enviarEmail.checked, forcar: !!forcar });
      }).then(function (r) {
        botao.disabled = false;
        if (r.ok) { P.receber('agendamentos', r.item); j.fechar(); P.aviso('Agendado: ' + c.nome + ', ' + P.br(d.data) + ' às ' + d.hora + '.'); return; }
        if (r.erro === 'conflito') {
          var o = P.item('agendamentos', r.com);
          return P.confirmar('Horário ocupado', 'Este horário encosta em outro atendimento' + (o ? ' (' + o.nome + ', ' + o.hora + ')' : ' ou em um bloqueio') + '. Agendar mesmo assim?', 'Agendar mesmo assim').then(function (sim) { if (sim) enviar(true); });
        }
        mostrar(P.erroTxt(r.erro));
      });
    }
    f.addEventListener('submit', function (e) { e.preventDefault(); enviar(false); });
  };

  // ------------------------------------------------------------ telas
  var vista = 'dia', foco = null;
  function inicioSemana(s) { var d = P.dataDe(s), dia = d.getDay(); return P.somarDias(s, dia === 0 ? -6 : 1 - dia); }
  function evento(a) {
    var cls = a.status === 'Aguardando sinal' ? 'Aguardando' : a.status;
    return '<button type="button" class="ev ev--' + esc(cls) + '" data-ag="' + esc(a.id) + '"><b>' + esc(a.hora) + (a.fim ? '–' + esc(a.fim) : '') + '</b><span>' + esc(a.nome) + '</span><span>' + esc(a.procedimento) + '</span>' +
      (a.status !== 'Confirmado' ? '<span>' + esc(a.status) + '</span>' : (a.presenca === 'Confirmada' ? '<span>✓ presença</span>' : '')) + '</button>';
  }
  function doDia(s) { return P.agendamentos(function (a) { return a.data === s && P.ocupa(a); }); }
  // compromissos da agenda Google (só a dona, com a agenda ligada nas Configurações)
  var google = { chave: '', eventos: [], erro: '' };
  function googleLigada() { return P.admin() && !!(P.catalogo().config || {}).agendaGoogle; }
  function periodo() {
    if (vista === 'dia') return [foco, foco];
    if (vista === 'semana') { var i = inicioSemana(foco); return [i, P.somarDias(i, 6)]; }
    var d = P.dataDe(foco); d.setDate(1); var i2 = inicioSemana(P.iso(d)); return [i2, P.somarDias(i2, 41)];
  }
  function carregarGoogle() {
    if (!googleLigada() || !navigator.onLine) return;
    var p = periodo(), chave = p.join('|');
    if (google.chave === chave) return;
    google = { chave: chave, eventos: [], erro: '', carregando: true };
    P.chamar('eventosGoogle', { inicio: p[0], fim: p[1] }).then(function (r) {
      if (google.chave !== chave) return;
      google = { chave: chave, eventos: r.ok ? r.eventos || [] : [], erro: r.ok ? '' : (r.mensagem || r.erro || 'erro') };
      if (area && area.isConnected) desenhar();
    });
  }
  function googleDoDia(s) { return google.eventos.filter(function (e) { return e.data <= s && e.ate >= s; }); }
  function eventoGoogle(e, i) {
    return '<button type="button" class="ev ev--google" data-google="' + i + '"><b>' + (e.diaTodo ? 'Dia inteiro' : esc(e.inicio) + '–' + esc(e.fim)) + '</b><span>' + esc(e.titulo) + '</span><span>Agenda Google</span></button>';
  }
  function verGoogle(i) {
    var e = google.eventos[i]; if (!e) return;
    var p = e.data.split('-');
    var j = P.janela({ titulo: e.titulo, estreita: true, html: '<p style="margin:0">' + P.SEMANA_LONGA[P.dataDe(e.data).getDay()] + ', ' + P.br(e.data) + (e.diaTodo ? (e.ate !== e.data ? ' a ' + P.br(e.ate) : '') + ' · dia inteiro' : ' · ' + esc(e.inicio) + ' às ' + esc(e.fim)) + '</p>' +
      '<p class="suave pequeno" style="margin:0">' + (e.bloqueia ? 'Este compromisso bloqueia os horários do site.' : e.diaTodo ? 'Compromissos de dia inteiro não bloqueiam o site. Para fechar o dia, crie um bloqueio.' : 'Os compromissos não estão bloqueando o site (veja Configurações › Sistema).') + '</p>' +
      '<div class="botoes"><a class="bt" target="_blank" rel="noopener" href="https://calendar.google.com/calendar/r/day/' + p[0] + '/' + +p[1] + '/' + +p[2] + '">Ver na agenda Google</a></div>' });
    j.el.querySelector('a.bt').addEventListener('click', function () { j.fechar(); });
  }

  function semana() {
    var ini = inicioSemana(foco), dias = [], h = P.hoje();
    for (var i = 0; i < 6; i++) dias.push(P.somarDias(ini, i));
    if (doDia(P.somarDias(ini, 6)).length) dias.push(P.somarDias(ini, 6));
    return '<div class="cartao calendario"><div class="semana" style="--dias:' + dias.length + '">' + dias.map(function (s) {
      var d = P.dataDe(s), ev = doDia(s), gg = googleDoDia(s);
      var nl = s >= h ? livresDoDia(s) : 0;
      return '<div class="dia"><button type="button" class="dia-cab' + (s === h ? ' hoje' : '') + '" data-dia="' + s + '"><span>' + P.SEMANA[d.getDay()] + '</span><strong>' + d.getDate() + '</strong><span class="visually-hidden"> de ' + P.MESES[d.getMonth()] + '</span>' + (nl ? '<span class="livres">' + nl + ' livre' + (nl > 1 ? 's' : '') + '</span>' : '') + '</button>' +
        '<div class="eventos">' + (ev.length || gg.length ? ev.map(evento).join('') + gg.map(function (e) { return eventoGoogle(e, google.eventos.indexOf(e)); }).join('') : '<span class="vazio pequeno">Livre</span>') + '</div></div>';
    }).join('') + '</div></div>';
  }
  function mes() {
    var d = P.dataDe(foco); d.setDate(1);
    var ini = inicioSemana(P.iso(d)), h = P.hoje(), m = d.getMonth(), html = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'].map(function (x) { return '<div class="cab">' + x + '</div>'; }).join('');
    for (var i = 0; i < 42; i++) {
      var s = P.somarDias(ini, i), dd = P.dataDe(s);
      if (i === 35 && dd.getMonth() !== m) break;
      var ev = doDia(s), conf = ev.filter(function (a) { return a.status !== 'Pendente' && a.status !== 'Aguardando sinal'; }).length, pend = ev.length - conf, ng = googleDoDia(s).length;
      html += '<button type="button" class="d' + (dd.getMonth() !== m ? ' fora' : '') + (s === h ? ' hoje' : '') + '" data-dia="' + s + '"><span class="n">' + dd.getDate() + '<span class="visually-hidden"> de ' + P.MESES[dd.getMonth()] + (ev.length ? '' : ', livre') + '</span></span>' +
        (conf ? '<span class="q">' + conf + ' agend.</span>' : '') + (pend ? '<span class="q p">' + pend + ' pedido' + (pend > 1 ? 's' : '') + '</span>' : '') + (ng ? '<span class="q g">' + ng + ' Google</span>' : '') + '</button>';
    }
    return '<div class="cartao calendario"><div class="mes">' + html + '</div></div>';
  }
  // horário de atendimento do dia (Configurações): [[ini, fim], ...] em minutos
  var PASSO = 30;
  function faixasDia(s) {
    var t = ((P.catalogo().config || {}).horarios || [])[P.dataDe(s).getDay()] || '', out = [];
    String(t).split(/[,;]/).forEach(function (f) { var m = /(\d{1,2}):(\d{2})\s*[-–a]+\s*(\d{1,2}):(\d{2})/.exec(f); if (m) out.push([+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]]); });
    return out;
  }
  function fimDe(a) { var i = P.paraMin(a.hora); return a.fim ? P.paraMin(a.fim) : i + (Number(a.duracaoMin) || 60); }
  // grade do dia: cada horário de 30 em 30 minutos, livre ou ocupado
  function grade(s) {
    var fx = faixasDia(s), ev = P.agendamentos(function (a) { return a.data === s && P.ocupa(a); }), gg = googleDoDia(s);
    var ocup = ev.map(function (a) { return { ini: P.paraMin(a.hora), fim: fimDe(a), a: a }; })
      .concat(gg.filter(function (e) { return !e.diaTodo; }).map(function (e) { return { ini: P.paraMin(e.inicio), fim: P.paraMin(e.fim), g: e }; }));
    var tempos = {};
    fx.forEach(function (f) { for (var t = f[0]; t < f[1]; t += PASSO) tempos[t] = 1; });
    ocup.forEach(function (o) { tempos[o.ini] = 1; });
    var agora = s === P.hoje() ? P.paraMin(new Date().toTimeString().slice(0, 5)) : s < P.hoje() ? 24 * 60 : -1;
    return Object.keys(tempos).map(Number).sort(function (x, y) { return x - y; }).map(function (t) {
      var comeca = ocup.filter(function (o) { return o.ini >= t && o.ini < t + PASSO; }),
        cobre = ocup.filter(function (o) { return o.ini < t && o.fim > t; }),
        aberto = fx.some(function (f) { return t >= f[0] && t < f[1]; });
      return { t: t, comeca: comeca, cobre: cobre, livre: !comeca.length && !cobre.length && aberto, passou: t + PASSO <= agora, aberto: aberto };
    });
  }
  function livresDoDia(s) { return grade(s).filter(function (x) { return x.livre && !x.passou; }).length; }
  P.gradeDoDia = grade;
  function dia() {
    var g = grade(foco), adm = P.admin(), fechado = !faixasDia(foco).length;
    var outros = P.agendamentos(function (a) { return a.data === foco && !P.ocupa(a); }), diaTodo = googleDoDia(foco).filter(function (e) { return e.diaTodo; });
    var nl = g.filter(function (x) { return x.livre && !x.passou; }).length, no = g.filter(function (x) { return !x.livre && (x.comeca.length || x.cobre.length); }).length;
    var linhas = g.map(function (x) {
      var hora = P.paraHora(x.t), cont;
      if (x.comeca.length) cont = x.comeca.map(function (o) { return o.a ? evento(o.a) : eventoGoogle(o.g, google.eventos.indexOf(o.g)); }).join('');
      else if (x.cobre.length) { var o = x.cobre[0]; cont = '<span class="cont">Ocupado · continuação ' + (o.a ? 'de ' + esc(o.a.nome) + ' (' + esc(o.a.hora) + ')' : 'de ' + esc(o.g.titulo)) + '</span>'; }
      else if (x.livre) cont = x.passou ? '<span class="vazio">Livre (já passou)</span>' : adm ? '<button type="button" class="livre-bt" data-livre="' + hora + '"><b>Livre</b><span>+ Agendar às ' + hora + '</span></button>' : '<span class="livre-txt"><b>Livre</b></span>';
      else cont = '<span class="vazio">Fora do horário de atendimento</span>';
      return '<div class="slot' + (x.livre ? ' slot--livre' : x.comeca.length ? ' slot--ocupado' : x.cobre.length ? ' slot--cont' : ' slot--fora') + (x.passou ? ' slot--passou' : '') + '"><span class="slot-h">' + hora + '</span><div class="slot-c">' + cont + '</div></div>';
    }).join('');
    return '<div class="cartao dia-lista"><h2 style="margin-bottom:4px">' + P.SEMANA_LONGA[P.dataDe(foco).getDay()] + ', ' + P.br(foco) + '</h2>' +
      '<p class="suave pequeno" style="margin:0 0 12px" data-resumo-dia>' + (fechado ? 'Dia sem horário de atendimento (veja Configurações › Horários).' : nl + ' horário' + (nl === 1 ? '' : 's') + ' livre' + (nl === 1 ? '' : 's') + ' · ' + no + ' ocupado' + (no === 1 ? '' : 's') + ' (de 30 em 30 minutos)') + '</p>' +
      (diaTodo.length ? '<div class="lista-linhas" style="margin-bottom:8px">' + diaTodo.map(function (e) { return '<div>' + eventoGoogle(e, google.eventos.indexOf(e)) + '</div>'; }).join('') + '</div>' : '') +
      '<div class="grade-dia">' + (g.length ? linhas : '<p class="vazio">Nenhum atendimento neste dia.</p>') + '</div>' +
      (outros.length ? '<h3 class="pequeno" style="margin:14px 0 6px">Cancelados e recusados</h3><div class="lista-linhas">' + outros.map(function (a) { return '<div>' + evento(a) + '</div>'; }).join('') + '</div>' : '') +
      (adm ? '<div class="botoes" style="margin-top:12px"><button class="bt bt--contorno bt--pequeno" type="button" data-novo-dia>+ Agendar neste dia</button></div>' : '') + '</div>';
  }
  function titulo() {
    var d = P.dataDe(foco);
    if (vista === 'mes') return P.MESES[d.getMonth()] + ' de ' + d.getFullYear();
    if (vista === 'dia') return P.brCurta(foco) + ' · ' + P.SEMANA[d.getDay()];
    var ini = inicioSemana(foco); return P.brCurta(ini) + ' a ' + P.brCurta(P.somarDias(ini, 5));
  }
  function lateral() {
    var ped = P.pedidosAbertos(), am = P.somarDias(P.hoje(), 1);
    var amanha = P.agendamentos(function (a) { return a.data === am && a.status === 'Confirmado'; });
    return '<div class="cartao"><h2>Pedidos do site</h2><div class="lista-linhas">' + (ped.length ? ped.map(function (a) {
      return '<div><div style="flex:1 1 160px;min-width:0"><b>' + esc(a.nome) + '</b><br><span class="suave pequeno">' + esc(a.procedimento) + ' · ' + P.brCurta(a.data) + ' ' + esc(a.hora) + '</span></div>' +
        P.selo(a.status) + '<button class="bt bt--verde bt--pequeno" data-confirmar="' + esc(a.id) + '">Confirmar</button><button class="bt bt--link" data-ag="' + esc(a.id) + '">Detalhes</button></div>';
    }).join('') : '<p class="vazio">Nenhum pedido esperando.</p>') + '</div></div>' +
    '<div class="cartao"><h2>Lembretes de amanhã</h2><p class="suave pequeno" style="margin:4px 0 0">O e-mail de lembrete sai sozinho. Se quiser, lembre também pelo WhatsApp.</p><div class="lista-linhas">' + (amanha.length ? amanha.map(function (a) {
      return '<div><div style="flex:1 1 160px;min-width:0"><b>' + esc(a.hora) + ' · ' + esc(a.nome) + '</b><br><span class="suave pequeno">' + esc(a.procedimento) + '</span></div>' +
        (a.presenca === 'Confirmada' ? '<span class="selo selo--verde">Presença confirmada</span>' : a.presenca ? '<span class="selo selo--amarelo">' + esc(a.presenca) + '</span>' : '<span class="selo">Sem resposta</span>') +
        (a.telefone ? '<a class="bt bt--contorno bt--pequeno" target="_blank" rel="noopener" href="' + esc(P.whats(a.telefone, P.textoLembrete(a))) + '">Lembrar pelo WhatsApp</a>' : '') + '</div>';
    }).join('') : '<p class="vazio">Nenhum atendimento confirmado para amanhã.</p>') + '</div></div>';
  }
  var area = null;
  function desenhar() {
    area.innerHTML = '<div class="cabeca"><h1>' + (P.admin() ? 'Agenda' : 'Minha agenda') + '</h1><div class="acoes">' + (P.admin() ? '<button class="bt" type="button" data-novo>+ Novo agendamento</button>' : '') + '</div></div>' +
      '<div class="cabeca"><div class="acoes" style="align-items:center"><button class="bt bt--contorno bt--pequeno" data-nav="-1" aria-label="Anterior">‹</button><button class="bt bt--contorno bt--pequeno" data-nav="0">Hoje</button><button class="bt bt--contorno bt--pequeno" data-nav="1" aria-label="Próximo">›</button><h2 style="font-size:1.1rem;margin-left:6px" aria-live="polite">' + titulo() + '</h2></div>' +
      '<div class="segmentos" role="group" aria-label="Visualização">' + [['mes', 'Mês'], ['semana', 'Semana'], ['dia', 'Dia']].map(function (v) { return '<button type="button" data-vista="' + v[0] + '" aria-pressed="' + (vista === v[0]) + '">' + v[1] + '</button>'; }).join('') + '</div></div>' +
      '<div class="legenda" aria-label="Legenda"><span><i style="background:var(--marrom)"></i>Confirmado</span><span><i style="border:2px dashed #9A6B12"></i>Pedido / aguardando sinal</span><span><i style="background:#E3EFE6"></i>Realizado</span><span><i style="background:#FBE6E1"></i>Faltou</span>' + (googleLigada() ? '<span><i style="background:#ECEAE8;border:1px solid #CFC8C2"></i>Agenda Google' + (google.erro ? ' (não carregou)' : google.carregando ? ' (carregando…)' : '') + '</span>' : '') + '</div>' +
      '<div class="colunas"><div class="larga">' + (vista === 'mes' ? mes() : vista === 'dia' ? dia() : semana()) + '</div><div class="estreita">' + lateral() + '</div></div>';
  }
  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button, a'); if (!b) return;
      if (b.hasAttribute('data-novo')) P.novoAgendamento({ data: vista === 'dia' ? foco : P.hoje() });
      else if (b.hasAttribute('data-novo-dia')) P.novoAgendamento({ data: foco });
      else if (b.hasAttribute('data-livre')) P.novoAgendamento({ data: foco, hora: b.getAttribute('data-livre') });
      else if (b.hasAttribute('data-ag')) P.abrirAgendamento(b.getAttribute('data-ag'));
      else if (b.hasAttribute('data-google')) verGoogle(+b.getAttribute('data-google'));
      else if (b.hasAttribute('data-confirmar')) P.acaoAg(b.getAttribute('data-confirmar'), 'confirmar');
      else if (b.hasAttribute('data-dia')) { foco = b.getAttribute('data-dia'); vista = 'dia'; ir(); }
      else if (b.hasAttribute('data-vista')) { vista = b.getAttribute('data-vista'); ir(); }
      else if (b.hasAttribute('data-nav')) {
        var n = +b.getAttribute('data-nav');
        foco = n === 0 ? P.hoje() : vista === 'mes' ? P.somarMeses(foco, n) : P.somarDias(foco, n * (vista === 'dia' ? 1 : 7));
        ir();
      }
    });
  }
  function ir() { history.replaceState(null, '', '#agenda/' + vista + '/' + foco); desenhar(); carregarGoogle(); }

  P.registrar('agenda', {
    titulo: 'Agenda', parceira: true,
    mostrar: function (el, args) {
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area);
      if (['mes', 'semana', 'dia'].indexOf(args[0]) >= 0) vista = args[0];
      foco = /^\d{4}-\d{2}-\d{2}$/.test(args[1] || '') ? args[1] : (foco || P.hoje());
      google.chave = '';
      desenhar(); ligar(); carregarGoogle();
    },
    atualizar: function () { desenhar(); carregarGoogle(); },
  });
})();
