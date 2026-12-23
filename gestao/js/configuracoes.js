// Configurações: dados da clínica, horários do site, Pix e sinal, metas, mensagens automáticas (liga/desliga, texto, prévia
// e histórico), equipe (convites e comissão), despesas fixas, situação do sistema (cópia no Drive, agenda Google) e registro de acesso. Tudo é lido e salvo no servidor (precisa de internet).
(function () {
  'use strict';
  var P = window.CGP, esc = P.esc;
  var area = null, aba = 'clinica', cfg = null, info = {}, erro = '', historico = null, st = null, reg = null, regTipo = 'acesso', regBusca = '';
  var ABAS = [['clinica', 'Clínica'], ['horarios', 'Horários'], ['mensagens', 'Mensagens automáticas'], ['equipe', 'Equipe'], ['despesas', 'Despesas e taxas'], ['sistema', 'Sistema'], ['registro', 'Registro de acesso']];
  var GRUPOS = {
    clinica: [
      ['Dados da clínica', ['nomeClinica', 'emailClinica', 'emailAdmin', 'whatsapp', 'endereco']],
      ['Pix e sinal', ['pixChave', 'pixNome', 'pixCidade', 'prazoSinalHoras']],
      ['Metas do mês', ['metaFaturamento', 'metaAtendimentos']],
      ['Relacionamento', ['sumidaMeses', 'recompensaIndicacao', 'recompensaValor', 'validadeValeMeses', 'avaliarGoogle']],
      ['Política de faltas e nota fiscal', ['politicaFaltas', 'linkNfse']],
      ['Geladeira e limpeza', ['tempMin', 'tempMax', 'itensLimpezaDiaria', 'itensLimpezaTerminal']],
    ],
    horarios: [
      ['Horário de atendimento (o site só oferece horários dentro destes)', ['segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado', 'domingo']],
      ['Agenda do site', ['intervaloMin', 'passoMin', 'diasAFrente', 'antecedenciaHoras', 'prazoRemarcarHoras']],
    ],
  };
  var ROTULOS = { nomeClinica: 'Nome da clínica', emailClinica: 'E-mail da clínica', emailAdmin: 'E-mail da administradora', whatsapp: 'WhatsApp (55 + DDD + número)', agendaId: 'E-mail da sua agenda Google', endereco: 'Endereço',
    pixChave: 'Chave Pix', pixNome: 'Nome no Pix', pixCidade: 'Cidade no Pix', prazoSinalHoras: 'Prazo para pagar o sinal (horas)', metaFaturamento: 'Meta de faturamento (R$)', metaAtendimentos: 'Meta de atendimentos',
    sumidaMeses: 'Cliente “sumida” depois de (meses)', recompensaIndicacao: 'Recompensa por indicação (texto)', recompensaValor: 'Crédito por indicação (R$)', validadeValeMeses: 'Validade do vale-presente (meses)', avaliarGoogle: 'Link de avaliação no Google',
    politicaFaltas: 'Política de faltas (texto curto)', tempMin: 'Temperatura mínima da geladeira (°C)', tempMax: 'Temperatura máxima da geladeira (°C)', itensLimpezaDiaria: 'Itens da limpeza diária (um por linha)', itensLimpezaTerminal: 'Itens da limpeza terminal (um por linha)', linkNfse: 'Portal da NFS-e', segunda: 'Segunda', terca: 'Terça', quarta: 'Quarta', quinta: 'Quinta', sexta: 'Sexta', sabado: 'Sábado', domingo: 'Domingo',
    intervaloMin: 'Intervalo entre atendimentos (min)', passoMin: 'Horários de quanto em quanto (min)', diasAFrente: 'Dias à frente no site', antecedenciaHoras: 'Antecedência mínima (horas)', prazoRemarcarHoras: 'A cliente remarca ou cancela sozinha até (horas antes)' };
  var MSGS = [
    ['Lembretes', ['lembrete72h', 'lembrete24h', 'lembreteDia'], 'msgLembrete'],
    ['Cuidados depois do atendimento', ['posAtendimento'], 'msgPos'],
    ['Pesquisa de satisfação', ['pesquisa'], 'msgPesquisa'],
    ['Aniversário', ['aniversario'], 'msgAniversario'],
    ['Retorno', ['retorno'], 'msgRetorno'],
    ['Sentimos sua falta (enviada por você, em Relacionamento)', [], 'msgSumida'],
    ['Avisos de estoque para você', ['estoqueAvisos'], ''],
    ['Resumo do dia para você (às 8h, com a agenda, tarefas e contas do dia)', ['resumoDiario'], ''],
    ['Resumo do mês para você (dia 1º: atendimentos, faturamento, clientes novas e de onde vieram)', ['resumoMes'], ''],
  ];
  var LIGA = { lembrete72h: '3 dias antes', lembrete24h: '1 dia antes', lembreteDia: 'No dia (de manhã)', posAtendimento: 'Ligado', pesquisa: 'Ligada', aniversario: 'Ligado', retorno: 'Ligado', estoqueAvisos: 'Ligado', resumoDiario: 'Ligado', resumoMes: 'Ligado',
    backupDiario: 'Cópia diária da planilha no Google Drive (guarda as 30 últimas)', agendaGoogle: 'Copiar os atendimentos para a minha agenda Google',
    agendaBloqueia: 'Meus compromissos da agenda Google bloqueiam os horários do site' };

  function valor(k) { var x = (cfg || []).filter(function (c) { return c.chave === k; })[0]; return x ? x.valor : ''; }
  function desc(k) { var x = (cfg || []).filter(function (c) { return c.chave === k; })[0]; return x ? x.descricao : ''; }
  function carregar() {
    erro = '';
    P.chamar('config').then(function (r) {
      if (r.ok) { cfg = r.config; info = { versaoServidor: r.versaoServidor, emailsRestantes: r.emailsRestantes }; }
      else erro = r.erro === 'rede' ? 'Sem internet: as configurações precisam de conexão.' : 'Não foi possível carregar.';
      if (area && area.isConnected) desenhar();
    });
  }
  function salvar(valores, form, depois) {
    var er = form.querySelector('[data-erro]'), bt = form.querySelector('button[type=submit]');
    if (er) er.hidden = true;
    if (!Object.keys(valores).length) { P.aviso('Nada mudou.'); return; }
    if (bt) bt.disabled = true;
    P.chamar('salvarConfig', { valores: valores }).then(function (r) {
      if (bt) bt.disabled = false;
      if (r.ok || (r.salvos && r.salvos.length)) { (cfg || []).forEach(function (c) { if (c.chave in valores && (!r.campos || r.campos.indexOf(c.chave) < 0)) c.valor = String(valores[c.chave]); }); P.carregarCatalogo(); }
      if (r.ok) { P.aviso('Configurações salvas.'); if (depois) depois(); return; }
      var msg = r.erro === 'rede' ? 'Sem internet: não salvou.' : r.campos ? 'Confira: ' + r.campos.map(function (k) { return ROTULOS[k] || k; }).join(', ') + '.' : 'Não foi possível salvar.';
      if (er) { er.textContent = msg; er.hidden = false; } else P.aviso(msg);
      (r.campos || []).forEach(function (k) { var i = form.querySelector('[name="' + k + '"]'); if (i) i.setAttribute('aria-invalid', 'true'); });
    });
  }
  function grupo(t, ks) {
    return '<fieldset class="cartao" style="margin:0"><legend style="font-weight:600;padding:0 4px">' + esc(t) + '</legend><div class="grade-form">' + ks.map(function (k) {
      var longo = k === 'politicaFaltas' || k === 'endereco' || /^itensLimpeza/.test(k);
      return '<label class="campo' + (longo ? ' inteiro' : '') + '"><span>' + esc(ROTULOS[k] || k) + '</span>' + (k === 'politicaFaltas' || /^itensLimpeza/.test(k) ? '<textarea name="' + k + '" maxlength="1000">' + esc(valor(k)) + '</textarea>' : '<input name="' + k + '" value="' + esc(valor(k)) + '" maxlength="1000"' + (/Min$|Horas$|Meses$|meta|Valor$|diasAFrente|^temp/.test(k) ? ' inputmode="decimal"' : '') + (k === 'segunda' ? ' placeholder="08:00-12:00, 13:00-19:00"' : '') + '>') +
        (desc(k) && !/^(terca|quarta|quinta|sexta|sabado|domingo)$/.test(k) ? '<small class="suave">' + esc(desc(k)) + '</small>' : '') + '</label>';
    }).join('') + '</div></fieldset>';
  }
  function formCampos(nome) {
    return '<form data-form-config novalidate class="modulo" style="gap:14px">' + GRUPOS[nome].map(function (g) { return grupo(g[0], g[1]); }).join('') +
      (nome === 'horarios' ? '<p class="pequeno suave">Escreva os intervalos do dia separados por vírgula, como 08:00-12:00, 13:00-19:00. Deixe vazio o dia fechado. Bloqueios de um dia só (feriado, curso) se fazem na Agenda.</p>' : '') +
      '<div class="erro-form" data-erro hidden></div><div class="botoes"><button class="bt" type="submit">Salvar</button></div></form>';
  }
  function mensagens() {
    return '<p class="suave">Os e-mails saem sozinhos pelo servidor. Use {nome}, {procedimento}, {data} e {hora} no texto: eles são trocados pelos dados de cada cliente.</p>' +
      MSGS.map(function (m) {
        return '<form class="cartao" data-form-msg="' + m[2] + '" novalidate><h2>' + esc(m[0]) + '</h2>' +
          (m[1].length ? '<div class="filtros" style="margin:8px 0">' + m[1].map(function (k) { return '<label class="marcar"><input type="checkbox" name="' + k + '"' + (valor(k) === 'Sim' ? ' checked' : '') + '><span>' + LIGA[k] + '</span></label>'; }).join('') + '</div>' : '') +
          (m[2] ? '<label class="campo"><span>Texto</span><textarea name="' + m[2] + '" maxlength="1000" rows="3">' + esc(valor(m[2])) + '</textarea></label>' : '') +
          '<div class="erro-form" data-erro hidden></div><div class="botoes" style="margin-top:8px">' + (m[2] ? '<button type="button" class="bt bt--contorno" data-previa>Ver prévia</button>' : '') + '<button class="bt" type="submit">Salvar</button></div><div data-area-previa></div></form>';
      }).join('') +
      '<div class="cartao"><h2>Últimos e-mails enviados</h2>' + (historico === null ? '<button class="bt bt--contorno" data-historico>Carregar</button>' :
        historico.erro ? '<p class="aviso">Não foi possível carregar.</p>' :
          '<p class="pequeno suave">Ainda dá para enviar hoje: ' + historico.emailsRestantes + ' e-mails (limite do Google).</p><div class="tabela" tabindex="0" role="region" aria-label="Tabela (arraste para o lado)"><table><thead><tr><th>Quando</th><th>Para</th><th>Assunto</th><th>Situação</th></tr></thead><tbody>' +
          (historico.mensagens.length ? historico.mensagens.map(function (x) { return '<tr><td>' + esc(P.br(x.quando) + x.quando.slice(10)) + '</td><td>' + esc(x.para) + '</td><td>' + esc(x.assunto) + '</td><td>' + esc(x.situacao) + '</td></tr>'; }).join('') : '<tr><td colspan="4" class="vazio">Nenhum e-mail ainda.</td></tr>') + '</tbody></table></div>') + '</div>';
  }
  function equipe() {
    var eq = P.equipe();
    return '<p class="suave">Quem pode entrar no painel. A parceira vê só as clientes, os atendimentos, as tarefas e o extrato dela. Ao convidar, ela recebe um e-mail para criar a senha (o link vale 7 dias).</p>' +
      '<div class="cartao"><div class="lista-linhas">' + (eq.length ? eq.map(function (m) {
        return '<div><span style="flex:1 1 220px;min-width:0"><b>' + esc(m.nome) + '</b>' + (m.dona ? ' <span class="selo">Dona</span>' : '') + '<br><span class="suave pequeno">' + esc(m.email) + ' · ' + (m.papel === 'parceira' ? 'Parceira · ' + m.comissaoPct + '%' + (m.taxaFixa ? ' + ' + P.moeda(m.taxaFixa) + '/mês' : '') : 'Administradora') +
          (m.ultimoAcesso ? ' · último acesso ' + P.br(m.ultimoAcesso) : m.temSenha ? '' : ' · ainda não criou a senha') + '</span></span>' +
          '<span class="selo ' + (m.ativo === 'Sim' ? 'selo--verde' : 'selo--cinza') + '">' + (m.ativo === 'Sim' ? 'Ativa' : 'Sem acesso') + '</span><button class="bt bt--link" data-membro="' + esc(m.email) + '">Editar</button></div>';
      }).join('') : '<p class="vazio">Carregando…</p>') + '</div><div class="botoes" style="margin-top:12px"><button class="bt" data-membro="">+ Convidar pessoa</button></div></div>';
  }
  function editarMembro(m) {
    m = m || { papel: 'parceira', ativo: 'Sim', comissaoPct: 40 };
    var j = P.janela({ titulo: m.email ? 'Editar ' + P.primeiroNome(m.nome) : 'Convidar para o painel', html: '<form class="grade-form" novalidate>' +
      '<label class="campo"><span>Nome</span><input name="nome" required maxlength="80" value="' + esc(m.nome || '') + '"></label>' +
      '<label class="campo"><span>E-mail</span><input name="email" type="email" required maxlength="120" value="' + esc(m.email || '') + '"' + (m.email ? ' readonly' : '') + '></label>' +
      '<label class="campo"><span>Telefone</span><input name="telefone" inputmode="tel" value="' + esc(P.telefoneBr(m.telefone || '')) + '"></label>' +
      (m.dona ? '' : '<label class="campo"><span>Papel</span><select name="papel"><option value="parceira"' + (m.papel === 'parceira' ? ' selected' : '') + '>Parceira</option><option value="admin"' + (m.papel === 'admin' ? ' selected' : '') + '>Administradora (vê tudo)</option></select></label>' +
        '<label class="campo"><span>Comissão por atendimento (%)</span><input name="comissaoPct" inputmode="decimal" value="' + esc(m.comissaoPct || 0) + '"></label>' +
        '<label class="campo"><span>Fixo mensal pago a ela (R$)</span><input name="taxaFixa" inputmode="decimal" value="' + esc(m.taxaFixa || 0) + '"></label>' +
        '<label class="campo"><span>Acesso</span><select name="ativo"><option value="Sim">Ativa</option><option value="Não"' + (m.ativo === 'Não' ? ' selected' : '') + '>Sem acesso</option></select></label>') +
      '<div class="erro-form inteiro" data-erro hidden></div><div class="botoes inteiro"><button type="button" class="bt bt--contorno" data-cancelar>Cancelar</button><button class="bt" type="submit">' + (m.email ? 'Salvar' : 'Enviar convite') + '</button></div></form>' });
    j.el.querySelector('[data-cancelar]').addEventListener('click', j.fechar);
    j.el.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      var d = P.dadosForm(e.target), er = j.el.querySelector('[data-erro]'), bt = e.target.querySelector('[type=submit]');
      ['comissaoPct', 'taxaFixa'].forEach(function (k) { if (k in d) d[k] = (k === 'taxaFixa' ? P.lerDinheiro(d[k]) : Number(String(d[k]).replace(',', '.'))) || 0; });
      if (m.dona) { d.papel = 'admin'; d.ativo = 'Sim'; }
      bt.disabled = true;
      P.chamar('salvarMembro', { membro: d }).then(function (r) {
        bt.disabled = false;
        if (!r.ok) { er.textContent = { email: 'E-mail inválido.', nome: 'Escreva o nome.', rede: 'Sem internet.' }[r.erro] || 'Não foi possível salvar.'; er.hidden = false; return; }
        j.fechar(); P.aviso(r.convite ? 'Convite enviado para ' + d.email + '.' : 'Salvo.');
        P.carregarEquipe().then(function () { if (area.isConnected) desenhar(); });
      });
    });
  }
  function despesas() {
    var l;
    try { l = JSON.parse(valor('despesasFixas') || '[]'); } catch (e) { l = []; }
    var linhaD = function (x, i) {
      return '<div class="grade-form" data-linha style="align-items:end;border-top:1px solid #F1E7DF;padding-top:10px">' +
        '<label class="campo"><span>Descrição</span><input name="descricao" maxlength="80" value="' + esc(x.descricao || '') + '" placeholder="Ex.: Aluguel"></label>' +
        '<label class="campo"><span>Valor (R$)</span><input name="valor" inputmode="decimal" value="' + esc(x.valor ? String(x.valor).replace('.', ',') : '') + '"></label>' +
        '<label class="campo"><span>Dia do vencimento</span><input name="dia" inputmode="numeric" maxlength="2" value="' + esc(x.dia || '') + '"></label>' +
        '<label class="campo"><span>Categoria</span><select name="categoria">' + P.opcoesCategoria('Saída', x.categoria || 'Outras saídas') + '</select></label>' +
        '<button type="button" class="bt bt--link" data-tirar="' + i + '">Remover</button></div>';
    };
    return '<form class="cartao" data-form-despesas novalidate><p class="suave" style="margin-top:0">Contas que se repetem todo mês. Elas entram na previsão do Meu resultado e você lança todas de uma vez no Financeiro (botão “Despesas fixas do mês”).</p>' +
      '<div data-linhas>' + (l.length ? l : [{}]).map(linhaD).join('') + '</div>' +
      '<div class="erro-form" data-erro hidden></div><div class="botoes" style="margin-top:12px"><button type="button" class="bt bt--contorno" data-mais>+ Outra despesa</button><button class="bt" type="submit">Salvar</button></div></form>' + taxas();
  }
  // taxas da maquininha: descontadas do lucro e do caixa (Financeiro)
  var TAXAS = [['debito', 'Cartão de débito (%)'], ['credito', 'Cartão de crédito à vista (%)'], ['parcelado', 'Cartão de crédito parcelado (%)']];
  function taxas() {
    var t = P.taxasCartao();
    return '<form class="cartao" data-form-taxas novalidate><h2>Taxas da maquininha</h2><p class="suave" style="margin-top:4px">O Financeiro desconta estas taxas das entradas no cartão: o lucro e a parte da poupança ficam com o valor que cai de verdade na conta.</p>' +
      '<div class="grade-form">' + TAXAS.map(function (x) { return '<label class="campo"><span>' + x[1] + '</span><input name="' + x[0] + '" inputmode="decimal" value="' + esc(t[x[0]] ? String(t[x[0]]).replace('.', ',') : '') + '" placeholder="0"></label>'; }).join('') + '</div>' +
      '<div class="erro-form" data-erro hidden></div><div class="botoes" style="margin-top:12px"><button class="bt" type="submit">Salvar taxas</button></div></form>';
  }
  function quandoTxt(t) { return t ? P.br(t) + String(t).slice(10) : 'ainda não'; }
  function liga(k) { return '<label class="marcar"><input type="checkbox" name="' + k + '"' + (valor(k) === 'Sim' ? ' checked' : '') + '><span>' + esc(LIGA[k]) + '</span></label>'; }
  function sistema() {
    var s = P.sessao() || {}, u = P.ler('cgp-ultima-sync', 0), x = st || {};
    var carregando = !st ? '<p class="vazio">Carregando a situação do servidor…</p>' : st.erro ? '<p class="aviso">' + esc(st.erro === 'rede' ? 'Sem internet: a situação precisa de conexão.' : 'Não foi possível carregar a situação.') + '</p>' : '';
    var linha = function (rot, val) { return '<div><span style="flex:1 1 220px">' + rot + '</span><b>' + val + '</b></div>'; };
    return '<div class="cartao"><h2>Painel e servidor</h2><div class="lista-linhas">' +
      linha('Versão do painel', esc((document.querySelector('.rodape span') || {}).textContent || '')) +
      linha('Versão do servidor', esc(x.versaoServidor || info.versaoServidor || '—')) +
      linha('Última sincronização', u ? new Date(u).toLocaleString('pt-BR') : 'ainda não') +
      linha('Alterações esperando envio', String(P.pendentes())) +
      linha('E-mails que ainda dá para enviar hoje', String(x.emailsRestantes != null ? x.emailsRestantes : info.emailsRestantes != null ? info.emailsRestantes : '—')) +
      linha('Rotina automática (lembretes, cópias, resumo)', !st || st.erro ? '—' : x.gatilho ? 'ligada · última vez ' + esc(quandoTxt(x.rotinaUltima)) : '<span class="selo selo--vermelho">desligada: rode configurar() no editor</span>') +
      linha('Entrada no painel', s.soEmail || x.soEmail ? '<span class="selo selo--vermelho">Só com o e-mail (sem proteção, temporário)</span>' : 'Senha + código por e-mail') +
      linha('Você entrou como', esc(s.nome || '') + ' (' + esc(s.email || '') + ')') +
      '</div><div class="botoes" style="margin-top:12px"><button class="bt bt--contorno" data-sincronizar>Sincronizar agora</button><button class="bt bt--contorno" data-instalar' + (P.podeInstalar && P.podeInstalar() ? '' : ' hidden') + '>Instalar o painel neste aparelho</button></div>' +
      (x.erros && x.erros.length ? '<details style="margin-top:12px"><summary>Últimos erros do servidor (' + x.erros.length + ')</summary><div class="lista-linhas">' + x.erros.map(function (e) { return '<div><span class="suave pequeno">' + esc(quandoTxt(e.quando)) + '</span><span>' + esc(e.acao) + ': ' + esc(e.detalhe) + '</span></div>'; }).join('') + '</div></details>' : '') + '</div>' +
      carregando +
      '<form class="cartao" data-form-msg="" novalidate><h2>Cópia de segurança</h2><div class="filtros" style="margin:8px 0">' + liga('backupDiario') + '</div>' +
      (st && !st.erro ? '<div class="lista-linhas">' + linha('Última cópia', x.backupUltimo ? esc(quandoTxt(x.backupUltimo)) : '<span class="selo selo--cinza">nenhuma ainda</span>') +
        (x.backupErro ? linha('Último erro', '<span class="selo selo--vermelho">' + esc(x.backupErro) + '</span>') : '') +
        (x.backupPasta ? linha('Pasta (só você vê)', '<a href="' + esc(x.backupPasta) + '" target="_blank" rel="noopener">Abrir no Google Drive</a>') : '') + '</div>' : '') +
      '<p class="pequeno suave">A cópia é da planilha inteira, todo dia a partir das 8h. Para voltar uma cópia, abra a pasta, escolha o dia e use Arquivo › Fazer uma cópia.</p>' +
      '<div class="erro-form" data-erro hidden></div><div class="botoes"><button type="button" class="bt bt--contorno" data-backup>Fazer uma cópia agora</button><button class="bt" type="submit">Salvar</button></div></form>' +
      '<form class="cartao" data-form-msg="" novalidate><h2>Agenda Google</h2>' +
      '<label class="campo"><span>E-mail da sua agenda Google</span><input name="agendaId" type="email" inputmode="email" autocomplete="off" maxlength="120" data-txt placeholder="ex.: seunome@gmail.com" value="' + esc(valor('agendaId')) + '"></label>' +
      '<div class="filtros" style="margin:8px 0;flex-direction:column;align-items:flex-start">' + liga('agendaGoogle') + liga('agendaBloqueia') + '</div>' +
      (st && !st.erro && x.agendaLigada ? '<div class="lista-linhas">' + linha('Agenda usada', valor('agendaId') ? esc(valor('agendaId')) : 'a da conta do sistema (escreva o e-mail da sua agenda acima)') + linha('Última atualização', esc(quandoTxt(x.agendaUltima))) + (x.agendaErro ? linha('Último erro', '<span class="selo selo--vermelho">' + esc(x.agendaErro) + '</span>') : '') + '</div>' : '') +
      '<details class="pequeno" style="margin:8px 0"><summary>Como ligar a sua agenda (uma vez só)</summary><ol style="margin:6px 0 0;padding-left:20px">' +
        '<li>No computador, abra o Google Agenda com a sua conta e, à esquerda, em “Minhas agendas”, passe o mouse na sua agenda › ⋮ › Configurações e compartilhamento.</li>' +
        '<li>Em “Compartilhar com pessoas e grupos específicos”, toque em “Adicionar pessoas”, coloque o e-mail da conta dona do sistema (quem cuida do sistema informa) e escolha <strong>Fazer alterações nos eventos</strong>.</li>' +
        '<li>Aqui, escreva o e-mail da sua agenda, marque “Copiar os atendimentos…” e toque em Salvar.</li>' +
        '<li>Toque em “Atualizar a agenda agora”: os atendimentos aparecem na sua agenda. Se der erro, ele aparece acima.</li></ol></details>' +
      '<p class="pequeno suave">Os atendimentos entram na sua agenda do Google (a cada hora ou pelo botão). Compromissos com horário bloqueiam o site; os de dia inteiro não (para folgas, use um bloqueio na Agenda do painel). Na Agenda do painel, os compromissos aparecem em cinza.</p>' +
      '<div class="erro-form" data-erro hidden></div><div class="botoes"><button type="button" class="bt bt--contorno" data-agenda-agora' + (valor('agendaGoogle') === 'Sim' ? '' : ' disabled') + '>Atualizar a agenda agora</button><button class="bt" type="submit">Salvar</button></div></form>';
  }
  function registro() {
    var lista = reg && reg.itens || [], q = P.normal(regBusca);
    var filtrada = q ? lista.filter(function (r) { return P.normal(Object.keys(r).map(function (k) { return r[k]; }).join(' ')).indexOf(q) >= 0; }) : lista;
    return '<p class="suave">Toda vez que alguém abre ou muda dados de saúde, fotos ou exporta/apaga dados de uma cliente, fica anotado aqui (quem, quando e o quê). O registro não pode ser apagado pelo painel.</p>' +
      '<div class="filtros"><button type="button" class="bt ' + (regTipo === 'acesso' ? '' : 'bt--contorno') + ' bt--pequeno" data-reg="acesso" aria-pressed="' + (regTipo === 'acesso') + '">Dados de clientes</button>' +
      '<button type="button" class="bt ' + (regTipo === 'sistema' ? '' : 'bt--contorno') + ' bt--pequeno" data-reg="sistema" aria-pressed="' + (regTipo === 'sistema') + '">Sistema (entradas e ações)</button>' +
      '<label class="campo" style="flex:1 1 200px;margin:0"><span class="visually-hidden">Filtrar</span><input type="search" data-reg-busca placeholder="Filtrar por nome, e-mail ou ação" value="' + esc(regBusca) + '"></label></div>' +
      (!reg ? '<p class="vazio">Carregando…</p>' : reg.erro ? '<p class="aviso">' + esc(reg.erro === 'rede' ? 'Sem internet: o registro precisa de conexão.' : 'Não foi possível carregar.') + '</p>' :
        '<div class="tabela" tabindex="0" role="region" aria-label="Tabela (arraste para o lado)"><table><thead><tr><th>Quando</th>' + (regTipo === 'acesso' ? '<th>Quem</th><th>O quê</th><th>Cliente</th>' : '<th>Ação</th><th>Detalhe</th>') + '</tr></thead><tbody>' +
        (filtrada.length ? filtrada.slice(0, 300).map(function (r) {
          return '<tr><td>' + esc(quandoTxt(r.quando)) + '</td>' + (regTipo === 'acesso' ? '<td>' + esc(P.nomeMembro(r.quem)) + '</td><td>' + esc(r.acao) + (r.detalhe ? ' <span class="suave pequeno">(' + esc(r.detalhe) + ')</span>' : '') + '</td><td>' + (r.clienteId ? '<a href="#clientes/' + encodeURIComponent(r.clienteId) + '">' + esc(r.cliente || r.clienteId) + '</a>' : '') + '</td>' :
            '<td>' + esc(r.acao) + '</td><td>' + esc(r.detalhe) + '</td>') + '</tr>';
        }).join('') : '<tr><td colspan="4" class="vazio">Nada encontrado.</td></tr>') + '</tbody></table></div>');
  }
  function carregarSistema() { st = null; P.chamar('status').then(function (r) { st = r.ok ? r : { erro: r.erro || 'erro' }; if (area && area.isConnected && aba === 'sistema') desenhar(); }); }
  function carregarRegistro() { reg = null; P.chamar('registroAcesso', { tipo: regTipo }).then(function (r) { reg = r.ok ? r : { erro: r.erro || 'erro' }; if (area && area.isConnected && aba === 'registro') { desenhar(); var i = area.querySelector('[data-reg-busca]'); if (i && regBusca) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } } }); }
  function desenhar() {
    var corpo;
    if (erro) corpo = '<p class="aviso">' + esc(erro) + ' <button class="bt bt--link" data-recarregar>Tentar de novo</button></p>';
    else if (!cfg && aba !== 'equipe' && aba !== 'registro') corpo = '<p class="vazio">Carregando…</p>';
    else corpo = aba === 'mensagens' ? mensagens() : aba === 'equipe' ? equipe() : aba === 'despesas' ? despesas() : aba === 'sistema' ? sistema() : aba === 'registro' ? registro() : formCampos(aba);
    area.innerHTML = '<div class="cabeca"><h1>Configurações</h1></div>' +
      '<div class="abas" role="tablist" aria-label="Partes">' + ABAS.map(function (a) { return '<button type="button" role="tab" data-aba="' + a[0] + '" aria-selected="' + (aba === a[0]) + '">' + a[1] + '</button>'; }).join('') + '</div>' +
      '<div role="tabpanel">' + corpo + '</div>';
  }
  function ligar() {
    area.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.hasAttribute('data-aba')) { aba = b.getAttribute('data-aba'); history.replaceState(null, '', '#configuracoes/' + aba); desenhar(); area.querySelector('[data-aba="' + aba + '"]').focus(); if (aba === 'equipe') P.carregarEquipe().then(function () { if (area.isConnected && aba === 'equipe') desenhar(); }); if (aba === 'sistema') carregarSistema(); if (aba === 'registro') { carregarRegistro(); P.carregarEquipe(); } }
      else if (b.hasAttribute('data-recarregar')) { carregar(); desenhar(); }
      else if (b.hasAttribute('data-membro')) { var em = b.getAttribute('data-membro'); editarMembro(em ? P.equipe().filter(function (m) { return m.email === em; })[0] : null); }
      else if (b.hasAttribute('data-sincronizar')) { P.sincronizar(); P.aviso('Sincronizando…'); setTimeout(function () { if (area.isConnected && aba === 'sistema') desenhar(); }, 2500); }
      else if (b.hasAttribute('data-reg')) { regTipo = b.getAttribute('data-reg'); regBusca = ''; desenhar(); carregarRegistro(); }
      else if (b.hasAttribute('data-instalar')) { P.instalar(); }
      else if (b.hasAttribute('data-backup') || b.hasAttribute('data-agenda-agora')) {
        var bk = b.hasAttribute('data-backup');
        b.disabled = true; b.textContent = bk ? 'Fazendo a cópia…' : 'Atualizando…';
        P.chamar(bk ? 'backupAgora' : 'agendaAgora').then(function (r) {
          if (r.ok) P.aviso(bk ? 'Cópia feita. Há ' + r.copias + ' cópia(s) guardada(s).' : 'Agenda Google atualizada: ' + r.criados + ' novo(s), ' + r.alterados + ' alterado(s), ' + r.removidos + ' removido(s).');
          else P.aviso(r.erro === 'rede' ? 'Sem internet.' : r.erro === 'desligada' ? 'Ligue a agenda Google e salve antes.' : 'Não deu certo: ' + (r.mensagem || r.erro), { erro: true });
          carregarSistema();
        });
      }
      else if (b.hasAttribute('data-historico')) { historico = { carregando: true, mensagens: [] }; b.disabled = true; P.chamar('mensagens').then(function (r) { historico = r.ok ? r : { erro: true }; if (area.isConnected) desenhar(); }); }
      else if (b.hasAttribute('data-mais')) { var box = area.querySelector('[data-linhas]'), tmp = document.createElement('div'); tmp.innerHTML = despesasLinhaVazia(box.children.length); box.appendChild(tmp.firstChild); box.lastChild.querySelector('input').focus(); }
      else if (b.hasAttribute('data-tirar')) { var ln = b.closest('[data-linha]'); if (area.querySelectorAll('[data-linha]').length > 1) ln.remove(); else ln.querySelectorAll('input').forEach(function (i) { i.value = ''; }); }
      else if (b.hasAttribute('data-previa')) {
        var f = b.closest('form'), k = f.getAttribute('data-form-msg'), alvo = f.querySelector('[data-area-previa]');
        b.disabled = true;
        P.chamar('previa', { chave: k, texto: f.querySelector('[name="' + k + '"]').value }).then(function (r) {
          b.disabled = false;
          if (!r.ok) { alvo.innerHTML = '<p class="aviso">Sem internet ou erro ao gerar a prévia.</p>'; return; }
          alvo.innerHTML = '<iframe class="prev-email" title="Prévia do e-mail" sandbox></iframe>';
          alvo.querySelector('iframe').srcdoc = r.html;
        });
      }
    });
    area.addEventListener('input', function (e) {
      if (e.target.hasAttribute('data-reg-busca')) { regBusca = e.target.value; var pos = e.target.selectionStart; desenhar(); var i = area.querySelector('[data-reg-busca]'); i.focus(); i.setSelectionRange(pos, pos); }
    });
    area.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = e.target, v = {};
      if (f.hasAttribute('data-form-config')) {
        P.$$('input,textarea', f).forEach(function (i) { i.removeAttribute('aria-invalid'); var val = i.value.trim(); if (i.name === 'whatsapp') val = P.soDigitos(val); if (val && i.hasAttribute('data-dinheiro') && isFinite(P.lerDinheiro(val))) val = String(P.lerDinheiro(val)); if (val !== valor(i.name)) v[i.name] = val; });
        salvar(v, f);
      } else if (f.hasAttribute('data-form-msg')) {
        P.$$('input[type=checkbox]', f).forEach(function (i) { var val = i.checked ? 'Sim' : 'Não'; if (val !== valor(i.name)) v[i.name] = val; });
        P.$$('textarea,input[data-txt]', f).forEach(function (i) { i.removeAttribute('aria-invalid'); var val = i.value.trim(); if (i.type === 'email') val = val.toLowerCase(); if (val !== valor(i.name)) v[i.name] = val; });
        salvar(v, f, function () { if (aba === 'sistema') { carregarSistema(); desenhar(); } });
      } else if (f.hasAttribute('data-form-taxas')) {
        var tx = {}, mal = false;
        TAXAS.forEach(function (x) { var v = f[x[0]].value.trim(); if (!v) return; var n = Number(v.replace(',', '.')); if (!(n >= 0 && n < 30)) mal = true; else tx[x[0]] = Math.round(n * 100) / 100; });
        if (mal) { var e2 = f.querySelector('[data-erro]'); e2.textContent = 'Cada taxa vai de 0 a 30%.'; e2.hidden = false; return; }
        var js = Object.keys(tx).length ? JSON.stringify(tx) : '';
        if (js === valor('taxasCartao')) { P.aviso('Nada mudou.'); return; }
        salvar({ taxasCartao: js }, f);
      } else if (f.hasAttribute('data-form-despesas')) {
        var l = [], ruim = false;
        P.$$('[data-linha]', f).forEach(function (ln) {
          var g = function (n) { return ln.querySelector('[name="' + n + '"]').value.trim(); };
          if (!g('descricao') && !g('valor')) return;
          var val = Number(g('valor').replace(/\./g, '').replace(',', '.')), dia = Math.round(Number(g('dia')) || 0);
          if (!g('descricao') || !(val > 0) || dia < 0 || dia > 31) { ruim = true; return; }
          l.push({ descricao: g('descricao').slice(0, 80), valor: Math.round(val * 100) / 100, dia: dia || '', categoria: g('categoria').slice(0, 60) || 'Outras saídas' });
        });
        var er = f.querySelector('[data-erro]');
        if (ruim) { er.textContent = 'Cada despesa precisa de descrição e valor; o dia vai de 1 a 31.'; er.hidden = false; return; }
        var json = l.length ? JSON.stringify(l) : '';
        if (json === valor('despesasFixas')) { P.aviso('Nada mudou.'); return; }
        salvar({ despesasFixas: json }, f);
      }
    });
  }
  function despesasLinhaVazia(i) {
    return '<div class="grade-form" data-linha style="align-items:end;border-top:1px solid #F1E7DF;padding-top:10px">' +
      '<label class="campo"><span>Descrição</span><input name="descricao" maxlength="80" placeholder="Ex.: Aluguel"></label>' +
      '<label class="campo"><span>Valor (R$)</span><input name="valor" inputmode="decimal"></label>' +
      '<label class="campo"><span>Dia do vencimento</span><input name="dia" inputmode="numeric" maxlength="2"></label>' +
      '<label class="campo"><span>Categoria</span><select name="categoria">' + P.opcoesCategoria('Saída', 'Outras saídas') + '</select></label>' +
      '<button type="button" class="bt bt--link" data-tirar="' + i + '">Remover</button></div>';
  }
  P.registrar('configuracoes', {
    titulo: 'Configurações',
    mostrar: function (el, args) {
      if (ABAS.some(function (a) { return a[0] === args[0]; })) aba = args[0];
      cfg = null; historico = null; st = null; reg = null;
      area = document.createElement('div'); area.className = 'modulo'; el.appendChild(area); desenhar(); ligar(); carregar();
      if (aba === 'equipe') P.carregarEquipe().then(function () { if (area.isConnected) desenhar(); });
      if (aba === 'sistema') carregarSistema();
      if (aba === 'registro') { carregarRegistro(); P.carregarEquipe(); }
    },
    atualizar: function () { if (aba === 'sistema' || aba === 'equipe') desenhar(); },
  });
})();
