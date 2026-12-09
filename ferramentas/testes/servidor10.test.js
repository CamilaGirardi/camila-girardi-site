// Servidor 1.7: geladeira (temperaturas por período) e limpeza (diária e terminal) sincronizadas com o painel,
// validação, permissões da parceira, configurações da faixa e das listas de limpeza, e o novo e-mail de entrada da administradora.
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
const valorCfg = (g, k) => { const r = g.aba('Config').getDataRange().getValues().find((x) => x[0] === k); return r ? r[1] : undefined; };

bloco('Geladeira: registros por dia e período', () => {
  const g = S.novo({ soEmail: true });
  const token = P(g, 'entrar', { email: C }).token;
  const t = (id, extra) => Object.assign({ id, data: id.slice(0, 10), periodo: 'Manhã', hora: '08:10', minima: 3.5, maxima: 6, atual: 4.5, foraFaixa: 'Não', quem: 'Camila', registradoPor: C, updatedAt: agora() }, extra || {});
  const r = P(g, 'sync', { token, desde: 0, mudancas: { temperaturas: [
    t('2026-12-07-manha'), t('2026-12-07-tarde', { periodo: 'Tarde', minima: 0, maxima: 9.5, atual: 9, foraFaixa: 'Sim', providencia: 'Porta ficou aberta; fechada e conferida em 30 min.' }),
    t('2026-12-07-madrugada', { periodo: 'Noite' }), t('2026-12-07-noite', { periodo: 'Noite', atual: '' }), t('2026-12-07-noite', { id: '2026-12-08-noite', periodo: 'Domingo' }),
  ] } });
  verificar(r.ok && r.rejeitados.length === 3, 'aceita os válidos; recusa período inventado, número faltando e id fora do padrão' + (r.rejeitados ? ' → ' + JSON.stringify(r.rejeitados) : ''));
  const linhas = g.linhas('Temperaturas');
  verificar(linhas.length === 2 && linhas.some((x) => x.id === '2026-12-07-tarde' && x.foraFaixa === 'Sim' && /Porta/.test(x.providencia)), 'planilha: aba Temperaturas com a providência');
  verificar(linhas.some((x) => x.id === '2026-12-07-tarde' && Number(x.minima) === 0), 'zero grau é um valor válido');
  verificar(r.dados.temperaturas.length === 2, 'volta para o aparelho');
  // corrigir a anotação (mesmo id = mesmo dia e período)
  const r2 = P(g, 'sync', { token, desde: 0, mudancas: { temperaturas: [t('2026-12-07-manha', { atual: 5 })] } });
  verificar(r2.ok && g.linhas('Temperaturas').length === 2 && Number(g.linhas('Temperaturas').find((x) => x.id === '2026-12-07-manha').atual) === 5, 'corrigir não duplica');
});

bloco('Limpeza: diária e terminal com a lista de itens', () => {
  const g = S.novo({ soEmail: true });
  const token = P(g, 'entrar', { email: C }).token;
  const itens = JSON.stringify([{ item: 'Bancadas e superfícies', ok: true }, { item: 'Piso', ok: false }]);
  const r = P(g, 'sync', { token, desde: 0, mudancas: { limpezas: [
    { id: 'LTESTE0001', data: '2026-12-07', hora: '18:30', tipo: 'Diária', itens, produtos: 'Álcool 70%', quem: 'Ana', registradoPor: C, updatedAt: agora() },
    { id: 'LTESTE0002', data: '2026-12-05', hora: '14:00', tipo: 'Terminal', itens, quem: 'Ana', updatedAt: agora() },
    { id: 'LTESTE0003', data: '2026-12-05', tipo: 'Semanal', itens, updatedAt: agora() },
    { id: 'LTESTE0004', data: '2026-12-05', tipo: 'Diária', itens: '{quebrado', updatedAt: agora() },
  ] } });
  verificar(r.ok && r.rejeitados.length === 2, 'recusa tipo inventado e lista de itens quebrada');
  verificar(g.linhas('Limpezas').length === 2 && g.linhas('Limpezas').some((x) => x.tipo === 'Terminal'), 'planilha: aba Limpezas');
});

bloco('Parceira: registra, vê tudo, mas só mexe no que ela registrou', () => {
  const g = S.novo({ soEmail: true });
  const token = P(g, 'entrar', { email: C }).token;
  P(g, 'salvarMembro', { token, membro: { nome: 'Júlia Parceira', email: 'julia@example.com', papel: 'parceira', comissaoPct: 40 } });
  const tj = P(g, 'entrar', { email: 'julia@example.com' }).token;
  verificar(!!tj, 'parceira entra');
  P(g, 'sync', { token, desde: 0, mudancas: { temperaturas: [{ id: '2026-12-07-manha', data: '2026-12-07', periodo: 'Manhã', minima: 3, maxima: 5, atual: 4, registradoPor: C, updatedAt: agora() }] } });
  let r = P(g, 'sync', { token: tj, desde: 0, mudancas: {
    temperaturas: [{ id: '2026-12-07-tarde', data: '2026-12-07', periodo: 'Tarde', minima: 3, maxima: 5, atual: 4, registradoPor: C, updatedAt: agora() },
      { id: '2026-12-07-manha', data: '2026-12-07', periodo: 'Manhã', minima: 1, maxima: 9, atual: 9, updatedAt: agora() }],
    limpezas: [{ id: 'LJULIA0001', data: '2026-12-07', tipo: 'Diária', itens: '[]', quem: 'Júlia', updatedAt: agora() }],
  } });
  verificar(r.ok && r.rejeitados.length === 1 && r.rejeitados[0].id === '2026-12-07-manha' && r.rejeitados[0].erro === 'permissao', 'não altera o que a Camila registrou');
  const tarde = g.linhas('Temperaturas').find((x) => x.id === '2026-12-07-tarde');
  verificar(tarde && tarde.registradoPor === 'julia@example.com', 'o que ela registra fica no nome dela (mesmo se o aparelho mandar outro)');
  verificar(r.dados.temperaturas.length === 2 && r.dados.limpezas.length === 1, 'vê todos os registros da geladeira e da limpeza');
  r = P(g, 'sync', { token: tj, desde: 0, mudancas: { temperaturas: [{ id: '2026-12-07-tarde', data: '2026-12-07', periodo: 'Tarde', minima: 3, maxima: 6, atual: 5, updatedAt: agora() }] } });
  verificar(r.ok && !r.rejeitados.length && Number(g.linhas('Temperaturas').find((x) => x.id === '2026-12-07-tarde').maxima) === 6, 'corrige o que ela mesma registrou');
});

bloco('Configurações: faixa da geladeira e listas de limpeza', () => {
  const g = S.novo({ soEmail: true });
  const token = P(g, 'entrar', { email: C }).token;
  let cat = P(g, 'catalogo', { token });
  verificar(cat.config.tempMin === 2 && cat.config.tempMax === 8 && /Bancadas/.test(cat.config.itensLimpezaDiaria) && /Ar-condicionado/.test(cat.config.itensLimpezaTerminal), 'padrão: 2 °C a 8 °C e as listas de itens');
  const lista = P(g, 'config', { token }).config.map((x) => x.chave);
  verificar(['tempMin', 'tempMax', 'itensLimpezaDiaria', 'itensLimpezaTerminal'].every((k) => lista.includes(k)), 'aparecem nas Configurações');
  let r = P(g, 'salvarConfig', { token, valores: { tempMin: '2,5', tempMax: '7', itensLimpezaDiaria: 'Bancada\nMaca\nPiso' } });
  verificar(r.ok && valorCfg(g, 'tempMin') === '2.5' && valorCfg(g, 'itensLimpezaDiaria') === 'Bancada\nMaca\nPiso', 'salva a faixa (vírgula vira ponto) e a lista com uma linha por item');
  cat = P(g, 'catalogo', { token });
  verificar(cat.config.tempMin === 2.5 && cat.config.tempMax === 7, 'o painel recebe a faixa nova');
  r = P(g, 'salvarConfig', { token, valores: { tempMin: 'dois', tempMax: '100' } });
  verificar(!r.ok && r.campos.includes('tempMin') && r.campos.includes('tempMax'), 'recusa faixa inválida');
});

bloco('E-mail de entrada da administradora passa para o Gmail na versão nova', () => {
  const g = S.novo({ soEmail: true });
  // planilha de antes: versão anterior e e-mail da administradora vazio
  g.props.ESTRUTURA = '1.6';
  verificar(valorCfg(g, 'emailAdmin') === '', 'antes: vazio (entra o e-mail da clínica)');
  g.get({ acao: 'ping' });
  verificar(valorCfg(g, 'emailAdmin') === 'girardi531@gmail.com', 'depois: girardi531@gmail.com');
  verificar(g.linhas('Registro').some((x) => x.acao === 'emailAdmin'), 'troca anotada no registro');
  const novo = P(g, 'entrar', { email: 'girardi531@gmail.com' });
  verificar(novo.ok && novo.papel === 'admin', 'o Gmail entra como administradora');
  const antigo = P(g, 'entrar', { email: C });
  verificar(antigo.ok && antigo.papel === 'admin', 'o e-mail antigo (que já estava na equipe) continua entrando');
  // se ela mudar de novo depois, a versão nova não desfaz
  P(g, 'salvarConfig', { token: novo.token, valores: { emailAdmin: '' } });
  g.props.ESTRUTURA = '1.6';
  g.get({ acao: 'ping' });
  verificar(valorCfg(g, 'emailAdmin') === '', 'a troca acontece uma vez só (não desfaz uma mudança feita depois)');
});

bloco('E-mail de entrada: não mexe se já houver outro configurado', () => {
  const g = S.novo({ soEmail: true });
  g.config('emailAdmin', 'outra@example.com');
  g.props.ESTRUTURA = '1.6';
  g.get({ acao: 'ping' });
  verificar(valorCfg(g, 'emailAdmin') === 'outra@example.com', 'continua o que estava');
});

terminar();
