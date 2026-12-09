// Formulários com servidor: pedido LGPD, pré-anamnese (link de uso único) e pesquisa (link de uso único).
(function () {
  'use strict';
  var CG = window.CG;
  var token = new URLSearchParams(location.search).get('t') || '';

  document.querySelectorAll('[data-form]').forEach(function (form) {
    var tipo = form.getAttribute('data-form');
    var erro = form.querySelector('[data-erro]'), ok = form.querySelector('[data-ok]');
    var status = document.querySelector('[data-link-status]');
    function falha(m) { erro.textContent = m; erro.hidden = false; }

    // Formulários com link pessoal: sem link válido, não dá para enviar
    if ((tipo === 'anamnese' || tipo === 'pesquisa') && (!token || !CG.api)) {
      var aviso = !token ? 'Este endereço precisa do link pessoal que chegou por e-mail.' : 'O envio online ainda não está ativo. Fale com a Camila pelo WhatsApp.';
      if (status) status.textContent = aviso; else falha(aviso);
      form.querySelector('[type="submit"]').disabled = true;
    } else if ((tipo === 'anamnese' || tipo === 'pesquisa') && CG.api) {
      // confere se o link ainda vale
      fetch(CG.api + (CG.api.indexOf('?') >= 0 ? '&' : '?') + 'acao=link&tipo=' + tipo + '&t=' + encodeURIComponent(token))
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j.ok) { var m = j.erro === 'usado' ? 'Este link já foi usado. Obrigado!' : 'Este link expirou ou não é válido.'; if (status) status.textContent = m; else falha(m); form.querySelector('[type="submit"]').disabled = true; }
          else if (status) { status.className = 'caixa caixa--info'; status.textContent = 'Olá' + (j.nome ? ', ' + j.nome : '') + '! Link válido' + (j.ate ? ' até ' + j.ate : '') + '.'; }
        }).catch(function () {});
    }

    // termo de consentimento: assinatura com o dedo (pré-anamnese)
    var cv = form.querySelector('[data-assinatura]'), assinou = false;
    if (cv) {
      var ctx = cv.getContext('2d'), des = false, ult = null;
      ctx.lineWidth = 3; ctx.lineCap = 'round'; ctx.strokeStyle = '#3E2A22';
      var ponto = function (ev) { var r = cv.getBoundingClientRect(); return { x: (ev.clientX - r.left) * cv.width / r.width, y: (ev.clientY - r.top) * cv.height / r.height }; };
      cv.addEventListener('pointerdown', function (ev) { des = true; ult = ponto(ev); cv.setPointerCapture && cv.setPointerCapture(ev.pointerId); ev.preventDefault(); });
      cv.addEventListener('pointermove', function (ev) { if (!des) return; var p = ponto(ev); ctx.beginPath(); ctx.moveTo(ult.x, ult.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ult = p; assinou = true; });
      var fim = function () { if (!des) return; des = false; if (assinou) { form.assinatura.value = cv.toDataURL('image/png'); if (erro && /Assine o termo/.test(erro.textContent)) { erro.hidden = true; erro.textContent = ''; } } };
      cv.addEventListener('pointerup', fim); cv.addEventListener('pointerleave', fim); cv.addEventListener('pointercancel', fim);
      form.querySelector('[data-limpar-assinatura]').addEventListener('click', function () { ctx.clearRect(0, 0, cv.width, cv.height); assinou = false; form.assinatura.value = ''; });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault(); erro.hidden = true; ok.hidden = true;
      var m = window.CGValidar(form); if (m) return falha(m);
      if (cv && form.termo.checked && !form.assinatura.value) return falha('Assine o termo no espaço indicado (ou desmarque o termo para assinar no dia).');
      if (cv && !form.termo.checked && form.assinatura.value) return falha('Para enviar a assinatura, marque que leu e concorda com o termo.');
      var d = window.CGDados(form);
      if (d.empresa) { ok.hidden = false; ok.textContent = 'Pedido recebido.'; return; }
      d.acao = tipo; d.t = token;
      var botao = form.querySelector('[type="submit"]'); botao.disabled = true;
      window.CGEnviar(d).then(function (r) {
        botao.disabled = false;
        if (r.ok) {
          ok.hidden = false;
          ok.textContent = tipo === 'lgpd' ? 'Pedido recebido. Respondemos em até 15 dias pelo e-mail informado.'
            : tipo === 'anamnese' ? 'Respostas enviadas' + (d.assinatura ? ' e termo assinado' : '') + '! A Camila revisa tudo com você no dia do atendimento.'
            : 'Obrigada pela sua opinião!';
          if (tipo === 'pesquisa' && r.convite) ok.innerHTML += ' Se puder, conte também no Google: <a href="' + r.convite + '" target="_blank" rel="noopener">avaliar no Google</a>.';
          form.querySelectorAll('input, textarea, select, button').forEach(function (el) { el.disabled = true; });
        } else if (r.semServidor && tipo === 'lgpd') {
          var corpo = 'Pedido: ' + d.tipo + '\nNome: ' + d.nome + '\nE-mail: ' + d.email + '\nWhatsApp: ' + (d.telefone || '-') + '\nDetalhes: ' + (d.detalhes || '-');
          ok.hidden = false;
          ok.innerHTML = 'Toque para enviar o pedido por e-mail: <a class="botao" style="margin-top:10px" data-mailto href="mailto:' + CG.email + '?subject=' + encodeURIComponent('Pedido LGPD: ' + d.tipo) + '&body=' + encodeURIComponent(corpo) + '">Enviar por e-mail</a>';
        } else if (r.erro === 'usado' || r.erro === 'expirado') {
          falha('Este link já foi usado ou expirou.');
        } else falha('Não foi possível enviar agora. Tente de novo em instantes.');
      });
    });
  });
})();
