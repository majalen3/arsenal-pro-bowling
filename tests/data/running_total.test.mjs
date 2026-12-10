// v112: running totals per frame (existing scoreGame via stateOf) and Log Book in-progress games.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { stateOf } from '../../js/cc/quicklog.js';
import { sessionsOf } from '../../js/cc/card.js';
const t = (down, leave = []) => ({ down, leave, foul: false });
const cums = st => st.frames.map(f => f.cum);

test('strike: pending until the next two balls, then 20', () => {
  assert.deepEqual(cums(stateOf([t(10)])).slice(0, 1), [null]);
  assert.deepEqual(cums(stateOf([t(10), t(9, [9])])).slice(0, 1), [null]);
  assert.deepEqual(cums(stateOf([t(10), t(9, [9]), t(1)])).slice(0, 2), [20, null], 'frame 2 is a spare, pending its next ball');
});
test('spare: pending until the next ball', () => {
  assert.deepEqual(cums(stateOf([t(9, [9]), t(1)])).slice(0, 1), [null]);
  assert.deepEqual(cums(stateOf([t(9, [9]), t(1), t(7, [7, 8, 9])])).slice(0, 1), [17]);
});
test('open frame: scored as soon as both balls are thrown', () => {
  assert.deepEqual(cums(stateOf([t(7, [7, 8, 9]), t(2, [9])])).slice(0, 1), [9]);
});
test('fresh-profile case X, 9/, 7-2 -> 20, 37, 46', () => {
  const st = stateOf([t(10), t(9, [9]), t(1), t(7, [7, 8, 9]), t(2, [9])]);
  assert.deepEqual(cums(st).slice(0, 3), [20, 37, 46]); assert.equal(st.complete, false);
});
test('10th frame and perfect game: 30 per frame to 300', () => {
  const pg = stateOf(Array.from({ length: 12 }, () => t(10)));
  assert.deepEqual(cums(pg), [30, 60, 90, 120, 150, 180, 210, 240, 270, 300]); assert.equal(pg.complete, true);
  const tenth = stateOf(Array.from({ length: 9 }, () => [t(3, [1, 2, 3]), t(4, [5, 6])]).flat().concat([t(10), t(10)]));
  assert.equal(cums(tenth)[9], null, '10th-frame strike bonus pending until the third ball');
});
test('Log Book: an in-progress game is listed with its running total and kept out of the average', () => {
  const sid = 'n1', shots = [t(10), t(9, [9]), t(1), t(7, [7, 8, 9]), t(2, [9])].map((x, i) => Object.assign({ id: 'sh' + i, sessionId: sid, game: 1, frame: [1, 2, 2, 3, 3][i], ts: 100 + i }, x));
  const P = { sessions: { [sid]: { id: sid, kind: 'tonight', date: '2026-12-10' } }, shots, scores: [{ id: 'sc', sessionId: sid, game: 2, score: 180 }], teamShots: [], aggregates: [] };
  const [s] = sessionsOf(P);
  const open = s.games.filter(g => !g.complete);
  assert.equal(open.length, 1);
  assert.equal(open[0].frames.map(f => f.cum).filter(v => v != null).pop(), 46);
  assert.equal(s.stats.games, 1, 'only the finished logged score counts'); assert.equal(s.stats.avg, 180);
  const src = fs.readFileSync(new URL('../../js/screens/sessions.js', import.meta.url), 'utf8');
  assert.match(src, /In progress[\s\S]{0,500}so\\u00a0far/);
});
