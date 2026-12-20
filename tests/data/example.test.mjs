// De-brand 2026-10-31: the app's one-tap demo data is a clearly labelled Example, not a real bowler's arsenal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { seedEvents, EXAMPLE_ID, EXAMPLE_LABEL, EXAMPLE_BALLS } from '../../js/data/seed.js';
import { project } from '../../js/data/project.js';
import { chip } from '../../js/data/schema.js';
import { balls } from '../../js/data.js';
test('example arsenal: labelled example, catalog balls only, no bowler numbers, one undoable import', () => {
  const ev = seedEvents({ now: 1000 }), P = project(ev), ids = new Set(balls.map(b => b.id));
  assert.match(EXAMPLE_LABEL, /^Example/); assert.match(EXAMPLE_LABEL, /not a real bowler/);
  assert.ok(ev.every(e => e.prov.ref === 'example' && e.importId === EXAMPLE_ID));
  assert.equal(ev.filter(e => e.type === 'bowler.edited').length, 0, 'no hand / speed / revs / PAP');
  assert.equal(Object.keys(P.owned).length, EXAMPLE_BALLS.length);
  assert.ok(Object.values(P.owned).every(o => ids.has(o.catalogId)), 'every example ball is a catalog ball with sourced specs');
  assert.ok(Object.values(P.bags).every(b => /^Example /.test(b.name)));
  assert.match(JSON.stringify(chip({ kind: 'user', ref: 'example' })), /example \(not yours\)/);
  assert.equal(Object.keys(project([...ev, voidImport(EXAMPLE_ID, { ts: 9999 })]).owned).length, 0);
});

// v135 (owner brief #2): presentation-only "Example" badge reads existing provenance.
import { isExampleOwned, exampleBagIds, isExampleNight } from '../../js/data/seed.js';
import { mkEvent, voidImport } from '../../js/data/events.js';
test('v135 example badge: owned balls are example only by their stored provenance', () => {
  const P = project(seedEvents({ now: 1000 }));
  assert.ok(Object.values(P.owned).every(isExampleOwned));
  assert.equal(isExampleOwned({ id: 'own-1', prov: { kind: 'user' }, importId: null }), false);
  assert.equal(isExampleOwned({ id: 'own-2', importId: 'imp-csv-123' }), false);
  assert.equal(isExampleOwned({ id: 'own-3', importId: 'example-arsenal-2' }), true);
  assert.equal(isExampleOwned({ id: 'own-4', importId: 'seed-owner-2026-10-23' }), true);
  assert.equal(isExampleOwned(null), false);
});
test('v135 example badge: a bag is example only when the event that created it is example, even after later edits', () => {
  const ev = seedEvents({ now: 1000 });
  const edit = mkEvent('bag.saved', 'ex-bag-league', { name: 'Example league 3', slots: [{ owned: 'ex-bigfoot-hybrid', locked: false }], spare: null }, { ts: 2000, prov: { kind: 'user' } });
  const mine = mkEvent('bag.saved', 'bag-tonight', { name: 'Tonight', slots: [], spare: null }, { ts: 3000, prov: { kind: 'user' } });
  const ids = exampleBagIds([...ev, edit, mine]);
  assert.deepEqual([...ids].sort(), ['ex-bag-league', 'ex-bag-tournament']);
  assert.equal(ids.has('bag-tonight'), false);
  // a user bag that later reuses no example origin stays unbadged; removed example import leaves nothing
  assert.equal(exampleBagIds([...ev, edit, voidImport(EXAMPLE_ID, { ts: 4000 })]).size, 0);
  assert.equal(exampleBagIds([]).size, 0);
});
test('v135 example badge: nights are example only if every creating event is example (the example seeds none)', () => {
  const ev = seedEvents({ now: 1000 });
  assert.equal(Object.keys(project(ev).sessions).length, 0);
  assert.equal(isExampleNight(ev, 'night-1'), false);
  const real = mkEvent('session.created', 'night-1', { date: '2026-12-19' }, { ts: 5000, prov: { kind: 'user' } });
  assert.equal(isExampleNight([...ev, real], 'night-1'), false);
  const ex = mkEvent('session.created', 'night-x', { date: '2026-12-19' }, { ts: 5000, prov: { kind: 'user', ref: 'example' }, importId: EXAMPLE_ID });
  assert.equal(isExampleNight([...ev, ex], 'night-x'), true);
});

import { bagHasExample, isExampleSession } from '../../js/data/seed.js';
test('v137 Brief A: bag Example badge follows present contents and clears when last example ball leaves', () => {
  const ev = seedEvents({ now: 1000 });
  const real1 = mkEvent('ownedBall.created', 'own-real-1', { catalogId: 'hy-road', name: 'Storm Hy-Road', status: 'inBag' }, { ts: 2000, prov: { kind: 'user' } });
  const real2 = mkEvent('ownedBall.created', 'own-real-2', { catalogId: 'ice-storm', name: 'Storm Ice Storm', status: 'inBag' }, { ts: 2001, prov: { kind: 'user' } });
  // Example bag starts with example balls -> badge shows
  const P0 = project([...ev, real1, real2]);
  assert.equal(bagHasExample(P0, P0.bags['ex-bag-league']), true);
  // Swap out all example balls for real balls -> badge MUST clear
  const swapped = mkEvent('bag.saved', 'ex-bag-league', { name: 'League 3', format: 'league3', slots: [{ owned: 'own-real-1', locked: false }, { owned: 'own-real-2', locked: false }], spare: 'own-real-2' }, { ts: 3000, prov: { kind: 'user' } });
  const P1 = project([...ev, real1, real2, swapped]);
  assert.equal(bagHasExample(P1, P1.bags['ex-bag-league']), false);
  // If one example ball remains as spare, badge still shows
  const oneLeft = mkEvent('bag.saved', 'ex-bag-league', { name: 'League 3', format: 'league3', slots: [{ owned: 'own-real-1', locked: false }], spare: 'ex-ice-storm' }, { ts: 4000, prov: { kind: 'user' } });
  const P2 = project([...ev, real1, real2, oneLeft]);
  assert.equal(bagHasExample(P2, P2.bags['ex-bag-league']), true);
});
test('v137 Brief A: isExampleSession & isExampleNight recognize example nights reliably and ignore voided events', () => {
  const EX = { kind: 'user', ref: 'example', importId: EXAMPLE_ID };
  const sEx = mkEvent('session.created', 'ex-s1', { date: '2026-12-01' }, { ts: 1000, prov: EX, importId: EXAMPLE_ID });
  const gEx = mkEvent('game.logged', 'ex-s1', { sessionId: 'ex-s1', game: 1, score: 300 }, { ts: 1001, prov: EX, importId: EXAMPLE_ID });
  const sReal = mkEvent('session.created', 'real-s1', { date: '2026-12-19' }, { ts: 2000, prov: { kind: 'user' } });
  const gReal = mkEvent('game.logged', 'real-s1', { sessionId: 'real-s1', game: 1, score: 185, ballId: 'ex-bigfoot-hybrid' }, { ts: 2001, prov: { kind: 'user' } });
  const ev = [sEx, gEx, sReal, gReal];
  const P = project(ev);
  assert.equal(isExampleSession(P, 'ex-s1'), true);
  assert.equal(isExampleNight(ev, 'ex-s1'), true);
  assert.equal(isExampleSession(P, 'real-s1'), false);
  assert.equal(isExampleNight(ev, 'real-s1'), false);
  // Voided example night is no longer flagged
  assert.equal(isExampleNight([...ev, voidImport(EXAMPLE_ID, { ts: 3000 })], 'ex-s1'), false);
});
