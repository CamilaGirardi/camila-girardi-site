// Pix copia-e-cola: CRC16, exemplo oficial do Banco Central e campos gerados.
const path = require('path');
const { RAIZ, verificar, terminar } = require('./util');
const Pix = require(path.join(RAIZ, 'assets/js/pix.js'));

// Lê o BR Code (ID + tamanho + valor) em um objeto
function ler(s) {
  const o = {}; let i = 0;
  while (i < s.length) { const id = s.slice(i, i + 2), n = Number(s.slice(i + 2, i + 4)); o[id] = s.slice(i + 4, i + 4 + n); i += 4 + n; }
  return o;
}

console.log('CRC16');
verificar(Pix.crc16('123456789') === '29B1', 'vetor padrão CRC-16/CCITT-FALSE = 29B1');
const exemploBCB = '00020126580014br.gov.bcb.pix0136123e4567-e12b-12d1-a456-4266554400005204000053039865802BR5913Fulano de Tal6008BRASILIA62070503***63041D3D';
verificar(Pix.validar(exemploBCB), 'exemplo do manual do Banco Central valida (CRC 1D3D)');
verificar(!Pix.validar(exemploBCB.replace('Fulano', 'Fulana')), 'código alterado não valida');

console.log('Geração');
const cod = Pix.brcode({ chave: '+5545999991249', nome: 'Camila Girardi Estética', cidade: 'Cascavel', valor: 150, txid: 'VP-ABC 123', descricao: 'Vale-presente' });
const c = ler(cod);
const conta = ler(c['26']);
verificar(Pix.validar(cod), 'código gerado tem CRC válido');
verificar(c['00'] === '01' && c['52'] === '0000' && c['53'] === '986' && c['58'] === 'BR', 'campos fixos (formato, categoria, moeda 986, país BR)');
verificar(conta['00'] === 'br.gov.bcb.pix' && conta['01'] === '+5545999991249', 'GUI e chave no campo 26');
verificar(conta['02'] === 'VALE-PRESENTE', 'descrição normalizada');
verificar(c['54'] === '150.00', 'valor com 2 casas: ' + c['54']);
verificar(c['59'] === 'CAMILA GIRARDI ESTETICA', 'nome sem acento e em maiúsculas (até 25): ' + c['59']);
verificar(c['60'] === 'CASCAVEL', 'cidade');
verificar(ler(c['62'])['05'] === 'VPABC123', 'txid só com letras e números');
verificar(c['63'].length === 4, 'campo 63 com 4 dígitos de CRC');

const semValor = ler(Pix.brcode({ chave: 'girardi531@HOTMAIL.com', nome: 'Camila', cidade: 'Cascavel' }));
verificar(!('54' in semValor), 'sem valor: campo 54 ausente');
verificar(ler(semValor['26'])['01'] === 'girardi531@hotmail.com', 'chave e-mail em minúsculas');
verificar(ler(semValor['62'])['05'] === '***', 'txid padrão ***');

console.log('Chaves');
verificar(Pix.chaveLimpa('123.456.789-09') === '12345678909', 'CPF só dígitos');
verificar(Pix.chaveLimpa('(45) 99999-1249') === '+5545999991249', 'telefone vira +55');
verificar(Pix.chaveLimpa('123E4567-E12B-12D1-A456-426655440000') === '123e4567-e12b-12d1-a456-426655440000', 'chave aleatória em minúsculas');
let erro = ''; try { Pix.brcode({}); } catch (e) { erro = e.message; }
verificar(/Chave/.test(erro), 'sem chave dá erro claro');

const t1 = Pix.txidNovo('VP'), t2 = Pix.txidNovo('VP');
verificar(/^VP[A-Z2-9]{10}$/.test(t1) && t1 !== t2, 'txid único: ' + t1);
terminar();
