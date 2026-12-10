// Núcleo do painel: servidor, dados offline (localStorage), sincronização, rotas, janelas e "Desfazer".
(function () {
  'use strict';
  var CG = window.CG || {};
  var P = window.CGP = { modulos: {}, colecoes: ['clientes', 'agendamentos', 'financeiro', 'tarefas', 'procedimentos', 'estoque', 'movimentos', 'pacotes', 'orcamentos', 'caixa', 'temperaturas', 'limpezas'] };
  var K = { fila: 'cgp-fila', equipe: 'cgp-equipe', sessao: 'cgp-sessao', aparelho: 'cgp-aparelho', dados: 'cgp-dados', pend: 'cgp-pendentes', desde: 'cgp-desde', cat: 'cgp-catalogo', ultima: 'cgp-ultima-sync' };

  // ---------------------------------------------------------------- utilidades
  function ler(k, padrao) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : padrao; } catch (e) { return padrao; } }
  function gravar(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { P.aviso('Sem espaço para guardar os dados neste aparelho.', { erro: true }); } }
  P.ler = ler; P.gravar = gravar;
  P.esc = function (s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); };
  P.moeda = function (n) { return Number(n || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }); };
  P.dois = function (n) { return String(n).padStart(2, '0'); };
  P.iso = function (d) { return d.getFullYear() + '-' + P.dois(d.getMonth() + 1) + '-' + P.dois(d.getDate()); };
  P.hoje = function () { return P.iso(new Date()); };
  P.dataDe = function (s) { var p = String(s).split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); };
  P.somarDias = function (s, n) { var d = P.dataDe(s); d.setDate(d.getDate() + n); return P.iso(d); };
  P.somarMeses = function (s, n) { var d = P.dataDe(s), dia = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); var ult = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(); d.setDate(Math.min(dia, ult)); return P.iso(d); };
  P.br = function (s) { if (!s) return ''; var p = String(s).slice(0, 10).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : s; };
  P.brCurta = function (s) { if (!s) return ''; var p = String(s).slice(0, 10).split('-'); return p[2] + '/' + p[1]; };
  P.SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  P.SEMANA_LONGA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  P.MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  P.paraMin = function (h) { var p = String(h || '0:0').split(':'); return +p[0] * 60 + +p[1]; };
  P.paraHora = function (m) { return P.dois(Math.floor(m / 60)) + ':' + P.dois(m % 60); };
  P.novoId = function (pref) { return pref + Date.now().toString(36).toUpperCase() + Math.random().toString(36).slice(2, 6).toUpperCase(); };
  P.agoraTxt = function () { var d = new Date(); return P.iso(d) + ' ' + P.dois(d.getHours()) + ':' + P.dois(d.getMinutes()); };
  P.primeiroNome = function (n) { return String(n || '').trim().split(/\s+/)[0] || ''; };
  P.iniciais = function (n) { var p = String(n || '?').trim().split(/\s+/); return ((p[0] || '?')[0] + (p.length > 1 ? p[p.length - 1][0] : '')).toUpperCase(); };
  P.soDigitos = function (s) { return String(s || '').replace(/\D/g, ''); };
  P.telefoneBr = function (t) { var d = P.soDigitos(t); if (d.length === 13 && d.indexOf('55') === 0) d = d.slice(2); if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7); if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6); return t || ''; };
  P.whats = function (tel, texto) { var d = P.soDigitos(tel); if (d.length <= 11) d = '55' + d; return 'https://wa.me/' + d + (texto ? '?text=' + encodeURIComponent(texto) : ''); };
  P.normal = function (s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); };
  P.$ = function (sel, raiz) { return (raiz || document).querySelector(sel); };
  P.$$ = function (sel, raiz) { return Array.prototype.slice.call((raiz || document).querySelectorAll(sel)); };

  // ---------------------------------------------------------------- servidor
  P.sessao = function () { return ler(K.sessao, null); };
  P.chamar = function (op, dados) {
    if (!CG.api) return Promise.resolve({ ok: false, erro: 'semServidor' });
    var s = P.sessao(), corpo = Object.assign({ acao: 'painel', op: op, token: s && s.token }, dados || {});
    return fetch(CG.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(corpo) })
      .then(function (r) { return r.json(); })
      .then(function (j) { if (j && j.erro === 'sessao') P.sair(true); return j || { ok: false, erro: 'rede' }; })
      .catch(function () { return { ok: false, erro: 'rede' }; });
  };
  // sair de propósito apaga os dados do aparelho (se nada estiver esperando envio); sessão vencida guarda tudo
  P.sair = function (expirou) {
    if (!expirou && P.pendentes && P.pendentes() && !confirm('Há alterações que ainda não chegaram ao servidor. Sair mesmo assim? Elas serão perdidas.')) return;
    localStorage.removeItem(K.sessao);
    if (!expirou) [K.dados, K.pend, K.desde, K.cat, K.ultima, K.fila, K.equipe].forEach(function (k) { localStorage.removeItem(k); });
    location.href = './' + (expirou ? '?expirou=1' : '?saiu=1');
  };

  // ---------------------------------------------------------------- dados (offline) e sincronização
  var dados = ler(K.dados, {}), pend = ler(K.pend, {});
  P.colecoes.forEach(function (c) { dados[c] = dados[c] || {}; pend[c] = pend[c] || {}; });
  function persistir() { gravar(K.dados, dados); gravar(K.pend, pend); }
  P.lista = function (col) { return Object.keys(dados[col]).map(function (k) { return dados[col][k]; }).filter(function (x) { return !x.deletedAt; }); };
  P.item = function (col, id) { var x = dados[col][id]; return x && !x.deletedAt ? x : null; };
  var fila = ler(K.fila, []);
  P.pendentes = function () { return P.colecoes.reduce(function (n, c) { return n + Object.keys(pend[c]).length; }, 0) + fila.length; };
  // ações que precisam do servidor e podem esperar a internet (ex.: concluir atendimento)
  P.enfileirar = function (op, dados) { fila.push({ chave: P.novoId('Q'), op: op, dados: dados }); gravar(K.fila, fila); P.mudou(); agendarSync(); };
  P.naFila = function (op, id) { return fila.some(function (a) { return a.op === op && a.dados && a.dados.id === id; }); };
  P.papel = function () { var s = P.sessao(); return (s && s.papel) || 'admin'; };
  P.admin = function () { return P.papel() === 'admin'; };
  // grava no aparelho e marca para enviar
  P.salvar = function (col, item, silencioso) {
    item = Object.assign({}, item);
    if (!item.id) item.id = P.novoId({ clientes: 'C', agendamentos: 'A', financeiro: 'F', tarefas: 'T', estoque: 'E', movimentos: 'M', pacotes: 'K', orcamentos: 'O', limpezas: 'L' }[col]);
    if (!item.criadoEm) item.criadoEm = P.agoraTxt();
    item.updatedAt = Math.max(Date.now(), (Number(item.updatedAt) || 0) + 1);
    dados[col][item.id] = item; pend[col][item.id] = item;
    persistir();
    if (!silencioso) P.mudou();
    agendarSync();
    return item;
  };
  P.excluir = function (col, id) { var x = dados[col][id]; if (!x) return null; var antes = Object.assign({}, x); P.salvar(col, Object.assign({}, x, { deletedAt: Date.now() })); return antes; };
  // guarda o que veio do servidor sem marcar para enviar (ex.: resposta das ações)
  P.receber = function (col, item) { if (!item || !item.id) return; var loc = pend[col][item.id]; if (loc && Number(loc.updatedAt) > Number(item.updatedAt || 0)) return; dados[col][item.id] = item; persistir(); P.mudou(); };

  var ouvintes = [];
  P.aoMudar = function (fn) { ouvintes.push(fn); };
  var tMudou = null;
  P.mudou = function () { clearTimeout(tMudou); tMudou = setTimeout(function () { ouvintes.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }, 0); };

  var sincronizando = false, deNovo = false, tSync = null;
  function agendarSync() { clearTimeout(tSync); tSync = setTimeout(P.sincronizar, 700); }
  function status(txt, tipo) { var el = P.$('[data-status]'); if (el) { el.textContent = txt; el.className = 'status' + (tipo ? ' ' + tipo : ''); } }
  function quando(ms) { var d = new Date(ms); return P.dois(d.getHours()) + ':' + P.dois(d.getMinutes()); }
  P.statusSync = function () {
    var n = P.pendentes(), u = ler(K.ultima, 0);
    if (!navigator.onLine) return status('Sem internet · ' + (n ? n + ' alteração(ões) guardada(s) no aparelho' : 'dados do aparelho'), 'offline');
    status(n ? 'Enviando ' + n + ' alteração(ões)…' : (u ? 'Sincronizado às ' + quando(u) : 'Sincronizando…'));
  };
  P.sincronizar = function () {
    if (sincronizando) { deNovo = true; return Promise.resolve(); }
    if (!navigator.onLine || !P.sessao()) { P.statusSync(); return Promise.resolve(); }
    sincronizando = true; P.statusSync();
    var envio = {}, enviados = {}, acoes = fila.slice();
    P.colecoes.forEach(function (c) { envio[c] = Object.keys(pend[c]).map(function (k) { enviados[c + '|' + k] = pend[c][k].updatedAt; return pend[c][k]; }); });
    return P.chamar('sync', { desde: ler(K.desde, 0), mudancas: envio, acoes: acoes }).then(function (r) {
      sincronizando = false;
      if (!r.ok) { status(r.erro === 'rede' ? 'Sem conexão com o servidor · tentando de novo' : 'Erro ao sincronizar', r.erro === 'rede' ? 'offline' : 'erro'); setTimeout(P.sincronizar, 30000); return; }
      // o que foi enviado e não mudou desde então sai da fila
      Object.keys(enviados).forEach(function (k) { var p = k.split('|'); if (pend[p[0]][p[1]] && pend[p[0]][p[1]].updatedAt === enviados[k]) delete pend[p[0]][p[1]]; });
      (r.resultados || []).forEach(function (x) {
        fila = fila.filter(function (a) { return a.chave !== x.chave; });
        P.aviso(x.ok ? (x.mensagem || 'Ação concluída no servidor.') : 'Uma ação guardada não foi aceita: ' + P.erroTxt(x.erro), { erro: !x.ok });
      });
      gravar(K.fila, fila);
      (r.rejeitados || []).forEach(function (x) { if (pend[x.col]) delete pend[x.col][x.id]; P.aviso('Uma alteração não foi aceita pelo servidor (' + x.erro + ').', { erro: true }); });
      P.colecoes.forEach(function (c) {
        (r.dados && r.dados[c] || []).forEach(function (it) {
          var loc = pend[c][it.id];
          if (loc && Number(loc.updatedAt) > Number(it.updatedAt || 0)) return; // a alteração do aparelho é mais nova
          dados[c][it.id] = it;
        });
      });
      gravar(K.desde, Math.max(0, (r.agora || Date.now()) - 120000));
      gravar(K.ultima, Date.now());
      persistir(); P.mudou(); P.statusSync();
      if (deNovo || P.pendentes()) { deNovo = false; agendarSync(); }
    });
  };
  P.equipe = function () { return ler(K.equipe, []); };
  P.carregarEquipe = function () { if (!P.admin()) return Promise.resolve(); return P.chamar('equipe').then(function (r) { if (r.ok) gravar(K.equipe, r.equipe); return r; }); };
  P.nomeMembro = function (email) { var m = P.equipe().filter(function (x) { return x.email === email; })[0]; return m ? m.nome : (email || ''); };
  P.catalogo = function () { return ler(K.cat, { procedimentos: [], config: {} }); };
  P.carregarCatalogo = function () {
    return P.chamar('catalogo').then(function (r) { if (r.ok) { gravar(K.cat, { procedimentos: r.procedimentos, config: r.config }); P.mudou(); } });
  };

  // ---------------------------------------------------------------- avisos com "Desfazer"
  P.aviso = function (texto, o) {
    o = o || {};
    var box = P.$('.avisos'); if (!box) { box = document.createElement('div'); box.className = 'avisos'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    var t = document.createElement('div'); t.className = 'toast' + (o.erro ? ' erro' : '');
    t.innerHTML = '<span></span>'; t.firstChild.textContent = texto;
    if (o.desfazer) {
      var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Desfazer';
      b.addEventListener('click', function () { o.desfazer(); t.remove(); P.aviso('Desfeito.'); });
      t.appendChild(b);
    }
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(function () { t.remove(); }, o.desfazer ? 8000 : 4000);
  };
  // salva vários itens e oferece desfazer: mudancas = [{ antes: item ou null (era novo), depois: item }]
  P.comDesfazer = function (texto, col, mudancas) {
    var salvos = mudancas.map(function (m) { return P.salvar(col, m.depois, true); });
    P.mudou();
    P.aviso(texto, { desfazer: function () {
      mudancas.forEach(function (m, i) {
        if (m.antes) P.salvar(col, Object.assign({}, m.antes, { deletedAt: m.antes.deletedAt || '', restaurar: true }), true);
        else P.salvar(col, Object.assign({}, salvos[i], { deletedAt: Date.now() }), true);
      });
      P.mudou();
    } });
    return salvos;
  };

  // ---------------------------------------------------------------- janelas
  var ultimoFoco = null;
  P.janela = function (o) {
    var ultimoFoco = document.activeElement;
    var f = document.createElement('div'); f.className = 'fundo';
    f.innerHTML = '<div class="janela' + (o.estreita ? ' estreita' : '') + '" role="dialog" aria-modal="true" aria-labelledby="janela-titulo">' +
      '<button type="button" class="fechar" aria-label="Fechar">×</button><h2 id="janela-titulo" style="font-size:1.25rem">' + P.esc(o.titulo) + '</h2>' + (o.html || '') + '</div>';
    document.body.appendChild(f);
    var j = f.firstChild;
    function fechar() { f.remove(); document.removeEventListener('keydown', tecla); if (o.aoFechar) { try { o.aoFechar(); } catch (e) { console.error(e); } } if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus(); }
    function tecla(e) {
      var fundos = document.querySelectorAll('.fundo'); if (fundos[fundos.length - 1] !== f) return; // janela de cima responde
      if (e.key === 'Escape') fechar();
      if (e.key === 'Tab') { var focaveis = P.$$('button, [href], input, select, textarea', j).filter(function (x) { return !x.disabled && x.offsetParent !== null; }); if (!focaveis.length) return; var a = focaveis[0], z = focaveis[focaveis.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    }
    document.addEventListener('keydown', tecla);
    j.querySelector('.fechar').addEventListener('click', fechar);
    f.addEventListener('mousedown', function (e) { if (e.target === f) fechar(); });
    var primeiro = j.querySelector('input:not([type=hidden]), select, textarea, .opcao, .botoes .bt') || j.querySelector('.fechar');
    setTimeout(function () { primeiro.focus(); }, 0);
    return { el: j, fechar: fechar };
  };
  P.confirmar = function (titulo, texto, botao, perigo) {
    return new Promise(function (ok) {
      var j = P.janela({ titulo: titulo, estreita: true, html: '<p style="margin:0">' + P.esc(texto) + '</p><div class="botoes"><button type="button" class="bt bt--contorno" data-nao>Voltar</button><button type="button" class="bt' + (perigo ? ' bt--vermelho' : '') + '" data-sim>' + P.esc(botao) + '</button></div>' });
      j.el.querySelector('[data-nao]').addEventListener('click', function () { j.fechar(); ok(false); });
      j.el.querySelector('[data-sim]').addEventListener('click', function () { j.fechar(); ok(true); });
    });
  };
  // categorias do Financeiro (lista para escolher; "Outra…" deixa escrever)
  P.CATEGORIAS = { Entrada: ['Atendimentos', 'Pacotes', 'Vale-presente', 'Produtos', 'Outras entradas'], 'Saída': ['Aluguel', 'Produtos e insumos', 'Equipamentos', 'Marketing', 'Impostos', 'Contas (luz, água, internet)', 'Cursos', 'Repasse parceira', 'Comissões', 'Retirada da dona', 'Poupança (reserva)', 'Outras saídas'] };
  P.opcoesCategoria = function (tipo, atual, comOutra) {
    var lst = (P.CATEGORIAS[tipo] || []).slice();
    (P.lista ? P.lista('financeiro') : []).forEach(function (f) { if (f.tipo === tipo && f.categoria && lst.indexOf(f.categoria) < 0) lst.push(f.categoria); });
    if (atual && lst.indexOf(atual) < 0) lst.push(atual);
    return lst.map(function (c) { return '<option' + (c === atual ? ' selected' : '') + '>' + P.esc(c) + '</option>'; }).join('') + (comOutra ? '<option value="__outra">Outra… (escrever)</option>' : '');
  };

  // valores em R$: campo com "R$" na frente e o número em formato de dinheiro (1.500,00)
  P.lerDinheiro = function (v) {
    var s = String(v == null ? '' : v).replace(/[^\d,.-]/g, '');
    if (!s) return NaN;
    if (s.indexOf(',') >= 0) s = s.replace(/\./g, '').replace(',', '.'); else s = s.replace(/\.(?=\d{3}(\D|$))/g, '');
    return Number(s);
  };
  P.dinheiroTxt = function (n) {
    var c = Math.round(Math.abs(n) * 100), i = String(Math.floor(c / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return (n < 0 ? '-' : '') + i + ',' + P.dois(c % 100);
  };
  function ehDinheiro(el) {
    if (!el || el.tagName !== 'INPUT' || el.getAttribute('inputmode') !== 'decimal') return false;
    var c = el.closest('.campo'), sp = c && c.querySelector('span');
    return !!(sp && /R\$/.test(sp.textContent));
  }
  P.formatarDinheiro = function (el) {
    if (!el || !el.value.trim()) return;
    var n = P.lerDinheiro(el.value); if (isFinite(n)) el.value = P.dinheiroTxt(n);
  };
  function prepararDinheiro(raiz) {
    P.$$('input[inputmode="decimal"]:not([data-dinheiro])', raiz).forEach(function (el) {
      if (!ehDinheiro(el)) return;
      el.setAttribute('data-dinheiro', '');
      var w = document.createElement('span'); w.className = 'dinheiro'; el.parentNode.insertBefore(w, el); w.appendChild(el);
      P.formatarDinheiro(el);
    });
  }
  document.addEventListener('focusout', function (e) { if (e.target.hasAttribute && e.target.hasAttribute('data-dinheiro')) P.formatarDinheiro(e.target); }, true);
  new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (n) { if (n.nodeType === 1) prepararDinheiro(n); }); }); }).observe(document.documentElement, { childList: true, subtree: true });

  P.dadosForm = function (form) { var o = {}; new FormData(form).forEach(function (v, k) { o[k] = typeof v === 'string' ? v.trim() : v; }); return o; };

  // ---------------------------------------------------------------- clientes (usado por vários módulos)
  P.nomeCliente = function (id) { var c = P.item('clientes', id); return c ? c.nome : ''; };
  // cadastro rápido de cliente; devolve uma promessa com a cliente salva (ou null)
  P.novaCliente = function (pre) {
    pre = pre || {};
    return new Promise(function (ok) {
      var j = P.janela({ titulo: pre.id ? 'Editar cliente' : 'Nova cliente', html: '<form class="grade-form" novalidate>' +
        '<label class="campo inteiro"><span>Nome completo</span><input name="nome" required maxlength="80" autocomplete="off" value="' + P.esc(pre.nome || '') + '"></label>' +
        '<label class="campo"><span>WhatsApp</span><input name="telefone" type="tel" inputmode="tel" maxlength="20" value="' + P.esc(P.telefoneBr(pre.telefone || '')) + '"></label>' +
        '<label class="campo"><span>E-mail</span><input name="email" type="email" maxlength="120" value="' + P.esc(pre.email || '') + '"></label>' +
        '<label class="campo"><span>CPF</span><input name="cpf" inputmode="numeric" maxlength="14" value="' + P.esc(pre.cpf || '') + '"></label>' +
        '<label class="campo"><span>Nascimento</span><input name="nascimento" type="date" value="' + P.esc(pre.nascimento || '') + '"></label>' +
        '<label class="campo"><span>Área de interesse</span><select name="interesses">' + ['', 'Facial', 'Injetáveis', 'Tecnologias', 'Corporal', 'Capilar'].map(function (x) { return '<option' + (x === (pre.interesses || '') ? ' selected' : '') + '>' + x + '</option>'; }).join('') + '</select></label>' +
        '<label class="campo"><span>Como conheceu</span><input name="indicacao" maxlength="120" value="' + P.esc(pre.indicacao || '') + '"></label>' +
        (P.admin() ? '<label class="campo"><span>Quem indicou (cliente)</span><select name="indicadoPor"><option value="">—</option>' + P.lista('clientes').filter(function (x) { return x.id !== pre.id; }).sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); }).map(function (x) { var v = x.codigo || x.id; return '<option value="' + P.esc(v) + '"' + (pre.indicadoPor && String(pre.indicadoPor).toUpperCase() === v.toUpperCase() ? ' selected' : '') + '>' + P.esc(x.nome) + '</option>'; }).join('') + '</select></label>' : '') +
        '<label class="campo inteiro"><span>Endereço</span><input name="endereco" maxlength="200" value="' + P.esc(pre.endereco || '') + '"></label>' +
        '<label class="campo inteiro"><span>Observações</span><textarea name="notas" maxlength="2000">' + P.esc(pre.notas || '') + '</textarea></label>' +
        '<div class="erro-form inteiro" data-erro hidden></div>' +
        '<div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">Salvar</button></div></form>' });
      var form = j.el.querySelector('form');
      j.el.querySelector('[data-cancelar]').addEventListener('click', function () { j.fechar(); ok(null); });
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var d = P.dadosForm(form), erro = j.el.querySelector('[data-erro]');
        if (d.nome.length < 2) { erro.textContent = 'Preencha o nome.'; erro.hidden = false; form.nome.focus(); return; }
        if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email)) { erro.textContent = 'Confira o e-mail.'; erro.hidden = false; form.email.focus(); return; }
        if (d.telefone && P.soDigitos(d.telefone).length < 10) { erro.textContent = 'Confira o WhatsApp com DDD.'; erro.hidden = false; form.telefone.focus(); return; }
        d.telefone = P.soDigitos(d.telefone);
        d.cpf = P.soDigitos(d.cpf).replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4');
        var c = P.salvar('clientes', Object.assign({}, pre, d, pre.id ? {} : { origem: 'painel' }));
        j.fechar(); P.aviso(pre.id ? 'Cadastro atualizado.' : 'Cliente cadastrada.'); ok(c);
      });
    });
  };

  // ---------------------------------------------------------------- busca geral (Ctrl+K)
  P.busca = function () {
    var j = P.janela({ titulo: 'Buscar', html: '<label class="campo"><span>Cliente, agendamento, lançamento ou página</span><input type="search" data-q autocomplete="off" placeholder="Digite para buscar…"></label><div class="lista-linhas" data-res aria-live="polite"></div><p class="suave pequeno" style="margin:0">Atalho: Ctrl+K</p>' });
    var q = j.el.querySelector('[data-q]'), res = j.el.querySelector('[data-res]');
    function linha(rot, txt, sub, href) { return '<div><a class="bt bt--link" style="padding:0;text-align:left;white-space:normal" href="' + P.esc(href) + '" data-ir>' + P.esc(txt) + '</a><span class="selo">' + rot + '</span>' + (sub ? '<span class="suave pequeno">' + P.esc(sub) + '</span>' : '') + '</div>'; }
    function buscar() {
      var t = P.normal(q.value), d = P.soDigitos(q.value), out = [];
      if (t.length < 2) { res.innerHTML = ''; return; }
      P.$$('.menu a.item').forEach(function (a) { if (!a.hidden && P.normal(a.textContent).indexOf(t) >= 0) out.push(linha('Página', a.textContent.trim(), '', a.getAttribute('href'))); });
      P.lista('clientes').forEach(function (c) { if (P.normal(c.nome).indexOf(t) >= 0 || (d.length >= 4 && P.soDigitos(String(c.telefone || '') + String(c.cpf || '')).indexOf(d) >= 0) || P.normal(c.email).indexOf(t) >= 0) out.push(linha('Cliente', c.nome, P.telefoneBr(c.telefone), '#clientes/' + encodeURIComponent(c.id))); });
      P.lista('agendamentos').forEach(function (a) { if (P.normal(a.nome + ' ' + a.procedimento).indexOf(t) >= 0) out.push(linha('Agenda', a.nome + ' · ' + a.procedimento, P.br(a.data) + ' ' + a.hora + ' · ' + a.status, '#agenda/dia/' + a.data)); });
      P.lista('financeiro').forEach(function (f) { if (P.normal(f.descricao).indexOf(t) >= 0) out.push(linha('Financeiro', f.descricao, P.br(f.data) + ' · ' + P.moeda(f.valor), '#financeiro/lancamentos')); });
      res.innerHTML = out.length ? out.slice(0, 30).join('') : '<p class="vazio">Nada encontrado.</p>';
    }
    q.addEventListener('input', buscar);
    res.addEventListener('click', function (e) { if (e.target.closest('[data-ir]')) j.fechar(); });
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var a = res.querySelector('[data-ir]'); if (a) { e.preventDefault(); a.click(); } } });
  };

  // ---------------------------------------------------------------- aplicativo (PWA): funciona sem internet e pode ser instalado
  var pedidoInstalar = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); pedidoInstalar = e; P.mudou(); });
  window.addEventListener('appinstalled', function () { pedidoInstalar = null; P.aviso('Painel instalado neste aparelho.'); P.mudou(); });
  P.podeInstalar = function () { return !!pedidoInstalar; };
  P.instalar = function () {
    if (!pedidoInstalar) { P.aviso('No iPhone: toque em Compartilhar › Adicionar à Tela de Início. No Android/computador: menu do navegador › Instalar.'); return; }
    pedidoInstalar.prompt();
    pedidoInstalar.userChoice.then(function () { pedidoInstalar = null; P.mudou(); });
  };
  P.registrarSW = function () {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('service worker', e); });
  };

  // ---------------------------------------------------------------- rotas e casca do painel
  P.registrar = function (nome, mod) { P.modulos[nome] = mod; };
  // taxas da maquininha (Configurações › Despesas e taxas), em %; e a taxa de um lançamento
  P.taxasCartao = function () { try { var t = JSON.parse((P.catalogo().config || {}).taxasCartao || '{}'); return t && typeof t === 'object' ? t : {}; } catch (e) { return {}; } };
  P.taxaDe = function (f) {
    if (!f || f.tipo !== 'Entrada') return 0;
    var t = P.taxasCartao(), fo = P.normal(f.forma), pct = fo.indexOf('debito') >= 0 ? t.debito : fo.indexOf('parcelado') >= 0 ? t.parcelado : fo.indexOf('credito') >= 0 ? t.credito : 0;
    return Math.round(Number(f.valor || 0) * (Number(pct) || 0)) / 100;
  };
  function rota() {
    var h = (location.hash || '#inicio').slice(1).split('/');
    var nome = P.modulos[h[0]] && (P.admin() || P.modulos[h[0]].parceira) ? h[0] : 'inicio';
    P.$$('.menu a.item').forEach(function (a) { if (a.getAttribute('href') === '#' + nome) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    P.$$('.menu .menu-mais').forEach(function (d) { if (d.querySelector('[aria-current]')) d.open = true; });
    document.querySelector('.app').classList.remove('menu-aberto');
    var area = P.$('[data-conteudo]');
    P.atual = { nome: nome, args: h.slice(1) };
    area.innerHTML = '';
    P.modulos[nome].mostrar(area, h.slice(1).map(decodeURIComponent));
    document.title = (P.modulos[nome].titulo || 'Painel') + ' · Gestão · Camila Girardi';
    var t = area.querySelector('h1'); if (t && P.focarTitulo) { t.setAttribute('tabindex', '-1'); t.focus({ preventScroll: true }); }
    P.focarTitulo = true;
    window.scrollTo(0, 0);
  }
  P.redesenhar = function () { if (!P.atual) return; var m = P.modulos[P.atual.nome]; if (m.atualizar) m.atualizar(); else rota(); };
  P.ir = function (h) { if (location.hash === '#' + h) rota(); else location.hash = h; };

  P.iniciar = function () {
    var s = P.sessao();
    if (!s || !s.token || !(s.expira > Date.now())) { localStorage.removeItem(K.sessao); location.replace('./' + (s ? '?expirou=1' : '')); return; }
    P.$('[data-usuario]').textContent = P.iniciais(s.nome);
    P.$('[data-usuario]').title = s.nome + ' (' + s.email + ')';
    P.$('[data-sair]').addEventListener('click', function () { P.sair(); });
    if (!P.admin()) P.$$('.menu a.item').forEach(function (a) { var m = P.modulos[a.getAttribute('href').slice(1)]; if (!m || !m.parceira) a.hidden = true; });
    // grupo do menu sem nenhum item visível some (parceira)
    P.$$('.menu [data-grupo]').forEach(function (g) { g.hidden = !g.querySelector('a.item:not([hidden])'); });
    P.$$('[data-buscar]').forEach(function (b) { b.addEventListener('click', P.busca); });
    document.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) { e.preventDefault(); P.busca(); } });
    P.$('[data-abrir-menu]').addEventListener('click', function () { document.querySelector('.app').classList.toggle('menu-aberto'); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') document.querySelector('.app').classList.remove('menu-aberto'); });
    document.querySelector('.app').addEventListener('click', function (e) { if (e.target === document.querySelector('.app')) document.querySelector('.app').classList.remove('menu-aberto'); });
    window.addEventListener('hashchange', rota);
    window.addEventListener('online', function () { P.sincronizar(); });
    window.addEventListener('offline', P.statusSync);
    P.aoMudar(P.redesenhar);
    P.focarTitulo = false;
    P.registrarSW();
    rota();
    P.statusSync();
    P.carregarCatalogo();
    P.carregarEquipe();
    P.sincronizar();
    setInterval(function () { if (document.visibilityState === 'visible') P.sincronizar(); }, 60000);
    document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') P.sincronizar(); });
  };
})();
