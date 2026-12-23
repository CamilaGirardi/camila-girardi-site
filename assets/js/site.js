// Comportamentos gerais: menu do celular, animação ao rolar, mapa sob demanda, preços, ano.
(function () {
  'use strict';
  var CG = window.CG || {};

  // "Salvar em PDF ou imprimir" (páginas de cuidados): o navegador oferece salvar como PDF
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-imprimir]')) window.print(); });

  // Sem internet: as páginas já visitadas continuam abrindo (service worker do site, só no endereço oficial)
  try {
    if ('serviceWorker' in navigator && (location.hostname === 'esteticacamilagirardi.com.br' || localStorage.getItem('cg-sw-teste'))) {
      window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () { /* sem problema: o site funciona igual */ }); });
    }
  } catch (e) { /* navegador antigo */ }

  // De onde veio a visita (Google, Instagram…), para o relatório do painel. Guardado só nesta aba
  // (sessionStorage): sem cookies, sem identificar ninguém, e some quando a aba é fechada.
  try {
    if (!sessionStorage.getItem('cg-origem')) {
      var q = new URLSearchParams(location.search), o = q.get('origem') || q.get('utm_source') || '';
      if (!o && document.referrer) { try { var h = new URL(document.referrer).hostname; if (h !== location.hostname) o = h; } catch (e) { /* endereço estranho */ } }
      sessionStorage.setItem('cg-origem', (o || 'direto').slice(0, 60));
    }
  } catch (e) { /* navegador sem sessionStorage */ }

  // Menu em gaveta
  var gaveta = document.getElementById('gaveta');
  var abrir = document.querySelector('[data-abrir-menu]');
  function setMenu(aberto) {
    if (!gaveta) return;
    gaveta.classList.toggle('aberta', aberto);
    gaveta.setAttribute('aria-hidden', aberto ? 'false' : 'true');
    if (abrir) abrir.setAttribute('aria-expanded', aberto ? 'true' : 'false');
    document.body.style.overflow = aberto ? 'hidden' : '';
    if (aberto) { var f = gaveta.querySelector('a, button'); if (f) f.focus(); } else if (abrir) abrir.focus();
  }
  if (abrir) abrir.addEventListener('click', function () { setMenu(true); });
  document.querySelectorAll('[data-fechar-menu]').forEach(function (b) { b.addEventListener('click', function () { setMenu(false); }); });
  if (gaveta) gaveta.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && gaveta && gaveta.classList.contains('aberta')) setMenu(false); });

  // Movimento: seções e cartões aparecem ao rolar (em sequência), monograma do topo desliza, topo ganha sombra
  var calmo = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var alvos = [];
  function marcar(el, atraso) {
    var r = el.getBoundingClientRect();
    if (r.top < window.innerHeight * 0.92) return; // já está na tela: não esconde (evita piscar)
    el.classList.add('revelar');
    if (atraso) el.style.setProperty('--atraso', atraso + 's');
    alvos.push(el);
  }
  if (!calmo && 'IntersectionObserver' in window) {
    document.querySelectorAll('main .secao .eyebrow, main .secao h2, main .secao .lead, main .sobre .foto, main .chamada').forEach(function (el) { marcar(el, 0); });
    document.querySelectorAll('main .grade, main .diferenciais, main .etapas, main .termos, main .opcoes').forEach(function (g) {
      Array.prototype.forEach.call(g.children, function (el, i) { marcar(el, Math.min(i, 6) * 0.08); });
    });
    document.querySelectorAll('main details.pergunta').forEach(function (el, i) { marcar(el, (i % 6) * 0.06); });
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visivel'); io.unobserve(e.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    alvos.forEach(function (el) { io.observe(el); });
  }
  var fundo = document.querySelector('[data-parallax]');
  var topo = document.querySelector('.topo');
  var barra = document.querySelector('[data-barra-agendar]');
  var pedido = false;
  function aoRolar() {
    pedido = false;
    var y = window.scrollY || 0;
    if (topo) topo.classList.toggle('rolou', y > 8);
    if (barra) { barra.classList.toggle('visivel', y > 420); document.documentElement.classList.toggle('barra-visivel', y > 420); }
    if (fundo && !calmo && y < window.innerHeight * 1.5) fundo.style.setProperty('--rolagem', (y * 0.18).toFixed(1));
  }
  window.addEventListener('scroll', function () { if (!pedido) { pedido = true; requestAnimationFrame(aoRolar); } }, { passive: true });
  aoRolar();

  // Mapa do Google só carrega quando a pessoa pede (privacidade)
  document.querySelectorAll('[data-carregar-mapa]').forEach(function (b) {
    b.addEventListener('click', function () {
      var caixa = b.closest('[data-mapa]');
      var f = document.createElement('iframe');
      f.src = caixa.getAttribute('data-mapa');
      f.title = 'Mapa com o endereço da clínica';
      f.loading = 'lazy';
      f.referrerPolicy = 'no-referrer-when-downgrade';
      caixa.innerHTML = ''; caixa.appendChild(f);
    });
  });

  // Preços (definidos pela Camila no painel; chegam pela configuração/servidor)
  function moeda(n) { return Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); }
  function aplicarPrecos(precos) {
    document.querySelectorAll('[data-preco]').forEach(function (el) {
      var p = precos[el.getAttribute('data-preco')];
      if (p != null && p !== '') el.textContent = 'Valor: ' + (typeof p === 'number' ? moeda(p) : p);
    });
  }
  window.CGSite = { moeda: moeda, aplicarPrecos: aplicarPrecos };
  if (CG.precos && Object.keys(CG.precos).length) aplicarPrecos(CG.precos);
  // preços e sinais: páginas que mostram preço, o agendamento (sinal) e o vale-presente
  if (CG.api && document.querySelector('[data-preco], [data-agendar], [data-vale]')) {
    fetch(CG.api + (CG.api.indexOf('?') >= 0 ? '&' : '?') + 'acao=precos').then(function (r) { return r.json(); })
      .then(function (j) {
        if (!j || !j.ok) return;
        CG.precos = j.precos || {}; CG.sinal = j.sinal || {};
        aplicarPrecos(CG.precos);
        document.dispatchEvent(new CustomEvent('cg-precos'));
      }).catch(function () {});
  }

  var ano = document.querySelector('[data-ano]');
  if (ano) ano.textContent = new Date().getFullYear();
})();

// Envio para o servidor (Apps Script): POST com text/plain evita a pré-verificação CORS.
window.CGEnviar = function (dados) {
  var CG = window.CG || {};
  if (!CG.api) return Promise.resolve({ ok: false, semServidor: true });
  return fetch(CG.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(dados) })
    .then(function (r) { return r.json(); })
    .catch(function () { return { ok: false, erro: 'rede' }; });
};
window.CGWhats = function (texto) {
  return 'https://wa.me/' + (window.CG && window.CG.whatsapp) + '?text=' + encodeURIComponent(texto);
};
// Validação simples de formulário: marca campos inválidos e devolve a primeira mensagem
window.CGValidar = function (form) {
  var primeiro = null, msg = '';
  form.querySelectorAll('[required]').forEach(function (el) {
    var ok = el.type === 'checkbox' ? el.checked : el.type === 'radio' ? !!form.querySelector('[name="' + el.name + '"]:checked') : el.value.trim() !== '';
    if (ok && el.type === 'email') ok = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim());
    if (ok && el.type === 'tel') ok = el.value.replace(/\D/g, '').length >= 10;
    el.setAttribute('aria-invalid', ok ? 'false' : 'true');
    if (!ok && !primeiro) {
      primeiro = el;
      var rot = el.closest('label');
      var nome = rot ? (rot.querySelector('span') || rot).textContent.trim().split('\n')[0] : el.name;
      msg = el.type === 'checkbox' ? 'Para continuar, marque o aceite.' : el.type === 'email' && el.value ? 'Confira o e-mail.' : el.type === 'tel' && el.value ? 'Confira o WhatsApp com DDD.' : 'Preencha: ' + nome + '.';
    }
  });
  if (primeiro) primeiro.focus();
  return msg;
};
window.CGDados = function (form) {
  var o = {};
  new FormData(form).forEach(function (v, k) { o[k] = typeof v === 'string' ? v.trim() : v; });
  return o;
};
window.CGEsc = function (s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
};
