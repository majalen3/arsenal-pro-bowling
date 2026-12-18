// Alpha test fixes (v85, docs/DECISIONS.md 2026-11-29). Regression tests for each bug in alpha-test/ALPHA_REPORT.md. No network.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createAccount, WAKING, waking } from '../../js/data/account.js';
import { mockApi } from './mock_api.mjs';
const BASE = 'https://api.test';
const mem = () => { const m = {}; return { m, getItem: k => k in m ? m[k] : null, setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; } }; };

test('fix 1: delete account with a wrong password (real API: 401) keeps the session and allows a retry', async () => {
  const api = mockApi(), acct = createAccount({ base: BASE, storage: mem(), fetchFn: api.fetchFn });
  assert.equal((await acct.signup('x@example.com', 'password-1')).ok, true);
  const no = await acct.remove('wrong-pass');
  assert.equal(no.ok, false); assert.equal(no.wrongPassword, true); assert.match(no.error, /Wrong password/);
  assert.ok(acct.session(), 'still signed in after a wrong password');
  const again = await acct.remove('wrong-again'); assert.equal(again.wrongPassword, true); assert.ok(acct.session());
  const yes = await acct.remove('password-1'); assert.equal(yes.ok, true); assert.equal(acct.session(), null);
});
test('fix 1: a 401 on delete from an expired session still ends that session (no false "wrong password")', async () => {
  const api = mockApi(), acct = createAccount({ base: BASE, storage: mem(), fetchFn: api.fetchFn });
  await acct.signup('x@example.com', 'password-1');
  for (const t in api.tokens) delete api.tokens[t];   // server revoked every session
  const r = await acct.remove('password-1');
  assert.equal(r.ok, false); assert.notEqual(r.wrongPassword, true); assert.equal(r.signedOut, true); assert.equal(acct.session(), null);
});
test('fix 2: sign-in tells a cold start (5xx / timeout) apart from bad credentials', async () => {
  const api = mockApi(), acct = createAccount({ base: BASE, storage: mem(), fetchFn: api.fetchFn });
  await acct.signup('x@example.com', 'password-1'); await acct.logout();
  for (const st of [502, 503, 500]) { api.faults.push({ status: st, json: {} }); const r = await acct.login('x@example.com', 'password-1');
    assert.equal(r.ok, false); assert.equal(r.waking, true, 'status ' + st); assert.equal(r.error, WAKING); assert.doesNotMatch(r.error, /wrong/i); }
  api.faults.push({ status: 503, json: { error: 'Service Unavailable' } }); assert.equal((await acct.login('x@example.com', 'password-1')).error, WAKING, 'a 503 body never reads as a credential error');
  const bad = await acct.login('x@example.com', 'nope-nope'); assert.equal(bad.ok, false); assert.notEqual(bad.waking, true); assert.match(bad.error, /wrong/);
  assert.equal((await acct.login('x@example.com', 'password-1')).ok, true, 'retry after waking works');
});
test('fix 2: a timeout / unreachable server is "waking", being offline is not', async () => {
  const hang = () => Promise.reject(Object.assign(new Error('aborted'), { name: 'AbortError' }));
  const acct = createAccount({ base: BASE, storage: mem(), fetchFn: hang });
  const r = await acct.login('x@example.com', 'password-1'); assert.equal(r.waking, true); assert.equal(r.error, WAKING);
  const s = await acct.signup('x@example.com', 'password-1'); assert.equal(s.waking, true);
  const v = await acct.recover('x@example.com', 'RK', 'password-2'); assert.equal(v.waking, true);
  assert.equal(waking({ status: 0, offline: true }), false); assert.equal(waking({ status: 401 }), false); assert.equal(waking({ status: 429 }), false);
});

import { project } from '../../js/data/project.js';
import { mkEvent } from '../../js/data/events.js';
const E = (type, id, data, ts, dev = 'A') => mkEvent(type, id, data, { ts, deviceId: dev });
test('fix 3: deleting a ball is a synced tombstone: gone from the arsenal and every bag, history name kept, Undo restores', () => {
  const base = [E('ownedBall.created', 'own-a', { catalogId: 'phaze-ii', name: 'Phaze II', status: 'inBag' }, 1),
    E('ownedBall.created', 'own-b', { catalogId: 'ice-storm', name: 'Ice Storm', status: 'inBag' }, 2),
    E('bag.saved', 'bag-1', { slots: [{ owned: 'own-a', locked: true }, { owned: 'own-b', locked: false }], spare: 'own-a', format: 'league3' }, 3)];
  const del = E('ownedBall.edited', 'own-a', { fields: { deleted: true } }, 4);
  const P = project(base.concat([del]));
  assert.deepEqual(Object.keys(P.owned), ['own-b']); assert.equal(P.ownedDeleted['own-a'].name, 'Phaze II');
  assert.deepEqual(P.bags['bag-1'].slots.map(s => s.owned), ['own-b']); assert.equal(P.bags['bag-1'].spare, null);
  const U = project(base.concat([del, E('ownedBall.edited', 'own-a', { fields: { deleted: false } }, 5)]));
  assert.deepEqual(Object.keys(U.owned).sort(), ['own-a', 'own-b'], 'Undo brings it back');
  assert.deepEqual(U.bags['bag-1'].slots.map(s => s.owned), ['own-a', 'own-b'], 'and back into its bag'); assert.equal(U.bags['bag-1'].spare, 'own-a');
  // another device's older edit does not resurrect it (per-field LWW on `deleted`)
  const L = project(base.concat([del, E('ownedBall.edited', 'own-a', { fields: { name: 'Phaze 2' } }, 4.5, 'B')]));
  assert.equal(L.owned['own-a'], undefined); assert.equal(L.ownedDeleted['own-a'].name, 'Phaze 2');
});

import { sessionsOf } from '../../js/cc/card.js';
import { derived } from '../../js/cc/ux.js';
test('fix 5: log book dates use the bowler\'s local day, not UTC', () => {
  const tz = process.env.TZ; process.env.TZ = 'America/Chicago';
  try {
    const ts = Date.parse('2026-11-28T03:30:00Z');   // 9:30 pm CST on Fri Nov 27
    const P = { shots: [], scores: [{ sessionId: 's1', score: 180, ts }], aggregates: [], sessions: { s1: { id: 's1', ts } } };
    assert.equal(sessionsOf(P)[0].date, '2026-11-27');
    assert.equal(derived({ sessions: { s1: { id: 's1', ts } } }).nights, 1);
    const two = derived({ sessions: { a: { id: 'a', ts }, b: { id: 'b', ts: Date.parse('2026-11-27T20:00:00Z') } } });
    assert.equal(two.nights, 1, 'two sessions on the same local evening are one night');
  } finally { if (tz == null) delete process.env.TZ; else process.env.TZ = tz; }
});

import * as BE from '../../js/cc/bagedit.js';
import { advise } from '../../js/cc/advisor.js';
import { isSpareBall } from '../../js/cc/bag.js';
const own = (id, catalogId, status, name) => ({ id, catalogId, status, name });
test('fix 7: Shake it up packs Ready balls, never Maintenance or retired ones', () => {
  const P = { owned: { r1: own('r1', 'rattler-big-bite', 'inBag', 'Big Bite'), r2: own('r2', 'phaze-ii', 'inBag', 'Phaze II'),
    h1: own('h1', 'hy-road-pearl', 'proShop', 'Hy-Road'), h2: own('h2', 'ice-storm', 'retired', 'Ice Storm') }, bags: {}, shots: [], games: [], scores: [], aggregates: [] };
  let seed = 7; const rand = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 20; i++) { const r = BE.shakeUp(P, { slots: [{ owned: 'h1' }, { owned: 'h2' }] }, 2, rand);
    assert.deepEqual(r.ids.slice().sort(), ['r1', 'r2'], 'both Ready balls, no Maintenance or retired ball'); }
});
test('fix 7: a plastic / polyester ball is the spare, never "If it hooks early"', () => {
  assert.equal(isSpareBall({ name: 'Ice Storm' }, { cover: 'Polyester' }), true); assert.equal(isSpareBall({ name: 'My Spare Plastic' }), true);
  assert.equal(isSpareBall({ name: 'Phaze II' }, { cover: 'Solid Reactive' }), false);
  const P = { owned: { a: own('a', 'rattler-big-bite', 'inBag', 'Big Bite'), b: own('b', 'phaze-ii', 'inBag', 'Phaze II'), c: own('c', 'ice-storm', 'inBag', 'Ice Storm') }, bags: {}, shots: [], games: [], scores: [], aggregates: [], sessions: {} };
  for (const fixed of [null, { slots: ['a', 'b', 'c'], spare: null }]) {
    const r = advise(P, { event: 'league', bring: 3, fixed });
    const ice = r.rows.find(x => x.ownedId === 'c'); assert.ok(ice, 'Ice Storm is in the bag'); assert.equal(ice.role, 'spare', 'as the spare (' + JSON.stringify(fixed) + ')');
    assert.ok(!r.rows.some(x => x.ownedId === 'c' && /hooks early/i.test(x.label || '')));
    assert.ok(!(r.plan || []).some(x => /Ice Storm/.test(x.name)), 'not in the A -> B -> C plan');
  }
});

import { balls } from '../../js/data.js';
test('fix 8: the shipped catalog has no personal notes, and unverified specs stay TBD (never invented)', () => {
  for (const b of balls) for (const k of ['rec', 'when', 'whenNot', 'motion', 'role', 'note']) {
    const t = String(b[k] || '');
    assert.doesNotMatch(t, /\b(YOUR|MY|PRIMARY)\b/, `${b.id}.${k}: "${t}"`); assert.doesNotMatch(t, /\byour (primary|transition|angle) ball\b|next to the Nova|from the Bigfoot/i, `${b.id}.${k}: "${t}"`);
  }
  const u = balls.filter(b => b.specStatus === 'unverified'); assert.ok(u.length >= 1);
  for (const b of u) { assert.equal(b.rg, undefined, b.id + ' rg'); assert.equal(b.diff, undefined, b.id + ' diff'); assert.equal(b.cover, '', b.id + ' cover'); }
});
