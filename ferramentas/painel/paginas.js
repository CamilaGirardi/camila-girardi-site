// Páginas do painel de gestão (/gestao/): entrada (login) e o painel. Chamado por ferramentas/site/gerar.js.
const fs = require('fs');
const path = require('path');

const ICONES = {
  inicio: 'M3 11l9-7 9 7v9H3z',
  clientes: 'M16 19v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  agenda: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  financeiro: 'M12 3v18M17 7H9.5a2.5 2.5 0 0 0 0 5h5a2.5 2.5 0 0 1 0 5H6',
};
const svg = (d) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

function cabeca(V, titulo) {
  return `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="#3E2A22">
<title>${titulo}</title>
<link rel="icon" href="../favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="../assets/css/marca.css?v=${V}">
<link rel="stylesheet" href="painel.css?v=${V}">
</head>`;
}

function entrada(V) {
  return `${cabeca(V, 'Entrar · Gestão · Camila Girardi')}
<body>
<main class="entrada-pagina">
  <div class="entrada-caixa">
    <img class="logo" src="../marca/logo-horizontal-cobre.svg" alt="Camila Girardi Estética Avançada" width="220" height="42">
    <h1>Painel de gestão</h1>
    <div class="aviso-info" data-msg role="status" hidden></div>
    <div class="erro-form" data-erro role="alert" hidden></div>

    <form data-etapa="senha" novalidate>
      <label class="campo"><span>E-mail</span><input name="email" type="email" autocomplete="username" required maxlength="120"></label>
      <label class="campo"><span>Senha</span><input name="senha" type="password" autocomplete="current-password" required maxlength="200"></label>
      <button class="bt" type="submit">Entrar</button>
      <button class="bt bt--link" type="button" data-ir="link">Primeiro acesso / esqueci a senha</button>
    </form>

    <form data-etapa="codigo" novalidate hidden>
      <p style="margin:0">Enviamos um código de 6 números para o seu e-mail. Ele vale por 10 minutos.</p>
      <label class="campo"><span>Código</span><input class="codigo-input" name="codigo" inputmode="numeric" autocomplete="one-time-code" maxlength="6" required></label>
      <label class="marcar"><input type="checkbox" name="lembrar"><span>Lembrar este aparelho por 30 dias (não pedir o código de novo). Só marque no seu celular ou computador.</span></label>
      <button class="bt" type="submit">Confirmar</button>
      <button class="bt bt--link" type="button" data-ir="senha">Voltar</button>
    </form>

    <form data-etapa="link" novalidate hidden>
      <p style="margin:0">Informe o seu e-mail. Se ele tiver acesso ao painel, chega um link para criar ou trocar a senha (vale 1 hora).</p>
      <label class="campo"><span>E-mail</span><input name="email" type="email" autocomplete="username" required maxlength="120"></label>
      <button class="bt" type="submit">Enviar link</button>
      <button class="bt bt--link" type="button" data-ir="senha">Voltar</button>
    </form>

    <form data-etapa="nova" novalidate hidden>
      <p style="margin:0">Crie a sua senha: pelo menos 10 caracteres, com letras e números.</p>
      <label class="campo"><span>Nova senha</span><input name="senha" type="password" autocomplete="new-password" required minlength="10" maxlength="200"></label>
      <label class="campo"><span>Repita a senha</span><input name="senha2" type="password" autocomplete="new-password" required maxlength="200"></label>
      <button class="bt" type="submit">Salvar senha</button>
    </form>
    <p class="versao">V${V} · <a href="../">voltar ao site</a></p>
  </div>
</main>
<script src="../assets/js/config.js?v=${V}"></script>
<script src="js/entrar.js?v=${V}"></script>
</body>
</html>
`;
}

function painel(V) {
  const itens = [['inicio', 'Início'], ['clientes', 'Clientes'], ['agenda', 'Agenda'], ['financeiro', 'Financeiro']];
  const breve = ['Procedimentos e estoque', 'Mensagens automáticas', 'Modo atendimento', 'Meu resultado', 'Tarefas', 'Documentos', 'Configurações'];
  return `${cabeca(V, 'Painel · Gestão · Camila Girardi')}
<body>
<div class="app">
  <nav class="menu" aria-label="Módulos do painel">
    <a class="marca" href="#inicio"><img src="../marca/monograma-branco.svg" alt="" width="38" height="38"><span>Gestão</span></a>
    ${itens.map(([id, nome]) => `<a class="item" href="#${id}">${svg(ICONES[id])}<span>${nome}</span></a>`).join('\n    ')}
    <p class="breve">Próxima etapa: ${breve.join(', ')}.</p>
    <div class="rodape"><span>Painel V${V}</span><button type="button" data-sair>Sair</button></div>
  </nav>
  <div class="principal">
    <header class="topo">
      <button type="button" class="abrir-menu" data-abrir-menu aria-label="Abrir o menu"><svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg></button>
      <span class="status" data-status role="status">Carregando…</span>
      <span class="avatar" data-usuario aria-hidden="true"></span>
    </header>
    <main class="conteudo" data-conteudo></main>
  </div>
</div>
<script src="../assets/js/config.js?v=${V}"></script>
<script src="js/nucleo.js?v=${V}"></script>
<script src="js/inicio.js?v=${V}"></script>
<script src="js/clientes.js?v=${V}"></script>
<script src="js/agenda.js?v=${V}"></script>
<script src="js/financeiro.js?v=${V}"></script>
<script src="js/iniciar.js?v=${V}"></script>
</body>
</html>
`;
}

module.exports = function gerarPainel(RAIZ, V) {
  const pasta = path.join(RAIZ, 'gestao');
  fs.mkdirSync(path.join(pasta, 'js'), { recursive: true });
  fs.writeFileSync(path.join(pasta, 'index.html'), entrada(V));
  fs.writeFileSync(path.join(pasta, 'painel.html'), painel(V));
};
