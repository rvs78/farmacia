/**
 * Examen online MP0061 · FAR 1L · servidor (Google Apps Script lligat a la Full de càlcul de resultats).
 * - La pàgina (GitHub Pages) envia POST amb text pla: { action: 'start' | 'beat' | 'submit', ... }.
 * - La clau de respostes és a la pestanya «Clave» i no surt mai cap a l'alumne.
 * - Desplegament: Implementar → Aplicació web → Executar com: jo · Qui hi té accés: qualsevol usuari.
 * Autor: Rubén Vallejo Sáez · ISVH · ruben.vallejo@isvh.cat
 */

var SHEETS = {
  config: 'Config',
  key: 'Clave',
  nese: 'NESE',
  live: 'En curso',
  results: 'Resultados',
};
var LIVE_HEAD = ['token', 'correo', 'nombre', 'idioma', 'inicio', 'fin previsto', 'último contacto', 'respondidas', 'salidas', 'estado', 'equipo'];
var GRACE_MS = 2 * 60 * 1000; // marge per a la xarxa després del temps
var EMAIL_RE = /^[a-z0-9._%+-]+@isvh\.cat$/i;

/* ------------------------------------------------------------------ entrada web */
function doPost(e) {
  var out;
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (body.action === 'start') out = start_(body);
      else if (body.action === 'beat') out = beat_(body);
      else if (body.action === 'submit') out = submit_(body);
      else out = { ok: false, error: 'action' };
    } finally { lock.releaseLock(); }
  } catch (err) {
    out = { ok: false, error: 'server', detail: String(err && err.message || err) };
  }
  out.now = Date.now();
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  var cfg = config_();
  return ContentService.createTextOutput(JSON.stringify({ ok: true, open: cfg.open, now: Date.now() })).setMimeType(ContentService.MimeType.JSON);
}

/* ------------------------------------------------------------------ accions */
function start_(b) {
  var cfg = config_();
  var email = String(b.email || '').trim().toLowerCase();
  var name = String(b.name || '').trim().replace(/\s+/g, ' ').slice(0, 80);
  var surname = String(b.surname || '').trim().replace(/\s+/g, ' ').slice(0, 120);
  var sid = String(b.sid || '').slice(0, 64);
  if (!EMAIL_RE.test(email)) return { ok: false, error: 'email' };
  if (!name || !surname) return { ok: false, error: 'name' };
  if (cfg.code && String(b.code || '').trim().toUpperCase() !== cfg.code.toUpperCase()) return { ok: false, error: 'code' };
  if (findRow_(SHEETS.results, 2, email)) return { ok: false, error: 'done' };

  var live = sheet_(SHEETS.live);
  var row = findRow_(SHEETS.live, 2, email);
  if (row) {
    var v = live.getRange(row, 1, 1, LIVE_HEAD.length).getValues()[0];
    if (v[9] === 'enviado') return { ok: false, error: 'done' };
    // només es reprèn des del mateix equip; si el camp «equipo» és buit, el professor ha autoritzat un altre equip
    if (v[10] && v[10] !== sid) return { ok: false, error: 'busy' };
    live.getRange(row, 7).setValue(new Date());
    if (!v[10]) live.getRange(row, 11).setValue(sid);
    return { ok: true, token: v[0], deadline: new Date(v[5]).getTime(), resumed: true, maxExits: cfg.maxExits, extra: extraFor_(email) };
  }
  if (!cfg.open) return { ok: false, error: 'closed' };
  var extra = extraFor_(email);
  var now = Date.now();
  var deadline = now + (cfg.minutes + extra) * 60000;
  var token = Utilities.getUuid();
  live.appendRow([token, email, surname + ', ' + name, b.lang === 'es' ? 'es' : 'ca', new Date(now), new Date(deadline), new Date(now), 0, 0, 'en curso', sid]);
  return { ok: true, token: token, deadline: deadline, resumed: false, maxExits: cfg.maxExits, extra: extra };
}

function beat_(b) {
  var row = findRow_(SHEETS.live, 1, String(b.token || ''));
  if (!row) return { ok: false, error: 'token' };
  var live = sheet_(SHEETS.live);
  var v = live.getRange(row, 1, 1, LIVE_HEAD.length).getValues()[0];
  var answers = b.answers || {};
  live.getRange(row, 7, 1, 3).setValues([[new Date(), Object.keys(answers).length, exitsOf_(b.incidents)]]);
  return { ok: true, deadline: new Date(v[5]).getTime(), submitted: v[9] === 'enviado', open: config_().open };
}

function submit_(b) {
  var token = String(b.token || '');
  var row = findRow_(SHEETS.live, 1, token);
  if (!row) return { ok: false, error: 'token' };
  var live = sheet_(SHEETS.live);
  var v = live.getRange(row, 1, 1, LIVE_HEAD.length).getValues()[0];
  if (v[9] === 'enviado') return { ok: true, already: true };
  var email = v[1];
  if (findRow_(SHEETS.results, 2, email)) { live.getRange(row, 10).setValue('enviado'); return { ok: true, already: true }; }

  var key = key_();
  var g = grade_(b.answers || {}, key);
  var now = Date.now();
  var deadline = new Date(v[5]).getTime();
  var late = now > deadline + GRACE_MS;
  var inc = Array.isArray(b.incidents) ? b.incidents : [];
  var ids = key.map(function (k) { return k.id; });
  var res = sheet_(SHEETS.results);
  if (res.getLastRow() === 0) res.appendRow(resultsHead_(ids));
  res.appendRow([
    new Date(v[4]), email, v[2], v[3], new Date(now), Math.round((now - new Date(v[4]).getTime()) / 1000),
    reasonLabel_(b.reason) + (late ? ' (fuera de plazo)' : ''),
    g.correct, g.total, g.grade,
    g.byRA.RA1 || '', g.byRA.RA2 || '', g.byRA.RA3 || '', g.byRA.RA4 || '', g.byLevel.M || '', g.byLevel.A || '',
    exitsOf_(inc), summarizeIncidents_(inc), String(b.a11y || ''), JSON.stringify(b.device || {}).slice(0, 300),
  ].concat(ids.map(function (id) { return (b.answers || {})[id] || ''; })));
  live.getRange(row, 7, 1, 4).setValues([[new Date(), Object.keys(b.answers || {}).length, exitsOf_(inc), 'enviado']]);
  return { ok: true };
}

/* ------------------------------------------------------------------ correcció (funció pura) */
function grade_(answers, key) {
  var correct = 0, byRA = {}, byLevel = {}, tally = {};
  key.forEach(function (k) {
    var ok = answers[k.id] && String(answers[k.id]).toLowerCase() === String(k.answer).toLowerCase();
    if (ok) correct++;
    [['ra', k.ra], ['lv', k.level]].forEach(function (p) {
      var t = tally[p[0] + p[1]] = tally[p[0] + p[1]] || { ok: 0, n: 0 };
      t.n++; if (ok) t.ok++;
    });
  });
  Object.keys(tally).forEach(function (k) {
    var t = tally[k], s = t.ok + '/' + t.n;
    if (k.indexOf('ra') === 0) byRA[k.slice(2)] = s; else byLevel[k.slice(2)] = s;
  });
  var total = key.length;
  return { correct: correct, total: total, grade: Math.round(correct * 10 / total * 100) / 100, byRA: byRA, byLevel: byLevel };
}

function exitsOf_(inc) {
  return (Array.isArray(inc) ? inc : []).filter(function (i) { return i && i.exit; }).length;
}
function summarizeIncidents_(inc) {
  return (Array.isArray(inc) ? inc : []).slice(0, 40).map(function (i) {
    var t = new Date(i.t || 0);
    var hh = ('0' + t.getHours()).slice(-2) + ':' + ('0' + t.getMinutes()).slice(-2) + ':' + ('0' + t.getSeconds()).slice(-2);
    return hh + ' ' + i.type + (i.ms ? ' ' + Math.round(i.ms / 1000) + ' s' : '');
  }).join(' · ').slice(0, 45000);
}
function reasonLabel_(r) {
  return r === 'time' ? 'tiempo agotado' : r === 'exits' ? 'bloqueado por salidas de pantalla' : r === 'closed' ? 'cerrado por el profesor' : 'manual';
}
function resultsHead_(ids) {
  return ['inicio', 'correo', 'alumno', 'idioma', 'envío', 'segundos', 'tipo de envío', 'aciertos', 'preguntas', 'nota (0-10)',
    'RA1', 'RA2', 'RA3', 'RA4', 'nivel medio', 'nivel alto', 'salidas', 'incidencias', 'adaptaciones', 'dispositivo'].concat(ids);
}

/* ------------------------------------------------------------------ dades de la Full */
function sheet_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}
function findRow_(name, col, value) {
  var sh = sheet_(name), last = sh.getLastRow();
  if (last < 2) return 0;
  var vals = sh.getRange(2, col, last - 1, 1).getValues();
  var want = String(value).toLowerCase();
  for (var i = 0; i < vals.length; i++) if (String(vals[i][0]).toLowerCase() === want) return i + 2;
  return 0;
}
function config_() {
  var vals = sheet_(SHEETS.config).getDataRange().getValues(), c = {};
  vals.forEach(function (r) { c[String(r[0]).trim()] = r[1]; });
  return {
    open: String(c['abierto']).toUpperCase() === 'SI' || c['abierto'] === true,
    code: String(c['codigo'] || '').trim(),
    minutes: Number(c['minutos']) || 25,
    maxExits: Number(c['salidas maximas']) || 2,
  };
}
function key_() {
  var vals = sheet_(SHEETS.key).getDataRange().getValues();
  return vals.slice(1).filter(function (r) { return r[0]; }).map(function (r) {
    return { id: String(r[0]).trim(), answer: String(r[1]).trim().toLowerCase(), ra: String(r[2]).trim(), level: String(r[3]).trim() };
  });
}
function extraFor_(email) {
  var row = findRow_(SHEETS.nese, 1, email);
  if (!row) return 0;
  return Number(sheet_(SHEETS.nese).getRange(row, 2).getValue()) || 0;
}

/* ------------------------------------------------------------------ menú del professor */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Examen')
    .addItem('Abrir el examen', 'abrirExamen')
    .addItem('Cerrar el examen', 'cerrarExamen')
    .addSeparator()
    .addItem('Ver quién falta por enviar', 'verPendientes')
    .addItem('Exportar resultados a JSON (Drive)', 'exportarJSON')
    .addSeparator()
    .addItem('Preparar la hoja (primera vez)', 'configurar')
    .addToUi();
}
function setConfig_(k, v) {
  var sh = sheet_(SHEETS.config), vals = sh.getDataRange().getValues();
  for (var i = 0; i < vals.length; i++) if (String(vals[i][0]).trim() === k) { sh.getRange(i + 1, 2).setValue(v); return; }
  sh.appendRow([k, v]);
}
function abrirExamen() { setConfig_('abierto', 'SI'); SpreadsheetApp.getActive().toast('Examen ABIERTO'); }
function cerrarExamen() { setConfig_('abierto', 'NO'); SpreadsheetApp.getActive().toast('Examen CERRADO: nadie más puede empezar'); }

function verPendientes() {
  var live = sheet_(SHEETS.live), last = live.getLastRow();
  var rows = last < 2 ? [] : live.getRange(2, 1, last - 1, LIVE_HEAD.length).getValues();
  var pend = rows.filter(function (r) { return r[9] !== 'enviado'; }).map(function (r) {
    return r[2] + ' <' + r[1] + '> · respondidas ' + r[7] + ' · salidas ' + r[8] + ' · último contacto ' + Utilities.formatDate(new Date(r[6]), Session.getScriptTimeZone(), 'HH:mm:ss');
  });
  SpreadsheetApp.getUi().alert(pend.length ? 'Sin enviar (' + pend.length + '):\n\n' + pend.join('\n') : 'Todos los que han empezado ya han enviado.');
}

function exportarJSON() {
  var res = sheet_(SHEETS.results), vals = res.getDataRange().getValues();
  var head = vals[0] || [], rows = vals.slice(1).map(function (r) {
    var o = {}; head.forEach(function (h, i) { o[h] = r[i] instanceof Date ? r[i].toISOString() : r[i]; }); return o;
  });
  var data = { exam: 'MP0061 · FAR 1L · RA1-RA4', exported: new Date().toISOString(), key: key_(), results: rows };
  var name = 'examen-mp0061-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd-HHmm') + '.json';
  var file = DriveApp.createFile(name, JSON.stringify(data, null, 2), 'application/json');
  SpreadsheetApp.getUi().alert('Creado en tu Drive: ' + name + '\n' + file.getUrl());
}

/** Crea les pestanyes amb capçaleres. La clau es copia des de Clave.gs (fitxer privat, no és al repositori). */
function configurar() {
  var cfg = sheet_(SHEETS.config);
  if (cfg.getLastRow() === 0) cfg.getRange(1, 1, 5, 2).setValues([
    ['abierto', 'NO'], ['codigo', 'RIBOSOMA'], ['minutos', 25], ['salidas maximas', 2], ['nota', 'Cambia el código antes de cada examen'],
  ]);
  var key = sheet_(SHEETS.key);
  if (key.getLastRow() === 0) {
    key.appendRow(['pregunta', 'correcta', 'RA', 'nivel']);
    if (typeof CLAVE_INICIAL !== 'undefined') CLAVE_INICIAL.forEach(function (r) { key.appendRow(r); });
  }
  var nese = sheet_(SHEETS.nese);
  if (nese.getLastRow() === 0) nese.appendRow(['correo', 'minutos extra']);
  var live = sheet_(SHEETS.live);
  if (live.getLastRow() === 0) live.appendRow(LIVE_HEAD);
  SpreadsheetApp.getActive().toast('Hoja preparada');
}
