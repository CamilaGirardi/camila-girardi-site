// Site: o que aparece no site e é escolhido pela Camila — biblioteca de conteúdos do Instagram, antes e depois
// (só com autorização escrita da cliente) e os textos (sobre, formação, avaliações). Só a administradora vê.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var ABAS = [['biblioteca', 'Biblioteca'], ['antes-depois', 'Antes e depois'], ['textos', 'Textos do site']];
  var area = null, aba = 'biblioteca', bib = null, gal = null, cfg = null, erro = '', filtroTema = '';
  var MSG = { rede: 'Sem internet: tente de novo quando voltar.', permissao: 'Só a administradora mexe no site.', repetido: 'Este conteúdo já está na biblioteca.', limite: 'Chegou ao limite de itens.' };
  var ROT = { capa: 'Capa (use uma foto JPG ou PNG)', link: 'Link do Instagram', titulo: 'Título', tema: 'Tema', procedimentoId: 'Procedimento', autorizacao: 'Autorização' };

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
    if (a === 'textos') P.chamar('sugestoesDepoimento').then(function (r) { sugs = r.ok ? r.sugestoes : []; if (area && area.isConnected && aba === 'textos' && cfg) { var box = area.querySelector('[data-sugestoes]'); if (box) box.outerHTML = blocoSugestoes(); } });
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
        return '<div>' + (i.capa ? '<img class="bib-miniatura" src="' + esc(i.capa) + '" alt="" width="44" height="55" loading="lazy">' : '<span class="bib-miniatura bib-miniatura--vazia" title="Sem capa"></span>') + '<div style="flex:1 1 200px;min-width:0"><b>' + esc(i.titulo) + '</b><div class="pequeno suave">' + P.brCurta(i.data) + (i.resumo ? ' · ' + esc(i.resumo) : '') + '</div></div>' +
          '<span class="selo selo--cinza">' + (i.tipo === 'reel' ? 'Reel' : 'Post') + '</span><span class="selo">' + esc(i.tema) + '</span>' +
          (i.procedimentoId ? '<span class="selo selo--cinza">' + esc(nomeProc(i.procedimentoId) || i.procedimentoId) + '</span>' : '') +
          (i.destaque ? '<span class="selo selo--verde">Destaque</span>' : '') +
          '<a class="bt bt--link" href="' + esc(i.link) + '" target="_blank" rel="noopener">Abrir</a><button type="button" class="bt bt--link" data-editar-bib="' + esc(i.id) + '">Editar</button></div>';
      }).join('') : '<p class="vazio">' + (itens.length ? 'Nada neste tema.' : 'A biblioteca ainda está vazia. Comece pelos posts que mais explicam os procedimentos.') + '</p>') + '</div></div>';
  }
  // reduz a imagem escolhida para no máximo `lado` px (JPEG), para a capa ficar leve no site
  function reduzirImagem(arquivo, lado) {
    return new Promise(function (ok, falha) {
      var url = URL.createObjectURL(arquivo), img = new Image();
      img.onload = function () {
        var k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight)), cv = document.createElement('canvas');
        cv.width = Math.round(img.naturalWidth * k); cv.height = Math.round(img.naturalHeight * k);
        cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
        var q = 0.82, d = cv.toDataURL('image/jpeg', q);
        while (d.length > 1300000 && q > 0.4) { q -= 0.12; d = cv.toDataURL('image/jpeg', q); }
        ok(d);
      };
      img.onerror = function () { URL.revokeObjectURL(url); falha(); };
      img.src = url;
    });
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
      '<div class="campo inteiro"><span>Capa (a imagem que aparece no site antes de tocar)</span><div class="capa-escolha">' +
      '<img data-capa-previa alt="Prévia da capa" width="96" height="120"' + (i.capa ? ' src="' + esc(i.capa) + '"' : ' hidden') + '>' +
      '<div><label class="bt bt--contorno bt--pequeno"><input type="file" accept="image/*" data-capa-arquivo class="visually-hidden">' + (i.capa ? 'Trocar a capa' : 'Escolher a capa') + '</label>' +
      (i.capa ? ' <button type="button" class="bt bt--link bt--pequeno" data-capa-tirar>Tirar a capa</button>' : '') +
      '<p class="pequeno suave" style="margin:6px 0 0">Use um print da capa do vídeo ou a foto do post. Sem capa, aparece o desenho da marca.</p></div></div></div>' +
      '<div class="erro-form inteiro" data-erro hidden></div>' +
      '<div class="botoes inteiro">' + (i.id ? '<button type="button" class="bt bt--link" data-excluir style="margin-right:auto">Tirar do site</button>' : '') + '<button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Salvar</button></div></form>' });
    var form = j.el.querySelector('form'), er = j.el.querySelector('[data-erro]'), capaDados = '', tirarCapa = false;
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    var previa = j.el.querySelector('[data-capa-previa]');
    j.el.querySelector('[data-capa-arquivo]').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0]; if (!f) return;
      reduzirImagem(f, 900).then(function (d) { capaDados = d; tirarCapa = false; previa.src = d; previa.hidden = false; }, function () { P.aviso('Não consegui abrir essa imagem. Tente outra.', { erro: true }); });
    });
    var tc = j.el.querySelector('[data-capa-tirar]');
    if (tc) tc.addEventListener('click', function () { capaDados = ''; tirarCapa = true; previa.hidden = true; tc.hidden = true; });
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
      if (capaDados) d.capaDados = capaDados; else if (tirarCapa) d.tirarCapa = true;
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
  // avaliações que chegaram pela pesquisa de satisfação (nota 9 ou 10, com autorização da cliente)
  var sugs = [];
  function blocoSugestoes() {
    if (!sugs.length) return '<div data-sugestoes></div>';
    return '<div data-sugestoes class="caixa caixa--info" style="margin:0 0 14px"><b>Sugestões da pesquisa de satisfação</b>' +
      '<p class="pequeno" style="margin:4px 0 8px">Clientes que deram nota 9 ou 10 e autorizaram publicar o comentário. Escolha as que quer no site.</p>' +
      sugs.map(function (x) {
        return '<div class="sugestao" data-sugestao="' + esc(x.id) + '"><p style="margin:0">“' + esc(x.texto) + '”</p><p class="pequeno suave" style="margin:2px 0 6px">' + esc(x.nome) + ' · nota ' + x.nota + ' · ' + P.brCurta(x.quando) + '</p>' +
          '<div class="botoes" style="margin:0 0 10px"><button type="button" class="bt bt--pequeno" data-usar-sugestao="' + esc(x.id) + '">Usar no site</button><button type="button" class="bt bt--link bt--pequeno" data-dispensar-sugestao="' + esc(x.id) + '">Dispensar</button></div></div>';
      }).join('') + '</div>';
  }
  function depoimentos() { try { var d = JSON.parse(valorCfg('depoimentos') || '[]'); return Array.isArray(d) ? d : []; } catch (e) { return []; } }
  function linhaDep(d, n) {
    return '<fieldset class="cartao" data-dep style="margin:0 0 10px;padding:12px"><legend class="pequeno suave">Avaliação ' + n + '</legend>' +
      '<label class="campo"><span>O que a cliente escreveu</span><textarea data-dep-texto maxlength="600" rows="3">' + esc(d.texto || '') + '</textarea></label>' +
      '<div class="filtros" style="margin:0"><label class="campo" style="flex:1 1 200px;margin:0"><span>Nome como aparece (ex.: Ana P.)</span><input data-dep-nome maxlength="60" value="' + esc(d.nome || '') + '"></label>' +
      '<button type="button" class="bt bt--link" data-tirar-dep>Tirar</button></div></fieldset>';
  }
  // ---- Seus dados: a Camila preenche só os dados e o site completa as frases prontas
  var dadosProc = null, procSel = '';
  function dadosSite() { try { var o = JSON.parse(valorCfg('dadosSite') || '{}'); return o && typeof o === 'object' && !Array.isArray(o) ? o : {}; } catch (e) { return {}; } }
  function paginasProc() {
    var vistos = {}, l = [];
    ((window.CG && CG.procedimentos) || []).forEach(function (p) { if (!vistos[p.slug] && !/^avaliacao|^retorno/.test(p.slug)) { vistos[p.slug] = 1; l.push({ slug: p.slug, nome: String(p.nome).split(' — ')[0] }); } });
    return l;
  }
  function linhasTxt(t) { return String(t || '').split('\n').map(function (x) { return x.replace(/^[-•\s]+/, '').trim(); }).filter(function (x) { return x; }); }
  function juntarE(l) { return l.length < 2 ? (l[0] || '') : l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1]; }
  // mesma montagem do site (assets/js/vitrine.js)
  function previaSobre(d) {
    var p1 = 'A Camila Girardi é enfermeira esteta, registrada no ' + ((window.CG && CG.conselho) || 'COREN-PR') + (d.graduacao ? ', formada em ' + d.graduacao : '') +
      (d.anos ? ', e atua na estética há ' + d.anos + (d.anos === '1' ? ' ano' : ' anos') : '') + '. Atende em Cascavel, sempre com hora marcada' + (d.atendidas ? ', e já acompanhou mais de ' + d.atendidas + ' clientes' : '') + '.';
    var esp = linhasTxt(d.especializacoes), foco = String(d.foco || '').trim();
    var p2 = (esp.length ? 'Tem especialização em ' + juntarE(esp) + '. ' : '') + (foco ? 'O foco do trabalho dela é ' + foco.charAt(0).toLowerCase() + foco.slice(1) + (/[.!?…]$/.test(foco) ? '' : '.') : 'O trabalho dela une o conhecimento da enfermagem ao cuidado estético: cada atendimento começa por uma conversa para entender a sua pele, a sua rotina e o que você espera.');
    var p3 = d.motivo ? 'Nas palavras dela: “' + String(d.motivo).replace(/[“”"]/g, '') + '”' : 'O compromisso é indicar só o que faz sentido para você, com segurança, técnica e respeito à sua naturalidade.';
    return [p1, p2, p3];
  }
  function campo(nome, rotulo, valor, extra) { return '<label class="campo"><span>' + rotulo + '</span><input name="' + nome + '" value="' + esc(valor || '') + '"' + (extra || '') + '></label>'; }
  function area_(nome, rotulo, valor, ph) { return '<label class="campo"><span>' + rotulo + '</span><textarea name="' + nome + '" rows="3" maxlength="800" placeholder="' + esc(ph || '') + '">' + esc(valor || '') + '</textarea></label>'; }
  function camposProc() {
    var x = (dadosProc || {})[procSel] || {};
    return procSel ? '<div class="grade-form" data-proc-campos>' +
      campo('pSessoes', 'Número de sessões', x.sessoes, ' maxlength="80" placeholder="Ex.: 3 a 4 sessões"') +
      campo('pIntervalo', 'Intervalo entre as sessões', x.intervalo, ' maxlength="80" placeholder="Ex.: 30 dias"') +
      '<label class="campo inteiro"><span>Volta à rotina</span><input name="pRotina" value="' + esc(x.rotina || '') + '" maxlength="240" placeholder="Ex.: No mesmo dia, evitando sol e academia por 48 horas."></label></div>' : '';
  }
  function resumoProcs() {
    var l = paginasProc().filter(function (p) { return (dadosProc || {})[p.slug]; });
    return l.length ? '<p class="pequeno suave" data-procs-preenchidos>Já preenchidos: ' + l.map(function (p) { return esc(p.nome); }).join(', ') + '.</p>' : '<p class="pequeno suave" data-procs-preenchidos>Nenhum procedimento preenchido ainda: o site mostra “definido na avaliação”.</p>';
  }
  function formDados() {
    var d = dadosSite(), pg = d.pagamento || {};
    if (!dadosProc) dadosProc = JSON.parse(JSON.stringify(d.proc || {}));
    var marca = function (k, t) { return '<label class="marcar"><input type="checkbox" name="pg-' + k + '"' + (pg[k] ? ' checked' : '') + '><span>' + t + '</span></label>'; };
    return '<form class="cartao" data-form-dados novalidate><h2>Seus dados</h2>' +
      '<p class="pequeno suave">Os textos do site já estão prontos. Preencha só os seus dados: o site completa as frases sozinho. O que ficar vazio não aparece.</p>' +
      '<h3 class="sub">Sobre você</h3><div class="grade-form">' +
      campo('anos', 'Anos de experiência na estética', d.anos, ' inputmode="numeric" maxlength="2" placeholder="Ex.: 8"') +
      campo('atendidas', 'Clientes já atendidas (aproximado)', d.atendidas, ' maxlength="20" placeholder="Ex.: 2.000"') +
      campo('graduacao', 'Graduação', d.graduacao, ' maxlength="160" placeholder="Ex.: Enfermagem pela Unioeste"') +
      '</div>' +
      area_('especializacoes', 'Especializações e cursos (um por linha)', d.especializacoes, 'Ex.: Estética Avançada\nHarmonização Orofacial') +
      campo('foco', 'Foco do seu trabalho', d.foco, ' maxlength="240" placeholder="Ex.: resultados naturais, que respeitam os traços de cada mulher"') +
      area_('motivo', 'Uma frase sua (por que você faz o que faz)', d.motivo, 'Ex.: Gosto de ver a cliente se reconhecendo no espelho, só que mais descansada.') +
      '<details class="previa" data-previa-sobre' + (valorCfg('sobreTexto') ? '' : ' open') + '><summary>Como a apresentação fica no site</summary>' +
      (valorCfg('sobreTexto') ? '<p class="pequeno suave">Você escreveu uma apresentação própria (logo abaixo): ela é a que aparece. Apague-a para usar a montada com os seus dados.</p>' : '') +
      '<div data-previa-texto>' + previaSobre(d).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('') + '</div></details>' +
      '<h3 class="sub">Primeira visita</h3>' +
      campo('estacionamento', 'Estacionamento', d.estacionamento, ' maxlength="240" placeholder="Ex.: vagas gratuitas em frente ao prédio"') +
      area_('levar', 'Outros itens para trazer (um por linha)', d.levar, 'Ex.: Óculos de sol, para depois do procedimento') +
      '<h3 class="sub">Formas de pagamento</h3><div class="linha-acoes" style="flex-wrap:wrap;gap:6px 18px">' + marca('pix', 'Pix') + marca('debito', 'Cartão de débito') + marca('credito', 'Cartão de crédito') + marca('dinheiro', 'Dinheiro') + '</div>' +
      campo('parcelas', 'Parcela no cartão em até (vezes)', pg.parcelas, ' inputmode="numeric" maxlength="2" placeholder="Ex.: 3"') +
      '<h3 class="sub">Atrasos e faltas</h3><div class="grade-form">' +
      campo('toleranciaMin', 'Tolerância de atraso (minutos)', d.toleranciaMin, ' inputmode="numeric" maxlength="2" placeholder="Ex.: 15"') +
      '<label class="campo"><span>Falta sem aviso: o sinal…</span><select name="sinal"><option value=""' + (d.sinal !== 'credito' ? ' selected' : '') + '>não é devolvido</option><option value="credito"' + (d.sinal === 'credito' ? ' selected' : '') + '>vira crédito para outro horário</option></select></label></div>' +
      '<p class="pequeno suave">O prazo para remarcar sem custo (' + esc(valorCfg('prazoRemarcarHoras') || '24') + ' horas) vem de Configurações.</p>' +
      '<h3 class="sub">Por procedimento</h3><p class="pequeno suave">Sessões, intervalo e volta à rotina aparecem na página de cada procedimento.</p>' +
      '<label class="campo"><span>Procedimento</span><select name="procSel" data-proc-sel><option value="">Escolha…</option>' + paginasProc().map(function (p) { return '<option value="' + esc(p.slug) + '"' + (p.slug === procSel ? ' selected' : '') + '>' + esc(p.nome) + '</option>'; }).join('') + '</select></label>' +
      '<div data-proc-area>' + camposProc() + '</div>' + resumoProcs() +
      '<div class="erro-form" data-erro hidden></div><div class="botoes"><button class="bt" type="submit">Salvar meus dados</button></div></form>';
  }
  function guardarProc(form) {
    if (!procSel || !form.pSessoes) return;
    var x = { sessoes: form.pSessoes.value.trim(), intervalo: form.pIntervalo.value.trim(), rotina: form.pRotina.value.trim() };
    Object.keys(x).forEach(function (k) { if (!x[k]) delete x[k]; });
    if (Object.keys(x).length) dadosProc[procSel] = x; else delete dadosProc[procSel];
  }
  function lerDados(form) {
    guardarProc(form);
    var d = {};
    ['anos', 'atendidas', 'graduacao', 'especializacoes', 'foco', 'motivo', 'estacionamento', 'levar', 'toleranciaMin'].forEach(function (k) { var v = form[k].value.trim(); if (v) d[k] = v; });
    if (form.sinal.value) d.sinal = form.sinal.value;
    var pg = {};
    ['pix', 'debito', 'credito', 'dinheiro'].forEach(function (k) { if (form['pg-' + k].checked) pg[k] = true; });
    if (form.parcelas.value.trim()) pg.parcelas = form.parcelas.value.trim();
    if (Object.keys(pg).length) d.pagamento = pg;
    if (Object.keys(dadosProc || {}).length) d.proc = dadosProc;
    return d;
  }
  function salvarDados(form) {
    var er = form.querySelector('[data-erro]'); er.hidden = true;
    P.$$('[aria-invalid]', form).forEach(function (i) { i.removeAttribute('aria-invalid'); });
    var d = lerDados(form), ruim = ['anos', 'toleranciaMin'].filter(function (k) { return d[k] && !/^\d{1,2}$/.test(d[k]); });
    if (d.pagamento && d.pagamento.parcelas && !/^\d{1,2}$/.test(d.pagamento.parcelas)) ruim.push('parcelas');
    if (ruim.length) { ruim.forEach(function (k) { form[k].setAttribute('aria-invalid', 'true'); }); er.textContent = 'Use só números em: ' + ruim.map(function (k) { return { anos: 'anos de experiência', toleranciaMin: 'tolerância', parcelas: 'parcelas' }[k]; }).join(', ') + '.'; er.hidden = false; form[ruim[0]].focus(); return; }
    var txt = Object.keys(d).length ? JSON.stringify(d) : '';
    if (txt === (valorCfg('dadosSite') ? JSON.stringify(dadosSite()) : '')) { P.aviso('Nada mudou.'); return; }
    var bt = form.querySelector('[type=submit]'); bt.disabled = true;
    P.chamar('salvarConfig', { valores: { dadosSite: txt } }).then(function (r) {
      bt.disabled = false;
      if (r.ok) {
        (cfg || []).forEach(function (c) { if (c.chave === 'dadosSite') c.valor = txt; });
        if (!(cfg || []).some(function (c) { return c.chave === 'dadosSite'; })) cfg.push({ chave: 'dadosSite', valor: txt });
        P.aviso('Seus dados foram salvos. Aparecem no site em até 10 minutos.'); return;
      }
      er.textContent = r.erro === 'rede' ? MSG.rede : 'Não foi possível salvar: confira os campos.'; er.hidden = false;
    });
  }

  function textos() {
    if (!cfg) return '<p class="suave">Carregando…</p>';
    return formDados() + formTextos();
  }
  function formTextos() {
    var deps = depoimentos();
    return '<form class="cartao" data-form-textos novalidate><h2>Sobre a Camila</h2>' +
      '<p class="pequeno suave">Opcional. Se quiser escrever a sua apresentação do seu jeito, use o campo abaixo: ela substitui a apresentação montada com os seus dados. Vazio: vale a montada.</p>' +
      '<label class="campo"><span>Apresentação escrita por você (opcional)</span><textarea name="sobreTexto" maxlength="3000" rows="7">' + esc(valorCfg('sobreTexto')) + '</textarea></label>' +
      '<label class="campo"><span>Formação e cursos (um por linha; vazio: usa a graduação e as especializações acima)</span><textarea name="sobreFormacao" maxlength="3000" rows="5" placeholder="Enfermagem — Universidade, ano&#10;Pós-graduação em Estética Avançada — Instituição, ano">' + esc(valorCfg('sobreFormacao')) + '</textarea></label>' +
      '<h2 style="margin-top:20px">Avaliações das clientes</h2>' + blocoSugestoes() +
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
      } else if (b.hasAttribute('data-usar-sugestao') || b.hasAttribute('data-dispensar-sugestao')) {
        var usar = b.hasAttribute('data-usar-sugestao'), sid = b.getAttribute(usar ? 'data-usar-sugestao' : 'data-dispensar-sugestao'), sg = sugs.filter(function (x) { return x.id === sid; })[0];
        if (!sg) return;
        var caixaDeps = area.querySelector('[data-deps]'), qtd = caixaDeps.querySelectorAll('[data-dep]').length;
        if (usar && qtd >= 8) { P.aviso('Já são 8 avaliações. Tire uma antes de adicionar outra.', { erro: true }); return; }
        P.chamar('dispensarSugestao', { id: sid, publicada: usar }).then(function (r) {
          if (!r.ok) { P.aviso(msgErro(r), { erro: true }); return; }
          sugs = sugs.filter(function (x) { return x.id !== sid; });
          area.querySelector('[data-sugestoes]').outerHTML = blocoSugestoes();
          if (usar) {
            caixaDeps.insertAdjacentHTML('beforeend', linhaDep({ texto: sg.texto, nome: sg.nome }, qtd + 1));
            P.aviso('Avaliação adicionada. Confira e toque em Salvar.');
          } else P.aviso('Sugestão dispensada.');
        });
      } else if (b.hasAttribute('data-tirar-dep')) { b.closest('[data-dep]').remove(); var mais = area.querySelector('[data-mais-dep]'); if (mais) mais.disabled = false; }
    });
    area.addEventListener('change', function (e) {
      if (e.target.hasAttribute('data-filtro-tema')) { filtroTema = e.target.value; desenhar(); }
      else if (e.target.hasAttribute('data-proc-sel')) {
        var f = e.target.form; guardarProc(f); procSel = e.target.value;
        f.querySelector('[data-proc-area]').innerHTML = camposProc();
        f.querySelector('[data-procs-preenchidos]').outerHTML = resumoProcs();
      }
    });
    area.addEventListener('input', function (e) {
      var f = e.target.form; if (!f || !f.hasAttribute('data-form-dados') || !/^(anos|atendidas|graduacao|especializacoes|foco|motivo)$/.test(e.target.name)) return;
      var d = {}; ['anos', 'atendidas', 'graduacao', 'especializacoes', 'foco', 'motivo'].forEach(function (k) { var v = f[k].value.trim(); if (v) d[k] = v; });
      f.querySelector('[data-previa-texto]').innerHTML = previaSobre(d).map(function (x) { return '<p>' + esc(x) + '</p>'; }).join('');
    });
    area.addEventListener('submit', function (e) { e.preventDefault(); if (e.target.hasAttribute('data-form-textos')) salvarTextos(e.target); else if (e.target.hasAttribute('data-form-dados')) salvarDados(e.target); });
  }
  P.registrar('site', {
    titulo: 'Site',
    mostrar: function (el, args) {
      if (ABAS.some(function (a) { return a[0] === args[0]; })) aba = args[0];
      bib = null; gal = null; cfg = null; erro = ''; dadosProc = null; procSel = '';
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar(); carregar();
    },
  });
})();
