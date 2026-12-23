// Agendamento: procedimento → dia → horário livre → dados → pedido (Pendente).
// Com servidor: envia o pedido. Sem servidor: monta a mensagem e envia pelo WhatsApp.
(function () {
  'use strict';
  var CG = window.CG, H = window.CGHorarios;
  var form = document.querySelector('[data-agendar]');
  if (!form) return;
  var sel = form.querySelector('[name="procedimento"]');
  var diasEl = form.querySelector('[data-dias]');
  var horasEl = form.querySelector('[data-horas]');
  var semHorario = form.querySelector('[data-sem-horario]');
  var avisoLocal = form.querySelector('[data-aviso-local]');
  var erro = form.querySelector('[data-erro]');
  var ok = form.querySelector('[data-ok]');
  var sinal = form.querySelector('[data-sinal]');
  var estado = { datas: {}, dia: null, hora: null };
  var params = new URLSearchParams(location.search);

  function proc() { return CG.procedimentos.filter(function (p) { return p.id === sel.value; })[0]; }
  function mostrarErro(m) { erro.textContent = m; erro.hidden = !m; }

  function desenharDias() {
    var datas = Object.keys(estado.datas).sort();
    diasEl.innerHTML = datas.map(function (d) {
      var n = estado.datas[d].length, dt = H.dataDe(d);
      return '<button type="button" data-dia="' + d + '" aria-pressed="' + (d === estado.dia) + '"' + (n ? '' : ' class="sem-horario"') +
        ' aria-label="' + H.rotuloDia(d, true) + (n ? ', ' + n + ' horário' + (n > 1 ? 's' : '') + ' livre' + (n > 1 ? 's' : '') : ', sem horários livres') + '">' +
        '<span>' + H.SEMANA[dt.getDay()] + '</span><b>' + String(dt.getDate()).padStart(2, '0') + '</b></button>';
    }).join('');
  }
  function desenharHoras() {
    var horas = estado.datas[estado.dia] || [];
    horasEl.innerHTML = horas.map(function (h) { return '<button type="button" data-hora="' + h + '" aria-pressed="' + (h === estado.hora) + '">' + h + '</button>'; }).join('');
    semHorario.hidden = !!horas.length || !estado.dia;
  }
  function escolherDia(d) { estado.dia = d; if ((estado.datas[d] || []).indexOf(estado.hora) < 0) estado.hora = null; desenharDias(); desenharHoras(); }

  function carregar(preDia, preHora) {
    var p = proc();
    if (!p) { diasEl.innerHTML = '<span class="pequeno suave">Escolha o procedimento para ver os dias.</span>'; horasEl.innerHTML = ''; semHorario.hidden = true; return Promise.resolve(); }
    horasEl.innerHTML = '<span class="pequeno suave">Buscando horários…</span>';
    atualizarSinal(p);
    return H.buscar(p.id, p.min).then(function (r) {
      estado.datas = r.datas;
      avisoLocal.hidden = !r.local;
      var datas = Object.keys(r.datas).sort();
      var dia = preDia && r.datas[preDia] ? preDia : (datas.filter(function (d) { return r.datas[d].length; })[0] || datas[0]);
      estado.hora = preHora && (r.datas[dia] || []).indexOf(preHora) >= 0 ? preHora : null;
      escolherDia(dia);
    });
  }
  function atualizarSinal(p) {
    if (!p) { sinal.hidden = true; return; }
    var s = CG.sinal && (CG.sinal[p.id] || CG.sinal[p.slug]);
    if (s) { sinal.hidden = false; sinal.textContent = 'Para garantir o horário, há um sinal de ' + window.CGSite.moeda(s) + ' via Pix, descontado do valor do atendimento. O código Pix aparece depois do pedido e chega por e-mail.'; }
    else sinal.hidden = true;
  }

  diasEl.addEventListener('click', function (e) { var b = e.target.closest('[data-dia]'); if (b) escolherDia(b.getAttribute('data-dia')); });
  horasEl.addEventListener('click', function (e) {
    var b = e.target.closest('[data-hora]'); if (!b) return;
    estado.hora = b.getAttribute('data-hora'); desenharHoras(); mostrarErro('');
  });
  sel.addEventListener('change', function () { ok.hidden = true; carregar(estado.dia, null); });
  document.addEventListener('cg-precos', function () { atualizarSinal(proc()); });

  // Lista de espera: usa os dados preenchidos abaixo
  form.querySelector('[data-lista-espera]').addEventListener('click', function () {
    var d = window.CGDados(form), p = proc();
    if (!d.nome || !(d.email || d.telefone)) {
      mostrarErro('Para entrar na lista de espera, preencha nome e e-mail ou WhatsApp em “Seus dados”.');
      form.querySelector('[name="nome"]').focus(); return;
    }
    mostrarErro('');
    var pedido = { acao: 'listaEspera', procedimento: p.id, data: estado.dia, nome: d.nome, email: d.email, telefone: d.telefone, observacao: d.observacao, empresa: d.empresa };
    window.CGEnviar(pedido).then(function (r) {
      if (r.ok) { ok.hidden = false; ok.innerHTML = '<strong>Você está na lista de espera.</strong> Se abrir um horário em ' + H.rotuloDia(estado.dia, true) + ', avisamos por e-mail. Quem confirmar primeiro fica com o horário.'; }
      else if (r.semServidor) { ok.hidden = false; ok.innerHTML = 'Toque para entrar na lista de espera pelo WhatsApp: <a class="botao" style="margin-top:10px" target="_blank" rel="noopener" href="' + window.CGWhats('Olá, Camila! Quero entrar na lista de espera para ' + p.nome + ' em ' + H.rotuloDia(estado.dia, true) + '. Nome: ' + d.nome) + '">Enviar pelo WhatsApp</a>'; }
      else mostrarErro('Não foi possível entrar na lista agora. Tente de novo ou fale pelo WhatsApp.');
    });
  });

  // "Instagram · site": o que a pessoa respondeu (ou, sem resposta, de onde a visita veio) + que o pedido foi pelo site
  function rotuloOrigem(o) {
    o = String(o || '').toLowerCase();
    if (!o || o === 'direto') return 'Direto';
    if (/google/.test(o)) return 'Google';
    if (/instagram/.test(o)) return 'Instagram';
    if (/facebook|^fb|\.fb\./.test(o)) return 'Facebook';
    if (/whatsapp|wa\.me/.test(o)) return 'WhatsApp';
    if (/bing|yahoo|duckduckgo|ecosia/.test(o)) return 'Outra busca';
    if (o === 'lista-de-espera') return 'Lista de espera';
    if (o === 'vale-presente') return 'Vale-presente';
    if (/^e-?mail/.test(o)) return 'E-mail';
    return o.replace(/^www\./, '').slice(0, 40);
  }
  function origemPedido(resposta) {
    var nav = 'direto';
    try { nav = sessionStorage.getItem('cg-origem') || params.get('origem') || 'direto'; } catch (e) { nav = params.get('origem') || 'direto'; }
    var r = String(resposta || '').trim();
    return ((r || rotuloOrigem(nav)) + ' · site' + (r && rotuloOrigem(nav) !== r && rotuloOrigem(nav) !== 'Direto' ? ' (veio de ' + rotuloOrigem(nav) + ')' : '')).slice(0, 120);
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault(); mostrarErro(''); ok.hidden = true;
    var p = proc();
    if (!p) { mostrarErro('Escolha o procedimento.'); sel.focus(); return; }
    if (!estado.dia || !estado.hora) { mostrarErro('Escolha o dia e o horário.'); (horasEl.querySelector('button') || diasEl.querySelector('button') || sel).focus(); return; }
    var m = window.CGValidar(form); if (m) { mostrarErro(m); return; }
    var d = window.CGDados(form);
    if (d.empresa) { ok.hidden = false; ok.textContent = 'Pedido recebido.'; return; } // robô: finge que deu certo
    var pedido = { acao: 'agendar', procedimento: p.id, data: estado.dia, hora: estado.hora, nome: d.nome, telefone: d.telefone, email: d.email, indicacao: d.indicacao, observacao: d.observacao, aceite: true, origem: origemPedido(d.conheceu) };
    var botao = form.querySelector('[type="submit"]'); botao.disabled = true; botao.textContent = 'Enviando…';
    window.CGEnviar(pedido).then(function (r) {
      botao.disabled = false; botao.textContent = 'Enviar pedido';
      var resumo = p.nome + ' · ' + H.rotuloDia(estado.dia, true) + ' às ' + estado.hora;
      if (r.ok) {
        form.querySelectorAll('input:not([type=checkbox]), textarea').forEach(function (el) { if (el.name !== 'empresa') el.value = ''; });
        ok.hidden = false;
        ok.innerHTML = '<strong>Pedido recebido!</strong> ' + resumo + '. Enviamos um e-mail para ' + window.CGEsc(d.email) + (r.pix ? '. Pague o sinal abaixo até o prazo do e-mail: a confirmação chega assim que a Camila conferir o Pix.' : '. A confirmação chega assim que a Camila aprovar.') + (r.pix ? '<div class="pix" data-pix-sinal style="margin-top:14px"></div>' : '');
        if (r.pix && window.CGPixMostrar) window.CGPixMostrar(ok.querySelector('[data-pix-sinal]'), r.pix);
        H.limparCache(); carregar(estado.dia, null);
      } else if (r.semServidor) {
        var texto = 'Olá, Camila! Gostaria de agendar:\n• ' + p.nome + '\n• ' + H.rotuloDia(estado.dia, true) + ' às ' + estado.hora + '\nNome: ' + d.nome + '\nWhatsApp: ' + d.telefone + '\nE-mail: ' + d.email + (d.indicacao ? '\nIndicação: ' + d.indicacao : '') + (d.observacao ? '\nObs.: ' + d.observacao : '');
        ok.hidden = false;
        ok.innerHTML = '<strong>Quase lá!</strong> ' + resumo + '.<br>Toque no botão para enviar o pedido pelo WhatsApp. A Camila confirma o horário por lá.<br><a class="botao" data-whats-pedido style="margin-top:12px" target="_blank" rel="noopener" href="' + window.CGWhats(texto) + '">Enviar pedido pelo WhatsApp</a>';
      } else if (r.erro === 'ocupado') {
        mostrarErro('Esse horário acabou de ser ocupado. Escolha outro, por favor.');
        H.limparCache(); carregar(estado.dia, null);
      } else if (r.erro === 'limite') {
        mostrarErro('Recebemos muitos pedidos deste contato agora. Tente mais tarde ou fale pelo WhatsApp.');
      } else {
        // sem internet (ou servidor fora): o pedido não se perde, vai pronto para o WhatsApp
        var txt = 'Olá, Camila! Gostaria de agendar:\n• ' + p.nome + '\n• ' + H.rotuloDia(estado.dia, true) + ' às ' + estado.hora + '\nNome: ' + d.nome + '\nWhatsApp: ' + d.telefone + '\nE-mail: ' + d.email + (d.observacao ? '\nObs.: ' + d.observacao : '');
        mostrarErro((navigator.onLine === false ? 'Você está sem internet. ' : 'Não foi possível enviar agora. ') + 'Tente de novo quando a conexão voltar, ou mande o pedido pelo WhatsApp:');
        erro.insertAdjacentHTML('beforeend', ' <a class="botao" data-whats-pedido style="margin-top:10px" target="_blank" rel="noopener" href="' + window.CGWhats(txt) + '">Enviar pedido pelo WhatsApp</a>');
      }
    });
  });

  // Pré-preenchimento vindo do guia ou de uma página de procedimento
  var pre = params.get('procedimento');
  if (pre) {
    var existe = CG.procedimentos.some(function (p) { return p.id === pre; });
    if (!existe) { var porSlug = CG.procedimentos.filter(function (p) { return p.slug === pre; })[0]; if (porSlug) pre = porSlug.id; }
    sel.value = pre;
  }
  carregar(params.get('data'), params.get('hora'));
})();
