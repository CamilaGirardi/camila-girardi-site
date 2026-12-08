// Servidor do painel: senha, código por e-mail, bloqueio, aparelho lembrado, sincronização, ações e ficha de saúde.
process.env.TZ = 'UTC';
const { verificar, terminar } = require('./util');
const S = require('./simulador/servidor');

if (!S.temCodigo()) { console.log('FALHA  código do servidor não encontrado em ' + S.PASTA); process.exit(1); }
const C = S.CLINICA;
const SENHA = 'Clinica2026segura';

// hora das alterações vinda do aparelho: perto do relógio simulado (07/12/2026), sempre crescente
let tique = 0;
const agoraAp = () => Date.parse('2026-12-07T12:00:00Z') + (tique += 1000);
function bloco(titulo, fn) {
  console.log(titulo);
  try { fn(); } catch (e) { verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
}
const P = (g, op, d) => g.post(Object.assign({ acao: 'painel', op }, d || {}));
const tokenSenha = (g) => { const m = g.ultimo(C, /senha do painel/i); const r = m && /senha=([a-f0-9]{64})/.exec(m.htmlBody); return r && r[1]; };
const codigo = (g) => { const m = g.ultimo(C, /Código de acesso/); return m && /(\d{6})$/.exec(m.subject)[1]; };
function login(g, lembrar) {
  const e = P(g, 'entrar', { email: C, senha: SENHA });
  const r = P(g, 'codigo', { desafio: e.desafio, codigo: codigo(g), lembrar: !!lembrar });
  return r;
}
function pronto() {
  const g = S.novo();
  P(g, 'pedirLink', { email: C });
  P(g, 'definirSenha', { t: tokenSenha(g), senha: SENHA });
  return g;
}

bloco('Primeiro acesso: link para criar a senha', () => {
  const g = S.novo();
  verificar(P(g, 'pedirLink', { email: 'estranho@example.com' }).ok && !g.mails.some((m) => m.to === 'estranho@example.com'), 'e-mail sem acesso: mesma resposta, nenhum e-mail');
  verificar(P(g, 'pedirLink', { email: C }).ok, 'e-mail da clínica pede o link');
  const t = tokenSenha(g);
  verificar(!!t, 'chega o e-mail com o link gestao/?senha=');
  verificar(P(g, 'entrar', { email: C, senha: 'qualquer1234' }).erro === 'semSenha', 'sem senha criada: avisa para usar o primeiro acesso');
  verificar(P(g, 'definirSenha', { t, senha: 'curta1' }).erro === 'fraca', 'senha fraca é recusada');
  verificar(P(g, 'definirSenha', { t, senha: 'somenteletrasaqui' }).erro === 'fraca', 'senha sem número é recusada');
  verificar(P(g, 'definirSenha', { t, senha: SENHA }).ok, 'senha forte é salva');
  verificar(P(g, 'definirSenha', { t, senha: 'OutraSenha2026x' }).erro === 'usado', 'o link só vale uma vez');
  const eq = g.linhas('Equipe')[0];
  verificar(eq.papel === 'admin' && /^3000\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(eq.senha) && !String(eq.senha).includes(SENHA), 'senha guardada só como hash com sal');
  P(g, 'pedirLink', { email: C });
  const t2 = tokenSenha(g);
  g.avancar(61);
  verificar(P(g, 'definirSenha', { t: t2, senha: 'OutraSenha2026x' }).erro === 'expirado', 'link vence em 1 hora');
});

bloco('Entrar: senha + código de 6 números', () => {
  const g = pronto();
  verificar(P(g, 'entrar', { email: C, senha: 'errada123456' }).erro === 'login', 'senha errada é recusada');
  const e = P(g, 'entrar', { email: C.toUpperCase(), senha: SENHA });
  verificar(e.ok && /^[a-f0-9]{32}$/.test(e.desafio) && !e.token, 'senha certa: pede o código (sem sessão ainda)');
  const cod = codigo(g);
  verificar(/^\d{6}$/.test(cod), 'código chega por e-mail');
  const r1 = P(g, 'codigo', { desafio: e.desafio, codigo: cod === '000000' ? '111111' : '000000' });
  verificar(r1.erro === 'codigo' && r1.restam === 4, 'código errado: avisa quantas tentativas restam');
  const r = P(g, 'codigo', { desafio: e.desafio, codigo: cod });
  verificar(r.ok && r.token && !r.aparelho && r.papel === 'admin', 'código certo: abre a sessão');
  verificar(P(g, 'codigo', { desafio: e.desafio, codigo: cod }).erro === 'expirado', 'o código não vale duas vezes');
  verificar(P(g, 'eu', { token: r.token }).email === C, 'sessão funciona');
  verificar(P(g, 'eu', { token: r.token.slice(0, -2) + 'xx' }).erro === 'sessao', 'sessão adulterada é recusada');
  verificar(P(g, 'sync', {}).erro === 'sessao', 'sem sessão não há dados');
  g.avancar(12 * 60 + 1);
  verificar(P(g, 'eu', { token: r.token }).erro === 'sessao', 'sessão vence em 12 horas');
  const e2 = P(g, 'entrar', { email: C, senha: SENHA });
  g.avancar(11);
  verificar(P(g, 'codigo', { desafio: e2.desafio, codigo: codigo(g) }).erro === 'expirado', 'código vence em 10 minutos');
});

bloco('Bloqueio depois de 5 erros', () => {
  const g = pronto();
  for (let i = 0; i < 5; i++) P(g, 'entrar', { email: C, senha: 'errada' + i + 'abcdef' });
  verificar(P(g, 'entrar', { email: C, senha: SENHA }).erro === 'bloqueado', 'bloqueia mesmo com a senha certa');
  verificar(!!g.ultimo(C, /bloqueado/), 'avisa a dona por e-mail');
  g.avancar(16);
  verificar(P(g, 'entrar', { email: C, senha: SENHA }).ok, 'libera depois de 15 minutos');
  const e = P(g, 'entrar', { email: C, senha: SENHA });
  for (let i = 0; i < 5; i++) P(g, 'codigo', { desafio: e.desafio, codigo: '99999' + i });
  verificar(P(g, 'codigo', { desafio: e.desafio, codigo: codigo(g) }).erro === 'expirado', 'código: 5 erros derrubam o desafio');
});

bloco('Lembrar este aparelho (30 dias)', () => {
  const g = pronto();
  const r = login(g, true);
  verificar(r.ok && r.aparelho, 'devolve a marca do aparelho');
  const n = g.mails.length;
  const e = P(g, 'entrar', { email: C, senha: SENHA, aparelho: r.aparelho });
  verificar(e.ok && e.token && g.mails.length === n, 'aparelho lembrado: entra sem código');
  verificar(P(g, 'entrar', { email: C, senha: 'errada123456', aparelho: r.aparelho }).erro === 'login', 'a senha continua obrigatória');
  P(g, 'pedirLink', { email: C });
  P(g, 'definirSenha', { t: tokenSenha(g), senha: 'NovaSenha2027abc' });
  verificar(P(g, 'eu', { token: e.token }).erro === 'sessao', 'trocar a senha derruba as sessões abertas');
  const e2 = P(g, 'entrar', { email: C, senha: 'NovaSenha2027abc', aparelho: r.aparelho });
  verificar(e2.ok && !e2.token && e2.desafio, 'trocar a senha esquece os aparelhos lembrados');
});

bloco('Sincronização', () => {
  const g = pronto();
  const { token } = login(g);
  g.post({ acao: 'agendar', procedimento: 'microagulhamento', data: '2026-12-08', hora: '10:00', nome: 'Maria Site', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true });
  let r = P(g, 'sync', { token, desde: 0, mudancas: {} });
  verificar(r.ok && r.dados.agendamentos.length === 1 && r.dados.clientes.length === 1, 'primeira sincronização traz o que veio do site');
  const desde = r.agora;
  g.avancar(1);
  const t0 = agoraAp();
  const cli = { id: 'CTESTE01', nome: 'Ana Painel', telefone: '45999001234', email: 'ANA@Example.com', updatedAt: t0 };
  const fin = { id: 'FTESTE01', data: '2026-12-07', tipo: 'Entrada', descricao: 'Limpeza', valor: 180, status: 'Pendente', vencimento: '2026-12-10', updatedAt: t0 };
  const ruim = { id: 'FTESTE02', data: '07/12/2026', tipo: 'Entrada', descricao: 'x', valor: 10, updatedAt: t0 };
  const formula = { id: 'CTESTE02', nome: '=HYPERLINK("http://mal")', updatedAt: t0 };
  r = P(g, 'sync', { token, desde, mudancas: { clientes: [cli, formula], financeiro: [fin, ruim] } });
  verificar(r.ok && r.rejeitados.length === 1 && r.rejeitados[0].id === 'FTESTE02', 'item com data inválida é recusado');
  const linha = g.linhas('Clientes').find((c) => c.id === 'CTESTE01');
  verificar(linha && linha.email === 'ana@example.com' && Number(linha.syncAt) > 0, 'cliente gravada (e-mail limpo)');
  const f2 = g.linhas('Clientes').find((c) => c.id === 'CTESTE02');
  verificar(f2 && f2.nome === '=HYPERLINK("http://mal")' && typeof f2.nome === 'string', 'texto com = fica como texto na planilha');
  verificar(r.dados.clientes.some((c) => c.id === 'CTESTE01') && !r.dados.agendamentos.length, 'devolve só o que mudou desde a última vez');
  // o mais recente vence
  P(g, 'sync', { token, desde, mudancas: { clientes: [Object.assign({}, cli, { nome: 'Ana Antiga', updatedAt: t0 - 5000 })] } });
  verificar(g.linhas('Clientes').find((c) => c.id === 'CTESTE01').nome === 'Ana Painel', 'alteração mais antiga não sobrescreve a mais nova');
  P(g, 'sync', { token, desde, mudancas: { clientes: [Object.assign({}, cli, { nome: 'Ana Nova', updatedAt: t0 + 5000 })] } });
  verificar(g.linhas('Clientes').find((c) => c.id === 'CTESTE01').nome === 'Ana Nova', 'alteração mais nova vence');
  // exclusão (lápide) e desfazer
  P(g, 'sync', { token, desde, mudancas: { financeiro: [Object.assign({}, fin, { deletedAt: t0 + 6000, updatedAt: t0 + 6000 })] } });
  verificar(Number(g.linhas('Financeiro').find((f) => f.id === 'FTESTE01').deletedAt) > 0, 'excluir vira lápide (a linha continua na planilha)');
  P(g, 'sync', { token, desde, mudancas: { financeiro: [Object.assign({}, fin, { updatedAt: t0 + 7000 })] } });
  verificar(Number(g.linhas('Financeiro').find((f) => f.id === 'FTESTE01').deletedAt) > 0, 'outro aparelho desatualizado não ressuscita o excluído');
  P(g, 'sync', { token, desde, mudancas: { financeiro: [Object.assign({}, fin, { updatedAt: t0 + 8000, restaurar: true })] } });
  verificar(!g.linhas('Financeiro').find((f) => f.id === 'FTESTE01').deletedAt, '"Desfazer" restaura');
  // situação do agendamento não muda por sincronização (só pelas ações, que mandam e-mail)
  const ag = g.ags()[0];
  P(g, 'sync', { token, desde, mudancas: { agendamentos: [{ id: ag.id, data: ag.data, hora: ag.hora, nome: ag.nome, status: 'Confirmado', notas: 'Prefere manhã', updatedAt: agoraAp() + 1000 }] } });
  verificar(g.ags()[0].status === 'Pendente' && g.ags()[0].notas === 'Prefere manhã', 'sincronizar não muda a situação, só as anotações');
  verificar(P(g, 'sync', { token, desde: 0, mudancas: { clientes: [{ id: 'x', nome: 'a' }] } }).rejeitados.length === 1, 'id inválido é recusado');
});

bloco('Ações da agenda pelo painel', () => {
  const g = pronto();
  const { token } = login(g);
  g.post({ acao: 'agendar', procedimento: 'microagulhamento', data: '2026-12-08', hora: '10:00', nome: 'Maria Site', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true });
  const id = g.ags()[0].id;
  const r = P(g, 'agendamento', { token, id, acaoAg: 'confirmar' });
  verificar(r.ok && r.item.status === 'Confirmado' && !!g.ultimo('maria@example.com', /confirmado/i), 'confirmar: muda a situação e avisa a cliente');
  verificar(P(g, 'agendamento', { token, id, acaoAg: 'confirmar' }).erro === 'usado', 'não confirma duas vezes');
  verificar(P(g, 'agendamento', { token, id, acaoAg: 'apagarTudo' }).erro === 'acao', 'ação desconhecida é recusada');
  const item = { id: 'APAINEL01', data: '2026-12-08', hora: '10:30', procedimentoId: 'limpeza-de-pele', procedimento: 'Limpeza de pele', duracaoMin: 60, nome: 'Ana Painel', email: 'ana@example.com' };
  const c = P(g, 'novoAgendamento', { token, item });
  verificar(c.erro === 'conflito' && c.com === id, 'novo agendamento: avisa conflito de horário');
  const f = P(g, 'novoAgendamento', { token, item, forcar: true, enviarEmail: true });
  verificar(f.ok && f.item.status === 'Confirmado' && f.item.fim === '11:30', 'pode agendar mesmo assim (encaixe)');
  verificar(!!g.ultimo('ana@example.com', /confirmado/i), 'e-mail de confirmação para a cliente');
  verificar(P(g, 'novoAgendamento', { token, item, forcar: true }).erro === 'repetido', 'não duplica com o mesmo id');
  verificar(P(g, 'agendamento', { token, id, acaoAg: 'realizado' }).ok && g.ags()[0].status === 'Realizado', 'marcar como realizado');
});

bloco('Ficha de saúde: só no servidor, cada abertura registrada', () => {
  const g = pronto();
  const { token } = login(g);
  P(g, 'sync', { token, mudancas: { clientes: [{ id: 'CSAUDE01', nome: 'Bia Saúde', updatedAt: agoraAp() }] } });
  verificar(P(g, 'ficha', { token, clienteId: 'NAOEXISTE' }).erro === 'cliente', 'cliente inexistente');
  verificar(P(g, 'salvarFicha', { token, clienteId: 'CSAUDE01', ficha: { alergias: 'Lidocaína', outra: 'x' } }).ok, 'salva dados de saúde');
  const r = P(g, 'ficha', { token, clienteId: 'CSAUDE01' });
  verificar(r.ok && r.ficha.alergias === 'Lidocaína' && r.ficha.atualizadoPor === C && !('outra' in r.ficha), 'lê a ficha (só campos conhecidos)');
  const reg = g.linhas('RegistroAcesso');
  verificar(reg.length === 2 && reg[0].acao === 'alterou anamnese' && reg[1].acao === 'abriu anamnese' && reg[1].quem === C, 'cada abertura e alteração fica registrada');
  verificar(r.acessos.length === 2, 'a ficha mostra quem abriu');
  const s = P(g, 'sync', { token, desde: 0, mudancas: {} });
  verificar(!JSON.stringify(s).includes('Lidocaína'), 'dados de saúde não vão na sincronização (não ficam no aparelho)');
  verificar(P(g, 'ficha', { clienteId: 'CSAUDE01' }).erro === 'sessao', 'sem sessão: nada');
});

bloco('Entrada temporária só com o e-mail', () => {
  const g = S.novo({ soEmail: true });
  verificar(P(g, 'modoEntrada').soEmail === true, 'o servidor avisa a tela de entrada que basta o e-mail');
  const e = P(g, 'entrar', { email: C.toUpperCase() });
  verificar(e.ok && !!e.token && e.soEmail === true && e.papel === 'admin', 'a dona entra só com o e-mail, sem senha nem código');
  verificar(P(g, 'eu', { token: e.token }).ok, 'a sessão funciona');
  verificar(!g.mails.some((m) => /Código de acesso/.test(m.subject)), 'não manda código por e-mail');
  verificar(P(g, 'entrar', { email: 'estranha@example.com' }).erro === 'naoEquipe', 'e-mail fora da equipe não entra');
  for (let i = 0; i < 5; i++) P(g, 'entrar', { email: 'estranha@example.com' });
  verificar(P(g, 'entrar', { email: 'estranha@example.com' }).erro === 'bloqueado', 'muitas tentativas com e-mail de fora: bloqueia');
  verificar(P(g, 'entrar', { email: 'nao-e-email' }).ok === false, 'e-mail inválido: recusa');
  P(g, 'salvarMembro', { token: e.token, membro: { nome: 'Júlia Parceira', email: 'julia@example.com', papel: 'parceira', comissaoPct: 40 } });
  const j = P(g, 'entrar', { email: 'julia@example.com' });
  verificar(j.ok && j.papel === 'parceira', 'a parceira entra só com o e-mail e continua com o papel de parceira');
  P(g, 'salvarMembro', { token: e.token, membro: { nome: 'Júlia Parceira', email: 'julia@example.com', papel: 'parceira', ativo: 'Não' } });
  verificar(P(g, 'entrar', { email: 'julia@example.com' }).erro === 'naoEquipe', 'quem está sem acesso não entra');
  verificar(g.linhas('Registro').some((r) => /painel:so-email/.test(Object.values(r).join(' '))), 'cada entrada só com e-mail fica no registro');
  g.props.LOGIN_SO_EMAIL = 'Não';
  verificar(P(g, 'modoEntrada').soEmail === false && P(g, 'entrar', { email: C }).ok === false, 'com a propriedade LOGIN_SO_EMAIL = Não volta a pedir senha');
});

terminar();
