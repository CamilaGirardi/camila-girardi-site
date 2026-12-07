// Comportamentos gerais: menu do celular, animação ao rolar, mapa sob demanda, preços, ano.
(function () {
  'use strict';
  var CG = window.CG || {};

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

  // Foto com animação ao rolar
  var revelar = document.querySelectorAll('.revelar');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('visivel'); io.unobserve(e.target); } });
    }, { threshold: 0.15 });
    revelar.forEach(function (el) { io.observe(el); });
  } else revelar.forEach(function (el) { el.classList.add('visivel'); });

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
  if (CG.api && document.querySelector('[data-preco]')) {
    fetch(CG.api + (CG.api.indexOf('?') >= 0 ? '&' : '?') + 'acao=precos').then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.ok && j.precos) { CG.precos = j.precos; aplicarPrecos(j.precos); } }).catch(function () {});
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
