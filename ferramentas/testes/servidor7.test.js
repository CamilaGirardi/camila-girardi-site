// Servidor, Etapa 7: cópia de segurança no Drive, agenda Google, resumo do dia, limpeza, situação do sistema,
// pré-anamnese pelo painel, pedidos LGPD (responder, exportar, apagar), registro de acesso e fotos.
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
function agendar(g, o) {
  return g.post(Object.assign({ acao: 'agendar', procedimento: 'microagulhamento', data: '2026-12-08', hora: '10:00', nome: 'Maria Teste', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true }, o || {}));
}
// JPEG mínimo de verdade (1×1)
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

bloco('Cópia de segurança diária no Drive (guarda 30)', () => {
  const b = base(), g = b.g;
  let token = b.token;
  verificar(P(g, 'status', { token }).backupUltimo === '', 'antes da primeira cópia: situação mostra que não há cópia');
  g.rodar('rotinaHoraria');
  const st = P(g, 'status', { token });
  verificar(st.ok && st.backupUltimo.startsWith('2026-12-07') && !st.backupErro && st.backupPasta.includes('drive.google.com'), 'a rotina das 8h em diante faz a cópia e a situação mostra a hora');
  verificar(st.gatilho === true && st.rotinaUltima.startsWith('2026-12-07') && st.versaoServidor === '1.14', 'situação: gatilho de hora em hora, última rotina e versão');
  const pasta = g.drive.DriveApp.getFolderById(g.props.PASTA_BACKUP);
  const nomes = () => { const it = pasta.getFiles(), l = []; while (it.hasNext()) l.push(it.next().getName()); return l; };
  verificar(nomes().length === 1 && /^Cópia 2026-12-07 \d\d-\d\d — Camila Girardi — Sistema$/.test(nomes()[0]), 'cópia com data no nome, numa pasta só dela');
  g.rodar('rotinaHoraria');
  verificar(nomes().length === 1, 'só uma cópia por dia');
  for (let i = 0; i < 32; i++) { g.avancar(24 * 60); g.rodar('rotinaHoraria'); }
  token = P(g, 'entrar', { email: C }).token; // a sessão dura 12 horas
  verificar(nomes().length === 30 && !nomes().some((n) => n.includes('2026-12-07')), 'guarda as 30 mais novas e manda as antigas para a lixeira');
  const r = P(g, 'backupAgora', { token });
  verificar(r.ok && r.copias === 30, 'botão "Fazer cópia agora"');
  g.config('backupDiario', 'Não');
  g.avancar(24 * 60); g.rodar('rotinaHoraria');
  token = P(g, 'entrar', { email: C }).token;
  verificar(P(g, 'status', { token }).backupUltimo === r.quando, 'desligada na configuração: não faz cópia');
  // erro aparece na situação
  delete g.drive.files[g.props.PLANILHA_ID];
  const e = P(g, 'backupAgora', { token });
  verificar(!e.ok && e.erro === 'google' && /não encontrado/i.test(e.mensagem) && P(g, 'status', { token }).backupErro, 'se der erro, aparece na situação do sistema');
});

bloco('Agenda Google da Camila: escolhida pelo e-mail, compartilhada com a conta do sistema', () => {
  const { g, token } = base();
  agendar(g);
  verificar(P(g, 'salvarConfig', { token, valores: { agendaId: 'isso não é e-mail' } }).erro === 'invalido', 'e-mail da agenda inválido é recusado');
  P(g, 'salvarConfig', { token, valores: { agendaGoogle: 'Sim', agendaId: 'Camila.Teste@Gmail.com' } });
  verificar(P(g, 'config', { token }).config.some((c) => c.chave === 'agendaId' && c.valor === 'camila.teste@gmail.com'), 'e-mail da agenda guardado (em minúsculas)');
  const r0 = P(g, 'agendaAgora', { token });
  verificar(!r0.ok && r0.erro === 'google' && /compartilhada/.test(r0.mensagem) && P(g, 'status', { token }).agendaErro, 'agenda ainda não compartilhada: erro claro na situação');
  verificar(Object.keys(g.calendar.cals.primary._events).length === 0, 'nada vai para a agenda da conta do sistema');
  const dela = g.calendar.cal('camila.teste@gmail.com', 'Camila', false); dela._listada = false;
  const r = P(g, 'agendaAgora', { token });
  verificar(r.ok && r.criados === 1 && Object.keys(dela._events).length === 1 && !P(g, 'status', { token }).agendaErro, 'compartilhada: o atendimento entra na agenda dela e o erro some');
  verificar(Object.keys(g.calendar.cals.primary._events).length === 0, 'a agenda da conta do sistema continua vazia');
  const p = g.ctx.Utilities.parseDate('2026-12-10 14:00', 'America/Sao_Paulo', 'yyyy-MM-dd HH:mm');
  dela.createEvent('Dentista', p, new Date(p.getTime() + 3600000));
  g.cache && Object.keys(g.cache).forEach((k) => delete g.cache[k]);
  const h = g.get({ acao: 'horarios', procedimento: 'microagulhamento', inicio: '2026-12-10', fim: '2026-12-10' }).datas['2026-12-10'];
  verificar(!h.includes('14:00') && h.includes('09:00'), 'compromisso da agenda dela bloqueia o horário no site');
  verificar(P(g, 'eventosGoogle', { token, inicio: '2026-12-10', fim: '2026-12-10' }).eventos.some((e) => e.titulo === 'Dentista'), 'o painel mostra os compromissos dela');
});

bloco('Agenda Google: atendimentos vão para a agenda; compromissos bloqueiam o site', () => {
  const { g, token, sync } = base();
  const cal = g.calendar.cals.primary;
  agendar(g);
  const id = g.ags()[0].id;
  g.rodar('rotinaHoraria');
  verificar(Object.keys(cal._events).length === 0, 'desligada (padrão): nada vai para a agenda');
  verificar(P(g, 'agendaAgora', { token }).erro === 'desligada', 'botão avisa que está desligada');
  P(g, 'salvarConfig', { token, valores: { agendaGoogle: 'Sim' } });
  const r = P(g, 'agendaAgora', { token });
  const evs = () => Object.values(cal._events);
  verificar(r.ok && r.criados === 1 && evs().length === 1 && evs()[0].getTitle() === '(a confirmar) Microagulhamento — Maria Teste', 'pedido aparece como "(a confirmar)"');
  verificar(g.ags()[0].eventoGoogle === evs()[0].getId() && evs()[0].getTag('cgAgendamento') === id, 'agendamento guarda o evento');
  P(g, 'agendamento', { token, id, acaoAg: 'confirmar' });
  P(g, 'agendaAgora', { token });
  verificar(evs().length === 1 && evs()[0].getTitle() === 'Microagulhamento — Maria Teste', 'confirmado: título sem "(a confirmar)", sem duplicar');
  const it = sync().dados.agendamentos[0];
  sync({ agendamentos: [Object.assign({}, it, { data: '2026-12-09', hora: '15:00', updatedAt: agora() })] });
  P(g, 'agendaAgora', { token });
  verificar(evs().length === 1 && evs()[0].getStartTime().toISOString() === '2026-12-09T18:00:00.000Z', 'mudou o horário no painel: o evento muda junto');
  P(g, 'agendamento', { token, id, acaoAg: 'cancelar' });
  g.rodar('rotinaHoraria');
  verificar(evs().length === 0 && !g.ags()[0].eventoGoogle, 'cancelado: o evento sai da agenda');
  // compromisso pessoal bloqueia o site
  const p = S.CLINICA && g.ctx.Utilities.parseDate('2026-12-10 14:00', 'America/Sao_Paulo', 'yyyy-MM-dd HH:mm');
  cal.createEvent('Dentista', p, new Date(p.getTime() + 3600000));
  cal.createAllDayEvent('Aniversário da mãe', g.ctx.Utilities.parseDate('2026-12-10 00:00', 'America/Sao_Paulo', 'yyyy-MM-dd HH:mm'));
  g.cache && Object.keys(g.cache).forEach((k) => delete g.cache[k]);
  const h = g.get({ acao: 'horarios', procedimento: 'microagulhamento', inicio: '2026-12-10', fim: '2026-12-10' }).datas['2026-12-10'];
  verificar(!h.includes('14:00') && !h.includes('13:30') && h.includes('09:00') && h.includes('16:00'), 'compromisso da agenda Google bloqueia o horário no site (evento de dia inteiro não bloqueia)');
  const ev = P(g, 'eventosGoogle', { token, inicio: '2026-12-10', fim: '2026-12-10' });
  verificar(ev.ok && ev.eventos.length === 2 && ev.eventos.some((e) => e.titulo === 'Dentista' && e.inicio === '14:00' && e.bloqueia) && ev.eventos.some((e) => e.diaTodo && !e.bloqueia), 'painel lista os compromissos (sem repetir os atendimentos)');
  const nv = P(g, 'novoAgendamento', { token, item: { id: 'AGNOVO0001', data: '2026-12-10', hora: '14:00', procedimentoId: 'microagulhamento', procedimento: 'Microagulhamento', duracaoMin: 60, nome: 'Bia', updatedAt: agora() } });
  verificar(nv.erro === 'conflito' && nv.com === 'google', 'agendar pelo painel em cima de um compromisso avisa do conflito');
  P(g, 'salvarConfig', { token, valores: { agendaBloqueia: 'Não' } });
  g.cache && Object.keys(g.cache).forEach((k) => delete g.cache[k]);
  verificar(g.get({ acao: 'horarios', procedimento: 'microagulhamento', inicio: '2026-12-10', fim: '2026-12-10' }).datas['2026-12-10'].includes('14:00'), 'com "bloqueia" desligado, o horário volta');
  verificar(P(g, 'eventosGoogle', { token, inicio: '2026-12-01', fim: '2027-03-01' }).erro === 'periodo', 'período grande demais é recusado');
});

bloco('Resumo do dia por e-mail e limpeza dos links vencidos', () => {
  const { g, token, sync } = base();
  agendar(g, { data: '2026-12-08', hora: '10:00' });
  agendar(g, { data: '2026-12-08', hora: '14:00', nome: 'Ana Dois', email: 'ana@example.com', telefone: '45999001144' });
  const [a1] = g.ags();
  P(g, 'agendamento', { token, id: a1.id, acaoAg: 'confirmar' });
  sync({ tarefas: [{ id: 'TAREFA0001', titulo: 'Ligar para fornecedor', prazo: '2026-12-08', status: 'Aberta', updatedAt: agora() }],
    financeiro: [{ id: 'FIN0000001', data: '2026-12-01', vencimento: '2026-12-08', tipo: 'Saída', descricao: 'Aluguel', valor: 1200, status: 'Pendente', updatedAt: agora() }] });
  g.rodar('rotinaHoraria'); // dia 07 já rodou às 9h
  g.definirAgora('2026-12-08 07:30');
  g.rodar('rotinaHoraria');
  verificar(!g.ultimo(C, /^Seu dia.*08\/12/), 'antes das 8h não manda o resumo');
  g.definirAgora('2026-12-08 08:05');
  g.rodar('rotinaHoraria');
  const m = g.ultimo(C, /^Seu dia.*08\/12/);
  verificar(!!m && /Seu dia: 2 atendimento\(s\) — 08\/12/.test(m.subject), 'resumo do dia chega às 8h');
  verificar(m.htmlBody.includes('10:00 — Microagulhamento — Maria Teste') && m.htmlBody.includes('(Pendente)') && m.htmlBody.includes('sem pré-anamnese'), 'lista os atendimentos com a situação e a pré-anamnese');
  verificar(m.htmlBody.includes('Ligar para fornecedor') && m.htmlBody.includes('A pagar: R$ 1.200,00') && m.htmlBody.includes('1</b> pedido(s)'), 'tarefas, contas do dia e pedidos esperando');
  g.rodar('rotinaHoraria');
  verificar(g.mails.filter((x) => /^Seu dia.*08\/12/.test(x.subject)).length === 1, 'um resumo por dia');
  // limpeza
  const antes = g.linhas('Links').length;
  verificar(antes > 0, 'há links guardados');
  g.definirAgora('2027-03-20 09:00');
  g.rodar('rotinaHoraria');
  verificar(g.linhas('Links').length === 0 && g.linhas('Registro').some((r) => r.acao === 'limpeza'), 'links vencidos há mais de 30 dias são apagados');
  g.config('resumoDiario', 'Não');
  g.definirAgora('2027-03-21 09:00');
  g.rodar('rotinaHoraria');
  verificar(!g.mails.some((x) => /^Seu dia/.test(x.subject) && x.quando > Date.parse('2027-03-21T00:00:00Z')), 'resumo desligado: não manda');
});

bloco('Pré-anamnese: novo link pelo painel e pendências', () => {
  const { g, token } = base();
  agendar(g);
  const id = g.ags()[0].id;
  verificar(P(g, 'linkAnamnese', { token, id }).erro === 'situacao' || P(g, 'linkAnamnese', { token, id }).ok, 'pedido: link pode ser gerado ou recusado pela situação');
  P(g, 'agendamento', { token, id, acaoAg: 'confirmar' });
  let pend = P(g, 'pendencias', { token });
  verificar(pend.ok && pend.semAnamnese.length === 1 && pend.semAnamnese[0].id === id && pend.revisar.length === 0, 'Início: confirmada sem pré-anamnese aparece');
  const r = P(g, 'linkAnamnese', { token, id, enviar: true });
  verificar(r.ok && r.enviado && /pre-anamnese\/\?t=[a-f0-9]{64}$/.test(r.url), 'gera link novo e manda por e-mail');
  const mail = g.ultimo('maria@example.com', /^Pré-anamnese/);
  verificar(!!mail && g.links(mail).includes(r.url), 'e-mail leva o link');
  const t = /t=([a-f0-9]{64})/.exec(r.url)[1];
  verificar(g.post({ acao: 'anamnese', t, aceite: true, alergias: 'nenhuma' }).ok, 'cliente responde pelo link');
  verificar(!g.post({ acao: 'anamnese', t, aceite: true, alergias: 'x' }).ok, 'link vale uma vez');
  pend = P(g, 'pendencias', { token });
  verificar(pend.revisar.length === 1 && pend.semAnamnese.length === 0, 'Início: pré-anamnese a revisar');
  verificar(pend.lgpd && pend.lgpd.abertos === 0 && pend.backup && pend.backup.ligado, 'pendências da dona: LGPD e cópia de segurança');
  verificar(P(g, 'linkAnamnese', { token, id: 'NAOEXISTE' }).erro === 'agendamento', 'agendamento inexistente é recusado');
});

bloco('Pedidos LGPD: listar, responder, exportar e apagar os dados', () => {
  const { g, token, sync } = base();
  agendar(g);
  const ag = g.ags()[0], cid = ag.clienteId;
  P(g, 'agendamento', { token, id: ag.id, acaoAg: 'confirmar' });
  P(g, 'salvarFicha', { token, clienteId: cid, ficha: { alergias: 'dipirona' } });
  P(g, 'salvarFoto', { token, clienteId: cid, agendamentoId: ag.id, angulo: 'frente', consentimento: true, dados: JPEG });
  sync({ financeiro: [{ id: 'FIN0000002', data: '2026-12-07', tipo: 'Entrada', descricao: 'Microagulhamento', valor: 350, status: 'Pago', clienteId: cid, updatedAt: agora() }] });
  g.post({ acao: 'lgpd', tipo: 'Cópia dos meus dados', nome: 'Maria Teste', email: 'maria@example.com', detalhes: 'Quero meus dados' });
  g.post({ acao: 'lgpd', tipo: 'Exclusão dos meus dados', nome: 'Maria Teste', email: 'maria@example.com' });
  const l = P(g, 'lgpd', { token });
  verificar(l.ok && l.pedidos.length === 2 && l.pedidos[0].tipo === 'Exclusão dos meus dados' && l.pedidos[0].sugestao === cid && l.pedidos[0].prazo === '2026-12-22', 'lista os pedidos (mais novo primeiro), com prazo e a cliente sugerida pelo e-mail');
  verificar(P(g, 'pendencias', { token }).lgpd.abertos === 2, 'Início mostra os pedidos abertos');
  const ex = P(g, 'exportarCliente', { token, clienteId: cid });
  verificar(ex.ok && ex.dados.cadastro.nome === 'Maria Teste' && ex.dados.agendamentos.length === 1 && ex.dados.fichaDeSaude.alergias === 'dipirona' && ex.dados.fotos.length === 1 && ex.dados.financeiro.length === 1 && ex.dados.mensagens.length > 0, 'exportar junta cadastro, agendamentos, ficha, fotos, financeiro e mensagens');
  verificar(!JSON.stringify(ex.dados).includes('syncAt') && ex.dados.agendamentos[0].eventoGoogle === undefined, 'sem campos internos');
  const copia = l.pedidos[1];
  verificar(P(g, 'lgpdResponder', { token, id: copia.id, status: 'Respondido', enviar: true, resposta: '' }).erro === 'resposta', 'enviar exige um texto de resposta');
  const rr = P(g, 'lgpdResponder', { token, id: copia.id, status: 'Respondido', enviar: true, resposta: 'Segue em anexo a cópia.\nAbraços.', clienteId: cid });
  verificar(rr.ok && rr.enviado && rr.pedido.status === 'Respondido' && rr.pedido.respondidoEm, 'responder marca a data e manda e-mail');
  verificar(g.ultimo('maria@example.com', /Resposta ao seu pedido/).htmlBody.includes('Segue em anexo a cópia.<br>Abraços.'), 'e-mail com a resposta');
  verificar(g.linhas('Tarefas').filter((t) => String(t.origem) === 'LGPD ' + copia.id)[0].status === 'Feita', 'a tarefa do pedido fica feita');
  verificar(P(g, 'lgpdResponder', { token, id: copia.id, status: 'Qualquer' }).erro === 'status', 'situação inválida é recusada');
  // apagar
  verificar(P(g, 'anonimizarCliente', { token, clienteId: cid, confirmacao: 'sim' }).erro === 'confirmacao', 'apagar exige digitar APAGAR');
  const ap = P(g, 'anonimizarCliente', { token, clienteId: cid, confirmacao: 'APAGAR' });
  verificar(ap.ok && ap.fotos === 1, 'apaga os dados e as fotos');
  const c = g.linhas('Clientes').find((x) => x.id === cid), a2 = g.ags()[0], f = g.linhas('Fichas').find((x) => x.clienteId === cid);
  verificar(c.nome === 'Cliente removida (LGPD)' && !c.email && !c.telefone && !c.cpf, 'cadastro sem dados pessoais');
  verificar(a2.nome === 'Cliente removida (LGPD)' && !a2.email && !a2.telefone && !f.alergias, 'agendamentos e ficha de saúde limpos');
  verificar(g.linhas('Financeiro').length === 1 && Number(g.linhas('Financeiro')[0].valor) === 350, 'lançamentos financeiros ficam (obrigação fiscal)');
  verificar(!g.linhas('Mensagens').some((m) => m.para === 'maria@example.com'), 'histórico de e-mails sem o endereço');
  verificar(g.linhas('RegistroAcesso').some((x) => x.acao === 'apagou os dados (LGPD)') && g.linhas('RegistroAcesso').some((x) => x.acao === 'exportou os dados (LGPD)'), 'exportar e apagar ficam no registro de acesso');
});

bloco('Fotos do atendimento: pasta privada, consentimento, acesso registrado', () => {
  const { g, token } = base();
  agendar(g);
  const ag = g.ags()[0], cid = ag.clienteId;
  verificar(P(g, 'salvarFoto', { token, clienteId: cid, angulo: 'frente', dados: JPEG }).erro === 'consentimento', 'sem a autorização da cliente não salva');
  verificar(P(g, 'salvarFoto', { token, clienteId: cid, angulo: 'costas', consentimento: true, dados: JPEG }).erro === 'angulo', 'ângulo fora da lista é recusado');
  verificar(P(g, 'salvarFoto', { token, clienteId: cid, angulo: 'frente', consentimento: true, dados: 'data:image/jpeg;base64,' + Buffer.from('<script>alert(1)</script>'.repeat(10)).toString('base64') }).erro === 'imagem', 'arquivo que não é JPEG é recusado');
  const r = P(g, 'salvarFoto', { token, clienteId: cid, agendamentoId: ag.id, angulo: 'perfil-direito', consentimento: true, dados: JPEG });
  verificar(r.ok && r.foto.angulo === 'perfil-direito', 'foto salva');
  const raiz = g.drive.DriveApp.getFolderById(g.props.PASTA_FOTOS), sub = raiz.getFoldersByName(cid).next(), arq = sub.getFiles().next();
  verificar(/Fotos de atendimento \(privado\)/.test(raiz.getName()) && !arq.getName().includes('Maria'), 'na pasta privada, uma subpasta por cliente, sem o nome dela no arquivo');
  const lista = P(g, 'fotos', { token, clienteId: cid });
  verificar(lista.ok && lista.fotos.length === 1, 'lista as fotos da cliente');
  const f = P(g, 'foto', { token, id: r.foto.id });
  verificar(f.ok && f.dados === JPEG, 'abre a foto');
  P(g, 'foto', { token, id: r.foto.id });
  verificar(g.linhas('RegistroAcesso').filter((x) => x.acao === 'viu fotos').length === 1 && g.linhas('RegistroAcesso').some((x) => x.acao === 'tirou foto'), 'acesso às fotos registrado (uma vez a cada 10 min)');
  // parceira sem atendimento com a cliente não vê
  P(g, 'salvarMembro', { token, membro: { nome: 'Júlia Parceira', email: 'julia@example.com', papel: 'parceira' } });
  const tj = P(g, 'entrar', { email: 'julia@example.com' }).token;
  verificar(P(g, 'fotos', { token: tj, clienteId: cid }).erro === 'permissao' && P(g, 'foto', { token: tj, id: r.foto.id }).erro === 'permissao', 'parceira que não atendeu a cliente não vê as fotos');
  verificar(P(g, 'apagarFoto', { token: tj, id: r.foto.id }).erro === 'permissao', 'parceira não apaga');
  verificar(P(g, 'apagarFoto', { token, id: r.foto.id }).ok && arq.isTrashed() && P(g, 'fotos', { token, clienteId: cid }).fotos.length === 0, 'dona apaga: arquivo vai para a lixeira');
  verificar(P(g, 'status', { token: tj }).erro === 'permissao' && P(g, 'registroAcesso', { token: tj }).erro === 'permissao' && P(g, 'lgpd', { token: tj }).erro === 'permissao', 'parceira não vê situação, registro nem LGPD');
});

bloco('Autorizar (rodar uma vez no editor)', () => {
  const { g } = base();
  { const r = g.rodar('autorizar');
    verificar(/^Pronto: Drive e Agenda autorizados\./.test(r) && g.linhas('Registro').some((x) => x.acao === 'autorizar'), 'autorizar() toca no Drive e na Agenda e fica registrado');
    verificar(/Cópia de segurança feita agora/.test(r), 'autorizar() já testa a cópia de segurança na hora');
    verificar(/Rotina de hora em hora recriada/.test(r), 'autorizar() recria a rotina de hora em hora com a autorização nova'); }
});

bloco('Registro de acesso no painel', () => {
  const { g, token } = base();
  agendar(g);
  const cid = g.ags()[0].clienteId;
  P(g, 'ficha', { token, clienteId: cid });
  const r = P(g, 'registroAcesso', { token });
  verificar(r.ok && r.itens[0].acao === 'abriu anamnese' && r.itens[0].cliente === 'Maria Teste' && r.itens[0].quem === C, 'mostra quem abriu os dados de saúde de quem, e quando');
  const s = P(g, 'registroAcesso', { token, tipo: 'sistema' });
  verificar(s.ok && s.itens.some((x) => x.acao === 'painel:so-email'), 'registro do sistema (entradas no painel e ações)');
});

bloco('Limite do tamanho: foto grande passa, outros pedidos grandes não', () => {
  const { g, token } = base();
  agendar(g);
  const cid = g.ags()[0].clienteId;
  const grande = '/9j/' + 'A'.repeat(600000);
  const r = P(g, 'salvarFoto', { token, clienteId: cid, angulo: 'frente', consentimento: true, dados: 'data:image/jpeg;base64,' + grande });
  verificar(r.erro !== 'grande', 'foto de ~600 KB não é barrada pelo tamanho');
  verificar(P(g, 'sync', { token, desde: 0, mudancas: {}, lixo: 'x'.repeat(500000) }).erro === 'grande', 'outros pedidos grandes continuam barrados');
});

terminar();
