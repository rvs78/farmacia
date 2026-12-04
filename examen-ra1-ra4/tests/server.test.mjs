// Proves de la lògica del servidor (Code.gs) amb el simulador. Executa: node tests/server.test.mjs
import { makeGas } from './gas.mjs';
import { QUESTIONS } from '../js/questions.js';

let n = 0, fail = 0;
const ok = (c, m) => { n++; if (!c) { fail++; console.log('✗', m); } };


{ // preguntes i clau coincideixen
  const g = makeGas();
  console.log(g.real ? 'clau real (Clave.gs)' : 'clau falsa de proves (no hi ha Clave.gs)');
  const key = g.ctx.key_();
  ok(key.length === 15 && QUESTIONS.length === 15, '15 preguntes i 15 claus');
  ok(QUESTIONS.every(q => key.some(k => k.id === q.id && q.options.some(o => o.id === k.answer))), 'cada clau apunta a una opció existent');
  ok(key.filter(k => k.level === 'M').length === 9 && key.filter(k => k.level === 'A').length === 6, '9 de nivell mitjà i 6 d\'alt');
  ok(QUESTIONS.every(q => q.text.ca && q.text.es && q.options.length === 4 && q.options.every(o => o.ca && o.es)), 'tot en català i castellà');
  ok(QUESTIONS.every(q => key.find(k => k.id === q.id).level === q.level && key.find(k => k.id === q.id).ra === q.ra), 'nivell i RA iguals a pàgina i servidor');
}
{ // flux complet
  const g = makeGas();
  const base = { action: 'start', name: 'Anna', surname: 'Puig Soler', email: 'anna.puig@isvh.cat', lang: 'ca', code: 'ribosoma', sid: 'S1' };
  ok(g.post(base).error === 'closed', 'tancat: no es pot començar');
  g.setCfg('abierto', 'SI');
  ok(g.post({ ...base, email: 'anna@gmail.com' }).error === 'email', 'només @isvh.cat');
  ok(g.post({ ...base, code: 'X' }).error === 'code', 'codi del dia');
  ok(g.post({ ...base, surname: '' }).error === 'name', 'cal nom i cognoms');
  const s = g.post(base);
  ok(s.maxExits === 2, 'límit de 2 sortides');
  ok(s.ok && s.token && s.deadline - s.now > 24.9 * 60000 && s.deadline - s.now <= 25 * 60000 + 50, '25 minuts');
  const again = g.post(base);
  ok(again.ok && again.token === s.token && again.resumed, 'reprendre des del mateix equip');
  ok(g.post({ ...base, sid: 'ALTRE' }).error === 'busy', 'un altre equip no pot agafar l\'examen');
  const beat = g.post({ action: 'beat', token: s.token, answers: { q01: 'b' }, incidents: [{ type: 'tab', exit: 1, t: Date.now(), ms: 3000 }] });
  ok(beat.ok && beat.deadline === s.deadline, 'batec');
  const live = g.sheets.get('En curso').rows[1];
  ok(live[7] === 1 && live[8] === 1, 'el batec anota respostes i sortides');
  const KEY = g.key();
  const answers = { ...KEY, q02: g.wrong('q02'), q05: g.wrong('q05') }; delete answers.q15; // 12 encerts de 15
  const sub = g.post({ action: 'submit', token: s.token, answers, incidents: [], reason: 'manual', a11y: 'lletra gran' });
  ok(sub.ok && sub.grade === undefined && sub.correct === undefined, 'l\'enviament no retorna la nota');
  const res = g.sheets.get('Resultados').rows;
  ok(res.length === 2 && res[1][7] === 12 && res[1][9] === 8, 'nota 12/15 → 8');
  ok(res[1][10] === '3/4' && res[1][11] === '3/4' && res[1][12] === '4/4' && res[1][13] === '2/3', 'encerts per RA');
  ok(res[1][14] === '7/9' && res[1][15] === '5/6', 'encerts per nivell');
  ok(res[0].slice(20).join() === Object.keys(KEY).join() && res[1][20] === KEY.q01 && res[1][34] === '', 'resposta de cada pregunta');
  ok(g.post({ action: 'submit', token: s.token, answers: KEY }).already, 'segon enviament ignorat');
  ok(g.sheets.get('Resultados').rows.length === 2, 'una sola fila per alumne');
  ok(g.post(base).error === 'done', 'no es pot tornar a començar');
}
{ // NESE i temps
  const g = makeGas(); g.setCfg('abierto', 'SI');
  g.sheets.get('NESE').appendRow(['pau.roca@isvh.cat', 8]);
  const s = g.post({ action: 'start', name: 'Pau', surname: 'Roca', email: 'Pau.Roca@isvh.cat', lang: 'es', code: 'RIBOSOMA', sid: 'x' });
  ok(s.extra === 8 && s.deadline - s.now > 32.9 * 60000, 'temps ampliat NESE (+8 min)');
  // enviament fora de termini
  g.sheets.get('En curso').rows[1][5] = new Date(Date.now() - 10 * 60000);
  g.post({ action: 'submit', token: s.token, answers: {}, reason: 'time' });
  const r = g.sheets.get('Resultados').rows[1];
  ok(r[6] === 'tiempo agotado (fuera de plazo)' && r[9] === 0, 'marca fora de termini; en blanc = 0');
  ok(r[3] === 'es', 'idioma');
}
{ // reprendre quan el professor ja ha tancat
  const g = makeGas(); g.setCfg('abierto', 'SI');
  const b = { action: 'start', name: 'Nil', surname: 'Gil', email: 'nil.gil@isvh.cat', code: 'RIBOSOMA', sid: 'q' };
  const s = g.post(b); g.setCfg('abierto', 'NO');
  ok(g.post(b).token === s.token, 'qui ja havia començat pot reprendre amb l\'examen tancat');
  ok(g.post({ ...b, email: 'nou@isvh.cat' }).error === 'closed', 'ningú nou amb l\'examen tancat');
}
console.log(`${n - fail}/${n} proves del servidor correctes`);
process.exit(fail ? 1 : 0);
