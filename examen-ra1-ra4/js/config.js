// Configuració de l'examen. Quan el professor desplegui l'Apps Script, enganxa aquí l'URL que acaba en /exec.
export const CONFIG = {
  api: 'https://script.google.com/macros/s/AKfycby5QoENpbZ_dFTWDpHX2mtK-xOCoI7vM8Zw0JLFXLptjspyQYrdPUsQJheTH4nelVAU2g/exec',
  exam: {
    centre: 'Institut FP Sanitària Vall d’Hebron (ISVH)',
    cycle: { ca: 'CFGM Farmàcia i Parafarmàcia', es: 'CFGM Farmacia y Parafarmacia' },
    module: { ca: 'MP0061 Anatomofisiologia i Patologia Bàsiques', es: 'MP0061 Anatomofisiología y Patología Básicas' },
    group: 'FAR 1L',
    ra: 'RA1 · RA2 · RA3 · RA4',
    title: { ca: 'Prova d’avaluació en línia · RA1–RA4', es: 'Prueba de evaluación en línea · RA1–RA4' },
    date: '', // buit = data del dia
    minutes: 25,
  },
  author: { name: 'Rubén Vallejo Sáez', school: 'ISVH', email: 'ruben.vallejo@isvh.cat' },
  beatSeconds: 30,
  emailDomain: 'isvh.cat',
};

// Només en proves locals (localhost) es pot indicar un altre servidor amb ?api=/exec
try {
  const q = new URLSearchParams(location.search).get('api');
  if (q && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) CONFIG.api = q;
} catch { /* sense finestra */ }
