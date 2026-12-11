// Vitrine: textos da Camila, avaliações, biblioteca de conteúdos do Instagram e antes e depois.
// Tudo vem do painel (servidor, ?acao=vitrine). O post do Instagram só carrega quando a pessoa toca (privacidade).
(function () {
  'use strict';
  var CG = window.CG || {}, esc = window.CGEsc, raiz = document.body.getAttribute('data-raiz') || './';
  var alvos = document.querySelectorAll('[data-vitrine]');
  var SLOTS = '[data-dado],[data-dado-se],[data-dado-lista],[data-politica],[data-pagamento],[data-proc-sessoes],[data-proc-faq-sessoes],[data-proc-rotina],[data-link-avaliar],[data-validade-vale]';
  if ((!alvos.length && !document.querySelector(SLOTS)) || !CG.api) return;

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
      '<div class="bib-midia' + (i.capa ? ' bib-midia--capa' : '') + '" data-midia>' + (i.capa ? '<img class="bib-capa" src="' + esc(i.capa) + '" alt="" loading="lazy" width="400" height="500">' : '') + '<button type="button" class="bib-ver" data-ver="' + esc(i.codigo) + '" data-tipo="' + esc(i.tipo) + '" aria-label="' + (i.tipo === 'reel' ? 'Assistir aqui: ' : 'Ver aqui: ') + esc(i.titulo) + '">' +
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
    caixa.classList.add('aberta'); caixa.innerHTML = ''; caixa.appendChild(f);
    // se o Instagram não deixar mostrar aqui, a pessoa abre direto no app
    var alt = document.createElement('p'); alt.className = 'bib-alternativa pequeno';
    alt.innerHTML = 'Não apareceu? <a href="https://www.instagram.com/' + tipo + '/' + encodeURIComponent(b.getAttribute('data-ver')) + '/" target="_blank" rel="noopener">' + (tipo === 'reel' ? 'Assistir no Instagram' : 'Ver no Instagram') + '</a>';
    caixa.appendChild(alt); f.focus();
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

  // ---- dados da Camila (painel › Site › Textos) que completam as frases prontas do site
  function linhas(t) { return String(t || '').split('\n').map(function (x) { return x.replace(/^[-•\s]+/, '').trim(); }).filter(function (x) { return x; }); }
  function juntarE(l) { return l.length < 2 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]; }
  function ponto(t) { t = String(t || '').trim(); return t && !/[.!?…]$/.test(t) ? t + '.' : t; }
  function textoSobre(d) {
    var p1 = 'A Camila Girardi é enfermeira esteta, registrada no ' + (CG.conselho || 'COREN-PR') + (d.graduacao ? ', formada em ' + d.graduacao : '') +
      (d.anos ? ', e atua na estética há ' + d.anos + (d.anos === '1' ? ' ano' : ' anos') : '') + '. Atende em Cascavel, sempre com hora marcada' +
      (d.atendidas ? ', e já acompanhou mais de ' + d.atendidas + ' clientes' : '') + '.';
    var esp = linhas(d.especializacoes);
    var p2 = (esp.length ? 'Tem especialização em ' + juntarE(esp) + '. ' : '') +
      (d.foco ? 'O foco do trabalho dela é ' + ponto(d.foco.charAt(0).toLowerCase() + d.foco.slice(1)) : 'O trabalho dela une o conhecimento da enfermagem ao cuidado estético: cada atendimento começa por uma conversa para entender a sua pele, a sua rotina e o que você espera.');
    var p3 = d.motivo ? 'Nas palavras dela: “' + d.motivo.replace(/[“”"]/g, '') + '”' : 'O compromisso é indicar só o que faz sentido para você, com segurança, técnica e respeito à sua naturalidade.';
    return [p1, p2, p3].join('\n');
  }
  function textoPagamento(pg) {
    if (!pg) return '';
    var l = [];
    if (pg.pix) l.push('Pix');
    if (pg.dinheiro) l.push('dinheiro');
    if (pg.debito && pg.credito) l.push('cartão de débito e de crédito'); else if (pg.debito) l.push('cartão de débito'); else if (pg.credito) l.push('cartão de crédito');
    if (!l.length) return '';
    var t = 'Aceitamos ' + juntarE(l);
    if (pg.credito && Number(pg.parcelas) > 1) t += ', com parcelamento em até ' + Number(pg.parcelas) + 'x no cartão';
    return t + '.';
  }
  function textoSessoes(x) {
    if (!x || !x.sessoes) return '';
    return 'Em geral, o tratamento tem ' + x.sessoes + (x.intervalo ? ', com intervalo de ' + x.intervalo + ' entre elas' : '') + '. O número exato é definido com você na avaliação.';
  }
  function preencherDados(v) {
    var d = v.dados || {}, pol = v.politica || {}, todos = function (sel, fn) { document.querySelectorAll(sel).forEach(fn); };
    todos('[data-dado]', function (el) { var k = el.getAttribute('data-dado'); if (d[k]) el.textContent = d[k]; });
    todos('[data-dado-se]', function (el) { if (d[el.getAttribute('data-dado-se')]) el.hidden = false; });
    todos('[data-dado-lista]', function (el) {
      var l = linhas(d[el.getAttribute('data-dado-lista')]); if (!l.length) return;
      l.forEach(function (x) { var li = document.createElement('li'); li.textContent = x; el.parentNode.insertBefore(li, el); });
    });
    todos('[data-politica="remarcarHoras"]', function (el) { if (pol.remarcarHoras) el.textContent = pol.remarcarHoras; });
    todos('[data-politica="atraso"]', function (el) {
      if (d.toleranciaMin) el.textContent = 'Chegue com alguns minutos de antecedência. A tolerância de atraso é de ' + Number(d.toleranciaMin) + ' minutos: depois disso, o atendimento pode ser encurtado ou remarcado, para não atrasar quem vem depois. Se for se atrasar, avise pelo WhatsApp.';
    });
    todos('[data-politica="sinal"]', function (el) {
      if (d.sinal === 'credito') el.textContent = 'Quando o agendamento tem sinal, ele garante o seu horário e é descontado do valor no dia. Se você remarcar dentro do prazo, ele vale para o novo horário. Em caso de falta sem aviso, o valor do sinal fica como crédito para um novo agendamento.';
    });
    var pgt = textoPagamento(d.pagamento);
    if (pgt) todos('[data-pagamento]', function (el) { el.textContent = pgt; el.hidden = false; var b = el.closest('[data-pagamento-bloco]'); if (b) b.hidden = false; });
    var procs = d.proc || {};
    todos('[data-proc-sessoes],[data-proc-faq-sessoes]', function (el) {
      var t = textoSessoes(procs[el.getAttribute('data-proc-sessoes') || el.getAttribute('data-proc-faq-sessoes')]); if (t) el.textContent = t;
    });
    todos('[data-proc-rotina]', function (el) { var x = procs[el.getAttribute('data-proc-rotina')]; if (x && x.rotina) el.textContent = ponto(x.rotina); });
    if (v.avaliarGoogle) todos('[data-link-avaliar]', function (el) { el.href = v.avaliarGoogle; el.hidden = false; });
    if (v.validadeValeMeses) todos('[data-validade-vale]', function (el) { el.textContent = v.validadeValeMeses; });
  }

  buscar().then(function (v) {
    if (!v || !v.ok) return;
    preencherDados(v);
    var d = v.dados || {}, montado = !(v.sobre && v.sobre.texto) && (d.anos || d.graduacao || d.foco || d.motivo || d.especializacoes || d.atendidas);
    alvos.forEach(function (el) {
      var tipo = el.getAttribute('data-vitrine');
      var formacao = v.sobre && v.sobre.formacao.length ? v.sobre.formacao : (d.graduacao ? ['Graduação em ' + d.graduacao] : []).concat(linhas(d.especializacoes));
      if (tipo === 'sobre' && v.sobre && v.sobre.texto) el.innerHTML = paragrafos(v.sobre.texto);
      else if (tipo === 'sobre' && montado) el.innerHTML = paragrafos(textoSobre(d));
      else if (tipo === 'formacao' && formacao.length) { el.innerHTML = formacao.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join(''); mostrarBloco(el); }
      else if (tipo === 'depoimentos' && v.depoimentos && v.depoimentos.length) {
        el.innerHTML = v.depoimentos.map(function (d) { return '<blockquote class="cartao"><p>“' + esc(d.texto) + '”</p><footer>— ' + esc(d.nome) + '</footer></blockquote>'; }).join('');
      } else if (tipo === 'biblioteca') biblioteca(el, v);
      else if (tipo === 'galeria') galeria(el, v);
    });
  }).catch(function () { /* sem servidor: fica o que já está na página */ });
})();
