// Site: o que aparece no site e é escolhido pela Camila — biblioteca de conteúdos do Instagram, antes e depois
// (só com autorização escrita da cliente) e os textos (sobre, formação, avaliações). Só a administradora vê.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var ABAS = [['biblioteca', 'Biblioteca'], ['antes-depois', 'Antes e depois'], ['textos', 'Textos do site']];
  var area = null, aba = 'biblioteca', bib = null, gal = null, cfg = null, erro = '', filtroTema = '';
  var MSG = { rede: 'Sem internet: tente de novo quando voltar.', permissao: 'Só a administradora mexe no site.', repetido: 'Este conteúdo já está na biblioteca.', limite: 'Chegou ao limite de itens.' };
  var ROT = { link: 'Link do Instagram', titulo: 'Título', tema: 'Tema', procedimentoId: 'Procedimento', autorizacao: 'Autorização' };

  function procs() { return (P.catalogo().procedimentos || []).filter(function (p) { return p.ativo !== false; }); }
  function nomeProc(id) { var p = procs().filter(function (x) { return x.id === id; })[0]; return p ? p.nome : ''; }
  function opcoesProc(atual, vazio) {
    return (vazio ? '<option value="">' + esc(vazio) + '</option>' : '<option value="">Escolha…</option>') +
      procs().map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === atual ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('');
  }
  function valorCfg(k) { var x = (cfg || []).filter(function (c) { return c.chave === k; })[0]; return x ? x.valor : ''; }
  function msgErro(r) { return MSG[r.erro] || (r.campos ? 'Confira: ' + r.campos.map(function (k) { return ROT[k] || k; }).join(', ') + '.' : 'Não foi possível salvar.'); }
  function marcarCampos(form, r) { P.$$('[aria-invalid]', form).forEach(function (i) { i.removeAttribute('aria-invalid'); }); (r.campos || []).forEach(function (k) { var i = form.querySelector('[name="' + k + '"]'); if (i) i.setAttribute('aria-invalid', 'true'); }); }

  function carregar() {
    erro = '';
    var a = aba;
    var pr = a === 'biblioteca' ? P.chamar('biblioteca') : a === 'antes-depois' ? P.chamar('galeria') : P.chamar('config');
    pr.then(function (r) {
      if (!r.ok) { erro = MSG[r.erro] || 'Não foi possível carregar.'; }
      else if (a === 'biblioteca') bib = r;
      else if (a === 'antes-depois') gal = r.itens;
      else cfg = r.config;
      if (area && area.isConnected && aba === a) desenhar();
    });
  }

  // ------------------------------------------------------------ biblioteca
  function biblioteca() {
    if (!bib) return '<p class="suave">Carregando…</p>';
    var itens = bib.itens.slice().sort(function (a, b) { return String(b.data).localeCompare(String(a.data)); });
    var temas = bib.temas;
    var lista = filtroTema ? itens.filter(function (i) { return i.tema === filtroTema; }) : itens;
    return '<p class="suave">Cole aqui o link de um post ou reel do Instagram, dê um título e um tema. Ele aparece na <a href="../biblioteca/" target="_blank" rel="noopener">Biblioteca do site</a> e na página do procedimento ligado. Só aparece o que você escolher.</p>' +
      '<div class="filtros"><button type="button" class="bt" data-novo-bib>+ Adicionar conteúdo</button>' +
      (temas.length ? '<label class="campo" style="margin:0;flex:0 1 220px"><span class="visually-hidden">Tema</span><select data-filtro-tema><option value="">Todos os temas</option>' + temas.map(function (t) { return '<option' + (t === filtroTema ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label>' : '') + '</div>' +
      '<div class="cartao"><div class="lista-linhas">' + (lista.length ? lista.map(function (i) {
        return '<div><div style="flex:1 1 240px;min-width:0"><b>' + esc(i.titulo) + '</b><div class="pequeno suave">' + P.brCurta(i.data) + (i.resumo ? ' · ' + esc(i.resumo) : '') + '</div></div>' +
          '<span class="selo selo--cinza">' + (i.tipo === 'reel' ? 'Reel' : 'Post') + '</span><span class="selo">' + esc(i.tema) + '</span>' +
          (i.procedimentoId ? '<span class="selo selo--cinza">' + esc(nomeProc(i.procedimentoId) || i.procedimentoId) + '</span>' : '') +
          (i.destaque ? '<span class="selo selo--verde">Destaque</span>' : '') +
          '<a class="bt bt--link" href="' + esc(i.link) + '" target="_blank" rel="noopener">Abrir</a><button type="button" class="bt bt--link" data-editar-bib="' + esc(i.id) + '">Editar</button></div>';
      }).join('') : '<p class="vazio">' + (itens.length ? 'Nada neste tema.' : 'A biblioteca ainda está vazia. Comece pelos posts que mais explicam os procedimentos.') + '</p>') + '</div></div>';
  }
  function editarBib(i) {
    i = i || { destaque: false, data: P.hoje() };
    var temas = (bib && bib.temas || []).slice();
    if (i.tema && temas.indexOf(i.tema) < 0) temas.push(i.tema);
    var j = P.janela({ titulo: i.id ? 'Editar conteúdo' : 'Novo conteúdo da biblioteca', html: '<form class="grade-form" novalidate>' +
      '<label class="campo inteiro"><span>Link do Instagram (post ou reel)</span><input name="link" type="url" inputmode="url" required maxlength="300" placeholder="https://www.instagram.com/reel/…" value="' + esc(i.link || '') + '"></label>' +
      '<p class="pequeno suave inteiro" style="margin:-6px 0 0">No Instagram: no post, toque em ⋯ › Copiar link.</p>' +
      '<label class="campo inteiro"><span>Título (como vai aparecer no site)</span><input name="titulo" required maxlength="90" value="' + esc(i.titulo || '') + '"></label>' +
      '<label class="campo inteiro"><span>Resumo (uma frase, opcional)</span><textarea name="resumo" maxlength="240" rows="2">' + esc(i.resumo || '') + '</textarea></label>' +
      '<label class="campo"><span>Tema</span><select name="tema" required><option value="">Escolha…</option>' + temas.map(function (t) { return '<option' + (t === i.tema ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('') + '</select></label>' +
      '<label class="campo"><span>Procedimento ligado (opcional)</span><select name="procedimentoId">' + opcoesProc(i.procedimentoId, 'Nenhum') + '</select></label>' +
      '<label class="campo"><span>Data do post</span><input name="data" type="date" value="' + esc(i.data || '') + '"></label>' +
      '<label class="marcar" style="align-self:end"><input type="checkbox" name="destaque"' + (i.destaque ? ' checked' : '') + '><span>Destaque (aparece no início do site)</span></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div>' +
      '<div class="botoes inteiro">' + (i.id ? '<button type="button" class="bt bt--link" data-excluir style="margin-right:auto">Tirar do site</button>' : '') + '<button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Salvar</button></div></form>' });
    var form = j.el.querySelector('form'), er = j.el.querySelector('[data-erro]');
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    var ex = j.el.querySelector('[data-excluir]');
    if (ex) ex.addEventListener('click', function () {
      P.confirmar('Tirar do site', 'O conteúdo sai da biblioteca do site (no Instagram ele continua). Continuar?', 'Tirar do site', true).then(function (sim) {
        if (!sim) return;
        P.chamar('apagarBiblioteca', { id: i.id }).then(function (r) {
          if (!r.ok) { P.aviso(msgErro(r), { erro: true }); return; }
          bib.itens = bib.itens.filter(function (x) { return x.id !== i.id; }); j.fechar(); P.aviso('Conteúdo tirado do site.'); desenhar();
        });
      });
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var d = P.dadosForm(form), bt = form.querySelector('[type=submit]');
      d.destaque = form.destaque.checked; if (i.id) d.id = i.id;
      er.hidden = true; bt.disabled = true;
      P.chamar('salvarBiblioteca', { item: d }).then(function (r) {
        bt.disabled = false;
        marcarCampos(form, r);
        if (!r.ok) { er.textContent = msgErro(r); er.hidden = false; return; }
        bib.itens = bib.itens.filter(function (x) { return x.id !== r.item.id; }).concat([r.item]);
        j.fechar(); P.aviso(i.id ? 'Conteúdo atualizado.' : 'Conteúdo publicado na biblioteca do site.'); desenhar();
      });
    });
  }

  // ------------------------------------------------------------ antes e depois
  function antesDepois() {
    var como = '<p class="suave">Só publique com a <strong>autorização de uso de imagem assinada</strong> pela cliente. Para publicar: abra a cliente › Fotos, toque numa foto, escolha “Comparar com” e toque em “Publicar no site”. O site recebe uma cópia; a foto original continua privada.</p>';
    if (!gal) return como + '<p class="suave">Carregando…</p>';
    return como + '<div class="grade-cartoes">' + (gal.length ? gal.map(function (g) {
      var c = P.item('clientes', g.clienteId);
      return '<div class="cartao"><div class="comparar"><figure><img src="' + esc(g.antes) + '" alt="Antes" loading="lazy"><figcaption class="pequeno suave">Antes</figcaption></figure><figure><img src="' + esc(g.depois) + '" alt="Depois" loading="lazy"><figcaption class="pequeno suave">Depois</figcaption></figure></div>' +
        '<p style="margin:8px 0 2px"><b>' + esc(nomeProc(g.procedimentoId) || g.procedimentoId) + '</b>' + (g.legenda ? ' · ' + esc(g.legenda) : '') + '</p>' +
        '<p class="pequeno suave" style="margin:0">' + (c ? '<a href="#clientes/' + esc(c.id) + '/fotos">' + esc(c.nome) + '</a> · ' : '') + esc(g.autorizacao) + '</p>' +
        '<div class="botoes"><button type="button" class="bt bt--link" data-despublicar="' + esc(g.id) + '">Tirar do site</button></div></div>';
    }).join('') : '<p class="vazio">Nenhuma foto publicada no site.</p>') + '</div>';
  }
  P.publicarAntesDepois = function (fotoA, fotoB, aoPublicar) {
    var j = P.janela({ titulo: 'Publicar antes e depois no site', html: '<form class="grade-form" novalidate>' +
      '<p class="inteiro suave" style="margin:0">O site mostra só as duas fotos, o procedimento e a legenda: nunca o nome da cliente. A foto mais antiga fica como “antes”.</p>' +
      '<label class="campo inteiro"><span>Procedimento</span><select name="procedimentoId" required>' + opcoesProc('') + '</select></label>' +
      '<label class="campo inteiro"><span>Legenda (opcional)</span><input name="legenda" maxlength="120" placeholder="Ex.: depois de 3 sessões"></label>' +
      '<label class="campo inteiro"><span>Autorização (qual documento e quando)</span><input name="autorizacao" required maxlength="120" placeholder="Ex.: termo de uso de imagem assinado em ' + P.br(P.hoje()) + '"></label>' +
      '<label class="marcar inteiro"><input type="checkbox" name="autorizada" required><span>A cliente assinou a autorização de uso de imagem para divulgação no site.</span></label>' +
      '<div class="erro-form inteiro" data-erro hidden></div>' +
      '<div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Publicar no site</button></div></form>' });
    var form = j.el.querySelector('form'), er = j.el.querySelector('[data-erro]');
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      er.hidden = true;
      if (!form.autorizada.checked) { form.autorizada.setAttribute('aria-invalid', 'true'); er.textContent = 'Só dá para publicar com a autorização assinada pela cliente.'; er.hidden = false; return; }
      var d = P.dadosForm(form), bt = form.querySelector('[type=submit]');
      bt.disabled = true;
      P.chamar('publicarGaleria', { antes: fotoA, depois: fotoB, procedimentoId: d.procedimentoId, legenda: d.legenda, autorizacao: d.autorizacao, autorizada: true }).then(function (r) {
        bt.disabled = false;
        marcarCampos(form, r);
        if (!r.ok) { er.textContent = r.erro === 'repetido' ? 'Estas duas fotos já estão no site.' : r.erro === 'fotos' ? 'Escolha duas fotos diferentes da mesma cliente.' : msgErro(r); er.hidden = false; return; }
        if (gal) gal.unshift(r.item);
        j.fechar(); P.aviso('Publicado no site (antes e depois).');
        if (aoPublicar) aoPublicar(r.item);
      });
    });
  };

  // ------------------------------------------------------------ textos
  function depoimentos() { try { var d = JSON.parse(valorCfg('depoimentos') || '[]'); return Array.isArray(d) ? d : []; } catch (e) { return []; } }
  function linhaDep(d, n) {
    return '<fieldset class="cartao" data-dep style="margin:0 0 10px;padding:12px"><legend class="pequeno suave">Avaliação ' + n + '</legend>' +
      '<label class="campo"><span>O que a cliente escreveu</span><textarea data-dep-texto maxlength="600" rows="3">' + esc(d.texto || '') + '</textarea></label>' +
      '<div class="filtros" style="margin:0"><label class="campo" style="flex:1 1 200px;margin:0"><span>Nome como aparece (ex.: Ana P.)</span><input data-dep-nome maxlength="60" value="' + esc(d.nome || '') + '"></label>' +
      '<button type="button" class="bt bt--link" data-tirar-dep>Tirar</button></div></fieldset>';
  }
  function textos() {
    if (!cfg) return '<p class="suave">Carregando…</p>';
    var deps = depoimentos();
    return '<form class="cartao" data-form-textos novalidate><h2>Sobre a Camila</h2>' +
      '<p class="pequeno suave">Aparece no início do site e na página “Sobre”. Enquanto estiver vazio, o site mostra um espaço reservado.</p>' +
      '<label class="campo"><span>Apresentação (formação, experiência, o seu jeito de cuidar)</span><textarea name="sobreTexto" maxlength="3000" rows="7">' + esc(valorCfg('sobreTexto')) + '</textarea></label>' +
      '<label class="campo"><span>Formação e cursos (um por linha)</span><textarea name="sobreFormacao" maxlength="3000" rows="5" placeholder="Enfermagem — Universidade, ano&#10;Pós-graduação em Estética Avançada — Instituição, ano">' + esc(valorCfg('sobreFormacao')) + '</textarea></label>' +
      '<h2 style="margin-top:20px">Avaliações das clientes</h2>' +
      '<p class="pequeno suave">Copie avaliações reais (do Google ou do WhatsApp) <strong>com a autorização da cliente</strong>. Use só o primeiro nome e a inicial. Até 8.</p>' +
      '<div data-deps>' + deps.map(function (d, i) { return linhaDep(d, i + 1); }).join('') + '</div>' +
      '<p><button type="button" class="bt bt--contorno bt--pequeno" data-mais-dep' + (deps.length >= 8 ? ' disabled' : '') + '>+ Adicionar avaliação</button></p>' +
      '<label class="marcar"><input type="checkbox" name="depAutorizados"><span>As avaliações são reais e as clientes autorizaram a publicação.</span></label>' +
      '<h2 style="margin-top:20px">Temas da biblioteca</h2>' +
      '<label class="campo"><span>Temas (separados por vírgula)</span><input name="temasBiblioteca" maxlength="1000" value="' + esc(valorCfg('temasBiblioteca')) + '"></label>' +
      '<div class="erro-form" data-erro hidden></div><div class="botoes"><button class="bt" type="submit">Salvar</button></div></form>';
  }
  function salvarTextos(form) {
    var er = form.querySelector('[data-erro]'), v = {};
    er.hidden = true;
    var deps = P.$$('[data-dep]', form).map(function (f) { return { texto: f.querySelector('[data-dep-texto]').value.trim(), nome: f.querySelector('[data-dep-nome]').value.trim() }; })
      .filter(function (d) { return d.texto; });
    if (deps.some(function (d) { return !d.nome; })) { er.textContent = 'Coloque o nome em cada avaliação (ex.: Ana P.).'; er.hidden = false; return; }
    var depTxt = deps.length ? JSON.stringify(deps) : '';
    if (depTxt !== valorCfg('depoimentos')) {
      if (deps.length && !form.depAutorizados.checked) { form.depAutorizados.setAttribute('aria-invalid', 'true'); er.textContent = 'Confirme que as avaliações são reais e autorizadas.'; er.hidden = false; return; }
      v.depoimentos = depTxt;
    }
    ['sobreTexto', 'sobreFormacao', 'temasBiblioteca'].forEach(function (k) { var x = form[k].value.trim(); if (x !== valorCfg(k)) v[k] = x; });
    if (!Object.keys(v).length) { P.aviso('Nada mudou.'); return; }
    var bt = form.querySelector('[type=submit]'); bt.disabled = true;
    P.chamar('salvarConfig', { valores: v }).then(function (r) {
      bt.disabled = false;
      if (r.ok || (r.salvos && r.salvos.length)) (cfg || []).forEach(function (c) { if (c.chave in v && (!r.campos || r.campos.indexOf(c.chave) < 0)) c.valor = v[c.chave]; });
      if (r.ok) { P.aviso('Textos do site salvos. Aparecem no site em até 10 minutos.'); if (v.temasBiblioteca != null) bib = null; desenhar(); return; }
      er.textContent = r.erro === 'rede' ? MSG.rede : 'Confira: ' + (r.campos || []).map(function (k) { return { depoimentos: 'Avaliações', sobreTexto: 'Apresentação', sobreFormacao: 'Formação', temasBiblioteca: 'Temas' }[k] || k; }).join(', ') + '.';
      er.hidden = false;
    });
  }

  function desenhar() {
    if (!area) return;
    var corpo = erro ? '<p class="aviso">' + esc(erro) + '</p>' : aba === 'biblioteca' ? biblioteca() : aba === 'antes-depois' ? antesDepois() : textos();
    area.innerHTML = '<div class="cabeca"><h1>Site</h1><a class="bt bt--contorno bt--pequeno" href="../" target="_blank" rel="noopener">Ver o site</a></div>' +
      '<div class="abas" role="tablist" aria-label="Partes">' + ABAS.map(function (a) { return '<button type="button" role="tab" data-aba="' + a[0] + '" aria-selected="' + (aba === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' + corpo;
  }
  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-aba')) {
        aba = b.getAttribute('data-aba'); erro = ''; history.replaceState(null, '', '#site/' + aba); desenhar(); area.querySelector('[data-aba="' + aba + '"]').focus();
        if ((aba === 'biblioteca' && !bib) || (aba === 'antes-depois' && !gal) || (aba === 'textos' && !cfg)) carregar();
      } else if (b.hasAttribute('data-novo-bib')) editarBib();
      else if (b.hasAttribute('data-editar-bib')) editarBib(bib.itens.filter(function (x) { return x.id === b.getAttribute('data-editar-bib'); })[0]);
      else if (b.hasAttribute('data-despublicar')) {
        var id = b.getAttribute('data-despublicar');
        P.confirmar('Tirar do site', 'As duas fotos saem do site e a cópia pública vai para a lixeira. As originais continuam na ficha da cliente.', 'Tirar do site', true).then(function (sim) {
          if (!sim) return;
          P.chamar('despublicarGaleria', { id: id }).then(function (r) {
            if (!r.ok) { P.aviso(msgErro(r), { erro: true }); return; }
            gal = gal.filter(function (x) { return x.id !== id; }); P.aviso('Fotos tiradas do site.'); desenhar();
          });
        });
      } else if (b.hasAttribute('data-mais-dep')) {
        var box = area.querySelector('[data-deps]'), n = box.querySelectorAll('[data-dep]').length;
        if (n >= 8) return;
        box.insertAdjacentHTML('beforeend', linhaDep({}, n + 1)); box.lastChild.querySelector('textarea').focus();
        if (n + 1 >= 8) b.disabled = true;
      } else if (b.hasAttribute('data-tirar-dep')) { b.closest('[data-dep]').remove(); var mais = area.querySelector('[data-mais-dep]'); if (mais) mais.disabled = false; }
    });
    area.addEventListener('change', function (e) { if (e.target.hasAttribute('data-filtro-tema')) { filtroTema = e.target.value; desenhar(); } });
    area.addEventListener('submit', function (e) { e.preventDefault(); if (e.target.hasAttribute('data-form-textos')) salvarTextos(e.target); });
  }
  P.registrar('site', {
    titulo: 'Site',
    mostrar: function (el, args) {
      if (ABAS.some(function (a) { return a[0] === args[0]; })) aba = args[0];
      bib = null; gal = null; cfg = null; erro = '';
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar(); carregar();
    },
  });
})();
