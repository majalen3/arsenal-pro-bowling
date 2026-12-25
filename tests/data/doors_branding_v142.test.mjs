import test from 'node:test';
import assert from 'node:assert/strict';
import { isWraithMode, toggleWraithPrefs } from '../../js/cc/wake.js';
import { isSplit } from '../../js/data/scoring.js';
import { project } from '../../js/data/project.js';
import { mkEvent } from '../../js/data/events.js';
import { seedEvents, isExampleSession } from '../../js/data/seed.js';
import { bowlerCard, sessionsOf } from '../../js/cc/card.js';
if (!globalThis.location) globalThis.location = { search: '' };
if (!globalThis.localStorage) { const m = new Map(); globalThis.localStorage = { getItem: k => m.has(k) ? m.get(k) : null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k), clear: () => m.clear(), key: i => [...m.keys()][i] ?? null, get length() { return m.size; } }; }
const { handOfProfile, needsAsk } = await import('../../js/cc/hand.js');

test('v142 Wraith Mode: one tap on saves prior theme and enables wraith dark; one tap off restores prior theme', () => {
  const fresh = { brand: 'heritage', theme: 'light' };
  assert.equal(isWraithMode(fresh), false);
  const on = toggleWraithPrefs(fresh);
  assert.equal(isWraithMode(on), true);
  assert.equal(on.brand, 'wraith');
  assert.equal(on.theme, 'dark');
  assert.deepEqual(on.wraithPrev, { brand: 'heritage', theme: 'light' });

  const off = toggleWraithPrefs(on);
  assert.equal(isWraithMode(off), false);
  assert.equal(off.brand, 'heritage');
  assert.equal(off.theme, 'light');
  assert.equal(off.wraithPrev, null);
});

test('v142 Wraith Mode: toggling off from wraith dark without saved wraithPrev cleanly exits to heritage light', () => {
  const direct = { brand: 'wraith', theme: 'dark' };
  assert.equal(isWraithMode(direct), true);
  const off = toggleWraithPrefs(direct);
  assert.equal(isWraithMode(off), false);
  assert.equal(off.brand, 'heritage');
  assert.equal(off.theme, 'light');

  const custom = toggleWraithPrefs({ brand: 'pine', theme: 'dark' });
  assert.equal(isWraithMode(custom), true);
  const restored = toggleWraithPrefs(custom);
  assert.equal(restored.brand, 'pine');
  assert.equal(restored.theme, 'dark');
});

test('v142 Splits: contiguous connected pin leaves (6-7-8-9-10, 4-7-8-9-10, 3-6-9-10, 2-4-7-8, 4-5-7-8) are NOT splits', () => {
  for (const leaf of [[6,7,8,9,10], [4,7,8,9,10], [3,6,9,10], [2,4,7,8], [4,5,7,8], [9,10], [8,9,10], [3,4]]) {
    assert.equal(isSplit(leaf), false, `expected ${leaf.join('-')} NOT to be a split`);
  }
  for (const sp of [[1,2,4,10], [1,3,6,7], [7,10], [4,6], [2,7], [3,10], [4,7,10], [6,7,10], [5,7], [5,10], [4,9], [6,8], [7,9], [8,10]]) {
    assert.equal(isSplit(sp), true, `expected ${sp.join('-')} to be a split`);
  }
});

test('v142 Example sessions (including in-progress 1-ball nights and example-ball nights) are badged and excluded from Bowler Card trend', () => {
  const evs = [
    ...seedEvents({ now: 100 }),
    // Real owned ball + completed 1-game session (33.3% strike rate: 3 strikes on 9? Let's do 3 strikes + 7 open frames = 30%)
    mkEvent('ownedBall.created', 'own-real', { catalogId: 'hy-road', name: 'My Hy-Road', status: 'inBag' }, { ts: 200 }),
    mkEvent('session.created', 's-real', { kind: 'tonight', date: '2026-12-24', ended: true }, { ts: 300 }),
    ...[1,2,3].map(f => mkEvent('shot.logged', 's-real', { sessionId: 's-real', game: 1, frame: f, roll: 1, down: 10, leave: [], ballId: 'own-real' }, { ts: 300 + f })),
    ...[4,5,6,7,8,9,10].flatMap(f => [
      mkEvent('shot.logged', 's-real', { sessionId: 's-real', game: 1, frame: f, roll: 1, down: 8, leave: [7,10], ballId: 'own-real' }, { ts: 310 + f * 2 }),
      mkEvent('shot.logged', 's-real', { sessionId: 's-real', game: 1, frame: f, roll: 2, down: 1, leave: [10], ballId: 'own-real' }, { ts: 311 + f * 2 }),
    ]),
    // In-progress 1-ball example night (explicit example provenance)
    mkEvent('session.created', 's-ex-prog1', { kind: 'tonight', date: '2026-12-09', ended: false, example: true }, { ts: 400, prov: { kind: 'user', ref: 'example' } }),
    mkEvent('shot.logged', 's-ex-prog1', { sessionId: 's-ex-prog1', game: 1, frame: 1, roll: 1, down: 10, leave: [], ballId: 'ex-bigfoot-hybrid' }, { ts: 401, prov: { kind: 'user', ref: 'example' } }),
    // In-progress 1-ball night thrown with an example arsenal ball (no example flag on session/shot)
    mkEvent('session.created', 's-ex-prog2', { kind: 'tonight', date: '2026-12-22', ended: false, ballId: 'ex-bigfoot-hybrid' }, { ts: 500 }),
    mkEvent('shot.logged', 's-ex-prog2', { sessionId: 's-ex-prog2', game: 1, frame: 1, roll: 1, down: 10, leave: [], ballId: 'ex-bigfoot-hybrid' }, { ts: 501 }),
    // In-progress 1-ball real night (abandoned after 1 strike)
    mkEvent('session.created', 's-real-prog', { kind: 'tonight', date: '2026-12-23', ended: false, ballId: 'own-real' }, { ts: 600 }),
    mkEvent('shot.logged', 's-real-prog', { sessionId: 's-real-prog', game: 1, frame: 1, roll: 1, down: 10, leave: [], ballId: 'own-real' }, { ts: 601 }),
  ];
  const P = project(evs);
  assert.equal(isExampleSession(P, 's-ex-prog1'), true);
  assert.equal(isExampleSession(P, 's-ex-prog2'), true);
  assert.equal(isExampleSession(P, 's-real'), false);

  const allWithEx = sessionsOf(P, { includeExample: true });
  assert.equal(allWithEx.find(x => x.id === 's-ex-prog1')?.example, true);
  assert.equal(allWithEx.find(x => x.id === 's-ex-prog2')?.example, true);

  const card = bowlerCard(P);
  assert.equal(card.games, 1);
  assert.equal(card.trend.length, 1, 'trend must exclude both example sessions and incomplete 1-ball sessions');
  assert.equal(card.trend[0].date, '2026-12-24');
  assert.equal(card.trend[0].v, 30);
});

test('v142 Handedness: fresh profile has no preselected hand', () => {
  assert.equal(handOfProfile(null), null);
  assert.equal(handOfProfile({}), null);
  assert.equal(handOfProfile({ hand: 'right', handSource: 'default' }), null);
  assert.equal(needsAsk(null, {}), true);
});
