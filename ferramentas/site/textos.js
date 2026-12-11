// Textos-base do site (escritos para a Camila revisar). Regras: sem promessa de resultado (Cofen), sem nome de marca,
// linguagem simples. O que é dado DELA (anos de experiência, sessões, estacionamento, formas de pagamento…) não fica aqui:
// ela preenche no painel (Site › Textos do site) e o site completa sozinho.

// ---------------------------------------------------------------- por categoria
const CAT = {
  facial: {
    antes: 'Evite sol forte, bronzeamento e ácidos ou esfoliantes fortes nos dias anteriores. Venha com a pele limpa, sem maquiagem, e conte na avaliação se usa algum medicamento ou cosmético novo.',
    contra: 'Em geral, não é feito com a pele lesionada, irritada ou com infecção ativa na região (como herpes), durante a gestação para alguns ativos, ou em quem usa medicamentos que deixam a pele mais sensível. A avaliação confirma se é seguro para você.',
    doi: 'A maioria das pessoas sente apenas um leve desconforto. Quando o procedimento pede, a Camila usa recursos para deixar a experiência mais confortável, e você pode pedir uma pausa a qualquer momento.',
    rotina: 'Na maioria dos casos, sim. A pele pode ficar um pouco avermelhada ou sensível por algumas horas, e você sai com as orientações do que evitar.',
    cuidados: {
      h24: 'Mantenha a pele limpa, sem maquiagem e sem produtos novos. Lave o rosto com água fria ou morna e sabonete suave, sem esfregar. Use apenas o que a Camila indicou.',
      dias: 'Hidrate a pele e use protetor solar todos os dias, reaplicando ao longo do dia. Se houver descamação leve, deixe que ela saia sozinha, sem arrancar.',
      evitar: 'Sol direto, sauna, piscina e exercícios intensos nas primeiras 48 horas. Ácidos, esfoliantes e retinoides até a Camila liberar.',
      sinais: 'Vermelhidão que aumenta em vez de diminuir, dor forte, bolhas, pus, febre ou qualquer reação que preocupe você.',
    },
  },
  injetaveis: {
    antes: 'Evite bebida alcoólica nas 24 horas anteriores e, com orientação de quem prescreveu, medicamentos que aumentam o risco de roxos (como anti-inflamatórios e alguns suplementos). Conte na avaliação sobre alergias, uso de medicamentos e procedimentos que já fez.',
    contra: 'Em geral, não é feito durante a gestação e a amamentação, com infecção ou inflamação na região, em algumas doenças neuromusculares e autoimunes, ou com alergia aos componentes do produto. A avaliação confirma se é seguro para você.',
    doi: 'A sensação é de picadas rápidas. A Camila usa agulhas finas e, quando indicado, anestésico para deixar o procedimento mais confortável.',
    rotina: 'Na maioria dos casos, sim. Pode haver pequeno inchaço, vermelhidão ou um roxinho nos pontos de aplicação, que costumam passar em poucos dias.',
    cuidados: {
      h24: 'Não massageie nem pressione a região tratada. Evite deitar de bruços e abaixar a cabeça por muito tempo nas primeiras horas. Compressa fria, se a Camila orientar, ajuda no inchaço.',
      dias: 'Pequenos roxos e inchaço podem aparecer e somem aos poucos. Use protetor solar e siga as orientações do retorno, quando houver.',
      evitar: 'Exercícios intensos, bebida alcoólica, sauna, calor intenso e procedimentos faciais no mesmo período, até a Camila liberar.',
      sinais: 'Dor que aumenta, área muito vermelha, quente ou endurecida, mudança de cor da pele (branca ou arroxeada), alteração na visão, dificuldade para engolir ou falar, ou qualquer reação que preocupe você. Nesses casos, fale com a Camila na hora.',
    },
  },
  tecnologias: {
    antes: 'Evite sol e bronzeamento (inclusive autobronzeador) nas semanas anteriores. Venha com a pele limpa e sem cremes na região. Conte na avaliação se usa medicamentos que deixam a pele sensível ao sol.',
    contra: 'Em geral, não é feito durante a gestação, sobre pele bronzeada, lesionada ou com infecção, em quem usa marca-passo ou tem metal na região (para algumas tecnologias), ou em algumas doenças de pele. A avaliação confirma se é seguro para você.',
    doi: 'Você sente calor e um desconforto que varia de pessoa para pessoa e de região para região. A Camila ajusta o atendimento para que ele seja tolerável.',
    rotina: 'Depende da tecnologia. Algumas permitem voltar à rotina no mesmo dia; outras deixam a pele avermelhada e descamando por alguns dias. A Camila explica na avaliação o que esperar no seu caso.',
    cuidados: {
      h24: 'A pele pode ficar quente e avermelhada. Use compressas frias se a Camila orientar, não use maquiagem nem produtos novos e lave a região com cuidado.',
      dias: 'Hidrate bem e use protetor solar todos os dias, reaplicando. Se houver descamação ou crostinhas, não arranque: deixe sair sozinho.',
      evitar: 'Sol, piscina, sauna, depilação com cera e ácidos na região até a Camila liberar.',
      sinais: 'Bolhas, dor forte, feridas que não melhoram, manchas escuras ou claras novas, ou qualquer reação que preocupe você.',
    },
  },
  corporal: {
    antes: 'Beba bastante água nos dias anteriores e venha com roupas confortáveis. Conte na avaliação sobre doenças, cirurgias recentes e medicamentos em uso.',
    contra: 'Em geral, não é feito durante a gestação (para a maioria das técnicas), com trombose, infecção ou inflamação na região, em algumas doenças do coração, dos rins ou da circulação, ou com metal e marca-passo (para algumas tecnologias). A avaliação confirma se é seguro para você.',
    doi: 'A maioria das técnicas corporais é confortável. Algumas tecnologias e aplicações dão sensação de calor ou picadas leves.',
    rotina: 'Sim, na maioria dos casos você volta à rotina logo depois do atendimento.',
    cuidados: {
      h24: 'Beba bastante água e mantenha uma alimentação leve. Se houve aplicação, não massageie a região sem orientação.',
      dias: 'Mantenha a hidratação, a atividade física e a alimentação equilibrada: elas fazem parte do cuidado. Siga o intervalo combinado entre as sessões.',
      evitar: 'Excesso de sal, de bebida alcoólica e longos períodos parada, além do que a Camila indicar para o seu caso.',
      sinais: 'Dor que aumenta, inchaço em uma perna só, vermelhidão quente, falta de ar ou qualquer reação que preocupe você.',
    },
  },
  outros: {
    antes: 'Venha com tempo e, se possível, traga a lista dos medicamentos que usa e fotos ou informações de procedimentos anteriores.',
    contra: 'A avaliação é justamente o momento de identificar contraindicações e indicar o que é seguro para você.',
    doi: 'Não. A avaliação é uma conversa com análise da pele, sem procedimento.',
    rotina: 'Sim, a avaliação não exige nenhum cuidado depois.',
    cuidados: {
      h24: 'Siga as orientações combinadas no atendimento.',
      dias: 'Mantenha a rotina de cuidados indicada pela Camila e use protetor solar todos os dias.',
      evitar: 'O que a Camila indicar para o seu caso.',
      sinais: 'Qualquer reação que preocupe você.',
    },
  },
};

// ---------------------------------------------------------------- por procedimento
// oque: complemento ao resumo; para: para quem costuma ser procurado; como: como é o atendimento.
// doi/rotina/antes/cuidados: só quando é diferente do padrão da categoria.
const PROC = {
  'limpeza-de-pele': {
    oque: 'É um cuidado básico e importante para manter a pele saudável, removendo impurezas, cravos e o excesso de oleosidade.',
    para: 'Para quem quer uma pele com aspecto mais limpo e uniforme, tem cravos e oleosidade ou quer preparar a pele para outros tratamentos.',
    como: 'A Camila higieniza, esfolia e prepara a pele, faz a extração com cuidado e finaliza com máscara e ativos adequados ao seu tipo de pele.',
    rotina: 'Sim. A pele pode ficar um pouco avermelhada por algumas horas, principalmente nas áreas de extração.',
  },
  'limpeza-de-pele-dermaplaning': {
    oque: 'O dermaplaning remove a penugem fina e as células mortas da superfície, deixando a pele mais lisinha e com melhor absorção dos ativos.',
    para: 'Para quem quer, além da limpeza, uma pele com toque mais macio e uma base de maquiagem com acabamento melhor.',
    como: 'Depois da limpeza completa, a Camila passa uma lâmina estéril em ângulo sobre a pele, com movimentos suaves, e finaliza com hidratação e proteção.',
    doi: 'Não. O dermaplaning é indolor; a extração da limpeza pode dar um leve desconforto.',
  },
  microagulhamento: {
    oque: 'Os microcanais estimulam a renovação da pele e ajudam na absorção de ativos aplicados durante o procedimento.',
    para: 'Costuma ser procurado por quem quer melhorar a textura da pele, marcas de acne, poros aparentes, linhas finas e manchas.',
    como: 'Depois da higienização e do anestésico tópico, a Camila passa o aparelho com microagulhas estéreis, na profundidade definida para o seu caso, e aplica os ativos indicados.',
    rotina: 'A pele fica avermelhada, como depois de um dia de sol, por um a três dias. Muitas pessoas voltam ao trabalho no dia seguinte.',
  },
  microtox: {
    oque: 'Por ser aplicada de forma superficial, a toxina atua na pele, e não nos músculos da expressão.',
    para: 'Costuma ser procurado por quem quer uma pele com aspecto mais uniforme, com menos oleosidade e poros menos aparentes.',
    como: 'Depois da higienização e do anestésico tópico, a Camila faz pequenas aplicações bem superficiais na área planejada.',
    antes: 'Evite bebida alcoólica nas 24 horas anteriores e venha com a pele limpa. Conte na avaliação sobre alergias, medicamentos e procedimentos recentes.',
    cuidados: 'injetaveis',
  },
  'peeling-quimico': {
    oque: 'A intensidade varia conforme o ácido e a concentração escolhidos para a sua pele.',
    para: 'Costuma ser procurado por quem tem manchas, marcas de acne, textura irregular ou oleosidade.',
    como: 'A Camila prepara a pele, aplica o ácido indicado pelo tempo planejado e neutraliza ou remove quando necessário, finalizando com cuidados calmantes.',
    doi: 'É comum sentir ardência ou formigamento durante a aplicação, que passa logo depois.',
    rotina: 'Depende do peeling. Os mais leves permitem voltar à rotina no mesmo dia; os mais intensos podem causar descamação por alguns dias.',
  },
  'hydra-gloss': {
    oque: 'Na versão Color, um pigmento suave realça a cor natural dos lábios.',
    para: 'Para quem tem lábios ressecados, sem viço ou quer realçar a cor de forma delicada.',
    como: 'A Camila esfolia e prepara os lábios e aplica os ativos hidratantes com técnica de microagulhamento superficial; na versão Color, com pigmento.',
    rotina: 'Sim. Os lábios podem ficar um pouco inchados e sensíveis nas primeiras horas.',
    antes: 'Se você já teve herpes labial, avise na avaliação: pode ser preciso um cuidado antes. Venha sem batom.',
  },
  'radiofrequencia-facial': {
    oque: 'O aquecimento controlado estimula as fibras de sustentação da pele.',
    para: 'Costuma ser procurado por quem quer melhorar a firmeza e o aspecto de flacidez leve do rosto.',
    como: 'Com um gel condutor, a Camila desliza o aparelho pela pele, controlando a temperatura durante todo o atendimento. É um procedimento sem agulhas.',
    doi: 'Não. A sensação é de calor, parecida com uma massagem quente.',
    rotina: 'Sim, você pode voltar à rotina na hora.',
    cat: 'tecnologias',
  },
  'toxina-botulinica-terco-superior': {
    oque: 'Ela suaviza as linhas que se formam com a expressão, como as da testa, entre as sobrancelhas e os "pés de galinha".',
    para: 'Para quem quer suavizar linhas de expressão da parte de cima do rosto, mantendo a naturalidade.',
    como: 'A Camila avalia a sua expressão, marca os pontos e aplica pequenas quantidades com agulha fina. O efeito começa a aparecer em alguns dias.',
  },
  'toxina-botulinica-full-face': {
    oque: 'O planejamento considera o equilíbrio do rosto inteiro, sempre buscando um resultado natural.',
    para: 'Para quem quer suavizar linhas de expressão em várias regiões do rosto de forma harmônica.',
    como: 'A Camila analisa a sua expressão em movimento, define os pontos e as quantidades e faz as aplicações com agulha fina. O efeito começa a aparecer em alguns dias.',
  },
  'retorno-toxina-botulinica': {
    oque: 'É o momento de conferir o efeito da aplicação e fazer ajustes, quando necessário.',
    para: 'Para quem fez a aplicação de toxina botulínica com a Camila.',
    como: 'A Camila avalia a sua expressão, compara com o planejamento e, se indicado, faz um pequeno complemento.',
    doi: 'Na maioria das vezes, é só uma avaliação. Se houver complemento, a sensação é de picadas rápidas.',
  },
  'bioestimulador-de-colageno': {
    oque: 'O efeito é gradual: o próprio organismo produz colágeno ao longo das semanas seguintes.',
    para: 'Costuma ser procurado por quem quer melhorar a firmeza e a qualidade da pele do rosto ou do corpo.',
    como: 'Depois da higienização e do anestésico, a Camila aplica o produto com agulha ou cânula, em pontos planejados, e orienta sobre a massagem quando o produto pede.',
  },
  'preenchimento-labial': {
    oque: 'O ácido hialurônico é uma substância que o próprio corpo já produz, e o planejamento respeita o formato do seu rosto.',
    para: 'Para quem quer hidratar, contornar ou dar volume aos lábios de forma proporcional ao rosto.',
    como: 'A Camila desenha o planejamento com você, aplica anestésico e injeta o ácido hialurônico em pequenas quantidades, modelando aos poucos.',
    antes: 'Se você já teve herpes labial, avise na avaliação: pode ser preciso um cuidado antes. Evite bebida alcoólica e anti-inflamatórios (com orientação de quem prescreveu) nos dias anteriores.',
  },
  'preenchimento-facial': {
    oque: 'O ácido hialurônico repõe volume e dá sustentação em regiões que perderam estrutura com o tempo.',
    para: 'Costuma ser procurado para regiões como olheiras, maçãs do rosto, mandíbula, queixo e sulcos.',
    como: 'Depois da avaliação e do anestésico, a Camila aplica o ácido hialurônico com agulha ou cânula nas regiões planejadas, conferindo o resultado durante o atendimento.',
  },
  'harmonizacao-facial': {
    oque: 'Pode combinar diferentes técnicas, como toxina botulínica, preenchimentos e bioestimuladores, num plano feito para o seu rosto.',
    para: 'Para quem quer equilibrar as proporções do rosto e realçar os traços, mantendo a naturalidade.',
    como: 'A Camila faz uma análise completa do rosto, monta o plano com você e aplica as técnicas na ordem planejada, que pode ser dividida em mais de uma sessão.',
  },
  skinbooster: {
    oque: 'Diferente do preenchimento, ele não dá volume: o foco é a hidratação profunda e a qualidade da pele.',
    para: 'Costuma ser procurado por quem tem pele desidratada, sem viço ou com linhas finas.',
    como: 'Depois do anestésico, a Camila faz pequenas aplicações distribuídas pela região tratada.',
  },
  'ultrassom-microfocado-facial': {
    oque: 'A energia do ultrassom atua em camadas profundas da pele, estimulando a produção de colágeno, sem cortes.',
    para: 'Costuma ser procurado por quem quer melhorar a firmeza e o contorno do rosto e do pescoço.',
    como: 'A Camila marca a região, aplica o gel e passa o aparelho em linhas, ajustando a profundidade a cada área. O efeito é gradual nas semanas seguintes.',
    rotina: 'Sim. A pele pode ficar levemente avermelhada ou sensível ao toque por alguns dias.',
  },
  'ultrassom-microfocado-regiao': {
    oque: 'Indicado para tratar uma área específica, como olhos, pescoço ou papada.',
    para: 'Para quem quer cuidar da firmeza de uma região específica do rosto ou do pescoço.',
    como: 'A Camila marca a região, aplica o gel e passa o aparelho em linhas, na profundidade adequada para aquela área.',
    rotina: 'Sim. A pele pode ficar levemente sensível por alguns dias.',
  },
  'ultrassom-microfocado-corporal': {
    oque: 'A energia do ultrassom atua nas camadas profundas, sem cortes, em regiões como abdômen, braços e coxas.',
    para: 'Costuma ser procurado por quem quer melhorar a firmeza da pele do corpo.',
    como: 'A Camila marca a região, aplica o gel e passa o aparelho em linhas, ajustando a profundidade a cada área.',
    rotina: 'Sim. A região pode ficar sensível ao toque por alguns dias.',
  },
  'laser-co2-facial': {
    oque: 'O laser fracionado trata pequenas colunas da pele, preservando a pele ao redor, o que ajuda na recuperação.',
    para: 'Costuma ser procurado para cicatrizes de acne, textura irregular, poros, manchas e linhas finas.',
    como: 'Depois do anestésico tópico, a Camila aplica o laser com os parâmetros definidos para a sua pele e finaliza com cuidados calmantes.',
    rotina: 'Programe alguns dias: a pele fica avermelhada, depois forma crostinhas finas e descama. A Camila explica o tempo esperado para o seu caso.',
  },
  'laser-co2-face-pescoco-colo': {
    oque: 'Trata rosto, pescoço e colo na mesma sessão, com parâmetros ajustados para cada região.',
    para: 'Costuma ser procurado para textura irregular, manchas e linhas finas no rosto, pescoço e colo.',
    como: 'Depois do anestésico tópico, a Camila aplica o laser em cada região com a intensidade adequada e finaliza com cuidados calmantes.',
    rotina: 'Programe alguns dias: a pele fica avermelhada, depois forma crostinhas finas e descama.',
  },
  'depilacao-a-laser': {
    oque: 'O laser atua na raiz do pelo, reduzindo o crescimento ao longo das sessões.',
    para: 'Para quem quer reduzir os pelos e diminuir a irritação e os pelos encravados da depilação tradicional.',
    como: 'Com a área raspada, a Camila aplica o laser com os parâmetros para o seu tipo de pele e de pelo. O tempo varia conforme a região.',
    antes: 'Raspe a região um dia antes (sem cera, pinça ou linha nas semanas anteriores) e evite sol e bronzeamento. Venha sem cremes ou desodorante na área.',
    doi: 'A sensação é de leves estalos quentes na pele, bem tolerável na maioria das regiões.',
    rotina: 'Sim, você volta à rotina na hora. A pele pode ficar levemente avermelhada por algumas horas.',
  },
  'drenagem-linfatica': {
    oque: 'É uma massagem com movimentos suaves e ritmados que acompanham o caminho do sistema linfático.',
    para: 'Costuma ser procurada por quem sente inchaço, retenção de líquido, pernas pesadas ou está no pós-operatório (com liberação médica).',
    como: 'Com você deitada e confortável, a Camila faz movimentos lentos e leves, começando pelo pescoço e seguindo pelas regiões do corpo.',
    doi: 'Não. A drenagem é suave e relaxante.',
  },
  'drenagem-sculpt': {
    oque: 'Une as manobras da drenagem a movimentos mais firmes de modelagem.',
    para: 'Para quem quer reduzir o inchaço e trabalhar o contorno do corpo.',
    como: 'A Camila combina manobras de drenagem e de modelagem, com ritmo e pressão adaptados a você.',
    doi: 'É uma massagem mais firme que a drenagem tradicional, mas confortável.',
  },
  'radiofrequencia-corporal': {
    oque: 'O aquecimento controlado estimula as fibras de sustentação da pele do corpo.',
    para: 'Costuma ser procurada por quem quer melhorar a firmeza da pele e o aspecto da celulite.',
    como: 'Com um gel condutor, a Camila desliza o aparelho pela região, controlando a temperatura. É sem agulhas.',
    doi: 'Não. A sensação é de calor, como uma massagem quente.',
  },
  'radiofrequencia-drenagem': {
    oque: 'Combina o aquecimento da radiofrequência com as manobras da drenagem no mesmo atendimento.',
    para: 'Para quem quer cuidar da firmeza da pele e, ao mesmo tempo, do inchaço e da retenção de líquido.',
    como: 'A Camila aplica a radiofrequência na região e, em seguida, faz a drenagem com movimentos suaves.',
    doi: 'Não. A sensação é de calor e relaxamento.',
  },
  'ativos-lipoliticos': {
    oque: 'Os ativos são aplicados em regiões com gordura localizada, como parte de um plano que inclui hábitos saudáveis.',
    para: 'Costuma ser procurado por quem tem gordura localizada em áreas específicas e mantém uma rotina de cuidados.',
    como: 'A Camila marca a região e aplica os ativos com agulhas finas, em vários pontos. O plano e o número de sessões são definidos na avaliação.',
    doi: 'A sensação é de picadas rápidas e, às vezes, ardência leve, que passa logo.',
    rotina: 'Sim. A região pode ficar inchada, avermelhada ou sensível por alguns dias.',
  },
  'secagem-de-vasinhos': {
    oque: 'Uma substância aplicada dentro dos vasinhos faz com que eles sequem e sejam absorvidos pelo corpo aos poucos.',
    para: 'Para quem tem vasinhos superficiais nas pernas e quer melhorar a aparência da pele.',
    como: 'Com agulhas bem finas, a Camila aplica a substância dentro dos vasinhos, um a um.',
    antes: 'Evite sol e bronzeamento nas pernas e não use cremes no dia. Conte na avaliação sobre histórico de trombose, varizes e uso de hormônios.',
    doi: 'A sensação é de picadas rápidas e, às vezes, ardência leve.',
    rotina: 'Sim. Podem aparecer pequenos roxos e manchinhas que somem aos poucos. Evite sol nas pernas.',
  },
  'microagulhamento-capilar': {
    oque: 'Os microcanais no couro cabeludo ajudam na absorção de ativos e estimulam a região.',
    para: 'Costuma ser procurado por quem percebe queda ou afinamento dos fios.',
    como: 'Com o couro cabeludo limpo, a Camila passa o aparelho de microagulhas nas áreas planejadas e aplica os ativos indicados.',
    antes: 'Lave o cabelo no dia e venha sem cremes, óleos ou finalizadores. Conte na avaliação sobre exames e tratamentos que já fez.',
    doi: 'A sensação é de leve desconforto, que varia conforme a região.',
    rotina: 'Sim. Evite lavar o cabelo e usar produtos no couro cabeludo pelo tempo que a Camila orientar.',
    cat: 'facial',
  },
  'avaliacao-facial': {
    oque: 'É o primeiro passo: uma conversa com calma para entender a sua pele, a sua rotina e o que você espera.',
    para: 'Para quem quer cuidar da pele do rosto e não sabe por onde começar, ou quer saber se um procedimento é indicado para você.',
    como: 'A Camila conversa com você, revisa a pré-anamnese, analisa a pele e explica as opções, os cuidados e os valores. Você sai com um plano, sem compromisso.',
  },
  'avaliacao-corporal': {
    oque: 'É o primeiro passo para cuidar do corpo com segurança e um plano feito para você.',
    para: 'Para quem quer cuidar do corpo (gordura localizada, firmeza, celulite, inchaço ou vasinhos) e quer saber o que é indicado.',
    como: 'A Camila conversa com você, revisa a pré-anamnese, avalia as regiões e explica as opções, os cuidados e os valores. Você sai com um plano, sem compromisso.',
  },
  'retorno-de-procedimentos': {
    oque: 'É o momento de acompanhar como a pele respondeu ao procedimento e ajustar os próximos passos.',
    para: 'Para quem já fez um procedimento com a Camila e tem retorno combinado.',
    como: 'A Camila avalia a região tratada, compara com as fotos do atendimento e orienta a continuidade do cuidado.',
    doi: 'Não. O retorno é uma avaliação.',
  },
};

function textosDe(p) {
  const t = PROC[p.slug] || {};
  const c = CAT[t.cat || p.cat] || CAT.outros;
  const cuid = t.cuidados === 'injetaveis' ? CAT.injetaveis.cuidados : (t.cuidados || c.cuidados);
  return {
    oque: t.oque || '', para: t.para || '', como: t.como || '',
    antes: t.antes || c.antes, contra: t.contra || c.contra, doi: t.doi || c.doi, rotina: t.rotina || c.rotina, cuidados: cuid,
  };
}

// ---------------------------------------------------------------- pré-anamnese (nomes curtos: viram o rótulo no painel)
const ANAMNESE = [
  ['Saúde', [
    ['saude-condicoes', 'Você tem alguma doença ou condição de saúde (por exemplo: diabetes, pressão alta, tireoide, doença autoimune, problema de coagulação ou de cicatrização)? Quais?'],
    ['saude-tratamentos', 'Está em algum tratamento médico agora, ou fez cirurgia ou internação nos últimos 6 meses? Conte qual.'],
    ['saude-historico', 'Já teve herpes, queloide (cicatriz alta), manchas depois de machucados ou alguma reação em procedimentos anteriores?'],
  ]],
  ['Alergias e medicamentos', [
    ['alergias', 'Tem alergia a algum medicamento, anestésico, cosmético, látex ou outra substância? Quais?'],
    ['medicamentos', 'Quais medicamentos, vitaminas ou suplementos você usa? Inclua anticoagulantes, anti-inflamatórios, isotretinoína, hormônios e antibióticos recentes.'],
  ]],
  ['Gestação e amamentação', [
    ['gestacao', 'Você está grávida, amamentando ou planejando engravidar nos próximos meses?'],
  ]],
  ['Pele e procedimentos anteriores', [
    ['pele-procedimentos', 'Já fez procedimentos estéticos? Quais e quando (por exemplo: toxina botulínica, preenchimento, peeling, laser)?'],
    ['pele-rotina', 'Quais produtos você usa na pele hoje (ácidos, retinoides, clareadores, protetor solar)? Toma sol com frequência?'],
    ['pele-objetivo', 'O que você mais gostaria de cuidar ou melhorar? Conte do seu jeito.'],
  ]],
];

// Termo de consentimento (base): o mesmo texto no site (assinatura pelo celular), no atendimento e em Documentos.
const TERMO = [
  'Declaro que fui informada, de forma clara, sobre o procedimento indicado: como ele é feito, os cuidados antes e depois, as alternativas e os possíveis efeitos, como vermelhidão, inchaço, sensibilidade, roxos, descamação e, mais raramente, reações alérgicas ou outras intercorrências.',
  'Sei que cada organismo responde de um jeito e que não há garantia de resultado. Entendo que seguir as orientações de cuidado e comparecer aos retornos faz parte do tratamento.',
  'Confirmo que as informações que dei sobre a minha saúde são verdadeiras e completas, e me comprometo a avisar sobre qualquer mudança antes do atendimento.',
  'Tive a oportunidade de tirar as minhas dúvidas e autorizo a realização do procedimento e o registro de fotos no meu prontuário, que são guardadas com sigilo. Sei que posso desistir a qualquer momento antes do início.',
];
// Termo de uso de imagem (base): usado em Documentos (painel)
const TERMO_IMAGEM = [
  'Autorizo, de forma gratuita, o uso das fotos do meu tratamento (antes e depois) para divulgação no site e nas redes sociais da clínica, sem o meu nome e sem dados que me identifiquem, salvo se eu autorizar expressamente.',
  'As fotos serão usadas apenas para mostrar o trabalho da clínica, de forma ética e sem edição que altere o resultado.',
  'Esta autorização vale até que eu peça o contrário. Posso revogá-la a qualquer momento, pelo WhatsApp ou pela página de privacidade do site, e as fotos serão retiradas do site e deixarão de ser usadas em novas publicações.',
];

// Cláusulas do contrato de pacote (base): usado em Documentos (painel)
const CONTRATO = [
  'O pacote dá direito ao número de sessões indicado acima, do procedimento indicado, a serem usadas pela cliente titular dentro do prazo de validade.',
  'O pagamento segue a forma combinada no ato da contratação. As sessões são agendadas com antecedência, conforme a disponibilidade da agenda e o intervalo indicado pela profissional.',
  'A remarcação sem custo deve ser pedida dentro do prazo informado na política de faltas. A falta sem aviso conta como sessão realizada.',
  'Sessões não usadas dentro da validade não são reembolsadas, salvo por motivo de saúde comprovado. Em caso de cancelamento do pacote, é devolvido o valor das sessões não realizadas, descontadas as sessões já feitas pelo valor avulso e eventuais custos de produtos já adquiridos para o tratamento.',
  'A profissional pode suspender ou adiar sessões por motivo de saúde ou de segurança da cliente, sem perda das sessões.',
];

module.exports = { CAT, PROC, textosDe, ANAMNESE, TERMO, TERMO_IMAGEM, CONTRATO };
