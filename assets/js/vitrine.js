// Vitrine: textos da Camila, avaliações, biblioteca de conteúdos do Instagram e antes e depois.
// Tudo vem do painel (servidor, ?acao=vitrine). O post do Instagram só carrega quando a pessoa toca (privacidade).
(function () {
  'use strict';
  var CG = window.CG || {}, esc = window.CGEsc, raiz = document.body.getAttribute('data-raiz') || './';
  var alvos = document.querySelectorAll('[data-vitrine]');
  if (!alvos.length || !CG.api) return;

  var CHAVE = 'cg-vitrine-' + (CG.versao || '');
  function buscar() {
    try { var g = JSON.parse(sessionStorage.getItem(CHAVE) || 'null'); if (g && Date.now() - g.t < 5 * 60000) return Promise.resolve(g.v); } catch (e) { /* sem cache */ }
    return fetch(CG.api + (CG.api.indexOf('?') >= 0 ? '&' : '?') + 'acao=vitrine').then(function (r) { return r.json(); }).then(function (v) {
      if (v && v.ok) { try { sessionStorage.setItem(CHAVE, JSON.stringify({ t: Date.now(), v: v })); } catch (e) { /* cheio */ } }
      return v;
    });
  }
  function paragrafos(t) { return String(t).split(/\n\s*\n|\n/).filter(function (x) { return x.trim(); }).map(function (x) { return '<p>' + esc(x.trim()) + '</p>'; }).join(''); }
  function mostrarBloco(el) { var b = el.closest('[data-vitrine-bloco]'); if (b) b.hidden = false; }
  function dataBR(iso) { var p = String(iso || '').split('-'); var m = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']; return p.length === 3 ? Number(p[2]) + ' ' + m[Number(p[1]) - 1] + ' ' + p[0] : ''; }
  var ICONE_PLAY = '<svg aria-hidden="true" viewBox="0 0 24 24" width="34" height="34"><circle cx="12" cy="12" r="11" fill="rgba(255,255,255,.92)"/><path d="M10 8l6 4-6 4z" fill="#7A4E3E"/></svg>';
  var ICONE_POST = '<svg aria-hidden="true" viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#7A4E3E" stroke-width="1.6"><rect x="3" y="3" width="18" height="18" rx="5" fill="rgba(255,255,255,.92)"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".8" fill="#7A4E3E"/></svg>';

  function cartaoBib(i) {
    var link = 'https://www.instagram.com/' + (i.tipo === 'reel' ? 'reel' : 'p') + '/' + encodeURIComponent(i.codigo) + '/';
    return '<article class="bib-cartao" data-bib="' + esc(i.id) + '">' +
      '<div class="bib-midia" data-midia><button type="button" class="bib-ver" data-ver="' + esc(i.codigo) + '" data-tipo="' + esc(i.tipo) + '" aria-label="' + (i.tipo === 'reel' ? 'Assistir aqui: ' : 'Ver aqui: ') + esc(i.titulo) + '">' +
      (i.tipo === 'reel' ? ICONE_PLAY : ICONE_POST) + '<span>' + (i.tipo === 'reel' ? 'Assistir aqui' : 'Ver aqui') + '</span></button></div>' +
      '<div class="bib-texto"><p class="bib-tema">' + esc(i.tema) + (i.tipo === 'reel' ? ' · Vídeo' : '') + '</p><h3>' + esc(i.titulo) + '</h3>' +
      (i.resumo ? '<p class="pequeno">' + esc(i.resumo) + '</p>' : '') +
      '<p class="pequeno suave bib-rodape">' + (i.data ? '<span>' + dataBR(i.data) + '</span>' : '') +
      (i.proc ? '<a href="' + raiz + 'procedimentos/' + esc(i.proc) + '/">' + esc(i.procNome || 'Ver procedimento') + '</a>' : '') +
      '<a href="' + link + '" target="_blank" rel="noopener">Abrir no Instagram</a></p></div></article>';
  }
  function abrirPost(b) {
    var caixa = b.closest('[data-midia]'), tipo = b.getAttribute('data-tipo') === 'reel' ? 'reel' : 'p';
    var f = document.createElement('iframe');
    f.src = 'https://www.instagram.com/' + tipo + '/' + encodeURIComponent(b.getAttribute('data-ver')) + '/embed/';
    f.title = 'Conteúdo do Instagram: ' + (b.getAttribute('aria-label') || '').replace(/^(Assistir aqui|Ver aqui): /, '');
    f.loading = 'lazy'; f.setAttribute('allowfullscreen', ''); f.setAttribute('scrolling', 'no');
    caixa.classList.add('aberta'); caixa.innerHTML = ''; caixa.appendChild(f); f.focus();
  }
  document.addEventListener('click', function (e) { var b = e.target.closest && e.target.closest('[data-ver]'); if (b) abrirPost(b); });

  function biblioteca(el, v) {
    var modo = el.getAttribute('data-modo') || 'todos', proc = el.getAttribute('data-proc'), lim = Number(el.getAttribute('data-limite')) || 0;
    var lista = v.biblioteca || [];
    if (modo === 'destaques') { var d = lista.filter(function (i) { return i.destaque; }); lista = d.length ? d : lista; }
    if (proc) lista = lista.filter(function (i) { return i.proc === proc; });
    if (lim) lista = lista.slice(0, lim);
    if (modo !== 'todos') {
      if (!lista.length) return;
      el.innerHTML = lista.map(cartaoBib).join(''); mostrarBloco(el); return;
    }
    var temas = (v.temas || []).filter(function (t) { return lista.some(function (i) { return i.tema === t; }); });
    lista.forEach(function (i) { if (temas.indexOf(i.tema) < 0) temas.push(i.tema); });
    var filtros = document.querySelector('[data-bib-filtros]'), busca = document.querySelector('[data-bib-busca]'), vazio = document.querySelector('[data-bib-vazio]'), tema = '';
    if (!lista.length) { if (vazio) vazio.hidden = false; return; }
    if (filtros) {
      filtros.innerHTML = ['Todos'].concat(temas).map(function (t, n) { return '<button type="button" class="chip" aria-pressed="' + (n === 0) + '" data-tema="' + (n ? esc(t) : '') + '">' + esc(t) + '</button>'; }).join('');
      filtros.hidden = false;
      filtros.addEventListener('click', function (e) {
        var b = e.target.closest('[data-tema]'); if (!b) return;
        tema = b.getAttribute('data-tema');
        filtros.querySelectorAll('[data-tema]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
        desenhar();
      });
    }
    if (busca) { busca.closest('[data-bib-busca-campo]').hidden = false; busca.addEventListener('input', desenhar); }
    function normal(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); }
    function desenhar() {
      var q = normal(busca && busca.value);
      var l = lista.filter(function (i) { return (!tema || i.tema === tema) && (!q || normal(i.titulo + ' ' + i.resumo + ' ' + i.tema + ' ' + i.procNome).indexOf(q) >= 0); });
      el.innerHTML = l.map(cartaoBib).join('');
      if (vazio) { vazio.hidden = !!l.length; vazio.textContent = l.length ? '' : 'Nada encontrado. Tente outra palavra ou outro tema.'; }
      var n = document.querySelector('[data-bib-total]'); if (n) n.textContent = l.length + (l.length === 1 ? ' conteúdo' : ' conteúdos');
    }
    desenhar();
  }

  function galeria(el, v) {
    var proc = el.getAttribute('data-proc'), lim = Number(el.getAttribute('data-limite')) || 0;
    var lista = (v.galeria || []).filter(function (g) { return !proc || g.proc === proc; });
    if (lim) lista = lista.slice(0, lim);
    if (!lista.length) { var vz = document.querySelector('[data-gal-vazio]'); if (vz && !proc && !lim) vz.hidden = false; return; }
    el.innerHTML = lista.map(function (g) {
      var nome = g.procNome || 'Procedimento';
      return '<figure class="antes-depois"><div class="par">' +
        '<div><img src="' + esc(g.antes) + '" alt="Antes: ' + esc(nome) + '" loading="lazy" width="500" height="500"><span class="rotulo">Antes</span></div>' +
        '<div><img src="' + esc(g.depois) + '" alt="Depois: ' + esc(nome) + (g.legenda ? ', ' + esc(g.legenda) : '') + '" loading="lazy" width="500" height="500"><span class="rotulo">Depois</span></div></div>' +
        '<figcaption>' + (g.proc && !proc ? '<a href="' + raiz + 'procedimentos/' + esc(g.proc) + '/">' + esc(nome) + '</a>' : '<b>' + esc(nome) + '</b>') + (g.legenda ? ' · ' + esc(g.legenda) : '') + '</figcaption></figure>';
    }).join('');
    mostrarBloco(el);
  }

  buscar().then(function (v) {
    if (!v || !v.ok) return;
    alvos.forEach(function (el) {
      var tipo = el.getAttribute('data-vitrine');
      if (tipo === 'sobre' && v.sobre && v.sobre.texto) el.innerHTML = paragrafos(v.sobre.texto);
      else if (tipo === 'formacao' && v.sobre && v.sobre.formacao.length) { el.innerHTML = v.sobre.formacao.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join(''); mostrarBloco(el); }
      else if (tipo === 'depoimentos' && v.depoimentos && v.depoimentos.length) {
        el.innerHTML = v.depoimentos.map(function (d) { return '<blockquote class="cartao"><p>“' + esc(d.texto) + '”</p><footer>— ' + esc(d.nome) + '</footer></blockquote>'; }).join('');
      } else if (tipo === 'biblioteca') biblioteca(el, v);
      else if (tipo === 'galeria') galeria(el, v);
    });
  }).catch(function () { /* sem servidor: fica o que já está na página */ });
})();
