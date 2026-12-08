// Parceria: extrato de cada profissional parceira por mês — comissão por atendimento, valor fixo mensal, repasses e
// adiantamentos (lançados como saída "Repasse parceira"), o que já foi pago e o saldo. A parceira vê só o extrato dela.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, mes = P.hoje().slice(0, 7), quem = '';
  var CAT = 'Repasse parceira';

  function parceiras() { return P.equipe().filter(function (m) { return m.papel === 'parceira'; }); }
  P.extratoParceira = function (email, m, fixo) {
    var fs = P.lista('financeiro').filter(function (f) { return f.profissional === email; });
    var noMes = function (d) { return d && d.slice(0, 7) === m; };
    var com = fs.filter(function (f) { return f.tipo === 'Entrada' && Number(f.comissao) > 0 && noMes(f.data); }).sort(function (a, b) { return a.data.localeCompare(b.data); });
    var rep = fs.filter(function (f) { return f.tipo === 'Saída' && noMes(f.data); }).sort(function (a, b) { return a.data.localeCompare(b.data); });
    var r = { comissoes: com, repasses: rep, fixo: Number(fixo) || 0 };
    r.totalComissao = Math.round(com.reduce(function (s, f) { return s + Number(f.comissao); }, 0) * 100) / 100;
    r.devido = Math.round((r.totalComissao + r.fixo) * 100) / 100;
    r.pago = Math.round(rep.filter(function (f) { return f.status === 'Pago'; }).reduce(function (s, f) { return s + Number(f.valor); }, 0) * 100) / 100;
    r.pendente = Math.round(rep.filter(function (f) { return f.status !== 'Pago'; }).reduce(function (s, f) { return s + Number(f.valor); }, 0) * 100) / 100;
    r.saldo = Math.round((r.devido - r.pago - r.pendente) * 100) / 100;
    return r;
  };

  function extrato(email, nome, fixo) {
    var x = P.extratoParceira(email, mes, fixo), adm = P.admin();
    var nomeMes = P.MESES[+mes.slice(5) - 1] + ' de ' + mes.slice(0, 4);
    return '<article class="cartao documento"><h2>Extrato de ' + esc(nome) + ' — ' + esc(nomeMes) + '</h2>' +
      '<div class="numeros" style="margin:12px 0">' +
      '<div class="numero"><span>Comissões</span><strong>' + P.moeda(x.totalComissao) + '</strong></div>' +
      (x.fixo ? '<div class="numero"><span>Fixo do mês</span><strong>' + P.moeda(x.fixo) + '</strong></div>' : '') +
      '<div class="numero verde"><span>Já pago</span><strong>' + P.moeda(x.pago) + '</strong></div>' +
      (x.pendente ? '<div class="numero"><span>Repasse marcado, a pagar</span><strong>' + P.moeda(x.pendente) + '</strong></div>' : '') +
      '<div class="numero' + (x.saldo > 0 ? ' vermelho' : '') + '"><span>' + (x.saldo >= 0 ? 'Saldo a repassar' : 'Adiantado a mais') + '</span><strong>' + P.moeda(Math.abs(x.saldo)) + '</strong></div></div>' +
      '<div class="tabela" tabindex="0" role="region" aria-label="Tabela (arraste para o lado)"><table><caption class="visually-hidden">Atendimentos com comissão</caption><thead><tr><th>Data</th><th>Atendimento</th><th>Situação</th><th class="valor">Comissão</th></tr></thead><tbody>' +
      (x.comissoes.length ? x.comissoes.map(function (f) {
        return '<tr><td>' + P.br(f.data) + '</td><td>' + esc(f.descricao) + '</td><td>' + (f.status === 'Pago' ? '<span class="selo selo--verde">Recebido</span>' : '<span class="selo selo--amarelo">A receber da cliente</span>') + '</td><td class="valor">' + P.moeda(f.comissao) + '</td></tr>';
      }).join('') : '<tr><td colspan="4" class="vazio">Nenhum atendimento com comissão neste mês.</td></tr>') + '</tbody></table></div>' +
      '<h3 style="margin:18px 0 6px">Repasses e adiantamentos</h3><div class="lista-linhas">' + (x.repasses.length ? x.repasses.map(function (f) {
        return '<div><span style="flex:1 1 200px;min-width:0">' + P.br(f.data) + ' — ' + esc(f.descricao) + (f.forma ? ' <span class="suave pequeno">(' + esc(f.forma) + ')</span>' : '') + '</span><b>' + P.moeda(f.valor) + '</b>' +
          (f.status === 'Pago' ? '<span class="selo selo--verde">Pago ' + P.brCurta(f.pagoEm || f.data) + '</span>' : '<span class="selo selo--amarelo">A pagar</span>' + (adm ? '<button class="bt bt--verde bt--pequeno nao-imprimir" data-pagar="' + esc(f.id) + '">Marcar como pago</button>' : '')) + '</div>';
      }).join('') : '<p class="vazio">Nenhum repasse neste mês.</p>') + '</div>' +
      '<p class="pequeno suave" style="margin-top:12px">A comissão é calculada em cada atendimento concluído por ela (o % fica no cadastro da equipe).' + (adm ? '' : ' Dúvidas sobre o extrato: fale com a Camila.') + '</p></article>';
  }
  function repasse(m, x) {
    var j = P.janela({ titulo: 'Repasse para ' + P.primeiroNome(m.nome), estreita: true, html: '<form class="grade-form" novalidate>' +
      '<label class="campo"><span>Tipo</span><select name="tipo"><option>Repasse</option><option>Adiantamento</option></select></label>' +
      '<label class="campo"><span>Valor (R$)</span><input name="valor" inputmode="decimal" required value="' + (x.saldo > 0 ? String(x.saldo.toFixed(2)).replace('.', ',') : '') + '"></label>' +
      '<label class="campo"><span>Data</span><input name="data" type="date" value="' + P.hoje() + '"></label>' +
      '<label class="campo"><span>Forma</span><select name="forma"><option>Pix</option><option>Dinheiro</option><option>Transferência</option></select></label>' +
      '<label class="marcar inteiro"><input type="checkbox" name="pago" checked><span>Já pago</span></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div><div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt">Salvar</button></div></form>' });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    j.el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var d = P.dadosForm(e.target), v = Number(String(d.valor).replace(/\./g, '').replace(',', '.'));
      if (!(v > 0) || !d.data) { var er = j.el.querySelector('[data-erro]'); er.textContent = 'Informe valor e data.'; er.hidden = false; return; }
      var pago = !!e.target.pago.checked;
      P.salvar('financeiro', { tipo: 'Saída', categoria: CAT, descricao: d.tipo + ' — ' + m.nome + ' (' + P.MESES[+mes.slice(5) - 1] + ')', valor: v, data: d.data, vencimento: d.data, forma: d.forma,
        status: pago ? 'Pago' : 'Pendente', pagoEm: pago ? d.data : '', profissional: m.email });
      j.fechar(); P.aviso(d.tipo + ' registrado.');
    });
  }
  function desenhar() {
    var adm = P.admin(), s = P.sessao() || {}, ps = parceiras(), m;
    if (adm) { if (!ps.some(function (p) { return p.email === quem; })) quem = ps[0] ? ps[0].email : ''; m = ps.filter(function (p) { return p.email === quem; })[0]; }
    else m = { email: s.email, nome: s.nome, taxaFixa: 0 };
    var nomeMes = P.MESES[+mes.slice(5) - 1] + ' de ' + mes.slice(0, 4);
    area.innerHTML = '<div class="cabeca"><h1>' + (adm ? 'Parceria' : 'Meu extrato') + '</h1><div class="acoes">' +
      '<button class="bt bt--contorno bt--pequeno" data-mes="-1" aria-label="Mês anterior">‹</button><b style="min-width:150px;text-align:center">' + esc(nomeMes) + '</b><button class="bt bt--contorno bt--pequeno" data-mes="1" aria-label="Próximo mês">›</button>' +
      (m ? '<button class="bt bt--contorno" data-imprimir>Imprimir</button>' + (adm ? '<button class="bt" data-repasse>+ Repasse / adiantamento</button>' : '') : '') + '</div></div>' +
      (adm ? (ps.length ? '<div class="filtros nao-imprimir" role="group" aria-label="Parceira">' + ps.map(function (p) { return '<button type="button" data-quem="' + esc(p.email) + '" aria-pressed="' + (p.email === quem) + '">' + esc(p.nome) + (p.ativo === 'Não' ? ' (inativa)' : '') + '</button>'; }).join('') + '</div>' +
        '<p class="pequeno suave nao-imprimir">' + (m ? 'Comissão de ' + (m.comissaoPct || 0) + '% por atendimento' + (m.taxaFixa ? ' + fixo de ' + P.moeda(m.taxaFixa) + ' por mês' : '') + '. Para mudar: Configurações › Equipe.' : '') + '</p>'
        : '<div class="cartao"><p class="vazio">Nenhuma parceira cadastrada. Convide em <a href="#configuracoes/equipe">Configurações › Equipe</a>, com o papel “parceira” e o % de comissão.</p></div>') : '') +
      (m ? extrato(m.email, m.nome, m.taxaFixa) : '');
  }
  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-mes')) { mes = P.somarMeses(mes + '-01', +b.getAttribute('data-mes')).slice(0, 7); desenhar(); }
      else if (b.hasAttribute('data-quem')) { quem = b.getAttribute('data-quem'); desenhar(); }
      else if (b.hasAttribute('data-imprimir')) window.print();
      else if (b.hasAttribute('data-repasse')) { var m = parceiras().filter(function (p) { return p.email === quem; })[0]; if (m) repasse(m, P.extratoParceira(m.email, mes, m.taxaFixa)); }
      else if (b.hasAttribute('data-pagar')) { var f = P.item('financeiro', b.getAttribute('data-pagar')); P.comDesfazer('Repasse marcado como pago.', 'financeiro', [{ antes: f, depois: Object.assign({}, f, { status: 'Pago', pagoEm: P.hoje() }) }]); }
    });
  }
  P.registrar('parceria', {
    titulo: 'Parceria', parceira: true,
    mostrar: function (el) { area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar(); if (P.admin() && !parceiras().length) P.carregarEquipe().then(function () { if (area.isConnected) desenhar(); }); },
    atualizar: function () { desenhar(); },
  });
})();
