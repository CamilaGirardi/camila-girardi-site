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

terminar();
