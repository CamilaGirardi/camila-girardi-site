// Servidor 1.4: orçamentos (sincronização, envio, aceite pela cliente), a cliente remarca ou cancela sozinha dentro do
// prazo, campanhas por e-mail (bloqueio de termos proibidos, "não quero mais receber"), termo assinado com a
// pré-anamnese, taxas da maquininha nas Configurações e o caixa do dia.
process.env.TZ = 'UTC';
const { verificar, terminar } = require('./util');
const S = require('./simulador/servidor');

if (!S.temCodigo()) { console.log('FALHA  código do servidor não encontrado em ' + S.PASTA); process.exit(1); }
const C = S.CLINICA;
function bloco(titulo, fn) {
  console.log(titulo);
  try { fn(); } catch (e) { verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
}
const P = (g, op, d) => g.post(Object.assign({ acao: 'painel', op }, d || {}));
let tique = 0;
const agora = () => Date.parse('2026-12-07T12:00:00Z') + (tique += 1000);
function base() {
  const g = S.novo({ soEmail: true });
  const token = P(g, 'entrar', { email: C }).token;
  const sync = (mud) => P(g, 'sync', { token, desde: 0, mudancas: mud || {} });
  return { g, token, sync };
}
function confirmado(g, o) {
  const r = g.post(Object.assign({ acao: 'agendar', procedimento: 'microagulhamento', data: '2026-12-10', hora: '10:00', nome: 'Maria Teste', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true }, o || {}));
  const ag = g.ags().find((a) => a.id === r.id) || g.ags().pop();
  g.post({ acao: 'executar', t: g.token(g.ultimo(C, /Novo pedido/), 'acao/') });
  return g.ags().find((a) => a.id === ag.id);
}
const ASSINATURA = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

bloco('Orçamentos: sincroniza, envia e a cliente aceita', () => {
  const { g, token, sync } = base();
  const cli = { id: 'CORC0001', nome: 'Ana Orçamento', telefone: '45999001234', email: 'ana@example.com', updatedAt: agora() };
  const itens = JSON.stringify([{ procedimentoId: 'microagulhamento', procedimento: 'Microagulhamento', sessoes: 3, valor: 350 }, { procedimentoId: 'peeling-quimico', procedimento: 'Peeling químico', sessoes: 1, valor: 250 }]);
  const orc = { id: 'OORC0001', clienteId: cli.id, nome: cli.nome, itens, desconto: 100, total: 1200, validade: '2026-12-20', status: 'Rascunho', observacao: 'Sessões a cada 30 dias.', updatedAt: agora() };
  let r = sync({ clientes: [cli], orcamentos: [orc, Object.assign({}, orc, { id: 'OORC0002', itens: '{quebrado' })] });
  verificar(r.ok && r.rejeitados.length === 1 && r.rejeitados[0].id === 'OORC0002', 'orçamento sincroniza; itens inválidos são recusados');
  verificar(r.dados.orcamentos.length === 1 && r.dados.orcamentos[0].total === 1200, 'orçamento volta para o aparelho');
  r = P(g, 'enviarOrcamento', { token, id: orc.id });
  verificar(r.ok && r.item.status === 'Enviado' && r.item.enviadoEm, 'enviar: muda para Enviado');
  const m = g.ultimo('ana@example.com', /orçamento/i);
  verificar(m && /Microagulhamento — 3 sessões/.test(m.htmlBody) && /1\.200,00/.test(m.htmlBody) && /Desconto/.test(m.htmlBody) && /20\/12\/2026/.test(m.htmlBody), 'e-mail com itens, desconto, total e validade');
  const t = g.token(m, 'acao/');
  const info = g.get({ acao: 'link', tipo: 'acao', t });
  verificar(info.ok && info.titulo === 'Aceitar orçamento' && /Microagulhamento \(3 sessões\)/.test(info.texto), 'link do e-mail mostra o orçamento antes de aceitar');
  r = g.post({ acao: 'executar', t });
  verificar(r.ok && g.linhas('Orcamentos')[0].status === 'Aceito' && g.linhas('Orcamentos')[0].respondidoEm, 'a cliente aceita pelo link');
  verificar(!!g.ultimo(C, /Orçamento aceito: Ana/), 'a Camila recebe o aviso do aceite');
  verificar(g.post({ acao: 'executar', t }).erro === 'usado', 'link de aceite não vale duas vezes');
  verificar(P(g, 'enviarOrcamento', { token, id: orc.id }).erro === 'usado', 'orçamento aceito não é reenviado');
  sync({ clientes: [Object.assign({}, cli, { id: 'CORC0002', email: '', updatedAt: agora() })], orcamentos: [Object.assign({}, orc, { id: 'OORC0003', clienteId: 'CORC0002', updatedAt: agora() })] });
  verificar(P(g, 'enviarOrcamento', { token, id: 'OORC0003' }).erro === 'semEmail', 'sem e-mail: avisa (vai pelo WhatsApp)');
  const parc = P(g, 'salvarMembro', { token, membro: { nome: 'Parceira', email: 'parceira@example.com', papel: 'parceira', comissaoPct: 40 } });
  const tp = P(g, 'entrar', { email: 'parceira@example.com' }).token;
  verificar(parc.ok && P(g, 'sync', { token: tp, desde: 0, mudancas: {} }).dados.orcamentos.length === 0 && P(g, 'enviarOrcamento', { token: tp, id: orc.id }).erro === 'permissao', 'parceira não vê nem envia orçamentos');
});

bloco('A cliente remarca ou cancela sozinha', () => {
  const g = S.novo();
  const a = confirmado(g);
  const conf = g.ultimo('maria@example.com', /confirmado/i);
  const t = g.token(conf, 'meu-horario/');
  verificar(!!t && !g.links(conf).some((u) => u.includes('acao/')), 'confirmação traz "Remarcar ou cancelar" (meu-horario)');
  let info = g.get({ acao: 'link', tipo: 'gerenciar', t });
  verificar(info.ok && info.pode && info.prazoHoras === 24 && info.procedimento === a.procedimento && info.data === '2026-12-10', 'página mostra o horário atual e o prazo');
  const dias = Object.keys(info.datas);
  verificar(dias.length > 5 && info.datas['2026-12-10'].includes('10:00'), 'opções de horários (o próprio horário não conta como ocupado)');
  verificar(!Object.keys(info.datas).includes('2026-12-13'), 'domingo fechado não aparece');
  // outra cliente no dia 11 às 14h: este horário não pode ser escolhido
  confirmado(g, { data: '2026-12-11', hora: '14:00', nome: 'Outra', email: 'outra@example.com', telefone: '(45) 99900-7788' });
  info = g.get({ acao: 'link', tipo: 'gerenciar', t });
  verificar(!info.datas['2026-12-11'].includes('14:00'), 'horário ocupado por outra cliente não aparece');
  verificar(g.post({ acao: 'gerenciar', t, op: 'remarcar', data: '2026-12-11', hora: '14:00' }).erro === 'ocupado', 'remarcar para um horário ocupado: recusa');
  const antes = g.mails.length;
  let r = g.post({ acao: 'gerenciar', t, op: 'remarcar', data: '2026-12-11', hora: '09:00' });
  const novo = g.ags().find((x) => x.id === a.id);
  verificar(r.ok && novo.data === '2026-12-11' && novo.hora === '09:00' && novo.fim && novo.status === 'Confirmado', 'remarcar: muda dia e hora e continua confirmado');
  const novos = g.mails.slice(antes);
  verificar(novos.some((m) => m.to === 'maria@example.com' && /Horário remarcado/.test(m.subject)) && novos.some((m) => m.to === C && /Remarcado pela cliente/.test(m.subject)), 'a cliente recebe a nova confirmação e a Camila é avisada');
  verificar(novos.filter((m) => m.to === C).length === 1, 'a Camila recebe um aviso só (sem a confirmação repetida)');
  verificar(g.get({ acao: 'link', tipo: 'gerenciar', t }).erro === 'usado', 'o link antigo deixa de valer');
  const t2 = g.token(novos.find((m) => /Horário remarcado/.test(m.subject)), 'meu-horario/');
  // dentro do prazo: não pode mais
  g.definirAgora('2026-12-10 12:00');
  info = g.get({ acao: 'link', tipo: 'gerenciar', t: t2 });
  verificar(info.ok && info.pode === false && !Object.keys(info.datas).length, 'menos de 24 h antes: a página manda falar com a Camila');
  verificar(g.post({ acao: 'gerenciar', t: t2, op: 'cancelar' }).erro === 'prazo', 'menos de 24 h antes: não cancela sozinha');
  g.definirAgora('2026-12-07 12:00');
  r = g.post({ acao: 'gerenciar', t: t2, op: 'cancelar' });
  verificar(r.ok && g.ags().find((x) => x.id === a.id).status === 'Cancelado', 'cancelar: fica Cancelado');
  verificar(!!g.ultimo(C, /Cancelado pela cliente/) && !!g.ultimo('maria@example.com', /cancelado/i), 'a cliente e a Camila recebem o aviso');
  g.config('prazoRemarcarHoras', '0');
  const b = confirmado(g, { data: '2026-12-08', hora: '08:00', nome: 'Bia', email: 'bia@example.com', telefone: '(45) 99900-5566' });
  const tb = g.token(g.ultimo('bia@example.com', /confirmado/i), 'meu-horario/');
  verificar(g.get({ acao: 'link', tipo: 'gerenciar', t: tb }).pode === true && b, 'prazo configurável (0 h = até a hora do atendimento)');
  verificar(g.get({ acao: 'link', tipo: 'gerenciar', t: 'f'.repeat(64) }).erro === 'invalido', 'link inventado: inválido');
});

bloco('Campanhas por e-mail', () => {
  const { g, token, sync } = base();
  const cs = [
    { id: 'CCAMP001', nome: 'Ana Campanha', email: 'ana@example.com', telefone: '45999000001', updatedAt: agora() },
    { id: 'CCAMP002', nome: 'Bia Sem Email', email: '', telefone: '45999000002', updatedAt: agora() },
    { id: 'CCAMP003', nome: 'Carla Saiu', email: 'carla@example.com', telefone: '45999000003', semMarketing: 'Sim', updatedAt: agora() },
  ];
  sync({ clientes: cs });
  verificar(P(g, 'campanha', { token, ids: ['CCAMP001'], assunto: 'Novidade', texto: 'Resultado garantido em uma sessão!' }).erro === 'cofen', 'texto com promessa de resultado é bloqueado (Cofen)');
  verificar(P(g, 'campanha', { token, ids: ['CCAMP001'], assunto: 'Botox com desconto', texto: 'Olá {nome}, venha conhecer.' }).erro === 'cofen', '"botox" é bloqueado (usar "toxina botulínica")');
  const r = P(g, 'campanha', { token, ids: cs.map((c) => c.id), assunto: 'Hora do retorno', texto: 'Olá, {nome}!\n\nJá faz alguns meses desde o seu último cuidado. Quer agendar uma avaliação?' });
  verificar(r.ok && r.enviados === 1 && r.semEmail === 1 && r.naoQuer === 1, 'envia só para quem tem e-mail e não pediu para sair');
  const m = g.ultimo('ana@example.com', /Hora do retorno/);
  verificar(m && /Olá, Ana!/.test(m.htmlBody) && /Não quero mais receber/.test(m.htmlBody), 'personaliza o nome e traz "Não quero mais receber"');
  const t = g.token(m, 'acao/');
  verificar(g.get({ acao: 'link', tipo: 'acao', t }).titulo === 'Parar de receber novidades', 'link de sair mostra o que vai acontecer');
  verificar(g.post({ acao: 'executar', t }).ok && g.linhas('Clientes').find((c) => c.id === 'CCAMP001').semMarketing === 'Sim', 'sair da lista marca a cliente');
  const r2 = P(g, 'campanha', { token, ids: ['CCAMP001'], assunto: 'De novo', texto: 'Olá, {nome}! Temos horários.' });
  verificar(r2.enviados === 0 && r2.naoQuer === 1, 'quem saiu não recebe mais');
  verificar(g.linhas('Registro').some((x) => x.acao === 'painel:campanha'), 'campanha fica no registro do sistema');
});

bloco('Termo assinado com a pré-anamnese', () => {
  const g = S.novo();
  const a = confirmado(g);
  const t = g.token(g.ultimo('maria@example.com', /confirmado/i), 'pre-anamnese/');
  const r = g.post({ acao: 'anamnese', t, aceite: true, 'saude-1': 'nada', termo: true, assinatura: ASSINATURA });
  const ag = g.ags().find((x) => x.id === a.id);
  verificar(r.ok && ag.assinatura === ASSINATURA && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(String(ag.termoEm)), 'assinatura do termo guardada no agendamento');
  const resp = JSON.parse(g.linhas('Anamneses')[0].respostas);
  verificar(!('assinatura' in resp) && !('termo' in resp) && resp['saude-1'] === 'nada', 'a assinatura não vai junto das respostas');
  verificar(/termo de consentimento também foi assinado/.test(g.ultimo(C, /Pré-anamnese recebida/).htmlBody), 'o aviso à Camila diz que o termo foi assinado');
  const b = confirmado(g, { data: '2026-12-11', nome: 'Bia', email: 'bia@example.com', telefone: '(45) 99900-5566' });
  const tb = g.token(g.ultimo('bia@example.com', /confirmado/i), 'pre-anamnese/');
  g.post({ acao: 'anamnese', t: tb, aceite: true, termo: true, assinatura: 'data:image/png;base64,<script>' });
  verificar(!g.ags().find((x) => x.id === b.id).assinatura, 'assinatura que não é imagem PNG é ignorada');
});

bloco('Configurações: taxas da maquininha e prazo; caixa do dia', () => {
  const { g, token, sync } = base();
  let r = P(g, 'salvarConfig', { token, valores: { taxasCartao: JSON.stringify({ debito: 1.99, credito: 3.49, parcelado: 4.99 }), prazoRemarcarHoras: '48' } });
  verificar(r.ok && r.salvos.length === 2, 'salva as taxas e o prazo');
  const cat = P(g, 'catalogo', { token });
  verificar(JSON.parse(cat.config.taxasCartao).credito === 3.49 && cat.config.prazoRemarcarHoras === 48, 'o painel recebe as taxas e o prazo');
  verificar(P(g, 'salvarConfig', { token, valores: { taxasCartao: JSON.stringify({ credito: 80 }) } }).erro === 'invalido', 'taxa absurda é recusada');
  verificar(P(g, 'salvarConfig', { token, valores: { taxasCartao: '[1,2]' } }).erro === 'invalido', 'formato errado é recusado');
  r = sync({ caixa: [{ id: '2026-12-07', data: '2026-12-07', contado: JSON.stringify({ Pix: 500, Dinheiro: 80 }), diferenca: -20, quem: C, updatedAt: agora() }, { id: 'X', data: '2026-12-07', updatedAt: agora() }] });
  verificar(r.ok && r.rejeitados.length === 1 && r.dados.caixa.length === 1 && r.dados.caixa[0].diferenca === -20, 'caixa do dia sincroniza (id = data)');
});

terminar();
