// v105 (roadmap P0-3): every ball the app suggests has a lane line (verified specs, modelled cover); nothing is guessed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { balls, BAGS, modelOK, specOK, coverKind, exampleSets, fitBalls } from '../../js/data.js';

const OILS = ['light', 'medium', 'heavy'], byId = id => balls.find(b => b.id === id);
const src = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('modelOK means verified numeric specs and a modelled cover', () => {
  for (const b of balls.filter(modelOK)) {
    assert.ok(Number.isFinite(b.rg) && Number.isFinite(b.diff), `${b.id} has numeric rg/diff`);
    assert.ok(['Solid', 'Pearl', 'Hybrid', 'Urethane'].includes(coverKind(b)), `${b.id} cover is modelled`);
    assert.notEqual(b.specStatus, 'unverified', `${b.id} is not marked unverified`);
  }
});
test('Insights example sets: only balls with a lane line; unverified and plastic rows are left out', () => {
  const sets = exampleSets();
  assert.ok(sets.length >= 2);
  const ids = sets.flatMap(s => s.rows.map(([b]) => b.id));
  for (const id of ids) assert.ok(modelOK(byId(id)), `${id} has a lane line`);
  assert.ok(!ids.includes('hy-road-pearl'), 'Hy-Road Pearl has no verified specs in the repo data, so it is not suggested');
  assert.ok(!ids.includes('ice-storm'), 'a plastic spare has no hook model, so it is not a lane link');
  assert.equal(sets[0].rows[0][0].id, 'rattler-big-bite', 'the top recommendation is the verified benchmark');
  assert.ok(sets.every(s => !/\d-ball/.test(s.title)), 'titles do not claim a ball count that no longer holds');
  assert.ok(sets.some(s => s.spare), 'a dropped spare is flagged as text, not a link');
});
test('exampleSets: an unverified ball is dropped, a verified one kept (synthetic catalogue)', () => {
  const cat = [{ id: 'a', name: 'A', cover: 'Solid Reactive', rg: 2.5, diff: 0.05, oil: ['medium'] }, { id: 'u', name: 'U', cover: '', rg: null, diff: null, oil: [] }];
  const s = exampleSets([['Set', [['a', 'Benchmark'], ['u', 'Cleaner pearl']]]], cat);
  assert.deepEqual(s[0].rows.map(([b]) => b.id), ['a']);
  assert.deepEqual(exampleSets([['Only unverified', [['u', 'x']]]], cat), [], 'a set with nothing verified disappears');
});
test('a set cut to one ball reads as a sentence', () => {
  const byTitle = Object.fromEntries(exampleSets().map(s => [s.title, s.note]));
  assert.equal(byTitle['House league'], 'Start with Rattler Big Bite; add your own spare.');
  assert.equal(byTitle['Tournament bag'], null); assert.equal(byTitle['Tighter lanes'], null);
});
test('Arsenal Fits row: every oil returns only balls with a lane line', () => {
  for (const oil of OILS) { const f = fitBalls(oil); assert.ok(f.length >= 3, `${oil}: enough fits`); for (const b of f) assert.ok(modelOK(b) && specOK(b), `${oil}: ${b.id}`); }
  assert.ok(!OILS.flatMap(o => fitBalls(o, null, balls, 99)).some(b => b.id === 'ice-storm'));
});
test('no suggestion source can name an unverified ball: sources use the filtered helpers, and every BAGS id resolves', () => {
  assert.match(src('js/screens/insights.js'), /exampleSets\(\)/); assert.doesNotMatch(src('js/screens/insights.js'), /BAGS\.map/);
  assert.match(src('js/screens/arsenal.js'), /fitBalls\(/);
  const lane = src('js/screens/lane.js'); assert.match(lane, /id:'laneMissingPick'/); assert.match(lane, /quickBalls\(60\)\.filter\(modelOK\)/);
  assert.match(lane, /Try \$\{nm\}/); assert.match(lane, /!c \|\| !modelOK\(c\)/, 'Try <ball> already skips balls with no lane line');
  for (const [, l] of BAGS) for (const [id] of l) assert.ok(byId(id), `${id} exists`);
});
