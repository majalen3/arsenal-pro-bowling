// v155 Health metrics tailored to bowlers (TJ 2027-01-02: "Make it a bit more tailored to bowlers").
// Guardrails: bowler body map feeds warm-up focus, no diagnosis; ball load is a labelled simple
// estimate with coverage, unknown weight never assumed; patterns descriptive with minimum-n and
// counts; series fade never called fatigue; Example never counted; health never in shares.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mkEvent } from '../../js/data/events.js';
import { project } from '../../js/data/project.js';
import * as C from '../../js/cc/card.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');
const DAY = 864e5;

// One scored night: 3 games frame by frame is heavy; use game.logged scores for series shape and
// a few shot.logged deliveries naming the ball for ball load / pace.
function night(sid, ts, scores, extra = [], shots = 0) {
  const date = new Date(ts).toISOString().slice(0, 10);
  const evs = [mkEvent('session.created', sid, { date, kind: 'tonight', startedTs: ts, endedTs: ts + 80 * 60000 }, { ts })];
  scores.forEach((score, i) => evs.push(mkEvent('game.logged', `${sid}-g${i + 1}`, { sessionId: sid, score, date, game: i + 1 }, { ts: ts + (i + 1) * 60000 })));
  for (let i = 0; i < shots; i++) evs.push(mkEvent('shot.logged', `${sid}-sh${i}`, { sessionId: sid, game: 1, frame: (i % 10) + 1, roll: 1, down: 9, leave: [7], foul: false, ballId: 'own-1' }, { ts: ts + i * 4 * 60000 }));
  return [...evs, ...extra];
}
function log(n, opts = {}) {
  const base = Date.now() - 90 * DAY;
  const evs = [mkEvent('ownedBall.created', 'own-1', { name: 'Rattler', weight: opts.weight === undefined ? 15 : opts.weight }, { ts: base })];
  for (let i = 0; i < n; i++) {
    const ts = base + i * 7 * DAY, sid = 's' + i, extra = [];
    if (opts.warm && opts.warm(i)) extra.push(mkEvent('fitness.warmupCompleted', sid, { steps: 6 }, { ts: ts + 1000 }));
    const c = opts.check && opts.check(i);
    if (c) extra.push(mkEvent('fitness.checkInLogged', sid, c, { ts: ts + 2000 }));
    const sore = opts.sore && opts.sore(i);
    if (sore) extra.push(mkEvent('fitness.soreSpotLogged', sid, { spot: sore }, { ts: ts + 3000 }));
    evs.push(...night(sid, ts, opts.scores ? opts.scores(i) : [180, 190, 200], extra, opts.shots || 0));
  }
  return project(evs);
}

test('v155 body map: bowler spots with warm-up focus, old ids still match', () => {
  const ids = C.SORE_SPOTS.map(s => s.id);
  for (const id of ['thumb', 'fingers', 'wrist', 'elbow', 'shoulder', 'back', 'knee', 'hip', 'ankle']) assert.ok(ids.includes(id), id);
  assert.equal(C.SORE_SPOTS.find(s => s.id === 'knee').label, 'Slide knee');
  assert.equal(C.SORE_SPOTS.find(s => s.id === 'wrist').label, 'Wrist/forearm');
  assert.match(C.SORE_SPOTS.find(s => s.id === 'thumb').focus, /thumb fit and tape/);
  const P = log(1, { sore: () => 'wrist' });
  const steps = C.warmupStepsFor(P, null);
  assert.ok(steps.some(s => s.focusNote && /forearm prep/.test(s.focusNote)), 'wrist soreness feeds forearm prep');
  assert.deepEqual(C.WARMUP_STEPS.map(s => s.id), ['jog', 'slide', 'torso', 'arms', 'wrist', 'shadow']);
  assert.equal(C.WARMUP_STEPS.reduce((a, s) => a + s.secs, 0), 120, 'still 2 minutes');
});

test('v155 ball load: lb x deliveries with coverage, unknown weight never assumed', () => {
  const P = log(1, { shots: 10 });
  const load = C.ballLoadFor(P, 's0');
  assert.equal(load.lbDeliveries, 150, '10 deliveries x 15 lb');
  assert.equal(load.coverage, 100);
  const noWeight = log(1, { shots: 10, weight: null });
  assert.equal(C.ballLoadFor(noWeight, 's0').lbDeliveries, null, 'no weight, no invented load');
  assert.equal(C.ballLoadFor(log(1), 's0'), null, 'no counted shots, no load');
  const bp = C.bowlerPatterns(log(2, { shots: 10 }));
  assert.equal(bp.ballLoad.lbDeliveries, 300);
  assert.equal(bp.ballLoad.nights, 2);
});

test('v155 series shape: game 1 vs game 3 descriptive with minimum-n', () => {
  const few = C.bowlerPatterns(log(3));
  assert.equal(few.fade.ready, false);
  assert.equal(few.fade.n, 3);
  const bp = C.bowlerPatterns(log(4, { scores: () => [170, 185, 195] }));
  assert.equal(bp.fade.ready, true);
  assert.equal(bp.fade.g1, 170);
  assert.equal(bp.fade.g3, 195);
  assert.equal(bp.fade.diff, 25);
  const rows = C.healthSessions(log(1, { scores: () => [170, 185, 195] }), 8);
  assert.deepEqual(rows[0].gameScores, [170, 185, 195]);
  assert.equal(rows[0].firstGame, 170);
  assert.equal(rows[0].thirdGame, 195);
});

test('v155 patterns: warm-up vs first game, effort, sore pattern, minimums honest', () => {
  const P = log(8, {
    warm: i => i < 4,
    scores: i => [i < 4 ? 200 : 170, 180, 180],
    check: i => ({ readiness: i < 4 ? 'fresh' : 'tired', effort: i < 4 ? 'easy' : 'hard' }),
    sore: i => (i < 3 ? 'knee' : i === 3 ? 'thumb' : 'none'),
  });
  const bp = C.bowlerPatterns(P);
  assert.equal(bp.warmFirst.ready, true);
  assert.equal(bp.warmFirst.aAvg, 200);
  assert.equal(bp.warmFirst.bAvg, 170);
  assert.equal(bp.effortAvg.ready, true);
  assert.equal(bp.sorePattern[0].spot, 'knee');
  assert.equal(bp.sorePattern[0].n, 3);
  assert.equal(bp.sorePattern[0].label, 'Slide knee');
  assert.equal(bp.feltGreat, 4);
  // Spare link needs frame-by-frame chances; score-only nights say so via ready=false.
  assert.equal(bp.readinessSpare.ready, false);
  assert.equal(bp.readinessSpare.a.chances, 0);
  const empty = C.bowlerPatterns(project([]));
  assert.equal(empty.fade.ready, false);
  assert.deepEqual(empty.sorePattern, []);
  assert.equal(empty.ballLoad.lbDeliveries, null);
});

test('v155 wins are bowler wins: strong finish cited, empty log still no fake praise', () => {
  const wins = C.healthWins(log(1, { scores: () => [160, 180, 190] }));
  assert.ok(wins.some(w => w.id === 'strong-finish' && /160/.test(w.text) && /190/.test(w.text)));
  assert.deepEqual(C.healthWins(project([])), []);
});

test('v155 screen: bowler card, body map, ball load, no fatigue/diagnosis claims, version bumped', () => {
  const more = rd('js/screens/more.js');
  assert.match(more, /Bowler patterns/);
  assert.match(more, /Bowler body map/);
  assert.match(more, /Ball load lb·del\. est\./);
  assert.match(more, /Game 1 → game 3/);
  assert.doesNotMatch(more, /fatigue score|injury risk|diagnos/i);
  assert.match(rd('js/cc/feedback.js'), /BUILD = 'v155'/);
  assert.match(rd('sw.js'), /arsenal-pro-v155/);
});

test('v155 checker fixes: mixed nights keep game numbers, clean denominator known, pace minimum', () => {
  // Game 1 logged as a score, games 2-3 frame by frame (clean): firstGame stays the logged 150.
  const base = Date.now() - 7 * DAY, ts = base, date = new Date(ts).toISOString().slice(0, 10);
  const evs = [mkEvent('ownedBall.created', 'own-1', { name: 'Rattler', weight: 15 }, { ts: base }),
    mkEvent('session.created', 'mix', { date, kind: 'tonight', startedTs: ts, endedTs: ts + 80 * 60000 }, { ts }),
    mkEvent('game.logged', 'mix-g1', { sessionId: 'mix', score: 150, date, game: 1 }, { ts: ts + 60000 })];
  for (const game of [2, 3]) {
    let t = ts + game * 20 * 60000;
    const shot = (frame, roll, down, leave) => evs.push(mkEvent('shot.logged', `mix-g${game}-f${frame}r${roll}`, { sessionId: 'mix', game, frame, roll, down, leave, foul: false, ballId: 'own-1' }, { ts: t += 90000 }));
    for (let f = 1; f <= 9; f++) { shot(f, 1, 9, [7]); shot(f, 2, 1, []); }
    shot(10, 1, 9, [7]); shot(10, 2, 1, []); shot(10, 3, 9, [7]);
  }
  const row = C.healthSessions(project(evs), 8)[0];
  assert.equal(row.firstGame, 150, 'logged game 1 is game 1');
  assert.ok(row.thirdGame > 150);
  assert.equal(row.cleanGames, 2);
  assert.equal(row.cleanKnownGames, 2, 'clean denominator is frame-by-frame games only, not the logged score');
  // Pace: 2 timestamped shots an hour apart is not a pace.
  const sparse = project([mkEvent('session.created', 'sp', { date, kind: 'tonight' }, { ts }),
    mkEvent('game.logged', 'sp-g1', { sessionId: 'sp', score: 180, date, game: 1 }, { ts: ts + 60000 }),
    mkEvent('shot.logged', 'sp-1', { sessionId: 'sp', game: 1, frame: 1, roll: 1, down: 9, leave: [7] }, { ts }),
    mkEvent('shot.logged', 'sp-2', { sessionId: 'sp', game: 1, frame: 2, roll: 1, down: 9, leave: [7] }, { ts: ts + 60 * 60000 })]);
  assert.equal(C.healthSessions(sparse, 8)[0].pacePerHour, null);
});

test('v155 checker fixes: catalog weight ambiguity stays unknown, forearm merges into wrist/forearm', () => {
  const base = Date.now() - 30 * DAY;
  const evs = [mkEvent('ownedBall.created', 'own-a', { name: 'A', weight: 14, catalogId: 'cat-1' }, { ts: base }),
    mkEvent('ownedBall.created', 'own-b', { name: 'B', weight: 15, catalogId: 'cat-1' }, { ts: base }),
    mkEvent('session.created', 's0', { date: new Date(base).toISOString().slice(0, 10) }, { ts: base })];
  for (let i = 0; i < 5; i++) evs.push(mkEvent('shot.logged', 'sh' + i, { sessionId: 's0', game: 1, frame: i + 1, roll: 1, down: 9, leave: [7], ballId: 'cat-1' }, { ts: base + i * 60000 }));
  assert.equal(C.ballLoadFor(project(evs), 's0').lbDeliveries, null, 'ambiguous catalog weight is never assumed');
  const bp = C.bowlerPatterns(log(4, { sore: i => (i % 2 ? 'forearm' : 'wrist') }));
  assert.equal(bp.sorePattern.length, 1);
  assert.equal(bp.sorePattern[0].label, 'Wrist/forearm');
  assert.equal(bp.sorePattern[0].n, 4);
  const session = rd('js/screens/session.js');
  assert.match(session, /SORE_SPOTS\.filter\(sp => sp\.id !== 'forearm'\)/, 'session chips match health screen body map');
  const card = rd('js/screens/card.js');
  assert.match(card, /b\.fitness \? null : h\('button'[^)]*data-share-medal/, 'health badges get no share button');
});
