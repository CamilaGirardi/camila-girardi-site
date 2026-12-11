// Documentos: termo de consentimento, contrato de pacote, termo de uso de imagem, recibo e ficha de anamnese.
// Imprimir ou salvar em PDF pelo navegador. Os textos-base (termo, contrato, uso de imagem e anamnese) vêm de ferramentas/site/textos.js.
// Cada abertura com cliente escolhida fica registrada (quem abriu e quando).
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, estado = { tipo: '', clienteId: '', ref: '' };
  var TIPOS = [
    ['consentimento', 'Termo de consentimento', 'Para assinar antes do procedimento.'],
    ['contrato', 'Contrato de pacote', 'Sessões, valor e validade do pacote.'],
    ['imagem', 'Termo de uso de imagem', 'Autorização (ou não) para fotos e divulgação.'],
    ['recibo', 'Recibo', 'De um pagamento recebido. Pode ir por e-mail.'],
    ['anamnese', 'Ficha de anamnese', 'Em papel, para quem não preencheu online.'],
  ];
  function nomeTipo(t) { var x = TIPOS.filter(function (a) { return a[0] === t; })[0]; return x ? x[1] : ''; }
  function cfg() { return P.catalogo().config || {}; }
  var TX = window.CGTextos || { anamnese: {}, grupos: [], termo: [], termoImagem: [], contrato: [] };
  function paragrafos(l) { return l.map(function (x) { return '<p>' + esc(x) + '</p>'; }).join(''); }
  function extenso(n) { return P.moeda(n); }

  function cabecalho(titulo) {
    var c = cfg();
    return '<header style="display:flex;align-items:center;gap:16px;border-bottom:1px solid var(--areia);padding-bottom:12px;margin-bottom:16px">' +
      '<img src="../marca/logo-horizontal-cobre.svg" alt="Camila Girardi Estética Avançada" width="200" height="38">' +
      '<span class="suave pequeno" style="margin-left:auto;text-align:right">' + esc(c.endereco || '') + (c.whatsapp ? '<br>WhatsApp ' + esc(P.telefoneBr(c.whatsapp)) : '') + '</span></header>' +
      '<h2 style="text-align:center;margin:0 0 14px">' + esc(titulo) + '</h2>';
  }
  function dadosCliente(c) {
    return '<p><b>Cliente:</b> ' + esc(c.nome) + (c.cpf ? ' · <b>CPF:</b> ' + esc(c.cpf) : ' · <b>CPF:</b> ______________') +
      (c.nascimento ? ' · <b>Nascimento:</b> ' + P.br(c.nascimento) : '') + (c.telefone ? '<br><b>Telefone:</b> ' + esc(P.telefoneBr(c.telefone)) : '') + (c.endereco ? ' · <b>Endereço:</b> ' + esc(c.endereco) : '') + '</p>';
  }
  function assinaturas(c) {
    return '<div style="display:flex;flex-wrap:wrap;gap:32px;margin-top:48px"><div style="flex:1 1 220px;border-top:1px solid #3E2A22;padding-top:6px;text-align:center">' + esc(c.nome) + '</div>' +
      '<div style="flex:1 1 220px;border-top:1px solid #3E2A22;padding-top:6px;text-align:center">' + esc(cfg().nomeClinica || 'Camila Girardi Estética Avançada') + '</div></div>' +
      '<p class="pequeno" style="margin-top:18px">Cascavel/PR, ' + P.br(P.hoje()) + '.</p>';
  }

  function corpo(tipo, c, ref) {
    if (tipo === 'consentimento') {
      var ag = ref && P.item('agendamentos', ref);
      return cabecalho('Termo de consentimento livre e esclarecido') + dadosCliente(c) +
        '<p><b>Procedimento:</b> ' + esc(ag ? ag.procedimento + ' — ' + P.br(ag.data) : '______________________________') + '</p>' +
        paragrafos(TX.termo) +
        '<p>Declaro que li este termo, tirei minhas dúvidas e respondi a anamnese com a verdade.</p>' + assinaturas(c);
    }
    if (tipo === 'contrato') {
      var pc = ref && P.item('pacotes', ref);
      return cabecalho('Contrato de pacote de procedimentos') + dadosCliente(c) +
        (pc ? '<p><b>Pacote:</b> ' + esc(pc.procedimento) + ' · <b>' + pc.sessoes + ' sessões</b>' + (pc.valor ? ' · <b>Valor:</b> ' + extenso(pc.valor) : '') + (pc.validade ? ' · <b>Válido até</b> ' + P.br(pc.validade) : '') + '</p>' : '<p><b>Pacote:</b> ______________________ · Sessões: ____ · Valor: R$ ________ · Validade: ___/___/_____</p>') +
        '<ol>' + TX.contrato.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol>' +
        (cfg().politicaFaltas ? '<p><b>Política de faltas e remarcação:</b> ' + esc(cfg().politicaFaltas) + '</p>' : '') + assinaturas(c);
    }
    if (tipo === 'imagem') {
      return cabecalho('Termo de autorização de uso de imagem') + dadosCliente(c) +
        paragrafos(TX.termoImagem) +
        '<p>Marque uma opção:</p><p>( ) Autorizo o uso da minha imagem nas condições acima.<br>( ) Autorizo apenas para registro no meu prontuário, sem divulgação.<br>( ) Não autorizo.</p>' +
        '<p class="pequeno">A autorização pode ser revogada a qualquer momento pelo site (página de privacidade) ou pelo WhatsApp.</p>' + assinaturas(c);
    }
    if (tipo === 'recibo') {
      var f = ref && P.item('financeiro', ref);
      if (!f) return '<p class="aviso">Escolha um pagamento recebido desta cliente.</p>';
      return cabecalho('Recibo') +
        '<p style="font-size:1.05rem;line-height:1.8">Recebemos de <b>' + esc(c.nome) + '</b>' + (c.cpf ? ' (CPF ' + esc(c.cpf) + ')' : '') + ' a importância de <b>' + P.moeda(f.valor) + '</b>, referente a ' + esc(f.descricao) +
        ', em ' + P.br(f.pagoEm || f.data) + (f.forma ? ', por ' + esc(f.forma) : '') + '.</p><p class="pequeno">Recibo nº ' + esc(f.id) + '</p>' +
        '<div style="margin-top:48px;max-width:320px;border-top:1px solid #3E2A22;padding-top:6px;text-align:center">' + esc(cfg().nomeClinica || 'Camila Girardi Estética Avançada') + '</div>' +
        '<p class="pequeno" style="margin-top:18px">Cascavel/PR, ' + P.br(P.hoje()) + '.</p>';
    }
    if (tipo === 'anamnese') {
      return cabecalho('Ficha de anamnese') + dadosCliente(c) +
        TX.grupos.map(function (g) {
          return '<h3 style="font-size:1rem;margin:16px 0 6px">' + esc(g[0]) + '</h3>' + g[1].map(function (k) {
            return '<p style="margin:0 0 4px">' + esc(TX.anamnese[k]) + '</p><div style="border-bottom:1px solid var(--areia);height:44px;margin-bottom:10px"></div>';
          }).join('');
        }).join('') +
        '<p>Declaro que as informações acima são verdadeiras e que avisarei qualquer mudança no meu estado de saúde.</p>' + assinaturas(c);
    }
    return '';
  }

  // escolhas que dependem do tipo: agendamento, pacote ou pagamento da cliente
  function opcoesRef(tipo, cid) {
    if (!cid) return '';
    if (tipo === 'consentimento') {
      var ags = P.lista('agendamentos').filter(function (a) { return a.clienteId === cid && ['Cancelado', 'Recusado'].indexOf(a.status) < 0; }).sort(function (a, b) { return b.data.localeCompare(a.data); }).slice(0, 20);
      return '<label class="campo"><span>Atendimento</span><select data-ref><option value="">Sem atendimento</option>' + ags.map(function (a) { return '<option value="' + esc(a.id) + '"' + (estado.ref === a.id ? ' selected' : '') + '>' + P.br(a.data) + ' — ' + esc(a.procedimento) + '</option>'; }).join('') + '</select></label>';
    }
    if (tipo === 'contrato') {
      var pcs = P.lista('pacotes').filter(function (p) { return p.clienteId === cid; });
      return '<label class="campo"><span>Pacote</span><select data-ref><option value="">Em branco</option>' + pcs.map(function (p) { return '<option value="' + esc(p.id) + '"' + (estado.ref === p.id ? ' selected' : '') + '>' + esc(p.procedimento) + ' (' + p.sessoes + ' sessões)</option>'; }).join('') + '</select></label>';
    }
    if (tipo === 'recibo') {
      var fs = P.lista('financeiro').filter(function (f) { return f.clienteId === cid && f.tipo === 'Entrada' && f.status === 'Pago'; }).sort(function (a, b) { return String(b.pagoEm || b.data).localeCompare(String(a.pagoEm || a.data)); }).slice(0, 30);
      return '<label class="campo"><span>Pagamento</span><select data-ref><option value="">Escolha…</option>' + fs.map(function (f) { return '<option value="' + esc(f.id) + '"' + (estado.ref === f.id ? ' selected' : '') + '>' + P.br(f.pagoEm || f.data) + ' — ' + esc(f.descricao) + ' — ' + P.moeda(f.valor) + '</option>'; }).join('') + '</select></label>';
    }
    return '';
  }

  function nfse(c, f) {
    var link = cfg().linkNfse;
    if (!link || !P.admin()) return '';
    var campos = [['Nome', c.nome], ['CPF', c.cpf || ''], ['Valor', String(Number(f.valor).toFixed(2)).replace('.', ',')], ['Descrição', f.descricao + ' — ' + P.br(f.pagoEm || f.data)]];
    return '<div class="cartao nao-imprimir"><h2>Nota fiscal (NFS-e)</h2><p class="suave pequeno">Abra o emissor da prefeitura e copie os dados abaixo.</p><div class="lista-linhas">' +
      campos.map(function (x) { return '<div><span style="flex:1 1 200px;min-width:0"><span class="suave pequeno">' + x[0] + '</span><br>' + (x[1] ? esc(x[1]) : '<span class="suave">—</span>') + '</span>' + (x[1] ? '<button class="bt bt--contorno bt--pequeno" data-copiar="' + esc(x[1]) + '" aria-label="Copiar ' + x[0] + '">Copiar</button>' : '') + '</div>'; }).join('') +
      '</div><div class="botoes" style="margin-top:10px"><a class="bt" target="_blank" rel="noopener" href="' + esc(link) + '">Abrir o emissor de NFS-e</a></div></div>';
  }

  function desenhar() {
    var cs = P.lista('clientes').sort(function (a, b) { return a.nome.localeCompare(b.nome); });
    var tipos = TIPOS.filter(function (t) { return P.admin() || t[0] !== 'recibo'; });
    var c = estado.clienteId && P.item('clientes', estado.clienteId);
    var f = estado.tipo === 'recibo' && estado.ref && P.item('financeiro', estado.ref);
    area.innerHTML = '<div class="cabeca"><h1>Documentos</h1><div class="acoes">' + (c && estado.tipo ? '<button class="bt" data-imprimir>Imprimir / salvar PDF</button>' +
      (f && P.admin() ? '<button class="bt bt--contorno" data-enviar-recibo>' + (f.reciboEm ? 'Reenviar' : 'Enviar') + ' por e-mail</button>' : '') : '') + '</div></div>' +
      '<div class="cartao nao-imprimir"><div class="grade-form">' +
      '<label class="campo"><span>Documento</span><select data-tipo><option value="">Escolha…</option>' + tipos.map(function (t) { return '<option value="' + t[0] + '"' + (estado.tipo === t[0] ? ' selected' : '') + '>' + t[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span>Cliente</span><select data-cliente><option value="">Escolha…</option>' + cs.map(function (x) { return '<option value="' + esc(x.id) + '"' + (estado.clienteId === x.id ? ' selected' : '') + '>' + esc(x.nome) + '</option>'; }).join('') + '</select></label>' +
      opcoesRef(estado.tipo, estado.clienteId) + '</div>' +
      (estado.tipo ? '' : '<ul class="pequeno suave" style="margin:12px 0 0;padding-left:18px">' + tipos.map(function (t) { return '<li><b>' + t[1] + ':</b> ' + t[2] + '</li>'; }).join('') + '</ul>') + '</div>' +
      (c && estado.tipo ? '<article class="cartao documento">' + corpo(estado.tipo, c, estado.ref) + '</article>' + (f ? nfse(c, f) : '') +
        '<p class="pequeno suave nao-imprimir">Texto-base pronto: revise antes do primeiro uso. A abertura deste documento ficou registrada no histórico da cliente.</p>' : '');
  }
  function registrar() {
    if (!estado.tipo || !estado.clienteId) return;
    P.chamar('registrarAcesso', { clienteId: estado.clienteId, documento: nomeTipo(estado.tipo) }); // sem internet: só não registra
  }
  function ligar() {
    area.addEventListener('change', function (e) {
      var t = e.target;
      if (t.hasAttribute('data-tipo')) { estado.tipo = t.value; estado.ref = ''; }
      else if (t.hasAttribute('data-cliente')) { estado.clienteId = t.value; estado.ref = ''; }
      else if (t.hasAttribute('data-ref')) estado.ref = t.value;
      else return;
      history.replaceState(null, '', '#documentos' + (estado.tipo ? '/' + estado.tipo + (estado.clienteId ? '/' + estado.clienteId + (estado.ref ? '/' + estado.ref : '') : '') : ''));
      if (!t.hasAttribute('data-ref')) registrar();
      desenhar();
    });
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-imprimir')) window.print();
      else if (b.hasAttribute('data-copiar')) {
        var v = b.getAttribute('data-copiar');
        (navigator.clipboard ? navigator.clipboard.writeText(v) : Promise.reject()).then(function () { P.aviso('Copiado.'); }, function () { P.aviso('Não deu para copiar: selecione o texto.'); });
      } else if (b.hasAttribute('data-enviar-recibo')) {
        b.disabled = true;
        P.chamar('enviarRecibo', { id: estado.ref }).then(function (r) {
          b.disabled = false;
          if (r.ok) { var f = P.item('financeiro', estado.ref); if (f) P.receber('financeiro', Object.assign({}, f, { reciboEm: P.agoraTxt() })); P.aviso(r.mensagem); }
          else P.aviso(r.erro === 'semEmail' ? 'A cliente não tem e-mail válido no cadastro.' : r.erro === 'rede' ? 'Sem internet: tente mais tarde.' : r.erro === 'invalido' ? 'Sincronize antes: este pagamento ainda não chegou ao servidor.' : 'Não foi possível enviar.');
        });
      }
    });
  }
  // atalho para outros módulos: P.abrirDocumento('recibo', clienteId, financeiroId)
  P.abrirDocumento = function (tipo, cid, ref) { P.ir('documentos/' + [tipo, cid, ref].filter(Boolean).join('/')); };
  P.registrar('documentos', {
    titulo: 'Documentos', parceira: true,
    mostrar: function (el, args) {
      estado = { tipo: TIPOS.some(function (t) { return t[0] === args[0]; }) ? args[0] : '', clienteId: args[1] && P.item('clientes', args[1]) ? args[1] : '', ref: args[2] || '' };
      if (estado.tipo === 'recibo' && !P.admin()) estado.tipo = '';
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar(); registrar();
    },
    atualizar: function () { if (!area.contains(document.activeElement) || document.activeElement === document.body) desenhar(); },
  });
})();
