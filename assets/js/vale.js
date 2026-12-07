// Vale-presente: valor ou procedimento, quem dá e quem recebe, prévia do cartão e Pix.
(function () {
  'use strict';
  var CG = window.CG;
  var form = document.querySelector('[data-vale]');
  if (!form) return;
  var erro = form.querySelector('[data-erro]'), pixEl = form.querySelector('[data-pix]');
  var previaValor = document.querySelector('[data-previa-valor]'), previaPara = document.querySelector('[data-previa-para]');
  var estado = { tipo: 'valor', valor: 200 };
  function moeda(n) { return Number(n).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }); }

  function atualizar() {
    var d = window.CGDados(form);
    if (estado.tipo === 'valor') {
      var outro = Number(d.valorOutro);
      if (outro) estado.valor = outro;
      previaValor.textContent = estado.valor ? moeda(estado.valor) : 'R$ —';
    } else {
      var p = CG.procedimentos.filter(function (x) { return x.slug === d.procedimento; })[0];
      previaValor.textContent = p ? p.nome : 'Procedimento';
      previaValor.style.fontSize = p ? '1.8rem' : '';
    }
    if (estado.tipo === 'valor') previaValor.style.fontSize = '';
    previaPara.textContent = d.para ? 'Para ' + d.para + (d.de ? ', com carinho de ' + d.de : '') : 'Para alguém especial';
  }

  form.querySelectorAll('[data-tipo]').forEach(function (b) {
    b.addEventListener('click', function () {
      estado.tipo = b.getAttribute('data-tipo');
      form.querySelectorAll('[data-tipo]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      form.querySelector('[data-bloco="valor"]').hidden = estado.tipo !== 'valor';
      form.querySelector('[data-bloco="procedimento"]').hidden = estado.tipo !== 'procedimento';
      atualizar();
    });
  });
  form.querySelectorAll('[data-valor]').forEach(function (b) {
    b.addEventListener('click', function () {
      estado.valor = Number(b.getAttribute('data-valor'));
      form.querySelector('[name="valorOutro"]').value = '';
      form.querySelectorAll('[data-valor]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
      atualizar();
    });
  });
  form.querySelector('[name="valorOutro"]').addEventListener('input', function () {
    form.querySelectorAll('[data-valor]').forEach(function (x) { x.setAttribute('aria-pressed', 'false'); });
  });
  form.addEventListener('input', atualizar);
  atualizar();

  form.addEventListener('submit', function (e) {
    e.preventDefault(); erro.hidden = true; pixEl.hidden = true;
    var d = window.CGDados(form);
    if (estado.tipo === 'procedimento' && !d.procedimento) { erro.textContent = 'Escolha o procedimento.'; erro.hidden = false; return; }
    if (estado.tipo === 'valor' && (!estado.valor || estado.valor < 50)) { erro.textContent = 'Escolha um valor (mínimo R$ 50).'; erro.hidden = false; return; }
    var m = window.CGValidar(form); if (m) { erro.textContent = m; erro.hidden = false; return; }
    if (d.empresa) { pixEl.hidden = false; pixEl.textContent = 'Pedido recebido.'; return; }
    var precoProc = CG.precos && CG.precos[d.procedimento];
    var valor = estado.tipo === 'valor' ? estado.valor : (typeof precoProc === 'number' ? precoProc : null);
    var txid = window.CGPix.txidNovo('VP');
    var pedido = { acao: 'vale', tipo: estado.tipo, valor: valor, procedimento: d.procedimento || '', de: d.de, emailDe: d.emailDe, para: d.para, emailPara: d.emailPara, mensagem: d.mensagem, txid: txid };
    window.CGEnviar(pedido).then(function (r) {
      if (r.ok && r.pix) { window.CGPix.mostrar(pixEl, r.pix); return; }
      if (r.ok && r.codigo) {
        pixEl.hidden = false;
        pixEl.innerHTML = '<p style="margin:0"><strong>Pedido recebido!</strong> Código do pedido: ' + window.CGEsc(r.codigo) + '. A Camila confirma o valor e combina o pagamento pelo e-mail ' + window.CGEsc(d.emailDe) + '. Depois do pagamento, o vale chega por e-mail para ' + window.CGEsc(d.para) + '.</p>';
        return;
      }
      if ((r.ok || r.semServidor) && CG.pix.chave && valor) {
        window.CGPix.mostrar(pixEl, { chave: CG.pix.chave, nome: CG.pix.nome, cidade: CG.pix.cidade, valor: valor, txid: txid, descricao: 'Vale-presente' });
        return;
      }
      if (r.ok || r.semServidor) {
        var texto = 'Olá, Camila! Quero comprar um vale-presente:\n• ' + (valor ? moeda(valor) : 'Procedimento: ' + previaValor.textContent) + '\nDe: ' + d.de + ' (' + d.emailDe + ')\nPara: ' + d.para + ' (' + d.emailPara + ')' + (d.mensagem ? '\nMensagem: ' + d.mensagem : '') + '\nCódigo do pedido: ' + txid;
        pixEl.hidden = false;
        pixEl.innerHTML = '<p style="margin:0"><strong>Pedido pronto!</strong> ' + (valor ? '' : 'A Camila confirma o valor do procedimento. ') + 'Toque para enviar pelo WhatsApp e receber o Pix.</p><a class="botao" target="_blank" rel="noopener" data-whats-vale href="' + window.CGWhats(texto) + '">Enviar pelo WhatsApp</a>';
        return;
      }
      erro.textContent = 'Não foi possível enviar agora. Tente de novo ou fale pelo WhatsApp.'; erro.hidden = false;
    });
  });
})();
