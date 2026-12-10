// Fotos do atendimento: câmera guiada (silhueta do ângulo + foto anterior em transparência), autorização da cliente,
// envio para a pasta privada no Drive e galeria com comparação. As fotos NÃO ficam guardadas no aparelho.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var ANGULOS = [['frente', 'Frente'], ['perfil-direito', 'Perfil direito'], ['perfil-esquerdo', 'Perfil esquerdo'], ['tres-quartos-direito', '3/4 direito'], ['tres-quartos-esquerdo', '3/4 esquerdo'], ['detalhe', 'Detalhe']];
  P.ANGULOS_FOTO = ANGULOS;
  P.nomeAngulo = function (k) { var a = ANGULOS.filter(function (x) { return x[0] === k; })[0]; return a ? a[1] : k; };
  // silhuetas (viewBox 0 0 300 400): guia para enquadrar sempre igual
  var SIL = {
    frente: '<ellipse cx="150" cy="170" rx="88" ry="118"/><path d="M95 285c10 30 30 45 55 52 25-7 45-22 55-52M110 330v60M190 330v60"/><path d="M105 160h30M165 160h30M150 175v35M130 240q20 12 40 0" stroke-opacity=".55"/>',
    'perfil-direito': '<path d="M120 60c60-10 105 30 110 85l12 30-14 8 6 20-10 6 4 22c-4 18-24 24-48 22l-8 50h-70l6-60c-35-25-50-70-40-110 8-35 25-60 52-73z"/>',
    'perfil-esquerdo': '<path d="M180 60c-60-10-105 30-110 85l-12 30 14 8-6 20 10 6-4 22c4 18 24 24 48 22l8 50h70l-6-60c35-25 50-70 40-110-8-35-25-60-52-73z"/>',
    'tres-quartos-direito': '<path d="M150 52c58 0 92 50 92 108 0 30 8 40 8 48l-12 6 2 22c-6 34-40 62-80 70-48-6-90-50-92-110-2-80 28-144 82-144z"/><path d="M205 140v40" stroke-opacity=".55"/>',
    'tres-quartos-esquerdo': '<path d="M150 52c-58 0-92 50-92 108 0 30-8 40-8 48l12 6-2 22c6 34 40 62 80 70 48-6 90-50 92-110 2-80-28-144-82-144z"/><path d="M95 140v40" stroke-opacity=".55"/>',
    detalhe: '<rect x="50" y="100" width="200" height="200" rx="18"/><path d="M150 180v40M130 200h40" stroke-opacity=".55"/>',
  };

  // ------------------------------------------------------------ cache só na memória (some ao fechar o painel)
  var listas = {}, imagens = {};
  P.fotosCliente = function (cid, forcar) {
    if (listas[cid] && !forcar) return Promise.resolve(listas[cid]);
    return P.chamar('fotos', { clienteId: cid }).then(function (r) { if (r.ok) listas[cid] = r.fotos; return r.ok ? r.fotos : Promise.reject(r); });
  };
  P.fotoDados = function (id) {
    if (imagens[id]) return Promise.resolve(imagens[id]);
    return P.chamar('foto', { id: id }).then(function (r) { if (!r.ok) return Promise.reject(r); imagens[id] = r.dados; return r.dados; });
  };
  function ultimaDoAngulo(cid, angulo, menosAg) {
    var l = (listas[cid] || []).filter(function (f) { return f.angulo === angulo && (!menosAg || f.agendamentoId !== menosAg); });
    return l.length ? l[l.length - 1] : null;
  }

  // ------------------------------------------------------------ câmera guiada
  P.camera = function (o) {
    o = o || {};
    if (!navigator.onLine) { P.aviso('As fotos vão direto para a pasta privada no Drive: precisa de internet.', { erro: true }); return; }
    var c = P.item('clientes', o.clienteId);
    var angulo = 'frente', stream = null, viraFrente = false, capturada = null, tiradas = 0, consentiu = false;
    var temCamera = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
    var j = P.janela({ titulo: 'Fotos' + (c ? ' · ' + c.nome : ''), aoFechar: parar, html:
      '<div data-passo-1><p style="margin:0">As fotos são do prontuário: ficam numa pasta privada no Google Drive, só a equipe autorizada vê e cada abertura fica registrada. Elas não vão para o site nem para redes sociais sem um termo de uso de imagem separado.</p>' +
        '<label class="marcar" style="margin-top:10px"><input type="checkbox" data-consent><span>A cliente autorizou as fotos para o prontuário (termo assinado).</span></label>' +
        '<div class="botoes"><button type="button" class="bt" data-comecar disabled>Abrir a câmera</button></div></div>' +
      '<div data-passo-2 hidden>' +
        '<div class="segmentos angulos" role="group" aria-label="Ângulo da foto">' + ANGULOS.map(function (a) { return '<button type="button" data-angulo="' + a[0] + '" aria-pressed="' + (a[0] === angulo) + '">' + a[1] + '</button>'; }).join('') + '</div>' +
        '<div class="camera" data-palco><video playsinline muted autoplay data-video></video><img alt="" class="anterior" data-anterior hidden><img alt="Foto tirada" class="tirada" data-tirada hidden>' +
          '<svg class="silhueta" viewBox="0 0 300 400" preserveAspectRatio="xMidYMid meet" aria-hidden="true" fill="none" stroke="#fff" stroke-width="3" stroke-dasharray="10 8" data-silhueta></svg>' +
          '<p class="camera-msg" data-msg hidden></p></div>' +
        '<div class="linha-acoes" data-linha-anterior hidden><label class="pequeno" style="display:flex;gap:8px;align-items:center;flex:1">Foto anterior<input type="range" min="0" max="80" value="35" data-opac style="flex:1" aria-label="Transparência da foto anterior"></label></div>' +
        '<div class="botoes" data-acoes-camera><button type="button" class="bt bt--contorno" data-virar' + (temCamera ? '' : ' hidden') + '>Trocar câmera</button>' +
          '<label class="bt bt--contorno" style="cursor:pointer">Escolher arquivo<input type="file" accept="image/*" capture="environment" data-arquivo class="visually-hidden"></label>' +
          '<button type="button" class="bt" data-tirar' + (temCamera ? '' : ' hidden') + '>Tirar foto</button></div>' +
        '<div class="botoes" data-acoes-previa hidden><button type="button" class="bt bt--contorno" data-de-novo>Tirar de novo</button><button type="button" class="bt bt--verde" data-usar>Salvar esta foto</button></div>' +
        '<p class="pequeno suave" data-contagem style="margin:0"></p></div>' });
    var el = j.el, video = el.querySelector('[data-video]'), ant = el.querySelector('[data-anterior]'), tir = el.querySelector('[data-tirada]'), msg = el.querySelector('[data-msg]');
    function aviso(t) { msg.textContent = t || ''; msg.hidden = !t; }
    function parar() { if (stream) stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
    function ligarCamera() {
      parar();
      if (!temCamera) { aviso('Este navegador não abre a câmera aqui. Use "Escolher arquivo" para tirar a foto pelo aparelho.'); return; }
      aviso('Abrindo a câmera…');
      navigator.mediaDevices.getUserMedia({ video: { facingMode: viraFrente ? 'user' : 'environment', width: { ideal: 1920 }, height: { ideal: 1440 } }, audio: false }).then(function (s) {
        if (!el.isConnected) { s.getTracks().forEach(function (t) { t.stop(); }); return; }
        stream = s; video.srcObject = s; video.classList.toggle('espelho', viraFrente); aviso('');
      }).catch(function () { aviso('Não foi possível abrir a câmera (permissão negada ou sem câmera). Use "Escolher arquivo".'); });
    }
    function guia() {
      el.querySelector('[data-silhueta]').innerHTML = SIL[angulo];
      P.$$('[data-angulo]', el).forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-angulo') === angulo)); });
      var f = o.clienteId && ultimaDoAngulo(o.clienteId, angulo, o.agendamentoId);
      ant.hidden = true; el.querySelector('[data-linha-anterior]').hidden = !f;
      if (f) P.fotoDados(f.id).then(function (d) { if (angulo !== (f && f.angulo)) return; ant.src = d; ant.hidden = !!capturada; ant.style.opacity = el.querySelector('[data-opac]').value / 100; }).catch(function () {});
    }
    function previa(dados) {
      capturada = dados; tir.src = dados; tir.hidden = false; video.hidden = true; ant.hidden = true;
      el.querySelector('[data-acoes-camera]').hidden = true; el.querySelector('[data-acoes-previa]').hidden = false;
      el.querySelector('[data-usar]').focus();
    }
    function voltar() {
      capturada = null; tir.hidden = true; video.hidden = false;
      el.querySelector('[data-acoes-camera]').hidden = false; el.querySelector('[data-acoes-previa]').hidden = true; guia();
    }
    // reduz para no máximo 1600 px e JPEG (cabe no envio e fica leve no Drive)
    function jpeg(fonte, w, h) {
      var max = 1600, k = Math.min(1, max / Math.max(w, h)), cv = document.createElement('canvas');
      cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      var ctx = cv.getContext('2d');
      if (fonte === video && viraFrente) { ctx.translate(cv.width, 0); ctx.scale(-1, 1); }
      ctx.drawImage(fonte, 0, 0, cv.width, cv.height);
      var q = 0.85, d = cv.toDataURL('image/jpeg', q);
      while (d.length > 2600000 && q > 0.4) { q -= 0.15; d = cv.toDataURL('image/jpeg', q); }
      return d;
    }
    el.querySelector('[data-consent]').addEventListener('change', function (e) { consentiu = e.target.checked; el.querySelector('[data-comecar]').disabled = !consentiu; });
    el.querySelector('[data-comecar]').addEventListener('click', function () {
      el.querySelector('[data-passo-1]').hidden = true; el.querySelector('[data-passo-2]').hidden = false;
      (o.clienteId ? P.fotosCliente(o.clienteId).catch(function () { return []; }) : Promise.resolve()).then(guia);
      guia(); ligarCamera();
      el.querySelector('[data-angulo="frente"]').focus();
    });
    el.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-angulo')) { angulo = b.getAttribute('data-angulo'); if (capturada) voltar(); else guia(); }
      else if (b.hasAttribute('data-virar')) { viraFrente = !viraFrente; ligarCamera(); }
      else if (b.hasAttribute('data-tirar')) { if (!stream || !video.videoWidth) { aviso('A câmera ainda não abriu.'); return; } previa(jpeg(video, video.videoWidth, video.videoHeight)); }
      else if (b.hasAttribute('data-de-novo')) voltar();
      else if (b.hasAttribute('data-usar')) {
        b.disabled = true; b.textContent = 'Salvando…';
        P.chamar('salvarFoto', { clienteId: o.clienteId, agendamentoId: o.agendamentoId || '', angulo: angulo, consentimento: consentiu, dados: capturada }).then(function (r) {
          b.disabled = false; b.textContent = 'Salvar esta foto';
          if (!r.ok) { P.aviso({ rede: 'Sem conexão: a foto não foi salva. Tente de novo.', consentimento: 'Falta a autorização da cliente.', imagem: 'Arquivo de imagem inválido.', grande: 'Foto grande demais.', permissao: 'Sem permissão para esta cliente.' }[r.erro] || 'Não foi possível salvar (' + r.erro + ').', { erro: true }); return; }
          (listas[o.clienteId] = listas[o.clienteId] || []).push(r.foto); imagens[r.foto.id] = capturada;
          tiradas++; el.querySelector('[data-contagem]').textContent = tiradas + ' foto(s) salva(s) agora.';
          P.aviso('Foto salva (' + P.nomeAngulo(angulo) + ').');
          if (o.aoSalvar) o.aoSalvar(r.foto);
          var i = ANGULOS.map(function (x) { return x[0]; }).indexOf(angulo); if (i < ANGULOS.length - 2) angulo = ANGULOS[i + 1][0];
          voltar();
        });
      }
    });
    el.querySelector('[data-opac]').addEventListener('input', function (e) { ant.style.opacity = e.target.value / 100; });
    el.querySelector('[data-arquivo]').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0]; e.target.value = '';
      if (!f || !/^image\//.test(f.type)) return;
      var img = new Image(), url = URL.createObjectURL(f);
      img.onload = function () { previa(jpeg(img, img.naturalWidth, img.naturalHeight)); URL.revokeObjectURL(url); };
      img.onerror = function () { P.aviso('Não foi possível ler a imagem.', { erro: true }); URL.revokeObjectURL(url); };
      img.src = url;
    });
  };

  // ------------------------------------------------------------ galeria (ficha da cliente e atendimento)
  P.galeriaFotos = function (box, cid, o) {
    o = o || {};
    if (!box) return;
    box.innerHTML = '<p class="vazio">Carregando as fotos…</p>';
    P.fotosCliente(cid, o.recarregar).then(function (l) {
      if (!box.isConnected) return;
      if (o.agendamentoId) l = l.filter(function (f) { return f.agendamentoId === o.agendamentoId; });
      var porDia = {};
      l.forEach(function (f) { var d = f.criadoEm.slice(0, 10); (porDia[d] = porDia[d] || []).push(f); });
      var dias = Object.keys(porDia).sort().reverse();
      box.innerHTML = (dias.length ? dias.map(function (d) {
        return '<h3 class="pequeno" style="margin:12px 0 6px">' + P.br(d) + '</h3><div class="galeria">' + porDia[d].map(function (f) {
          return '<button type="button" class="miniatura" data-foto="' + esc(f.id) + '"><img alt="' + esc(P.nomeAngulo(f.angulo) + ', ' + P.br(d)) + '" data-src="' + esc(f.id) + '"><span>' + esc(P.nomeAngulo(f.angulo)) + '</span></button>';
        }).join('') + '</div>';
      }).join('') : '<p class="vazio">Nenhuma foto ainda.</p>') +
        (o.semBotao ? '' : '<div class="botoes" style="margin-top:12px"><button type="button" class="bt" data-nova-foto>Tirar fotos</button></div>');
      P.$$('img[data-src]', box).forEach(function (img) { P.fotoDados(img.getAttribute('data-src')).then(function (d) { img.src = d; }).catch(function () { img.alt += ' (não carregou)'; }); });
      box.onclick = function (e) {
        var b = e.target.closest('button'); if (!b) return;
        if (b.hasAttribute('data-foto')) ver(cid, b.getAttribute('data-foto'), function () { P.galeriaFotos(box, cid, o); });
        else if (b.hasAttribute('data-nova-foto')) P.camera({ clienteId: cid, agendamentoId: o.agendamentoId, aoSalvar: function () { if (box.isConnected) P.galeriaFotos(box, cid, o); } });
      };
    }).catch(function (r) { if (box.isConnected) box.innerHTML = '<p class="aviso">' + (r && r.erro === 'rede' ? 'Sem internet: as fotos ficam no servidor.' : 'Não foi possível carregar as fotos.') + '</p>'; });
  };
  function ver(cid, id, depois) {
    var l = listas[cid] || [], f = l.filter(function (x) { return x.id === id; })[0]; if (!f) return;
    var outras = l.filter(function (x) { return x.id !== id && x.angulo === f.angulo; });
    var j = P.janela({ titulo: P.nomeAngulo(f.angulo) + ' · ' + P.br(f.criadoEm), html:
      '<div class="comparar"><figure><img alt="' + esc(P.nomeAngulo(f.angulo) + ' em ' + P.br(f.criadoEm)) + '" data-a><figcaption class="pequeno suave">' + P.br(f.criadoEm) + (f.quem ? ' · ' + esc(P.nomeMembro(f.quem)) : '') + '</figcaption></figure>' +
        '<figure data-fig-b hidden><img alt="" data-b><figcaption class="pequeno suave" data-leg-b></figcaption></figure></div>' +
      (outras.length ? '<label class="campo"><span>Comparar com</span><select data-comparar><option value="">—</option>' + outras.map(function (x) { return '<option value="' + esc(x.id) + '">' + P.br(x.criadoEm) + '</option>'; }).join('') + '</select></label>' : '') +
      (P.admin() ? '<div class="botoes"><button type="button" class="bt bt--link" data-apagar>Apagar esta foto</button>' + (outras.length ? '<button type="button" class="bt bt--contorno" data-publicar hidden>Publicar no site (antes e depois)</button>' : '') + '</div>' : '') });
    P.fotoDados(id).then(function (d) { j.el.querySelector('[data-a]').src = d; });
    var sel = j.el.querySelector('[data-comparar]');
    if (sel) sel.addEventListener('change', function () {
      var fig = j.el.querySelector('[data-fig-b]'), x = outras.filter(function (y) { return y.id === sel.value; })[0];
      fig.hidden = !x;
      var pb = j.el.querySelector('[data-publicar]'); if (pb) pb.hidden = !x;
      if (!x) return;
      j.el.querySelector('[data-leg-b]').textContent = P.br(x.criadoEm);
      j.el.querySelector('[data-b]').alt = P.nomeAngulo(x.angulo) + ' em ' + P.br(x.criadoEm);
      P.fotoDados(x.id).then(function (d) { j.el.querySelector('[data-b]').src = d; });
    });
    var pub = j.el.querySelector('[data-publicar]');
    if (pub) pub.addEventListener('click', function () { if (sel && sel.value && P.publicarAntesDepois) P.publicarAntesDepois(id, sel.value); });
    var ap = j.el.querySelector('[data-apagar]');
    if (ap) ap.addEventListener('click', function () {
      P.confirmar('Apagar foto', 'A foto vai para a lixeira do Drive e sai da ficha. Continuar?', 'Apagar', true).then(function (sim) {
        if (!sim) return;
        P.chamar('apagarFoto', { id: id }).then(function (r) {
          if (!r.ok) { P.aviso('Não foi possível apagar.', { erro: true }); return; }
          listas[cid] = (listas[cid] || []).filter(function (x) { return x.id !== id; }); delete imagens[id];
          j.fechar(); P.aviso('Foto apagada.'); if (depois) depois();
        });
      });
    });
  }
})();
