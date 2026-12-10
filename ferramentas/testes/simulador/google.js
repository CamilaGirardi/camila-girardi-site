// Simulador do Google Apps Script para testes: roda o código REAL do servidor num contexto isolado (vm)
// com planilha, propriedades, cache, trava, e-mail, Drive, Agenda, gatilhos e um relógio controlável.
// Uso: const g = require('./google')(pastaDoServidor, { agora: () => ms });  g.post({acao:'agendar', ...})
// Nada aqui é segredo: o código do servidor (privado) é lido de fora do repositório.
'use strict';
const path = require('path');
const vm = require('vm'), fs = require('fs'), crypto = require('crypto');

const TZ = 'America/Sao_Paulo';
const signed = buf => [...buf].map(b => (b > 127 ? b - 256 : b));
const unsigned = arr => Buffer.from(arr.map(b => (b < 0 ? b + 256 : b)));

function partsIn(date, tz) {
  const f = new Intl.DateTimeFormat('en-GB', { timeZone: tz || TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23', weekday: 'short' });
  const o = {}; f.formatToParts(date).forEach(p => { o[p.type] = p.value; });
  return o;
}
function formatDate(date, tz, fmt) {
  const d = date instanceof Date ? date : new Date(date); const p = partsIn(d, tz);
  return String(fmt).replace(/'([^']*)'|yyyy|yy|MM|dd|HH|mm|ss|EEE/g, (m, lit) => lit !== undefined ? lit : ({ yyyy: p.year, yy: p.year.slice(2), MM: p.month, dd: p.day, HH: p.hour, mm: p.minute, ss: p.second, EEE: p.weekday })[m]);
}
function tzOffsetMs(tz, utcMs) { const p = partsIn(new Date(utcMs), tz); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - utcMs; }
function parseDate(str, tz, fmt) {
  const keys = []; const re = new RegExp('^' + String(fmt).replace(/yyyy|MM|dd|HH|mm|ss/g, k => { keys.push(k); return k === 'yyyy' ? '(\\d{4})' : '(\\d{1,2})'; }) + '$');
  const m = re.exec(String(str).trim()); if (!m) throw new Error('Unparseable date: ' + str);
  const v = { yyyy: 1970, MM: 1, dd: 1, HH: 0, mm: 0, ss: 0 }; keys.forEach((k, i) => { v[k] = +m[i + 1]; });
  const guess = Date.UTC(v.yyyy, v.MM - 1, v.dd, v.HH, v.mm, v.ss);
  return new Date(guess - tzOffsetMs(tz || TZ, guess));
}

// ---------- planilha ----------
// Como o Google Planilhas guarda o que recebe: "'texto" vira texto sem o apóstrofo; número, data (aaaa-mm-dd)
// e hora (hh:mm) escritos como texto viram número/data/hora de verdade.
function sheetValue(v) {
  if (v instanceof Date) return new Date(v);
  if (typeof v !== 'string') return v;
  if (v.startsWith("'")) return v.slice(1);
  if (/^-?\d+(\.\d+)?$/.test(v) && !/^0\d/.test(v) && v.length < 16) return Number(v);
  let m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v); if (m) return parseDate(v, TZ, 'yyyy-MM-dd');
  m = /^(\d{1,2}):(\d{2})$/.exec(v); if (m) return parseDate('1899-12-30 ' + v, TZ, 'yyyy-MM-dd HH:mm');
  return v;
}
function makeSheet(name) {
  const rows = []; let frozen = 0;
  const lastRow = () => { let n = rows.length; while (n > 0 && (rows[n - 1] || []).every(c => c === '' || c == null)) n--; return n; };
  const lastCol = () => rows.reduce((m, r) => Math.max(m, (r || []).length), 0);
  const cell = (r, c) => { const row = rows[r - 1]; const v = row ? row[c - 1] : undefined; return v === undefined || v === null ? '' : v; };
  const put = (r, c, v) => { while (rows.length < r) rows.push([]); const row = rows[r - 1]; while (row.length < c - 1) row.push(''); row[c - 1] = sheetValue(v); };
  function range(r, c, nr, nc) {
    nr = nr || 1; nc = nc || 1;
    const rg = {
      getValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => { const v = cell(r + i, c + j); return v instanceof Date ? new Date(v) : v; })),
      getDisplayValues: () => Array.from({ length: nr }, (_, i) => Array.from({ length: nc }, (_, j) => String(cell(r + i, c + j)))),
      getValue: () => cell(r, c),
      setValues: vals => { if (vals.length !== nr || vals.some(x => x.length !== nc)) throw new Error('setValues: tamanho diferente do intervalo'); vals.forEach((row, i) => row.forEach((v, j) => put(r + i, c + j, v))); return rg; },
      setValue: v => { put(r, c, v); return rg; },
      clearContent: () => { for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) put(r + i, c + j, ''); },
      getRow: () => r, getColumn: () => c, getNumRows: () => nr, getNumColumns: () => nc,
      setFontWeight() { return rg; }, setBackground() { return rg; }, setNumberFormat() { return rg; }, setWrap() { return rg; },
    };
    return rg;
  }
  return {
    _rows: rows, getName: () => name,
    getRange: (r, c, nr, nc) => { if (typeof r === 'string') throw new Error('getRange(A1) não suportado no simulador'); return range(r, c, nr, nc); },
    getDataRange: () => range(1, 1, Math.max(1, lastRow()), Math.max(1, lastCol())),
    getLastRow: lastRow, getLastColumn: lastCol,
    appendRow: arr => { const r = lastRow() + 1; arr.forEach((v, j) => put(r, j + 1, v)); },
    deleteRow: i => { rows.splice(i - 1, 1); }, deleteRows: (i, n) => { rows.splice(i - 1, n); },
    setFrozenRows: n => { frozen = n; }, getFrozenRows: () => frozen,
    clear: () => { rows.length = 0; }, autoResizeColumns() {}, setColumnWidth() {}, hideColumns() {},
  };
}
function makeSpreadsheet(id) {
  const sheets = {};
  return {
    _sheets: sheets, getId: () => id, getUrl: () => 'https://docs.google.com/spreadsheets/d/' + id,
    getSheetByName: n => sheets[n] || null,
    insertSheet: n => { if (sheets[n]) throw new Error('Já existe uma aba ' + n); return (sheets[n] = makeSheet(n)); }, getSheets: () => Object.values(sheets),
    deleteSheet: sh => { delete sheets[sh.getName()]; }, setSpreadsheetTimeZone() {}, getSpreadsheetTimeZone: () => TZ,
  };
}

// ---------- Drive ----------
function makeDrive(onCopy) {
  const files = {}, folders = {}; let seq = 0;
  const id = p => p + '_' + (++seq).toString(36) + crypto.randomBytes(3).toString('hex');
  function iter(list) { let i = 0; return { hasNext: () => i < list.length, next: () => list[i++] }; }
  function blob(bytes, type, name) {
    let b = Buffer.isBuffer(bytes) ? bytes : Array.isArray(bytes) ? unsigned(bytes) : Buffer.from(String(bytes == null ? '' : bytes), 'utf8'); let n = name || 'arquivo', t = type || 'application/octet-stream';
    return { getBytes: () => signed(b), getDataAsString: () => b.toString('utf8'), getContentType: () => t, setContentType(x) { t = x; return this; }, getName: () => n, setName(x) { n = x; return this; }, copyBlob() { return blob(b, t, n); }, _buf: () => b };
  }
  function makeFile(name, b, parent, fixo) {
    const f = { id: fixo || id('file'), name, blob: b, parent, trashed: false, created: new Date(), desc: '' };
    const api = {
      getId: () => f.id, getName: () => f.name, setName(x) { f.name = x; return api; }, getBlob: () => f.blob.copyBlob(), getSize: () => f.blob._buf().length,
      getContentType: () => f.blob.getContentType(), getMimeType: () => f.blob.getContentType(), getUrl: () => 'https://drive.google.com/file/d/' + f.id, getDownloadUrl: () => 'https://drive.google.com/uc?id=' + f.id,
      setTrashed(t) { f.trashed = !!t; return api; }, isTrashed: () => f.trashed, getDateCreated: () => new Date(f.created), getLastUpdated: () => new Date(f.created),
      setDescription(d) { f.desc = d; return api; }, getDescription: () => f.desc, getParents: () => iter(f.parent ? [folders[f.parent]] : []),
      makeCopy(n, folder) { const c = makeFile(n || f.name, f.blob.copyBlob(), folder ? folder.getId() : f.parent); if (onCopy) onCopy(c, api); return c; },
      setSharing(a, pm) { f.sharing = [a, pm]; return api; }, isOwnedByMe: () => true, moveTo(folder) { f.parent = folder.getId(); return api; },
    };
    files[f.id] = api; api._f = f; return api;
  }
  function makeFolder(name, parent) {
    const fo = { id: id('folder'), name, parent, trashed: false };
    const api = {
      getId: () => fo.id, getName: () => fo.name, setTrashed(t) { fo.trashed = !!t; return api; }, isTrashed: () => fo.trashed, getUrl: () => 'https://drive.google.com/drive/folders/' + fo.id,
      createFile(b, content, type) { const bl = b && b.getBytes ? b : blob(content, type, b); return makeFile(bl.getName(), bl, fo.id); },
      createFolder: n => makeFolder(n, fo.id),
      getFiles: () => iter(Object.values(files).filter(x => x._f.parent === fo.id && !x._f.trashed)),
      getFilesByName: n => iter(Object.values(files).filter(x => x._f.parent === fo.id && !x._f.trashed && x._f.name === n)),
      getFolders: () => iter(Object.values(folders).filter(x => x._fo.parent === fo.id && !x._fo.trashed)),
      getFoldersByName: n => iter(Object.values(folders).filter(x => x._fo.parent === fo.id && !x._fo.trashed && x._fo.name === n)),
      setSharing() { return api; }, addEditor() { return api; },
    };
    api._fo = fo; folders[fo.id] = api; return api;
  }
  const DriveApp = {
    getFoldersByName: n => iter(Object.values(folders).filter(x => !x._fo.trashed && x._fo.name === n)),
    createFolder: n => makeFolder(n, null),
    getFolderById: i => { if (!folders[i]) throw new Error('Pasta não encontrada: ' + i); return folders[i]; },
    getFileById: i => { if (!files[i]) throw new Error('Arquivo não encontrado: ' + i); return files[i]; },
    createFile(b, content, type) { const bl = b && b.getBytes ? b : blob(content, type, b); return makeFile(bl.getName(), bl, null); },
    getRootFolder: () => ({ getId: () => 'root' }),
    Access: { ANYONE_WITH_LINK: 'ANYONE_WITH_LINK', PRIVATE: 'PRIVATE' }, Permission: { VIEW: 'VIEW', NONE: 'NONE' },
  };
  return { DriveApp, files, folders, blob, makeFile, makeFolder };
}

// ---------- Agenda ----------
function makeCalendar() {
  const cals = {}; let seq = 0;
  function cal(id, name, owned) {
    const events = {};
    const api = {
      _events: events, getId: () => id, getName: () => name, isOwnedByMe: () => owned !== false,
      getEvents: (a, b) => Object.values(events).filter(e => e._s < b.getTime() && e._e > a.getTime()),
      getEventById: i => events[i] || null,
      createEvent: (title, s, e, opt) => ev(title, s, e, false, opt),
      createAllDayEvent: (title, s, e, opt) => { const end = e instanceof Date ? e : new Date(s.getTime() + 864e5); return ev(title, s, end, true, (e instanceof Date ? opt : e)); },
    };
    function ev(title, s, e, all, opt) {
      const id2 = 'ev' + (++seq) + '@google.com'; const o = { title, _s: s.getTime(), _e: e.getTime(), all, desc: (opt && opt.description) || '', loc: (opt && opt.location) || '', tags: {} };
      const x = {
        _s: o._s, _e: o._e, getId: () => id2, getTitle: () => o.title, setTitle(t) { o.title = t; return x; }, getStartTime: () => new Date(o._s), getEndTime: () => new Date(o._e),
        isAllDayEvent: () => o.all, getAllDayStartDate: () => new Date(o._s), getAllDayEndDate: () => new Date(o._e), getLocation: () => o.loc, setLocation(l) { o.loc = l; return x; },
        getDescription: () => o.desc, setDescription(d) { o.desc = d; return x; }, setTag(k, v) { o.tags[k] = v; return x; }, getTag: k => o.tags[k] || null,
        removeAllReminders() { return x; }, addPopupReminder() { return x; }, addEmailReminder() { return x; }, setTime(a, b) { o._s = x._s = a.getTime(); o._e = x._e = b.getTime(); return x; },
        deleteEvent() { delete events[id2]; },
      };
      events[id2] = x; return x;
    }
    cals[id] = api; return api;
  }
  const CalendarApp = {
    // Agenda de outra pessoa: só existe se foi compartilhada (compartilhada[i]); fica na lista depois de assinada
    getAllCalendars: () => Object.values(cals), getCalendarById: i => (cals[i] && cals[i]._listada !== false ? cals[i] : null),
    subscribeToCalendar: i => { if (!cals[i]) throw new Error('Agenda não encontrada: ' + i); cals[i]._listada = true; return cals[i]; },
    getDefaultCalendar: () => cals.primary,
  };
  cal('primary', 'Agenda principal', true);
  return { CalendarApp, cals, cal };
}

// Relógio controlável: new Date() e Date.now() seguem opts.agora(); o resto é o Date normal.
function relogio(agora) {
  const D = Date;
  function Falso(...a) {
    if (!new.target) return new D(agora()).toString();
    return Reflect.construct(D, a.length ? a : [agora()], new.target);
  }
  Object.setPrototypeOf(Falso, D);
  Falso.prototype = D.prototype;
  Falso.now = () => agora();
  return Falso;
}

module.exports = function simulador(pasta, opts) {
  opts = opts || {};
  // Todos os .js da pasta, em ordem (o Apps Script junta todos no mesmo escopo)
  const arquivos = fs.readdirSync(pasta).filter(f => f.endsWith('.js')).sort();
  const code = arquivos.map(f => fs.readFileSync(path.join(pasta, f), 'utf8')).join('\n;\n');
  let agoraFixo = null;
  const agora = () => (agoraFixo != null ? agoraFixo : opts.agora ? opts.agora() : Date.now());
  const props = {}, cache = {}, cacheExp = {}, mails = [], triggers = [], logs = [];
  const ss = {}; let ssSeq = 0;
  const openSS = i => { if (!ss[i]) throw new Error('Planilha não encontrada: ' + i); return ss[i]; };
  const drive = makeDrive(() => {});
  const calendar = makeCalendar();
  const estado = { travaOcupada: false, cota: opts.cota != null ? opts.cota : 100, falhaEmail: opts.falhaEmail || null };
  const sp = {
    getProperty: k => (Object.prototype.hasOwnProperty.call(props, k) ? String(props[k]) : null),
    setProperty(k, v) { props[k] = String(v); return sp; }, deleteProperty(k) { delete props[k]; return sp; },
    getProperties: () => Object.assign({}, props), setProperties(o, del) { if (del) Object.keys(props).forEach(k => delete props[k]); Object.entries(o).forEach(([k, v]) => { props[k] = String(v); }); return sp; },
    getKeys: () => Object.keys(props), deleteAllProperties() { Object.keys(props).forEach(k => delete props[k]); return sp; },
  };
  const live = k => { if (cacheExp[k] && cacheExp[k] < agora()) { delete cache[k]; delete cacheExp[k]; } return Object.prototype.hasOwnProperty.call(cache, k); };
  const sc = {
    get: k => (live(k) ? cache[k] : null), put(k, v, ttl) { cache[k] = String(v); cacheExp[k] = agora() + 1000 * Math.min(ttl || 600, 21600); },
    remove(k) { delete cache[k]; delete cacheExp[k]; }, getAll: ks => { const o = {}; ks.forEach(k => { if (live(k)) o[k] = cache[k]; }); return o; },
    putAll(o, ttl) { Object.entries(o).forEach(([k, v]) => sc.put(k, v, ttl)); }, removeAll(ks) { ks.forEach(k => sc.remove(k)); },
  };
  const Utilities = {
    getUuid: () => crypto.randomUUID(), formatDate, parseDate,
    DigestAlgorithm: { SHA_256: 'sha256', SHA_1: 'sha1', MD5: 'md5', SHA_512: 'sha512' }, Charset: { UTF_8: 'utf8', US_ASCII: 'ascii' },
    computeDigest: (alg, v, cs) => signed(crypto.createHash(alg).update(Array.isArray(v) ? unsigned(v) : Buffer.from(String(v), cs || 'utf8')).digest()),
    computeHmacSha256Signature: (v, k) => signed(crypto.createHmac('sha256', Array.isArray(k) ? unsigned(k) : String(k)).update(Array.isArray(v) ? unsigned(v) : String(v)).digest()),
    base64Encode: v => (Array.isArray(v) ? unsigned(v) : Buffer.from(String(v), 'utf8')).toString('base64'),
    base64Decode: s => signed(Buffer.from(String(s), 'base64')),
    base64DecodeWebSafe: s => signed(Buffer.from(String(s), 'base64url')),
    base64EncodeWebSafe: v => (Array.isArray(v) ? unsigned(v) : Buffer.from(String(v), 'utf8')).toString('base64url'),
    newBlob: (d, t, n) => drive.blob(d, t, n), sleep() {},
  };
  const MailApp = {
    sendEmail(a, b, c, d) {
      const m = typeof a === 'object' ? Object.assign({}, a) : Object.assign({ to: a, subject: b, body: c }, d || {});
      if (estado.falhaEmail) throw new Error(estado.falhaEmail);
      if (estado.cota <= 0) throw new Error('Service invoked too many times for one day: email.');
      estado.cota--; m.quando = agora(); mails.push(m); return m;
    },
    getRemainingDailyQuota: () => estado.cota,
  };
  function trigger(fn) {
    const t = { fn, kind: '', every: 0, hour: null }; const b = {
      timeBased() { t.kind = 'time'; return b; }, everyDays(n) { t.every = n; t.unit = 'day'; return b; }, everyHours(n) { t.every = n; t.unit = 'hour'; return b; }, everyMinutes(n) { t.every = n; t.unit = 'min'; return b; },
      atHour(h) { t.hour = h; return b; }, nearMinute() { return b; }, inTimezone() { return b; },
      create() { const o = { getHandlerFunction: () => fn, getUniqueId: () => 'trg' + triggers.length, _t: t }; triggers.push(o); return o; },
    }; return b;
  }
  const ctx = {
    console: { log: (...a) => logs.push(a.join(' ')), warn: (...a) => logs.push('WARN ' + a.join(' ')), error: (...a) => logs.push('ERR ' + a.join(' ')), info: (...a) => logs.push(a.join(' ')) },
    Logger: { log: (...a) => { logs.push(a.join(' ')); } },
    PropertiesService: { getScriptProperties: () => sp },
    CacheService: { getScriptCache: () => sc },
    LockService: { getScriptLock: () => ({ waitLock() { if (estado.travaOcupada) throw new Error('Lock timeout'); }, tryLock: () => !estado.travaOcupada, releaseLock() {}, hasLock: () => !estado.travaOcupada }) },
    SpreadsheetApp: {
      openById: openSS, flush() {},
      create: nome => { const id = 'planilha' + (++ssSeq); ss[id] = makeSpreadsheet(id); ss[id].getName = () => nome; drive.makeFile(nome, drive.blob('planilha', 'application/vnd.google-apps.spreadsheet', nome), null, id); return ss[id]; },
    },
    Session: { getScriptTimeZone: () => TZ, getEffectiveUser: () => ({ getEmail: () => opts.dono || 'dona@example.com' }), getActiveUser: () => ({ getEmail: () => opts.dono || 'dona@example.com' }) },
    ContentService: { MimeType: { JSON: 'application/json', JAVASCRIPT: 'application/javascript', TEXT: 'text/plain' }, createTextOutput: s => { const o = { s: String(s == null ? '' : s), mime: 'text/plain', setMimeType(m) { o.mime = m; return o; }, getContent: () => o.s }; return o; } },
    Utilities, MailApp, DriveApp: drive.DriveApp, CalendarApp: calendar.CalendarApp,
    ScriptApp: { getProjectTriggers: () => triggers.slice(), newTrigger: trigger, deleteTrigger: t => { const i = triggers.indexOf(t); if (i >= 0) triggers.splice(i, 1); }, getService: () => ({ getUrl: () => 'https://script.google.com/macros/s/TESTE/exec' }), getScriptId: () => 'script-teste' },
    Date: relogio(agora), Math, JSON, Object, Array, String, Number, Boolean, RegExp, Error, TypeError, Map, Set, Promise, parseInt, parseFloat, isNaN, isFinite, encodeURIComponent, decodeURIComponent, Intl,
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx, { filename: 'servidor' });
  const resposta = out => JSON.parse(String(out.s).trim());
  const g = {
    ctx, props, cache, mails, triggers, logs, drive, calendar, estado,
    // relógio
    agora, definirAgora(v) { agoraFixo = v instanceof Date ? v.getTime() : typeof v === 'string' ? parseDate(v, TZ, 'yyyy-MM-dd HH:mm').getTime() : v; },
    avancar(min) { agoraFixo = agora() + min * 60000; },
    // planilha
    planilha: () => openSS(props.PLANILHA_ID), aba: n => openSS(props.PLANILHA_ID).getSheetByName(n),
    linhas(n) { const a = g.aba(n); const v = a.getDataRange().getValues(); const cab = v.shift(); return v.filter(r => r.some(c => c !== '')).map(r => Object.fromEntries(cab.map((c, i) => [c, r[i]]))); },
    // chamadas do site
    get: p => resposta(ctx.doGet({ parameter: p || {} })),
    post: corpo => resposta(ctx.doPost({ parameter: {}, postData: { contents: typeof corpo === 'string' ? corpo : JSON.stringify(corpo), type: 'text/plain' } })),
    emailsPara: para => mails.filter(m => m.to === para),
  };
  return g;
};
module.exports.formatDate = formatDate;
module.exports.parseDate = parseDate;
