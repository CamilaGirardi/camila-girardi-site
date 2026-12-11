// V1.19: textos prontos no site (sem colchetes nem avisos de revisão) e os espaços que se completam com os dados da Camila.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { RAIZ, servidorEstatico, semRolagemLateral, axe, verificar, terminar } = require('./util');
const T = require('../site/textos');
const D = require('../site/dados');

const paginas = JSON.parse(fs.readFileSync(path.join(RAIZ, 'ferramentas/site/paginas.json'), 'utf8'));
const CELULAR = { viewport: { width: 375, height: 760 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const html = (c) => fs.readFileSync(path.join(RAIZ, c, 'index.html'), 'utf8');

console.log('Textos prontos em todas as páginas');
{
  const ruins = paginas.filter((c) => /class="placeholder"|aviso-revisao|texto da Camila|\[[A-ZÀ-Ú][^\]]{3,}\]/.test(html(c).replace(/<script[\s\S]*?<\/script>/g, '')));
  verificar(ruins.length === 0, 'nenhuma página com colchetes, espaço reservado ou aviso de revisão ' + ruins.slice(0, 5).join(', '));
  const procs = D.procedimentos.filter((p) => !p.avaliacao);
  verificar(procs.every((p) => T.PROC[p.slug]), 'todo procedimento tem texto próprio (' + procs.filter((p) => !T.PROC[p.slug]).map((p) => p.slug).join(',') + ')');
  const mic = html('procedimentos/microagulhamento/');
  verificar(mic.includes(T.PROC.microagulhamento.como) && mic.includes('data-proc-sessoes="microagulhamento"') && mic.includes('data-proc-rotina="microagulhamento"'), 'página do procedimento com o texto e os espaços de sessões e rotina');
  verificar(html('cuidados/microagulhamento/').includes(T.textosDe(D.procedimentos.find((p) => p.slug === 'microagulhamento')).cuidados.h24), 'guia de cuidados com orientações prontas');
  const pre = html('pre-anamnese/');
  verificar(T.ANAMNESE.every(([, l]) => l.every(([k]) => pre.includes(`name="${k}"`))) && pre.includes(T.TERMO[1]), 'pré-anamnese com as perguntas e o termo prontos');
  verificar(D.conteudos.every((a) => !a.rascunho && a.corpo.every((x) => !/\[/.test(x))), 'artigos completos e publicados');
  verificar(fs.readFileSync(path.join(RAIZ, 'gestao/js/textos.js'), 'utf8').includes('"saude-condicoes"'), 'painel recebe os textos-base (perguntas, termo, contrato, imagem)');
}

const VITRINE = {
  ok: true, sobre: { texto: '', formacao: [] }, depoimentos: [], temas: [], biblioteca: [], galeria: [],
  dados: { anos: '8', atendidas: '2.000', graduacao: 'Enfermagem pela Unioeste', especializacoes: 'Estética Avançada\nHarmonização Orofacial', foco: 'Resultados naturais', motivo: 'Gosto de ver a cliente se reconhecendo no espelho.',
    estacionamento: 'vagas gratuitas em frente', levar: 'Óculos de sol\nUm prendedor de cabelo', toleranciaMin: '15', sinal: 'credito',
    pagamento: { pix: true, debito: true, credito: true, parcelas: '3' }, proc: { microagulhamento: { sessoes: '3 a 4 sessões', intervalo: '30 dias', rotina: 'No mesmo dia, sem maquiagem por 24 horas' } } },
  politica: { remarcarHoras: '48', sinalHoras: '24' }, avaliarGoogle: 'https://g.page/r/teste/review', validadeValeMeses: '12',
};

(async () => {
  const srv = await servidorEstatico();
  const nav = await chromium.launch();
  try {
    const ctx = await nav.newContext(CELULAR);
    const api = srv.url + '/api-simulada';
    await ctx.addInitScript((u) => localStorage.setItem('cg-api-teste', u), api);
    let resposta = VITRINE;
    await ctx.route('**/api-simulada**', (route) => {
      const u = new URL(route.request().url());
      if (u.searchParams.get('acao') === 'vitrine') return route.fulfill({ json: resposta });
      if (u.searchParams.get('acao') === 'precos') return route.fulfill({ json: { ok: true, precos: {} } });
      return route.fulfill({ json: { ok: true, datas: {} } });
    });
    const abrir = async (c) => {
      const pg = await ctx.newPage(); const erros = []; pg.on('pageerror', (e) => erros.push(e.message));
      await pg.goto(`${srv.url}/${c}`, { waitUntil: 'networkidle' }); await pg.evaluate(() => sessionStorage.clear());
      return { pg, erros };
    };

    console.log('Início e Sobre com os dados da Camila');
    {
      const { pg, erros } = await abrir('');
      await pg.waitForFunction(() => /há 8 anos/.test(document.querySelector('[data-vitrine="sobre"]').textContent));
      const sobre = await pg.textContent('[data-vitrine="sobre"]');
      verificar(sobre.includes('formada em Enfermagem pela Unioeste') && sobre.includes('mais de 2.000 clientes') && sobre.includes('Estética Avançada e Harmonização Orofacial') && sobre.includes('resultados naturais.') && sobre.includes('“Gosto de ver'), 'apresentação montada com os dados: ' + sobre.slice(0, 120));
      verificar(await pg.isVisible('[data-dado-se="anos"]') && (await pg.textContent('[data-dado-se="anos"]')).includes('8 anos de experiência'), 'selo "8 anos de experiência"');
      verificar((await pg.textContent('[data-pagamento]')) === 'Aceitamos Pix e cartão de débito e de crédito, com parcelamento em até 3x no cartão.', 'FAQ com as formas de pagamento');
      verificar(await pg.getAttribute('[data-link-avaliar]', 'href') === VITRINE.avaliarGoogle && !(await pg.$eval('[data-link-avaliar]', (a) => a.hidden)), 'botão "Deixar minha avaliação" aparece com o link');
      verificar((await pg.textContent('[data-dado-se="estacionamento"]')).includes('vagas gratuitas em frente'), 'como chegar com o estacionamento');
      verificar(erros.length === 0 && await semRolagemLateral(pg), 'sem erros e sem rolagem lateral ' + erros.join('; '));
      await pg.close();
      const s = await abrir('sobre/');
      await s.pg.waitForSelector('[data-vitrine="formacao"] li');
      verificar((await s.pg.$$eval('[data-vitrine="formacao"] li', (l) => l.map((x) => x.textContent))).join('|') === 'Graduação em Enfermagem pela Unioeste|Estética Avançada|Harmonização Orofacial', 'formação montada da graduação e das especializações');
      const v = await axe(s.pg); verificar(v.length === 0, 'Sobre: axe ok ' + v.map((x) => x.id).join(','));
      await s.pg.close();
    }

    console.log('Primeira visita, faltas, procedimento e vale');
    {
      let { pg } = await abrir('primeira-visita/');
      await pg.waitForSelector('[data-pagamento-bloco]:not([hidden])');
      const itens = await pg.$$eval('.conteudo ul li:not([hidden])', (l) => l.map((x) => x.textContent));
      verificar(itens.includes('Óculos de sol') && itens.includes('Um prendedor de cabelo'), 'o que levar com os itens da Camila');
      verificar(await pg.isVisible('[data-dado-se="estacionamento"]'), 'estacionamento aparece');
      const v = await axe(pg); verificar(v.length === 0, 'primeira visita: axe ok ' + v.map((x) => x.id).join(','));
      await pg.close();
      ({ pg } = await abrir('politica-de-faltas/'));
      await pg.waitForFunction(() => document.querySelector('[data-politica="remarcarHoras"]').textContent === '48');
      verificar((await pg.textContent('[data-politica="atraso"]')).includes('15 minutos') && (await pg.textContent('[data-politica="sinal"]')).includes('fica como crédito'), 'política com prazo, tolerância e regra do sinal da Camila');
      await pg.close();
      ({ pg } = await abrir('procedimentos/microagulhamento/'));
      await pg.waitForFunction(() => /3 a 4 sessões/.test(document.querySelector('[data-proc-sessoes]').textContent));
      verificar((await pg.textContent('[data-proc-sessoes]')).includes('intervalo de 30 dias') && (await pg.textContent('[data-proc-rotina]')) === 'No mesmo dia, sem maquiagem por 24 horas.', 'procedimento com sessões, intervalo e volta à rotina');
      await pg.close();
      ({ pg } = await abrir('procedimentos/peeling-quimico/'));
      await pg.waitForTimeout(400);
      verificar((await pg.textContent('[data-proc-sessoes]')).includes('definidos com você na avaliação'), 'procedimento sem dados mantém o texto padrão');
      await pg.close();
      ({ pg } = await abrir('vale-presente/'));
      await pg.waitForFunction(() => document.querySelector('[data-validade-vale]').textContent === '12');
      verificar(true, 'validade do vale vem das configurações');
      await pg.close();
    }

    console.log('Sem dados: textos padrão, nada vazio aparece');
    {
      resposta = { ...VITRINE, dados: {}, avaliarGoogle: '' };
      const { pg, erros } = await abrir('');
      await pg.waitForTimeout(500);
      verificar((await pg.textContent('[data-vitrine="sobre"]')).includes('enfermeira esteta') && await pg.isHidden('[data-dado-se="anos"]') && await pg.isHidden('[data-link-avaliar]'), 'texto padrão, sem selo de anos e sem botão de avaliar');
      verificar((await pg.textContent('[data-pagamento]')).includes('informadas no agendamento'), 'FAQ de pagamento com o texto padrão');
      verificar(erros.length === 0, 'sem erros');
      await pg.close();
    }
    await ctx.close();
  } finally {
    await nav.close(); srv.fechar();
  }
  terminar();
})();
