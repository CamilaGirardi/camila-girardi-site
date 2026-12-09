// Meu horário: pelo link do e-mail, a cliente remarca ou cancela sozinha (até o prazo definido pela Camila).
(function () {
  'use strict';
  var CG = window.CG, esc = window.CGEsc;
  var t = new URLSearchParams(location.search).get('t') || '';
  var status = document.querySelector('[data-mh-status]'), cartao = document.querySelector('[data-mh]');
  var okEl = document.querySelector('[data-mh-ok]'), erroEl = document.querySelector('[data-mh-erro]');
  if (!status) return;
  var SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  var ERROS = { usado: 'Este link já foi usado ou o agendamento mudou. Se precisar, fale com a Camila no WhatsApp.', expirado: 'Este link expirou (o horário já passou).', invalido: 'Este link não é válido. Confira se ele foi copiado inteiro.' };
  var info = null, dia = '', hora = '';
  function falha(m) { status.hidden = true; cartao.hidden = true; erroEl.textContent = m; erroEl.hidden = false; }
  function pronto(m) { cartao.hidden = true; erroEl.hidden = true; okEl.textContent = m; okEl.hidden = false; okEl.setAttribute('tabindex', '-1'); okEl.focus(); }
  function dataDe(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function whats(txt) { return 'https://wa.me/' + (info.whatsapp || CG.whatsapp) + '?text=' + encodeURIComponent(txt); }
  if (!CG.api) return falha('O sistema online ainda não está ativo. Fale com a Camila pelo WhatsApp.');
  if (!/^[a-f0-9]{64}$/.test(t)) return falha(ERROS.invalido);

  function carregar() {
    return fetch(CG.api + (CG.api.indexOf('?') >= 0 ? '&' : '?') + 'acao=link&tipo=gerenciar&t=' + t).then(function (r) { return r.json(); }).then(function (j) {
      if (!j.ok) return falha(ERROS[j.erro] || ERROS.invalido);
      info = j; status.hidden = true; cartao.hidden = false; desenhar();
    }).catch(function () { falha('Não foi possível abrir agora. Verifique a internet e tente de novo.'); });
  }
  function desenhar() {
    var datas = Object.keys(info.datas || {}).sort();
    if (dia && datas.indexOf(dia) < 0) { dia = ''; hora = ''; }
    var h = '<h2>Olá, ' + esc(info.nome) + '!</h2><p class="lead" data-mh-atual>' + esc(info.procedimento) + ' — ' + esc(info.quando) + (info.situacao !== 'Confirmado' ? ' (' + esc(info.situacao.toLowerCase()) + ')' : '') + '</p>';
    if (!info.pode) {
      h += '<div class="caixa caixa--alerta" data-mh-prazo>Faltam menos de ' + info.prazoHoras + ' horas para o atendimento. Para remarcar ou cancelar agora, fale com a Camila.</div>' +
        '<div class="acoes" style="margin-top:16px"><a class="botao" target="_blank" rel="noopener" href="' + esc(whats('Olá, Camila! Preciso falar sobre o meu horário de ' + info.procedimento + ' (' + info.quando + ').')) + '">Falar no WhatsApp</a></div>';
      cartao.innerHTML = h; return;
    }
    h += '<h3 style="margin-top:24px">Escolher outro horário</h3>' +
      (datas.length ? '<div class="dias" role="group" aria-label="Dias com horário livre">' + datas.map(function (d) { var x = dataDe(d); return '<button type="button" data-dia="' + d + '" aria-pressed="' + (d === dia) + '"><span>' + SEMANA[x.getDay()] + '</span><b>' + x.getDate() + '</b><span>' + MESES[x.getMonth()] + '</span></button>'; }).join('') + '</div>' : '<p>Não há outros horários livres nos próximos dias. Fale com a Camila no WhatsApp.</p>') +
      (dia ? '<div class="chips" role="group" aria-label="Horários livres" style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px">' + info.datas[dia].map(function (x) { return '<button type="button" class="chip" data-hora="' + x + '" aria-pressed="' + (x === hora) + '">' + x + '</button>'; }).join('') + '</div>' : (datas.length ? '<p class="pequeno suave">Toque num dia para ver os horários.</p>' : '')) +
      (dia && hora ? '<div class="acoes" style="margin-top:16px"><button class="botao" type="button" data-remarcar>Remarcar para ' + SEMANA[dataDe(dia).getDay()] + ', ' + dia.split('-').reverse().slice(0, 2).join('/') + ' às ' + hora + '</button></div>' : '') +
      '<h3 style="margin-top:32px">Cancelar</h3>' +
      '<p>Se não puder vir, cancele aqui para liberar o horário para outra pessoa.' + (info.sinal ? ' Este agendamento teve sinal: a Camila entra em contato conforme a política de cancelamento.' : '') + (info.politica ? ' ' + esc(info.politica) : '') + '</p>' +
      '<div class="acoes"><button class="botao botao--contorno" type="button" data-cancelar>Cancelar o agendamento</button></div>' +
      '<p class="pequeno suave" style="margin-top:12px">Você pode remarcar ou cancelar por aqui até ' + info.prazoHoras + ' horas antes do atendimento.</p>';
    cartao.innerHTML = h;
  }
  function enviar(op, botao) {
    botao.disabled = true; var rot = botao.textContent; botao.textContent = 'Enviando…';
    window.CGEnviar({ acao: 'gerenciar', t: t, op: op, data: dia, hora: hora }).then(function (r) {
      if (r.ok) return pronto(r.mensagem);
      botao.disabled = false; botao.textContent = rot;
      if (r.erro === 'ocupado') { erroEl.textContent = 'Esse horário acabou de ser ocupado. Escolha outro.'; erroEl.hidden = false; hora = ''; return carregar(); }
      if (r.erro === 'prazo') { info.pode = false; return desenhar(); }
      if (r.erro === 'rede' || r.erro === 'interno') { erroEl.textContent = 'Não deu certo agora. Tente de novo em instantes.'; erroEl.hidden = false; return; }
      falha(ERROS[r.erro] || ERROS.invalido);
    });
  }
  cartao.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    erroEl.hidden = true;
    if (b.hasAttribute('data-dia')) { dia = b.getAttribute('data-dia'); hora = ''; desenhar(); var f = cartao.querySelector('[data-dia="' + dia + '"]'); if (f) f.focus(); }
    else if (b.hasAttribute('data-hora')) { hora = b.getAttribute('data-hora'); desenhar(); var r = cartao.querySelector('[data-remarcar]'); if (r) r.focus(); }
    else if (b.hasAttribute('data-remarcar')) enviar('remarcar', b);
    else if (b.hasAttribute('data-cancelar')) {
      if (b.getAttribute('data-confirma') !== '1') { b.setAttribute('data-confirma', '1'); b.textContent = 'Sim, cancelar o agendamento'; b.classList.remove('botao--contorno'); return; }
      enviar('cancelar', b);
    }
  });
  carregar();
})();
