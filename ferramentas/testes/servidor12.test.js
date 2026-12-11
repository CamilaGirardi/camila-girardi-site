// Servidor 1.11: dados da Camila que completam os textos prontos do site (anos de experiência, pagamento, estacionamento,
// tolerância, sinal e sessões por procedimento) — validação e saída na vitrine.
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

bloco('Dados do site: salvar, limpar e mostrar na vitrine', () => {
  const g = S.novo({ soEmail: true });
  const token = P(g, 'entrar', { email: C }).token;
  P(g, 'salvarMembro', { token, membro: { nome: 'Júlia Parceira', email: 'julia@example.com', papel: 'parceira' } });
  const tj = P(g, 'entrar', { email: 'julia@example.com' }).token;
  const v0 = g.get({ acao: 'vitrine' });
  verificar(v0.ok && JSON.stringify(v0.dados) === '{}' && v0.politica.remarcarHoras === '24' && v0.validadeValeMeses === '6' && v0.avaliarGoogle === '', 'vitrine sem dados: objeto vazio, prazos padrão');
  const dados = {
    anos: '8', atendidas: '2.000', graduacao: 'Enfermagem pela Unioeste', especializacoes: 'Estética Avançada\nHarmonização', foco: 'resultados naturais', motivo: 'Amo ver a <b>cliente</b> feliz.',
    estacionamento: 'vagas em frente', levar: 'Óculos de sol', toleranciaMin: '15', sinal: 'credito',
    pagamento: { pix: true, credito: true, debito: false, parcelas: '3', outro: true },
    proc: { microagulhamento: { sessoes: '3 a 4 sessões', intervalo: '30 dias', rotina: 'No mesmo dia', extra: 'x' }, 'peeling-quimico': { sessoes: '' } },
    lixo: 'fora',
  };
  const r = P(g, 'salvarConfig', { token, valores: { dadosSite: JSON.stringify(dados) } });
  verificar(r.ok, 'salva os dados do site');
  const v = g.get({ acao: 'vitrine' });
  const d = v.dados;
  verificar(d.anos === '8' && d.graduacao === 'Enfermagem pela Unioeste' && d.toleranciaMin === '15' && d.sinal === 'credito', 'vitrine traz os dados (cache limpo ao salvar)');
  verificar(!('lixo' in d) && !('outro' in d.pagamento) && d.pagamento.debito === undefined && d.pagamento.parcelas === '3', 'só os campos conhecidos são guardados');
  verificar(d.motivo === 'Amo ver a bcliente/b feliz.', 'sinais < > são retirados');
  verificar(d.proc.microagulhamento.sessoes === '3 a 4 sessões' && !('extra' in d.proc.microagulhamento) && !('peeling-quimico' in d.proc), 'procedimento: só campos conhecidos; vazio some');
  const ruins = [
    'não é json', '[1,2]', JSON.stringify({ anos: 'oito' }), JSON.stringify({ toleranciaMin: '120' }), JSON.stringify({ sinal: 'outro' }),
    JSON.stringify({ pagamento: { parcelas: 'dez' } }), JSON.stringify({ proc: { 'Slug Ruim': { sessoes: '1' } } }), JSON.stringify({ foco: 'x'.repeat(300) }),
    JSON.stringify({ proc: { a: { rotina: 5 } } }),
  ];
  verificar(ruins.every((x) => P(g, 'salvarConfig', { token, valores: { dadosSite: x } }).erro === 'invalido'), 'dados mal formados são recusados');
  verificar(g.get({ acao: 'vitrine' }).dados.anos === '8', 'recusa não apaga o que estava salvo');
  verificar(P(g, 'salvarConfig', { token: tj, valores: { dadosSite: '{}' } }).erro === 'permissao', 'parceira não muda os dados do site');
  verificar(P(g, 'salvarConfig', { token, valores: { prazoRemarcarHoras: '48', avaliarGoogle: 'https://g.page/r/abc/review', validadeValeMeses: '12' } }).ok, 'muda prazos e link de avaliação');
  const v2 = g.get({ acao: 'vitrine' });
  verificar(v2.politica.remarcarHoras === '48' && v2.avaliarGoogle === 'https://g.page/r/abc/review' && v2.validadeValeMeses === '12', 'vitrine traz o prazo de remarcação, o link de avaliação e a validade do vale');
  verificar(P(g, 'salvarConfig', { token, valores: { dadosSite: '' } }).ok && JSON.stringify(g.get({ acao: 'vitrine' }).dados) === '{}', 'apagar tudo volta ao texto padrão');
  const cfg = P(g, 'config', { token });
  verificar(cfg.ok && cfg.config.some((c) => c.chave === 'dadosSite'), 'a chave aparece na leitura da configuração');
});

bloco('Capa da biblioteca (1.12)', () => {
  const g = S.novo({ soEmail: true });
  const token = P(g, 'entrar', { email: C }).token;
  const JPEG = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
  const base = { link: 'https://www.instagram.com/reel/DAbc123xyz/', titulo: 'Harmonização com 6 ml', tema: 'Harmonização' };
  verificar(P(g, 'salvarBiblioteca', { token, item: Object.assign({ capaDados: 'data:image/png;base64,iVBORw0KGgo' + 'A'.repeat(200) }, base) }).erro === 'invalido', 'capa que não é JPEG é recusada');
  const r = P(g, 'salvarBiblioteca', { token, item: Object.assign({ capaDados: JPEG }, base) });
  verificar(r.ok && /^https:\/\/lh3\.googleusercontent\.com\/d\/.+=w1000$/.test(r.item.capa), 'capa salva numa pasta pública e devolvida com o endereço da imagem');
  const arq1 = g.linhas('Biblioteca')[0].capa;
  verificar((g.drive.DriveApp.getFileById(arq1)._f.sharing || [])[0] === 'ANYONE_WITH_LINK' && g.drive.DriveApp.getFileById(arq1).getName() === 'capa_DAbc123xyz.jpg', 'só a cópia da capa fica pública (qualquer pessoa com o link)');
  verificar(g.get({ acao: 'vitrine' }).biblioteca[0].capa === r.item.capa, 'vitrine do site traz a capa');
  const r2 = P(g, 'salvarBiblioteca', { token, item: Object.assign({ id: r.item.id, capaDados: JPEG }, base) });
  verificar(r2.ok && r2.item.capa !== r.item.capa && g.drive.DriveApp.getFileById(arq1).isTrashed(), 'trocar a capa manda a antiga para a lixeira');
  const r3 = P(g, 'salvarBiblioteca', { token, item: Object.assign({ id: r.item.id }, base) });
  verificar(r3.ok && r3.item.capa === r2.item.capa, 'editar sem mexer na capa mantém a capa');
  const arq2 = g.linhas('Biblioteca')[0].capa;
  const r4 = P(g, 'salvarBiblioteca', { token, item: Object.assign({ id: r.item.id, tirarCapa: true }, base) });
  verificar(r4.ok && r4.item.capa === '' && g.drive.DriveApp.getFileById(arq2).isTrashed(), 'tirar a capa apaga o arquivo');
  P(g, 'salvarBiblioteca', { token, item: Object.assign({ id: r.item.id, capaDados: JPEG }, base) });
  const arq3 = g.linhas('Biblioteca')[0].capa;
  verificar(P(g, 'apagarBiblioteca', { token, id: r.item.id }).ok && g.drive.DriveApp.getFileById(arq3).isTrashed(), 'tirar o conteúdo do site apaga também a capa');
});

terminar();
