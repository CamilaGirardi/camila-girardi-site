// Servidor, Etapa 6: concluir atendimento (estoque, lote, financeiro, cuidados), parceira, configurações, mensagens,
// equipe, tarefas, indicação, retorno, aniversário, estoque, vales, lista de espera, recibo, clientes sumidas.
process.env.TZ = 'UTC';
const { verificar, terminar } = require('./util');
const S = require('./simulador/servidor');

if (!S.temCodigo()) { console.log('FALHA  código do servidor não encontrado em ' + S.PASTA); process.exit(1); }
const C = S.CLINICA, SENHA = 'Clinica2026segura';
function bloco(titulo, fn) {
  console.log(titulo);
  try { fn(); } catch (e) { verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
}
const P = (g, op, d) => g.post(Object.assign({ acao: 'painel', op }, d || {}));
function entrar(g, email, senha) {
  P(g, 'pedirLink', { email });
  const m = g.ultimo(email, /senha do painel|Convite/i), t = /senha=([a-f0-9]{64})/.exec(m.htmlBody)[1];
  P(g, 'definirSenha', { t, senha: senha || SENHA });
  const e = P(g, 'entrar', { email, senha: senha || SENHA });
  const cod = /(\d{6})$/.exec(g.ultimo(email, /Código de acesso/).subject)[1];
  return P(g, 'codigo', { desafio: e.desafio, codigo: cod }).token;
}
// hora das alterações vinda do aparelho: perto do relógio simulado (07/12/2026), sempre crescente
let tique = 0;
const agora = () => Date.parse('2026-12-07T12:00:00Z') + (tique += 1000);
function base() {
  const g = S.novo();
  const token = entrar(g, C);
  const sync = (mud, acoes) => P(g, 'sync', { token, desde: 0, mudancas: mud || {}, acoes });
  return { g, token, sync };
}
function agendar(g, o) {
  return g.post(Object.assign({ acao: 'agendar', procedimento: 'microagulhamento', data: '2026-12-08', hora: '10:00', nome: 'Maria Teste', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true }, o || {}));
}

bloco('Concluir atendimento: estoque com lote, financeiro, cuidados', () => {
  const { g, token, sync } = base();
  sync({
    estoque: [
      { id: 'EAGULHA01', produto: 'Agulha 36G', unidade: 'un', lote: 'L-NOVO', validade: '2027-06-01', custo: 4, minimo: 5, updatedAt: agora() },
      { id: 'EAGULHA02', produto: 'Agulha 36G', unidade: 'un', lote: 'L-VELHO', validade: '2027-01-10', custo: 4, minimo: 5, updatedAt: agora() },
      { id: 'ESERUM001', produto: 'Sérum', unidade: 'ml', lote: 'S1', validade: '2027-03-01', custo: 2.5, updatedAt: agora() },
    ],
    movimentos: [
      { id: 'MCOMPRA01', data: '2026-12-01', estoqueId: 'EAGULHA01', produto: 'Agulha 36G', lote: 'L-NOVO', quantidade: 20, tipo: 'Compra', updatedAt: agora() },
      { id: 'MCOMPRA02', data: '2026-12-01', estoqueId: 'EAGULHA02', produto: 'Agulha 36G', lote: 'L-VELHO', quantidade: 6, tipo: 'Compra', updatedAt: agora() },
      { id: 'MCOMPRA03', data: '2026-12-01', estoqueId: 'ESERUM001', produto: 'Sérum', lote: 'S1', quantidade: 30, tipo: 'Compra', updatedAt: agora() },
    ],
  });
  agendar(g);
  const id = g.ags()[0].id;
  P(g, 'agendamento', { token, id, acaoAg: 'confirmar' });
  const assinatura = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
  const r = P(g, 'concluir', { token, id, materiais: [{ estoqueId: 'EAGULHA02', qtd: 1 }, { estoqueId: 'ESERUM001', qtd: 2.5 }, { estoqueId: 'NAOEXISTE', qtd: 1 }],
    valor: 350, forma: 'Pix', mapa: '[{"x":0.4,"y":0.3,"q":"2 U"}]', assinatura, notas: 'Pele reagiu bem' });
  verificar(r.ok && r.item.status === 'Realizado' && r.item.concluidoEm, 'concluir marca Realizado');
  const ag = g.ags()[0];
  const mats = JSON.parse(ag.materiais);
  verificar(mats.length === 2 && mats[0].lote === 'L-VELHO' && mats[1].qtd === 2.5, 'lote usado fica registrado no atendimento (frasco fracionado também)');
  verificar(ag.assinatura.startsWith('data:image/png') && ag.termoEm && ag.mapa.includes('2 U'), 'assinatura do termo e mapa de aplicação guardados');
  const usos = g.linhas('Movimentos').filter((m) => m.tipo === 'Uso');
  verificar(usos.length === 2 && Number(usos[0].quantidade) === -1 && Number(usos[1].custo) === 6.25, 'baixa no estoque com custo do material');
  const f = g.linhas('Financeiro').filter((x) => x.referencia === id);
  verificar(f.length === 1 && Number(f[0].valor) === 350 && f[0].status === 'Pago' && f[0].categoria === 'Atendimentos', 'lançamento no Financeiro');
  verificar(!!g.ultimo('maria@example.com', /Cuidados depois/) && g.ultimo('maria@example.com', /Cuidados depois/).htmlBody.includes('cuidados/microagulhamento/'), 'e-mail de cuidados com o guia do procedimento');
  const n = g.linhas('Movimentos').length;
  verificar(P(g, 'concluir', { token, id, materiais: [{ estoqueId: 'EAGULHA01', qtd: 1 }], valor: 350 }).ok && g.linhas('Movimentos').length === n && g.linhas('Financeiro').length === 1, 'concluir de novo não baixa nem lança duas vezes');
  const s = sync();
  verificar(s.dados.agendamentos[0].assinatura === 'sim', 'a imagem da assinatura não vai para o aparelho');
  // sinal já pago é descontado
  g.proc('harmonizacao-facial', { sinal: 100, preco: 1500 });
  g.config('pixChave', 'teste@example.com');
  agendar(g, { procedimento: 'harmonizacao-facial', hora: '14:00', nome: 'Bia Sinal', email: 'bia@example.com', telefone: '45999001133' });
  const id2 = g.ags().find((a) => a.nome === 'Bia Sinal').id;
  P(g, 'agendamento', { token, id: id2, acaoAg: 'sinal' });
  P(g, 'concluir', { token, id: id2, valor: 1500, pago: false, vencimento: '2026-12-20', enviarCuidados: false });
  const f2 = g.linhas('Financeiro').filter((x) => x.referencia === id2);
  verificar(f2.length === 2 && f2.some((x) => Number(x.valor) === 1400 && x.status === 'Pendente' && String(x.vencimento).startsWith('2026-12-20')), 'sinal pago é descontado; resto fica a receber');
  verificar(!g.ultimo('bia@example.com', /Cuidados depois/), 'cuidados podem não ser enviados');
});

bloco('Concluir sem internet: vai junto na sincronização', () => {
  const { g, token, sync } = base();
  agendar(g);
  const id = g.ags()[0].id;
  P(g, 'agendamento', { token, id, acaoAg: 'confirmar' });
  const r = sync({}, [{ chave: 'k1', op: 'concluir', dados: { id, valor: 200, forma: 'Dinheiro' } }]);
  verificar(r.ok && r.resultados[0].ok && r.dados.agendamentos.find((a) => a.id === id).status === 'Realizado', 'ação guardada no aparelho é feita ao sincronizar');
  verificar(r.dados.financeiro.length === 1 && r.dados.financeiro[0].forma === 'Dinheiro', 'e já volta com o lançamento');
});

bloco('Parceira: só vê e mexe no que é dela', () => {
  const { g, token, sync } = base();
  const conv = P(g, 'salvarMembro', { token, membro: { nome: 'Júlia Parceira', email: 'julia@example.com', papel: 'parceira', comissaoPct: 40 } });
  verificar(conv.ok && conv.convite && !!g.ultimo('julia@example.com', /Convite/), 'convite chega por e-mail');
  verificar(P(g, 'salvarMembro', { token, membro: { nome: 'Xavier', email: C, papel: 'parceira', ativo: 'Não' } }).ok && P(g, 'equipe', { token }).equipe.find((m) => m.email === C).papel === 'admin', 'a dona não perde o acesso de administradora');
  const tj = entrar(g, 'julia@example.com', 'JuliaSenha2026');
  verificar(!!tj, 'parceira entra com senha + código');
  agendar(g, { nome: 'Cliente da Júlia', email: 'cj@example.com', telefone: '45999002200' });
  agendar(g, { nome: 'Cliente da Camila', email: 'cc@example.com', telefone: '45999002211', hora: '15:00' });
  const ags = g.ags(), aj = ags.find((a) => a.nome === 'Cliente da Júlia'), ac = ags.find((a) => a.nome === 'Cliente da Camila');
  P(g, 'agendamento', { token, id: aj.id, acaoAg: 'confirmar' });
  sync({ agendamentos: [{ id: aj.id, profissional: 'julia@example.com', updatedAt: agora() + 10 }], financeiro: [{ id: 'FSEGREDO1', data: '2026-12-07', tipo: 'Entrada', descricao: 'Da Camila', valor: 999, status: 'Pago', updatedAt: agora() }] });
  let r = P(g, 'sync', { token: tj, desde: 0, mudancas: {} });
  verificar(r.ok && r.dados.agendamentos.length === 1 && r.dados.agendamentos[0].id === aj.id, 'vê só os atendimentos dela');
  verificar(r.dados.clientes.length === 1 && r.dados.clientes[0].nome === 'Cliente da Júlia' && !r.dados.financeiro.length, 'vê só as clientes dela e nenhum lançamento da clínica');
  verificar(P(g, 'ficha', { token: tj, clienteId: ac.clienteId }).erro === 'permissao', 'não abre a ficha de saúde de outra cliente');
  verificar(P(g, 'ficha', { token: tj, clienteId: aj.clienteId }).ok, 'abre a ficha da cliente dela (e fica registrado)');
  verificar(g.linhas('RegistroAcesso').some((x) => x.quem === 'julia@example.com'), 'acesso da parceira registrado');
  r = P(g, 'sync', { token: tj, desde: 0, mudancas: { agendamentos: [{ id: aj.id, notas: 'Nota da Júlia', data: '2027-01-01', updatedAt: agora() + 20 }], clientes: [{ id: 'CINVASAO1', nome: 'Invasão', updatedAt: agora() }] } });
  const aj2 = g.ags().find((a) => a.id === aj.id);
  verificar(aj2.notas === 'Nota da Júlia' && aj2.data === '2026-12-08', 'anota no atendimento dela, mas não muda data');
  verificar(r.rejeitados.some((x) => x.col === 'clientes' && x.erro === 'permissao'), 'não cria cliente');
  verificar(P(g, 'config', { token: tj }).erro === 'permissao' && P(g, 'equipe', { token: tj }).erro === 'permissao', 'não vê configurações nem equipe');
  verificar(P(g, 'concluir', { token: tj, id: ac.id, valor: 100 }).erro === 'permissao', 'não conclui atendimento de outra');
  const c = P(g, 'concluir', { token: tj, id: aj.id, valor: 300, forma: 'Pix', enviarCuidados: false });
  const fj = g.linhas('Financeiro').find((f) => f.referencia === aj.id);
  verificar(c.ok && fj.profissional === 'julia@example.com' && Number(fj.comissao) === 120, 'conclui o dela: lançamento com comissão de 40%');
  r = P(g, 'sync', { token: tj, desde: 0, mudancas: {} });
  verificar(r.dados.financeiro.length === 1 && r.dados.financeiro[0].id === fj.id, 'extrato dela mostra o lançamento');
});

bloco('Tarefa atribuída avisa por e-mail', () => {
  const { g, token, sync } = base();
  P(g, 'salvarMembro', { token, membro: { nome: 'Ana Recepção', email: 'ana@example.com', papel: 'admin' } });
  sync({ tarefas: [{ id: 'TTESTE001', titulo: 'Ligar para fornecedor', status: 'Aberta', responsavel: 'ana@example.com', prazo: '2026-12-10', updatedAt: agora() }] });
  verificar(!!g.ultimo('ana@example.com', /Nova tarefa/), 'responsável recebe e-mail');
  const n = g.mails.length;
  sync({ tarefas: [{ id: 'TTESTE001', titulo: 'Ligar para fornecedor', status: 'Feita', responsavel: 'ana@example.com', updatedAt: agora() + 5 }] });
  verificar(g.mails.length === n, 'não repete o e-mail ao mudar a tarefa');
});

bloco('Configurações e mensagens automáticas', () => {
  const { g, token } = base();
  const c = P(g, 'config', { token });
  verificar(c.ok && c.config.some((x) => x.chave === 'msgLembrete') && !c.config.some((x) => x.chave === 'enderecoSite'), 'lista as configurações editáveis');
  let r = P(g, 'salvarConfig', { token, valores: { segunda: '09:00-12:00, 13:00-18:00', metaFaturamento: '15000', lembrete72h: 'Não', msgLembrete: 'Oi, {nome}! Te esperamos dia {data} às {hora}.', enderecoSite: 'https://mal.example.com/' } });
  verificar(r.ok && r.salvos.length === 4, 'salva o que mudou (endereço do site não é editável)');
  verificar(g.get({ acao: 'horarios', procedimento: 'microagulhamento', inicio: '2026-12-14', fim: '2026-12-14' }).datas['2026-12-14'].slice(-1)[0] === '17:00', 'novo horário de segunda vale no site');
  r = P(g, 'salvarConfig', { token, valores: { terca: '9h às 18h', whatsapp: '123', metaAtendimentos: '-3' } });
  verificar(!r.ok && r.campos.length === 3, 'valores inválidos são recusados');
  const pv = P(g, 'previa', { token, chave: 'msgSumida', texto: 'Oi {nome}, <script>x</script>' });
  verificar(pv.ok && pv.html.includes('Oi Maria') && !pv.html.includes('<script>'), 'prévia da mensagem (com escape)');
  agendar(g, { data: '2026-12-09' });
  const id = g.ags()[0].id;
  P(g, 'agendamento', { token, id, acaoAg: 'confirmar' });
  verificar(P(g, 'mensagens', { token }).mensagens.length > 0, 'histórico de mensagens enviadas');
  g.definirAgora('2026-12-08 10:30'); g.rodar('rotinaHoraria');
  const lem = g.ultimo('maria@example.com', /amanhã/);
  verificar(lem && lem.htmlBody.includes('Oi, Maria! Te esperamos dia 09/12/2026 às 10:00.'), 'lembrete usa o texto editado');
});

bloco('Indicação: crédito para quem indicou', () => {
  const { g, token, sync } = base();
  g.config('recompensaValor', '30');
  sync({ clientes: [{ id: 'CINDICA01', nome: 'Rosa Indica', codigo: 'ROSA-7K2', updatedAt: agora() }] });
  agendar(g, { nome: 'Lia Indicada', email: 'lia@example.com', telefone: '45999003300' });
  const a = g.ags()[0];
  sync({ clientes: [{ id: a.clienteId, nome: 'Lia Indicada', indicadoPor: 'rosa-7k2', updatedAt: agora() + 10 }] });
  P(g, 'agendamento', { token, id: a.id, acaoAg: 'confirmar' });
  P(g, 'concluir', { token, id: a.id, valor: 200, enviarCuidados: false });
  verificar(Number(g.linhas('Clientes').find((c) => c.id === 'CINDICA01').credito) === 30, 'crédito de R$ 30 para quem indicou');
  verificar(g.linhas('Tarefas').some((t) => t.origem === 'indicacao' && t.titulo.includes('Rosa Indica')), 'tarefa para entregar a recompensa');
});

bloco('Rotinas do dia: aniversário, retorno, estoque', () => {
  const { g, token, sync } = base();
  sync({
    clientes: [{ id: 'CANIVER01', nome: 'Clara Aniversário', email: 'clara@example.com', nascimento: '1990-12-09', updatedAt: agora() }],
    procedimentos: [{ id: 'microagulhamento', nome: 'Microagulhamento', duracaoMin: 60, retornoDias: 30, updatedAt: agora() + 100 }],
    estoque: [{ id: 'ELUVA0001', produto: 'Luva', unidade: 'par', lote: 'LV1', validade: '2026-12-20', minimo: 10, updatedAt: agora() }],
    movimentos: [{ id: 'MLUVA0001', data: '2026-12-01', estoqueId: 'ELUVA0001', quantidade: 4, tipo: 'Compra', updatedAt: agora() }],
  });
  agendar(g);
  const a = g.ags()[0];
  P(g, 'agendamento', { token, id: a.id, acaoAg: 'confirmar' });
  P(g, 'concluir', { token, id: a.id, valor: 300, enviarCuidados: false });
  g.definirAgora('2026-12-09 08:10'); g.rodar('rotinaHoraria');
  verificar(!!g.ultimo('clara@example.com', /aniversário/i), 'e-mail de aniversário no dia');
  const est = g.ultimo(C, /Estoque/);
  verificar(est && est.htmlBody.includes('Luva') && est.htmlBody.includes('20/12/2026'), 'aviso de estoque baixo e validade próxima');
  const diarios = () => g.mails.filter((m) => /aniversário|Estoque/i.test(m.subject)).length, n = diarios();
  g.definirAgora('2026-12-09 15:00'); g.rodar('rotinaHoraria');
  verificar(diarios() === n, 'rotina do dia roda uma vez só');
  g.definirAgora('2026-12-10 08:10'); g.rodar('rotinaHoraria');
  verificar(g.mails.filter((m) => /aniversário/i.test(m.subject)).length === 1 && g.mails.filter((m) => /Estoque/.test(m.subject)).length === 1, 'não repete aniversário nem o mesmo aviso de estoque');
  g.definirAgora('2026-12-23 08:10'); g.rodar('rotinaHoraria');
  verificar(g.linhas('Tarefas').some((t) => t.origem === 'retorno' && t.titulo.includes('Maria Teste')), 'retorno: Camila recebe tarefa 15 dias antes');
  verificar(!!g.ultimo('maria@example.com', /retorno/i), 'retorno: cliente recebe convite');
  g.definirAgora('2026-12-24 08:10'); g.rodar('rotinaHoraria');
  verificar(g.linhas('Tarefas').filter((t) => t.origem === 'retorno').length === 1, 'retorno avisado uma vez só');
  const e2 = P(g, 'entrar', { email: C, senha: SENHA });
  const t2 = P(g, 'codigo', { desafio: e2.desafio, codigo: /(\d{6})$/.exec(g.ultimo(C, /Código de acesso/).subject)[1] }).token;
  P(g, 'salvarConfig', { token: t2, valores: { aniversario: 'Não' } });
  verificar(P(g, 'config', { token: t2 }).config.find((x) => x.chave === 'aniversario').valor === 'Não', 'cada mensagem liga/desliga');
});

bloco('Procedimentos editados no painel valem no site', () => {
  const { g, sync } = base();
  sync({ procedimentos: [{ id: 'microagulhamento', nome: 'Microagulhamento', duracaoMin: 120, preco: 380, sinal: 50, ativo: 'Sim', updatedAt: agora() + 100 }] });
  const pr = g.get({ acao: 'precos' });
  verificar(pr.precos.microagulhamento === 380 && pr.sinal.microagulhamento === 50, 'preço e sinal novos no site');
  const h = g.get({ acao: 'horarios', procedimento: 'microagulhamento', inicio: '2026-12-12', fim: '2026-12-12' });
  verificar(h.datas['2026-12-12'].slice(-1)[0] === '17:00', 'duração nova muda os horários livres');
  sync({ procedimentos: [{ id: 'microagulhamento', nome: 'Microagulhamento', duracaoMin: 120, ativo: 'Não', updatedAt: agora() + 200 }] });
  verificar(!g.get({ acao: 'horarios', procedimento: 'microagulhamento', inicio: '2026-12-12', fim: '2026-12-12' }).ok, 'procedimento desativado sai do agendamento');
});

bloco('Vales, lista de espera, recibo, clientes sumidas, histórico', () => {
  const { g, token, sync } = base();
  g.config('pixChave', 'teste@example.com');
  const v = g.post({ acao: 'vale', tipo: 'valor', valor: 200, de: 'Ana', emailDe: 'ana@example.com', para: 'Bia', emailPara: 'bia@example.com', aceite: true });
  verificar(v.ok, 'pedido de vale pelo site');
  let lv = P(g, 'vales', { token });
  verificar(lv.ok && lv.vales.length === 1 && lv.vales[0].status === 'Aguardando pagamento', 'painel lista os vales');
  const cod = lv.vales[0].codigo;
  verificar(P(g, 'valePago', { token, codigo: cod }).ok && !!g.ultimo('bia@example.com', /vale-presente/), 'marcar pago envia o cartão');
  verificar(P(g, 'usarVale', { token, codigo: cod, valor: 80, nota: 'Limpeza' }).saldo === 120, 'uso parcial');
  g.post({ acao: 'listaEspera', procedimento: 'microagulhamento', data: '2026-12-08', nome: 'Gabi Espera', telefone: '45999004400', email: 'gabi@example.com', aceite: true });
  const le = P(g, 'espera', { token });
  verificar(le.ok && le.espera.length === 1 && le.espera[0].nome === 'Gabi Espera', 'painel lista a fila de espera');
  verificar(P(g, 'esperaStatus', { token, id: le.espera[0].id, status: 'Agendado' }).ok && P(g, 'espera', { token }).espera[0].status === 'Agendado', 'muda a situação na fila');
  sync({ clientes: [{ id: 'CRECIBO01', nome: 'Rita Recibo', email: 'rita@example.com', cpf: '123.456.789-09', updatedAt: agora() }],
    financeiro: [{ id: 'FRECIBO01', data: '2026-12-07', tipo: 'Entrada', descricao: 'Limpeza de pele', valor: 180, status: 'Pago', pagoEm: '2026-12-07', forma: 'Pix', clienteId: 'CRECIBO01', updatedAt: agora() }] });
  const rc = P(g, 'enviarRecibo', { token, id: 'FRECIBO01' });
  const mr = g.ultimo('rita@example.com', /Recibo/);
  verificar(rc.ok && mr && mr.htmlBody.includes('R$ 180,00') && mr.htmlBody.includes('123.456.789-09'), 'recibo por e-mail com valor e CPF');
  verificar(g.linhas('Financeiro').find((f) => f.id === 'FRECIBO01').reciboEm, 'recibo fica registrado no lançamento');
  const sm = P(g, 'mensagemSumida', { token, clienteId: 'CRECIBO01', canal: 'email' });
  verificar(sm.ok && sm.item.contatoEm === '2026-12-07' && !!g.ultimo('rita@example.com', /Sentimos sua falta/), '"Sentimos sua falta" por e-mail registra o contato');
  verificar(P(g, 'registrarAcesso', { token, clienteId: 'CRECIBO01', documento: 'Termo de uso de imagem' }).ok, 'abertura de documento registrada');
  const h = P(g, 'historico', { token, clienteId: 'CRECIBO01' });
  verificar(h.ok && h.acessos.some((a) => a.acao.includes('Termo de uso de imagem')) && h.mensagens.length === 2, 'histórico mostra acessos e e-mails');
});

terminar();
