// Clientes: lista com busca e filtros, aviso de cadastro repetido (Juntar), ficha com abas.
// A ficha de saúde não fica guardada no aparelho: vem do servidor a cada abertura, que fica registrada.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, busca = '', filtro = 'todas', atual = null, aba = 'resumo', saude = null;

  function info(c) {
    var h = P.hoje(), ags = P.agendamentos(function (a) { return a.clienteId === c.id; });
    var feitos = ags.filter(function (a) { return a.status === 'Realizado'; });
    var prox = ags.filter(function (a) { return a.data >= h && ['Confirmado', 'Pendente', 'Aguardando sinal'].indexOf(a.status) >= 0; })[0];
    var ult = feitos[feitos.length - 1];
    var fin = P.lista('financeiro').filter(function (f) { return f.clienteId === c.id && f.tipo === 'Entrada'; });
    return { ags: ags, feitos: feitos, prox: prox, ult: ult, faltas: ags.filter(function (a) { return a.status === 'Faltou'; }).length,
      gasto: fin.filter(function (f) { return f.status === 'Pago'; }).reduce(function (s, f) { return s + Number(f.valor || 0); }, 0),
      aberto: fin.filter(function (f) { return f.status === 'Pendente'; }).reduce(function (s, f) { return s + Number(f.valor || 0); }, 0), fin: fin };
  }
  var FILTROS = [['todas', 'Todas'], ['marcadas', 'Com horário marcado'], ['sumidas', 'Sem voltar há 90 dias'], ['aniversario', 'Aniversário no mês'], ['site', 'Vieram pelo site']];
  function passa(c, i) {
    if (busca) { var b = P.normal(busca), d = P.soDigitos(busca); if (P.normal(c.nome).indexOf(b) < 0 && P.normal(c.email).indexOf(b) < 0 && !(d.length >= 3 && P.soDigitos(c.telefone).indexOf(d) >= 0)) return false; }
    if (filtro === 'marcadas') return !!i.prox;
    if (filtro === 'sumidas') return !i.prox && i.ult && i.ult.data < P.somarDias(P.hoje(), -90);
    if (filtro === 'aniversario') return String(c.nascimento || '').slice(5, 7) === P.hoje().slice(5, 7);
    if (filtro === 'site') return /site/i.test(c.origem || '');
    return true;
  }
  // cadastros com o mesmo WhatsApp ou e-mail
  function repetidos() {
    var grupos = {}, out = [];
    P.lista('clientes').forEach(function (c) {
      var chaves = [];
      var t = P.soDigitos(c.telefone).replace(/^55(?=\d{10,11}$)/, ''); if (t.length >= 10) chaves.push('t' + t);
      if (c.email) chaves.push('e' + c.email.toLowerCase());
      chaves.forEach(function (k) { (grupos[k] = grupos[k] || []).push(c); });
    });
    var visto = {};
    Object.keys(grupos).forEach(function (k) {
      var g = grupos[k]; if (g.length < 2) return;
      var chave = g.map(function (c) { return c.id; }).sort().join('|'); if (visto[chave]) return; visto[chave] = 1;
      out.push(g.sort(function (a, b) { return String(a.criadoEm).localeCompare(String(b.criadoEm)); }));
    });
    return out;
  }
  function juntar(grupo) {
    var fica = grupo[0], saem = grupo.slice(1);
    P.confirmar('Juntar cadastros', 'Os atendimentos e lançamentos de ' + saem.map(function (c) { return c.nome; }).join(', ') + ' passam para o cadastro de ' + fica.nome + ' (o mais antigo). Dados que faltam nele são completados.', 'Juntar').then(function (sim) {
      if (!sim) return;
      var desfazer = [], novo = Object.assign({}, fica);
      saem.forEach(function (c) {
        ['telefone', 'email', 'cpf', 'nascimento', 'endereco', 'indicacao', 'interesses'].forEach(function (k) { if (!novo[k] && c[k]) novo[k] = c[k]; });
        if (c.notas) novo.notas = (novo.notas ? novo.notas + '\n' : '') + c.notas;
        ['agendamentos', 'financeiro'].forEach(function (col) {
          P.lista(col).filter(function (x) { return x.clienteId === c.id; }).forEach(function (x) {
            desfazer.push([col, Object.assign({}, x)]); P.salvar(col, Object.assign({}, x, { clienteId: fica.id }), true);
          });
        });
        desfazer.push(['clientes', Object.assign({}, c)]); P.salvar('clientes', Object.assign({}, c, { deletedAt: Date.now() }), true);
      });
      desfazer.push(['clientes', Object.assign({}, fica)]); P.salvar('clientes', novo, true);
      P.mudou();
      P.aviso('Cadastros juntados.', { desfazer: function () { desfazer.forEach(function (d) { P.salvar(d[0], Object.assign({}, d[1], { deletedAt: d[1].deletedAt || '', restaurar: true }), true); }); P.mudou(); } });
      P.ir('clientes/' + fica.id);
    });
  }

  function lista() {
    var cs = P.lista('clientes').sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); });
    var rep = repetidos();
    var itens = cs.map(function (c) { return [c, info(c)]; }).filter(function (x) { return passa(x[0], x[1]); });
    return (rep.length ? rep.map(function (g, i) {
      return '<div class="aviso"><b>Cadastro repetido?</b> ' + g.map(function (c) { return esc(c.nome); }).join(' e ') + ' têm o mesmo WhatsApp ou e-mail. <button class="bt bt--link" data-juntar="' + i + '">Juntar</button></div>';
    }).join('') : '') +
      '<p class="suave pequeno" style="margin:0" aria-live="polite">' + itens.length + ' cliente(s)</p>' +
      (itens.length ? itens.slice(0, 300).map(function (x) {
        var c = x[0], i = x[1], selos = [];
        if (i.prox) selos.push('<span class="selo selo--verde">Próximo: ' + P.brCurta(i.prox.data) + '</span>');
        if (i.faltas) selos.push('<span class="selo selo--vermelho">' + i.faltas + ' falta' + (i.faltas > 1 ? 's' : '') + '</span>');
        if (i.aberto) selos.push('<span class="selo selo--amarelo">Em aberto ' + P.moeda(i.aberto) + '</span>');
        if (!i.feitos.length && !i.prox) selos.push('<span class="selo">Nova</span>');
        else if (!i.prox && i.ult && i.ult.data < P.somarDias(P.hoje(), -90)) selos.push('<span class="selo selo--cinza">Sem retorno</span>');
        return '<button type="button" class="cli" data-cli="' + esc(c.id) + '"' + (atual === c.id ? ' aria-current="true"' : '') + '><div class="linha"><b>' + esc(c.nome) + '</b><span class="suave pequeno">' + (i.ult ? 'últ. ' + P.brCurta(i.ult.data) : '') + '</span></div>' +
          '<span class="suave pequeno">' + esc(P.telefoneBr(c.telefone) || c.email || 'sem contato') + '</span>' + (selos.length ? '<div class="selos">' + selos.join('') + '</div>' : '') + '</button>';
      }).join('') : '<p class="vazio">' + (P.lista('clientes').length ? 'Nenhuma cliente com esse filtro.' : 'Nenhuma cliente cadastrada ainda. Os pedidos do site entram aqui sozinhos.') + '</p>');
  }

  function ficha() {
    var c = atual && P.item('clientes', atual);
    if (!c) return '<div class="cartao"><p class="vazio">Escolha uma cliente na lista para ver a ficha.</p></div>';
    var i = info(c);
    var abas = [['resumo', 'Resumo'], ['atendimentos', 'Atendimentos (' + i.ags.length + ')'], ['financeiro', 'Financeiro'], ['saude', 'Saúde e anamnese'], ['notas', 'Anotações']];
    var corpo = '';
    if (aba === 'resumo') corpo = '<div class="blocos">' +
      '<div class="bloco"><span>Atendimentos realizados</span><strong>' + i.feitos.length + '</strong></div>' +
      '<div class="bloco"><span>Total pago</span><strong>' + P.moeda(i.gasto) + '</strong></div>' +
      '<div class="bloco"><span>Último atendimento</span><strong>' + (i.ult ? P.br(i.ult.data) + '</strong><span>' + esc(i.ult.procedimento) + '</span>' : '—</strong>') + '</div>' +
      '<div class="bloco"><span>Próximo horário</span><strong>' + (i.prox ? P.br(i.prox.data) + ' · ' + esc(i.prox.hora) + '</strong><span>' + esc(i.prox.procedimento) + '</span>' : '—</strong>') + '</div>' +
      '<div class="bloco"><span>Faltas</span><strong>' + i.faltas + '</strong></div>' +
      '<div class="bloco"><span>Em aberto</span><strong>' + P.moeda(i.aberto) + '</strong></div></div>' +
      '<div class="blocos" style="margin-top:12px">' + [['CPF', c.cpf], ['Nascimento', P.br(c.nascimento)], ['E-mail', c.email], ['Endereço', c.endereco], ['Interesse', c.interesses], ['Como conheceu', c.indicacao || c.origem]].map(function (x) {
        return '<div class="bloco"><span>' + x[0] + '</span><strong style="font-weight:500;overflow-wrap:anywhere">' + esc(x[1] || '—') + '</strong></div>';
      }).join('') + '</div>';
    else if (aba === 'atendimentos') corpo = i.ags.length ? '<div class="lista-linhas">' + i.ags.slice().reverse().map(function (a) {
      return '<div><b style="min-width:92px">' + P.br(a.data) + '</b><span style="flex:1 1 160px">' + esc(a.procedimento) + ' · ' + esc(a.hora) + '</span>' + P.selo(a.status) + '<button class="bt bt--link" data-ag="' + esc(a.id) + '">Abrir</button></div>';
    }).join('') + '</div>' : '<p class="vazio">Nenhum atendimento ainda.</p>';
    else if (aba === 'financeiro') corpo = i.fin.length ? '<div class="lista-linhas">' + i.fin.sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); }).map(function (f) {
      return '<div><b style="min-width:92px">' + P.br(f.data) + '</b><span style="flex:1 1 160px">' + esc(f.descricao) + '</span>' + (f.status === 'Pago' ? '<span class="selo selo--verde">Pago</span>' : P.vencido(f) ? '<span class="selo selo--vermelho">Vencido</span>' : '<span class="selo selo--amarelo">A receber</span>') + '<b>' + P.moeda(f.valor) + '</b></div>';
    }).join('') + '</div>' : '<p class="vazio">Nenhum lançamento ligado a esta cliente.</p>';
    else if (aba === 'saude') corpo = saudeHtml(c);
    else corpo = '<form data-notas class="grade-form"><label class="campo inteiro"><span>Anotações (só a equipe vê)</span><textarea name="notas" maxlength="2000" style="min-height:160px">' + esc(c.notas || '') + '</textarea></label><div class="botoes inteiro"><button class="bt" type="submit">Salvar anotações</button></div></form>';
    return '<div class="cartao" style="display:flex;flex-direction:column;gap:16px">' +
      '<button class="bt bt--link voltar-lista" data-voltar style="align-self:flex-start">‹ Voltar à lista</button>' +
      '<div class="ficha-topo"><span class="iniciais" aria-hidden="true">' + esc(P.iniciais(c.nome)) + '</span><div class="nome"><h2>' + esc(c.nome) + '</h2><span class="suave pequeno">' + esc([P.telefoneBr(c.telefone), c.email].filter(Boolean).join(' · ') || 'sem contato') + '</span></div>' +
      '<div class="acoes" style="display:flex;flex-wrap:wrap;gap:8px">' + (c.telefone ? '<a class="bt bt--contorno bt--pequeno" target="_blank" rel="noopener" href="' + esc(P.whats(c.telefone, 'Olá, ' + P.primeiroNome(c.nome) + '!')) + '">WhatsApp</a>' : '') +
      '<button class="bt bt--pequeno" data-agendar>Agendar</button><button class="bt bt--contorno bt--pequeno" data-editar>Editar</button><button class="bt bt--link" data-excluir>Excluir</button></div></div>' +
      (saude && saude.id === c.id && saude.alerta ? '<div class="alerta-saude" role="note"><b>Atenção à saúde:</b> ' + esc(saude.alerta) + '</div>' : '') +
      '<div class="abas" role="tablist" aria-label="Partes da ficha">' + abas.map(function (a) { return '<button type="button" role="tab" data-aba="' + a[0] + '" aria-selected="' + (aba === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' +
      '<div role="tabpanel">' + corpo + '</div></div>';
  }

  var ROTULOS = { alergias: 'Alergias', medicamentos: 'Medicamentos em uso', gestacao: 'Gestação / amamentação', pele: 'Pele e tratamentos anteriores', contraindicacoes: 'Contraindicações observadas', observacoes: 'Outras observações' };
  function saudeHtml(c) {
    if (!saude || saude.id !== c.id) return '<p class="aviso-info">Os dados de saúde ficam só no servidor e cada abertura fica registrada (LGPD).</p><button class="bt" data-abrir-saude>Abrir dados de saúde</button>';
    if (saude.carregando) return '<p class="vazio">Carregando…</p>';
    if (saude.erro) return '<p class="erro-form">' + esc(saude.erro) + '</p><button class="bt bt--contorno" data-abrir-saude>Tentar de novo</button>';
    var f = saude.ficha || {};
    return '<form data-saude class="grade-form">' + Object.keys(ROTULOS).map(function (k) {
      return '<label class="campo"><span>' + ROTULOS[k] + '</span><textarea name="' + k + '" maxlength="1000">' + esc(f[k] || '') + '</textarea></label>';
    }).join('') + '<p class="suave pequeno inteiro" style="margin:0">' + (f.atualizadoEm ? 'Atualizado em ' + esc(f.atualizadoEm) + ' por ' + esc(f.atualizadoPor) + '.' : 'Ainda sem anotações de saúde.') + ' As perguntas definitivas da anamnese serão as da Camila.</p>' +
      '<div class="botoes inteiro"><button class="bt" type="submit">Salvar dados de saúde</button></div></form>' +
      '<h3 style="font-size:.95rem;margin:18px 0 6px">Pré-anamneses enviadas pelo site</h3>' + (saude.pre.length ? saude.pre.slice().reverse().map(function (p) {
        return '<div class="bloco" style="margin-bottom:8px"><span>' + esc(p.criadoEm) + '</span>' + Object.keys(p.respostas || {}).map(function (k) { return '<div><b>' + esc(k) + ':</b> ' + esc(p.respostas[k]) + '</div>'; }).join('') + '</div>';
      }).join('') : '<p class="vazio">Nenhuma.</p>') +
      '<details style="margin-top:12px"><summary class="pequeno">Quem abriu esta ficha (' + saude.acessos.length + ')</summary><ul class="pequeno suave">' + saude.acessos.map(function (a) { return '<li>' + esc(a.quando) + ' · ' + esc(a.quem) + ' · ' + esc(a.acao) + '</li>'; }).join('') + '</ul></details>';
  }
  function abrirSaude() {
    var id = atual; saude = { id: id, carregando: true }; desenhar();
    P.chamar('ficha', { clienteId: id }).then(function (r) {
      if (atual !== id) return;
      if (!r.ok) { saude = { id: id, erro: r.erro === 'cliente' ? 'Esta cliente ainda não chegou ao servidor. Aguarde a sincronização e tente de novo.' : P.erroTxt(r.erro) }; desenhar(); return; }
      var f = r.ficha || {}, alerta = [f.alergias && 'alergias: ' + f.alergias, f.contraindicacoes && 'contraindicações: ' + f.contraindicacoes, f.gestacao && 'gestação/amamentação: ' + f.gestacao].filter(Boolean).join(' · ');
      saude = { id: id, ficha: f, pre: r.preAnamneses || [], acessos: r.acessos || [], alerta: alerta }; desenhar();
    });
  }

  function desenhar() {
    var dentro = area.querySelector('.clientes'), rol = dentro ? dentro.querySelector('.lado [data-lista]').scrollTop : 0;
    area.innerHTML = '<div class="cabeca"><h1>Clientes</h1><div class="acoes"><button class="bt" data-nova>+ Nova cliente</button></div></div>' +
      '<div class="clientes' + (atual ? ' com-ficha' : '') + '"><div class="lado"><label class="busca"><span class="visually-hidden">Buscar cliente</span><input type="search" data-busca placeholder="Buscar por nome, WhatsApp ou e-mail" value="' + esc(busca) + '"></label>' +
      '<div class="filtros" role="group" aria-label="Filtrar">' + FILTROS.map(function (f) { return '<button type="button" data-filtro="' + f[0] + '" aria-pressed="' + (filtro === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<div data-lista style="display:flex;flex-direction:column;gap:10px">' + lista() + '</div></div><div class="ficha">' + ficha() + '</div></div>';
    area.querySelector('[data-lista]').scrollTop = rol;
  }
  function ligar() {
    area.addEventListener('input', function (e) {
      if (!e.target.hasAttribute('data-busca')) return;
      busca = e.target.value; area.querySelector('[data-lista]').innerHTML = lista();
    });
    area.addEventListener('submit', function (e) {
      e.preventDefault();
      var c = P.item('clientes', atual); if (!c) return;
      if (e.target.hasAttribute('data-notas')) { P.salvar('clientes', Object.assign({}, c, { notas: e.target.notas.value.trim() })); P.aviso('Anotações salvas.'); }
      if (e.target.hasAttribute('data-saude')) {
        var d = P.dadosForm(e.target), bt = e.target.querySelector('[type=submit]'); bt.disabled = true;
        P.chamar('salvarFicha', { clienteId: atual, ficha: d }).then(function (r) { bt.disabled = false; if (r.ok) { P.aviso('Dados de saúde salvos.'); abrirSaude(); } else P.aviso(P.erroTxt(r.erro), { erro: true }); });
      }
    });
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var c = atual && P.item('clientes', atual);
      if (b.hasAttribute('data-cli')) { P.ir('clientes/' + b.getAttribute('data-cli')); }
      else if (b.hasAttribute('data-filtro')) { filtro = b.getAttribute('data-filtro'); desenhar(); }
      else if (b.hasAttribute('data-nova')) P.novaCliente().then(function (n) { if (n) P.ir('clientes/' + n.id); });
      else if (b.hasAttribute('data-juntar')) juntar(repetidos()[+b.getAttribute('data-juntar')]);
      else if (b.hasAttribute('data-aba')) { aba = b.getAttribute('data-aba'); desenhar(); var t = area.querySelector('[data-aba="' + aba + '"]'); if (t) t.focus(); }
      else if (b.hasAttribute('data-voltar')) P.ir('clientes');
      else if (b.hasAttribute('data-ag')) P.abrirAgendamento(b.getAttribute('data-ag'));
      else if (b.hasAttribute('data-abrir-saude')) abrirSaude();
      else if (c && b.hasAttribute('data-agendar')) P.novoAgendamento({ clienteId: c.id });
      else if (c && b.hasAttribute('data-editar')) P.novaCliente(c);
      else if (c && b.hasAttribute('data-excluir')) {
        P.confirmar('Excluir cliente', 'Excluir o cadastro de ' + c.nome + '? Os atendimentos e lançamentos continuam na agenda e no financeiro.', 'Excluir', true).then(function (sim) {
          if (!sim) return;
          P.comDesfazer('Cadastro excluído.', 'clientes', [{ antes: c, depois: Object.assign({}, c, { deletedAt: Date.now() }) }]);
          P.ir('clientes');
        });
      }
    });
  }
  P.registrar('clientes', {
    titulo: 'Clientes',
    mostrar: function (el, args) {
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area);
      var novo = args[0] || null;
      if (novo !== atual) { aba = 'resumo'; saude = null; }
      atual = novo;
      desenhar(); ligar();
      if (atual && window.innerWidth < 900) area.querySelector('.ficha').scrollIntoView();
    },
    atualizar: function () {
      // não atrapalha quem está digitando
      var a = document.activeElement;
      if (a && area.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
      desenhar();
    },
  });
})();
