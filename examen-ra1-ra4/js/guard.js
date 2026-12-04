// Mode examen (pla B, sense SEB). Una pàgina web no pot bloquejar l'ordinador, però sí:
// - demanar pantalla completa (i retenir la tecla Esc en Chrome/Edge),
// - detectar el canvi de pestanya, la finestra minimitzada, el pas a un altre programa,
//   la sortida de pantalla completa, la finestra reduïda i una segona pantalla,
// - tapar l'examen mentre l'alumne és fora, registrar cada sortida i, a la 2a (configurable), bloquejar-lo i enviar-lo,
// - impedir copiar, enganxar, imprimir i el menú contextual.
// No pot detectar un mòbil o un altre dispositiu.

const now = () => Date.now();

export function createGuard({ maxExits = 2, onAway, onBack, onLimit, onIncident } = {}) {
  let active = false, away = false, awayStart = 0, awayTypes = new Set(), exits = 0, limitHit = false, current = null;
  const incidents = [];
  const fsSupported = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled) && !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen);
  const inFs = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const small = () => !inFs() && (window.innerWidth < screen.availWidth * 0.85 || window.innerHeight < screen.availHeight * 0.7);

  const log = (type, extra = {}) => { const i = { type, t: now(), ...extra }; incidents.push(i); onIncident?.(i, incidents); return i; };

  function leave(type, count = true) {
    if (!active) return;
    if (away) { awayTypes.add(type); if (current) current.type = [...awayTypes].join('+'); return; }
    away = true; awayStart = now(); awayTypes = new Set([type]);
    if (!count) { current = null; onAway?.({ exits, maxExits, type, initial: true }); return; }
    exits++;
    current = log(type, { exit: 1, ms: 0 }); // es registra en sortir: compta encara que no torni
    onAway?.({ exits, maxExits, type });
    if (exits >= maxExits && !limitHit) { limitHit = true; onLimit?.({ exits }); }
  }
  function check() {
    if (!active || !away) return;
    const back = !document.hidden && document.hasFocus() && (!fsSupported || inFs()) && !small();
    if (!back) return;
    away = false;
    if (current) { current.type = [...awayTypes].join('+'); current.ms = now() - awayStart; onIncident?.(current, incidents); current = null; }
    onBack?.({ exits, maxExits });
  }

  const onVis = () => { if (document.hidden) leave('pestanya'); else setTimeout(check, 50); };
  const onBlur = () => setTimeout(() => { if (!document.hasFocus()) leave(document.hidden ? 'pestanya' : 'altre-programa'); }, 120);
  const onFocus = () => setTimeout(check, 50);
  const onFs = () => { if (!inFs()) leave('pantalla-completa'); else { lockEsc(); setTimeout(check, 50); } };
  const onResize = () => { if (small()) leave('finestra-reduida'); else setTimeout(check, 50); };
  const block = e => { if (!active) return; if (e.target?.closest?.('input, textarea')) return; e.preventDefault(); };
  const onKey = e => {
    if (!active) return;
    const k = (e.key || '').toLowerCase();
    if ((e.ctrlKey || e.metaKey) && ['c', 'x', 'v', 'p', 's', 'u', 'a', 'f', 'g', 'n', 't', 'w', 'r', 'l'].includes(k)) { e.preventDefault(); log('drecera', { key: k }); }
    if (k === 'f12' || k === 'f5' || (e.ctrlKey && e.shiftKey && ['i', 'j', 'c'].includes(k))) { e.preventDefault(); log('drecera', { key: k }); }
    if (k === 'printscreen') log('captura');
  };
  const onUnload = e => { if (active) { e.preventDefault(); e.returnValue = ''; } };
  let monitorTimer = 0, extendedLogged = false;
  const checkMonitor = () => { if (screen.isExtended && !extendedLogged) { extendedLogged = true; log('segona-pantalla'); } };

  async function lockEsc() { try { await navigator.keyboard?.lock?.(['Escape']); } catch { /* no suportat */ } }

  return {
    get incidents() { return incidents; },
    get exits() { return exits; },
    get away() { return away; },
    fsSupported,
    restore(state) { if (state) { exits = state.exits || 0; incidents.push(...(state.incidents || [])); limitHit = exits >= maxExits; } },
    setMax(n) { maxExits = n || maxExits; },
    async enterFullscreen() {
      const el = document.documentElement;
      try { await (el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen?.()); await lockEsc(); return true; } catch { return false; }
    },
    start() {
      if (active) return; active = true;
      document.addEventListener('visibilitychange', onVis);
      window.addEventListener('blur', onBlur); window.addEventListener('focus', onFocus);
      document.addEventListener('fullscreenchange', onFs); document.addEventListener('webkitfullscreenchange', onFs);
      window.addEventListener('resize', onResize);
      ['copy', 'cut', 'paste', 'contextmenu', 'dragstart', 'selectstart'].forEach(t => document.addEventListener(t, block));
      document.addEventListener('keydown', onKey, true); document.addEventListener('keyup', onKey, true);
      window.addEventListener('beforeprint', () => active && log('imprimir'));
      window.addEventListener('beforeunload', onUnload);
      checkMonitor(); monitorTimer = setInterval(checkMonitor, 10000);
      if (fsSupported && !inFs()) leave('inici', false);
    },
    stop() {
      active = false; away = false; clearInterval(monitorTimer);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('blur', onBlur); window.removeEventListener('focus', onFocus);
      document.removeEventListener('fullscreenchange', onFs); document.removeEventListener('webkitfullscreenchange', onFs);
      window.removeEventListener('resize', onResize);
      ['copy', 'cut', 'paste', 'contextmenu', 'dragstart', 'selectstart'].forEach(t => document.removeEventListener(t, block));
      document.removeEventListener('keydown', onKey, true); document.removeEventListener('keyup', onKey, true);
      window.removeEventListener('beforeunload', onUnload);
      try { navigator.keyboard?.unlock?.(); } catch { /* */ }
      if (inFs()) document.exitFullscreen?.().catch(() => {});
    },
    check,
  };
}
