// Como usar: ajuda passo a passo, com busca. A parceira vê só as partes que ela usa.
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  // [título, para parceira?, passos]
  var TOPICOS = [
    ['Primeiros passos', true, ['Entre pelo endereço do site + /gestao/ (ex.: no celular, salve na tela inicial).', 'O painel funciona sem internet: o que você faz fica guardado no aparelho e é enviado quando a conexão volta (veja o aviso no alto da tela).', 'Para achar qualquer coisa, toque na lupa ou aperte Ctrl+K: clientes, atendimentos, lançamentos e páginas.', 'Errou? Quase toda ação mostra “Desfazer” por alguns segundos.']],
    ['Confirmar um pedido do site', false, ['No Início, em “Pedidos do site”, toque em Confirmar.', 'A cliente recebe o e-mail de confirmação (e, se houver sinal, o Pix).', 'Para recusar ou remarcar, abra o atendimento na Agenda.']],
    ['Marcar um atendimento', false, ['Agenda › toque no dia/horário ou em “+ Novo atendimento”.', 'Escolha a cliente (ou cadastre na hora), o procedimento e, se for o caso, o pacote e a profissional.', 'O sistema avisa se o horário bate com outro.']],
    ['Atender (modo atendimento)', true, ['Abra o atendimento e toque em “Modo atendimento” (ou vá em Atendimento no menu).', 'Confira os alertas de saúde e revise a pré-anamnese.', 'Confira os produtos e o lote (o sistema sugere o que vence primeiro).', 'Marque os pontos no mapa do rosto com as unidades ou ml.', 'Peça a assinatura do termo no dedo.', 'Toque em “Concluir atendimento”: marca Realizado, baixa o estoque, lança no Financeiro (com comissão se for parceira) e envia os cuidados por e-mail. Sem internet, fica na fila e conclui quando a conexão voltar.']],
    ['Receber um pagamento', false, ['Financeiro › toque no selo “A receber” ou “Vencido” do lançamento e escolha a data do recebimento.', 'Para lançar algo novo: “+ Entrada” ou “+ Saída”. Dá para parcelar e repetir todo mês.', 'Recibo: abra Documentos › Recibo, escolha a cliente e o pagamento, e toque em “Enviar por e-mail” ou “Imprimir”.', 'Nota fiscal: no recibo aparece o atalho para o portal da prefeitura com os dados para copiar.']],
    ['Pacotes e estoque', false, ['Procedimentos › Catálogo: preço, duração, sinal, retorno, cuidados e materiais de cada procedimento.', 'Procedimentos › Pacotes: venda de sessões (ex.: 10 sessões). Cada atendimento ligado ao pacote desconta uma.', 'Procedimentos › Estoque: “+ Entrada de compra” com lote, validade e custo. A baixa é automática pelo material do procedimento.', 'Os avisos de estoque baixo e validade em 30 dias aparecem no Início e chegam por e-mail.']],
    ['Clientes sumidas, indicações e vales', false, ['Relacionamento › Clientes sumidas: quem não volta há meses. Um toque manda o “Sentimos sua falta” por e-mail ou abre o WhatsApp com a mensagem pronta.', 'Relacionamento › Indicações: quem indicou quem. Quando a indicada faz o primeiro atendimento, quem indicou ganha o crédito configurado.', 'Relacionamento › Vales-presente: quando o Pix do vale cair, toque em “Pagamento recebido” e o vale vai para a presenteada.', 'Relacionamento › Lista de espera: quem quer ser avisada se abrir um horário.']],
    ['Tarefas', true, ['Tarefas › “+ Nova tarefa”. Escolha a responsável: ela recebe um e-mail.', 'No Quadro, mova a tarefa entre A fazer, Fazendo e Feita.', 'Algumas tarefas aparecem sozinhas: retorno chegando, indicação, pesquisa com nota baixa.']],
    ['Parceria', true, ['A parceira é convidada em Configurações › Equipe, com o % de comissão (e um fixo mensal, se houver).', 'A comissão é calculada sozinha quando ela conclui um atendimento.', 'Em Parceria você vê o extrato do mês, registra repasses e adiantamentos e marca o que já foi pago. A parceira vê só o extrato dela.']],
    ['Meu resultado e metas', false, ['Meu resultado mostra o que entrou, o que saiu, as retiradas da dona e a previsão do mês.', 'Para registrar uma retirada sua, lance uma saída com a categoria “Retirada da dona”.', 'As metas de faturamento e de atendimentos ficam em Configurações › Clínica.']],
    ['Mensagens automáticas', false, ['Configurações › Mensagens automáticas: ligue ou desligue cada e-mail e edite o texto.', 'Use {nome}, {procedimento}, {data} e {hora}.', 'Toque em “Ver prévia” para ver o e-mail como a cliente vai receber.', 'WhatsApp não é automático (não usamos serviço pago): os botões abrem o WhatsApp com a mensagem pronta para você enviar.']],
    ['Documentos', true, ['Documentos › escolha o documento e a cliente: os dados dela entram sozinhos.', 'Toque em “Imprimir / salvar PDF”.', 'Os trechos em amarelo aguardam o texto da Camila.', 'Toda abertura de documento fica registrada no histórico da cliente (exigência da LGPD).']],
    ['Privacidade (LGPD)', true, ['Dados de saúde só aparecem para a administradora e para a profissional do atendimento, e só com internet: não ficam guardados no aparelho.', 'Use “Sair” ao terminar num aparelho que não é seu: os dados locais são apagados.']],
  ];
  var area = null, termo = '';
  function desenhar() {
    var t = P.normal(termo), adm = P.admin();
    var lista = TOPICOS.filter(function (x) { return (adm || x[1]) && (!t || P.normal(x[0] + ' ' + x[2].join(' ')).indexOf(t) >= 0); });
    area.querySelector('[data-topicos]').innerHTML = lista.length ? lista.map(function (x) {
      return '<details class="cartao"' + (t ? ' open' : '') + '><summary><h2 style="display:inline">' + esc(x[0]) + '</h2></summary><ol>' + x[2].map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ol></details>';
    }).join('') : '<p class="vazio">Nada encontrado. Tente outra palavra.</p>';
  }
  P.registrar('ajuda', {
    titulo: 'Como usar', parceira: true,
    mostrar: function (el) {
      area = document.createElement('div'); area.className = 'modulo ajuda'; el.appendChild(area);
      area.innerHTML = '<div class="cabeca"><h1>Como usar</h1></div><div class="busca" style="max-width:420px"><label class="visually-hidden" for="ajuda-busca">Buscar na ajuda</label><input id="ajuda-busca" type="search" placeholder="Buscar na ajuda…"></div><div class="modulo" data-topicos style="gap:10px"></div>';
      area.querySelector('#ajuda-busca').addEventListener('input', function (e) { termo = e.target.value; desenhar(); });
      desenhar();
    },
  });
})();
