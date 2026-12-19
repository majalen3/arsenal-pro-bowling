// v136 (Owner Brief #3): Leave Analytics — golden dataset, min-sample rule, splits, cuts, trend,
// example provenance exclusion, night recap line, empty state, and 1,000-game performance.
import test from 'node:test';
import assert from 'node:assert/strict';
import { project } from '../../js/data/project.js';
import { mkEvent } from '../../js/data/events.js';
import { seedEvents, EXAMPLE_ID } from '../../js/data/seed.js';
import { isSplit } from '../../js/data/scoring.js';
import * as C from '../../js/cc/card.js';

// Helper: build one 10-frame game from a list of 10 frame specs.
// Spec: 'X' | { leave: [pins], made: bool, ballId?: string, split?: bool, foul1?: bool }
function mkGame(sid, gameNo, frames, { ballId = 'ball-a', ts = 10000, prov = { kind: 'user' }, importId = null } = {}) {
  const out = []; let t = ts;
  const o = () => Object.assign({ ts: t++, prov }, importId ? { importId } : {});
  for (let i = 0; i < 10; i++) {
    const f = i + 1, sp = frames[i];
    if (sp === 'X') {
      out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: gameNo, frame: f, roll: 1, down: 10, leave: [], foul: false, split: false, ballId }, o()));
      if (f === 10) {
        out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: gameNo, frame: 10, roll: 2, down: 10, leave: [], foul: false, split: false, ballId }, o()));
        out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: gameNo, frame: 10, roll: 3, down: 10, leave: [], foul: false, split: false, ballId }, o()));
      }
      continue;
    }
    const lv = sp.leave.slice().sort((a, b) => a - b);
    const b1 = sp.ballId || ballId;
    const isSp = sp.split != null ? sp.split : isSplit(lv);
    if (sp.foul1) {
      out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: gameNo, frame: f, roll: 1, down: 0, leave: [1,2,3,4,5,6,7,8,9,10], foul: true, split: false, ballId: b1 }, o()));
      out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: gameNo, frame: f, roll: 2, down: 9, leave: [10], foul: false, split: false, ballId: b1 }, o()));
      continue;
    }
    out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: gameNo, frame: f, roll: 1, down: 10 - lv.length, leave: lv, foul: false, split: isSp, ballId: b1 }, o()));
    const down2 = sp.made ? lv.length : Math.max(0, lv.length - 1);
    const leave2 = sp.made ? [] : [lv[lv.length - 1]];
    out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: gameNo, frame: f, roll: 2, down: down2, leave: leave2, foul: false, split: false, ballId: b1 }, o()));
    if (f === 10 && sp.made) {
      out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: gameNo, frame: 10, roll: 3, down: 10, leave: [], foul: false, split: false, ballId: b1 }, o()));
    }
  }
  return out;
}

// ---- GOLDEN DATASET ----
// Season: 2026-08-01 to 2027-07-31 (evaluated at now = 2026-12-19).
// 4 games in 2026-27 season (2 in 1st half, 2 in 2nd half) + 1 game in prior 2025-26 season.
// Hand-computed totals:
//   G1 (2026-09-10, center-1, Tuesday Mixed, ball-a):
//     [10]x4 (made: 1, miss: 3), [7]x2 (made: 2), [7,10]x1 (miss), [3,10]x1 (made), [2,4,5]x1 (made), 'X'
//   G2 (2026-10-08, center-1, Tuesday Mixed, ball-a):
//     [10]x2 (made: 1, miss: 1), [7]x1 (made: 1), [3,10]x2 (made: 1, miss: 1), [7,10]x1 (miss), [4]x2 (made: 1, miss: 1), 'X'x2
//   G3 (2026-11-12, center-2, Thursday Classic, ball-b):
//     [10]x3 (made: 3), [7]x3 (made: 2, miss: 1), [3,10]x1 (made: 1), [2,4,5]x1 (miss), 'X'x2
//   G4 (2026-12-10, center-2, Thursday Classic, ball-b):
//     [10]x1 (made: 1), [7]x1 (miss), [7,10]x1 (miss), [4]x1 (made: 1), [3,6,10]x2 (made: 2), 'X'x4
//   G0 (2026-03-05, prior 2025-26 season, center-1, Tuesday Mixed, ball-a):
//     [10]x2 (made: 2), [7,10]x1 (made: 1), 'X'x7
//
// Season (G1..G4) hand-computed per-leave table:
//   '10'    : n=10, made=6, pct=60.0  (1st half G1+G2: 2/6 = 33.3%; 2nd half G3+G4: 4/4 = 100%; delta = +66.7)
//   '7'     : n=7,  made=5, pct=71.4  (1st half G1+G2: 3/3 = 100%;  2nd half G3+G4: 2/4 = 50%;  delta = -50.0)
//   '3-10'  : n=4,  made=3, pct=75.0  (split; 1st half: 2/3 = 66.7%; 2nd half: 1/1 -> pct null; delta = null)
//   '7-10'  : n=3,  made=0, pct=0.0   (split)
//   '4'     : n=3,  made=2, pct=66.7
//   '2-4-5' : n=2,  made=1, pct=null  (n < 3 -> count only, NEVER %)
//   '3-6-10': n=2,  made=2, pct=null  (n < 3 -> count only, NEVER %)
// Season total leaves = 10+7+4+3+3+2+2 = 31; converted = 6+5+3+0+2+1+2 = 19; pct = 61.3
// Season splits = '3-10' (3/4 = 75%) + '7-10' (0/3 = 0%) -> total n=7, made=3, pct=42.9
// Career (G0..G4):
//   '10': n=12, made=8, pct=66.7
//   '7-10': n=4, made=1, pct=25.0
//   Total career leaves = 34, converted = 22
function goldenEvents() {
  const ev = [
    mkEvent('ownedBall.created', 'ball-a', { name: 'Rattler Big Bite', status: 'inBag' }, { ts: 100 }),
    mkEvent('ownedBall.created', 'ball-b', { name: 'Hy-Road Pearl', status: 'inBag' }, { ts: 101 }),
    mkEvent('center.created', 'center-1', { fields: { name: 'Prattville Lanes' } }, { ts: 102 }),
    mkEvent('center.created', 'center-2', { fields: { name: 'Montgomery Bowl' } }, { ts: 103 }),
    mkEvent('session.created', 's0', { kind: 'tonight', date: '2026-03-05', centerId: 'center-1', leagueName: 'Tuesday Mixed', ended: true }, { ts: 1000 }),
    mkEvent('session.created', 's1', { kind: 'tonight', date: '2026-09-10', centerId: 'center-1', leagueName: 'Tuesday Mixed', ended: true }, { ts: 2000 }),
    mkEvent('session.created', 's2', { kind: 'tonight', date: '2026-10-08', centerId: 'center-1', leagueName: 'Tuesday Mixed', ended: true }, { ts: 3000 }),
    mkEvent('session.created', 's3', { kind: 'tonight', date: '2026-11-12', centerId: 'center-2', leagueName: 'Thursday Classic', ended: true }, { ts: 4000 }),
    mkEvent('session.created', 's4', { kind: 'tonight', date: '2026-12-10', centerId: 'center-2', leagueName: 'Thursday Classic', ended: true }, { ts: 5000 }),
  ];
  const L = (leave, made) => ({ leave, made });
  ev.push(...mkGame('s0', 1, [L([10], true), L([10], true), L([7, 10], true), 'X', 'X', 'X', 'X', 'X', 'X', 'X'], { ballId: 'ball-a', ts: 1100 }));
  ev.push(...mkGame('s1', 1, [L([10], true), L([10], false), L([10], false), L([10], false), L([7], true), L([7], true), L([7, 10], false), L([3, 10], true), L([2, 4, 5], true), 'X'], { ballId: 'ball-a', ts: 2100 }));
  ev.push(...mkGame('s2', 1, [L([10], true), L([10], false), L([7], true), L([3, 10], true), L([3, 10], false), L([7, 10], false), L([4], true), L([4], false), 'X', 'X'], { ballId: 'ball-a', ts: 3100 }));
  ev.push(...mkGame('s3', 1, [L([10], true), L([10], true), L([10], true), L([7], true), L([7], true), L([7], false), L([3, 10], true), L([2, 4, 5], false), 'X', 'X'], { ballId: 'ball-b', ts: 4100 }));
  ev.push(...mkGame('s4', 1, [L([10], true), L([7], false), L([7, 10], false), L([4], true), L([3, 6, 10], true), L([3, 6, 10], true), 'X', 'X', 'X', 'X'], { ballId: 'ball-b', ts: 5100 }));
  return ev;
}

const NOW = new Date('2026-12-19T12:00:00Z').getTime();

test('Golden dataset: per-leave table, min-sample=3, single-pin summary, Most Wanted, splits, trend', () => {
  const P = project(goldenEvents());
  const S = C.leaveAnalytics(P, { scope: 'season', now: NOW });

  assert.equal(S.total, 31);
  assert.equal(S.converted, 19);
  assert.equal(S.pct, 61.3);
  assert.equal(S.totalCareerLeaves, 34);

  // Per-leave exact counts and percentages (min sample 3)
  const byKey = Object.fromEntries(S.rows.map(r => [r.leave, r]));
  assert.deepEqual({ n: byKey['10'].n, made: byKey['10'].made, pct: byKey['10'].pct }, { n: 10, made: 6, pct: 60 });
  assert.deepEqual({ n: byKey['7'].n, made: byKey['7'].made, pct: byKey['7'].pct }, { n: 7, made: 5, pct: 71.4 });
  assert.deepEqual({ n: byKey['3-10'].n, made: byKey['3-10'].made, pct: byKey['3-10'].pct, split: byKey['3-10'].split }, { n: 4, made: 3, pct: 75, split: true });
  assert.deepEqual({ n: byKey['7-10'].n, made: byKey['7-10'].made, pct: byKey['7-10'].pct, split: true }, { n: 3, made: 0, pct: 0, split: true });
  assert.deepEqual({ n: byKey['4'].n, made: byKey['4'].made, pct: byKey['4'].pct }, { n: 3, made: 2, pct: 66.7 });
  // Below minimum sample (n < 3): pct MUST be null (count only, never %)
  assert.equal(byKey['2-4-5'].n, 2); assert.equal(byKey['2-4-5'].made, 1); assert.equal(byKey['2-4-5'].pct, null);
  assert.equal(byKey['3-6-10'].n, 2); assert.equal(byKey['3-6-10'].made, 2); assert.equal(byKey['3-6-10'].pct, null);

  // Most Wanted
  assert.equal(S.mostWanted.leave, '10');
  assert.equal(S.mostWanted.pct, 60);

  // Single-pin summary + pin-deck standingN
  const p10 = S.pins[9], p7 = S.pins[6], p4 = S.pins[3], p1 = S.pins[0];
  assert.equal(p10.singleN, 10); assert.equal(p10.singleMade, 6); assert.equal(p10.singlePct, 60);
  assert.equal(p10.standingN, 10 + 4 + 3 + 2); // 10, 3-10, 7-10, 3-6-10 = 19
  assert.equal(p10.heat, 4);
  assert.equal(p7.singleN, 7); assert.equal(p7.singleMade, 5); assert.equal(p7.singlePct, 71.4);
  assert.equal(p7.standingN, 7 + 3); // 7, 7-10 = 10
  assert.equal(p4.singleN, 3); assert.equal(p4.singleMade, 2); assert.equal(p4.singlePct, 66.7);
  assert.equal(p1.standingN, 0); assert.equal(p1.heat, 0);

  // Splits season aggregate & by type
  assert.equal(S.splits.n, 7);
  assert.equal(S.splits.made, 3);
  assert.equal(S.splits.pct, 42.9);
  assert.deepEqual(S.splits.rows.map(r => [r.leave, r.n, r.made, r.pct]), [['3-10', 4, 3, 75], ['7-10', 3, 0, 0]]);

  // Top-3 leaves trend: first half (G1+G2) vs second half (G3+G4) of season
  assert.equal(S.trend.games, 4);
  assert.equal(S.trend.rows.length, 3);
  assert.equal(S.trend.rows[0].leave, '10');
  assert.deepEqual(S.trend.rows[0].first, { n: 6, made: 2, pct: 33.3 });
  assert.deepEqual(S.trend.rows[0].second, { n: 4, made: 4, pct: 100 });
  assert.equal(S.trend.rows[0].delta, 66.7);
  assert.equal(S.trend.rows[1].leave, '7');
  assert.deepEqual(S.trend.rows[1].first, { n: 3, made: 3, pct: 100 });
  assert.deepEqual(S.trend.rows[1].second, { n: 4, made: 2, pct: 50 });
  assert.equal(S.trend.rows[1].delta, -50);
  assert.equal(S.trend.rows[2].leave, '3-10');
  assert.deepEqual(S.trend.rows[2].first, { n: 3, made: 2, pct: 66.7 });
  assert.deepEqual(S.trend.rows[2].second, { n: 1, made: 1, pct: null }); // n < 3 -> null pct
  assert.equal(S.trend.rows[2].delta, null);

  // Career scope includes prior-season G0
  const K = C.leaveAnalytics(P, { scope: 'career', now: NOW });
  assert.equal(K.total, 34);
  assert.equal(K.converted, 22);
  const kByKey = Object.fromEntries(K.rows.map(r => [r.leave, r]));
  assert.deepEqual({ n: kByKey['10'].n, made: kByKey['10'].made, pct: kByKey['10'].pct }, { n: 12, made: 8, pct: 66.7 });
  assert.deepEqual({ n: kByKey['7-10'].n, made: kByKey['7-10'].made, pct: kByKey['7-10'].pct }, { n: 4, made: 1, pct: 25 });
});

test('Cuts (by ball, centre, league) enforce minimum sample = 3 and sort modes work', () => {
  const P = project(goldenEvents());
  const byBallB = C.leaveAnalytics(P, { scope: 'season', ball: 'ball-b', now: NOW });
  // Both 7-pin (2/4 = 50%) and 10-pin (4/4 = 100%) were left 4 times with ball-b; lower conversion % ties first.
  assert.equal(byBallB.mostWanted.leave, '7');
  assert.equal(byBallB.mostWanted.n, 4);
  assert.equal(byBallB.mostWanted.pct, 50);
  assert.equal(byBallB.rows.find(r => r.leave === '10').pct, 100);
  // Under ball-b, '3-10' only happened once -> pct must be null
  const sp310 = byBallB.rows.find(r => r.leave === '3-10');
  assert.equal(sp310.n, 1); assert.equal(sp310.pct, null);
  // Under ball-b, splits total = 2 ('3-10' + '7-10') -> splits.pct must be null
  assert.equal(byBallB.splits.n, 2); assert.equal(byBallB.splits.pct, null);

  const byCenter1 = C.leaveAnalytics(P, { scope: 'season', center: 'center-1', now: NOW });
  assert.equal(byCenter1.games, 2);
  assert.equal(byCenter1.rows.find(r => r.leave === '10').n, 6);
  assert.equal(byCenter1.rows.find(r => r.leave === '10').pct, 33.3);

  const byLeague2 = C.leaveAnalytics(P, { scope: 'season', league: 'lg:Thursday Classic', now: NOW });
  assert.equal(byLeague2.games, 2);
  assert.equal(byLeague2.rows.find(r => r.leave === '7').n, 4);
  assert.equal(byLeague2.rows.find(r => r.leave === '7').pct, 50);

  // Sorting modes
  const S = C.leaveAnalytics(P, { scope: 'season', now: NOW });
  const low = C.sortLeaveRows(S.rows, 'low');
  assert.equal(low[0].leave, '7-10'); // 0%
  assert.equal(low[low.length - 1].pct, null); // n < 3 sorted last
  const high = C.sortLeaveRows(S.rows, 'high');
  assert.equal(high[0].leave, '3-10'); // 75%
  assert.equal(high[high.length - 1].pct, null);
});

test('Example-arsenal provenance is excluded from leaveAnalytics and nightLeaveLine', () => {
  const exProv = { kind: 'user', ref: 'example', importId: EXAMPLE_ID };
  const exSess = mkEvent('session.created', 'ex-night-1', { kind: 'tonight', date: '2026-12-15', ended: true }, { ts: 6000, prov: exProv, importId: EXAMPLE_ID });
  const exGame = mkGame('ex-night-1', 1, Array.from({ length: 10 }, () => ({ leave: [10], made: false })), { ballId: 'ex-bigfoot-hybrid', ts: 6100, prov: exProv, importId: EXAMPLE_ID });
  const P = project([...seedEvents({ now: 500 }), exSess, ...exGame]);
  const L = C.leaveAnalytics(P, { scope: 'career', now: NOW });
  assert.equal(L.total, 0);
  assert.equal(L.totalCareerLeaves, 0);
  assert.equal(L.mostWanted, null);
  assert.deepEqual(L.rows, []);
  assert.equal(C.nightLeaveLine(P, 'ex-night-1'), null);
});

test('Night recap leave line: exact wording at 3+ leaves, omitted below 3', () => {
  const P = project(goldenEvents());
  // s1 has 10-pin left 4 times, converted 1
  assert.equal(C.nightLeaveLine(P, 's1'), 'Left the 10-pin 4 times, converted 1');
  const recap1 = C.nightRecap(P, 's1');
  assert.equal(recap1.leaveLine, 'Left the 10-pin 4 times, converted 1');
  // s2 has max leave count = 2 (10-pin x2, 3-10 x2, 4-pin x2) -> omitted!
  assert.equal(C.nightLeaveLine(P, 's2'), null);
  const recap2 = C.nightRecap(P, 's2');
  assert.equal(recap2.leaveLine, null);
});

test('Empty state: brand-new profile has zero leaves and no sample/fake data', () => {
  const P = project([]);
  const L = C.leaveAnalytics(P, { scope: 'season', now: NOW });
  assert.equal(L.total, 0);
  assert.equal(L.totalCareerLeaves, 0);
  assert.equal(L.mostWanted, null);
  assert.equal(L.rows.length, 0);
  assert.equal(L.splits.n, 0);
  assert.equal(L.trend.rows.length, 0);
});

test('Performance: 1,000-game log projects and computes leaveAnalytics + bowlerCard without delay', () => {
  const ev = [
    mkEvent('ownedBall.created', 'b1', { name: 'Benchmark', status: 'inBag' }, { ts: 1 }),
    mkEvent('center.created', 'c1', { fields: { name: 'Home Lanes' } }, { ts: 2 }),
  ];
  const pattern = [
    { leave: [10], made: true }, { leave: [10], made: false }, { leave: [7], made: true },
    { leave: [3, 10], made: false }, { leave: [2, 4, 5], made: true }, 'X', 'X',
    { leave: [4], made: true }, { leave: [7, 10], made: false }, 'X',
  ];
  let ts = 100000;
  for (let i = 0; i < 1000; i++) {
    const sid = 'perf-s-' + (i >> 2);
    if ((i & 3) === 0) {
      const m = 8 + ((i >> 6) % 4), d = 1 + ((i >> 2) % 27);
      const date = `2026-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      ev.push(mkEvent('session.created', sid, { kind: 'tonight', date, centerId: 'c1', event: 'league' }, { ts: ts++ }));
    }
    ev.push(...mkGame(sid, (i & 3) + 1, pattern, { ballId: 'b1', ts }));
    ts += 30;
  }
  const t0 = performance.now();
  const P = project(ev);
  const tProj = performance.now() - t0;
  const t1 = performance.now();
  const L1 = C.leaveAnalytics(P, { scope: 'season', now: NOW });
  const tLeaveCold = performance.now() - t1;
  const t2 = performance.now();
  const L2 = C.leaveAnalytics(P, { scope: 'career', ball: 'b1', now: NOW });
  const tLeaveWarm = performance.now() - t2;
  const t3 = performance.now();
  const BC = C.bowlerCard(P);
  const tCard = performance.now() - t3;

  assert.equal(L1.games, 1000);
  assert.equal(L1.total, 7000);
  assert.equal(L1.mostWanted.leave, '10');
  assert.equal(L1.mostWanted.n, 2000);
  assert.equal(L1.mostWanted.pct, 50);
  assert.equal(L2.total, 7000);
  assert.equal(BC.games, 1000);
  // Generous CI threshold while proving fast execution on mid-range phones
  assert.ok(tLeaveCold < 250, `cold leaveAnalytics took ${tLeaveCold.toFixed(1)}ms`);
  assert.ok(tLeaveWarm < 100, `warm leaveAnalytics took ${tLeaveWarm.toFixed(1)}ms`);
  assert.ok(tCard < 500, `bowlerCard over 1000 games took ${tCard.toFixed(1)}ms`);
  console.log(`[perf 1000 games] project=${tProj.toFixed(1)}ms, leaveCold=${tLeaveCold.toFixed(1)}ms, leaveWarm=${tLeaveWarm.toFixed(1)}ms, bowlerCard=${tCard.toFixed(1)}ms`);
});
