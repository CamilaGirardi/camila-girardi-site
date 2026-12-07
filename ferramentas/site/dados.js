// Dados do site. Textos entre [colchetes] são placeholders: vêm da Camila.
// Regras: sem promessa de resultado (Cofen); "toxina botulínica" em vez de marca comercial.

const clinica = {
  nome: 'Camila Girardi Estética Avançada',
  nomeCurto: 'Camila Girardi',
  profissional: 'Camila Girardi',
  titulo: 'Enfermeira Esteta',
  conselho: 'COREN-PR 499884',
  frase: 'Cuidado com leveza, segurança e respeito à individualidade.',
  rua: 'R. do Comércio, 713',
  bairro: 'Maria Luíza',
  cidade: 'Cascavel',
  uf: 'PR',
  cep: '85819-520',
  whatsapp: '5545999991249',
  whatsappTexto: '(45) 99999-1249',
  email: 'girardi531@hotmail.com',
  instagram: 'enfcamilagirardi',
  site: 'https://camilagirardi.com.br',
  horarioTexto: 'Segunda a sábado, das 8h às 19h, somente com hora marcada',
  // usado pelo agendamento enquanto o servidor não está ligado (o painel passa a mandar)
  agenda: {
    dias: { 1: [['08:00', '19:00']], 2: [['08:00', '19:00']], 3: [['08:00', '19:00']], 4: [['08:00', '19:00']], 5: [['08:00', '19:00']], 6: [['08:00', '19:00']] },
    intervaloMin: 15,
    passoMin: 30,
    diasAFrente: 30,
  },
  google: {
    perfil: 'https://www.google.com/maps/search/?api=1&query=Camila+Girardi+Est%C3%A9tica+Avan%C3%A7ada+Cascavel',
    avaliar: '', // [link "avaliar no Google" — pegar no Perfil da Empresa]
    mapa: 'https://www.google.com/maps/search/?api=1&query=R.+do+Com%C3%A9rcio%2C+713+-+Maria+Lu%C3%ADza%2C+Cascavel+-+PR%2C+85819-520',
    mapaEmbed: 'https://www.google.com/maps?q=R.+do+Com%C3%A9rcio,+713,+Cascavel+-+PR,+85819-520&output=embed',
  },
};

const categorias = [
  { id: 'facial', nome: 'Faciais', singular: 'Facial' },
  { id: 'injetaveis', nome: 'Injetáveis', singular: 'Injetável' },
  { id: 'tecnologias', nome: 'Tecnologias', singular: 'Tecnologia' },
  { id: 'corporal', nome: 'Corporais', singular: 'Corporal' },
  { id: 'outros', nome: 'Outros atendimentos', singular: 'Outros' },
];

// resumo: uma frase neutra sobre o que é (sem promessa). Revisar com a Camila.
// variantes: opções de agendamento com durações diferentes.
const procedimentos = [
  { slug: 'limpeza-de-pele', nome: 'Limpeza de pele', cat: 'facial', min: 90, resumo: 'Higienização profunda da pele do rosto, com etapas adaptadas ao tipo de pele.' },
  { slug: 'limpeza-de-pele-dermaplaning', nome: 'Limpeza de pele + Dermaplaning', cat: 'facial', min: 120, resumo: 'Limpeza de pele combinada à esfoliação física com lâmina, que remove células mortas e a penugem fina do rosto.' },
  { slug: 'microagulhamento', nome: 'Microagulhamento', cat: 'facial', min: 60, resumo: 'Técnica com microagulhas que cria microcanais na pele, usada no gerenciamento de pele.' },
  { slug: 'microtox', nome: 'Microtox', cat: 'facial', min: 60, resumo: 'Aplicação superficial e fracionada de toxina botulínica na pele.' },
  { slug: 'peeling-quimico', nome: 'Peeling químico', cat: 'facial', min: 50, resumo: 'Aplicação de ácidos sobre a pele para promover renovação das camadas superficiais.' },
  { slug: 'hydra-gloss', nome: 'Hydra Gloss / Hydra Gloss Color', cat: 'facial', min: 40, resumo: 'Protocolo de hidratação dos lábios, com opção de cor.' },
  { slug: 'radiofrequencia-facial', nome: 'Radiofrequência facial', cat: 'facial', min: 50, resumo: 'Tecnologia que aquece camadas da pele do rosto de forma controlada.' },

  { slug: 'toxina-botulinica-terco-superior', nome: 'Toxina botulínica — terço superior', cat: 'injetaveis', min: 45, resumo: 'Aplicação de toxina botulínica na região da testa, entre as sobrancelhas e ao redor dos olhos.' },
  { slug: 'toxina-botulinica-full-face', nome: 'Toxina botulínica — full face', cat: 'injetaveis', min: 60, resumo: 'Aplicação de toxina botulínica planejada para o rosto como um todo.' },
  { slug: 'retorno-toxina-botulinica', nome: 'Retorno de toxina botulínica', cat: 'injetaveis', min: 30, resumo: 'Consulta de reavaliação após a aplicação de toxina botulínica.' },
  { slug: 'bioestimulador-de-colageno', nome: 'Bioestimulador de colágeno', cat: 'injetaveis', min: 90, resumo: 'Aplicação de substância que estimula a produção de colágeno pelo próprio organismo.' },
  { slug: 'preenchimento-labial', nome: 'Preenchimento labial', cat: 'injetaveis', min: 60, resumo: 'Aplicação de ácido hialurônico nos lábios, planejada na avaliação.' },
  { slug: 'preenchimento-facial', nome: 'Preenchimento facial por região', cat: 'injetaveis', min: 60, resumo: 'Aplicação de ácido hialurônico em uma região específica do rosto.' },
  { slug: 'harmonizacao-facial', nome: 'Harmonização facial', cat: 'injetaveis', min: 120, resumo: 'Planejamento do rosto como um todo, combinando procedimentos definidos na avaliação.' },
  { slug: 'skinbooster', nome: 'Skinbooster', cat: 'injetaveis', min: 60, resumo: 'Aplicação de ácido hialurônico em pequenas quantidades, voltada à hidratação da pele.' },

  { slug: 'ultrassom-microfocado-facial', nome: 'Ultrassom microfocado facial', cat: 'tecnologias', min: 120, resumo: 'Tecnologia de ultrassom focado que atinge camadas profundas da pele do rosto.' },
  { slug: 'ultrassom-microfocado-regiao', nome: 'Ultrassom microfocado por região', cat: 'tecnologias', min: 60, resumo: 'Ultrassom microfocado aplicado em uma região específica.' },
  { slug: 'ultrassom-microfocado-corporal', nome: 'Ultrassom microfocado corporal', cat: 'tecnologias', min: 90, resumo: 'Ultrassom microfocado aplicado em áreas do corpo.' },
  { slug: 'laser-co2-facial', nome: 'Laser CO₂ facial', cat: 'tecnologias', min: 75, resumo: 'Laser fracionado de CO₂ aplicado no rosto.' },
  { slug: 'laser-co2-face-pescoco-colo', nome: 'Laser CO₂ face, pescoço e colo', cat: 'tecnologias', min: 90, resumo: 'Laser fracionado de CO₂ aplicado no rosto, no pescoço e no colo.' },
  {
    slug: 'depilacao-a-laser', nome: 'Depilação a laser', cat: 'tecnologias', min: 15, resumo: 'Redução de pelos com laser, por área do corpo.',
    variantes: [
      { id: 'pequena', nome: 'Depilação a laser — área pequena', min: 15 },
      { id: 'media', nome: 'Depilação a laser — área média', min: 30 },
      { id: 'grande', nome: 'Depilação a laser — área grande', min: 60 },
    ],
  },

  { slug: 'drenagem-linfatica', nome: 'Drenagem linfática', cat: 'corporal', min: 60, resumo: 'Massagem manual com movimentos suaves que acompanham o sistema linfático.' },
  { slug: 'drenagem-sculpt', nome: 'Drenagem Sculpt', cat: 'corporal', min: 70, resumo: 'Protocolo de drenagem com manobras modeladoras.' },
  { slug: 'radiofrequencia-corporal', nome: 'Radiofrequência corporal', cat: 'corporal', min: 60, resumo: 'Tecnologia que aquece camadas da pele do corpo de forma controlada.' },
  { slug: 'radiofrequencia-drenagem', nome: 'Radiofrequência + drenagem', cat: 'corporal', min: 75, resumo: 'Sessão que combina radiofrequência corporal e drenagem linfática.' },
  { slug: 'ativos-lipoliticos', nome: 'Aplicação de ativos lipolíticos', cat: 'corporal', min: 30, resumo: 'Aplicação de ativos em áreas de gordura localizada, conforme avaliação.' },
  { slug: 'secagem-de-vasinhos', nome: 'Secagem de vasinhos', cat: 'corporal', min: 45, resumo: 'Procedimento para vasinhos superficiais das pernas, indicado após avaliação.' },

  { slug: 'microagulhamento-capilar', nome: 'Microagulhamento capilar', cat: 'outros', min: 60, resumo: 'Microagulhamento aplicado no couro cabeludo.' },
  { slug: 'avaliacao-facial', nome: 'Avaliação facial', cat: 'outros', min: 30, resumo: 'Conversa e análise da pele do rosto para montar o plano de cuidado.', avaliacao: true },
  { slug: 'avaliacao-corporal', nome: 'Avaliação corporal', cat: 'outros', min: 30, resumo: 'Conversa e análise das queixas do corpo para montar o plano de cuidado.', avaliacao: true },
  { slug: 'retorno-de-procedimentos', nome: 'Retorno de procedimentos', cat: 'outros', min: 30, resumo: 'Consulta de acompanhamento depois de um procedimento.' },
];

// Guia "Qual é o seu objetivo?" -> sugestão para AVALIAÇÃO (a indicação final é da Camila)
const objetivos = [
  { id: 'linhas', titulo: 'Suavizar linhas de expressão', sugere: ['toxina-botulinica-terco-superior', 'microtox'], avaliacao: 'avaliacao-facial' },
  { id: 'pele', titulo: 'Textura, poros e manchas', sugere: ['limpeza-de-pele', 'microagulhamento', 'peeling-quimico', 'laser-co2-facial'], avaliacao: 'avaliacao-facial' },
  { id: 'firmeza', titulo: 'Firmeza e flacidez', sugere: ['ultrassom-microfocado-facial', 'bioestimulador-de-colageno', 'radiofrequencia-facial'], avaliacao: 'avaliacao-facial' },
  { id: 'contorno', titulo: 'Contorno e lábios', sugere: ['harmonizacao-facial', 'preenchimento-labial', 'preenchimento-facial'], avaliacao: 'avaliacao-facial' },
  { id: 'hidratacao', titulo: 'Hidratação e viço', sugere: ['skinbooster', 'hydra-gloss', 'limpeza-de-pele-dermaplaning'], avaliacao: 'avaliacao-facial' },
  { id: 'pelos', titulo: 'Remover pelos', sugere: ['depilacao-a-laser'], avaliacao: 'avaliacao-corporal' },
  { id: 'corpo', titulo: 'Medidas, inchaço e celulite', sugere: ['drenagem-linfatica', 'drenagem-sculpt', 'radiofrequencia-corporal', 'ativos-lipoliticos'], avaliacao: 'avaliacao-corporal' },
  { id: 'vasinhos', titulo: 'Vasinhos nas pernas', sugere: ['secagem-de-vasinhos'], avaliacao: 'avaliacao-corporal' },
  { id: 'cabelo', titulo: 'Couro cabeludo e queda', sugere: ['microagulhamento-capilar'], avaliacao: 'avaliacao-facial' },
];

// Glossário: linguagem simples, sem promessa. Revisar com a Camila.
const glossario = [
  { termo: 'Ácido hialurônico', texto: 'Substância que o corpo já produz e que ajuda a reter água na pele. Também é usada em preenchimentos e skinboosters.', liga: ['preenchimento-labial', 'preenchimento-facial', 'skinbooster'] },
  { termo: 'Barreira da pele', texto: 'Camada mais externa da pele, que protege contra agressões e evita a perda de água.', liga: ['limpeza-de-pele', 'hydra-gloss'] },
  { termo: 'Bioestimulador', texto: 'Produto aplicado na pele para estimular o organismo a produzir colágeno.', liga: ['bioestimulador-de-colageno'] },
  { termo: 'Celulite', texto: 'Aspecto irregular da pele, parecido com "casca de laranja", comum em coxas e glúteos.', liga: ['drenagem-sculpt', 'radiofrequencia-corporal'] },
  { termo: 'Colágeno', texto: 'Proteína que dá sustentação à pele. A produção diminui com o tempo.', liga: ['bioestimulador-de-colageno', 'microagulhamento', 'ultrassom-microfocado-facial'] },
  { termo: 'Dermaplaning', texto: 'Esfoliação feita com lâmina própria, que remove células mortas e a penugem fina do rosto.', liga: ['limpeza-de-pele-dermaplaning'] },
  { termo: 'Flacidez', texto: 'Perda de firmeza da pele, ligada à diminuição de colágeno e elastina.', liga: ['ultrassom-microfocado-facial', 'radiofrequencia-facial', 'bioestimulador-de-colageno'] },
  { termo: 'Fotoproteção', texto: 'Conjunto de cuidados para proteger a pele do sol, como o protetor solar diário.', liga: ['peeling-quimico', 'laser-co2-facial'] },
  { termo: 'Gordura localizada', texto: 'Acúmulo de gordura em regiões específicas do corpo.', liga: ['ativos-lipoliticos', 'ultrassom-microfocado-corporal'] },
  { termo: 'Linhas de expressão', texto: 'Marcas que aparecem com o movimento dos músculos do rosto, como ao sorrir ou franzir a testa.', liga: ['toxina-botulinica-terco-superior', 'microtox'] },
  { termo: 'Manchas', texto: 'Áreas da pele com cor diferente do restante, por exemplo pelo sol ou por inflamações.', liga: ['peeling-quimico', 'microagulhamento', 'laser-co2-facial'] },
  { termo: 'Microcanais', texto: 'Pequenas aberturas feitas na pele por microagulhas ou laser, que se fecham em pouco tempo.', liga: ['microagulhamento', 'microagulhamento-capilar', 'laser-co2-facial'] },
  { termo: 'Peeling', texto: 'Renovação das camadas superficiais da pele, feita com ácidos ou outros métodos.', liga: ['peeling-quimico'] },
  { termo: 'Poros', texto: 'Pequenas aberturas da pele por onde saem o suor e a oleosidade.', liga: ['limpeza-de-pele', 'microagulhamento'] },
  { termo: 'Retenção de líquido', texto: 'Acúmulo de líquido nos tecidos, que pode causar sensação de inchaço.', liga: ['drenagem-linfatica', 'radiofrequencia-drenagem'] },
  { termo: 'Sistema linfático', texto: 'Rede de vasos que recolhe o excesso de líquido dos tecidos e o devolve à circulação.', liga: ['drenagem-linfatica', 'drenagem-sculpt'] },
  { termo: 'Toxina botulínica', texto: 'Substância que relaxa temporariamente músculos onde é aplicada.', liga: ['toxina-botulinica-terco-superior', 'toxina-botulinica-full-face', 'microtox'] },
  { termo: 'Vasinhos', texto: 'Pequenos vasos superficiais visíveis na pele, comuns nas pernas.', liga: ['secagem-de-vasinhos'] },
];

const conteudos = [
  {
    slug: 'o-que-esperar-da-primeira-avaliacao', titulo: 'O que esperar da sua primeira avaliação', data: '2026-12-07', rascunho: true,
    resumo: 'Como funciona a conversa inicial e por que ela vem antes de qualquer procedimento.',
    corpo: [
      'A avaliação é o primeiro passo de qualquer cuidado. É nela que a Camila escuta o que te incomoda, entende a sua rotina e analisa a sua pele com calma.',
      'Antes do dia marcado, você recebe um link para responder a pré-anamnese pelo celular. Assim a conversa rende mais e nada importante fica de fora.',
      'No final, você sai sabendo quais caminhos fazem sentido para você, os cuidados de cada um e os valores, sem compromisso.',
      '[Texto em revisão pela Camila.]',
    ],
  },
  {
    slug: 'protetor-solar-no-dia-a-dia', titulo: 'Protetor solar no dia a dia', data: '2026-12-07', rascunho: true,
    resumo: 'Por que a fotoproteção faz parte de qualquer cuidado com a pele.',
    corpo: [
      'O sol está presente mesmo em dias nublados e dentro de casa, perto de janelas. Por isso o protetor solar entra na rotina todos os dias.',
      'Depois de procedimentos como peelings e lasers, a pele costuma ficar mais sensível, e a proteção ganha ainda mais importância.',
      '[Orientações da Camila sobre quantidade, reaplicação e escolha do protetor.]',
    ],
  },
  {
    slug: 'por-que-a-avaliacao-vem-antes', titulo: 'Por que a avaliação vem antes do procedimento', data: '2026-12-07', rascunho: true,
    resumo: 'Cada pele é única: a indicação certa depende de uma conversa individual.',
    corpo: [
      'Duas pessoas com a mesma queixa podem precisar de cuidados diferentes. Histórico de saúde, uso de medicamentos e rotina mudam tudo.',
      'Na avaliação, a Camila confere se há alguma contraindicação e monta um plano que respeita a sua individualidade.',
      '[Texto em revisão pela Camila.]',
    ],
  },
];

const faq = [
  { p: 'Preciso passar por avaliação antes?', r: 'Na maioria dos casos, sim. A avaliação é o momento de entender a sua pele, o seu histórico e indicar o cuidado certo. [Confirmar com a Camila quais procedimentos dispensam avaliação.]' },
  { p: 'Quanto tempo dura cada procedimento?', r: 'Cada procedimento tem o tempo reservado na agenda indicado na página dele. O tempo pode variar conforme o caso.' },
  { p: 'Quais as formas de pagamento?', r: '[Formas de pagamento aceitas pela clínica: Pix, cartão, parcelamento…]' },
  { p: 'Como remarcar ou cancelar?', r: 'Pelo WhatsApp ou pelos links do e-mail de lembrete. Veja a Política de faltas e cancelamento.' },
  { p: 'O atendimento é só com hora marcada?', r: 'Sim. Todos os atendimentos são com hora marcada, para que cada pessoa tenha o tempo e a atenção que merece.' },
];

const diferenciais = [
  { t: 'Avaliação individual', d: 'Cada plano começa por uma conversa sobre você, a sua pele e a sua rotina.' },
  { t: 'Segurança em primeiro lugar', d: 'Atendimento por enfermeira, com anamnese, termo de consentimento e materiais rastreados.' },
  { t: 'Hora marcada, sem pressa', d: 'Agenda organizada para que você seja atendida no horário e com calma.' },
  { t: 'Acompanhamento depois', d: 'Orientações de cuidado por escrito e retorno quando o procedimento pede.' },
];

const valores = ['Leveza', 'Segurança', 'Respeito', 'Individualidade', 'Acolhimento', 'Ciência'];

module.exports = { clinica, categorias, procedimentos, objetivos, glossario, conteudos, faq, diferenciais, valores };
