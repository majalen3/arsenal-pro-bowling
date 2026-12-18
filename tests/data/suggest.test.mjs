// v98: "Try <ball>" on the Strike line. Read-only engine comparison; picks a clearly better ball, stays silent on small margins,
// ignores balls that are not Ready, and never touches S.
import test from 'node:test';
import assert from 'node:assert/strict';
import { balls } from '../../js/data.js';
import { S, analyze } from '../../js/engine.js';
import { betterBall, rate, rateNear, readyIds, MIN_HOLD, MIN_GAIN, cached, clearCache } from '../../js/cc/suggest.js';

const ball = id => balls.find(b => b.id === id);
const line = { release: 12, aim: -4 }, base = { speed: 16, rev: 250 };
const cand = id => ({ id: 'own-' + id, cat: ball(id) });

test('picks the better ball: the ball on the lane misses the pocket, another strikes and holds', () => {
  const cur = rate(ball('ice-storm'), line, base);
  assert.equal(cur.strike, false);
  const r = betterBall({ current: { cat: ball('ice-storm'), line }, candidates: [cand('super-nova'), cand('rattler-big-bite'), cand('ordnance-c4')], base });
  assert.ok(r, 'a better ball is found');
  assert.ok(r.hold >= MIN_HOLD);
  assert.equal(r.id, 'own-ordnance-c4');   // holds 6 of 6 small misses on its best nearby line; Rattler Big Bite holds 5
});

test('stays silent when the margin is small: both strike and the gain is under MIN_GAIN', () => {
  const a = rate(ball('rattler-big-bite'), line, base), b = rate(ball('ordnance-c4'), line, base);
  const bn = rateNear(ball('ordnance-c4'), line, base);
  assert.ok(a.strike && b.strike && Math.abs(bn.hold - a.hold) < MIN_GAIN, 'fixture: two strikes within the margin');
  assert.equal(betterBall({ current: { cat: ball('ordnance-c4'), line }, candidates: [cand('rattler-big-bite')], base }), null);
  assert.equal(betterBall({ current: { cat: ball('rattler-big-bite'), line }, candidates: [cand('ordnance-c4')], base }), null);
});

test('stays silent when no other ball strikes, and when the only candidate is the ball on the lane', () => {
  assert.equal(betterBall({ current: { cat: ball('rattler-big-bite'), line }, candidates: [cand('hy-road-pearl'), cand('ice-storm')], base }), null);
  const far = { release: 25, aim: 3 };   // no ball strikes anywhere near this stand
  assert.equal(betterBall({ current: { cat: ball('rattler-big-bite'), line: far }, candidates: [cand('ordnance-c4'), cand('deadly-rattler')], base }), null);
  assert.equal(betterBall({ current: { cat: ball('ice-storm'), line }, candidates: [{ id: 'own-ice-storm', cat: ball('ice-storm') }], base }), null);
});

test('a bigger gain does suggest: a ball that holds MIN_GAIN more small misses beats one that strikes', () => {
  const weak = rate(ball('deadly-rattler'), line, base), strong = rateNear(ball('ordnance-c4'), line, base);
  assert.ok(weak.strike && strong.hold >= weak.hold + MIN_GAIN, 'fixture');
  const r = betterBall({ current: { cat: ball('deadly-rattler'), line }, candidates: [cand('ordnance-c4')], base });
  assert.equal(r.id, 'own-ordnance-c4'); assert.ok(r.nowStrike && r.hold >= r.now + MIN_GAIN);
});

test('ignores Maintenance, retired and removed balls; a missing status or the old benched counts as Ready', () => {
  const owned = {
    'own-a': { status: 'inBag' }, 'own-b': { status: 'benched' }, 'own-c': { status: 'proShop' }, 'own-d': { status: 'retired' },
    'own-e': { status: 'inBag', removed: true }, 'own-f': {}, 'own-me': { status: 'inBag' },
  };
  assert.deepEqual(readyIds(owned, 'own-me'), ['own-a', 'own-b', 'own-f']);
  assert.deepEqual(readyIds(null, 'x'), []);
});

test('read-only: the engine settings object is unchanged and results are cached per conditions', () => {
  const before = JSON.stringify(S);
  betterBall({ current: { cat: ball('ice-storm'), line }, candidates: [cand('rattler-big-bite')], base });
  assert.equal(JSON.stringify(S), before);
  clearCache(); let n = 0; const f = () => ++n;
  assert.equal(cached('k', f), 1); assert.equal(cached('k', f), 1); assert.equal(cached('k2', f), 2);
});

test('uses a counted engine: bounded work: a few hundred analyze calls for the whole bag', () => {
  let calls = 0; const eng = (c, o) => { calls++; return analyze(c, o); };
  betterBall({ current: { cat: ball('ice-storm'), line }, candidates: [cand('rattler-big-bite'), cand('super-nova')], base, eng });
  assert.ok(calls < 1500, `calls ${calls}`);
});
