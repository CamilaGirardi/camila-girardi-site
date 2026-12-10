// Servidor 1.10: vitrine do site — textos da Camila, avaliações publicadas, biblioteca do Instagram e galeria de antes e depois.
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
function base() {
  const g = S.novo({ soEmail: true });
  const token = P(g, 'entrar', { email: C }).token;
  P(g, 'salvarMembro', { token, membro: { nome: 'Júlia Parceira', email: 'julia@example.com', papel: 'parceira' } });
  const tj = P(g, 'entrar', { email: 'julia@example.com' }).token;
  return { g, token, tj };
}
const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
const vitrine = (g) => { g.cache && Object.keys(g.cache).forEach((k) => delete g.cache[k]); return g.get({ acao: 'vitrine' }); };

bloco('Vitrine vazia e textos do site', () => {
  const { g, token, tj } = base();
  const v0 = g.get({ acao: 'vitrine' });
  verificar(v0.ok && v0.sobre.texto === '' && v0.biblioteca.length === 0 && v0.galeria.length === 0 && v0.temas.includes('Harmonização'), 'vitrine responde vazia, com os temas padrão');
  const dep = JSON.stringify([{ texto: 'Atendimento incrível, super cuidadosa.', nome: 'Ana P.' }]);
  const r = P(g, 'salvarConfig', { token, valores: { sobreTexto: 'Sou enfermeira esteta há 8 anos.\nAmo cuidar de pele.', sobreFormacao: 'Enfermagem — Unioeste\n\nPós em Estética Avançada', depoimentos: dep } });
  verificar(r.ok, 'salva os textos do site');
  const v = g.get({ acao: 'vitrine' });
  verificar(v.sobre.texto.startsWith('Sou enfermeira') && v.sobre.formacao.length === 2 && v.depoimentos[0].nome === 'Ana P.', 'vitrine mostra o texto novo na hora (cache limpo ao salvar)');
  verificar(P(g, 'salvarConfig', { token, valores: { depoimentos: '[{"texto":1}]' } }).erro === 'invalido', 'avaliação mal formada é recusada');
  verificar(P(g, 'salvarConfig', { token: tj, valores: { sobreTexto: 'x' } }).erro === 'permissao', 'parceira não muda os textos');
});

bloco('Biblioteca do Instagram', () => {
  const { g, token, tj } = base();
  const novo = (o) => P(g, 'salvarBiblioteca', { token, item: Object.assign({ link: 'https://www.instagram.com/reel/DAbc123xyz/?igsh=abc', titulo: 'Botox: mitos e verdades', resumo: 'O que é verdade sobre a toxina.', tema: 'Toxina botulínica', procedimentoId: 'microagulhamento', destaque: true, data: '2026-11-20' }, o || {}) });
  const r = novo();
  verificar(r.ok && r.item.tipo === 'reel' && r.item.codigo === 'DAbc123xyz' && r.item.link === 'https://www.instagram.com/reel/DAbc123xyz/', 'reel salvo com link limpo (sem rastreio)');
  verificar(novo({ link: 'https://instagram.com/enfcamilagirardi/p/DAbc123xyz/' }).erro === 'repetido', 'o mesmo post não entra duas vezes');
  const p2 = novo({ link: 'https://www.instagram.com/p/Cxyz98765/', titulo: 'Cuidados com o sol', tema: 'Cuidados', procedimentoId: '', destaque: false, data: '2026-12-01' });
  verificar(p2.ok && p2.item.tipo === 'post', 'post salvo');
  const ruim = novo({ link: 'https://evil.com/p/abc', titulo: '', tema: '' });
  verificar(ruim.erro === 'invalido' && ['link', 'titulo', 'tema'].every((c) => ruim.campos.includes(c)), 'link de fora do Instagram, sem título ou sem tema: recusado e avisa os campos');
  verificar(novo({ link: 'https://www.instagram.com/p/Qwerty123/', procedimentoId: 'nao-existe' }).campos.includes('procedimentoId'), 'procedimento inexistente é recusado');
  verificar(novo({ link: 'javascript:alert(1)//instagram.com/p/abcde/' }).erro === 'invalido', 'link com javascript é recusado');
  const v = vitrine(g);
  verificar(v.biblioteca.length === 2 && v.biblioteca[0].codigo === 'Cxyz98765' && v.biblioteca[1].proc === 'microagulhamento' && v.biblioteca[1].destaque === true, 'vitrine lista do mais novo para o mais antigo, com o procedimento do site');
  verificar(!JSON.stringify(v).includes(C) && !('quem' in v.biblioteca[0]), 'vitrine não mostra quem cadastrou');
  const ed = P(g, 'salvarBiblioteca', { token, item: Object.assign({}, r.item, { titulo: 'Botox: 5 mitos' }) });
  verificar(ed.ok && ed.item.id === r.item.id && vitrine(g).biblioteca.some((x) => x.titulo === 'Botox: 5 mitos'), 'editar muda o item');
  verificar(P(g, 'salvarBiblioteca', { token: tj, item: { link: 'https://www.instagram.com/p/Zzzzz1/', titulo: 'a', tema: 'b' } }).erro === 'permissao' && P(g, 'biblioteca', { token: tj }).erro === 'permissao', 'parceira não mexe na biblioteca');
  verificar(P(g, 'apagarBiblioteca', { token, id: r.item.id }).ok && vitrine(g).biblioteca.length === 1 && P(g, 'biblioteca', { token }).itens.length === 1, 'tirar da biblioteca some do site');
  P(g, 'salvarConfig', { token, valores: { temasBiblioteca: 'Pele, Rotina' } });
  verificar(JSON.stringify(P(g, 'biblioteca', { token }).temas) === '["Pele","Rotina"]', 'temas mudam pelas configurações');
});

bloco('Galeria de antes e depois: só com autorização escrita, cópia pública, original privado', () => {
  const { g, token, tj } = base();
  g.post({ acao: 'agendar', procedimento: 'microagulhamento', data: '2026-12-08', hora: '10:00', nome: 'Maria Teste', telefone: '(45) 99900-1122', email: 'maria@example.com', aceite: true });
  const cid = g.ags()[0].clienteId;
  const f1 = P(g, 'salvarFoto', { token, clienteId: cid, angulo: 'frente', consentimento: true, dados: JPEG }).foto;
  const f2 = P(g, 'salvarFoto', { token, clienteId: cid, angulo: 'frente', consentimento: true, dados: JPEG }).foto;
  const pub = (o) => P(g, 'publicarGaleria', Object.assign({ token, antes: f2.id, depois: f1.id, procedimentoId: 'microagulhamento', legenda: 'Depois de 3 sessões', autorizada: true, autorizacao: 'Termo assinado em 10/12/2026' }, o || {}));
  verificar(pub({ autorizada: false }).erro === 'autorizacao', 'sem confirmar a autorização escrita, não publica');
  verificar(pub({ autorizacao: '' }).campos.includes('autorizacao'), 'precisa dizer qual é a autorização (termo e data)');
  verificar(pub({ procedimentoId: '' }).campos.includes('procedimentoId'), 'precisa do procedimento');
  verificar(pub({ depois: f2.id }).erro === 'fotos', 'a mesma foto nas duas pontas é recusada');
  verificar(pub({ token: tj }).erro === 'permissao', 'parceira não publica');
  const r = pub();
  verificar(r.ok && r.item.fotoAntes === f1.id && r.item.fotoDepois === f2.id, 'publica e põe na ordem certa (a mais antiga é o antes)');
  const row = g.linhas('Galeria')[0];
  const ca = g.drive.DriveApp.getFileById(row.arquivoAntes), orig = g.drive.DriveApp.getFileById(g.linhas('Fotos')[0].arquivoId);
  verificar(ca._f.sharing && ca._f.sharing[0] === 'ANYONE_WITH_LINK' && !orig._f.sharing && ca.getId() !== orig.getId(), 'o site usa uma cópia com link público; a foto original continua privada');
  verificar(/publicadas com autorização/.test(g.drive.DriveApp.getFolderById(g.props.PASTA_SITE).getName()) && !ca.getName().includes('Maria') && !ca.getName().includes(cid), 'cópia numa pasta separada, sem nome nem código da cliente');
  verificar(pub().erro === 'repetido', 'o mesmo par não é publicado duas vezes');
  const v = vitrine(g);
  verificar(v.galeria.length === 1 && v.galeria[0].proc === 'microagulhamento' && v.galeria[0].legenda === 'Depois de 3 sessões' && v.galeria[0].antes.includes(row.arquivoAntes), 'vitrine mostra o par com o procedimento e a legenda');
  const tudo = JSON.stringify(v);
  verificar(!tudo.includes(cid) && !tudo.includes('Maria') && !tudo.includes('Termo assinado') && !tudo.includes(f1.id), 'vitrine sem nenhum dado da cliente');
  verificar(g.linhas('RegistroAcesso').some((x) => x.acao === 'publicou fotos no site' && x.clienteId === cid), 'publicar fica no registro de acesso');
  verificar(P(g, 'despublicarGaleria', { token, id: r.item.id }).ok && ca.isTrashed() && !orig.isTrashed() && vitrine(g).galeria.length === 0, 'tirar do site apaga a cópia pública e mantém a original');
  const r2 = pub();
  verificar(r2.ok, 'publica de novo');
  P(g, 'apagarFoto', { token, id: f1.id });
  verificar(vitrine(g).galeria.length === 0, 'apagar uma das fotos tira o par do site');
  const f3 = P(g, 'salvarFoto', { token, clienteId: cid, angulo: 'frente', consentimento: true, dados: JPEG }).foto;
  verificar(pub({ antes: f2.id, depois: f3.id }).ok && vitrine(g).galeria.length === 1, 'novo par publicado');
  const ap = P(g, 'anonimizarCliente', { token, clienteId: cid, confirmacao: 'APAGAR' });
  verificar(ap.ok && vitrine(g).galeria.length === 0 && g.linhas('Galeria').every((x) => x.deletedAt), 'apagar os dados da cliente (LGPD) tira as fotos dela do site');
});

terminar();
