// Servidor 1.5/1.6: o site mudou de endereço (github.io da KalinyGirardi -> github.io da CamilaGirardi -> domínio). A aba Config que ainda tem o endereço antigo passa sozinha para o novo
// (uma vez por versão), e os links dos e-mails saem com o endereço novo. Um endereço posto à mão não é mexido.
process.env.TZ = 'UTC';
const { verificar, terminar } = require('./util');
const S = require('./simulador/servidor');

if (!S.temCodigo()) { console.log('FALHA  código do servidor não encontrado em ' + S.PASTA); process.exit(1); }
const ANTIGO = 'https://kalinygirardi.github.io/camila-girardi-site/';
const GITHUB = 'https://camilagirardi.github.io/camila-girardi-site/';
const NOVO = 'https://esteticacamilagirardi.com.br/';
function bloco(titulo, fn) {
  console.log(titulo);
  try { fn(); } catch (e) { verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
}
const valor = (g) => { const v = g.aba('Config').getDataRange().getValues().filter((r) => r[0] === 'enderecoSite'); return v.length === 1 ? v[0][1] : v.length; };

bloco('Planilha nova já nasce com o endereço novo', () => {
  const g = S.novo();
  verificar(valor(g) === NOVO, 'enderecoSite padrão é o endereço novo');
});

bloco('Planilha com o endereço antigo passa para o novo na primeira chamada da versão nova', () => {
  const g = S.novo();
  g.config('enderecoSite', ANTIGO);
  g.props.ESTRUTURA = '1.5';
  const r = g.get({ acao: 'ping' });
  verificar(valor(g) === NOVO, 'Config trocada para o endereço novo');
  verificar(r.versao === '1.12' && g.props.ESTRUTURA === '1.12', 'estrutura marcada com a versão nova');
  verificar(g.linhas('Registro').some((x) => x.acao === 'enderecoSite'), 'troca anotada no registro');
  // os e-mails saem com o endereço novo
  g.post({ acao: 'agendar', procedimento: 'microagulhamento', data: '2026-12-10', hora: '10:00', nome: 'Maria Teste', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true });
  const m = g.ultimo(S.CLINICA, /Novo pedido/);
  const links = m ? g.links(m) : [];
  verificar(links.some((u) => u.startsWith(NOVO)) && !links.some((u) => u.includes('github.io')), 'links do e-mail usam o endereço novo');
});

bloco('Endereço antigo sem a barra final também é trocado', () => {
  const g = S.novo();
  g.config('enderecoSite', ANTIGO.replace(/\/$/, ''));
  g.props.ESTRUTURA = '1.5';
  g.get({ acao: 'ping' });
  verificar(valor(g) === NOVO, 'trocado');
});

bloco('Endereço do github.io da CamilaGirardi também passa para o domínio', () => {
  const g = S.novo();
  g.config('enderecoSite', GITHUB);
  g.props.ESTRUTURA = '1.5';
  g.get({ acao: 'ping' });
  verificar(valor(g) === NOVO, 'trocado para o domínio');
});

bloco('Endereço posto à mão continua como está', () => {
  const g = S.novo();
  g.config('enderecoSite', 'https://outro.exemplo/');
  g.props.ESTRUTURA = '1.5';
  g.get({ acao: 'ping' });
  verificar(valor(g) === 'https://outro.exemplo/', 'não mexe em outro endereço');
});

terminar();
