// Servidor 1.14: saúde do sistema para o vigia, e-mail quando uma rotina falha,
// depoimentos sugeridos pela pesquisa de satisfação e resumo do mês.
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
const pessoa = (o) => Object.assign({ acao: 'agendar', procedimento: 'microagulhamento', data: '2026-12-08', hora: '10:00', nome: 'Maria Teste', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true, origem: 'teste' }, o || {});
const executar = (g, t) => g.post({ acao: 'executar', t });
function confirmado(g, o) { g.post(pessoa(o)); executar(g, g.token(g.ultimo(C, /Novo pedido/), 'acao/')); }
function atendidaComPesquisa(g, o) {
  confirmado(g, o);
  const at = g.links(g.ultimo(C, /Confirmado:/)).filter((u) => u.includes('acao/')).map((u) => u.split('t=')[1]);
  g.definirAgora(o.data + ' 11:30'); executar(g, at[0]);
  g.definirAgora(o.dia2 + ' 10:00'); g.rodar('rotinaHoraria');
  return g.token(g.ultimo(o.email, /Como foi/), 'pesquisa/');
}

bloco('Saúde do sistema para o vigia (ping com saude=1)', () => {
  const g = S.novo({ soEmail: true });
  const p0 = g.get({ acao: 'ping' });
  verificar(p0.ok && p0.versao === '1.14' && p0.saude === undefined, 'ping simples continua curto (sem saúde)');
  let p = g.get({ acao: 'ping', saude: '1' });
  verificar(p.saude === 'atencao' && p.avisos.includes('rotina-parada') && p.avisos.includes('copia-atrasada'), 'sistema novo, sem rotina nem cópia: "atencao"');
  g.definirAgora('2026-12-07 09:00'); g.rodar('rotinaHoraria');
  p = g.get({ acao: 'ping', saude: '1' });
  verificar(p.saude === 'ok' && p.avisos.length === 0, 'depois da rotina (com a cópia do dia): "ok" ' + JSON.stringify(p.avisos));
  verificar(Object.keys(p).sort().join() === 'avisos,ok,saude,versao', 'resposta só com ok, versão, saúde e avisos (nenhum dado da planilha)');
  g.definirAgora('2026-12-07 13:30');
  verificar(g.get({ acao: 'ping', saude: '1' }).avisos.includes('rotina-parada'), 'rotina sem rodar há mais de 3 horas: "rotina-parada"');
  g.rodar('rotinaHoraria');
  g.props.BACKUP_ERRO = '2026-12-07 13:30 — Não tem autorização';
  verificar(g.get({ acao: 'ping', saude: '1' }).avisos.join() === 'erro-backup', 'erro guardado da cópia aparece como "erro-backup"');
  g.definirAgora('2026-12-10 09:00'); delete g.props.BACKUP_ERRO; g.config('backupDiario', 'Não'); g.rodar('rotinaHoraria');
  verificar(g.get({ acao: 'ping', saude: '1' }).saude === 'ok', 'cópia desligada pela Camila: atraso da cópia não conta');
  g.config('backupDiario', 'Sim');
  verificar(g.get({ acao: 'ping', saude: '1' }).avisos.includes('copia-atrasada'), 'cópia ligada e sem rodar há mais de 2 dias: "copia-atrasada"');
});

bloco('E-mail para a Camila quando uma rotina falha (uma vez por dia)', () => {
  const g = S.novo({ soEmail: true });
  g.config('emailAdmin', C);
  const drive = g.drive.DriveApp, orig = drive.createFolder;
  drive.createFolder = () => { throw new Error('Exception: Não tem autorização para chamar DriveApp.createFolder.'); };
  g.definirAgora('2026-12-07 09:00'); g.rodar('rotinaHoraria');
  const avisos = () => g.mails.filter((m) => m.to === C && /Atenção: Cópia de segurança falhou/.test(m.subject));
  verificar(avisos().length === 1, 'cópia falhou: a Camila recebe "Atenção: Cópia de segurança falhou hoje"');
  const m = avisos()[0];
  verificar(/autorizar/.test(m.htmlBody) && /Não tem autorização/.test(m.htmlBody) && /configuracoes\/sistema/.test(m.htmlBody), 'e-mail explica o erro, sugere "autorizar" e leva ao painel');
  g.props.DIARIA = ''; g.definirAgora('2026-12-07 10:00'); g.rodar('rotinaHoraria');
  verificar(avisos().length === 1, 'falhou de novo no mesmo dia: não repete o e-mail');
  g.definirAgora('2026-12-08 09:00'); g.rodar('rotinaHoraria');
  verificar(avisos().length === 2, 'no dia seguinte, se continuar falhando, avisa de novo');
  drive.createFolder = orig;
  g.definirAgora('2026-12-09 09:00'); g.rodar('rotinaHoraria');
  verificar(avisos().length === 2 && !g.props.BACKUP_ERRO, 'voltou a funcionar: erro some e não chega aviso');
  verificar(g.linhas('Mensagens').some((x) => x.tipo === 'aviso-falha'), 'aviso fica registrado em Mensagens');
});

bloco('Depoimentos sugeridos pela pesquisa de satisfação', () => {
  const g = S.novo({ soEmail: true });
  const t1 = atendidaComPesquisa(g, { data: '2026-12-08', dia2: '2026-12-09', hora: '10:00', nome: 'Ana Paula Souza', email: 'ana@example.com', telefone: '(45) 99900-1001' });
  verificar(g.post({ acao: 'pesquisa', t: t1, nota: '10', comentario: 'Atendimento impecável, me senti muito acolhida.', autorizaPublicar: 'Sim' }).ok, 'nota 10 com comentário e autorização');
  const t2 = atendidaComPesquisa(g, { data: '2026-12-10', dia2: '2026-12-11', hora: '10:00', nome: 'Bia Lima', email: 'bia@example.com', telefone: '(45) 99900-1002' });
  g.post({ acao: 'pesquisa', t: t2, nota: '10', comentario: 'Adorei, mas prefiro não aparecer.' });
  const t3 = atendidaComPesquisa(g, { data: '2026-12-14', dia2: '2026-12-15', hora: '10:00', nome: 'Carla Dias', email: 'carla@example.com', telefone: '(45) 99900-1003' });
  g.post({ acao: 'pesquisa', t: t3, nota: '7', comentario: 'Bom.', autorizaPublicar: 'Sim' });
  const t4 = atendidaComPesquisa(g, { data: '2026-12-16', dia2: '2026-12-17', hora: '10:00', nome: 'Dani Rocha', email: 'dani@example.com', telefone: '(45) 99900-1004' });
  g.post({ acao: 'pesquisa', t: t4, nota: '9', autorizaPublicar: 'Sim' });
  const token = P(g, 'entrar', { email: C }).token;
  const r = P(g, 'sugestoesDepoimento', { token });
  verificar(r.ok && r.sugestoes.length === 1, 'só entra quem deu 9 ou 10, escreveu comentário e autorizou (' + (r.sugestoes || []).length + ')');
  const s = r.sugestoes[0];
  verificar(s.nome === 'Ana S.' && s.nota === 10 && /impecável/.test(s.texto), 'nome sai como primeiro nome + inicial ("Ana S.")');
  verificar(!JSON.stringify(r).includes('ana@example.com') && !JSON.stringify(r).includes('99900'), 'sugestão sem e-mail nem telefone');
  verificar(P(g, 'dispensarSugestao', { token, id: s.id, publicada: true }).ok && P(g, 'sugestoesDepoimento', { token }).sugestoes.length === 0, '"Usar no site" tira da lista de sugestões');
  verificar(/^publicada/.test(g.linhas('Pesquisas').find((x) => x.id === s.id).sugestaoVista), 'fica marcado que foi publicada');
  const parc = P(g, 'salvarMembro', { token, email: 'parceira@example.com', nome: 'Parceira', papel: 'parceira', comissao: 30 });
  const tp = parc.ok ? P(g, 'entrar', { email: 'parceira@example.com' }).token : null;
  verificar(!tp || P(g, 'sugestoesDepoimento', { token: tp }).erro === 'permissao', 'parceira não vê as sugestões');
});

bloco('Resumo do mês (dia 1º)', () => {
  const g = S.novo({ soEmail: true });
  g.definirAgora('2026-11-30 09:00');
  confirmado(g, { data: '2026-12-08', hora: '10:00', origem: 'Instagram · site' });
  confirmado(g, { data: '2026-12-09', hora: '10:00', nome: 'Bia Teste', email: 'bia@example.com', telefone: '(45) 99900-2002', origem: 'Google · site' });
  const ags = g.aba('Agendamentos'), v = ags.getDataRange().getValues(), cv = v[0].indexOf('valor');
  const cs = v[0].indexOf('status'), cn = v[0].indexOf('nome');
  v.forEach((r, i) => { if (!i) return; const maria = /Maria/.test(r[cn]); ags.getRange(i + 1, cs + 1).setValue(maria ? 'Realizado' : 'Faltou'); if (maria) ags.getRange(i + 1, cv + 1).setValue(350); });
  g.definirAgora('2026-12-31 09:00'); g.props.DIARIA = ''; g.rodar('rotinaHoraria');
  verificar(!g.mails.some((m) => /^Resumo de/.test(m.subject)), 'antes do dia 1º, não manda');
  g.definirAgora('2027-01-01 09:00'); g.rodar('rotinaHoraria');
  const res = g.mails.filter((m) => /^Resumo de dezembro de 2026/.test(m.subject));
  verificar(res.length === 1 && res[0].to === C, 'dia 1º: "Resumo de dezembro de 2026" para a clínica');
  const h = res[0].htmlBody;
  verificar(/Atendimentos realizados:<\/b> 1/.test(h) && /Faltas:<\/b> 1/.test(h), 'conta realizados e faltas ' + (h.match(/Atendimentos realizados[^]*?Cancelamentos:<\/b> \d+/) || [''])[0].replace(/<[^>]+>/g, ''));
  verificar(/350,00/.test(h) && /Microagulhamento: 1x/.test(h), 'valor e procedimentos que mais renderam');
  verificar(/Clientes novas:<\/b> 0/.test(h) || /Instagram/.test(h), 'clientes novas do mês com a origem');
  g.definirAgora('2027-01-01 10:00'); g.props.DIARIA = ''; g.rodar('rotinaHoraria');
  verificar(g.mails.filter((m) => /^Resumo de dezembro/.test(m.subject)).length === 1, 'não repete no mesmo mês');
  const g2 = S.novo({ soEmail: true }); g2.config('resumoMes', 'Não');
  g2.definirAgora('2027-01-01 09:00'); g2.rodar('rotinaHoraria');
  verificar(!g2.mails.some((m) => /^Resumo de/.test(m.subject)), 'desligado em Mensagens automáticas: não manda');
});

terminar();
