// Entrada do painel: senha + código por e-mail; "lembrar este aparelho"; criar/trocar senha pelo link do e-mail.
(function () {
  'use strict';
  var CG = window.CG || {};
  var $ = function (s) { return document.querySelector(s); };
  var msg = $('[data-msg]'), erro = $('[data-erro]'), desafio = null, email = '', soEmail = false;
  function ler(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function chamar(op, dados) {
    if (!CG.api) return Promise.resolve({ ok: false, erro: 'semServidor' });
    return fetch(CG.api, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ acao: 'painel', op: op }, dados)) })
      .then(function (r) { return r.json(); }).catch(function () { return { ok: false, erro: 'rede' }; });
  }
  function aviso(t) { msg.textContent = t || ''; msg.hidden = !t; }
  function falha(t) { erro.textContent = t || ''; erro.hidden = !t; }
  function etapa(n) {
    document.querySelectorAll('form[data-etapa]').forEach(function (f) { f.hidden = f.getAttribute('data-etapa') !== n; });
    var f = $('form[data-etapa="' + n + '"]'), i = f.querySelector('input:not([type=checkbox])');
    if (email && f.email && !f.email.value) f.email.value = email;
    setTimeout(function () { (f.email && !f.email.value ? f.email : f.senha && f.email ? f.senha : i).focus(); }, 0);
  }
  var ERROS = {
    login: 'E-mail ou senha incorretos.', bloqueado: 'Muitas tentativas erradas. O acesso fica bloqueado por 15 minutos.',
    semSenha: 'Você ainda não criou a senha. Use "Primeiro acesso / esqueci a senha".', limite: 'Muitos pedidos seguidos. Aguarde alguns minutos.',
    rede: 'Sem conexão com o servidor. Confira a internet.', semServidor: 'O servidor ainda não está configurado.', ocupado: 'O servidor está ocupado. Tente de novo.',
    expirado: 'O link ou o código expirou. Peça de novo.', usado: 'Este link já foi usado. Peça um novo.', invalido: 'Link inválido. Peça um novo.',
    naoEquipe: 'Este e-mail não tem acesso ao painel.',
    fraca: 'A senha precisa de pelo menos 10 caracteres, com letras e números.', email: 'Confira o e-mail.',
  };
  function texto(r) { return r.erro === 'codigo' ? 'Código errado. Restam ' + r.restam + ' tentativa(s).' : ERROS[r.erro] || 'Não foi possível entrar (' + r.erro + ').'; }
  function entrou(r) {
    var dono = ler('cgp-dono');
    // outra pessoa neste aparelho: não reaproveita os dados guardados
    if (dono && dono !== r.email) ['cgp-dados', 'cgp-pendentes', 'cgp-desde', 'cgp-catalogo', 'cgp-ultima-sync'].forEach(function (k) { localStorage.removeItem(k); });
    localStorage.setItem('cgp-dono', JSON.stringify(r.email));
    localStorage.setItem('cgp-sessao', JSON.stringify({ token: r.token, nome: r.nome, email: r.email, papel: r.papel, soEmail: !!r.soEmail, expira: Date.now() + 11.5 * 3600000 }));
    if (r.aparelho) localStorage.setItem('cgp-aparelho', JSON.stringify(r.aparelho));
    location.replace('painel.html');
  }
  function enviando(f, sim) { f.querySelector('[type=submit]').disabled = sim; }

  var q = new URLSearchParams(location.search), t = q.get('senha');
  var s = ler('cgp-sessao');
  if (/^[a-f0-9]{64}$/.test(t || '')) { history.replaceState(null, '', location.pathname); etapa('nova'); }
  else if (s && s.token && s.expira > Date.now()) { location.replace('painel.html'); return; }
  else {
    if (q.get('expirou')) aviso('Sua sessão terminou. Entre de novo.');
    if (q.get('saiu')) aviso('Você saiu do painel. Os dados deste aparelho foram apagados.');
    if (q.toString()) history.replaceState(null, '', location.pathname);
    etapa('senha');
    // entrada temporária só com o e-mail (o servidor decide)
    chamar('modoEntrada').then(function (r) {
      if (!r.ok || !r.soEmail) return;
      soEmail = true;
      var f = $('form[data-etapa="senha"]');
      f.senha.closest('label').hidden = true; f.senha.required = false;
      f.querySelector('[data-ir="link"]').hidden = true;
      f.querySelector('[type=submit]').textContent = 'Entrar com o e-mail';
    });
  }
  document.querySelectorAll('[data-ir]').forEach(function (b) { b.addEventListener('click', function () { falha(''); aviso(''); etapa(b.getAttribute('data-ir')); }); });

  $('form[data-etapa="senha"]').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target; falha(''); aviso('');
    email = f.email.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { falha('Confira o e-mail.'); f.email.focus(); return; }
    if (!soEmail && !f.senha.value) { falha('Digite a senha.'); f.senha.focus(); return; }
    enviando(f, true);
    chamar('entrar', { email: email, senha: soEmail ? '' : f.senha.value, aparelho: ler('cgp-aparelho') }).then(function (r) {
      enviando(f, false);
      if (!r.ok) { falha(texto(r)); f.senha.value = ''; f.senha.focus(); return; }
      if (r.token) return entrou(r);
      desafio = r.desafio; f.senha.value = ''; etapa('codigo');
    });
  });
  $('form[data-etapa="codigo"]').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target; falha('');
    var c = f.codigo.value.replace(/\D/g, '');
    if (c.length !== 6) { falha('O código tem 6 números.'); f.codigo.focus(); return; }
    enviando(f, true);
    chamar('codigo', { desafio: desafio, codigo: c, lembrar: f.lembrar.checked }).then(function (r) {
      enviando(f, false);
      if (r.ok) return entrou(r);
      falha(texto(r)); f.codigo.value = '';
      if (r.erro === 'expirado' || r.erro === 'bloqueado') etapa('senha'); else f.codigo.focus();
    });
  });
  $('form[data-etapa="link"]').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target; falha('');
    email = f.email.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { falha('Confira o e-mail.'); f.email.focus(); return; }
    enviando(f, true);
    chamar('pedirLink', { email: email }).then(function (r) {
      enviando(f, false);
      if (!r.ok) { falha(texto(r)); return; }
      aviso('Se este e-mail tiver acesso ao painel, o link chega em instantes. Confira também o lixo eletrônico.');
      etapa('senha');
    });
  });
  $('form[data-etapa="nova"]').addEventListener('submit', function (e) {
    e.preventDefault(); var f = e.target; falha('');
    var a = f.senha.value;
    if (a.length < 10 || !/[A-Za-z]/.test(a) || !/\d/.test(a)) { falha(ERROS.fraca); f.senha.focus(); return; }
    if (a !== f.senha2.value) { falha('As duas senhas estão diferentes.'); f.senha2.focus(); return; }
    enviando(f, true);
    chamar('definirSenha', { t: t, senha: a }).then(function (r) {
      enviando(f, false);
      if (!r.ok) { falha(texto(r)); if (r.erro !== 'fraca') etapa('link'); return; }
      email = r.email; f.reset();
      aviso('Senha salva! Agora entre com o seu e-mail e a senha nova.');
      etapa('senha');
    });
  });
})();
