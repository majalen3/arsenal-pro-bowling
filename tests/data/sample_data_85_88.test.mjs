// #85 / #88: sample games keep a durable Example classification; real games with the bowler's own ball stay real.
import test from 'node:test';
import assert from 'node:assert/strict';
import { project } from '../../js/data/project.js';
import { mkEvent, voidImport } from '../../js/data/events.js';
import { seedEvents, isExampleSession, EXAMPLE_ID } from '../../js/data/seed.js';
import { bowlerCard, sessionsOf, leaveAnalytics } from '../../js/cc/card.js';

const U = { prov: { kind: 'user' } };
// A finished game: strikes in the given frames, otherwise 8 then miss (leaves the 10 / 2 pins).
function game(sid, ballId, strikes, t0) {
  const out = [mkEvent('session.created', sid, { kind: 'tonight', date: '2026-12-26', ended: true }, { ts: t0, ...U })];
  let t = t0 + 1;
  for (let f = 1; f <= 9; f++) {
    if (strikes.includes(f)) out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: f, roll: 1, down: 10, leave: [], ballId }, { ts: t++, ...U }));
    else {
      out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: f, roll: 1, down: 8, leave: [9, 10], ballId }, { ts: t++, ...U }));
      out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: f, roll: 2, down: 0, leave: [9, 10], ballId }, { ts: t++, ...U }));
    }
  }
  if (strikes.includes(10)) for (let r = 1; r <= 3; r++) out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: 10, roll: r, down: 10, leave: [], ballId }, { ts: t++, ...U }));
  else {
    out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: 10, roll: 1, down: 8, leave: [9, 10], ballId }, { ts: t++, ...U }));
    out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: 10, roll: 2, down: 0, leave: [9, 10], ballId }, { ts: t++, ...U }));
  }
  return out;
}
const ALL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const own = (id, ts) => mkEvent('ownedBall.created', id, { catalogId: 'rattler-big-bite', name: 'Radical Rattler Big Bite', status: 'inBag' }, { ts, ...U });
const scores = P => sessionsOf(P).flatMap(s => s.games.filter(g => g.complete).map(g => g.score));

test('#85 / #88 Case B: undoing the example arsenal never promotes the sample 300 into real stats', () => {
  const evs = [
    ...seedEvents({ now: 1000 }),
    ...game('night-1', 'ex-bigfoot-hybrid', ALL, 2000),
    voidImport(EXAMPLE_ID, { ts: 3000 }),
    own('own-real', 4000),
    ...game('night-2', 'own-real', [1, 4, 7], 5000),
  ];
  const P = project(evs);
  assert.equal(P.games.find(g => g.sessionId === 'night-2').score, 110, 'fixture scores the real game');
  assert.equal(isExampleSession(P, 'night-1'), true, 'sample 300 stays Example after Undo');
  assert.equal(isExampleSession(P, 'night-2'), false);
  assert.deepEqual(scores(P), [110]);
  const card = bowlerCard(P);
  assert.equal(card.games, 1);
  const all = sessionsOf(P, { includeExample: true });
  assert.equal(all.find(s => s.id === 'night-1').example, true, 'Log book keeps the Example badge on the sample 300');
  assert.equal(all.find(s => s.id === 'night-2').example, false);
});

test('#88 Case A: a game credited to the bowler\'s own ball is real while the example arsenal is still loaded', () => {
  const P = project([
    ...seedEvents({ now: 1000 }),
    ...game('night-1', 'ex-bigfoot-hybrid', ALL, 2000),
    own('own-real', 4000),
    ...game('night-2', 'own-real', [1, 4, 7], 5000),
  ]);
  assert.equal(isExampleSession(P, 'night-1'), true);
  assert.equal(isExampleSession(P, 'night-2'), false);
  assert.deepEqual(scores(P), [110]);
  assert.equal(bowlerCard(P).games, 1);
});

test('#88 Case A: example-ball nights stay Example when the bowler owned real balls before loading the example arsenal', () => {
  const P = project([
    own('own-real', 500),
    ...seedEvents({ now: 1000 }),
    ...game('night-1', 'ex-bigfoot-hybrid', [1, 4, 7], 2000),
  ]);
  assert.equal(isExampleSession(P, 'night-1'), true);
});

test('#88 Case C: Bowler Card leave analytics skip example-only games', () => {
  const P = project([...seedEvents({ now: 1000 }), ...game('night-1', 'ex-bigfoot-hybrid', [1, 4, 7], 2000)]);
  assert.equal(isExampleSession(P, 'night-1'), true);
  const L = leaveAnalytics(P, { scope: 'career' });
  assert.equal(L.totalCareerLeaves || 0, 0, 'no leaves from the example game');
  // After Undo the sample game is still excluded from leaves.
  const P2 = project([...seedEvents({ now: 1000 }), ...game('night-1', 'ex-bigfoot-hybrid', [1, 4, 7], 2000), voidImport(EXAMPLE_ID, { ts: 3000 })]);
  assert.equal(leaveAnalytics(P2, { scope: 'career' }).totalCareerLeaves || 0, 0);
});
