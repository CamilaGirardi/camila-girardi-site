// Horários livres. Com servidor (CG.api): consulta vários dias numa chamada só.
// Sem servidor: calcula pela configuração da agenda (os horários são confirmados pela Camila).
(function () {
  'use strict';
  var CG = window.CG;
  function pad(n) { return String(n).padStart(2, '0'); }
  function iso(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function paraMin(t) { var p = t.split(':'); return Number(p[0]) * 60 + Number(p[1]); }
  function paraHora(m) { return pad(Math.floor(m / 60)) + ':' + pad(m % 60); }
  function dataDe(isoStr) { var p = isoStr.split('-'); return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]), 12); }

  // Lista de dias de atendimento a partir de hoje
  function proximosDias(qtd, agora) {
    agora = agora || new Date();
    var out = []; var d = new Date(agora.getFullYear(), agora.getMonth(), agora.getDate(), 12);
    for (var i = 0; out.length < qtd && i < 120; i++) {
      if (CG.agenda.dias[d.getDay()]) out.push(iso(d));
      d.setDate(d.getDate() + 1);
    }
    return out;
  }

  // ocupados: [{ini, fim}] em minutos do dia
  function livresLocal(dataISO, dur, ocupados, agora) {
    agora = agora || new Date(); ocupados = ocupados || [];
    var faixas = CG.agenda.dias[dataDe(dataISO).getDay()] || [];
    var passo = CG.agenda.passoMin, intervalo = CG.agenda.intervaloMin;
    var hoje = iso(agora), agoraMin = agora.getHours() * 60 + agora.getMinutes();
    if (dataISO < hoje) return [];
    var res = [];
    faixas.forEach(function (f) {
      for (var t = paraMin(f[0]); t + dur <= paraMin(f[1]); t += passo) {
        if (dataISO === hoje && t < agoraMin + 60) continue; // antecedência mínima de 1 h
        var conflito = ocupados.some(function (o) { return t < o.fim + intervalo && o.ini < t + dur + intervalo; });
        if (!conflito) res.push(paraHora(t));
      }
    });
    return res;
  }

  // Resultado: { datas: { 'AAAA-MM-DD': ['08:00', …] }, local: true|false }
  var cache = {};
  function buscar(procId, dur, dias) {
    var lista = proximosDias(dias || CG.agenda.diasAFrente);
    var chave = procId + '|' + lista[0] + '|' + lista.length;
    if (cache[chave] && Date.now() - cache[chave].t < 60000) return Promise.resolve(cache[chave].v);
    function local() {
      var datas = {}; lista.forEach(function (d) { datas[d] = livresLocal(d, dur); });
      return { datas: datas, local: true };
    }
    if (!CG.api) return Promise.resolve(local());
    var url = CG.api + (CG.api.indexOf('?') >= 0 ? '&' : '?') + 'acao=horarios&procedimento=' + encodeURIComponent(procId) + '&inicio=' + lista[0] + '&fim=' + lista[lista.length - 1];
    return fetch(url, { method: 'GET' }).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !j.ok || !j.datas) throw new Error('resposta inválida');
      var v = { datas: j.datas, local: false };
      cache[chave] = { t: Date.now(), v: v };
      return v;
    }).catch(function () { return local(); });
  }
  function limparCache() { cache = {}; }

  var SEMANA = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  var SEMANA_LONGA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  function rotuloDia(isoStr, longo) {
    var d = dataDe(isoStr);
    return (longo ? SEMANA_LONGA : SEMANA)[d.getDay()] + (longo ? ', ' : ' ') + pad(d.getDate()) + '/' + pad(d.getMonth() + 1);
  }

  window.CGHorarios = { buscar: buscar, livresLocal: livresLocal, proximosDias: proximosDias, iso: iso, dataDe: dataDe, rotuloDia: rotuloDia, SEMANA: SEMANA, limparCache: limparCache };
})();
