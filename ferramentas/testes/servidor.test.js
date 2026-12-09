// Servidor: roda o código REAL (pasta privada servidor/src) no Google simulado, com relógio controlado.
// Agendamento, e-mails, links de ação, sinal Pix, lembretes, pesquisa, lista de espera, vale-presente, LGPD e proteções.
process.env.TZ = 'UTC'; // o servidor tem de acertar o fuso de Brasília sozinho
const path = require('path');
const { RAIZ, verificar, terminar } = require('./util');
const S = require('./simulador/servidor');
const Pix = require(path.join(RAIZ, 'assets/js/pix.js'));

if (!S.temCodigo()) {
  console.log('FALHA  código do servidor não encontrado em ' + S.PASTA + ' (pasta privada, fora do git).');
  process.exit(1);
}
const C = S.CLINICA;
const pessoa = (o) => Object.assign({ acao: 'agendar', procedimento: 'microagulhamento', data: '2026-12-08', hora: '10:00', nome: 'Maria Teste', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true, origem: 'teste' }, o || {});
const executar = (g, t) => g.post({ acao: 'executar', t });

function bloco(titulo, fn) {
  console.log(titulo);
  try { fn(); } catch (e) { verificar(false, 'erro inesperado: ' + (e.stack || e).toString().split('\n').slice(0, 3).join(' | ')); }
}

bloco('Configurar', () => {
  const g = S.novo();
  const abas = g.planilha().getSheets().map((s) => s.getName());
  verificar(['Config', 'Procedimentos', 'Agendamentos', 'Clientes', 'Financeiro', 'ListaEspera', 'Vales', 'PedidosLGPD', 'Pesquisas', 'Tarefas', 'Mensagens', 'Registro'].every((a) => abas.includes(a)), 'cria todas as abas');
  verificar(g.linhas('Procedimentos').length === 33, 'preenche os 33 procedimentos do site');
  g.config('pixChave', 'teste@example.com');
  g.rodar('configurar');
  verificar(g.linhas('Procedimentos').length === 33 && g.linhas('Config').filter((r) => r.chave === 'pixChave').length === 1, 'rodar de novo não duplica nada');
  verificar(g.linhas('Config').find((r) => r.chave === 'pixChave').valor === 'teste@example.com', 'rodar de novo não apaga o que a Camila mudou');
  verificar(g.triggers.filter((t) => t.getHandlerFunction() === 'rotinaHoraria').length === 1, 'um único gatilho de hora em hora');
  verificar(g.get({ acao: 'ping' }).ok, 'ping responde');
});

bloco('Horários', () => {
  const g = S.novo();
  const r = g.get({ acao: 'horarios', procedimento: 'microagulhamento', inicio: '2026-12-07', fim: '2026-12-13' });
  verificar(r.ok && !r.datas['2026-12-13'], 'domingo fechado');
  verificar(r.datas['2026-12-12'] && r.datas['2026-12-12'][0] === '08:00' && r.datas['2026-12-12'].slice(-1)[0] === '18:00', 'sábado 08:00 a 18:00 para 60 min');
  verificar(r.datas['2026-12-07'][0] === '10:00', 'hoje: só a partir de 1 h de antecedência (agora 09:00, fuso de Brasília)');
  const longo = g.get({ acao: 'horarios', procedimento: 'harmonizacao-facial', inicio: '2026-12-08', fim: '2026-12-08' });
  verificar(longo.ok && longo.datas['2026-12-08'].slice(-1)[0] === '17:00', 'procedimento de 2 h termina até 19:00');
  verificar(g.get({ acao: 'horarios', procedimento: 'nao-existe' }).erro === 'procedimento', 'procedimento desconhecido é recusado');
  const fora = g.get({ acao: 'horarios', procedimento: 'microagulhamento', inicio: '2026-12-01', fim: '2027-06-01' });
  const ds = Object.keys(fora.datas).sort();
  verificar(ds[0] === '2026-12-07' && ds.slice(-1)[0] <= '2027-01-06', 'não mostra passado nem além de 30 dias');
  g.proc('microagulhamento', { ativo: 'Não' });
  verificar(g.get({ acao: 'horarios', procedimento: 'microagulhamento' }).erro === 'procedimento', 'procedimento desativado sai do agendamento');
  const g2 = S.novo();
  g2.aba('Bloqueios').appendRow(["'2026-12-09", '', '', 'Curso']);
  g2.aba('Bloqueios').appendRow(["'2026-12-10", "'13:00", "'19:00", 'Consulta']);
  const b = g2.get({ acao: 'horarios', procedimento: 'microagulhamento', inicio: '2026-12-09', fim: '2026-12-10' });
  verificar(b.datas['2026-12-09'].length === 0, 'bloqueio de dia inteiro');
  verificar(b.datas['2026-12-10'].slice(-1)[0] === '11:30', 'bloqueio de meio período respeita o intervalo de 15 min');
});

bloco('Pedido de horário', () => {
  const g = S.novo();
  const r = g.post(pessoa({ observacao: 'x'.repeat(2000) }));
  verificar(r.ok && r.status === 'Pendente' && !r.pix, 'pedido entra como Pendente');
  const a = g.ags()[0];
  verificar(a && a.fim === '11:00' && a.observacao.length === 500 && a.telefone === '45999001122', 'grava fim, corta texto longo e limpa o telefone');
  verificar(g.ultimo('maria@example.com', /Recebemos o seu pedido/) && g.ultimo(C, /Novo pedido/), 'e-mail para a cliente e para a clínica');
  const h = g.get({ acao: 'horarios', procedimento: 'microagulhamento', inicio: '2026-12-08', fim: '2026-12-08' }).datas['2026-12-08'];
  verificar(!h.includes('09:00') && !h.includes('10:00') && !h.includes('11:00') && h.includes('08:00') && h.includes('11:30'), 'horário sai do site, com intervalo de 15 min antes e depois');
  verificar(g.post(pessoa({ nome: 'Outra', email: 'o@example.com', telefone: '45988887777' })).erro === 'ocupado', 'mesmo horário de novo: ocupado');
  verificar(g.post(pessoa({ hora: '10:15' })).erro === 'horario', 'hora fora da grade é recusada');
  verificar(g.post(pessoa({ hora: '03:00' })).erro === 'horario', 'madrugada é recusada');
  verificar(g.post(pessoa({ data: '2026-12-13', hora: '10:00' })).erro === 'horario', 'domingo é recusado');
  verificar(g.post(pessoa({ email: 'sem-arroba', hora: '14:00' })).erro === 'email', 'e-mail inválido');
  verificar(g.post(pessoa({ telefone: '123', hora: '14:00' })).erro === 'telefone', 'WhatsApp inválido');
  verificar(g.post(pessoa({ aceite: false, hora: '14:00' })).erro === 'aceite', 'sem aceite não agenda');
  verificar(g.post(pessoa({ nome: 'A', hora: '14:00' })).erro === 'nome', 'nome curto demais');
  const n = g.ags().length;
  verificar(g.post(pessoa({ hora: '15:00', empresa: 'spam' })).ok && g.ags().length === n, 'robô (campo escondido) não grava nada');
  verificar(g.post('isto não é json').erro === 'formato' && g.post({ acao: 'apagarTudo' }).erro === 'acao', 'pedido malformado ou desconhecido é recusado');
  g.post(pessoa({ hora: '16:00' }));
  verificar(g.linhas('Clientes').length === 1, 'mesma cliente não é cadastrada duas vezes');
});

bloco('Proteções', () => {
  const g = S.novo();
  verificar(g.rodar('cel_', '=HYPERLINK("x")') === '\'=HYPERLINK("x")' && g.rodar('cel_', '+5511') === "'+5511" && g.rodar('cel_', '@x') === "'@x" && g.rodar('cel_', '-1') === "'-1", 'texto que começa com = + - @ vira texto');
  g.post(pessoa({ nome: '=1+1 Maria', hora: '08:00' }));
  verificar(g.ags()[0].nome === '=1+1 Maria' && typeof g.ags()[0].nome === 'string', 'nome com fórmula fica como texto na planilha');
  let ultimo;
  for (let i = 0; i < 6; i++) ultimo = g.post(pessoa({ data: '2026-12-09', hora: ['08:00', '09:30', '11:00', '12:30', '14:00', '15:30'][i] }));
  verificar(ultimo.erro === 'limite', 'mais de 5 pedidos do mesmo contato na hora: limite');
  g.avancar(61);
  verificar(g.post(pessoa({ data: '2026-12-10', hora: '08:00' })).ok, 'depois de uma hora, volta a aceitar');
  g.estado.travaOcupada = true;
  verificar(g.post(pessoa({ data: '2026-12-11', email: 'z@example.com', telefone: '45911112222' })).erro === 'ocupado', 'servidor ocupado com outro pedido: pede para tentar de novo');
  g.estado.travaOcupada = false;
  g.estado.falhaEmail = 'falha simulada';
  const r = g.post(pessoa({ data: '2026-12-11', email: 'y@example.com', telefone: '45933334444' }));
  verificar(r.ok && g.linhas('Mensagens').some((m) => /^erro/.test(m.situacao)), 'e-mail falhou: o pedido fica gravado e a falha anotada');
  g.estado.falhaEmail = null;
  g.ctx.doGet = g.ctx.doGet; // nada
  verificar(g.get({ acao: 'link', tipo: 'acao', t: 'x'.repeat(64) }).erro === 'invalido' && g.post({ acao: 'executar', t: 'a'.repeat(64) }).erro === 'invalido', 'link inventado não faz nada');
});

bloco('Confirmar e recusar pelos links do e-mail', () => {
  const g = S.novo();
  g.post(pessoa());
  const m = g.ultimo(C, /Novo pedido/);
  const tConf = g.token(m, 'acao/'), tRec = g.token(g.ultimo(C, /Novo pedido/), 'acao/?t=' + '') && g.links(m).filter((u) => u.includes('acao/'))[1].split('t=')[1];
  const info = g.get({ acao: 'link', tipo: 'acao', t: tConf });
  verificar(info.ok && info.titulo === 'Confirmar agendamento' && /Maria Teste/.test(info.texto), 'a página do link mostra o que vai acontecer antes do clique');
  verificar(g.ags()[0].status === 'Pendente', 'abrir o link não muda nada (só o botão)');
  const r = executar(g, tConf);
  verificar(r.ok && g.ags()[0].status === 'Confirmado', 'botão confirma');
  const conf = g.ultimo('maria@example.com', /confirmado/i);
  verificar(conf && conf.attachments && /BEGIN:VCALENDAR/.test(conf.attachments[0].getDataAsString()), 'cliente recebe a confirmação com convite .ics');
  verificar(/DTSTART:20261208T130000Z/.test(conf.attachments[0].getDataAsString()), 'convite no horário certo (10:00 de Brasília = 13:00 UTC)');
  verificar(g.links(conf).some((u) => /pre-anamnese\/\?t=/.test(u)), 'confirmação traz o link da pré-anamnese');
  verificar(executar(g, tConf).erro === 'usado', 'o mesmo link não funciona duas vezes');
  verificar(executar(g, tRec).erro === 'usado', 'recusar depois de confirmado não funciona');

  const g2 = S.novo();
  g2.post(pessoa());
  g2.post({ acao: 'listaEspera', procedimento: 'microagulhamento', data: '2026-12-08', nome: 'Joana Espera', email: 'joana@example.com', telefone: '' });
  // ocupa o resto do dia para a lista ter motivo de esperar não importa: o aviso sai quando há horário livre
  const rec = g2.links(g2.ultimo(C, /Novo pedido/)).filter((u) => u.includes('acao/'))[1].split('t=')[1];
  verificar(executar(g2, rec).ok && g2.ags()[0].status === 'Recusado', 'recusar muda a situação');
  verificar(g2.ultimo('maria@example.com', /Sobre o seu pedido/), 'cliente é avisada da recusa');
  verificar(g2.get({ acao: 'horarios', procedimento: 'microagulhamento', inicio: '2026-12-08', fim: '2026-12-08' }).datas['2026-12-08'].includes('10:00'), 'horário volta a ficar livre');
  const aviso = g2.ultimo('joana@example.com', /Abriu horário/);
  verificar(aviso && g2.links(aviso).some((u) => /agendar\/\?procedimento=microagulhamento&data=2026-12-08/.test(u)), 'lista de espera do dia recebe o aviso com o link');
  verificar(g2.linhas('ListaEspera')[0].status === 'Avisado', 'lista de espera marcada como avisada');
});

bloco('Lista de espera', () => {
  const g = S.novo();
  const base = { acao: 'listaEspera', procedimento: 'microagulhamento', data: '2026-12-08', nome: 'Ana', email: 'ana@example.com' };
  verificar(g.post(base).ok && g.post(base).ok && g.linhas('ListaEspera').length === 1, 'entra uma vez só (repetido é ignorado)');
  verificar(g.post(Object.assign({}, base, { email: '', telefone: '' })).erro === 'contato', 'sem e-mail nem WhatsApp não entra');
  verificar(g.post(Object.assign({}, base, { data: '2026-12-01' })).erro === 'data', 'data passada não entra');
  g.definirAgora('2026-12-09 09:00');
  g.rodar('rotinaHoraria');
  verificar(g.linhas('ListaEspera')[0].status === 'Encerrado', 'depois do dia, a espera é encerrada');
});

bloco('Sinal via Pix', () => {
  const g = S.novo();
  g.config('pixChave', '(45) 99999-1249');
  g.proc('harmonizacao-facial', { sinal: 100, preco: 1500 });
  const pr = g.get({ acao: 'precos' });
  verificar(pr.ok && pr.precos['harmonizacao-facial'] === 1500 && pr.sinal['harmonizacao-facial'] === 100, 'preços e sinais chegam ao site');
  const r = g.post(pessoa({ procedimento: 'harmonizacao-facial', data: '2026-12-10', hora: '14:00' }));
  verificar(r.ok && r.status === 'Aguardando sinal' && r.pix && Pix.validar(r.pix.codigo), 'pedido com sinal: Aguardando sinal + Pix válido');
  verificar(r.pix.codigo.includes('5406100.00') && r.pix.codigo.includes('+5545999991249'), 'Pix com valor de R$ 100,00 e chave do telefone');
  const a = g.ags()[0];
  verificar(a.sinalPrazo === '2026-12-08 09:00', 'prazo do sinal: 24 h');
  verificar(/sinal de R\$ 100,00/.test(g.ultimo('maria@example.com').htmlBody) && g.ultimo('maria@example.com').htmlBody.includes(r.pix.codigo), 'e-mail da cliente traz o Pix copia e cola');
  const tSinal = g.token(g.ultimo(C, /Novo pedido/), 'acao/');
  verificar(g.get({ acao: 'link', tipo: 'acao', t: tSinal }).titulo === 'Sinal recebido', 'clínica recebe o botão "Sinal recebido"');
  verificar(executar(g, tSinal).ok && g.ags()[0].status === 'Confirmado', 'sinal recebido confirma o agendamento');
  const f = g.linhas('Financeiro');
  verificar(f.length === 1 && f[0].valor === 100 && f[0].status === 'Pago' && f[0].referencia === a.id, 'lançamento do sinal no Financeiro');

  // prazo vencido
  const g2 = S.novo();
  g2.config('pixChave', 'camila@example.com');
  g2.proc('harmonizacao-facial', { sinal: 100 });
  g2.post(pessoa({ procedimento: 'harmonizacao-facial', data: '2026-12-10', hora: '14:00' }));
  g2.post({ acao: 'listaEspera', procedimento: 'microagulhamento', data: '2026-12-10', nome: 'Bia', email: 'bia@example.com' });
  g2.definirAgora('2026-12-08 08:00'); g2.rodar('rotinaHoraria');
  verificar(g2.ags()[0].status === 'Aguardando sinal', 'antes do prazo, nada muda');
  g2.definirAgora('2026-12-08 09:05'); g2.rodar('rotinaHoraria');
  verificar(g2.ags()[0].status === 'Expirado', 'prazo vencido: horário liberado');
  verificar(g2.ultimo('maria@example.com', /Horário liberado/) && g2.ultimo(C, /Sinal não pago/), 'cliente e clínica avisadas');
  verificar(g2.ultimo('bia@example.com', /Abriu horário/), 'lista de espera avisada');
  verificar(g2.get({ acao: 'horarios', procedimento: 'harmonizacao-facial', inicio: '2026-12-10', fim: '2026-12-10' }).datas['2026-12-10'].includes('14:00'), 'horário volta para o site');

  const g3 = S.novo();
  g3.proc('harmonizacao-facial', { sinal: 100 });
  verificar(g3.post(pessoa({ procedimento: 'harmonizacao-facial' })).status === 'Pendente', 'sem chave Pix na planilha, não cobra sinal');
  const g4 = S.novo();
  g4.config('pixChave', 'camila@example.com');
  g4.proc('harmonizacao-facial', { sinal: 100 });
  g4.post(pessoa({ procedimento: 'harmonizacao-facial', data: '2026-12-07', hora: '15:00' }));
  verificar(g4.ags()[0].sinalPrazo === '2026-12-07 13:00', 'atendimento no mesmo dia: prazo até 2 h antes');
});

function confirmado(g, o) {
  g.post(pessoa(o));
  executar(g, g.token(g.ultimo(C, /Novo pedido/), 'acao/'));
}

bloco('Lembretes (72 h, 24 h e manhã do dia)', () => {
  const g = S.novo();
  confirmado(g, { data: '2026-12-14', hora: '15:00' }); // segunda seguinte
  const lembretes = () => g.emailsPara('maria@example.com').filter((m) => /chegando|amanhã|Hoje/.test(m.subject));
  g.definirAgora('2026-12-11 14:00'); g.rodar('rotinaHoraria');
  verificar(lembretes().length === 0, 'antes de 72 h: nada');
  g.definirAgora('2026-12-11 15:00'); g.rodar('rotinaHoraria'); g.definirAgora('2026-12-11 16:00'); g.rodar('rotinaHoraria');
  verificar(lembretes().length === 1 && /chegando/.test(lembretes()[0].subject), '72 h antes: um lembrete (uma vez só)');
  const lem = lembretes()[0];
  verificar(g.links(lem).filter((u) => u.includes('acao/')).length === 1 && g.links(lem).some((u) => /meu-horario\/\?t=[a-f0-9]{64}$/.test(u)), 'lembrete traz "Confirmo presença" e "Remarcar ou cancelar"');
  verificar(/politica-de-faltas/.test(lem.htmlBody), 'lembrete traz a política de faltas');
  g.definirAgora('2026-12-13 15:00'); g.rodar('rotinaHoraria'); g.definirAgora('2026-12-13 17:00'); g.rodar('rotinaHoraria');
  verificar(lembretes().length === 2 && /amanhã/.test(lembretes()[1].subject), '24 h antes: um lembrete');
  g.definirAgora('2026-12-14 06:00'); g.rodar('rotinaHoraria');
  verificar(lembretes().length === 2, 'antes das 7 h do dia: nada');
  g.definirAgora('2026-12-14 07:00'); g.rodar('rotinaHoraria'); g.definirAgora('2026-12-14 08:00'); g.rodar('rotinaHoraria');
  verificar(lembretes().length === 3 && /Hoje/.test(lembretes()[2].subject), 'manhã do dia: um lembrete');
  g.definirAgora('2026-12-14 16:00'); g.rodar('rotinaHoraria');
  verificar(lembretes().length === 3, 'depois do horário: nada');

  // presença e remarcar
  const tPres = g.token(lem, 'acao/');
  verificar(g.get({ acao: 'link', tipo: 'acao', t: tPres }).erro === 'expirado', 'links do lembrete vencem no horário do atendimento');
  const g2 = S.novo();
  confirmado(g2, { data: '2026-12-14', hora: '15:00' });
  g2.definirAgora('2026-12-11 15:00'); g2.rodar('rotinaHoraria');
  const l2 = g2.ultimo('maria@example.com', /chegando/);
  const [tp] = g2.links(l2).filter((u) => u.includes('acao/')).map((u) => u.split('t=')[1]);
  const tr = g2.ctx.novoLink_('acao', g2.ags()[0].id, 'remarcar', '2026-12-14 15:00'); // link antigo (e-mails de antes da versão 1.4)
  verificar(executar(g2, tp).ok && g2.ags()[0].presenca === 'Confirmada' && g2.ultimo(C, /Presença confirmada/), 'Confirmo presença: anota e avisa a clínica');
  g2.definirAgora('2026-12-13 15:00'); g2.rodar('rotinaHoraria');
  const l24 = g2.ultimo('maria@example.com', /amanhã/);
  verificar(l24 && !g2.links(l24).some((u) => u.includes('acao/') && g2.get({ acao: 'link', tipo: 'acao', t: u.split('t=')[1] }).titulo === 'Confirmar presença'), 'quem já confirmou não recebe o botão de novo');
  verificar(executar(g2, tr).ok && g2.ags()[0].presenca === 'Quer remarcar' && g2.ags()[0].status === 'Confirmado', 'Preciso remarcar (links antigos): avisa a clínica e mantém o horário até a Camila decidir');
  verificar(g2.links(g2.ultimo(C, /Quer remarcar/)).some((u) => u.startsWith('https://wa.me/5545999001122')), 'clínica recebe o atalho do WhatsApp da cliente');

  const g3 = S.novo();
  g3.config('lembrete72h', 'Não'); g3.config('lembrete24h', 'Não'); g3.config('lembreteDia', 'Não');
  confirmado(g3, { data: '2026-12-14', hora: '15:00' });
  ['2026-12-11 15:00', '2026-12-13 15:00', '2026-12-14 07:00'].forEach((h) => { g3.definirAgora(h); g3.rodar('rotinaHoraria'); });
  verificar(!g3.emailsPara('maria@example.com').some((m) => /chegando|amanhã|Hoje/.test(m.subject)), 'lembretes desligados na planilha: nenhum');

  const g4 = S.novo();
  confirmado(g4, { data: '2026-12-08', hora: '10:00' }); // amanhã: pedido feito há menos de 26 h
  g4.definirAgora('2026-12-07 10:00'); g4.rodar('rotinaHoraria');
  g4.definirAgora('2026-12-08 07:00'); g4.rodar('rotinaHoraria');
  const l4 = g4.emailsPara('maria@example.com').filter((m) => /chegando|amanhã|Hoje/.test(m.subject));
  verificar(l4.length === 1 && /Hoje/.test(l4[0].subject), 'agendado para amanhã: só o lembrete da manhã (sem repetir)');
});

bloco('Realizado, falta e pesquisa de satisfação', () => {
  const g = S.novo();
  g.config('avaliarGoogle', 'https://g.page/r/teste/review');
  confirmado(g, { data: '2026-12-08', hora: '10:00' });
  const atalhos = g.links(g.ultimo(C, /Confirmado:/)).filter((u) => u.includes('acao/')).map((u) => u.split('t=')[1]);
  verificar(atalhos.length === 3, 'clínica recebe Realizado / Faltou / Cancelar');
  g.definirAgora('2026-12-08 11:30');
  verificar(executar(g, atalhos[0]).ok && g.ags()[0].status === 'Realizado', 'Realizado');
  verificar(executar(g, atalhos[1]).erro === 'usado', 'depois de realizado, "Faltou" não vale mais');
  g.rodar('rotinaHoraria');
  verificar(!g.ultimo('maria@example.com', /Como foi/), 'no mesmo dia, ainda não manda a pesquisa');
  g.definirAgora('2026-12-09 09:00'); g.rodar('rotinaHoraria');
  verificar(!g.ultimo('maria@example.com', /Como foi/), 'no dia seguinte, antes das 10 h, não manda');
  g.definirAgora('2026-12-09 10:00'); g.rodar('rotinaHoraria'); g.definirAgora('2026-12-09 11:00'); g.rodar('rotinaHoraria');
  const pes = g.emailsPara('maria@example.com').filter((m) => /Como foi/.test(m.subject));
  verificar(pes.length === 1, 'no dia seguinte: pesquisa enviada uma vez');
  const t = g.token(pes[0], 'pesquisa/');
  const info = g.get({ acao: 'link', tipo: 'pesquisa', t });
  verificar(info.ok && info.nome === 'Maria', 'link da pesquisa válido e personalizado');
  verificar(g.get({ acao: 'link', tipo: 'anamnese', t }).erro === 'invalido', 'link de pesquisa não serve para a anamnese');
  verificar(g.post({ acao: 'pesquisa', t, nota: '11' }).erro === 'nota', 'nota fora de 0–10 é recusada');
  const r = g.post({ acao: 'pesquisa', t, nota: '10', comentario: 'Amei!' });
  verificar(r.ok && r.convite === 'https://g.page/r/teste/review', 'nota 10: convite para avaliar no Google');
  verificar(g.post({ acao: 'pesquisa', t, nota: '10' }).erro === 'usado', 'link de uso único');
  verificar(g.linhas('Pesquisas')[0].nota === 10, 'resposta gravada');

  const g2 = S.novo();
  confirmado(g2, { data: '2026-12-08', hora: '10:00' });
  const at2 = g2.links(g2.ultimo(C, /Confirmado:/)).filter((u) => u.includes('acao/')).map((u) => u.split('t=')[1]);
  executar(g2, at2[0]); g2.definirAgora('2026-12-09 10:00'); g2.rodar('rotinaHoraria');
  const r2 = g2.post({ acao: 'pesquisa', t: g2.token(g2.ultimo('maria@example.com', /Como foi/), 'pesquisa/'), nota: '4', comentario: 'Esperei muito' });
  verificar(r2.ok && !r2.convite, 'nota baixa: sem convite para o Google');
  verificar(g2.linhas('Tarefas').some((x) => /nota 4/.test(x.titulo)) && g2.ultimo(C, /nota 4/), 'nota baixa: tarefa e alerta para a clínica');

  const g3 = S.novo();
  confirmado(g3, { data: '2026-12-08', hora: '10:00' });
  const at3 = g3.links(g3.ultimo(C, /Confirmado:/)).filter((u) => u.includes('acao/')).map((u) => u.split('t=')[1]);
  verificar(executar(g3, at3[1]).ok && g3.ags()[0].status === 'Faltou', 'Faltou');
  g3.definirAgora('2026-12-09 10:00'); g3.rodar('rotinaHoraria');
  verificar(!g3.ultimo('maria@example.com', /Como foi/), 'quem faltou não recebe pesquisa');
});

bloco('Pré-anamnese', () => {
  const g = S.novo();
  confirmado(g);
  const t = g.token(g.ultimo('maria@example.com', /confirmado/i), 'pre-anamnese/');
  verificar(g.get({ acao: 'link', tipo: 'anamnese', t }).ok, 'link da confirmação vale');
  verificar(g.post({ acao: 'anamnese', t, 'pergunta-sobre-saude-1': 'Tenho alergia a dipirona' }).erro === 'aceite', 'sem aceite não grava');
  const r = g.post({ acao: 'anamnese', t, aceite: 'on', 'pergunta-sobre-saude-1': 'Tenho alergia a dipirona', 'campo estranho!': 'x' });
  const n = g.linhas('Anamneses')[0];
  verificar(r.ok && JSON.parse(n.respostas)['pergunta-sobre-saude-1'] === 'Tenho alergia a dipirona' && !('campo estranho!' in JSON.parse(n.respostas)), 'respostas gravadas (só campos conhecidos)');
  const aviso = g.ultimo(C, /Pré-anamnese recebida/);
  verificar(aviso && !/dipirona/.test(aviso.htmlBody), 'e-mail para a clínica NÃO leva dado de saúde');
  verificar(g.post({ acao: 'anamnese', t, aceite: 'on' }).erro === 'usado', 'link de uso único');
});

bloco('Vale-presente', () => {
  const g = S.novo();
  g.config('pixChave', 'camila@example.com');
  const base = { acao: 'vale', tipo: 'valor', valor: 200, de: 'Paula', emailDe: 'paula@example.com', para: 'Rita Souza', emailPara: 'rita@example.com', mensagem: 'Feliz aniversário!' };
  verificar(g.post(Object.assign({}, base, { valor: 20 })).erro === 'valor', 'valor mínimo de R$ 50');
  const r = g.post(base);
  verificar(r.ok && /^VP-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(r.codigo) && Pix.validar(r.pix.codigo) && r.pix.codigo.includes('5406200.00'), 'pedido gera código único e Pix de R$ 200');
  verificar(g.linhas('Vales')[0].status === 'Aguardando pagamento', 'vale aguardando pagamento');
  verificar(!g.ultimo('rita@example.com'), 'quem recebe só ganha o e-mail depois do pagamento');
  const t = g.token(g.ultimo(C, /Novo vale/), 'acao/');
  verificar(g.get({ acao: 'link', tipo: 'acao', t }).titulo === 'Pagamento do vale recebido', 'clínica recebe o botão de pagamento recebido');
  verificar(executar(g, t).ok, 'pagamento confirmado');
  const v = g.linhas('Vales')[0];
  verificar(v.status === 'Pago' && v.saldo === 200 && v.validade === '2027-06-07', 'vale pago, saldo R$ 200, validade de 6 meses');
  verificar(g.linhas('Financeiro').some((f) => f.valor === 200 && f.referencia === r.codigo), 'entrada no Financeiro');
  const presente = g.ultimo('rita@example.com', /vale-presente/);
  verificar(presente && presente.htmlBody.includes(r.codigo) && /Feliz aniversário/.test(presente.htmlBody), 'quem recebe ganha o vale por e-mail, com a mensagem');
  verificar(executar(g, t).erro === 'usado', 'botão não funciona duas vezes');
  let u = g.rodar('usarVale_', r.codigo, 80, 'Limpeza');
  verificar(u.ok && u.saldo === 120 && g.linhas('Vales')[0].status === 'Usado parcialmente', 'uso parcial: sobra R$ 120');
  verificar(g.rodar('usarVale_', r.codigo, 500).erro === 'valor', 'não usa mais que o saldo');
  u = g.rodar('usarVale_', r.codigo.toLowerCase(), 120);
  verificar(u.ok && u.saldo === 0 && g.linhas('Vales')[0].status === 'Usado', 'uso do resto: vale usado');
  verificar(g.rodar('usarVale_', r.codigo, 10).erro === 'usado', 'vale usado não vale de novo');

  const r2 = g.post(Object.assign({}, base, { valor: 100, emailDe: 'outra@example.com' }));
  executar(g, g.token(g.ultimo(C, /Novo vale/), 'acao/'));
  g.definirAgora('2027-06-08 10:00');
  verificar(g.rodar('usarVale_', r2.codigo, 50).erro === 'expirado', 'vale vencido não é aceito');

  const g2 = S.novo();
  g2.config('pixChave', 'camila@example.com');
  const r3 = g2.post(Object.assign({}, base, { tipo: 'procedimento', procedimento: 'limpeza-de-pele' }));
  verificar(r3.ok && !r3.pix && /combinar o pagamento/.test(g2.ultimo('paula@example.com').htmlBody), 'procedimento sem preço: sem Pix, a Camila combina o valor');
  g2.proc('limpeza-de-pele', { preco: 220 });
  const r4 = g2.post(Object.assign({}, base, { tipo: 'procedimento', procedimento: 'limpeza-de-pele', emailDe: 'x@example.com' }));
  verificar(r4.pix && r4.pix.codigo.includes('5406220.00'), 'procedimento com preço: Pix com o preço da planilha');
  verificar(g2.post(Object.assign({}, base, { emailPara: 'errado' })).erro === 'email', 'e-mail de quem recebe é conferido');
});

bloco('LGPD', () => {
  const g = S.novo();
  verificar(g.post({ acao: 'lgpd', tipo: 'Apagar o banco', nome: 'Maria', email: 'maria@example.com' }).erro === 'tipo', 'tipo de pedido desconhecido é recusado');
  const r = g.post({ acao: 'lgpd', tipo: 'Exclusão dos meus dados', nome: 'Maria Teste', email: 'maria@example.com', detalhes: 'Quero apagar' });
  const p = g.linhas('PedidosLGPD')[0];
  verificar(r.ok && p.prazo === '2026-12-22' && p.status === 'Aberto', 'pedido gravado com prazo de 15 dias');
  verificar(g.linhas('Tarefas').some((x) => /LGPD/.test(x.titulo) && x.prazo === '2026-12-22'), 'tarefa criada com o prazo');
  verificar(g.ultimo(C, /Pedido LGPD/) && g.ultimo('maria@example.com', /Recebemos o seu pedido sobre dados/), 'avisos para a clínica e para quem pediu');
});

bloco('Preços no site', () => {
  const g = S.novo();
  g.proc('depilacao-a-laser:pequena', { preco: 90 });
  g.proc('depilacao-a-laser:grande', { preco: 250 });
  g.proc('avaliacao-facial', { preco: 'Cortesia' });
  const pr = g.get({ acao: 'precos' }).precos;
  verificar(pr['depilacao-a-laser'] === 'a partir de R$ 90,00', 'procedimento com variações: "a partir de"');
  verificar(pr['avaliacao-facial'] === 'Cortesia', 'texto livre no preço');
  verificar(!('microagulhamento' in pr), 'sem preço na planilha: não aparece');
});

bloco('E-mails', () => {
  const g = S.novo();
  g.post(pessoa({ nome: '<script>alert(1)</script> Maria' }));
  const m = g.ultimo(C, /Novo pedido/);
  verificar(!/<script>/.test(m.htmlBody) && /&lt;script&gt;/.test(m.htmlBody), 'texto da cliente é escapado no HTML do e-mail');
  verificar(m.name === 'Camila Girardi Estética Avançada' && g.ultimo('maria@example.com').replyTo === C, 'remetente com o nome da clínica e resposta para o e-mail dela');
  verificar(/email-logo\.png/.test(m.htmlBody) && m.body && !/<div/.test(m.body), 'e-mail com logo e versão em texto simples');
  verificar(g.linhas('Mensagens').length >= 2, 'e-mails anotados na aba Mensagens');
  g.estado.cota = 0;
  g.post(pessoa({ hora: '15:00' }));
  verificar(g.linhas('Mensagens').some((x) => /cota/.test(x.situacao)), 'cota de e-mail acabou: anota sem quebrar');
});

terminar();
