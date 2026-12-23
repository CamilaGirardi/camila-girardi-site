// Gera o site estático (HTML puro) a partir de ferramentas/site/dados.js.
// Uso (na raiz do repositório): node ferramentas/site/gerar.js
// Todos os links são relativos: o site funciona no domínio próprio e no endereço provisório do GitHub Pages.
const fs = require('fs');
const path = require('path');
const D = require('./dados');
const T = require('./textos');

const RAIZ = path.resolve(__dirname, '..', '..');
const VERSAO = '1.24';
const { clinica: C } = D;
const v = (s) => `${s}?v=${VERSAO}`;

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// [texto] vira destaque visível de placeholder
const ph = (s) => esc(s).replace(/\[([^\]]+)\]/g, '<span class="placeholder">[$1]</span>');
const duracao = (min) => (min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`);
const cat = (id) => D.categorias.find((c) => c.id === id);
const proc = (slug) => D.procedimentos.find((p) => p.slug === slug);
const waLink = (texto) => `https://wa.me/${C.whatsapp}?text=${encodeURIComponent(texto)}`;
const dataBR = (iso) => iso.split('-').reverse().join('/');

const ICONES = {
  whats: '<svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2a9.9 9.9 0 0 0-8.5 14.98L2 22l5.17-1.5A9.93 9.93 0 1 0 12.04 2Zm0 18.1a8.1 8.1 0 0 1-4.14-1.13l-.3-.18-3.07.89.9-2.99-.2-.31a8.13 8.13 0 1 1 6.81 3.72Zm4.46-6.08c-.24-.12-1.44-.71-1.66-.79-.22-.08-.39-.12-.55.12-.16.24-.63.79-.77.95-.14.16-.28.18-.53.06a6.66 6.66 0 0 1-3.32-2.9c-.25-.43.25-.4.72-1.34.08-.16.04-.3-.02-.42-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47a.9.9 0 0 0-.65.3 2.74 2.74 0 0 0-.85 2.03 4.76 4.76 0 0 0 1 2.53 10.9 10.9 0 0 0 4.18 3.69c1.55.67 2.16.73 2.94.61.47-.07 1.44-.59 1.64-1.16.2-.57.2-1.06.14-1.16-.06-.1-.22-.16-.47-.28Z"/></svg>',
  menu: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
  fechar: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
};

const MENU = [
  ['Sobre', 'sobre/'], ['Procedimentos', 'procedimentos/'], ['Seu objetivo', 'objetivo/'], ['Primeira visita', 'primeira-visita/'],
  ['Biblioteca', 'biblioteca/'], ['Vale-presente', 'vale-presente/'], ['Contato', '#contato'],
];

const paginas = []; // { caminho, html, sitemap }

// Imagem de compartilhamento (WhatsApp, Facebook) própria de cada página: gerada por ferramentas/marca/gerar-og.js
// a partir da lista que este gerador grava em ferramentas/site/og-paginas.json. Sem a imagem, vale a da marca.
const OG_PAGINAS = [];
// Perguntas frequentes em dados estruturados (o Google pode mostrar as respostas direto na busca)
const faqLd = (pares) => ({ '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: pares.map(([q, a]) => ({ '@type': 'Question', name: q, acceptedAnswer: { '@type': 'Answer', text: a } })) });
const ogArquivo = (caminho) => 'assets/img/og/' + caminho.replace(/\/$/, '').replace(/\//g, '--') + '.jpg';
function layout({ caminho, titulo, tituloSeo, descricao, corpo, jsonld = [], noindex = false, scripts = [], migalhas = null, sitemap = true, ogTipo = 'website', prioridade = '0.6' }) {
  let ogImagem = 'assets/img/og-image.jpg';
  if (caminho && !noindex) {
    OG_PAGINAS.push({ arquivo: ogArquivo(caminho), titulo, rotulo: migalhas && migalhas.length > 1 ? migalhas[migalhas.length - 2][0] : '' });
    if (fs.existsSync(path.join(RAIZ, ogArquivo(caminho)))) ogImagem = ogArquivo(caminho);
  }
  const profundidade = caminho === '' ? 0 : caminho.replace(/\/$/, '').split('/').length;
  const r = '../'.repeat(profundidade);
  const url = C.site + '/' + caminho;
  const tituloCompleto = caminho === '' ? `${C.nome} | Enfermeira Esteta em Cascavel – PR` : `${tituloSeo || titulo} | ${C.nomeCurto} Estética Avançada`;
  const menuLink = (href) => (href.startsWith('#') ? (caminho === '' ? href : `${r}${href}`) : r + href);
  const atual = (href) => (!href.startsWith('#') && caminho.startsWith(href) ? ' aria-current="page"' : '');
  const itensMenu = MENU.map(([t, h]) => `<li><a href="${menuLink(h)}"${atual(h)}>${t}</a></li>`).join('');
  const comBarra = !noindex && !/^(agendar|pre-anamnese|meus-dados|pesquisa|meu-horario|acao|vale-presente)\//.test(caminho);
  const ld = [...jsonld];
  if (migalhas) {
    ld.push({
      '@context': 'https://schema.org', '@type': 'BreadcrumbList',
      itemListElement: [['Início', ''], ...migalhas].map(([n, c], i) => ({ '@type': 'ListItem', position: i + 1, name: n, item: C.site + '/' + c })),
    });
  }
  const migalhasHTML = migalhas
    ? `<nav class="migalhas" aria-label="Você está em"><ol><li><a href="${r || './'}">Início</a></li>${migalhas.map(([n, c], i) => (i === migalhas.length - 1 ? `<li aria-current="page">${esc(n)}</li>` : `<li><a href="${r}${c}">${esc(n)}</a></li>`)).join('')}</ol></nav>`
    : '';
  const html = `<!doctype html>
<html lang="pt-BR">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(tituloCompleto)}</title>
<meta name="description" content="${esc(descricao)}">
${noindex ? '<meta name="robots" content="noindex, nofollow">' : `<link rel="canonical" href="${url}">`}
<meta name="theme-color" content="#7A4E3E">
<meta property="og:type" content="${ogTipo}">
<meta property="og:locale" content="pt_BR">
<meta property="og:site_name" content="${esc(C.nome)}">
<meta property="og:title" content="${esc(titulo || C.nome)}">
<meta property="og:description" content="${esc(descricao)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${C.site}/${ogImagem}">
<meta property="og:image:alt" content="${esc(titulo || C.nome)} · ${esc(C.nome)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="${r}favicon.ico" sizes="48x48">
<link rel="icon" href="${r}favicon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${r}apple-touch-icon.png">
<link rel="manifest" href="${r}site.webmanifest">
<link rel="preload" href="${r}assets/fontes/cormorant-garamond-latin-500-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="${r}assets/fontes/montserrat-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${r}${v('assets/css/marca.css')}">
<link rel="stylesheet" href="${r}${v('assets/css/site.css')}">
<script>document.documentElement.classList.add('js')</script>
${ld.map((o) => `<script type="application/ld+json">${JSON.stringify(o)}</script>`).join('\n')}
</head>
<body data-raiz="${r || './'}">
<a class="pular" href="#conteudo">Pular para o conteúdo</a>
<div class="faixa-topo" role="presentation"></div>
<header class="topo">
  <div class="wrap">
    <a class="logo" href="${r || './'}" aria-label="${esc(C.nome)}: página inicial"><img src="${r}marca/logo-horizontal-escuro.svg" width="230" height="43" alt="${esc(C.nome)}"></a>
    <nav class="menu" aria-label="Menu principal"><ul>${itensMenu}</ul></nav>
    <a class="botao cta" href="${r}agendar/">Agendar avaliação</a>
    <button class="botao-menu" type="button" aria-controls="gaveta" aria-expanded="false" data-abrir-menu>${ICONES.menu}<span class="visually-hidden">Abrir menu</span></button>
  </div>
</header>
<div class="gaveta" id="gaveta" aria-hidden="true">
  <div class="fundo" data-fechar-menu></div>
  <nav aria-label="Menu do celular">
    <button class="botao-menu fechar" type="button" data-fechar-menu>${ICONES.fechar}<span class="visually-hidden">Fechar menu</span></button>
    <ul>${itensMenu}</ul>
    <a class="botao" href="${r}agendar/">Agendar avaliação</a>
  </nav>
</div>
<main id="conteudo">
${migalhasHTML ? `<div class="cabecalho-pagina"><div class="wrap">${migalhasHTML}<!--CABECALHO--></div></div>` : ''}
${corpo}
</main>
<footer class="rodape">
  <div class="wrap">
    <div class="colunas">
      <div class="marca">
        <img src="${r}marca/logo-horizontal-branco.svg" width="220" height="42" alt="${esc(C.nome)}">
        <p>${esc(C.profissional)}, ${esc(C.titulo)}<br>${esc(C.conselho)}</p>
      </div>
      <div>
        <h2>Atendimento</h2>
        <ul>
          <li>${esc(C.rua)} – ${esc(C.bairro)}<br>${esc(C.cidade)} – ${C.uf} · CEP ${C.cep}</li>
          <li>${esc(C.horarioTexto)}</li>
          <li><a href="${waLink('Olá! Vim pelo site e gostaria de mais informações.')}" rel="noopener" target="_blank">WhatsApp ${C.whatsappTexto}</a></li>
          <li><a href="https://www.instagram.com/${C.instagram}/" rel="noopener" target="_blank">Instagram @${C.instagram}</a></li>
          <li><a href="mailto:${C.email}">${C.email}</a></li>
        </ul>
      </div>
      <div>
        <h2>Para você</h2>
        <ul>
          <li><a href="${r}sobre/">Sobre a Camila</a></li>
          <li><a href="${r}procedimentos/">Procedimentos</a></li>
          <li><a href="${r}biblioteca/">Biblioteca de conteúdos</a></li>
          <li><a href="${r}antes-e-depois/">Antes e depois</a></li>
          <li><a href="${r}primeira-visita/">Primeira visita</a></li>
          <li><a href="${r}glossario/">Glossário de pele</a></li>
          <li><a href="${r}cuidados/">Cuidados depois do procedimento</a></li>
          <li><a href="${r}vale-presente/">Vale-presente</a></li>
        </ul>
      </div>
      <div>
        <h2>Transparência</h2>
        <ul>
          <li><a href="${r}privacidade/">Política de Privacidade</a></li>
          <li><a href="${r}politica-de-faltas/">Faltas e cancelamento</a></li>
          <li><a href="${r}meus-dados/">Meus dados (LGPD)</a></li>
        </ul>
      </div>
    </div>
    <div class="legal">
      <span>© <span data-ano>2026</span> ${esc(C.nome)}</span>
      <span>Os resultados variam de pessoa para pessoa. A indicação é feita na avaliação.</span>
    </div>
  </div>
</footer>
<a class="whats${comBarra ? ' whats--com-barra' : ''}" href="${waLink('Olá, Camila! Vim pelo site e gostaria de agendar uma avaliação.')}" rel="noopener" target="_blank" aria-label="Falar no WhatsApp">${ICONES.whats}<span>WhatsApp</span></a>
${comBarra ? `<div class="barra-agendar" data-barra-agendar><a class="botao" href="${r}agendar/">Agendar avaliação</a><a class="barra-whats" href="${waLink('Olá, Camila! Vim pelo site e gostaria de agendar uma avaliação.')}" rel="noopener" target="_blank" aria-label="Falar no WhatsApp">${ICONES.whats}</a></div>` : ''}
<script src="${r}${v('assets/js/config.js')}"></script>
<script src="${r}${v('assets/js/site.js')}" defer></script>
${scripts.map((s) => `<script src="${r}${v(s)}" defer></script>`).join('\n')}
</body>
</html>
`;
  paginas.push({ caminho, html, sitemap: sitemap && !noindex, prioridade });
}

// Bloco de cabeçalho para páginas internas
function cab(eyebrow, h1, lead, extra = '') {
  return `<p class="eyebrow">${esc(eyebrow)}</p><h1>${esc(h1)}</h1>${lead ? `<p class="lead">${ph(lead)}</p>` : ''}${extra}`;
}
function comCabecalho(html, cabecalho) { return html.replace('<!--CABECALHO-->', cabecalho); }

function cartaoProc(p, r) {
  const c = cat(p.cat);
  return `<article class="cartao cartao--proc" data-cat="${p.cat}">
  <span class="cat">${esc(c.singular)}</span>
  <h3>${esc(p.nome)}</h3>
  <p class="pequeno">${esc(p.resumo)}</p>
  <p class="meta">Tempo reservado: ${p.variantes ? '15 a 60 min' : duracao(p.min)} · <span data-preco="${p.slug}">Valor na avaliação</span></p>
  <a class="mais" href="${r}procedimentos/${p.slug}/">Saiba mais<span class="visually-hidden"> sobre ${esc(p.nome)}</span> →</a>
</article>`;
}

const jsonldNegocio = {
  '@context': 'https://schema.org',
  '@type': ['MedicalBusiness', 'LocalBusiness'],
  '@id': C.site + '/#clinica',
  name: C.nome,
  description: `Estética avançada com ${C.profissional}, ${C.titulo} (${C.conselho}), em Cascavel – PR.`,
  url: C.site + '/',
  image: C.site + '/assets/img/og-image.jpg',
  logo: C.site + '/icon-512.png',
  telephone: '+55-45-99999-1249',
  email: C.email,
  address: { '@type': 'PostalAddress', streetAddress: C.rua, addressLocality: C.cidade, addressRegion: C.uf, postalCode: C.cep, addressCountry: 'BR' },
  openingHoursSpecification: [{ '@type': 'OpeningHoursSpecification', dayOfWeek: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], opens: '08:00', closes: '19:00' }],
  sameAs: [`https://www.instagram.com/${C.instagram}/`, `https://www.threads.net/@${C.instagram}`],
  employee: { '@type': 'Person', name: C.profissional, jobTitle: C.titulo, hasCredential: { '@type': 'EducationalOccupationalCredential', credentialCategory: 'Registro profissional', name: C.conselho } },
  areaServed: { '@type': 'City', name: 'Cascavel' },
};

// ---------------------------------------------------------------- Início
function guiaHTML(r, compacto) {
  return `<div class="guia" data-guia>
  <ol class="passos" aria-label="Etapas do guia">
    <li class="atual" data-passo="1">1 · Objetivo</li><li data-passo="2">2 · Sugestão para avaliação</li><li data-passo="3">3 · Horários livres</li>
  </ol>
  <div class="opcoes" role="group" aria-label="Escolha o seu objetivo">
    ${D.objetivos.map((o) => `<button class="opcao" type="button" aria-pressed="false" data-objetivo="${o.id}">${esc(o.titulo)}</button>`).join('\n    ')}
  </div>
  <div class="painel-guia" data-guia-resultado hidden aria-live="polite">
    <p class="eyebrow">Sugestão para avaliação presencial</p>
    <h3 data-guia-titulo></h3>
    <p class="pequeno suave">Procedimentos que costumam ser avaliados para esse objetivo. A indicação final é feita pela Camila na avaliação, depois de conhecer a sua pele e o seu histórico.</p>
    <ul class="lista-sugestoes" data-guia-sugestoes></ul>
    <p><strong>Próximos horários para <span data-guia-avaliacao></span>:</strong></p>
    <div class="horarios" data-guia-horarios></div>
    <p class="pequeno suave" data-guia-obs></p>
    <a class="botao botao--contorno" data-guia-mais href="${r}agendar/">Ver todos os horários</a>
  </div>
</div>`;
}

function inicio() {
  const r = '';
  const destaques = ['microagulhamento', 'toxina-botulinica-full-face', 'harmonizacao-facial', 'ultrassom-microfocado-facial', 'depilacao-a-laser', 'drenagem-linfatica'].map(proc);
  const corpo = `
<section class="destaque estampa" aria-labelledby="t-inicio">
  <img class="marca-fundo" src="marca/monograma-cobre.svg" alt="" width="383" height="372" fetchpriority="high" data-parallax>
  <div class="wrap">
    <div class="entrada">
      <p class="eyebrow">${esc(C.titulo)} · Cascavel – PR</p>
      <h1 id="t-inicio">${esc(C.frase)}</h1>
      <p class="lead">Estética avançada com avaliação individual: a Camila escuta você, entende a sua pele e indica o cuidado que faz sentido para a sua rotina.</p>
      <div class="acoes"><a class="botao" href="agendar/">Agendar avaliação</a><a class="botao botao--contorno" href="sobre/">Conheça a Camila</a></div>
      <ul class="selos" aria-label="Informações rápidas"><li>${esc(C.conselho)}</li><li data-dado-se="anos" hidden><span data-dado="anos"></span> anos de experiência</li><li>Cascavel – PR</li><li>Somente com hora marcada</li><li>Segunda a sábado</li></ul>
    </div>
    <div class="foto-arco">
      <picture>
        <source type="image/webp" srcset="assets/img/fotos/camila-retrato-420.webp 420w, assets/img/fotos/camila-retrato.webp 606w" sizes="(max-width: 860px) 90vw, 440px">
        <img src="assets/img/fotos/camila-retrato.webp" width="606" height="816" alt="${esc(C.profissional)}, ${esc(C.titulo.toLowerCase())}">
      </picture>
    </div>
  </div>
</section>

<section class="secao" id="sobre" aria-labelledby="t-sobre">
  <div class="wrap sobre">
    <div class="foto">
      <picture>
        <source type="image/webp" srcset="assets/img/fotos/camila-atendimento-420.webp 420w, assets/img/fotos/camila-atendimento.webp 560w" sizes="(max-width: 860px) 90vw, 460px">
        <img src="assets/img/fotos/camila-atendimento.webp" width="560" height="760" alt="${esc(C.profissional)} durante um atendimento, de luvas e máscara" loading="lazy">
      </picture>
    </div>
    <div>
      <p class="eyebrow">Sobre a Camila</p>
      <h2 id="t-sobre">Enfermeira esteta, com um olhar cuidadoso para cada pessoa</h2>
      <div data-vitrine="sobre"><p>A Camila Girardi é enfermeira esteta, registrada no COREN-PR, e atende em Cascavel com hora marcada. O trabalho dela une o conhecimento da enfermagem ao cuidado estético: cada atendimento começa por uma conversa para entender a sua pele, a sua rotina e o que você espera.</p><p>O compromisso é indicar só o que faz sentido para você, com segurança, técnica e respeito à sua naturalidade.</p></div>
      <p><a href="sobre/">Conheça a história e a formação da Camila →</a></p>
      <p class="assinatura">${esc(C.profissional)}</p>
      <p class="pequeno suave">${esc(C.titulo)} · ${esc(C.conselho)}</p>
      <div class="diferenciais">${D.diferenciais.map((d) => `<div><strong>${esc(d.t)}</strong><span>${esc(d.d)}</span></div>`).join('')}</div>
    </div>
  </div>
</section>

<section class="secao secao--creme" id="procedimentos" aria-labelledby="t-proc">
  <div class="wrap">
    <p class="eyebrow">O que a Camila faz</p>
    <h2 id="t-proc">Procedimentos</h2>
    <p class="lead">Faciais, injetáveis, tecnologias e corporais. Cada um tem uma página com o que é, como funciona, o tempo reservado e os cuidados.</p>
    <div class="grade">${destaques.map((p) => cartaoProc(p, r)).join('\n')}</div>
    <p class="centro" style="margin-top:28px"><a class="botao botao--contorno" href="procedimentos/">Ver todos os ${D.procedimentos.length} procedimentos</a></p>
  </div>
</section>

<section class="secao" id="objetivo" aria-labelledby="t-obj">
  <div class="wrap">
    <p class="eyebrow">Guia em 3 passos</p>
    <h2 id="t-obj">Qual é o seu objetivo?</h2>
    <p class="lead">Escolha o que você quer cuidar. Mostramos os procedimentos que costumam ser avaliados e os próximos horários livres para a avaliação.</p>
    ${guiaHTML(r)}
  </div>
</section>

<section class="secao secao--areia" id="primeira-visita" aria-labelledby="t-prim">
  <div class="wrap">
    <p class="eyebrow">Primeira visita</p>
    <h2 id="t-prim">Como é a sua avaliação</h2>
    <ol class="etapas">
      <li><strong>Antes de vir</strong><span>Depois da confirmação, você recebe um link para responder a pré-anamnese pelo celular.</span></li>
      <li><strong>Conversa</strong><span>A Camila ouve o que te incomoda e avalia a sua pele com calma. Reserve cerca de 30 minutos.</span></li>
      <li><strong>Plano</strong><span>Você sai com a indicação, os cuidados e os valores, sem compromisso.</span></li>
      <li><strong>Como chegar</strong><span>${esc(C.rua)}, ${esc(C.bairro)}. <span data-dado-se="estacionamento" hidden> Estacionamento: <span data-dado="estacionamento"></span>.</span></span></li>
    </ol>
    <p style="margin-top:24px"><a href="primeira-visita/">Tudo sobre a primeira visita →</a></p>
  </div>
</section>

<section class="secao secao--escura depoimentos" aria-labelledby="t-aval">
  <div class="wrap">
    <h2 id="t-aval">O que dizem as clientes</h2>
    <p>As avaliações ficam no Google, escritas pelas próprias clientes.</p>
    <div class="grade" data-vitrine="depoimentos">
    </div>
    <div class="acoes"><a class="botao" style="background:#fff;color:var(--tinta);border-color:#fff" href="${C.google.perfil}" rel="noopener" target="_blank">Ver no Google</a><a class="botao botao--contorno" style="color:#fff;border-color:#fff" href="${C.google.avaliar || '#'}" rel="noopener" target="_blank" data-link-avaliar${C.google.avaliar ? '' : ' hidden'}>Deixar minha avaliação</a></div>
  </div>
</section>

<section class="secao" aria-labelledby="t-bib" data-vitrine-bloco hidden>
  <div class="wrap">
    <p class="eyebrow">Do Instagram da Camila</p>
    <h2 id="t-bib">Biblioteca de conteúdos</h2>
    <p class="lead">Vídeos e posts que explicam os procedimentos e os cuidados com a pele, organizados por tema.</p>
    <div class="grade grade--bib" data-vitrine="biblioteca" data-modo="destaques" data-limite="3"></div>
    <p class="centro" style="margin-top:24px"><a class="botao botao--contorno" href="biblioteca/">Ver a biblioteca</a></p>
  </div>
</section>

<section class="secao secao--creme" aria-labelledby="t-ad" data-vitrine-bloco hidden>
  <div class="wrap">
    <p class="eyebrow">Resultados reais</p>
    <h2 id="t-ad">Antes e depois</h2>
    <p class="lead">Fotos publicadas com a autorização das clientes. Os resultados variam de pessoa para pessoa.</p>
    <div class="grade grade--ad" data-vitrine="galeria" data-limite="2"></div>
    <p class="centro" style="margin-top:24px"><a class="botao botao--contorno" href="antes-e-depois/">Ver mais</a></p>
  </div>
</section>

<section class="secao" aria-labelledby="t-cont">
  <div class="wrap grade grade--2" style="align-items:start;gap:48px">
    <div>
      <h2 id="t-cont">Conteúdos</h2>
      <div class="grade">${D.conteudos.slice(0, 2).map((a) => cartaoArtigo(a, r)).join('')}</div>
      <p style="margin-top:18px"><a href="conteudos/">Ver todos os conteúdos →</a> · <a href="glossario/">Glossário de pele →</a></p>
    </div>
    <div>
      <h2>Perguntas frequentes</h2>
      ${D.faq.map((f) => `<details class="pergunta"><summary>${esc(f.p)}</summary><p>${f.pagamento ? `<span data-pagamento>${esc(f.r)}</span>` : esc(f.r)}</p></details>`).join('\n      ')}
    </div>
  </div>
</section>

<section class="wrap" aria-labelledby="t-vale" style="margin-bottom:72px">
  <div class="chamada">
    <div><h2 id="t-vale">Vale-presente</h2><p>Um cartão digital com a marca, enviado por e-mail e pago no Pix.</p></div>
    <a class="botao" href="vale-presente/">Presentear alguém</a>
  </div>
</section>

<section class="secao secao--creme" id="contato" aria-labelledby="t-contato">
  <div class="wrap contato">
    <div>
      <h2 id="t-contato">Contato</h2>
      ${blocoContato()}
    </div>
    ${blocoMapa()}
  </div>
</section>`;
  layout({ caminho: '', titulo: C.nome, descricao: `${C.profissional}, ${C.titulo.toLowerCase()} em Cascavel – PR (${C.conselho}). Gerenciamento de pele, injetáveis, tecnologias e corporais, com avaliação individual e hora marcada.`, corpo, jsonld: [jsonldNegocio, faqLd(D.faq.map((f) => [f.p, f.r]))], scripts: ['assets/js/horarios.js', 'assets/js/guia.js', 'assets/js/vitrine.js'], prioridade: '1.0' });
}

function blocoContato() {
  return `<dl>
  <div><dt>Endereço</dt><dd>${esc(C.rua)} – ${esc(C.bairro)}<br>${esc(C.cidade)} – ${C.uf} · CEP ${C.cep}</dd></div>
  <div><dt>Horário</dt><dd>${esc(C.horarioTexto)}</dd></div>
  <div><dt>WhatsApp</dt><dd><a href="${waLink('Olá! Vim pelo site e gostaria de mais informações.')}" rel="noopener" target="_blank">${C.whatsappTexto}</a></dd></div>
  <div><dt>Instagram</dt><dd><a href="https://www.instagram.com/${C.instagram}/" rel="noopener" target="_blank">@${C.instagram}</a></dd></div>
  <div><dt>E-mail</dt><dd><a href="mailto:${C.email}">${C.email}</a></dd></div>
</dl>`;
}
function blocoMapa() {
  return `<div class="mapa" data-mapa="${esc(C.google.mapaEmbed)}">
  <div class="aviso">
    <p><strong>Mapa</strong></p>
    <p class="pequeno">Para proteger a sua privacidade, o mapa do Google só carrega se você pedir.</p>
    <div class="acoes" style="justify-content:center;margin-top:10px"><button class="botao" type="button" data-carregar-mapa>Mostrar mapa</button><a class="botao botao--contorno" href="${C.google.mapa}" rel="noopener" target="_blank">Abrir no Google Maps</a></div>
  </div>
</div>`;
}
function cartaoArtigo(a, r) {
  return `<a class="artigo-cartao" href="${r}conteudos/${a.slug}/"><div class="capa" role="presentation"></div>${a.rascunho ? '<span class="selo-rascunho">Rascunho</span>' : ''}<h3>${esc(a.titulo)}</h3><span class="pequeno suave">${esc(a.resumo)}</span></a>`;
}

// ---------------------------------------------------------------- Procedimentos
function procedimentosIndex() {
  const r = '../';
  const p = { caminho: 'procedimentos/', titulo: 'Procedimentos', descricao: 'Procedimentos faciais, injetáveis, tecnologias e corporais com a enfermeira esteta Camila Girardi, em Cascavel – PR.', migalhas: [['Procedimentos', 'procedimentos/']], prioridade: '0.9' };
  const grupos = D.categorias.map((c) => {
    const lista = D.procedimentos.filter((x) => x.cat === c.id);
    return `<section class="secao${c.id === 'injetaveis' || c.id === 'corporal' ? ' secao--creme' : ''}" id="${c.id}" aria-labelledby="t-${c.id}" data-grupo="${c.id}"><div class="wrap"><h2 id="t-${c.id}">${esc(c.nome)}</h2><div class="grade">${lista.map((x) => cartaoProc(x, r)).join('')}</div></div></section>`;
  }).join('\n');
  const corpo = `<div class="wrap" style="padding-top:28px">
  <div class="filtros" role="group" aria-label="Ir para a categoria">${D.categorias.map((c) => `<a class="chip" style="display:inline-flex;align-items:center;text-decoration:none" href="#${c.id}">${esc(c.nome)}</a>`).join('')}</div>
</div>
${grupos}`;
  layout({ ...p, corpo, jsonld: [{ '@context': 'https://schema.org', '@type': 'ItemList', itemListElement: D.procedimentos.map((x, i) => ({ '@type': 'ListItem', position: i + 1, name: x.nome, url: `${C.site}/procedimentos/${x.slug}/` })) }] });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Catálogo', 'Procedimentos', 'Sem promessa de resultado: cada pele responde de um jeito. A indicação certa é feita na avaliação.'));
}

function procedimentoPagina(p) {
  const r = '../../';
  const c = cat(p.cat);
  const termos = D.glossario.filter((g) => g.liga.includes(p.slug));
  const agendarHref = `${r}agendar/?procedimento=${p.slug}${p.variantes ? ':' + p.variantes[0].id : ''}`;
  const ficha = `<ul class="ficha"><li>${esc(c.singular)}</li><li>Tempo reservado: ${p.variantes ? p.variantes.map((x) => `${x.nome.split('— ')[1]} ${duracao(x.min)}`).join(' · ') : duracao(p.min)}</li><li data-preco="${p.slug}">Valor informado na avaliação</li></ul>
<div class="acoes"><a class="botao" href="${agendarHref}">Agendar ${p.avaliacao ? 'avaliação' : 'este procedimento'}</a>${p.avaliacao ? '' : `<a class="botao botao--contorno" href="${r}agendar/?procedimento=${p.cat === 'corporal' || p.slug === 'depilacao-a-laser' || p.slug.includes('corporal') ? 'avaliacao-corporal' : 'avaliacao-facial'}">Prefiro uma avaliação antes</a>`}</div>`;
  const t = T.textosDe(p);
  const corpo = `<div class="secao"><div class="estreito conteudo">
  <h2>O que é</h2>
  <p>${esc(p.resumo)} ${esc(t.oque)}</p>
  <h2>Para quem</h2>
  <p>${esc(t.para)} A indicação é sempre individual e confirmada na avaliação.</p>
  <h2>Como funciona</h2>
  <p>${esc(t.como)}</p>
  <p data-proc-sessoes="${p.slug}">${p.avaliacao ? 'É um único encontro, com tempo para as suas perguntas.' : 'O número de sessões e o intervalo entre elas dependem de cada caso e são definidos com você na avaliação.'}</p>
  <h2>Duração</h2>
  <p>${p.variantes ? `O tempo reservado na agenda depende da área: ${p.variantes.map((x) => `${x.nome.split('— ')[1]} (${duracao(x.min)})`).join(', ')}.` : `Reservamos ${duracao(p.min)} na agenda para este atendimento.`} O tempo pode variar conforme o caso.</p>
  <h2>Cuidados antes</h2>
  <p>${esc(t.antes)}</p>
  ${p.avaliacao ? '' : `<h2>Cuidados depois</h2>
  <p>As orientações completas estão no guia <a href="${r}cuidados/${p.slug}/">Como cuidar da pele depois: ${esc(p.nome)}</a>. Você também recebe esse guia por e-mail depois do atendimento.</p>`}
  <h2>Contraindicações</h2>
  <p>${esc(t.contra)}</p>
  <h2>Perguntas frequentes</h2>
  <details class="pergunta"><summary>${p.avaliacao ? 'A avaliação tem algum procedimento?' : 'Dói?'}</summary><p>${esc(t.doi)}</p></details>
  <details class="pergunta"><summary>${p.avaliacao ? 'Preciso fazer algum procedimento depois?' : 'Quantas sessões são necessárias?'}</summary><p data-proc-faq-sessoes="${p.slug}">${p.avaliacao ? 'Não. Você sai com as indicações e os valores e decide com calma, sem compromisso.' : 'Depende de cada caso e é definido na avaliação, de acordo com a sua pele e o que você espera.'}</p></details>
  <details class="pergunta"><summary>Posso voltar à rotina no mesmo dia?</summary><p data-proc-rotina="${p.slug}">${esc(t.rotina)}</p></details>
</div></div>
<div class="secao secao--creme" data-vitrine-bloco hidden><div class="wrap">
  <h2>Antes e depois</h2>
  <p class="pequeno suave">Fotos publicadas com a autorização das clientes. Os resultados variam de pessoa para pessoa.</p>
  <div class="grade grade--ad" data-vitrine="galeria" data-proc="${p.slug}"></div>
</div></div>
<div class="secao" data-vitrine-bloco hidden><div class="wrap">
  <h2>No Instagram da Camila</h2>
  <div class="grade grade--bib" data-vitrine="biblioteca" data-modo="proc" data-proc="${p.slug}" data-limite="6"></div>
</div></div>
<div class="secao" style="padding-top:0"><div class="estreito conteudo">
  ${(() => { const irmaos = D.procedimentos.filter((x) => x.cat === p.cat && x.slug !== p.slug && !x.avaliacao).slice(0, 6); return irmaos.length ? `<h2>Veja também</h2><p>${irmaos.map((x) => `<a href="${r}procedimentos/${x.slug}/">${esc(x.nome)}</a>`).join(' · ')}</p>` : ''; })()}
  ${termos.length ? `<h2>Termos relacionados</h2><p>${termos.map((t) => `<a href="${r}glossario/#${slugify(t.termo)}">${esc(t.termo)}</a>`).join(' · ')}</p>` : ''}
  <p class="pequeno suave" style="margin-top:32px">Os resultados variam de pessoa para pessoa. Este conteúdo é informativo e não substitui a avaliação presencial.</p>
</div></div>`;
  layout({
    caminho: `procedimentos/${p.slug}/`, titulo: p.nome, tituloSeo: `${p.nome} em Cascavel – PR`, descricao: `${p.resumo} Com ${C.profissional}, ${C.titulo.toLowerCase()} em Cascavel – PR.`, corpo,
    migalhas: [['Procedimentos', 'procedimentos/'], [p.nome, `procedimentos/${p.slug}/`]],
    jsonld: [{ '@context': 'https://schema.org', '@type': 'MedicalProcedure', name: p.nome, description: p.resumo, url: `${C.site}/procedimentos/${p.slug}/`, provider: { '@id': C.site + '/#clinica' } },
      faqLd(p.avaliacao
        ? [['A avaliação tem algum procedimento?', t.doi], ['Preciso fazer algum procedimento depois?', 'Não. Você sai com as indicações e os valores e decide com calma, sem compromisso.'], ['Posso voltar à rotina no mesmo dia?', t.rotina]]
        : [['Dói?', t.doi], ['Quantas sessões são necessárias?', 'Depende de cada caso e é definido na avaliação, de acordo com a sua pele e o que você espera.'], ['Posso voltar à rotina no mesmo dia?', t.rotina]])],
    scripts: ['assets/js/vitrine.js'],
  });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab(c.nome, p.nome, p.resumo, ficha));
}

// ---------------------------------------------------------------- Guia (página própria)
function objetivoPagina() {
  const corpo = `<div class="secao"><div class="wrap">${guiaHTML('../')}</div></div>`;
  layout({ caminho: 'objetivo/', titulo: 'Qual é o seu objetivo?', descricao: 'Guia em 3 passos: escolha o seu objetivo, veja os procedimentos que costumam ser avaliados e os próximos horários livres.', corpo, migalhas: [['Seu objetivo', 'objetivo/']], scripts: ['assets/js/horarios.js', 'assets/js/guia.js'] });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Guia em 3 passos', 'Qual é o seu objetivo?', 'Escolha o que você quer cuidar. A indicação final é feita pela Camila na avaliação presencial.'));
}

// ---------------------------------------------------------------- Agendar
function agendarPagina() {
  const opcoes = D.categorias.map((c) => `<optgroup label="${esc(c.nome)}">${D.procedimentos.filter((p) => p.cat === c.id).flatMap((p) => (p.variantes ? p.variantes.map((x) => [`${p.slug}:${x.id}`, x.nome, x.min]) : [[p.slug, p.nome, p.min]])).map(([val, nome, min]) => `<option value="${val}" data-min="${min}">${esc(nome)} · ${duracao(min)}</option>`).join('')}</optgroup>`).join('');
  const corpo = `<div class="secao"><div class="estreito">
<form class="form" data-agendar novalidate>
  <ol class="passos" aria-label="Etapas"><li class="atual">1 · Procedimento</li><li>2 · Dia e horário</li><li>3 · Seus dados</li></ol>
  <fieldset>
    <legend>Procedimento</legend>
    <label class="campo"><span>Qual atendimento você quer agendar?</span>
      <select name="procedimento" required><option value="">Escolha…</option>${opcoes}</select>
    </label>
    <p class="pequeno suave" style="margin:8px 0 0">Não sabe qual escolher? Comece por uma <strong>avaliação facial</strong> ou <strong>corporal</strong>, ou use o <a href="../objetivo/">guia “Qual é o seu objetivo?”</a>.</p>
  </fieldset>
  <fieldset>
    <legend>Dia e horário</legend>
    <p class="pequeno suave" style="margin-top:0">Horários livres já consideram a duração do atendimento.</p>
    <div class="dias" role="group" aria-label="Escolha o dia" data-dias></div>
    <div class="horarios" role="group" aria-label="Horários livres" data-horas></div>
    <div class="caixa caixa--alerta" data-sem-horario hidden>
      <p style="margin:0 0 8px"><strong>Este dia está sem horários livres.</strong> Entre na lista de espera: se alguém desmarcar, você recebe um aviso por e-mail.</p>
      <button class="botao botao--contorno" type="button" data-lista-espera>Me avise se abrir um horário</button>
    </div>
    <p class="pequeno suave" data-aviso-local hidden style="margin:10px 0 0">Os horários são confirmados pela Camila. Se algum já estiver ocupado, ela te avisa.</p>
  </fieldset>
  <fieldset>
    <legend>Seus dados</legend>
    <div class="duas-colunas">
      <label class="campo"><span>Nome completo</span><input type="text" name="nome" autocomplete="name" maxlength="120" required></label>
      <label class="campo"><span>WhatsApp</span><input type="tel" name="telefone" autocomplete="tel" inputmode="tel" maxlength="20" placeholder="(45) 9…" required></label>
      <label class="campo"><span>E-mail</span><input type="email" name="email" autocomplete="email" maxlength="120" required><small>Para enviar a confirmação e os lembretes.</small></label>
      <label class="campo"><span>Como conheceu a Camila? (opcional)</span><select name="conheceu"><option value="">Escolha…</option><option>Instagram</option><option>Google</option><option>Indicação</option><option>WhatsApp</option><option>Passei em frente</option><option>Outro</option></select></label>
      <label class="campo"><span>Quem indicou? (opcional)</span><input type="text" name="indicacao" maxlength="80"></label>
    </div>
    <label class="campo" style="margin-top:16px"><span>Observação (opcional)</span><textarea name="observacao" maxlength="500" rows="3"></textarea></label>
    <label class="isca" aria-hidden="true">Empresa<input type="text" name="empresa" tabindex="-1" autocomplete="off"></label>
    <div class="caixa caixa--info" data-sinal hidden style="margin-top:16px"></div>
    <label class="marcar" style="margin-top:16px"><input type="checkbox" name="aceite" required><span>Li e aceito a <a href="../privacidade/" target="_blank">Política de Privacidade</a> e a <a href="../politica-de-faltas/" target="_blank">Política de faltas e cancelamento</a>.</span></label>
  </fieldset>
  <div class="caixa caixa--erro" data-erro role="alert" hidden></div>
  <button class="botao" type="submit" style="width:100%;min-height:54px;font-size:1rem">Enviar pedido</button>
  <div class="caixa caixa--ok" data-ok role="status" hidden></div>
</form>
</div></div>`;
  layout({ caminho: 'agendar/', titulo: 'Agendar', descricao: `Agende sua avaliação ou procedimento com ${C.profissional} em Cascavel – PR. Escolha o dia e o horário livre.`, corpo, migalhas: [['Agendar', 'agendar/']], scripts: ['assets/vendor/qrcode.js', 'assets/js/pix.js', 'assets/js/horarios.js', 'assets/js/agendar.js'], prioridade: '0.9' });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Somente com hora marcada', 'Agendar', 'O pedido entra como pendente e a Camila confirma por e-mail.'));
}

// ---------------------------------------------------------------- Primeira visita
function primeiraVisita() {
  const corpo = `<div class="secao"><div class="wrap grade grade--2" style="gap:48px;align-items:start">
  <div class="conteudo">
    <h2>O que esperar</h2>
    <ol class="etapas" style="margin-bottom:28px">
      <li><strong>Confirmação</strong><span>Você recebe a confirmação por e-mail, com o endereço e um lembrete antes do dia.</span></li>
      <li><strong>Pré-anamnese</strong><span>Um link de uso único para responder, em casa, as perguntas sobre a sua saúde.</span></li>
      <li><strong>Conversa e avaliação</strong><span>A Camila escuta você, revisa a anamnese e avalia a sua pele. Cerca de 30 minutos.</span></li>
      <li><strong>Plano de cuidado</strong><span>Indicação, cuidados e valores explicados com calma, sem compromisso.</span></li>
    </ol>
    <h2>O que levar</h2>
    <ul>
      <li>Documento com foto.</li>
      <li>Nome dos medicamentos que você usa, se houver.</li>
      <li>Exames ou receitas recentes, se tiver.</li>
      <li data-dado-lista="levar" hidden></li>
    </ul>
    <h2>Chegue com tranquilidade</h2>
    <p>O atendimento é somente com hora marcada. Se precisar remarcar, avise com antecedência: veja a <a href="../politica-de-faltas/">Política de faltas e cancelamento</a>.</p>
    <div data-pagamento-bloco hidden><h2>Formas de pagamento</h2><p data-pagamento></p></div>
  </div>
  <div>
    <h2>Como chegar</h2>
    ${blocoContato()}
    <p style="margin-top:14px" data-dado-se="estacionamento" hidden><strong>Estacionamento:</strong> <span data-dado="estacionamento"></span></p>
    <div style="margin-top:18px">${blocoMapa()}</div>
  </div>
</div></div>
<div class="wrap" style="margin-bottom:72px"><div class="chamada"><div><h2>Pronta para começar?</h2><p>Escolha o dia e o horário da sua avaliação.</p></div><a class="botao" href="../agendar/?procedimento=avaliacao-facial">Agendar avaliação</a></div></div>`;
  layout({ caminho: 'primeira-visita/', titulo: 'Primeira visita', descricao: 'Como é a primeira avaliação: o que esperar, quanto tempo dura, o que levar e como chegar.', corpo, migalhas: [['Primeira visita', 'primeira-visita/']], scripts: ['assets/js/vitrine.js'], prioridade: '0.8' });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Primeira visita', 'Como é a sua avaliação', 'Tudo o que você precisa saber antes de vir.'));
}

// ---------------------------------------------------------------- Sobre, Biblioteca e Antes e depois (textos e conteúdos vêm do painel)
function sobrePagina() {
  const corpo = `<section class="secao"><div class="wrap sobre">
  <div class="foto">
    <picture>
      <source type="image/webp" srcset="../assets/img/fotos/camila-retrato-420.webp 420w, ../assets/img/fotos/camila-retrato.webp 606w" sizes="(max-width: 860px) 90vw, 460px">
      <img src="../assets/img/fotos/camila-retrato.webp" width="606" height="816" alt="${esc(C.profissional)}, ${esc(C.titulo.toLowerCase())}">
    </picture>
  </div>
  <div class="conteudo">
    <h2>Quem é a Camila</h2>
    <div data-vitrine="sobre"><p>A Camila Girardi é enfermeira esteta, registrada no COREN-PR, e atende em Cascavel com hora marcada. O trabalho dela une o conhecimento da enfermagem ao cuidado estético: cada atendimento começa por uma conversa para entender a sua pele, a sua rotina e o que você espera.</p><p>O compromisso é indicar só o que faz sentido para você, com segurança, técnica e respeito à sua naturalidade.</p></div>
    <p class="assinatura">${esc(C.profissional)}</p>
    <p class="pequeno suave">${esc(C.titulo)} · ${esc(C.conselho)}</p>
    <div data-vitrine-bloco hidden>
      <h2>Formação</h2>
      <ul class="formacao" data-vitrine="formacao"></ul>
    </div>
  </div>
</div></section>
<section class="secao secao--creme" aria-labelledby="t-jeito"><div class="wrap">
  <h2 id="t-jeito">Como a Camila trabalha</h2>
  <div class="diferenciais">${D.diferenciais.map((d) => `<div><strong>${esc(d.t)}</strong><span>${esc(d.d)}</span></div>`).join('')}</div>
</div></section>
<section class="secao" aria-labelledby="t-bib" data-vitrine-bloco hidden><div class="wrap">
  <h2 id="t-bib">Conteúdos da Camila</h2>
  <div class="grade grade--bib" data-vitrine="biblioteca" data-modo="destaques" data-limite="3"></div>
  <p style="margin-top:18px"><a href="../biblioteca/">Ver a biblioteca completa →</a></p>
</div></section>
<section class="secao secao--creme" aria-labelledby="t-espaco"><div class="wrap contato">
  <div><h2 id="t-espaco">O espaço</h2><p>Atendimento individual, somente com hora marcada, num ambiente reservado e preparado para procedimentos estéticos.</p>${blocoContato()}</div>
  ${blocoMapa()}
</div></section>
<div class="wrap" style="margin:56px auto 72px"><div class="chamada"><div><h2>Vamos conversar sobre a sua pele?</h2><p>A primeira etapa é uma avaliação com calma, sem compromisso.</p></div><a class="botao" href="../agendar/?procedimento=avaliacao-facial">Agendar avaliação</a></div></div>`;
  layout({ caminho: 'sobre/', titulo: `Sobre ${C.profissional}`, descricao: `Conheça ${C.profissional}, ${C.titulo.toLowerCase()} em Cascavel – PR (${C.conselho}): formação, jeito de trabalhar e o espaço de atendimento.`, corpo,
    migalhas: [['Sobre', 'sobre/']], scripts: ['assets/js/vitrine.js'], ogTipo: 'profile', prioridade: '0.9',
    jsonld: [{ '@context': 'https://schema.org', '@type': 'Person', name: C.profissional, jobTitle: C.titulo, url: `${C.site}/sobre/`, worksFor: { '@id': C.site + '/#clinica' }, sameAs: [`https://www.instagram.com/${C.instagram}/`] }] });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Sobre', `Prazer, ${C.profissional.split(' ')[0]}`, `${C.titulo} em Cascavel – PR, com um olhar cuidadoso para cada pessoa.`));
}
function bibliotecaPagina() {
  const corpo = `<div class="secao"><div class="wrap">
  <div class="filtros" role="group" aria-label="Filtrar por tema" data-bib-filtros hidden></div>
  <div class="bib-busca" data-bib-busca-campo hidden><label class="campo"><span>Buscar na biblioteca</span><input type="search" data-bib-busca placeholder="Ex.: toxina, manchas, sol"></label><span class="pequeno suave" data-bib-total aria-live="polite"></span></div>
  <div class="grade grade--bib" data-vitrine="biblioteca" data-modo="todos"></div>
  <p class="aviso-vazio" data-bib-vazio hidden>Em breve, os conteúdos do Instagram da Camila vão aparecer aqui. Enquanto isso, veja no <a href="https://www.instagram.com/${C.instagram}/" rel="noopener" target="_blank">@${C.instagram}</a>.</p>
  <p class="pequeno suave" style="margin-top:24px">Os vídeos e posts abrem no Instagram, em outra aba. Este site não carrega nada do Instagram enquanto você navega.</p>
</div></div>
<section class="secao secao--creme" aria-labelledby="t-artigos"><div class="wrap">
  <h2 id="t-artigos">Artigos</h2>
  <div class="grade">${D.conteudos.map((a) => cartaoArtigo(a, '../')).join('')}</div>
  <p style="margin-top:18px"><a href="../glossario/">Glossário de pele →</a></p>
</div></section>`;
  layout({ caminho: 'biblioteca/', titulo: 'Biblioteca de conteúdos', descricao: `Vídeos, posts e artigos da ${C.titulo.toLowerCase()} ${C.profissional} sobre procedimentos estéticos e cuidados com a pele, organizados por tema.`, corpo,
    migalhas: [['Biblioteca', 'biblioteca/']], scripts: ['assets/js/vitrine.js'], prioridade: '0.8' });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Biblioteca', 'Biblioteca de conteúdos', 'Os vídeos e posts do Instagram da Camila, organizados por tema, e os artigos do site.'));
}
function antesDepoisPagina() {
  const corpo = `<div class="secao"><div class="wrap">
  <div class="grade grade--ad" data-vitrine="galeria"></div>
  <p class="aviso-vazio" data-gal-vazio hidden>Em breve, fotos de antes e depois publicadas com a autorização das clientes.</p>
  <p class="pequeno suave" style="margin-top:28px">As fotos são publicadas somente com a autorização por escrito de cada cliente, sem identificação. Os resultados variam de pessoa para pessoa; a indicação é feita na avaliação.</p>
</div></div>
<div class="wrap" style="margin-bottom:72px"><div class="chamada"><div><h2>Quer saber o que funciona para você?</h2><p>Na avaliação, a Camila indica o cuidado certo para a sua pele.</p></div><a class="botao" href="../agendar/?procedimento=avaliacao-facial">Agendar avaliação</a></div></div>`;
  layout({ caminho: 'antes-e-depois/', titulo: 'Antes e depois', descricao: `Fotos de antes e depois de procedimentos feitos por ${C.profissional} em Cascavel – PR, publicadas com autorização das clientes.`, corpo,
    migalhas: [['Antes e depois', 'antes-e-depois/']], scripts: ['assets/js/vitrine.js'], prioridade: '0.7' });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Resultados', 'Antes e depois', 'Cada pele responde de um jeito. Estas são algumas clientes que autorizaram mostrar o resultado.'));
}

// ---------------------------------------------------------------- Vale-presente
function valePresente() {
  const procs = D.procedimentos.filter((p) => !p.avaliacao && !p.slug.startsWith('retorno'));
  const corpo = `<div class="secao"><div class="wrap grade grade--2" style="gap:40px;align-items:start">
  <div>
    <div class="vale-cartao" aria-label="Prévia do cartão" data-previa>
      <img class="mono" src="../marca/monograma-dourado.svg" alt="">
      <div class="topo-cartao"><img src="../marca/logo-horizontal-branco.svg" alt="${esc(C.nome)}" width="150" height="28"><span class="rotulo">VALE-PRESENTE</span></div>
      <span class="valor" data-previa-valor>R$ 200</span>
      <span class="para" data-previa-para>Para alguém especial</span>
      <span class="codigo">Código único gerado após o pagamento · validade de <span data-validade-vale>6</span> meses</span>
    </div>
    <p class="pequeno suave" style="margin-top:14px">O cartão chega por e-mail para quem recebe depois que a Camila confirmar o pagamento.</p>
  </div>
  <form class="form" data-vale novalidate>
    <fieldset>
      <legend>Presente</legend>
      <div class="opcoes" role="group" aria-label="Tipo de vale" style="grid-template-columns:1fr 1fr">
        <button class="opcao" type="button" aria-pressed="true" data-tipo="valor">Escolher valor</button>
        <button class="opcao" type="button" aria-pressed="false" data-tipo="procedimento">Escolher procedimento</button>
      </div>
      <div data-bloco="valor" style="margin-top:14px">
        <div class="filtros" role="group" aria-label="Valor">${[150, 200, 300, 500].map((x) => `<button class="chip" type="button" aria-pressed="${x === 200}" data-valor="${x}">R$ ${x}</button>`).join('')}</div>
        <label class="campo"><span>Outro valor (R$)</span><input type="number" name="valorOutro" min="50" max="5000" step="10" inputmode="numeric"></label>
      </div>
      <div data-bloco="procedimento" hidden style="margin-top:14px">
        <label class="campo"><span>Procedimento</span><select name="procedimento"><option value="">Escolha…</option>${procs.map((p) => `<option value="${p.slug}">${esc(p.nome)}</option>`).join('')}</select><small>O valor do procedimento é confirmado pela Camila antes do Pix.</small></label>
      </div>
    </fieldset>
    <fieldset>
      <legend>Quem dá e quem recebe</legend>
      <div class="duas-colunas">
        <label class="campo"><span>Seu nome</span><input type="text" name="de" maxlength="80" required></label>
        <label class="campo"><span>Seu e-mail</span><input type="email" name="emailDe" maxlength="120" required></label>
        <label class="campo"><span>Para quem</span><input type="text" name="para" maxlength="80" required></label>
        <label class="campo"><span>E-mail de quem recebe</span><input type="email" name="emailPara" maxlength="120" required></label>
      </div>
      <label class="campo" style="margin-top:16px"><span>Mensagem (opcional)</span><textarea name="mensagem" maxlength="300" rows="3"></textarea></label>
      <label class="isca" aria-hidden="true">Empresa<input type="text" name="empresa" tabindex="-1" autocomplete="off"></label>
      <label class="marcar" style="margin-top:16px"><input type="checkbox" name="aceite" required><span>Li e aceito a <a href="../privacidade/" target="_blank">Política de Privacidade</a>.</span></label>
    </fieldset>
    <div class="caixa caixa--erro" data-erro role="alert" hidden></div>
    <button class="botao" type="submit" style="width:100%;min-height:54px">Pagar com Pix</button>
    <div class="caixa caixa--ok pix" data-pix role="status" hidden></div>
  </form>
</div></div>`;
  layout({ caminho: 'vale-presente/', titulo: 'Vale-presente', descricao: `Presenteie com um momento de cuidado: vale-presente digital da ${C.nome}, pago no Pix e enviado por e-mail.`, corpo, migalhas: [['Vale-presente', 'vale-presente/']], scripts: ['assets/vendor/qrcode.js', 'assets/js/pix.js', 'assets/js/vale.js', 'assets/js/vitrine.js'], prioridade: '0.7' });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Presente', 'Vale-presente', 'Presenteie com um momento de cuidado. Quem recebe agenda direto com a Camila.'));
}

// ---------------------------------------------------------------- Glossário
function slugify(s) { return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); }
function glossarioPagina() {
  const termos = [...D.glossario].sort((a, b) => a.termo.localeCompare(b.termo, 'pt-BR'));
  const letras = [...new Set(termos.map((t) => t.termo[0].normalize('NFD')[0].toUpperCase()))];
  const corpo = `<div class="secao"><div class="estreito">
  <ul class="indice-letras" aria-label="Índice">${letras.map((l) => `<li><a href="#letra-${l}">${l}</a></li>`).join('')}</ul>
  <div class="termos">${termos.map((t, i) => {
    const l = t.termo[0].normalize('NFD')[0].toUpperCase();
    const primeiro = i === termos.findIndex((x) => x.termo[0].normalize('NFD')[0].toUpperCase() === l);
    return `<article class="termo" id="${slugify(t.termo)}"${primeiro ? ` data-letra="${l}"` : ''}>${primeiro ? `<span id="letra-${l}"></span>` : ''}<h2>${esc(t.termo)}</h2><p style="margin:0">${esc(t.texto)}</p><p class="liga">Procedimentos relacionados: ${t.liga.map((s) => `<a href="../procedimentos/${s}/">${esc(proc(s).nome)}</a>`).join(' · ')}</p></article>`;
  }).join('\n')}</div>
</div></div>`;
  layout({
    caminho: 'glossario/', titulo: 'Glossário de pele', descricao: 'Termos de estética e cuidados com a pele explicados de forma simples, com links para os procedimentos relacionados.', corpo, migalhas: [['Glossário de pele', 'glossario/']],
    jsonld: [{ '@context': 'https://schema.org', '@type': 'DefinedTermSet', name: 'Glossário de pele', hasDefinedTerm: termos.map((t) => ({ '@type': 'DefinedTerm', name: t.termo, description: t.texto })) }],
  });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Glossário', 'Glossário de pele', 'Termos que aparecem na conversa sobre estética, explicados de um jeito simples.'));
}

// ---------------------------------------------------------------- Cuidados depois
function cuidadosIndex() {
  const corpo = `<div class="secao"><div class="wrap">${D.categorias.map((c) => `<h2>${esc(c.nome)}</h2><ul class="lista-sugestoes" style="margin-bottom:28px">${D.procedimentos.filter((p) => p.cat === c.id && !p.avaliacao).map((p) => `<li><a href="${p.slug}/">${esc(p.nome)}</a></li>`).join('')}</ul>`).join('')}</div></div>`;
  layout({ caminho: 'cuidados/', titulo: 'Como cuidar da pele depois', descricao: 'Guias de cuidados depois de cada procedimento. O e-mail pós-atendimento leva direto para o guia certo.', corpo, migalhas: [['Cuidados depois', 'cuidados/']] });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Guias', 'Como cuidar da pele depois', 'Escolha o procedimento que você fez para ver os cuidados.'));
}
function cuidadosPagina(p) {
  const corpo = `<div class="secao"><div class="estreito conteudo">
  <div class="so-impressao impressao-topo"><img src="../../marca/logo-horizontal-cobre.svg" alt="${esc(C.nome)}" width="260" height="60"><p>Como cuidar da pele depois: <b>${esc(p.nome)}</b></p></div>
  <p class="nao-imprimir"><button class="botao botao--contorno" type="button" data-imprimir>Salvar em PDF ou imprimir</button></p>
  <h2>Nas primeiras 24 horas</h2><p>${esc(T.textosDe(p).cuidados.h24)}</p>
  <h2>Nos dias seguintes</h2><p>${esc(T.textosDe(p).cuidados.dias)}</p>
  <h2>O que evitar</h2><p>${esc(T.textosDe(p).cuidados.evitar)}</p>
  <h2>Quando falar com a Camila</h2><p>${esc(T.textosDe(p).cuidados.sinais)} Em caso de urgência, procure também um serviço de saúde.</p>
  <p class="pequeno suave">Estas são orientações gerais. Se a Camila passou alguma orientação diferente para você, siga a dela.</p>
  <p class="nao-imprimir"><a class="botao" href="${waLink(`Olá, Camila! Fiz ${p.nome} e tenho uma dúvida sobre os cuidados.`)}" rel="noopener" target="_blank">Tirar dúvida pelo WhatsApp</a></p>
  <p class="pequeno nao-imprimir"><a href="../../procedimentos/${p.slug}/">Sobre o procedimento ${esc(p.nome)} →</a></p>
  <p class="so-impressao pequeno">${esc(C.nome)} · ${esc(C.profissional)}, ${esc(C.titulo.toLowerCase())} · ${esc(C.conselho)}<br>WhatsApp ${esc(C.whatsappTexto)} · ${C.site.replace('https://', '')}</p>
</div></div>`;
  layout({ caminho: `cuidados/${p.slug}/`, titulo: `Cuidados depois: ${p.nome}`, descricao: `Como cuidar da pele depois de ${p.nome}: orientações da ${C.profissional}.`, corpo, migalhas: [['Cuidados depois', 'cuidados/'], [p.nome, `cuidados/${p.slug}/`]], prioridade: '0.4' });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Como cuidar da pele depois', p.nome, ''));
}

// ---------------------------------------------------------------- Conteúdos
function conteudosIndex() {
  const corpo = `<div class="secao"><div class="wrap"><div class="grade">${D.conteudos.map((a) => cartaoArtigo(a, '../')).join('')}</div></div></div>`;
  layout({ caminho: 'conteudos/', titulo: 'Conteúdos', descricao: 'Conteúdos sobre cuidados com a pele e estética, escritos pela enfermeira esteta Camila Girardi.', corpo, migalhas: [['Conteúdos', 'conteudos/']] });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Blog', 'Conteúdos', 'Informação de confiança, sem promessas milagrosas.'));
}
function artigoPagina(a) {
  const corpo = `<article class="secao"><div class="estreito conteudo">
  ${a.rascunho ? '<p class="aviso-revisao"><span class="selo-rascunho">Rascunho</span> Texto de exemplo, ainda não publicado oficialmente. Não aparece no Google.</p>' : ''}
  ${a.corpo.map((x) => `<p>${ph(x)}</p>`).join('\n  ')}
  <p class="pequeno suave" style="margin-top:32px">Conteúdo informativo. Não substitui a avaliação presencial.</p>
</div></article>`;
  layout({
    caminho: `conteudos/${a.slug}/`, titulo: a.titulo, descricao: a.resumo, corpo, noindex: !!a.rascunho, ogTipo: 'article', migalhas: [['Conteúdos', 'conteudos/'], [a.titulo, `conteudos/${a.slug}/`]],
    jsonld: [{ '@context': 'https://schema.org', '@type': 'Article', headline: a.titulo, datePublished: a.data, author: { '@type': 'Person', name: C.profissional }, publisher: { '@id': C.site + '/#clinica' } }],
  });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab(dataBR(a.data), a.titulo, a.resumo));
}

// ---------------------------------------------------------------- Legais e formulários
function privacidade() {
  const corpo = `<div class="secao"><div class="estreito conteudo">
  <h2>Quem cuida dos seus dados</h2>
  <p>A controladora dos dados é ${esc(C.profissional)} (${esc(C.nome)}), ${esc(C.rua)}, ${esc(C.cidade)} – ${C.uf}. Contato para assuntos de privacidade: <a href="mailto:${C.email}">${C.email}</a> ou a página <a href="../meus-dados/">Meus dados</a>.</p>
  <h2>Quais dados coletamos e para quê</h2>
  <ul>
    <li><strong>Agendamento:</strong> nome, telefone, e-mail, procedimento, dia e horário, observação e quem indicou. Para marcar o atendimento, enviar confirmação e lembretes.</li>
    <li><strong>Pré-anamnese e ficha:</strong> informações de saúde (alergias, medicamentos, gestação, condições de pele) e fotos clínicas. São <strong>dados sensíveis</strong>, usados só para a segurança do seu atendimento.</li>
    <li><strong>Vale-presente:</strong> nomes e e-mails de quem dá e de quem recebe, valor e mensagem. Para emitir e enviar o cartão.</li>
    <li><strong>Pesquisa de satisfação:</strong> nota e comentário. Para melhorar o atendimento.</li>
    <li><strong>Financeiro:</strong> pagamentos e recibos. Para obrigações legais e fiscais.</li>
  </ul>
  <h2>Bases legais</h2>
  <p>Execução do atendimento que você pediu, cumprimento de obrigações legais e regulatórias, tutela da saúde (para os dados de saúde) e o seu consentimento, quando for o caso (por exemplo, uso de imagem).</p>
  <h2>Quem tem acesso</h2>
  <p>Os dados de saúde e as fotos são vistos apenas pela Camila e pela profissional que fizer o seu atendimento. Cada acesso a esses dados fica registrado. Fotos de antes e depois só são publicadas no site com o termo de uso de imagem assinado por você, sem o seu nome; você pode revogar a qualquer momento, e as fotos saem do site. As fotos originais continuam privadas.</p>
  <p>Usamos serviços do Google (Planilhas, Drive, Agenda e Gmail) para guardar e enviar as informações, e o GitHub para hospedar este site. Não vendemos nem compartilhamos dados para publicidade.</p>
  <h2>Por quanto tempo guardamos</h2>
  <p>Os registros de atendimento e de saúde são guardados pelo prazo exigido pelas normas de saúde e do conselho profissional. Dados de contato de quem não chegou a ser atendida podem ser apagados a qualquer momento, a pedido, pela página <a href="../meus-dados/">Meus dados</a>. Dados financeiros seguem os prazos fiscais.</p>
  <h2>Cookies</h2>
  <p>Este site não usa cookies de publicidade nem de estatística. O mapa do Google só é carregado se você tocar em “Mostrar mapa”, e os vídeos e posts da Biblioteca abrem no próprio Instagram, em outra aba; a partir daí, valem as regras de privacidade do Google ou do Instagram.</p>
  <p>Para saber quais canais trazem clientes, quando você envia um pedido de agendamento guardamos junto com ele de onde veio a visita (por exemplo: Google, Instagram ou WhatsApp) ou a sua resposta a “Como conheceu a Camila?”. Essa informação fica só na aba aberta do navegador até o envio, sem cookies, e não é usada para mais nada.</p>
  <h2>Seus direitos</h2>
  <p>Você pode pedir confirmação, cópia, correção, anonimização, portabilidade ou exclusão dos seus dados, e revogar consentimentos. Faça o pedido na página <a href="../meus-dados/">Meus dados</a>. Respondemos em até 15 dias. Alguns dados precisam ser mantidos por obrigação legal; nesses casos, explicamos o motivo.</p>
  <h2>Segurança</h2>
  <p>Acesso ao sistema com senha forte e código enviado por e-mail, registro de acesso a dados sensíveis, cópias de segurança diárias e proteção contra envio automatizado de formulários.</p>
  <p class="pequeno suave">Última atualização: ${dataBR('2026-12-07')}.</p>
</div></div>`;
  layout({ caminho: 'privacidade/', titulo: 'Política de Privacidade', descricao: 'Quais dados coletamos, para quê, por quanto tempo e como pedir cópia, correção ou exclusão (LGPD).', corpo, migalhas: [['Política de Privacidade', 'privacidade/']], prioridade: '0.3' });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('LGPD', 'Política de Privacidade', 'Como cuidamos dos seus dados, com a mesma atenção com que cuidamos da sua pele.'));
}
function politicaFaltas() {
  const corpo = `<div class="secao"><div class="estreito conteudo">
  <div data-politica-faltas>
    <h2>Remarcação e cancelamento</h2><p>Imprevistos acontecem. Você pode remarcar ou cancelar sem custo com pelo menos <b data-politica="remarcarHoras">24</b> horas de antecedência, pelo link do e-mail de confirmação ou pelo WhatsApp. Assim o horário pode ser oferecido para outra pessoa.</p>
    <h2>Atrasos</h2><p data-politica="atraso">Chegue com alguns minutos de antecedência. Se for se atrasar, avise pelo WhatsApp: o atendimento pode ser encurtado ou remarcado, para não atrasar quem vem depois.</p>
    <h2>Faltas e sinal</h2><p data-politica="sinal">Quando o agendamento tem sinal, ele garante o seu horário e é descontado do valor no dia. Se você remarcar dentro do prazo, ele vale para o novo horário. Em caso de falta sem aviso, o sinal não é devolvido.</p>
    <p>Esses combinados existem para que todas as clientes tenham o seu horário respeitado. Obrigada pela compreensão!</p>
  </div>
</div></div>`;
  layout({ caminho: 'politica-de-faltas/', titulo: 'Política de faltas e cancelamento', descricao: 'Regras de remarcação, atrasos, faltas e sinal dos atendimentos.', corpo, scripts: ['assets/js/vitrine.js'], migalhas: [['Faltas e cancelamento', 'politica-de-faltas/']], prioridade: '0.3' });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Combinados', 'Política de faltas e cancelamento', 'Para que todas tenham o seu horário respeitado.'));
}
function meusDados() {
  const corpo = `<div class="secao"><div class="estreito">
<form class="form" data-form="lgpd" novalidate>
  <fieldset>
    <legend>Seu pedido</legend>
    <label class="campo"><span>O que você quer pedir?</span><select name="tipo" required><option value="">Escolha…</option><option>Cópia dos meus dados</option><option>Correção de dados</option><option>Exclusão dos meus dados</option><option>Revogar consentimento de uso de imagem</option><option>Outro pedido sobre meus dados</option></select></label>
    <div class="duas-colunas" style="margin-top:16px">
      <label class="campo"><span>Nome completo</span><input type="text" name="nome" maxlength="120" autocomplete="name" required></label>
      <label class="campo"><span>E-mail</span><input type="email" name="email" maxlength="120" autocomplete="email" required></label>
      <label class="campo"><span>WhatsApp</span><input type="tel" name="telefone" maxlength="20" autocomplete="tel"></label>
    </div>
    <label class="campo" style="margin-top:16px"><span>Detalhes (opcional)</span><textarea name="detalhes" maxlength="1000" rows="4"></textarea></label>
    <label class="isca" aria-hidden="true">Empresa<input type="text" name="empresa" tabindex="-1" autocomplete="off"></label>
  </fieldset>
  <p class="pequeno suave">Para proteger você, podemos pedir uma confirmação de identidade antes de enviar ou apagar dados. Prazo de resposta: até 15 dias.</p>
  <div class="caixa caixa--erro" data-erro role="alert" hidden></div>
  <button class="botao" type="submit">Enviar pedido</button>
  <div class="caixa caixa--ok" data-ok role="status" hidden></div>
</form>
</div></div>`;
  layout({ caminho: 'meus-dados/', titulo: 'Meus dados (LGPD)', descricao: 'Peça cópia, correção ou exclusão dos seus dados pessoais. Resposta em até 15 dias.', corpo, migalhas: [['Meus dados', 'meus-dados/']], scripts: ['assets/js/formularios.js'], prioridade: '0.3' });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('LGPD', 'Pedido sobre os seus dados', 'Cópia, correção ou exclusão: é um direito seu.'));
}
function preAnamnese() {
  const perguntas = (lista) => lista.map(([nome, texto]) => `<label class="campo"><span>${esc(texto)}</span><textarea name="${nome}" maxlength="600" rows="2"></textarea></label>`).join('');
  const corpo = `<div class="secao"><div class="estreito">
<div class="caixa caixa--alerta" data-link-status style="margin-bottom:20px">Abra esta página pelo link que chegou no seu e-mail de confirmação. O link é pessoal, de uso único, e vale até o dia do atendimento.</div>
<form class="form" data-form="anamnese" novalidate>
  <p class="pequeno suave">Responda do seu jeito. Se não tiver ou não souber, escreva “não”. As respostas são sigilosas: só a profissional que vai atender você tem acesso.</p>
  ${T.ANAMNESE.map(([g, l]) => `<fieldset><legend>${esc(g)}</legend>${perguntas(l)}</fieldset>`).join('\n  ')}
  <label class="marcar"><input type="checkbox" name="aceite" required><span>Declaro que as informações são verdadeiras e autorizo o uso delas para a segurança do meu atendimento, conforme a <a href="../privacidade/" target="_blank">Política de Privacidade</a>. Também me comprometo a avisar sobre qualquer mudança na minha saúde antes do atendimento.</span></label>
  <fieldset data-termo><legend>Termo de consentimento (opcional agora)</legend>
    <p class="pequeno">Se preferir, assine já pelo celular; senão, você assina no dia, na clínica.</p>
    <div class="termo-texto">${T.TERMO.map((x) => `<p>${esc(x)}</p>`).join('')}</div>
    <label class="marcar"><input type="checkbox" name="termo"><span>Li o termo de consentimento e concordo com ele.</span></label>
    <div class="assinatura-campo"><span class="pequeno" id="rot-assinatura">Assine com o dedo (ou com o mouse) no espaço abaixo:</span>
      <canvas data-assinatura width="600" height="200" role="img" aria-labelledby="rot-assinatura"></canvas>
      <button type="button" class="botao botao--contorno botao--pequeno" data-limpar-assinatura>Limpar assinatura</button></div>
    <input type="hidden" name="assinatura" value="">
  </fieldset>
  <div class="caixa caixa--erro" data-erro role="alert" hidden></div>
  <button class="botao" type="submit">Enviar respostas</button>
  <div class="caixa caixa--ok" data-ok role="status" hidden></div>
</form>
</div></div>`;
  layout({ caminho: 'pre-anamnese/', titulo: 'Pré-anamnese', descricao: 'Pré-anamnese online para o seu atendimento.', corpo, noindex: true, migalhas: [['Pré-anamnese', 'pre-anamnese/']], scripts: ['assets/js/formularios.js'] });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Antes do atendimento', 'Pré-anamnese', 'Responda com calma, em casa. As respostas vão direto para a sua ficha, com sigilo.'));
}
function pesquisa() {
  const corpo = `<div class="secao"><div class="estreito">
<form class="form" data-form="pesquisa" novalidate>
  <fieldset>
    <legend>De 0 a 10, quanto você indicaria a Camila para uma amiga?</legend>
    <div class="nota" role="radiogroup" aria-label="Nota de 0 a 10">${Array.from({ length: 11 }, (_, i) => `<label><input type="radio" name="nota" value="${i}" required><span>${i}</span><span class="visually-hidden"> ponto${i === 1 ? '' : 's'}</span></label>`).join('')}</div>
    <div class="duas-colunas pequeno suave" style="margin-top:6px"><span>0 = nada provável</span><span style="text-align:right">10 = com certeza</span></div>
    <label class="campo" style="margin-top:16px"><span>Quer contar mais? (opcional)</span><textarea name="comentario" maxlength="800" rows="4"></textarea></label>
    <label class="marcar" style="margin-top:12px"><input type="checkbox" name="autorizaPublicar" value="Sim"><span>Autorizo publicar o meu comentário no site da Camila, só com o meu primeiro nome e a inicial do sobrenome. (opcional)</span></label>
  </fieldset>
  <div class="caixa caixa--erro" data-erro role="alert" hidden></div>
  <button class="botao" type="submit">Enviar</button>
  <div class="caixa caixa--ok" data-ok role="status" hidden></div>
</form>
</div></div>`;
  layout({ caminho: 'pesquisa/', titulo: 'Pesquisa de satisfação', descricao: 'Conte como foi o seu atendimento.', corpo, noindex: true, migalhas: [['Pesquisa', 'pesquisa/']], scripts: ['assets/js/formularios.js'] });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Sua opinião', 'Como foi o seu atendimento?', 'Leva menos de um minuto.'));
}

// Página dos botões dos e-mails: mostra o que vai acontecer e só age depois do clique
// (evita que o antivírus do e-mail, ao abrir o link, confirme ou cancele algo sozinho).
// Meu horário: a cliente remarca ou cancela sozinha pelo link do e-mail (até o prazo da Camila)
function meuHorario() {
  const corpo = `<div class="secao"><div class="estreito">
<div class="caixa caixa--info" data-mh-status role="status">Abrindo o seu agendamento…</div>
<div class="acao-cartao" data-mh hidden></div>
<div class="caixa caixa--ok" data-mh-ok role="status" hidden></div>
<div class="caixa caixa--erro" data-mh-erro role="alert" hidden></div>
<p class="pequeno suave" style="margin-top:24px">Dúvidas? <a href="https://wa.me/${C.whatsapp}" target="_blank" rel="noopener">Fale com a Camila no WhatsApp</a>. <a href="../politica-de-faltas/">Política de faltas e cancelamento</a>.</p>
</div></div>`;
  layout({ caminho: 'meu-horario/', titulo: 'Meu horário', descricao: 'Remarque ou cancele o seu agendamento pelo link do e-mail.', corpo, noindex: true, sitemap: false, migalhas: [['Meu horário', 'meu-horario/']], scripts: ['assets/js/meu-horario.js'] });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Agendamento', 'Meu horário', 'Remarque ou cancele com poucos toques.'));
}

function acaoPagina() {
  const corpo = `<div class="secao"><div class="estreito">
<div class="caixa caixa--info" data-acao-status role="status">Conferindo o link…</div>
<div class="acao-cartao" data-acao hidden>
  <h2 data-acao-titulo></h2>
  <p class="lead" data-acao-texto></p>
  <button class="botao" type="button" data-acao-botao></button>
</div>
<div class="caixa caixa--ok" data-acao-ok role="status" hidden></div>
<div class="caixa caixa--erro" data-acao-erro role="alert" hidden></div>
<p class="pequeno suave" style="margin-top:24px">Dúvidas? <a href="https://wa.me/${C.whatsapp}" target="_blank" rel="noopener">Fale com a Camila no WhatsApp</a>.</p>
</div></div>`;
  layout({ caminho: 'acao/', titulo: 'Confirmar', descricao: 'Confirmação de agendamento, presença ou pagamento pelo link do e-mail.', corpo, noindex: true, sitemap: false, migalhas: [['Confirmar', 'acao/']], scripts: ['assets/js/acao.js'] });
  const pg = paginas[paginas.length - 1];
  pg.html = comCabecalho(pg.html, cab('Agendamento', 'Só falta um toque', 'Confira abaixo e toque no botão para concluir.'));
}

// ---------------------------------------------------------------- sem internet (service worker do site)
// Páginas já visitadas abrem sem internet; as outras mostram esta página, com o WhatsApp.
function semInternet() {
  layout({
    caminho: '', titulo: 'Sem internet', descricao: 'Você está sem internet.', noindex: true, sitemap: false,
    corpo: `<section class="secao estampa"><div class="estreito centro"><img src="marca/monograma-cobre.svg" alt="" width="120" height="117" style="margin:0 auto 24px;width:120px"><p class="eyebrow">Sem conexão</p><h1>Parece que você está sem internet</h1><p class="lead">Esta página ainda não foi aberta neste aparelho, então não dá para mostrá-la agora. As páginas que você já visitou continuam abrindo.</p><p>Quando a conexão voltar, é só tocar em “Tentar de novo”. Se preferir, fale com a Camila pelo WhatsApp (abre quando houver sinal).</p><div class="acoes" style="justify-content:center"><button class="botao" type="button" onclick="location.reload()">Tentar de novo</button><a class="botao botao--contorno" href="https://wa.me/${C.whatsapp}">WhatsApp</a></div></div></section>`,
  });
  const pg = paginas.pop();
  fs.writeFileSync(path.join(RAIZ, 'sem-internet.html'), pg.html.replace(/<link rel="canonical"[^>]*>\n/, '').replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<base href="/">'));
  const essenciais = ['sem-internet.html', 'assets/css/marca.css', 'assets/css/site.css', 'assets/js/config.js', 'assets/js/site.js', 'marca/monograma-cobre.svg', 'marca/logo-horizontal-cobre.svg', 'favicon.svg',
    'assets/fontes/cormorant-garamond-latin-500-normal.woff2', 'assets/fontes/montserrat-latin-400-normal.woff2'].map((a) => (/\.(css|js)$/.test(a) ? v(a) : a));
  fs.writeFileSync(path.join(RAIZ, 'sw.js'), `// Service worker do site ${VERSAO} (gerado por ferramentas/site/gerar.js). Não mexe no painel (/gestao/) nem no servidor.
const CACHE = 'cgs-${VERSAO}';
const ESSENCIAIS = ${JSON.stringify(essenciais)};
self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ESSENCIAIS)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('cgs-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin || u.pathname.includes('/gestao/')) return;
  if (r.mode === 'navigate') {
    // página: tenta a internet primeiro (sempre a versão nova); sem internet, a cópia guardada ou o aviso
    e.respondWith(fetch(r).then((res) => { if (res.ok) { const c2 = res.clone(); caches.open(CACHE).then((c) => c.put(u.pathname, c2)); } return res; })
      .catch(() => caches.match(u.pathname).then((m) => m || caches.match('sem-internet.html'))));
    return;
  }
  if (!(u.search.includes('v=') || /\.(woff2|svg|png|jpg|webp|ico)$/.test(u.pathname))) return;
  e.respondWith(caches.match(r).then((m) => m || fetch(r).then((res) => { if (res.ok) { const c2 = res.clone(); caches.open(CACHE).then((c) => c.put(r, c2)); } return res; })));
});
`);
}

// ---------------------------------------------------------------- 404
function pagina404() {
  layout({
    caminho: '', titulo: 'Página não encontrada', descricao: 'Página não encontrada.', noindex: true, sitemap: false,
    corpo: `<section class="secao estampa"><div class="estreito centro"><img src="marca/monograma-cobre.svg" alt="" width="120" height="117" style="margin:0 auto 24px;width:120px"><p class="eyebrow">Erro 404</p><h1>Esta página não foi encontrada</h1><p class="lead">O endereço pode ter mudado. Que tal começar pelo início?</p><div class="acoes" style="justify-content:center"><a class="botao" href="./">Ir para o início</a><a class="botao botao--contorno" href="procedimentos/">Ver procedimentos</a></div></div></section>`,
  });
  const pg = paginas.pop();
  // O GitHub Pages serve o 404 em qualquer endereço: a <base> aponta para a raiz do site.
  pg.html = pg.html.replace('<meta charset="utf-8">', '<meta charset="utf-8">\n<script>(function(){var p=location.pathname,m=p.match(/^\\/camila-girardi-site\\//);document.write(\'<base href="\'+(m?m[0]:\'/\')+\'">\');})();</script>')
    .replace(/<link rel="canonical"[^>]*>\n/, '');
  fs.writeFileSync(path.join(RAIZ, '404.html'), pg.html);
}

// ---------------------------------------------------------------- Config JS, sitemap, robots, manifest
function configJS() {
  const procs = D.procedimentos.flatMap((p) => (p.variantes ? p.variantes.map((x) => ({ id: `${p.slug}:${x.id}`, slug: p.slug, nome: x.nome, min: x.min, cat: p.cat })) : [{ id: p.slug, slug: p.slug, nome: p.nome, min: p.min, cat: p.cat }]));
  const cfg = {
    versao: VERSAO,
    // Endereço do servidor (Apps Script). Vazio = site sem servidor: pedidos seguem pelo WhatsApp.
    api: 'https://script.google.com/macros/s/AKfycbw-lvzfAUXYWbTzaPrXJkZfX-x9jpSdqNw0k8FPwqO-qiAplh3T_EgmdXJEaUxrto7nsQ/exec',
    whatsapp: C.whatsapp,
    email: C.email,
    nome: C.nome,
    profissional: C.profissional,
    conselho: C.conselho,
    agenda: C.agenda,
    procedimentos: procs,
    objetivos: D.objetivos.map((o) => ({ ...o, sugere: o.sugere.map((s) => ({ slug: s, nome: proc(s).nome })), avaliacaoNome: proc(o.avaliacao).nome })),
    // Pix: preencher com a chave da clínica (Etapa 4 passa a vir do painel). Sem chave = Pix desligado.
    pix: { chave: '', nome: 'CAMILA GIRARDI', cidade: 'CASCAVEL' },
    precos: {},
  };
  fs.writeFileSync(path.join(RAIZ, 'assets/js/config.js'), `// Gerado por ferramentas/site/gerar.js — não editar à mão.\nwindow.CG = ${JSON.stringify(cfg, null, 1)};\n// Permite que os testes apontem para um servidor simulado.\ntry { var t = window.localStorage && localStorage.getItem('cg-api-teste'); if (t) window.CG.api = t; } catch (e) {}\n`);
}

function extras() {
  const hoje = '2026-12-07';
  const urls = paginas.filter((p) => p.sitemap).map((p) => `  <url><loc>${C.site}/${p.caminho}</loc><lastmod>${hoje}</lastmod><priority>${p.prioridade}</priority></url>`).join('\n');
  fs.writeFileSync(path.join(RAIZ, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  fs.writeFileSync(path.join(RAIZ, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /gestao/\nDisallow: /pre-anamnese/\nDisallow: /pesquisa/\nDisallow: /acao/\nDisallow: /meu-horario/\n\nSitemap: ${C.site}/sitemap.xml\n`);
  fs.writeFileSync(path.join(RAIZ, 'site.webmanifest'), JSON.stringify({
    name: C.nome, short_name: 'Camila Girardi', lang: 'pt-BR', start_url: './', scope: './', display: 'standalone',
    background_color: '#F8F2EC', theme_color: '#7A4E3E',
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  }, null, 2) + '\n');
}

// ---------------------------------------------------------------- Gerar tudo
inicio();
procedimentosIndex();
D.procedimentos.forEach(procedimentoPagina);
objetivoPagina();
agendarPagina();
primeiraVisita();
sobrePagina();
bibliotecaPagina();
antesDepoisPagina();
valePresente();
glossarioPagina();
cuidadosIndex();
D.procedimentos.filter((p) => !p.avaliacao).forEach(cuidadosPagina);
conteudosIndex();
D.conteudos.forEach(artigoPagina);
privacidade();
politicaFaltas();
meusDados();
preAnamnese();
pesquisa();
acaoPagina();
meuHorario();
pagina404();
semInternet();
configJS();

for (const p of paginas) {
  const dir = path.join(RAIZ, p.caminho);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'index.html'), p.html);
}
extras();
fs.mkdirSync(path.join(RAIZ, 'gestao/js'), { recursive: true });
fs.writeFileSync(path.join(RAIZ, 'gestao/js/textos.js'), `// Gerado por ferramentas/site/gerar.js a partir de ferramentas/site/textos.js — não editar à mão.
// Textos-base do painel: perguntas da pré-anamnese, termo de consentimento, contrato e uso de imagem.
window.CGTextos = ${JSON.stringify({ anamnese: Object.fromEntries(T.ANAMNESE.flatMap(([, l]) => l)), grupos: T.ANAMNESE.map(([g, l]) => [g, l.map(([k]) => k)]), termo: T.TERMO, termoImagem: T.TERMO_IMAGEM, contrato: T.CONTRATO }, null, 1)};
`);
require('../painel/paginas.js')(RAIZ, VERSAO);
fs.writeFileSync(path.join(RAIZ, 'ferramentas/site/og-paginas.json'), JSON.stringify(OG_PAGINAS, null, 1) + '\n');
fs.writeFileSync(path.join(RAIZ, 'ferramentas/site/paginas.json'), JSON.stringify(paginas.map((p) => p.caminho), null, 1) + '\n');
console.log(`${paginas.length} páginas geradas (+404). Versão ${VERSAO}.`);
