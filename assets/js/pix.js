// Pix copia-e-cola (BR Code, padrão EMV do Banco Central) com CRC16-CCITT, sem intermediário.
// Funciona no navegador (window.CGPix) e no Node (testes).
(function (raiz) {
  'use strict';
  function campo(id, valor) {
    var v = String(valor);
    if (v.length > 99) throw new Error('Campo ' + id + ' maior que 99 caracteres');
    return id + String(v.length).padStart(2, '0') + v;
  }
  // Nome e cidade: sem acento, maiúsculas, só caracteres aceitos
  function normalizar(s, max) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 .\-]/g, '').toUpperCase().replace(/\s+/g, ' ').trim().slice(0, max).trim();
  }
  function crc16(str) {
    var crc = 0xFFFF;
    for (var i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (var b = 0; b < 8; b++) crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) & 0xFFFF : (crc << 1) & 0xFFFF;
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }
  function chaveLimpa(chave) {
    var c = String(chave || '').trim();
    if (/@/.test(c)) return c.toLowerCase();
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c)) return c.toLowerCase(); // chave aleatória
    var d = c.replace(/\D/g, '');
    if (/^\+/.test(c)) return '+' + d; // telefone com +55
    if (c.indexOf('(') >= 0 && (d.length === 10 || d.length === 11)) return '+55' + d; // (45) 9xxxx-xxxx
    if (d.length === 13 && /^55/.test(d) && !/[.\/]/.test(c)) return '+' + d; // 55 45 9xxxx-xxxx
    return d.length >= 11 ? d : c; // CPF/CNPJ
  }
  function brcode(o) {
    if (!o || !o.chave) throw new Error('Chave Pix ausente');
    var txid = String(o.txid || '***');
    txid = txid === '***' ? '***' : (txid.replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || '***');
    var gui = campo('00', 'br.gov.bcb.pix') + campo('01', chaveLimpa(o.chave)) + (o.descricao ? campo('02', normalizar(o.descricao, 40)) : '');
    var s = campo('00', '01') + campo('26', gui) + campo('52', '0000') + campo('53', '986') +
      (o.valor ? campo('54', Number(o.valor).toFixed(2)) : '') + campo('58', 'BR') +
      campo('59', normalizar(o.nome, 25) || 'N') + campo('60', normalizar(o.cidade, 15) || 'BRASIL') + campo('62', campo('05', txid)) + '6304';
    return s + crc16(s);
  }
  function validar(codigo) {
    var corpo = codigo.slice(0, -4), crc = codigo.slice(-4);
    return /6304$/.test(corpo) && crc16(corpo) === crc;
  }
  function txidNovo(prefixo) {
    var abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = prefixo || 'CG';
    var rnd = (raiz.crypto && raiz.crypto.getRandomValues) ? raiz.crypto.getRandomValues(new Uint8Array(10)) : Array.from({ length: 10 }, function () { return Math.floor(Math.random() * 256); });
    for (var i = 0; i < 10; i++) s += abc[rnd[i] % abc.length];
    return s;
  }

  // Mostra QR Code + copia-e-cola dentro de `el`. dados: { codigo } ou { chave, valor, ... }
  function mostrar(el, dados) {
    var codigo = dados.codigo || brcode(dados);
    var svg = '';
    if (raiz.qrcode) { var q = raiz.qrcode(0, 'M'); q.addData(codigo); q.make(); svg = q.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); }
    var id = 'pix-' + Math.random().toString(36).slice(2, 8);
    el.hidden = false;
    el.innerHTML = '<p style="margin:0"><strong>Pague com Pix' + (dados.valor ? ': ' + Number(dados.valor).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }) : '') + '</strong></p>' +
      '<div role="img" aria-label="QR Code do Pix" style="width:220px;background:#fff;padding:10px;border-radius:12px;border:1px solid #EFE4DA">' + svg + '</div>' +
      '<label class="campo" style="width:100%" for="' + id + '"><span>Pix copia e cola</span></label>' +
      '<textarea id="' + id + '" readonly data-pix-codigo>' + codigo + '</textarea>' +
      '<button class="botao" type="button" data-copiar>Copiar código Pix</button>' +
      '<p class="pequeno" style="margin:0">Depois de pagar, a Camila confirma o recebimento.</p>';
    var b = el.querySelector('[data-copiar]');
    b.addEventListener('click', function () {
      var t = el.querySelector('[data-pix-codigo]');
      (navigator.clipboard ? navigator.clipboard.writeText(codigo) : Promise.reject()).catch(function () { t.select(); document.execCommand('copy'); })
        .then(function () { b.textContent = 'Código copiado!'; setTimeout(function () { b.textContent = 'Copiar código Pix'; }, 2500); });
    });
    return codigo;
  }

  var api = { brcode: brcode, crc16: crc16, validar: validar, normalizar: normalizar, chaveLimpa: chaveLimpa, txidNovo: txidNovo, mostrar: mostrar };
  if (typeof module === 'object' && module.exports) module.exports = api;
  raiz.CGPix = api;
  raiz.CGPixMostrar = mostrar;
})(typeof window !== 'undefined' ? window : globalThis);
