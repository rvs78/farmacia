// Accessibilitat i NESE: mida de lletra, contrast alt, més espai, sense animacions i lectura en veu alta.
// Es desa en aquest navegador; les adaptacions actives s'envien amb l'examen. El temps ampliat el posa el professor.
import { L, getLang } from './i18n.js';

const KEY = 'examen-a11y';
const DEF = { fs: 0, hc: false, space: false, calm: false, read: false };
let O = { ...DEF };
try { O = { ...DEF, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* */ }

export const get = () => O;
export function apply() {
  const h = document.documentElement;
  h.dataset.fs = String(O.fs || 0);
  h.classList.toggle('hc', !!O.hc);
  h.classList.toggle('spaced', !!O.space);
  h.classList.toggle('calm', !!O.calm);
  h.classList.toggle('reading', !!O.read && canRead());
}
function set(k, v) { O[k] = v; try { localStorage.setItem(KEY, JSON.stringify(O)); } catch { /* */ } apply(); }

export function labels() {
  const out = [];
  if (O.fs) out.push(O.fs === 1 ? 'lletra gran' : 'lletra molt gran');
  if (O.hc) out.push('contrast alt');
  if (O.space) out.push('més espai');
  if (O.calm) out.push('sense animacions');
  if (O.read) out.push('lectura en veu alta');
  return out.join(', ');
}

/* ---------------- lectura en veu alta (veu del sistema) */
const synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
export const canRead = () => !!synth && typeof SpeechSynthesisUtterance !== 'undefined';
export const reading = () => !!O.read && canRead();
export function speak(text) {
  if (!canRead() || !text) return;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(String(text).replace(/\s+/g, ' ').trim());
  const lg = getLang();
  u.lang = lg === 'es' ? 'es-ES' : 'ca-ES';
  const v = (synth.getVoices?.() || []).find(x => x.lang?.toLowerCase().startsWith(lg));
  if (v) u.voice = v;
  u.rate = 0.95;
  synth.speak(u);
}
export const stop = () => { try { synth?.cancel(); } catch { /* */ } };

/* ---------------- panell */
export function panel(onClose) {
  const sw = (k, t, d) => `<label class="a11yopt"><input type="checkbox" data-a="${k}"${O[k] ? ' checked' : ''}><span><b>${t}</b><small>${d}</small></span></label>`;
  const fs = [L('Normal', 'Normal'), L('Gran', 'Grande'), L('Molt gran', 'Muy grande')];
  const dlg = document.createElement('div');
  dlg.className = 'modal';
  dlg.innerHTML = `<div class="sheet" role="dialog" aria-modal="true" aria-labelledby="a11yt">
    <h2 id="a11yt">${L('Accessibilitat', 'Accesibilidad')}</h2>
    <p class="muted">${L("Adapta l'examen a com hi veus i a com llegeixes millor. Si tens temps ampliat, ja te l'ha posat el professor.", 'Adapta el examen a cómo ves y a cómo lees mejor. Si tienes tiempo ampliado, ya te lo ha puesto el profesor.')}</p>
    <fieldset class="seg"><legend>${L('Mida de la lletra', 'Tamaño de la letra')}</legend>${fs.map((t, i) => `<button type="button" data-fs="${i}" aria-pressed="${(O.fs || 0) === i}" style="font-size:${1 + i * .16}em">${t}</button>`).join('')}</fieldset>
    ${sw('hc', L('Contrast alt', 'Contraste alto'), L('Text negre sobre blanc i vores gruixudes.', 'Texto negro sobre blanco y bordes gruesos.'))}
    ${sw('space', L('Més espai', 'Más espacio'), L('Més separació entre lletres, paraules i línies.', 'Más separación entre letras, palabras y líneas.'))}
    ${canRead() ? sw('read', L('Lectura en veu alta', 'Lectura en voz alta'), L('Apareix un botó «Escolta» a cada pregunta.', 'Aparece un botón «Escucha» en cada pregunta.')) : ''}
    ${sw('calm', L('Sense animacions', 'Sin animaciones'), L('Treu els moviments de la pantalla.', 'Quita los movimientos de la pantalla.'))}
    <div class="row end"><button type="button" class="btn" data-close>${L('Fet', 'Hecho')}</button></div></div>`;
  document.body.append(dlg);
  dlg.querySelectorAll('[data-a]').forEach(i => i.onchange = () => set(i.dataset.a, i.checked));
  dlg.querySelectorAll('[data-fs]').forEach(b => b.onclick = () => { set('fs', +b.dataset.fs); dlg.querySelectorAll('[data-fs]').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  const close = () => { dlg.remove(); document.removeEventListener('keydown', esc, true); onClose?.(); };
  const esc = e => { if (e.key === 'Escape') { e.stopPropagation(); close(); } };
  document.addEventListener('keydown', esc, true);
  dlg.querySelector('[data-close]').onclick = close;
  dlg.onclick = e => { if (e.target === dlg) close(); };
  dlg.querySelector('[data-fs="0"]').focus();
}

apply();
