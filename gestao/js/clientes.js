// Clientes: lista com busca e filtros, aviso de cadastro repetido (Juntar), ficha com abas.
// A ficha de saúde não fica guardada no aparelho: vem do servidor a cada abertura, que fica registrada.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, busca = '', filtro = 'todas', interesse = '', parceira = '', atual = null, aba = 'resumo', saude = null, hist = null;

  function info(c) {
    var h = P.hoje(), ags = P.agendamentos(function (a) { return a.clienteId === c.id; });
    var feitos = ags.filter(function (a) { return a.status === 'Realizado'; });
    var prox = ags.filter(function (a) { return a.data >= h && ['Confirmado', 'Pendente', 'Aguardando sinal'].indexOf(a.status) >= 0; })[0];
    var ult = feitos[feitos.length - 1];
    var fin = P.lista('financeiro').filter(function (f) { return f.clienteId === c.id && f.tipo === 'Entrada'; });
    return { ags: ags, feitos: feitos, prox: prox, ult: ult, faltas: ags.filter(function (a) { return a.status === 'Faltou'; }).length,
      gasto: fin.filter(function (f) { return f.status === 'Pago'; }).reduce(function (s, f) { return s + Number(f.valor || 0); }, 0),
      aberto: fin.filter(function (f) { return f.status === 'Pendente'; }).reduce(function (s, f) { return s + Number(f.valor || 0); }, 0),
      vencido: fin.filter(P.vencido).reduce(function (s, f) { return s + Number(f.valor || 0); }, 0), fin: fin };
  }
  var FILTROS = [['todas', 'Todas'], ['ativas', 'Ativas'], ['marcadas', 'Com horário marcado'], ['vencido', 'Com valor vencido'], ['incompleto', 'Cadastro incompleto'], ['novas', 'Novas no mês'], ['sumidas', 'Sumidas'], ['aniversario', 'Aniversário no mês'], ['site', 'Vieram pelo site']];
  var INTERESSES = ['Facial', 'Injetáveis', 'Tecnologias', 'Corporal', 'Capilar'];
  function incompleto(c) { return !c.telefone || !c.email || !c.cpf || !c.nascimento; }
  function passa(c, i) {
    if (busca) { var b = P.normal(busca), d = P.soDigitos(busca); if (P.normal(c.nome).indexOf(b) < 0 && P.normal(c.email).indexOf(b) < 0 && !(d.length >= 3 && (P.soDigitos(c.telefone).indexOf(d) >= 0 || P.soDigitos(c.cpf).indexOf(d) >= 0)) && P.normal(c.codigo).indexOf(b) < 0) return false; }
    if (interesse && c.interesses !== interesse) return false;
    if (parceira && !i.ags.some(function (a) { return a.profissional === parceira && a.status === 'Realizado'; })) return false;
    if (filtro === 'ativas') return !!i.prox || (i.ult && i.ult.data >= P.somarMeses(P.hoje(), -12));
    if (filtro === 'marcadas') return !!i.prox;
    if (filtro === 'vencido') return i.vencido > 0;
    if (filtro === 'incompleto') return incompleto(c);
    if (filtro === 'novas') return String(c.criadoEm || '').slice(0, 7) === P.hoje().slice(0, 7);
    if (filtro === 'sumidas') return !i.prox && i.ult && i.ult.data < P.somarMeses(P.hoje(), -(Number((P.catalogo().config || {}).sumidaMeses) || 4));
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
      var cpf = P.soDigitos(c.cpf); if (cpf.length === 11) chaves.push('c' + cpf);
      var nome = P.normal(c.nome).replace(/\s+/g, ' '); if (nome.split(' ').length >= 2) chaves.push('n' + nome);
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
        ['telefone', 'email', 'cpf', 'nascimento', 'endereco', 'indicacao', 'interesses', 'codigo', 'indicadoPor'].forEach(function (k) { if (!novo[k] && c[k]) novo[k] = c[k]; });
        if (c.notas) novo.notas = (novo.notas ? novo.notas + '\n' : '') + c.notas;
        if (Number(c.credito) > 0) novo.credito = Math.round(((Number(novo.credito) || 0) + Number(c.credito)) * 100) / 100;
        ['agendamentos', 'financeiro', 'pacotes'].forEach(function (col) {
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
    return (rep.length && P.admin() ? rep.map(function (g, i) {
      return '<div class="aviso"><b>Cadastro repetido?</b> ' + g.map(function (c) { return esc(c.nome); }).join(' e ') + ' têm o mesmo WhatsApp, e-mail, CPF ou nome. <button class="bt bt--link" data-juntar="' + i + '">Juntar</button></div>';
    }).join('') : '') +
      '<p class="suave pequeno" style="margin:0" aria-live="polite">' + itens.length + ' cliente(s)</p>' +
      (itens.length ? itens.slice(0, 300).map(function (x) {
        var c = x[0], i = x[1], selos = [];
        if (i.prox) selos.push('<span class="selo selo--verde">Próximo: ' + P.brCurta(i.prox.data) + '</span>');
        if (i.faltas) selos.push('<span class="selo selo--vermelho">' + i.faltas + ' falta' + (i.faltas > 1 ? 's' : '') + '</span>');
        if (parceira) selos.push('<span class="selo">Atendida por ' + esc(P.primeiroNome(P.nomeMembro(parceira))) + '</span>');
        if (i.vencido) selos.push('<span class="selo selo--vermelho">Vencido ' + P.moeda(i.vencido) + '</span>');
        else if (i.aberto && P.admin()) selos.push('<span class="selo selo--amarelo">Em aberto ' + P.moeda(i.aberto) + '</span>');
        if (!i.feitos.length && !i.prox) selos.push('<span class="selo">Nova</span>');
        else if (!i.prox && i.ult && i.ult.data < P.somarDias(P.hoje(), -90)) selos.push('<span class="selo selo--cinza">Sem retorno</span>');
        return '<button type="button" class="cli" data-cli="' + esc(c.id) + '"' + (atual === c.id ? ' aria-current="true"' : '') + '><div class="linha"><b>' + esc(c.nome) + '</b><span class="suave pequeno">' + (i.ult ? 'últ. ' + P.brCurta(i.ult.data) : '') + '</span></div>' +
          '<span class="suave pequeno">' + esc(P.telefoneBr(c.telefone) || c.email || 'sem contato') + '</span>' + (selos.length ? '<div class="selos">' + selos.join('') + '</div>' : '') + '</button>';
      }).join('') : '<p class="vazio">' + (P.lista('clientes').length ? 'Nenhuma cliente com esse filtro.' : 'Nenhuma cliente cadastrada ainda. Os pedidos do site entram aqui sozinhos.') + '</p>');
  }

  // ------------------------------------------------------------ página da cliente (tudo dela, por abas)
  function idade(n) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(n || '')) return '';
    var h = P.hoje(), a = Number(h.slice(0, 4)) - Number(n.slice(0, 4)); if (h.slice(5) < n.slice(5)) a--;
    return a > 0 && a < 120 ? a + ' anos' : '';
  }
  function hojeDela(i) { var h = P.hoje(); return i.ags.filter(function (a) { return a.data === h && ['Confirmado', 'Pendente', 'Aguardando sinal'].indexOf(a.status) >= 0; })[0]; }
  function bloco(rot, val, extra) { return '<div class="bloco"><span>' + rot + '</span><strong>' + val + '</strong>' + (extra || '') + '</div>'; }
  function linhaAg(a, comAtender) {
    var acoes = '';
    if (comAtender && ['Confirmado', 'Pendente', 'Aguardando sinal'].indexOf(a.status) >= 0 && a.data <= P.somarDias(P.hoje(), 1)) acoes += '<a class="bt bt--pequeno" href="#atendimento/' + encodeURIComponent(a.id) + '">Atender</a>';
    acoes += '<button class="bt bt--link" data-ag="' + esc(a.id) + '">Abrir</button>';
    return '<div><b style="min-width:92px">' + P.br(a.data) + '</b><span style="flex:1 1 160px;min-width:0">' + esc(a.procedimento) + ' · ' + esc(a.hora) +
      (a.profissional && P.equipe().length > 1 ? '<br><span class="suave pequeno">com ' + esc(P.primeiroNome(P.nomeMembro(a.profissional))) + '</span>' : '') + '</span>' + P.selo(a.status) + acoes + '</div>';
  }
  function prontuarioItem(a) {
    var pts = 0; try { pts = JSON.parse(a.mapa || '[]').length; } catch (e) { pts = 0; }
    var reg = P.regioesResumo(a.regioes, a.materiais), pode = P.admin() || a.profissional === (P.sessao() || {}).email;
    return '<article class="pront" data-pront="' + esc(a.id) + '"><div class="pront-cab"><div><h3>' + P.br(a.data) + ' · ' + esc(a.procedimento) + '</h3><span class="suave pequeno">' + esc(a.hora) +
      (a.profissional ? ' · ' + esc(P.nomeMembro(a.profissional)) : '') + (a.pacoteId ? ' · sessão de pacote' : '') + '</span></div>' +
      '<div class="selos">' + (a.termoEm || a.assinatura ? '<span class="selo selo--verde">Termo assinado</span>' : '<span class="selo selo--cinza">Sem termo</span>') + (pts ? '<span class="selo">' + pts + ' ponto(s) no mapa</span>' : '') + '</div></div>' +
      (a.notas ? '<p class="pront-notas">' + esc(a.notas) + '</p>' : '') +
      (reg || '<p class="suave pequeno" style="margin:6px 0 0">Sem aplicação por região anotada.</p>') +
      '<div class="botoes nao-imprimir" style="justify-content:flex-start;margin-top:8px">' + (pode ? '<button type="button" class="bt bt--contorno bt--pequeno" data-regioes-pront="' + esc(a.id) + '">' + (P.regioesTem(a.regioes) ? 'Corrigir' : 'Preencher') + ' aplicação por região</button>' : '') +
      '<button type="button" class="bt bt--link" data-ag="' + esc(a.id) + '">Abrir atendimento</button></div></article>';
  }
  function pagina() {
    var c = atual && P.item('clientes', atual);
    if (!c) return '<div class="cartao"><p class="vazio">Cliente não encontrada.</p><a href="#clientes">Voltar à lista</a></div>';
    var i = info(c), adm = P.admin(), h = P.hoje(), hj = hojeDela(i);
    var pcs = P.lista('pacotes').filter(function (k) { return k.clienteId === c.id; });
    var orcs = P.lista('orcamentos').filter(function (o) { return o.clienteId === c.id; }).sort(function (a, b) { return String(b.criadoEm || '').localeCompare(String(a.criadoEm || '')); });
    var futuros = i.ags.filter(function (a) { return a.data >= h && a.status !== 'Realizado' && a.status !== 'Faltou' && a.status !== 'Cancelado' && a.status !== 'Recusado'; });
    var passados = i.ags.filter(function (a) { return futuros.indexOf(a) < 0; }).slice().reverse();
    var abas = [['resumo', 'Resumo'], ['agenda', 'Agenda (' + futuros.length + ')'], ['prontuario', 'Prontuário (' + i.feitos.length + ')'], ['saude', 'Saúde e anamnese']]
      .concat(adm ? [['financeiro', 'Financeiro']] : []).concat([['fotos', 'Fotos'], ['documentos', 'Documentos']]).concat(adm ? [['historico', 'Histórico']] : []);
    if (!abas.some(function (a) { return a[0] === aba; })) aba = 'resumo';
    var quem = c.indicadoPor && P.lista('clientes').filter(function (x) { return x.id.toUpperCase() === String(c.indicadoPor).toUpperCase() || (x.codigo && x.codigo.toUpperCase() === String(c.indicadoPor).toUpperCase()); })[0];
    var indicou = c.codigo ? P.lista('clientes').filter(function (x) { return x.indicadoPor && String(x.indicadoPor).toUpperCase() === c.codigo.toUpperCase(); }) : [];
    var corpo = '';
    if (aba === 'resumo') {
      var ativos = pcs.filter(function (k) { return P.sessoesUsadas(k.id) < Number(k.sessoes) && (!k.validade || k.validade >= h); });
      var orcAbertos = orcs.filter(function (o) { return o.status === 'Enviado' || o.status === 'Rascunho' || (o.status === 'Aceito' && !o.pacotes); });
      corpo = '<div class="resumo-cli">' +
        '<section class="cartao-claro"><h3>Próximo horário</h3>' + (i.prox ? '<p class="destaque">' + P.SEMANA[P.dataDe(i.prox.data).getDay()] + ', ' + P.br(i.prox.data) + ' às ' + esc(i.prox.hora) + '</p><p class="suave" style="margin:0">' + esc(i.prox.procedimento) + ' · ' + P.selo(i.prox.status) + '</p>' +
          '<div class="botoes" style="justify-content:flex-start;margin-top:8px">' + (i.prox.data <= P.somarDias(h, 1) ? '<a class="bt bt--pequeno" href="#atendimento/' + encodeURIComponent(i.prox.id) + '">Atender</a>' : '') + '<button class="bt bt--contorno bt--pequeno" data-ag="' + esc(i.prox.id) + '">Abrir</button></div>' :
          '<p class="vazio">Nenhum horário marcado.</p>' + (adm ? '<button class="bt bt--pequeno" data-agendar>Agendar</button>' : '')) + '</section>' +
        '<section class="cartao-claro"><h3>Último atendimento</h3>' + (i.ult ? '<p class="destaque">' + P.br(i.ult.data) + ' · ' + esc(i.ult.procedimento) + '</p>' + (i.ult.notas ? '<p class="pequeno" style="margin:4px 0 0">' + esc(i.ult.notas) + '</p>' : '') +
          (P.regioesTem(i.ult.regioes) ? '<p class="pequeno suave" style="margin:4px 0 0">' + esc(P.regioesLinha(i.ult.regioes)) + '</p>' : '') + '<button class="bt bt--link" data-ir-aba="prontuario" style="padding:0">Ver prontuário completo</button>' : '<p class="vazio">Ainda não foi atendida.</p>') + '</section>' +
        '</div>' +
        '<div class="blocos">' + bloco('Atendimentos', i.feitos.length) + bloco('Faltas', i.faltas) + (adm ? bloco('Total pago', P.moeda(i.gasto)) + bloco('Em aberto', P.moeda(i.aberto), (i.vencido ? '<span class="selo selo--vermelho">vencido ' + P.moeda(i.vencido) + '</span>' : '') + (i.aberto > 0 ? '<button class="bt bt--link" data-ir-aba="financeiro" style="padding:0;min-height:32px">Receber</button>' : '')) + bloco('Crédito', P.moeda(c.credito)) : '') + '</div>' +
        (ativos.length ? '<h3 class="sub">Pacotes ativos</h3><div class="lista-linhas">' + ativos.map(function (k) { var u = P.sessoesUsadas(k.id); return '<div><span style="flex:1 1 180px"><b>' + esc(k.procedimento) + '</b> · ' + u + ' de ' + k.sessoes + ' sessões' + (k.validade ? ' · até ' + P.br(k.validade) : '') + '</span><span class="progresso" style="flex:0 0 100px"><i style="width:' + Math.min(100, Math.round(u / Number(k.sessoes) * 100)) + '%"></i></span></div>'; }).join('') + '</div>' : '') +
        (adm && orcAbertos.length ? '<h3 class="sub">Orçamentos em aberto</h3><div class="lista-linhas">' + orcAbertos.map(function (o) { return '<div><span style="flex:1 1 180px">' + P.moeda(o.total) + (o.validade ? ' · válido até ' + P.br(o.validade) : '') + '</span><span class="selo">' + esc(o.status === 'Aceito' ? 'Aceito — virar pacote' : o.status) + '</span><button class="bt bt--link" data-orc="' + esc(o.id) + '">Abrir</button></div>'; }).join('') + '</div>' : '') +
        '<h3 class="sub">Anotações sobre ela</h3><form data-notas class="grade-form"><label class="campo inteiro"><span class="visually-hidden">Anotações (só a equipe vê)</span><textarea name="notas" maxlength="2000" placeholder="Preferências, combinados, observações… (só a equipe vê)">' + esc(c.notas || '') + '</textarea></label><div class="botoes inteiro"><button class="bt bt--contorno bt--pequeno" type="submit">Salvar anotações</button></div></form>' +
        '<h3 class="sub">Cadastro</h3><div class="blocos">' + [['CPF', c.cpf], ['Nascimento', c.nascimento ? P.br(c.nascimento) + (idade(c.nascimento) ? ' (' + idade(c.nascimento) + ')' : '') : ''], ['E-mail', c.email], ['Endereço', c.endereco], ['Interesse', c.interesses], ['Como conheceu', c.indicacao || c.origem]].map(function (x) {
          return '<div class="bloco"><span>' + x[0] + '</span><strong style="font-weight:500;overflow-wrap:anywhere">' + esc(x[1] || '—') + '</strong></div>';
        }).join('') +
        (adm ? '<div class="bloco"><span>Código de indicação</span><strong>' + (c.codigo ? esc(c.codigo) + '</strong><span>' + indicou.length + ' indicada(s)</span>' : '—</strong><button class="bt bt--link" data-gerar-codigo style="padding:0;min-height:32px">Gerar código</button>') + '</div>' +
          '<div class="bloco"><span>Quem indicou</span><strong style="font-weight:500">' + (quem ? '<a href="#clientes/' + esc(quem.id) + '">' + esc(quem.nome) + '</a>' : '—') + '</strong></div>' : '') + '</div>' +
        (adm ? '<div class="botoes" style="justify-content:flex-start"><button class="bt bt--contorno bt--pequeno" data-editar>Editar cadastro</button></div>' : '');
    } else if (aba === 'agenda') {
      corpo = '<div class="botoes" style="justify-content:flex-start;margin-bottom:8px">' + (adm ? '<button class="bt bt--pequeno" data-agendar>+ Agendar</button>' : '') + '</div>' +
        '<h3 class="sub" style="margin-top:0">Próximos</h3>' + (futuros.length ? '<div class="lista-linhas">' + futuros.map(function (a) { return linhaAg(a, true); }).join('') + '</div>' : '<p class="vazio">Nada marcado.</p>') +
        '<h3 class="sub">Anteriores</h3>' + (passados.length ? '<div class="lista-linhas">' + passados.map(function (a) { return linhaAg(a, false); }).join('') + '</div>' : '<p class="vazio">Nenhum.</p>');
    } else if (aba === 'prontuario') {
      corpo = '<div class="pront-topo"><p class="suave pequeno" style="margin:0">Todos os atendimentos realizados, do mais recente ao mais antigo: anotações, aplicação por região, produtos e lotes, termo.</p>' +
        (i.feitos.length ? '<button type="button" class="bt bt--contorno bt--pequeno nao-imprimir" data-imprimir-pront>Imprimir prontuário</button>' : '') + '</div>' +
        '<div class="so-impressao"><h2>Prontuário — ' + esc(c.nome) + '</h2><p>' + esc([c.cpf && 'CPF ' + c.cpf, c.nascimento && 'nascimento ' + P.br(c.nascimento), P.telefoneBr(c.telefone)].filter(Boolean).join(' · ')) + '</p></div>' +
        (i.feitos.length ? i.feitos.slice().reverse().map(prontuarioItem).join('') : '<p class="vazio">Nenhum atendimento realizado ainda.</p>') +
        '<div class="so-impressao rel-assina" style="margin-top:28px"><p>______________________________________<br>Camila Girardi — COREN-PR 499884</p><p class="pequeno">Impresso em ' + P.br(h) + '.</p></div>';
    } else if (aba === 'financeiro') {
      var recibos = i.fin.filter(function (f) { return f.status === 'Pago'; });
      corpo = '<div class="botoes" style="justify-content:flex-start;margin-bottom:8px"><button class="bt bt--pequeno" data-lancar>+ Lançamento</button>' + (P.novoOrcamento ? '<button class="bt bt--contorno bt--pequeno" data-orcar>+ Orçamento</button>' : '') + '<button class="bt bt--contorno bt--pequeno" data-novo-pacote>+ Pacote</button></div>' +
        '<div class="blocos">' + bloco('Total pago', P.moeda(i.gasto)) + bloco('Em aberto', P.moeda(i.aberto)) + bloco('Vencido', P.moeda(i.vencido)) + bloco('Crédito', P.moeda(c.credito)) + '</div>' +
        '<h3 class="sub">Lançamentos</h3>' + (i.fin.length ? '<div class="lista-linhas">' + i.fin.slice().sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); }).map(function (f) {
          return '<div><b style="min-width:92px">' + P.br(f.data) + '</b><span style="flex:1 1 160px">' + esc(f.descricao) + (f.forma ? ' · ' + esc(f.forma) : '') + '</span>' + (f.status === 'Pago' ? '<span class="selo selo--verde">Pago</span>' : P.vencido(f) ? '<span class="selo selo--vermelho">Vencido</span>' : '<span class="selo selo--amarelo">A receber</span>') + '<b>' + P.moeda(f.valor) + '</b>' + (f.status !== 'Pago' ? '<button class="bt bt--verde bt--pequeno" data-recebido="' + esc(f.id) + '">Recebido</button>' : '') + '<button class="bt bt--link" data-lanc="' + esc(f.id) + '">Abrir</button>' + (f.status === 'Pago' ? '<button class="bt bt--link" data-recibo="' + esc(f.id) + '">Recibo</button>' : '') + '</div>';
        }).join('') + '</div>' : '<p class="vazio">Nenhum lançamento ligado a ela.</p>') +
        '<h3 class="sub">Pacotes</h3>' + (pcs.length ? '<div class="lista-linhas">' + pcs.map(function (k) {
          var u = P.sessoesUsadas(k.id), tot = Number(k.sessoes), venc = k.validade && k.validade < h;
          return '<div><span style="flex:1 1 180px;min-width:0"><b>' + esc(k.procedimento) + '</b><br><span class="suave pequeno">' + u + ' de ' + tot + ' sessões' + (k.validade ? ' · válido até ' + P.br(k.validade) : '') + '</span></span>' +
            (u >= tot ? '<span class="selo selo--cinza">Concluído</span>' : venc ? '<span class="selo selo--vermelho">Vencido</span>' : '<span class="selo selo--verde">Ativo</span>') + '<button class="bt bt--link" data-contrato="' + esc(k.id) + '">Contrato</button></div>';
        }).join('') + '</div>' : '<p class="vazio">Nenhum pacote.</p>') +
        '<h3 class="sub">Orçamentos</h3>' + (orcs.length ? '<div class="lista-linhas">' + orcs.map(function (o) { return '<div><b style="min-width:92px">' + esc(String(o.criadoEm || '').slice(0, 10) ? P.br(String(o.criadoEm).slice(0, 10)) : '') + '</b><span style="flex:1 1 140px">' + P.moeda(o.total) + '</span><span class="selo">' + esc(o.status || 'Rascunho') + '</span><button class="bt bt--link" data-orc="' + esc(o.id) + '">Abrir</button></div>'; }).join('') + '</div>' : '<p class="vazio">Nenhum orçamento.</p>') +
        (recibos.length ? '<p class="pequeno suave" style="margin:12px 0 0">Recibos: toque em “Recibo” no pagamento.</p>' : '');
    }
    else if (aba === 'saude') corpo = saudeHtml(c);
    else if (aba === 'documentos') corpo = '<div class="filtros">' + [['consentimento', 'Termo de consentimento'], ['contrato', 'Contrato de pacote'], ['imagem', 'Uso de imagem'], ['anamnese', 'Ficha de anamnese']].concat(adm ? [['recibo', 'Recibo']] : [])
        .map(function (d) { return '<button type="button" class="bt bt--contorno bt--pequeno" data-doc="' + d[0] + '">' + d[1] + '</button>'; }).join('') + '</div>';
    else if (aba === 'historico') corpo = historicoHtml(c);
    else if (aba === 'fotos') corpo = '<p class="aviso-info" style="margin:0 0 8px">As fotos ficam numa pasta privada no Google Drive e cada abertura fica registrada (LGPD). Não ficam guardadas neste aparelho.</p><div data-galeria></div>';
    var mais = adm ? '<details class="mais-acoes"><summary class="bt bt--contorno bt--pequeno">Mais</summary><div class="mais-menu">' + (P.novoOrcamento ? '<button type="button" data-orcar>Novo orçamento</button>' : '') + '<button type="button" data-lancar>Novo lançamento</button><button type="button" data-novo-pacote>Novo pacote</button><button type="button" data-editar>Editar cadastro</button><button type="button" data-excluir>Excluir cadastro</button></div></details>' : '';
    return '<div class="pagina-cli">' +
      '<a class="bt bt--link voltar-cli nao-imprimir" href="#clientes">‹ Todas as clientes</a>' +
      '<div class="cartao cli-topo"><div class="ficha-topo"><span class="iniciais" aria-hidden="true">' + esc(P.iniciais(c.nome)) + '</span><div class="nome"><h1>' + esc(c.nome) + '</h1><span class="suave pequeno">' + esc([idade(c.nascimento), P.telefoneBr(c.telefone), c.email].filter(Boolean).join(' · ') || 'sem contato') + '</span></div></div>' +
      '<div class="acoes cli-acoes nao-imprimir">' + (hj ? '<a class="bt bt--verde" href="#atendimento/' + encodeURIComponent(hj.id) + '">Atender agora (' + esc(hj.hora) + ')</a>' : '') +
        (c.telefone ? '<a class="bt bt--contorno bt--pequeno" target="_blank" rel="noopener" href="' + esc(P.whats(c.telefone, 'Olá, ' + P.primeiroNome(c.nome) + '!')) + '">WhatsApp</a>' : '') +
        (adm ? '<button class="bt bt--pequeno" data-agendar>Agendar</button>' : '') + mais + '</div>' +
      (saude && saude.id === c.id && saude.alerta ? '<div class="alerta-saude" role="note"><b>Atenção à saúde:</b> ' + esc(saude.alerta) + '</div>' : saude && saude.id === c.id ? '' : '<p class="pequeno nao-imprimir" style="margin:0"><button type="button" class="bt bt--link" data-abrir-saude style="padding:0;min-height:32px;white-space:normal;text-align:left">Ver alertas de saúde (alergias, medicamentos…)</button></p>') + '</div>' +
      '<div class="cartao"><div class="abas" role="tablist" aria-label="Partes da ficha">' + abas.map(function (a) { return '<button type="button" role="tab" data-aba="' + a[0] + '" aria-selected="' + (aba === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' +
      '<div role="tabpanel" class="cli-corpo">' + corpo + '</div></div></div>';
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
        return '<div class="bloco" style="margin-bottom:8px"><span>' + esc(p.criadoEm) + '</span>' + Object.keys(p.respostas || {}).map(function (k) { return '<div><b>' + esc((window.CGTextos && CGTextos.anamnese[k]) || k) + '</b><br>' + esc(p.respostas[k]) + '</div>'; }).join('') + '</div>';
      }).join('') : '<p class="vazio">Nenhuma.</p>') +
      '<details style="margin-top:12px"><summary class="pequeno">Quem abriu esta ficha (' + saude.acessos.length + ')</summary><ul class="pequeno suave">' + saude.acessos.map(function (a) { return '<li>' + esc(a.quando) + ' · ' + esc(a.quem) + ' · ' + esc(a.acao) + '</li>'; }).join('') + '</ul></details>';
  }
  function historicoHtml(c) {
    if (!hist || hist.id !== c.id) { carregarHist(c.id); return '<p class="vazio">Carregando…</p>'; }
    if (hist.erro) return '<p class="aviso">' + esc(hist.erro) + ' <button class="bt bt--link" data-hist-de-novo>Tentar de novo</button></p>';
    if (hist.carregando) return '<p class="vazio">Carregando…</p>';
    return '<h3 style="font-size:.95rem;margin:0 0 6px">E-mails enviados</h3>' + (hist.mensagens.length ? '<div class="lista-linhas">' + hist.mensagens.map(function (m) {
      return '<div><b style="min-width:120px">' + esc(P.br(m.quando) + m.quando.slice(10)) + '</b><span style="flex:1 1 160px">' + esc(m.assunto) + '</span><span class="selo selo--cinza">' + esc(m.situacao) + '</span></div>';
    }).join('') + '</div>' : '<p class="vazio">Nenhum e-mail.</p>') +
      '<h3 style="font-size:.95rem;margin:18px 0 6px">Quem abriu dados de saúde e documentos</h3>' + (hist.acessos.length ? '<div class="lista-linhas">' + hist.acessos.map(function (a) {
        return '<div><b style="min-width:120px">' + esc(P.br(a.quando) + a.quando.slice(10)) + '</b><span style="flex:1 1 160px">' + esc(P.nomeMembro(a.quem)) + ' — ' + esc(a.acao) + '</span></div>';
      }).join('') + '</div>' : '<p class="vazio">Nenhum acesso registrado.</p>') + '<p class="pequeno suave">O registro de acessos não pode ser editado (LGPD).</p>' +
      '<h3 style="font-size:.95rem;margin:18px 0 6px">Dados pessoais (LGPD)</h3><p class="pequeno suave" style="margin:0 0 8px">Quando a cliente pede uma cópia ou a exclusão dos dados dela.</p><div class="botoes" style="justify-content:flex-start"><button type="button" class="bt bt--contorno bt--pequeno" data-lgpd-exportar>Baixar todos os dados dela</button><button type="button" class="bt bt--contorno bt--pequeno" data-lgpd-apagar>Apagar os dados dela</button></div>';
  }
  function carregarHist(id) {
    if (hist && hist.id === id && hist.carregando) return;
    hist = { id: id, carregando: true };
    P.chamar('historico', { clienteId: id }).then(function (r) {
      if (!hist || hist.id !== id) return;
      hist = r.ok ? { id: id, acessos: r.acessos || [], mensagens: r.mensagens || [] } : { id: id, erro: r.erro === 'rede' ? 'Sem internet: o histórico precisa de conexão.' : r.erro === 'cliente' ? 'Esta cliente ainda não chegou ao servidor.' : 'Não foi possível carregar.' };
      if (area && area.isConnected && atual === id && aba === 'historico') desenhar();
    });
  }
  // importar planilha (CSV salvo pelo Excel ou Google Planilhas)
  function lerCsv(txt) {
    txt = txt.replace(/^\uFEFF/, '');
    var sep = (txt.split('\n')[0].match(/;/g) || []).length > (txt.split('\n')[0].match(/,/g) || []).length ? ';' : ',';
    var linhas = [], campo = '', linha = [], aspas = false;
    for (var k = 0; k < txt.length; k++) {
      var ch = txt[k];
      if (aspas) { if (ch === '"' && txt[k + 1] === '"') { campo += '"'; k++; } else if (ch === '"') aspas = false; else campo += ch; }
      else if (ch === '"') aspas = true;
      else if (ch === sep) { linha.push(campo); campo = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && txt[k + 1] === '\n') k++; linha.push(campo); campo = ''; if (linha.some(function (x) { return x.trim(); })) linhas.push(linha); linha = []; }
      else campo += ch;
    }
    linha.push(campo); if (linha.some(function (x) { return x.trim(); })) linhas.push(linha);
    return linhas;
  }
  var COLS = { nome: /^nome/, telefone: /whats|telefone|celular|fone/, email: /e-?mail/, cpf: /^cpf/, nascimento: /nasc|aniver/, endereco: /endere/, interesses: /interesse/, notas: /obs|nota/ };
  function dataIso(v) { v = String(v || '').trim(); var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v); if (m) return m[3] + '-' + P.dois(m[2]) + '-' + P.dois(m[1]); return /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''; }
  function importar() {
    var j = P.janela({ titulo: 'Importar clientes de planilha', html: '<p style="margin:0">No Excel ou no Google Planilhas, use “Salvar como / Fazer download” em <b>CSV</b>. A primeira linha precisa ter os títulos: Nome, WhatsApp, E-mail, CPF, Nascimento, Endereço, Interesse, Observações (só Nome é obrigatório).</p>' +
      '<label class="campo"><span>Arquivo CSV</span><input type="file" accept=".csv,text/csv" data-arquivo></label><div data-previa></div>' +
      '<div class="botoes"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button type="button" class="bt" data-importar disabled>Importar</button></div>' });
    var novas = [];
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    j.el.querySelector('[data-arquivo]').addEventListener('change', function (e) {
      var f = e.target.files[0], prev = j.el.querySelector('[data-previa]'); if (!f) return;
      if (f.size > 2e6) { prev.innerHTML = '<p class="erro-form">Arquivo grande demais (máximo 2 MB).</p>'; return; }
      var rd = new FileReader();
      rd.onload = function () {
        var ls = lerCsv(String(rd.result)), cab = (ls.shift() || []).map(function (h) { return P.normal(h); }), mapa = {};
        Object.keys(COLS).forEach(function (k) { var ix = cab.findIndex(function (h) { return COLS[k].test(h); }); if (ix >= 0) mapa[k] = ix; });
        if (!('nome' in mapa)) { prev.innerHTML = '<p class="erro-form">Não achei a coluna “Nome” na primeira linha.</p>'; return; }
        var existentes = {}, repetidas = 0, ruins = 0;
        P.lista('clientes').forEach(function (c) { [P.soDigitos(c.telefone).replace(/^55(?=\d{10,11}$)/, ''), (c.email || '').toLowerCase(), P.soDigitos(c.cpf)].forEach(function (k) { if (k && k.length > 5) existentes[k] = 1; }); });
        novas = [];
        ls.slice(0, 2000).forEach(function (l) {
          var g = function (k) { return k in mapa ? String(l[mapa[k]] || '').trim() : ''; };
          var c = { nome: g('nome').slice(0, 80), telefone: P.soDigitos(g('telefone')).replace(/^55(?=\d{10,11}$)/, '').slice(0, 13), email: g('email').toLowerCase().slice(0, 120), cpf: P.soDigitos(g('cpf')).replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4'),
            nascimento: dataIso(g('nascimento')), endereco: g('endereco').slice(0, 200), interesses: INTERESSES.filter(function (x) { return P.normal(x) === P.normal(g('interesses')); })[0] || '', notas: g('notas').slice(0, 2000), origem: 'importação' };
          if (c.nome.length < 2) { ruins++; return; }
          if (c.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email)) c.email = '';
          var ks = [c.telefone, c.email, P.soDigitos(c.cpf)].filter(function (k) { return k && k.length > 5; });
          if (ks.some(function (k) { return existentes[k]; })) { repetidas++; return; }
          ks.forEach(function (k) { existentes[k] = 1; });
          novas.push(c);
        });
        prev.innerHTML = '<p class="aviso-info">' + novas.length + ' cliente(s) para importar' + (repetidas ? ' · ' + repetidas + ' já cadastrada(s) (puladas)' : '') + (ruins ? ' · ' + ruins + ' linha(s) sem nome (puladas)' : '') + '.</p>' +
          (novas.length ? '<ul class="pequeno">' + novas.slice(0, 5).map(function (c) { return '<li>' + esc(c.nome) + (c.telefone ? ' · ' + esc(P.telefoneBr(c.telefone)) : '') + '</li>'; }).join('') + (novas.length > 5 ? '<li>…</li>' : '') + '</ul>' : '');
        j.el.querySelector('[data-importar]').disabled = !novas.length;
      };
      rd.readAsText(f, 'utf-8');
    });
    j.el.querySelector('[data-importar]').addEventListener('click', function () {
      j.fechar();
      P.comDesfazer(novas.length + ' cliente(s) importada(s).', 'clientes', novas.map(function (c) { return { antes: null, depois: c }; }));
    });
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
    if (atual) {
      area.innerHTML = pagina();
      var gal = area.querySelector('[data-galeria]'); if (gal && P.galeriaFotos) P.galeriaFotos(gal, atual);
      return;
    }
    var dentro = area.querySelector('[data-lista]'), rol = dentro ? dentro.scrollTop : 0;
    var ps = P.equipe().filter(function (m) { return m.papel === 'parceira'; });
    area.innerHTML = '<div class="cabeca"><h1>Clientes</h1><div class="acoes">' + (P.admin() ? '<button class="bt bt--contorno" data-importar-csv>Importar planilha</button><button class="bt" data-nova>+ Nova cliente</button>' : '') + '</div></div>' +
      '<div class="clientes"><div class="lado"><label class="busca"><span class="visually-hidden">Buscar cliente</span><input type="search" data-busca placeholder="Buscar por nome, WhatsApp ou e-mail" value="' + esc(busca) + '"></label>' +
      '<div class="filtros" role="group" aria-label="Filtrar">' + FILTROS.map(function (f) { return '<button type="button" data-filtro="' + f[0] + '" aria-pressed="' + (filtro === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<div class="filtros"><label class="visually-hidden" for="f-interesse">Área de interesse</label><select id="f-interesse" data-interesse style="min-height:36px;border-radius:10px"><option value="">Qualquer interesse</option>' + INTERESSES.map(function (x) { return '<option' + (x === interesse ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select>' +
      (P.admin() && ps.length ? '<label class="visually-hidden" for="f-parceira">Atendidas por</label><select id="f-parceira" data-parceira style="min-height:36px;border-radius:10px"><option value="">Atendidas por qualquer uma</option>' + ps.map(function (m) { return '<option value="' + esc(m.email) + '"' + (m.email === parceira ? ' selected' : '') + '>Atendidas por ' + esc(m.nome) + '</option>'; }).join('') + '</select>' : '') + '</div>' +
      '<div data-lista class="lista-clientes">' + lista() + '</div></div></div>';
    area.querySelector('[data-lista]').scrollTop = rol;
  }
  function ligar() {
    area.addEventListener('input', function (e) {
      if (!e.target.hasAttribute('data-busca')) return;
      busca = e.target.value; area.querySelector('[data-lista]').innerHTML = lista();
    });
    area.addEventListener('change', function (e) {
      if (e.target.hasAttribute('data-interesse')) { interesse = e.target.value; area.querySelector('[data-lista]').innerHTML = lista(); }
      else if (e.target.hasAttribute('data-parceira')) { parceira = e.target.value; area.querySelector('[data-lista]').innerHTML = lista(); }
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
      var md = b.closest('details.mais-acoes'); if (md && !b.closest('summary')) md.open = false;
      if (b.hasAttribute('data-cli')) { P.ir('clientes/' + b.getAttribute('data-cli')); }
      else if (b.hasAttribute('data-filtro')) { filtro = b.getAttribute('data-filtro'); desenhar(); }
      else if (b.hasAttribute('data-nova')) P.novaCliente().then(function (n) { if (n) P.ir('clientes/' + n.id); });
      else if (b.hasAttribute('data-juntar')) juntar(repetidos()[+b.getAttribute('data-juntar')]);
      else if (b.hasAttribute('data-aba') || b.hasAttribute('data-ir-aba')) {
        aba = b.getAttribute('data-aba') || b.getAttribute('data-ir-aba');
        history.replaceState(null, '', '#clientes/' + encodeURIComponent(atual) + '/' + aba);
        desenhar(); var t = area.querySelector('[data-aba="' + aba + '"]'); if (t) t.focus();
      }
      else if (b.hasAttribute('data-imprimir-pront')) window.print();
      else if (b.hasAttribute('data-regioes-pront')) P.editarRegioes(b.getAttribute('data-regioes-pront'));
      else if (b.hasAttribute('data-orc') && P.abrirOrcamento) P.abrirOrcamento(b.getAttribute('data-orc'));
      else if (b.hasAttribute('data-recebido') && P.baixa) P.baixa(b.getAttribute('data-recebido'));
      else if (b.hasAttribute('data-lanc') && P.lancamento) P.lancamento(b.getAttribute('data-lanc'));
      else if (c && b.hasAttribute('data-lancar') && P.lancamento) P.lancamento(null, { clienteId: c.id });
      else if (b.hasAttribute('data-ag')) P.abrirAgendamento(b.getAttribute('data-ag'));
      else if (b.hasAttribute('data-abrir-saude')) abrirSaude();
      else if (b.hasAttribute('data-importar-csv')) importar();
      else if (b.hasAttribute('data-hist-de-novo')) { hist = null; desenhar(); }
      else if (c && b.hasAttribute('data-gerar-codigo')) { P.salvar('clientes', Object.assign({}, c, { codigo: P.gerarCodigo(c) })); P.aviso('Código de indicação criado.'); }
      else if (c && b.hasAttribute('data-novo-pacote')) P.novoPacote(c.id);
      else if (c && b.hasAttribute('data-contrato')) P.abrirDocumento('contrato', c.id, b.getAttribute('data-contrato'));
      else if (c && b.hasAttribute('data-doc')) P.abrirDocumento(b.getAttribute('data-doc'), c.id);
      else if (c && b.hasAttribute('data-recibo')) P.abrirDocumento('recibo', c.id, b.getAttribute('data-recibo'));
      else if (c && b.hasAttribute('data-lgpd-exportar')) P.exportarCliente(c.id);
      else if (c && b.hasAttribute('data-lgpd-apagar')) P.apagarCliente(c.id, function () { hist = null; });
      else if (c && b.hasAttribute('data-agendar')) P.novoAgendamento({ clienteId: c.id });
      else if (c && b.hasAttribute('data-orcar')) P.novoOrcamento({ clienteId: c.id });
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
    titulo: 'Clientes', parceira: true,
    mostrar: function (el, args) {
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area);
      var novo = args[0] || null;
      if (novo !== atual) { aba = 'resumo'; saude = null; hist = null; }
      atual = novo;
      if (args[1]) aba = args[1];
      desenhar(); ligar();
      if (atual) window.scrollTo(0, 0);
    },
    atualizar: function () {
      // não atrapalha quem está digitando
      var a = document.activeElement;
      if (a && area.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName)) return;
      desenhar();
    },
  });
})();
