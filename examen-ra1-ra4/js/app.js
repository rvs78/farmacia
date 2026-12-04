// Examen en línia MP0061 · FAR 1L · RA1–RA4. Autor: Rubén Vallejo Sáez (ISVH).
// Pantalles: idioma → identificació → normes → preguntes ⇄ repàs → enviat. Sense correcció ni nota a la pantalla.
import { CONFIG } from './config.js';
import { L, pick, setLang, getLang } from './i18n.js';
import { QUESTIONS } from './questions.js';
import { call, demo } from './api.js';
import { createGuard } from './guard.js';
import * as A11y from './a11y.js';

const KEY = 'examen-mp0061';
const N = QUESTIONS.length;
const LETTERS = ['A', 'B', 'C', 'D'];
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');

/* ---------------------------------------------------------------- estat (desat en aquest navegador) */
let S = load() || fresh();
function fresh() { return { screen: 'lang', lang: null, name: '', surname: '', email: '', code: '', sid: rid(), token: '', deadline: 0, offset: 0, maxExits: 2, extra: 0, answers: {}, flags: {}, idx: 0, incidents: [], exits: 0, submitted: false, reason: '', pending: false, sentAt: 0 }; }
function load() { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify({ ...S, incidents: guard ? guard.incidents : S.incidents, exits: guard ? guard.exits : S.exits })); } catch { /* */ } }
function rid() { return (crypto.randomUUID?.() || String(Math.random()).slice(2)) ; }
const serverNow = () => Date.now() + (S.offset || 0);
const remaining = () => Math.max(0, S.deadline - serverNow());

/* barreja d'opcions estable per alumne i pregunta */
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function order(q) {
  let x = hash(`${S.email}|${q.id}`) || 1;
  const rnd = () => ((x = Math.imul(x ^ (x >>> 15), 2246822507) ^ Math.imul(x ^ (x >>> 13), 3266489909)) >>> 0) / 4294967296;
  const a = q.options.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* ---------------------------------------------------------------- capçalera d'examen */
const today = () => CONFIG.exam.date || new Date().toLocaleDateString(getLang() === 'es' ? 'es-ES' : 'ca-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
function examHead() {
  const E = CONFIG.exam;
  const who = S.name ? `${esc(S.name)} ${esc(S.surname)}` : '';
  return `<header class="examhead">
    <div class="eh-id"><span class="eh-kicker">${esc(E.centre)}</span><h1>${pick(E.title)}</h1></div>
    <dl class="eh-grid">
      <div><dt>${L('Cicle formatiu', 'Ciclo formativo')}</dt><dd>${pick(E.cycle)}</dd></div>
      <div><dt>${L('Mòdul', 'Módulo')}</dt><dd>${pick(E.module)}</dd></div>
      <div><dt>RA</dt><dd>${E.ra}</dd></div>
      <div><dt>${L('Grup', 'Grupo')}</dt><dd>${E.group}</dd></div>
      <div><dt>${L('Data', 'Fecha')}</dt><dd>${today()}</dd></div>
      <div class="wide"><dt>${L('Nom i cognoms', 'Nombre y apellidos')}</dt><dd>${who || '<span class="blank"></span>'}</dd></div>
    </dl>
  </header>`;
}
/* barra fixa de l'examen: progrés, rellotge, idioma i accessibilitat */
function examBar(dots = '') {
  return `<div class="exambar"><div class="bar-dots">${dots}</div>
    <div class="clock" id="clock" role="timer" aria-live="off"><span class="clock-l">${L('Temps', 'Tiempo')}</span><b id="clockv">--:--</b></div>
    <div class="eh-tools"><button class="tbtn" data-lang-toggle title="${L('Canvia d\'idioma', 'Cambiar de idioma')}">${getLang() === 'es' ? 'CA' : 'ES'}</button><button class="tbtn" data-a11y aria-label="${L('Accessibilitat', 'Accesibilidad')}" title="${L('Accessibilitat', 'Accesibilidad')}">Aa</button></div></div>`;
}
const authorLine = () => `<p class="author">${L('Aplicació creada per', 'Aplicación creada por')} <b>${CONFIG.author.name}</b> · ${CONFIG.author.school} · <a href="mailto:${CONFIG.author.email}">${CONFIG.author.email}</a></p>`;
const demoBanner = () => demo() ? `<p class="demo">${L('MODE DE DEMOSTRACIÓ: no hi ha servidor configurat; no es corregeix ni es desa res.', 'MODO DE DEMOSTRACIÓN: no hay servidor configurado; no se corrige ni se guarda nada.')}</p>` : '';

/* ---------------------------------------------------------------- pantalles */
function render() {
  if (S.lang) setLang(S.lang);
  document.body.dataset.screen = S.screen;
  ({ lang: langScreen, id: idScreen, rules: rulesScreen, exam: examScreen, review: reviewScreen, sent: sentScreen }[S.screen] || langScreen)();
}

function langScreen() {
  app.innerHTML = `<main class="paper narrow center">
    <p class="eh-kicker">${esc(CONFIG.exam.centre)}</p>
    <h1 class="title">Prova d’avaluació · Prueba de evaluación</h1>
    <p class="muted">MP0061 · FAR 1L · RA1–RA4</p>
    <h2 class="q-lang">Tria l’idioma de l’examen · Elige el idioma del examen</h2>
    <div class="langs"><button class="langbtn" data-l="ca"><b>Català</b><small>Fes l’examen en català</small></button><button class="langbtn" data-l="es"><b>Español</b><small>Haz el examen en castellano</small></button></div>
    <p class="author">Aplicació creada per · Aplicación creada por <b>${CONFIG.author.name}</b> · ${CONFIG.author.school} · <a href="mailto:${CONFIG.author.email}">${CONFIG.author.email}</a></p>
  </main>`;
  $$('[data-l]').forEach(b => b.onclick = () => { S.lang = b.dataset.l; S.screen = 'id'; save(); render(); });
}

function idScreen(msg = '') {
  app.innerHTML = `<main class="paper">${examHead()}${demoBanner()}
    <form class="idform" novalidate>
      <h2>${L('Identifica’t', 'Identifícate')}</h2>
      <div class="fields">
        <label>${L('Nom', 'Nombre')}<input name="name" autocomplete="given-name" required value="${esc(S.name)}"></label>
        <label>${L('Cognoms', 'Apellidos')}<input name="surname" autocomplete="family-name" required value="${esc(S.surname)}"></label>
        <label class="wide">${L('Correu del centre', 'Correo del centro')}<input name="email" type="email" inputmode="email" autocomplete="email" required placeholder="nom.cognom@isvh.cat" value="${esc(S.email)}"></label>
        <label class="wide">${L('Codi de l’examen (el diu el professor)', 'Código del examen (lo dice el profesor)')}<input name="code" autocomplete="off" autocapitalize="characters" value="${esc(S.code)}"></label>
      </div>
      <p class="err" role="alert" ${msg ? '' : 'hidden'}>${msg}</p>
      <div class="row between"><button type="button" class="btn ghost" data-a11y>${L('Accessibilitat', 'Accesibilidad')}</button><button class="btn" type="submit">${L('Continua', 'Continuar')} →</button></div>
    </form>${authorLine()}</main>`;
  $('[data-a11y]').onclick = () => A11y.panel();
  $('.idform').onsubmit = e => {
    e.preventDefault();
    const f = new FormData(e.target);
    S.name = String(f.get('name')).trim(); S.surname = String(f.get('surname')).trim();
    S.email = String(f.get('email')).trim().toLowerCase(); S.code = String(f.get('code')).trim();
    const err = !S.name || !S.surname ? L('Escriu el nom i els cognoms.', 'Escribe el nombre y los apellidos.')
      : !new RegExp(`^[a-z0-9._%+-]+@${CONFIG.emailDomain.replace('.', '\\.')}$`).test(S.email) ? L('Fes servir el correu del centre, acabat en @isvh.cat.', 'Usa el correo del centro, terminado en @isvh.cat.')
      : !demo() && !S.code ? L('Escriu el codi de l’examen.', 'Escribe el código del examen.') : '';
    if (err) { save(); return idScreen(err); }
    S.screen = 'rules'; save(); render();
  };
  $('[name=name]').focus();
}

function rulesScreen(msg = '') {
  app.innerHTML = `<main class="paper">${examHead()}${demoBanner()}
    <section class="rules"><h2>${L('Abans de començar', 'Antes de empezar')}</h2>
    <ol class="rulelist">
      <li><b>${L('15 preguntes', '15 preguntas')}</b> ${L('d’opció múltiple amb una sola resposta correcta. Es valora sobre 10. Les respostes incorrectes no resten.', 'de opción múltiple con una sola respuesta correcta. Se valora sobre 10. Las respuestas incorrectas no restan.')}</li>
      <li><b>${L('25 minuts', '25 minutos')}</b>. ${L('Quan s’acaba el temps, l’examen s’envia sol amb les respostes que hagis marcat.', 'Cuando se acaba el tiempo, el examen se envía solo con las respuestas que hayas marcado.')}</li>
      <li>${L('No veuràs si l’encertes ni la nota. Pots canviar qualsevol resposta fins que enviïs.', 'No verás si aciertas ni la nota. Puedes cambiar cualquier respuesta hasta que envíes.')}</li>
      <li>${L('Abans d’enviar tens una pantalla de <b>repàs</b> amb totes les respostes.', 'Antes de enviar tienes una pantalla de <b>repaso</b> con todas las respuestas.')}</li>
      <li class="warn">${L(`L’examen es fa a <b>pantalla completa</b>. Compta com a sortida: canviar de pestanya o obrir-ne una de nova, minimitzar la finestra, anar a un altre programa o al navegador, o sortir de la pantalla completa. Cada sortida queda registrada amb l’hora. <b>Si surts ${S.maxExits} vegades, l’examen es bloqueja i s’envia</b> amb les respostes que tinguis marcades.`, `El examen se hace a <b>pantalla completa</b>. Cuenta como salida: cambiar de pestaña o abrir una nueva, minimizar la ventana, ir a otro programa o al navegador, o salir de la pantalla completa. Cada salida queda registrada con la hora. <b>Si sales ${S.maxExits} veces, el examen se bloquea y se envía</b> con las respuestas que tengas marcadas.`)}</li>
      <li>${L('Tanca les altres pestanyes i programes, i desconnecta la segona pantalla si en tens.', 'Cierra las otras pestañas y programas, y desconecta la segunda pantalla si la tienes.')}</li>
    </ol>
    <p class="err" role="alert" ${msg ? '' : 'hidden'}>${msg}</p>
    <div class="row between"><button class="btn ghost" data-back>← ${L('Torna', 'Volver')}</button><span class="row"><button type="button" class="btn ghost" data-a11y>${L('Accessibilitat', 'Accesibilidad')}</button><button class="btn big" data-start>${L('Comença l’examen', 'Empezar el examen')}</button></span></div></section>${authorLine()}</main>`;
  $('[data-a11y]').onclick = () => A11y.panel();
  $('[data-back]').onclick = () => { S.screen = 'id'; save(); render(); };
  $('[data-start]').onclick = startExam;
}

async function startExam() {
  const b = $('[data-start]'); b.disabled = true; b.textContent = L('Connectant…', 'Conectando…');
  await guard.enterFullscreen();
  let r;
  // fins a 4 intents: si tota la classe comença alhora, Apps Script pot rebutjar algunes peticions
  for (let i = 0; i < 4; i++) {
    try { r = await call('start', { name: S.name, surname: S.surname, email: S.email, code: S.code, lang: S.lang, sid: S.sid }); }
    catch { r = { ok: false, error: 'net' }; }
    if (r.ok || !['net', 'server'].includes(r.error)) break;
    await new Promise(res => setTimeout(res, 800 + Math.random() * 1600 * (i + 1)));
  }
  if (!r.ok) {
    if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    const M = {
      closed: L('L’examen no està obert. Espera que el professor l’obri.', 'El examen no está abierto. Espera a que el profesor lo abra.'),
      code: L('El codi de l’examen no és correcte.', 'El código del examen no es correcto.'),
      email: L('El correu no és vàlid: ha d’acabar en @isvh.cat.', 'El correo no es válido: debe terminar en @isvh.cat.'),
      name: L('Falten el nom o els cognoms.', 'Faltan el nombre o los apellidos.'),
      done: L('Aquest correu ja ha enviat l’examen.', 'Este correo ya ha enviado el examen.'),
      busy: L('Ja hi ha un examen començat amb aquest correu en un altre equip. Avisa el professor.', 'Ya hay un examen empezado con este correo en otro equipo. Avisa al profesor.'),
      net: L('No hi ha connexió amb el servidor. Comprova la wifi i torna-ho a provar.', 'No hay conexión con el servidor. Comprueba la wifi y vuelve a intentarlo.'),
    };
    if (['code', 'email', 'name'].includes(r.error)) { S.screen = 'id'; save(); return idScreen(M[r.error]); }
    return rulesScreen(M[r.error] || M.net);
  }
  S.token = r.token; S.deadline = r.deadline; S.offset = (r.now || Date.now()) - Date.now();
  S.maxExits = r.maxExits || 2; S.extra = r.extra || 0;
  guard.setMax(S.maxExits);
  S.screen = 'exam'; save(); render(); guard.start(); beatLoop();
}

/* ---------------------------------------------------------------- pregunta */
function examScreen() {
  const q = QUESTIONS[S.idx], opts = order(q), sel = S.answers[q.id];
  const dots = `<nav class="dots" aria-label="${L('Preguntes', 'Preguntas')}">${QUESTIONS.map((x, i) => `<button class="dot${i === S.idx ? ' cur' : ''}${S.answers[x.id] ? ' done' : ''}${S.flags[x.id] ? ' flag' : ''}" data-go="${i}" data-ra="${x.ra}" aria-label="${L('Pregunta', 'Pregunta')} ${i + 1}${S.answers[x.id] ? ' · ' + L('resposta', 'respondida') : ''}"${i === S.idx ? ' aria-current="step"' : ''}>${i + 1}</button>`).join('')}</nav>`;
  app.innerHTML = `<div class="paper exam">${examHead()}${examBar(dots)}
    <main class="qbox" id="q">
      <p class="qmeta"><span class="qnum">${L('Pregunta', 'Pregunta')} ${S.idx + 1} ${L('de', 'de')} ${N}</span><span class="ra" data-ra="${q.ra}">${q.ra}</span>${A11y.reading() ? `<button class="tbtn" data-read>🔊 ${L('Escolta', 'Escucha')}</button>` : ''}</p>
      <h2 class="qtext" id="qt">${esc(pick(q.text))}</h2>
      <div class="opts" role="radiogroup" aria-labelledby="qt">${opts.map((o, i) => `<button class="opt" role="radio" aria-checked="${sel === o.id}" data-o="${o.id}"><span class="letter">${LETTERS[i]}</span><span class="otext">${esc(pick(o))}</span></button>`).join('')}</div>
      <label class="flagbox"><input type="checkbox" data-flag${S.flags[q.id] ? ' checked' : ''}> ${L('Marca-la per revisar-la', 'Márcala para revisarla')}</label>
    </main>
    <footer class="qnav"><button class="btn ghost" data-prev ${S.idx === 0 ? 'disabled' : ''}>← ${L('Anterior', 'Anterior')}</button>
      <span class="count">${Object.keys(S.answers).length}/${N} ${L('respostes', 'respondidas')}</span>
      ${S.idx < N - 1 ? `<button class="btn" data-next>${L('Següent', 'Siguiente')} →</button>` : `<button class="btn" data-review>${L('Repàs i enviament', 'Repaso y envío')} →</button>`}</footer>
    ${S.idx < N - 1 ? `<p class="toreview"><button class="linkbtn" data-review>${L('Ves al repàs', 'Ir al repaso')}</button></p>` : ''}
    ${netBanner()}</div>`;
  bindHead();
  $$('.opt').forEach(b => b.onclick = () => choose(q, b.dataset.o));
  $('[data-flag]').onchange = e => { if (e.target.checked) S.flags[q.id] = 1; else delete S.flags[q.id]; save(); $(`.dot[data-go="${S.idx}"]`).classList.toggle('flag', e.target.checked); };
  $('[data-prev]').onclick = () => go(S.idx - 1);
  $('[data-next]')?.addEventListener('click', () => go(S.idx + 1));
  $$('[data-review]').forEach(b => b.onclick = () => { S.screen = 'review'; save(); render(); });
  $$('[data-go]').forEach(b => b.onclick = () => go(+b.dataset.go));
  $('[data-read]')?.addEventListener('click', () => A11y.speak(`${pick(q.text)}. ${opts.map((o, i) => `${LETTERS[i]}: ${pick(o)}`).join('. ')}`));
  tick();
  $('#q').focus?.();
}
function choose(q, oid) {
  if (S.submitted || S.pending) return;
  S.answers[q.id] = oid; save();
  $$('.opt').forEach(b => b.setAttribute('aria-checked', b.dataset.o === oid));
  $(`.dot[data-go="${S.idx}"]`).classList.add('done');
  $('.count').textContent = `${Object.keys(S.answers).length}/${N} ${L('respostes', 'respondidas')}`;
}
function go(i) { if (i < 0 || i >= N) return; A11y.stop(); S.idx = i; S.screen = 'exam'; save(); render(); }
function bindHead() {
  $('[data-a11y]')?.addEventListener('click', () => A11y.panel(() => render()));
  $('[data-lang-toggle]')?.addEventListener('click', () => { S.lang = getLang() === 'es' ? 'ca' : 'es'; save(); render(); });
}

/* ---------------------------------------------------------------- repàs */
function reviewScreen() {
  const blank = QUESTIONS.filter(q => !S.answers[q.id]).length;
  app.innerHTML = `<div class="paper exam">${examHead()}${examBar(`<b class="bar-title">${L('Repàs', 'Repaso')} · ${N - blank}/${N} ${L('respostes', 'respondidas')}</b>`)}
    <main class="review"><h2>${L('Repàs abans d’enviar', 'Repaso antes de enviar')}</h2>
    <p class="muted">${blank ? L(`Tens <b>${blank}</b> preguntes sense respondre (en groc). Toca una pregunta per tornar-hi.`, `Tienes <b>${blank}</b> preguntas sin responder (en amarillo). Toca una pregunta para volver a ella.`) : L('Has respost totes les preguntes. Toca una pregunta si en vols canviar alguna.', 'Has respondido todas las preguntas. Toca una pregunta si quieres cambiar alguna.')}</p>
    <ol class="rgrid">${QUESTIONS.map((q, i) => { const o = S.answers[q.id], pos = o ? order(q).findIndex(x => x.id === o) : -1;
      return `<li><button class="rcard${o ? '' : ' blank'}${S.flags[q.id] ? ' flag' : ''}" data-go="${i}"><span class="rn">${i + 1}</span><span class="rq">${esc(pick(q.text).length > 90 ? pick(q.text).slice(0, 88) + '…' : pick(q.text))}</span><span class="ra-ans">${o ? `${LETTERS[pos]} · ${esc(pick(q.options.find(x => x.id === o)))}` : L('Sense resposta', 'Sin respuesta')}</span>${S.flags[q.id] ? `<span class="rflag">${L('per revisar', 'por revisar')}</span>` : ''}</button></li>`; }).join('')}</ol>
    <div class="row between"><button class="btn ghost" data-back>← ${L('Torna a les preguntes', 'Volver a las preguntas')}</button><button class="btn big send" data-send>${L('Envia l’examen definitivament', 'Enviar el examen definitivamente')}</button></div></main>
    ${netBanner()}</div>`;
  bindHead();
  $$('[data-go]').forEach(b => b.onclick = () => go(+b.dataset.go));
  $('[data-back]').onclick = () => go(S.idx);
  $('[data-send]').onclick = () => confirmSend(blank);
  tick();
}
function confirmSend(blank) {
  const d = document.createElement('div'); d.className = 'modal';
  d.innerHTML = `<div class="sheet" role="alertdialog" aria-modal="true" aria-labelledby="ct"><h2 id="ct">${L('Enviar l’examen?', '¿Enviar el examen?')}</h2>
    <p>${blank ? L(`Queden <b>${blank}</b> preguntes sense resposta.`, `Quedan <b>${blank}</b> preguntas sin respuesta.`) + ' ' : ''}${L('Un cop enviat no el podràs modificar.', 'Una vez enviado no podrás modificarlo.')}</p>
    <div class="row end"><button class="btn ghost" data-no>${L('Encara no', 'Todavía no')}</button><button class="btn send" data-yes>${L('Sí, envia’l', 'Sí, envíalo')}</button></div></div>`;
  document.body.append(d);
  $('[data-no]', d).onclick = () => d.remove();
  $('[data-yes]', d).onclick = () => { d.remove(); submit('manual'); };
  $('[data-no]', d).focus();
}

/* ---------------------------------------------------------------- enviament */
let sending = false;
async function submit(reason) {
  if (S.submitted) return;
  if (!S.pending) { S.pending = true; S.reason = reason; }
  save();
  if (sending) return; sending = true;
  A11y.stop();
  showSending();
  const body = { token: S.token, answers: S.answers, incidents: guard.incidents, reason: S.reason, a11y: A11y.labels(), device: { w: screen.width, h: screen.height, ext: !!screen.isExtended, ua: navigator.userAgent.slice(0, 160) } };
  if (S.reason === 'time') await new Promise(res => setTimeout(res, Math.random() * 4000)); // reparteix els enviaments de tota la classe
  for (let i = 0; ; i++) {
    try {
      const r = await call('submit', body);
      if (r.ok) break;
      if (r.error === 'token') break; // sessió desconeguda: no es pot fer res més des d'aquí
    } catch { /* xarxa: es torna a provar */ }
    await new Promise(res => setTimeout(res, Math.min(15000, 2000 * (i + 1))));
  }
  sending = false;
  S.submitted = true; S.pending = false; S.sentAt = Date.now(); S.screen = 'sent';
  guard.stop(); clearInterval(beatT); clearInterval(clockT);
  save(); render();
}
function showSending() {
  const reason = { time: L('S’ha acabat el temps.', 'Se ha acabado el tiempo.'), exits: L('Has sortit de l’examen dues vegades: s’ha bloquejat.', 'Has salido del examen dos veces: se ha bloqueado.'), closed: L('El professor ha tancat l’examen.', 'El profesor ha cerrado el examen.') }[S.reason] || '';
  app.innerHTML = `<main class="paper narrow center sending"><div class="spinner" aria-hidden="true"></div><h1>${L('Enviant l’examen…', 'Enviando el examen…')}</h1>
    ${reason ? `<p><b>${reason}</b></p>` : ''}<p class="muted">${L('No tanquis aquesta finestra. Si no hi ha connexió, es torna a provar sol.', 'No cierres esta ventana. Si no hay conexión, se vuelve a intentar solo.')}</p></main>`;
}
function sentScreen() {
  const t = new Date(S.sentAt || Date.now()).toLocaleTimeString(getLang() === 'es' ? 'es-ES' : 'ca-ES', { hour: '2-digit', minute: '2-digit' });
  const why = { time: L('El temps s’ha acabat i s’ha enviat sol.', 'El tiempo se ha acabado y se ha enviado solo.'), exits: L('L’examen s’ha bloquejat i s’ha enviat perquè n’has sortit dues vegades.', 'El examen se ha bloqueado y se ha enviado porque has salido dos veces.'), closed: L('El professor ha tancat l’examen.', 'El profesor ha cerrado el examen.') }[S.reason] || '';
  app.innerHTML = `<main class="paper center sent">${examHead()}<div class="okmark" aria-hidden="true">✓</div>
    <h1>${L('Examen enviat', 'Examen enviado')}</h1><p>${L(`Rebut a les ${t}.`, `Recibido a las ${t}.`)} ${why}</p>
    <p class="muted">${L('El professor et comunicarà la nota. Ja pots tancar aquesta finestra.', 'El profesor te comunicará la nota. Ya puedes cerrar esta ventana.')}</p>${demoBanner()}${authorLine()}</main>`;
}

/* ---------------------------------------------------------------- temps i batec */
let clockT = 0, beatT = 0, warned5 = false, warned1 = false;
function tick() {
  const el = $('#clockv'); if (!el) return;
  const ms = remaining(), m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60;
  el.textContent = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  const c = $('#clock'); c.classList.toggle('amber', ms <= 5 * 60000 && ms > 60000); c.classList.toggle('red', ms <= 60000);
  if (ms <= 5 * 60000 && !warned5) { warned5 = true; announce(L('Queden 5 minuts.', 'Quedan 5 minutos.')); }
  if (ms <= 60000 && !warned1) { warned1 = true; announce(L('Queda 1 minut.', 'Queda 1 minuto.')); }
  if (ms <= 0 && !S.submitted) submit('time');
}
function announce(t) { const a = $('#sr'); if (a) { a.textContent = ''; setTimeout(() => { a.textContent = t; }, 50); } }
function beatLoop() {
  clearInterval(clockT); clockT = setInterval(tick, 500);
  clearInterval(beatT); setTimeout(() => { beatT = setInterval(beat, CONFIG.beatSeconds * 1000); }, Math.random() * 10000); beat();
}
let online = true;
async function beat() {
  if (S.submitted || !S.token) return;
  try {
    const r = await call('beat', { token: S.token, answers: S.answers, incidents: guard.incidents }, { timeout: 10000 });
    online = true;
    if (r.ok) { if (r.deadline) S.deadline = r.deadline; if (r.now) S.offset = r.now - Date.now(); if (r.submitted) { S.submitted = true; S.screen = 'sent'; guard.stop(); } save(); }
  } catch { online = false; }
  const nb = $('.net'); if (nb) nb.hidden = online;
}
const netBanner = () => `<p class="net" role="status" ${online ? 'hidden' : ''}>${L('Sense connexió: les respostes es guarden en aquest equip i s’enviaran quan torni la connexió.', 'Sin conexión: las respuestas se guardan en este equipo y se enviarán cuando vuelva la conexión.')}</p>`;

/* ---------------------------------------------------------------- vigilància (pla B) */
const guard = createGuard({
  maxExits: S.maxExits,
  onAway: ({ exits, maxExits, initial }) => showShield(exits, maxExits, initial),
  onBack: () => hideShield(),
  onLimit: () => submit('exits'),
  onIncident: () => save(),
});
guard.restore({ exits: S.exits, incidents: S.incidents });
function showShield(exits, max, initial) {
  let sh = $('#shield');
  if (!sh) { sh = document.createElement('div'); sh.id = 'shield'; document.body.append(sh); }
  const left = Math.max(0, max - exits);
  sh.innerHTML = `<div class="sheet" role="alertdialog" aria-modal="true" aria-labelledby="sht">
    <h2 id="sht">${initial ? L('Torna a la pantalla completa', 'Vuelve a la pantalla completa') : L('Has sortit de l’examen', 'Has salido del examen')}</h2>
    ${initial ? `<p>${L('L’examen només es pot fer a pantalla completa.', 'El examen solo se puede hacer a pantalla completa.')}</p>`
      : `<p>${L(`Sortida <b>${exits} de ${max}</b> registrada amb l’hora.`, `Salida <b>${exits} de ${max}</b> registrada con la hora.`)} ${left ? `<b>${left === 1 ? L('Avís: si tornes a sortir, l’examen es bloquejarà i s’enviarà.', 'Aviso: si vuelves a salir, el examen se bloqueará y se enviará.') : L(`Si surts ${left} vegades més, l’examen es bloquejarà i s’enviarà.`, `Si sales ${left} veces más, el examen se bloqueará y se enviará.`)}</b>` : ''}</p>`}
    <p class="muted">${L('El temps continua corrent.', 'El tiempo sigue corriendo.')}</p>
    <button class="btn big" data-back-exam>${L('Torna a l’examen', 'Volver al examen')}</button></div>`;
  sh.hidden = false; document.body.classList.add('shielded');
  $('[data-back-exam]', sh).onclick = async () => { await guard.enterFullscreen(); window.focus(); setTimeout(() => guard.check(), 150); };
}
function hideShield() { const sh = $('#shield'); if (sh) sh.hidden = true; document.body.classList.remove('shielded'); }

/* ---------------------------------------------------------------- teclat */
document.addEventListener('keydown', e => {
  if (S.screen !== 'exam' || $('.modal') || document.body.classList.contains('shielded')) return;
  if (e.target.closest('input, textarea')) return;
  const k = e.key.toLowerCase();
  const i = ['1', '2', '3', '4'].indexOf(k) >= 0 ? +k - 1 : ['a', 'b', 'c', 'd'].indexOf(k);
  if (i >= 0 && !e.ctrlKey && !e.metaKey) { e.preventDefault(); $$('.opt')[i]?.click(); }
  else if (e.key === 'ArrowRight') go(S.idx + 1);
  else if (e.key === 'ArrowLeft') go(S.idx - 1);
});

/* ---------------------------------------------------------------- arrencada */
if (S.submitted) S.screen = 'sent';
render();
if ((S.screen === 'exam' || S.screen === 'review') && S.token && !S.submitted) {
  guard.setMax(S.maxExits);
  guard.start();
  beatLoop();
  if (S.pending || remaining() <= 0) submit(S.pending ? S.reason : 'time');
}
window.__exam = { get state() { return S; }, guard, submit };
