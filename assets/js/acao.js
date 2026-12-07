// Botões dos e-mails (confirmar, recusar, sinal recebido, presença, remarcar…).
// Abrir o link só mostra o que vai acontecer; a ação acontece no clique do botão.
(function () {
  'use strict';
  var CG = window.CG;
  var t = new URLSearchParams(location.search).get('t') || '';
  var status = document.querySelector('[data-acao-status]'), cartao = document.querySelector('[data-acao]');
  var botao = document.querySelector('[data-acao-botao]'), okEl = document.querySelector('[data-acao-ok]'), erroEl = document.querySelector('[data-acao-erro]');
  if (!status) return;
  var ERROS = { usado: 'Este link já foi usado (ou a situação do agendamento mudou). Nada mais precisa ser feito.', expirado: 'Este link expirou.', invalido: 'Este link não é válido. Confira se ele foi copiado inteiro.' };
  function falha(m) { status.hidden = true; cartao.hidden = true; erroEl.textContent = m; erroEl.hidden = false; }
  if (!CG.api) return falha('O sistema online ainda não está ativo. Fale com a Camila pelo WhatsApp.');
  if (!/^[a-f0-9]{64}$/.test(t)) return falha(ERROS.invalido);
  var url = CG.api + (CG.api.indexOf('?') >= 0 ? '&' : '?');
  fetch(url + 'acao=link&tipo=acao&t=' + t).then(function (r) { return r.json(); }).then(function (j) {
    if (!j.ok) return falha(ERROS[j.erro] || ERROS.invalido);
    status.hidden = true; cartao.hidden = false;
    cartao.querySelector('[data-acao-titulo]').textContent = j.titulo;
    cartao.querySelector('[data-acao-texto]').textContent = j.texto;
    botao.textContent = j.botao;
    document.title = j.titulo + ' · ' + CG.nome;
  }).catch(function () { falha('Não foi possível conferir o link. Verifique a internet e abra de novo.'); });

  botao.addEventListener('click', function () {
    botao.disabled = true; var rotulo = botao.textContent; botao.textContent = 'Enviando…';
    window.CGEnviar({ acao: 'executar', t: t }).then(function (r) {
      if (r.ok) { cartao.hidden = true; okEl.textContent = r.mensagem || 'Pronto!'; okEl.hidden = false; okEl.focus && okEl.setAttribute('tabindex', '-1'); okEl.focus(); return; }
      botao.disabled = false; botao.textContent = rotulo;
      if (r.erro === 'ocupado' || r.erro === 'rede' || r.erro === 'interno') { erroEl.textContent = 'Não deu certo agora. Tente de novo em instantes.'; erroEl.hidden = false; return; }
      falha(ERROS[r.erro] || ERROS.invalido);
    });
  });
})();
