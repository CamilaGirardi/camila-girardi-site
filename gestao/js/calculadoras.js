// Calculadoras: valor de pacote, parcelamento (com ou sem repassar a taxa da maquininha) e desconto.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null;
  function num(v) { var n = Number(String(v || '').replace(/\s|R\$/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) ? n : 0; }
  function campo(nome, rotulo, valor, extra) { return '<label class="campo"><span>' + rotulo + '</span><input name="' + nome + '" inputmode="decimal" value="' + esc(valor) + '"' + (extra || '') + '></label>'; }
  function linha(r, v, forte) { return '<div><span style="flex:1">' + r + '</span>' + (forte ? '<b style="font-size:1.15rem">' + v + '</b>' : '<b>' + v + '</b>') + '</div>'; }

  function pacote(f) {
    var preco = num(f.preco.value), n = Math.max(1, Math.round(num(f.sessoes.value))), desc = Math.min(100, num(f.desconto.value));
    var cheio = preco * n, total = Math.round(cheio * (1 - desc / 100) * 100) / 100;
    return linha('Sem desconto (' + n + ' × ' + P.moeda(preco) + ')', P.moeda(cheio)) + linha('Economia da cliente', P.moeda(cheio - total)) +
      linha('Cada sessão sai por', P.moeda(total / n)) + linha('Valor do pacote', P.moeda(total), true);
  }
  function parcelas(f) {
    var v = num(f.valor.value), n = Math.max(1, Math.min(24, Math.round(num(f.parcelas.value)))), taxa = num(f.taxa.value), repassa = f.repassa.checked;
    var cobrar = repassa && taxa > 0 && taxa < 100 ? v / (1 - taxa / 100) : v;
    var recebe = cobrar * (1 - taxa / 100);
    return linha(n + '× de', P.moeda(Math.ceil(cobrar / n * 100) / 100), true) + linha('Total cobrado da cliente', P.moeda(cobrar)) +
      linha('Taxa da maquininha (' + String(taxa).replace('.', ',') + '%)', P.moeda(cobrar - recebe)) + linha('Você recebe', P.moeda(recebe));
  }
  function desconto(f) {
    var preco = num(f.preco.value), pct = num(f.pct.value), final = num(f.final.value), r;
    if (f.final === document.activeElement && preco > 0) { pct = Math.round((1 - final / preco) * 10000) / 100; f.pct.value = String(pct).replace('.', ','); }
    else { final = Math.round(preco * (1 - pct / 100) * 100) / 100; if (preco) f.final.value = String(final.toFixed(2)).replace('.', ','); }
    r = linha('Desconto', String(pct).replace('.', ',') + '% = ' + P.moeda(preco - final)) + linha('Preço final', P.moeda(final), true);
    return r;
  }
  var CALC = { pacote: pacote, parcelas: parcelas, desconto: desconto };
  function desenhar() {
    var ps = P.procedimentos().filter(function (p) { return p.preco > 0; });
    var opP = '<label class="campo"><span>Procedimento (preenche o preço)</span><select data-proc><option value="">—</option>' + ps.map(function (p) { return '<option value="' + p.preco + '">' + esc(p.nome) + ' — ' + P.moeda(p.preco) + '</option>'; }).join('') + '</select></label>';
    area.innerHTML = '<div class="cabeca"><h1>Calculadoras</h1></div><div class="colunas">' +
      '<form class="cartao" data-calc="pacote" novalidate><h2>Valor de pacote</h2><div class="grade-form">' + opP + campo('preco', 'Preço da sessão (R$)', '') + campo('sessoes', 'Número de sessões', '5') + campo('desconto', 'Desconto (%)', '10') +
      '</div><div class="lista-linhas" data-res aria-live="polite"></div></form>' +
      '<form class="cartao" data-calc="parcelas" novalidate><h2>Parcelamento</h2><div class="grade-form">' + campo('valor', 'Valor (R$)', '') + campo('parcelas', 'Parcelas', '3') + campo('taxa', 'Taxa da maquininha (%)', '0') +
      '<label class="marcar"><input type="checkbox" name="repassa"><span>Repassar a taxa para a cliente</span></label></div><div class="lista-linhas" data-res aria-live="polite"></div></form>' +
      '<form class="cartao" data-calc="desconto" novalidate><h2>Desconto</h2><div class="grade-form">' + opP + campo('preco', 'Preço (R$)', '') + campo('pct', 'Desconto (%)', '10') + campo('final', 'Ou o preço final (R$)', '') +
      '</div><div class="lista-linhas" data-res aria-live="polite"></div></form></div>' +
      '<p class="pequeno suave">As contas são só uma ajuda: nada é salvo nem lançado.</p>';
    P.$$('form[data-calc]', area).forEach(calcular);
  }
  function calcular(f) { f.querySelector('[data-res]').innerHTML = CALC[f.getAttribute('data-calc')](f); }
  function ligar() {
    area.addEventListener('submit', function (e) { e.preventDefault(); });
    area.addEventListener('input', function (e) {
      var f = e.target.closest('form[data-calc]'); if (!f) return;
      if (e.target.hasAttribute('data-proc') && e.target.value) f.preco.value = String(Number(e.target.value).toFixed(2)).replace('.', ',');
      calcular(f);
    });
    area.addEventListener('change', function (e) { var f = e.target.closest('form[data-calc]'); if (f) { if (e.target.hasAttribute('data-proc') && e.target.value) f.preco.value = String(Number(e.target.value).toFixed(2)).replace('.', ','); calcular(f); } });
  }
  P.registrar('calculadoras', {
    titulo: 'Calculadoras', parceira: true,
    mostrar: function (el) { area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar(); },
  });
})();
