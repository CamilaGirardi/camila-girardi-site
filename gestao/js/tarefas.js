// Tarefas: lista e quadro (Aberta → Fazendo → Feita), responsável, prazo; quem recebe uma tarefa é avisado por e-mail.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, vista = 'lista', filtro = 'abertas';
  var COLS = [['Aberta', 'A fazer'], ['Fazendo', 'Fazendo'], ['Feita', 'Feita']];

  function tarefas() {
    var eu = (P.sessao() || {}).email;
    return P.lista('tarefas').filter(function (t) {
      if (filtro === 'minhas') return t.responsavel === eu && t.status !== 'Feita';
      if (filtro === 'atrasadas') return t.status !== 'Feita' && t.prazo && t.prazo < P.hoje();
      if (filtro === 'abertas') return t.status !== 'Feita';
      return true;
    }).sort(function (a, b) { return String(a.prazo || '9999').localeCompare(String(b.prazo || '9999')) || String(a.criadoEm).localeCompare(String(b.criadoEm)); });
  }
  function selos(t) {
    var atr = t.prazo && t.prazo < P.hoje() && t.status !== 'Feita';
    return (t.prazo ? '<span class="selo' + (atr ? ' selo--vermelho' : '') + '">' + (atr ? 'Atrasada · ' : '') + P.brCurta(t.prazo) + '</span>' : '') +
      (t.responsavel ? '<span class="selo selo--cinza">' + esc(P.primeiroNome(P.nomeMembro(t.responsavel))) + '</span>' : '') +
      (t.origem && t.origem !== 'painel' ? '<span class="selo">' + esc({ retorno: 'Retorno', indicacao: 'Indicação', lgpd: 'LGPD', pesquisa: 'Pesquisa' }[t.origem] || t.origem) + '</span>' : '');
  }
  function lista() {
    var ts = tarefas();
    return '<div class="cartao"><div class="lista-linhas">' + (ts.length ? ts.map(function (t) {
      return '<div><label class="marcar" style="flex:1 1 220px;min-width:0"><input type="checkbox" data-feita="' + esc(t.id) + '"' + (t.status === 'Feita' ? ' checked' : '') + '><span' + (t.status === 'Feita' ? ' style="text-decoration:line-through"' : '') + '>' + esc(t.titulo) + (t.detalhe ? '<br><span class="suave pequeno">' + esc(t.detalhe) + '</span>' : '') + '</span></label>' +
        selos(t) + '<button class="bt bt--link" data-editar="' + esc(t.id) + '">Editar</button></div>';
    }).join('') : '<p class="vazio">Nenhuma tarefa aqui.</p>') + '</div></div>';
  }
  function quadro() {
    var ts = P.lista('tarefas').filter(function (t) { return filtro === 'minhas' ? t.responsavel === (P.sessao() || {}).email : true; });
    return '<div class="quadro">' + COLS.map(function (c, i) {
      var doCol = ts.filter(function (t) { return (t.status || 'Aberta') === c[0]; }).slice(0, c[0] === 'Feita' ? 20 : 200);
      return '<section class="coluna" aria-label="' + c[1] + '"><h2>' + c[1] + ' <span class="suave">(' + doCol.length + ')</span></h2>' + doCol.map(function (t) {
        return '<div class="tarefa"><b>' + esc(t.titulo) + '</b><div class="acoes">' + selos(t) + '</div><div class="acoes">' +
          (i > 0 ? '<button class="bt bt--contorno bt--pequeno" data-mover="' + esc(t.id) + '" data-para="' + COLS[i - 1][0] + '" aria-label="Voltar para ' + COLS[i - 1][1] + '">‹ ' + COLS[i - 1][1] + '</button>' : '') +
          (i < 2 ? '<button class="bt bt--pequeno" data-mover="' + esc(t.id) + '" data-para="' + COLS[i + 1][0] + '" aria-label="Mover para ' + COLS[i + 1][1] + '">' + COLS[i + 1][1] + ' ›</button>' : '') +
          '<button class="bt bt--link" data-editar="' + esc(t.id) + '">Editar</button></div></div>';
      }).join('') + '</section>';
    }).join('') + '</div>';
  }
  P.editarTarefa = function (t) {
    t = t || {};
    var eq = P.equipe().filter(function (m) { return m.ativo !== 'Não'; });
    var j = P.janela({ titulo: t.id ? 'Editar tarefa' : 'Nova tarefa', html: '<form class="grade-form" novalidate>' +
      '<label class="campo inteiro"><span>O que fazer</span><input name="titulo" required maxlength="160" value="' + esc(t.titulo || '') + '"></label>' +
      '<label class="campo"><span>Prazo</span><input name="prazo" type="date" value="' + esc(t.prazo || '') + '"></label>' +
      (P.admin() && eq.length ? '<label class="campo"><span>Responsável (recebe aviso por e-mail)</span><select name="responsavel"><option value="">—</option>' + eq.map(function (m) { return '<option value="' + esc(m.email) + '"' + (m.email === t.responsavel ? ' selected' : '') + '>' + esc(m.nome) + '</option>'; }).join('') + '</select></label>' : '') +
      '<label class="campo"><span>Situação</span><select name="status">' + COLS.map(function (c) { return '<option value="' + c[0] + '"' + ((t.status || 'Aberta') === c[0] ? ' selected' : '') + '>' + c[1] + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo inteiro"><span>Detalhes</span><textarea name="detalhe" maxlength="1000">' + esc(t.detalhe || '') + '</textarea></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div>' +
      '<div class="botoes inteiro">' + (t.id ? '<button type="button" class="bt bt--link" data-excluir style="margin-right:auto">Excluir</button>' : '') + '<button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Salvar</button></div></form>' });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    var ex = j.el.querySelector('[data-excluir]');
    if (ex) ex.addEventListener('click', function () { j.fechar(); P.comDesfazer('Tarefa excluída.', 'tarefas', [{ antes: t, depois: Object.assign({}, t, { deletedAt: Date.now() }) }]); });
    j.el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var d = P.dadosForm(e.target);
      if (d.titulo.length < 2) { var er = j.el.querySelector('[data-erro]'); er.textContent = 'Escreva a tarefa.'; er.hidden = false; return; }
      if (!P.admin()) d.responsavel = (P.sessao() || {}).email;
      P.salvar('tarefas', Object.assign({}, t, d, t.id ? {} : { origem: 'painel' }));
      j.fechar(); P.aviso(t.id ? 'Tarefa salva.' : 'Tarefa criada' + (d.responsavel && d.responsavel !== (P.sessao() || {}).email ? ' — ' + P.primeiroNome(P.nomeMembro(d.responsavel)) + ' recebe um e-mail.' : '.'));
    });
  };
  function desenhar() {
    area.innerHTML = '<div class="cabeca"><h1>Tarefas</h1><div class="acoes"><button class="bt" data-nova>+ Nova tarefa</button></div></div>' +
      '<div class="cabeca"><div class="filtros" role="group" aria-label="Filtrar">' + [['abertas', 'Abertas'], ['minhas', 'Minhas'], ['atrasadas', 'Atrasadas'], ['todas', 'Todas']].map(function (f) { return '<button type="button" data-filtro="' + f[0] + '" aria-pressed="' + (filtro === f[0]) + '">' + f[1] + '</button>'; }).join('') + '</div>' +
      '<div class="segmentos" role="group" aria-label="Visualização">' + [['lista', 'Lista'], ['quadro', 'Quadro']].map(function (v) { return '<button type="button" data-vista="' + v[0] + '" aria-pressed="' + (vista === v[0]) + '">' + v[1] + '</button>'; }).join('') + '</div></div>' +
      (vista === 'quadro' ? quadro() : lista());
  }
  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-nova')) P.editarTarefa();
      else if (b.hasAttribute('data-editar')) P.editarTarefa(P.item('tarefas', b.getAttribute('data-editar')));
      else if (b.hasAttribute('data-filtro')) { filtro = b.getAttribute('data-filtro'); desenhar(); }
      else if (b.hasAttribute('data-vista')) { vista = b.getAttribute('data-vista'); desenhar(); }
      else if (b.hasAttribute('data-mover')) { var t = P.item('tarefas', b.getAttribute('data-mover')); P.comDesfazer('Tarefa movida.', 'tarefas', [{ antes: t, depois: Object.assign({}, t, { status: b.getAttribute('data-para') }) }]); }
    });
    area.addEventListener('change', function (e) {
      var id = e.target.getAttribute('data-feita'); if (!id) return;
      var t = P.item('tarefas', id);
      P.comDesfazer(e.target.checked ? 'Tarefa concluída.' : 'Tarefa reaberta.', 'tarefas', [{ antes: t, depois: Object.assign({}, t, { status: e.target.checked ? 'Feita' : 'Aberta' }) }]);
    });
  }
  P.registrar('tarefas', {
    titulo: 'Tarefas', parceira: true,
    mostrar: function (el) { area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar(); },
    atualizar: function () { desenhar(); },
  });
})();
