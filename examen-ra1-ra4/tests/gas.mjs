// Simulador mínim de Google Apps Script per provar Code.gs amb Node (Full de càlcul en memòria).
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { QUESTIONS } from '../js/questions.js';

class Range {
  constructor(sh, r, c, nr = 1, nc = 1) { Object.assign(this, { sh, r, c, nr, nc }); }
  getValues() { return Array.from({ length: this.nr }, (_, i) => Array.from({ length: this.nc }, (_, j) => this.sh.cell(this.r + i, this.c + j))); }
  getValue() { return this.getValues()[0][0]; }
  setValues(v) { v.forEach((row, i) => row.forEach((x, j) => this.sh.set(this.r + i, this.c + j, x))); return this; }
  setValue(x) { return this.setValues([[x]]); }
}
class Sheet {
  constructor(name) { this.name = name; this.rows = []; }
  cell(r, c) { return this.rows[r - 1]?.[c - 1] ?? ''; }
  set(r, c, x) { while (this.rows.length < r) this.rows.push([]); this.rows[r - 1][c - 1] = x; }
  getLastRow() { return this.rows.length; }
  appendRow(a) { this.rows.push([...a]); }
  getRange(r, c, nr, nc) { return new Range(this, r, c, nr, nc); }
  getDataRange() { const nc = Math.max(1, ...this.rows.map(r => r.length)); return new Range(this, 1, 1, this.rows.length, nc); }
}

// Sense Clave.gs (repositori públic) es fa servir una clau falsa: les proves no publiquen mai la clau real.
const fakeKey = () => QUESTIONS.map((q, i) => [q.id, q.options[(i * 3 + 1) % 4].id, q.ra, q.level]);

export function makeGas({ root = new URL('..', import.meta.url) } = {}) {
  const real = existsSync(new URL('apps-script/Clave.gs', root));
  const files = ['apps-script/Code.gs', ...(real ? ['apps-script/Clave.gs'] : [])];
  const sheets = new Map();
  const ss = {
    getSheetByName: n => sheets.get(n) || null,
    insertSheet: n => { const s = new Sheet(n); sheets.set(n, s); return s; },
    toast: () => {},
  };
  const ctx = {
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, getActive: () => ss, getUi: () => ({ alert: () => {} }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { getUuid: () => randomUUID(), formatDate: (d) => new Date(d).toISOString() },
    Session: { getScriptTimeZone: () => 'Europe/Madrid' },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ text: t, setMimeType() { return this; } }) },
    DriveApp: { createFile: () => ({ getUrl: () => 'drive://fake' }) },
    console, Date, JSON, Math, String, Number, Array, Object,
  };
  vm.createContext(ctx);
  for (const f of files) vm.runInContext(readFileSync(new URL(f, root), 'utf8'), ctx, { filename: f });
  if (!real) ctx.CLAVE_INICIAL = fakeKey();
  ctx.configurar();
  const post = body => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify(body) } }).text);
  const setCfg = (k, v) => { const sh = sheets.get('Config'); const r = sh.rows.find(x => x[0] === k); if (r) r[1] = v; else sh.rows.push([k, v]); };
  const key = () => Object.fromEntries(ctx.key_().map(k => [k.id, k.answer]));
  const wrong = id => { const q = QUESTIONS.find(x => x.id === id), k = key()[id]; return q.options.find(o => o.id !== k).id; };
  return { ctx, sheets, post, setCfg, key, wrong, real };
}
