// Guia "Qual é o seu objetivo?": objetivo → sugestão para avaliação → horários livres → formulário já preenchido.
(function () {
  'use strict';
  var CG = window.CG, H = window.CGHorarios;
  var raiz = document.body.getAttribute('data-raiz') || './';
  document.querySelectorAll('[data-guia]').forEach(function (guia) {
    var botoes = guia.querySelectorAll('[data-objetivo]');
    var res = guia.querySelector('[data-guia-resultado]');
    var passos = guia.querySelectorAll('[data-passo]');
    function passo(n) { passos.forEach(function (p) { p.classList.toggle('atual', Number(p.getAttribute('data-passo')) <= n); }); }

    botoes.forEach(function (b) {
      b.addEventListener('click', function () {
        botoes.forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
        var o = CG.objetivos.filter(function (x) { return x.id === b.getAttribute('data-objetivo'); })[0];
        res.hidden = false; passo(2);
        res.querySelector('[data-guia-titulo]').textContent = o.titulo;
        res.querySelector('[data-guia-sugestoes]').innerHTML = o.sugere.map(function (s) {
          return '<li><a href="' + raiz + 'procedimentos/' + s.slug + '/">' + s.nome + '</a></li>';
        }).join('');
        res.querySelector('[data-guia-avaliacao]').textContent = o.avaliacaoNome.toLowerCase();
        var dest = res.querySelector('[data-guia-horarios]');
        dest.innerHTML = '<span class="pequeno suave">Buscando horários…</span>';
        res.querySelector('[data-guia-mais]').href = raiz + 'agendar/?procedimento=' + o.avaliacao;
        var p = CG.procedimentos.filter(function (x) { return x.id === o.avaliacao; })[0];
        H.buscar(p.id, p.min, 14).then(function (r) {
          var lista = [];
          Object.keys(r.datas).sort().forEach(function (d) { r.datas[d].forEach(function (h) { lista.push([d, h]); }); });
          // um ou dois horários por dia, para mostrar variedade
          var porDia = {}, escolha = [];
          lista.forEach(function (x) { porDia[x[0]] = porDia[x[0]] || []; if (porDia[x[0]].length < 2 && escolha.length < 6) { porDia[x[0]].push(x); escolha.push(x); } });
          dest.innerHTML = escolha.length ? escolha.map(function (x) {
            return '<a href="' + raiz + 'agendar/?procedimento=' + o.avaliacao + '&data=' + x[0] + '&hora=' + x[1] + '"><span>' + H.rotuloDia(x[0]) + '</span><small>' + x[1] + '</small></a>';
          }).join('') : '<span class="pequeno">Sem horários livres nos próximos dias. <a href="' + raiz + 'agendar/?procedimento=' + o.avaliacao + '">Entre na lista de espera</a>.</span>';
          res.querySelector('[data-guia-obs]').textContent = r.local ? 'Os horários são confirmados pela Camila.' : '';
          passo(3);
        });
        res.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });
  });
})();
