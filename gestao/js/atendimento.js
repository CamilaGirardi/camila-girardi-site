// Modo atendimento (tablet, tela cheia): ficha resumida com alertas, pré-anamnese, produtos e lote, mapa de aplicação,
// assinatura do termo e "Concluir atendimento" (Realizado + baixa do estoque + lançamento + cuidados + pesquisa).
// Sem internet: o rascunho fica no aparelho e a conclusão vai quando a internet voltar.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, atual = null, saude = null, rasc = null;
  var FORMAS = ['Pix', 'Dinheiro', 'Cartão de débito', 'Cartão de crédito', 'Transferência', 'Vale-presente', 'Crédito da cliente'];
  function chave(id) { return 'cgp-rascunho-' + id; }
  function guardar() { if (atual) P.gravar(chave(atual), rasc); }
  function num(v) { return Number(String(v || '').replace(/\./g, '').replace(',', '.')); }

  // ------------------------------------------------------------ lista do dia
  function lista() {
    var h = P.hoje(), ags = P.agendamentos(function (a) { return a.data === h && (a.status === 'Confirmado' || a.status === 'Realizado'); });
    var prox = P.agendamentos(function (a) { return a.data > h && a.data <= P.somarDias(h, 7) && a.status === 'Confirmado'; }).slice(0, 10);
    function linha(a) {
      return '<div><b style="min-width:52px">' + esc(a.hora) + '</b><div style="flex:1 1 180px;min-width:0"><b>' + esc(a.nome) + '</b><br><span class="suave pequeno">' + esc(a.procedimento) + (a.data !== h ? ' · ' + P.brCurta(a.data) : '') + '</span></div>' +
        (a.status === 'Realizado' ? '<span class="selo selo--verde">Concluído</span>' : P.naFila('concluir', a.id) ? '<span class="selo selo--amarelo">Aguardando internet</span>' : '<a class="bt bt--pequeno" href="#atendimento/' + encodeURIComponent(a.id) + '">Atender</a>') + '</div>';
    }
    return '<div class="cabeca"><h1>Atendimento</h1></div>' +
      '<div class="cartao"><h2>Hoje</h2><div class="lista-linhas">' + (ags.length ? ags.map(linha).join('') : '<p class="vazio">Nenhum atendimento confirmado para hoje.</p>') + '</div></div>' +
      '<div class="cartao"><h2>Próximos dias</h2><div class="lista-linhas">' + (prox.length ? prox.map(linha).join('') : '<p class="vazio">Nada nos próximos 7 dias.</p>') + '</div></div>';
  }

  // ------------------------------------------------------------ tela do atendimento
  function anteriores(a) {
    return P.agendamentos(function (x) { return x.clienteId === a.clienteId && x.status === 'Realizado' && x.id !== a.id; }).reverse().slice(0, 3);
  }
  function mapaSvg() {
    // desenho simples do rosto (frente)
    return '<svg viewBox="0 0 300 400" aria-hidden="true"><g fill="none" stroke="#A57865" stroke-width="2.5" stroke-linecap="round">' +
      '<path d="M150 30c-62 0-100 52-100 125 0 70 26 130 58 170 13 16 27 25 42 25s29-9 42-25c32-40 58-100 58-170 0-73-38-125-100-125z"/>' +
      '<path d="M92 160c12-10 30-12 44-4M164 156c14-8 32-6 44 4"/><path d="M98 182c10 8 26 8 36 0M166 182c10 8 26 8 36 0"/>' +
      '<path d="M150 180v62c-8 6-18 10-22 8M150 242c8 6 18 10 22 8"/><path d="M118 292c20 12 44 12 64 0M124 292c16-6 36-6 52 0"/>' +
      '<path d="M50 160c-10 0-14 22-6 40M250 160c10 0 14 22 6 40"/></g></svg>';
  }
  function pontos(lst, editavel) {
    return lst.map(function (p, i) {
      return '<button type="button" class="ponto"' + (editavel ? ' data-ponto="' + i + '" aria-label="Ponto ' + (i + 1) + ': ' + esc(p.q) + '"' : ' tabindex="-1" aria-hidden="true"') +
        ' style="left:' + (p.x * 100) + '%;top:' + (p.y * 100) + '%' + (editavel ? '' : ';opacity:.45;pointer-events:none') + '">' + esc(p.q) + '</button>';
    }).join('');
  }
  function tela(a) {
    var c = P.item('clientes', a.clienteId) || {}, proc = P.procedimentoPorId(a.procedimentoId) || {}, ant = anteriores(a), ultMapa = [];
    ant.some(function (x) { try { var m = JSON.parse(x.mapa || '[]'); if (m.length) { ultMapa = m; return true; } } catch (e) { /* ignora */ } return false; });
    var concluido = a.status === 'Realizado', naFila = P.naFila('concluir', a.id), adm = P.admin();
    var prods = Object.keys(P.produtos()).sort();
    var al = saude && saude.id === a.clienteId ? saude : null;
    return '<div class="cabeca nao-imprimir"><div><h1>' + esc(a.nome) + '</h1><p class="suave" style="margin:4px 0 0">' + esc(a.procedimento) + ' · ' + P.br(a.data) + ' ' + esc(a.hora) + (a.pacoteId ? ' · sessão de pacote' : '') + '</p></div>' +
      '<div class="acoes"><button class="bt bt--contorno" data-tela-cheia>Tela cheia</button><a class="bt bt--contorno" href="#atendimento">Voltar</a></div></div>' +
      (concluido ? '<div class="aviso-info"><b>Atendimento concluído.</b> ' + (a.concluidoEm ? 'Em ' + esc(a.concluidoEm) + '.' : '') +
        '<div class="botoes nao-imprimir" style="justify-content:flex-start;margin-top:8px">' + (adm ? '<button type="button" class="bt bt--pequeno" data-retorno>Agendar retorno</button>' : '') +
        (a.clienteId ? '<a class="bt bt--contorno bt--pequeno" href="#clientes/' + encodeURIComponent(a.clienteId) + '/prontuario">Ver prontuário</a>' : '') + '<a class="bt bt--contorno bt--pequeno" href="#atendimento">Próxima cliente</a></div></div>' : naFila ? '<div class="aviso">Conclusão guardada no aparelho: vai para o servidor assim que a internet voltar.</div>' : '') +
      // alertas de saúde
      '<div class="cartao"><h2>Saúde e pré-anamnese</h2>' + (!al || al.carregando ? '<p class="suave pequeno">Carregando dados de saúde…</p>' : al.erro ? '<p class="aviso" style="margin:8px 0 0">' + esc(al.erro) + '</p>' :
        (al.alerta ? '<div class="alerta-saude" role="note" style="margin-top:8px"><b>Atenção:</b> ' + esc(al.alerta) + '</div>' : '<p class="suave pequeno">Nenhum alerta de saúde anotado.</p>') +
        (al.pre.length ? '<details style="margin-top:8px"' + (a.anamneseRevisada ? '' : ' open') + '><summary>Pré-anamnese enviada pela cliente (' + esc(al.pre[al.pre.length - 1].criadoEm) + ')' + (a.anamneseRevisada ? ' — revisada' : ' — aguardando revisão') + '</summary>' +
          Object.keys(al.pre[al.pre.length - 1].respostas || {}).map(function (k) { return '<div><b>' + esc((window.CGTextos && CGTextos.anamnese[k]) || k) + '</b><br>' + esc(al.pre[al.pre.length - 1].respostas[k]) + '</div>'; }).join('') +
          (a.anamneseRevisada ? '' : '<button class="bt bt--contorno bt--pequeno" data-revisada style="margin-top:8px">Marcar como revisada</button>') + '</details>' : '<p class="suave pequeno">A cliente não enviou pré-anamnese.</p>')) +
        '<p class="pequeno" style="margin:8px 0 0"><a href="#clientes/' + encodeURIComponent(a.clienteId) + '">Abrir a página dela</a> · <a href="#clientes/' + encodeURIComponent(a.clienteId) + '/prontuario">Prontuário</a></p></div>' +
      // histórico
      (ant.length ? '<div class="cartao"><h2>Atendimentos anteriores</h2><div class="lista-linhas">' + ant.map(function (x) { return '<div><b style="min-width:92px">' + P.br(x.data) + '</b><span style="flex:1 1 200px">' + esc(x.procedimento) + (x.notas ? ' — ' + esc(x.notas) : '') + '</span></div>'; }).join('') + '</div></div>' : '') +
      // termo e assinatura
      '<div class="cartao"><h2>Termo do procedimento <span class="suave pequeno" style="font-weight:400">(assinar antes de começar)</span></h2><div class="texto-modelo" style="margin:8px 0"><p style="margin:0 0 6px"><b>Procedimento: ' + esc(a.procedimento) + '</b></p>' + ((window.CGTextos && CGTextos.termo) || []).map(function (x) { return '<p style="margin:0 0 6px">' + esc(x) + '</p>'; }).join('') + '<p style="margin:8px 0 0">Eu, ' + esc(a.nome) + (c.cpf ? ', CPF ' + esc(c.cpf) : '') + ', declaro que li e entendi as informações sobre o procedimento acima e autorizo a sua realização.</p></div>' +
        (concluido ? (a.termoEm || a.assinatura ? '<p class="selo selo--verde">Termo assinado' + (a.termoEm ? ' em ' + esc(a.termoEm) : '') + '</p>' : '<p class="suave">Sem assinatura.</p>') :
          a.assinatura ? '<p class="selo selo--verde" data-termo-previo>A cliente já assinou o termo pelo celular' + (a.termoEm ? ' em ' + esc(P.br(a.termoEm) + String(a.termoEm).slice(10)) : '') + '</p><p class="suave pequeno" style="margin:6px 0 0">Confira com ela se continua de acordo antes de começar.</p>' :
          '<canvas class="assinatura" data-assinatura width="520" height="180" aria-label="Espaço para a assinatura com o dedo"></canvas><div class="linha-acoes" style="margin-top:6px"><button type="button" class="bt bt--link" data-limpar>Limpar assinatura</button><span class="suave pequeno">Assine com o dedo.</span></div>') + '</div>' +
      '<div class="colunas">' +
      // produtos
      '<div class="cartao larga"><h2>Produtos e lote</h2><p class="suave pequeno" style="margin:4px 0 8px">Sugestão: o lote que vence primeiro. O lote usado fica registrado no atendimento.</p><div data-mats style="display:flex;flex-direction:column;gap:8px">' +
        rasc.materiais.map(function (m, i) {
          var p = P.produtos()[m.produto], lotes = p ? p.lotes.filter(function (l) { return l.saldo > 0 || l.id === m.estoqueId; }) : [];
          return '<div style="display:flex;gap:8px;align-items:flex-end;flex-wrap:wrap"><label class="campo" style="flex:2 1 150px"><span>Produto</span><input data-m="produto" data-i="' + i + '" list="prods-at" value="' + esc(m.produto) + '"' + (concluido ? ' disabled' : '') + '></label>' +
            '<label class="campo" style="flex:2 1 150px"><span>Lote</span><select data-m="estoqueId" data-i="' + i + '"' + (concluido ? ' disabled' : '') + '>' + (lotes.length ? lotes.map(function (l) { return '<option value="' + esc(l.id) + '"' + (l.id === m.estoqueId ? ' selected' : '') + '>' + esc(l.lote || 'sem lote') + (l.validade ? ' · val. ' + P.br(l.validade) : '') + ' · ' + l.saldo + '</option>'; }).join('') : '<option value="">Sem estoque</option>') + '</select></label>' +
            '<label class="campo" style="flex:1 1 80px"><span>Qtd.</span><input data-m="qtd" data-i="' + i + '" inputmode="decimal" value="' + esc(String(m.qtd).replace('.', ',')) + '"' + (concluido ? ' disabled' : '') + '></label>' +
            (concluido ? '' : '<button type="button" class="bt bt--link" data-tirar="' + i + '">Tirar</button>') + '</div>';
        }).join('') + '</div><datalist id="prods-at">' + prods.map(function (x) { return '<option value="' + esc(x) + '">'; }).join('') + '</datalist>' +
        (concluido ? '' : '<button type="button" class="bt bt--contorno bt--pequeno" data-mais style="margin-top:10px">+ Produto</button>') + '</div>' +
      // mapa
      '<div class="cartao estreita"><h2>Mapa de aplicação</h2><p class="suave pequeno" style="margin:4px 0 8px">' + (concluido ? 'Pontos registrados.' : 'Toque no rosto para marcar um ponto com as unidades ou ml. Toque no ponto para mudar.') + (ultMapa.length ? ' Em transparência: o último atendimento.' : '') + '</p>' +
        '<div class="mapa-rosto" data-mapa>' + mapaSvg() + pontos(ultMapa, false) + pontos(rasc.mapa, !concluido) + '</div></div>' +
      '</div>' +
      // aplicação por região (como a ficha "Plano de aplicação" de papel)
      '<div class="cartao"><h2>Aplicação por região</h2>' + (concluido ?
        (P.regioesTem(a.regioes) ? P.regioesResumo(a.regioes) : '<p class="vazio">Nada anotado por região.</p>') + '<div class="botoes" style="justify-content:flex-start;margin-top:8px"><button type="button" class="bt bt--contorno bt--pequeno" data-editar-regioes>' + (P.regioesTem(a.regioes) ? 'Corrigir' : 'Preencher agora') + '</button></div>' :
        '<p class="suave pequeno" style="margin:4px 0 8px">Produto e ml por região no preenchimento; unidades por músculo na toxina. Vai para o prontuário ao concluir.</p>' + P.regioesForm(rasc.regioes, { procedimento: a.procedimento })) + '</div>' +
      // fotos (câmera guiada, pasta privada no Drive)
      '<div class="cartao"><h2>Fotos</h2><p class="suave pequeno" style="margin:4px 0 8px">Câmera com a silhueta do ângulo e a foto anterior em transparência, para enquadrar sempre igual. Precisa da autorização da cliente e de internet.</p><div data-galeria-at></div></div>' +
      // conclusão
      '<div class="cartao"><h2>Concluir atendimento</h2>' + (concluido ? '<p class="vazio">Já concluído.</p>' :
        '<form data-concluir class="grade-form" novalidate style="margin-top:8px">' +
        '<label class="campo inteiro"><span>Anotações do atendimento</span><textarea name="notas" maxlength="2000">' + esc(rasc.notas) + '</textarea></label>' +
        (a.pacoteId ? '<p class="aviso-info inteiro" style="margin:0">Sessão de pacote: não gera lançamento.</p>' :
          '<label class="campo"><span>Valor (R$)</span><input name="valor" inputmode="decimal" value="' + esc(rasc.valor) + '"></label>' +
          '<label class="campo"><span>Forma</span><select name="forma">' + FORMAS.map(function (x) { return '<option' + (x === rasc.forma ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
          '<label class="campo"><span>Situação</span><select name="pago"><option value="1">Recebido agora</option><option value="0"' + (rasc.pago === false ? ' selected' : '') + '>A receber</option></select></label>' +
          (Number(a.sinalValor) > 0 ? '<p class="suave pequeno inteiro" style="margin:0">O sinal de ' + P.moeda(a.sinalValor) + ' já pago é descontado automaticamente.</p>' : '')) +
        '<label class="marcar inteiro"><input type="checkbox" name="cuidados" checked><span>Enviar e-mail de cuidados pós-procedimento' + (proc.cuidados ? '' : ' (com o link do guia do site)') + '</span></label>' +
        '<p class="suave pequeno inteiro" style="margin:0">Ao concluir: marca Realizado, baixa o estoque com o lote, lança no Financeiro' + (adm ? '' : ' (com a sua comissão)') + ', envia os cuidados e agenda a pesquisa de satisfação para amanhã.</p>' +
        '<div class="erro-form inteiro" data-erro hidden></div>' +
        '<div class="botoes inteiro"><button class="bt bt--verde" type="submit" ' + (naFila ? 'disabled' : '') + '>Concluir atendimento</button></div></form>') + '</div>';
  }

  function ligarAssinatura() {
    var cv = area.querySelector('[data-assinatura]'); if (!cv) return;
    var ctx = cv.getContext('2d'), des = false, ult = null;
    ctx.lineWidth = 2.5; ctx.lineCap = 'round'; ctx.strokeStyle = '#3E2A22';
    if (rasc.assinatura) { var img = new Image(); img.onload = function () { ctx.drawImage(img, 0, 0); }; img.src = rasc.assinatura; }
    function ponto(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; }
    cv.addEventListener('pointerdown', function (e) { des = true; ult = ponto(e); cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', function (e) { if (!des) return; var p = ponto(e); ctx.beginPath(); ctx.moveTo(ult.x, ult.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ult = p; });
    function fim() { if (!des) return; des = false; rasc.assinatura = cv.toDataURL('image/png'); guardar(); }
    cv.addEventListener('pointerup', fim); cv.addEventListener('pointercancel', fim);
    area.querySelector('[data-limpar]').addEventListener('click', function () { ctx.clearRect(0, 0, cv.width, cv.height); rasc.assinatura = ''; guardar(); });
  }
  function perguntarPonto(atual, ok) {
    var j = P.janela({ titulo: atual ? 'Ponto de aplicação' : 'Novo ponto', estreita: true, html: '<form novalidate style="display:flex;flex-direction:column;gap:12px"><label class="campo"><span>Quantidade (ex.: 4 U, 0,1 ml)</span><input name="q" maxlength="12" required value="' + esc(atual ? atual.q : '') + '"></label>' +
      '<div class="botoes">' + (atual ? '<button type="button" class="bt bt--link" data-tirar-ponto style="margin-right:auto">Tirar ponto</button>' : '') + '<button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Salvar</button></div></form>' });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    var t = j.el.querySelector('[data-tirar-ponto]'); if (t) t.addEventListener('click', function () { j.fechar(); ok(null); });
    j.el.querySelector('form').addEventListener('submit', function (e) { e.preventDefault(); var v = e.target.q.value.trim(); if (!v) return; j.fechar(); ok(v); });
  }
  function carregarSaude(a) {
    if (saude && saude.id === a.clienteId) return;
    saude = { id: a.clienteId, carregando: true };
    if (!navigator.onLine) { saude = { id: a.clienteId, erro: 'Sem internet: os dados de saúde só aparecem com conexão (eles não ficam guardados no aparelho). Confirme alergias com a cliente.' }; return; }
    P.chamar('ficha', { clienteId: a.clienteId }).then(function (r) {
      if (!r.ok) saude = { id: a.clienteId, erro: r.erro === 'cliente' ? 'A cliente ainda não chegou ao servidor.' : 'Não foi possível abrir os dados de saúde (' + r.erro + ').' };
      else { var f = r.ficha || {}; saude = { id: a.clienteId, pre: r.preAnamneses || [], alerta: [f.alergias && 'alergias: ' + f.alergias, f.medicamentos && 'medicamentos: ' + f.medicamentos, f.gestacao && 'gestação/amamentação: ' + f.gestacao, f.contraindicacoes && 'contraindicações: ' + f.contraindicacoes].filter(Boolean).join(' · ') }; }
      if (atual === a.id) desenhar();
    });
  }
  function desenhar() {
    if (!atual) { area.innerHTML = lista(); return; }
    var a = P.item('agendamentos', atual);
    if (!a) { area.innerHTML = '<div class="cartao"><p class="vazio">Atendimento não encontrado.</p><a href="#atendimento">Voltar</a></div>'; return; }
    var rol = window.scrollY;
    area.innerHTML = '<div class="modo-atendimento">' + tela(a) + '</div>';
    ligarAssinatura();
    var gal = area.querySelector('[data-galeria-at]'); if (gal && P.galeriaFotos && a.clienteId) P.galeriaFotos(gal, a.clienteId, { agendamentoId: a.id });
    window.scrollTo(0, rol);
  }
  function iniciarRascunho(a) {
    rasc = P.ler(chave(a.id), null);
    if (rasc) { if (!rasc.regioes) rasc.regioes = P.regioesLer(a.regioes); return; }
    var proc = P.procedimentoPorId(a.procedimentoId) || {};
    rasc = { materiais: P.materiaisDe(proc).map(function (m) { var l = P.loteSugerido(m.produto); return { produto: m.produto, qtd: m.qtd, estoqueId: l ? l.id : '' }; }),
      mapa: [], regioes: P.regioesLer(a.regioes), notas: a.notas || '', valor: a.valor ? String(a.valor).replace('.', ',') : (Number(proc.preco) > 0 ? String(proc.preco).replace('.', ',') : ''), forma: 'Pix', pago: true, assinatura: '' };
    try { var m = JSON.parse(a.mapa || '[]'); if (m.length) rasc.mapa = m; } catch (e) { /* ignora */ }
  }
  function concluir(form) {
    var a = P.item('agendamentos', atual), erro = area.querySelector('[data-erro]');
    var mats = rasc.materiais.filter(function (m) { return m.produto && m.estoqueId; });
    if (rasc.materiais.some(function (m) { return m.produto && !(num(m.qtd) > 0); })) { erro.textContent = 'Confira as quantidades dos produtos.'; erro.hidden = false; return; }
    var semLote = rasc.materiais.filter(function (m) { return m.produto && !m.estoqueId; });
    var valor = form.valor ? num(form.valor.value) : 0;
    if (form.valor && form.valor.value && !(valor >= 0)) { erro.textContent = 'Confira o valor.'; erro.hidden = false; return; }
    var reg = P.regioesColher(area.querySelector('[data-regioes]'));
    if (reg.erro) { erro.textContent = reg.erro; erro.hidden = false; return; }
    rasc.regioes = reg.dados; guardar();
    var dados = { id: a.id, materiais: mats.map(function (m) { return { estoqueId: m.estoqueId, qtd: num(m.qtd) }; }), valor: valor || 0, forma: form.forma ? form.forma.value : '',
      pago: form.pago ? form.pago.value === '1' : true, mapa: rasc.mapa.length ? JSON.stringify(rasc.mapa) : '', regioes: P.regioesJson(reg.dados), assinatura: rasc.assinatura || '', notas: form.notas.value.trim(), enviarCuidados: form.cuidados.checked };
    var texto = (semLote.length ? 'Sem estoque para: ' + semLote.map(function (m) { return m.produto; }).join(', ') + ' (não haverá baixa desses). ' : '') + (rasc.assinatura || a.assinatura ? '' : 'O termo não foi assinado. ') + 'Concluir o atendimento de ' + a.nome + '?';
    P.confirmar('Concluir atendimento', texto, 'Concluir').then(function (sim) {
      if (!sim) return;
      var bt = form.querySelector('[type=submit]'); bt.disabled = true;
      function offline() { P.enfileirar('concluir', dados); P.aviso('Sem internet: a conclusão foi guardada e vai sozinha quando a conexão voltar.'); P.$$('[type=submit]', area).forEach(function (b) { b.disabled = true; }); }
      if (!navigator.onLine) { offline(); return; }
      P.chamar('concluir', dados).then(function (r) {
        if (!r.ok && r.erro === 'rede') { offline(); return; }
        bt.disabled = false;
        if (!r.ok) { erro.textContent = P.erroTxt(r.erro); erro.hidden = false; return; }
        localStorage.removeItem(chave(a.id));
        if (r.item) P.receber('agendamentos', r.item);
        P.aviso(r.mensagem || 'Atendimento concluído.');
        P.sincronizar();
      });
    });
  }
  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var mapa = e.target.closest('[data-mapa]');
      if (b.hasAttribute('data-tela-cheia')) { var el = document.documentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (el.requestFullscreen) el.requestFullscreen().catch(function () {}); }
      else if (b.hasAttribute('data-mais')) { rasc.materiais.push({ produto: '', qtd: 1, estoqueId: '' }); guardar(); desenhar(); var ins = P.$$('[data-m="produto"]', area); ins[ins.length - 1].focus(); }
      else if (b.hasAttribute('data-tirar')) { rasc.materiais.splice(+b.getAttribute('data-tirar'), 1); guardar(); desenhar(); }
      else if (b.hasAttribute('data-ponto')) { var i = +b.getAttribute('data-ponto'); perguntarPonto(rasc.mapa[i], function (v) { if (v === null) rasc.mapa.splice(i, 1); else rasc.mapa[i].q = v; guardar(); desenhar(); }); }
      else if (b.hasAttribute('data-editar-regioes')) P.editarRegioes(atual);
      else if (b.hasAttribute('data-retorno')) P.agendarRetorno(atual);
      else if (b.hasAttribute('data-revisada')) { var a = P.item('agendamentos', atual); P.salvar('agendamentos', Object.assign({}, a, { anamneseRevisada: P.agoraTxt() })); P.aviso('Pré-anamnese revisada.'); }
      else if (mapa) return;
    });
    area.addEventListener('click', function (e) {
      var m = e.target.closest('[data-mapa]');
      if (!m || e.target.closest('button') || P.item('agendamentos', atual).status === 'Realizado') return;
      var r = m.getBoundingClientRect(), x = Math.round((e.clientX - r.left) / r.width * 1000) / 1000, y = Math.round((e.clientY - r.top) / r.height * 1000) / 1000;
      perguntarPonto(null, function (v) { if (v) { rasc.mapa.push({ x: x, y: y, q: v }); guardar(); desenhar(); } });
    });
    area.addEventListener('change', function (e) {
      var k = e.target.getAttribute('data-m');
      if (!k) { if (e.target.name === 'pago') rasc.pago = e.target.value === '1'; else if (e.target.name === 'forma') rasc.forma = e.target.value; else return; guardar(); return; }
      var m = rasc.materiais[+e.target.getAttribute('data-i')];
      m[k] = e.target.value.trim();
      if (k === 'produto') { var l = P.loteSugerido(m.produto); m.estoqueId = l ? l.id : ''; guardar(); setTimeout(desenhar, 0); return; }
      guardar();
    });
    area.addEventListener('input', function (e) {
      var rg = e.target.closest('[data-regioes]');
      if (rg) { P.regioesTotaisVivo(rg); var r = P.regioesColher(rg); if (r.dados) { rasc.regioes = r.dados; guardar(); } return; }
      if (e.target.name === 'notas') rasc.notas = e.target.value;
      else if (e.target.name === 'valor') rasc.valor = e.target.value;
      else return;
      guardar();
    });
    area.addEventListener('submit', function (e) { if (e.target.hasAttribute('data-concluir')) { e.preventDefault(); concluir(e.target); } });
  }
  P.registrar('atendimento', {
    titulo: 'Atendimento', parceira: true,
    mostrar: function (el, args) {
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area);
      atual = args[0] || null;
      var a = atual && P.item('agendamentos', atual);
      if (a) { iniciarRascunho(a); carregarSaude(a); }
      desenhar(); ligar();
    },
    atualizar: function () {
      var f = document.activeElement;
      if (f && area.contains(f) && /INPUT|TEXTAREA|SELECT|CANVAS/.test(f.tagName)) return;
      desenhar();
    },
  });
})();
