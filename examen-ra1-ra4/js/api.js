// Comunicació amb el servidor (Apps Script). POST amb text pla: no cal preflight CORS.
import { CONFIG } from './config.js';

export const demo = () => !CONFIG.api;

export async function call(action, body, { timeout = 15000 } = {}) {
  if (demo()) return fakeServer(action, body);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(CONFIG.api, { method: 'POST', body: JSON.stringify({ action, ...body }), signal: ctl.signal, redirect: 'follow', cache: 'no-store' });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return await r.json();
  } finally { clearTimeout(t); }
}

// Mode de demostració (sense servidor configurat): no corregeix ni desa res fora d'aquest navegador.
const ls = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } }, del: k => { try { localStorage.removeItem(k); } catch { /* */ } } };
function fakeServer(action, body) {
  const now = Date.now();
  if (action === 'start') {
    if (!/@isvh\.cat$/i.test(body.email || '')) return { ok: false, error: 'email', now };
    const prev = JSON.parse(ls.get('examen-demo') || 'null');
    if (prev && prev.email === body.email) return { ok: true, token: prev.token, deadline: prev.deadline, resumed: true, maxExits: 2, extra: 0, now };
    const d = { email: body.email, token: 'demo-' + now, deadline: now + 25 * 60000 };
    ls.set('examen-demo', JSON.stringify(d));
    return { ok: true, ...d, resumed: false, maxExits: 2, extra: 0, now };
  }
  if (action === 'beat') return { ok: true, now, open: true };
  if (action === 'submit') { ls.del('examen-demo'); return { ok: true, now }; }
  return { ok: false, error: 'action', now };
}
