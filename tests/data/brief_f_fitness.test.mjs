// v143 Brief F (Fitness Ground Floor): golden unit tests.
// Covers: non-scoring fitness events, session streaks (never days, totals never reset, auto-freeze on miss, zero guilt),
// warm-up badges, estimated activity summary (labelled estimate, never steps-per-game), 60s reset cap, sore-spot feeding
// next session warm-up with plain not-medical-advice copy, kill switch OFF zero impact, and strict example exclusion.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkEvent } from '../../js/data/events.js';
import { project, projectionHash } from '../../js/data/project.js';
import { createDB } from '../../js/data/db.js';
import { memoryBackend } from '../../js/data/idb.js';
import { buildBackup, readBackup, restoreBackup } from '../../js/data/backup.js';
import { isFitnessOn, FITNESS_ENABLED } from '../../js/cc/wake.js';
import * as C from '../../js/cc/card.js';

const strikeFrame = (sid, game, f, ts) => mkEvent('shot.logged', `${sid}-g${game}-f${f}`, {
  sessionId: sid, game, frame: f, roll: 1, down: 10, leave: [], foul: false, ballId: 'own-1'
}, { ts });

function realGameEvents(sid, date, baseTs, game = 1) {
  const evs = [mkEvent('session.created', sid, { date, kind: 'tonight', startedTs: baseTs, endedTs: baseTs + 25 * 60000 }, { ts: baseTs })];
  for (let f = 1; f <= 10; f++) evs.push(strikeFrame(sid, game, f, baseTs + f * 60000));
  // 10th frame bonus balls for complete 300 game
  evs.push(mkEvent('shot.logged', `${sid}-g${game}-f10-2`, { sessionId: sid, game, frame: 10, roll: 2, down: 10, leave: [], foul: false, ballId: 'own-1' }, { ts: baseTs + 11 * 60000 }));
  evs.push(mkEvent('shot.logged', `${sid}-g${game}-f10-3`, { sessionId: sid, game, frame: 10, roll: 3, down: 10, leave: [], foul: false, ballId: 'own-1' }, { ts: baseTs + 12 * 60000 }));
  return evs;
}

test('Brief F (a): Lane-Ready Warm-Up has 6 bowler steps (~2 min), looseness/feel copy only, zero injury/medical claims', () => {
  assert.equal(C.WARMUP_STEPS.length, 6);
  assert.deepEqual(C.WARMUP_STEPS.map(s => s.id), ['jog', 'slide', 'torso', 'arms', 'wrist', 'shadow']);
  const totalSecs = C.WARMUP_STEPS.reduce((a, s) => a + s.secs, 0);
  assert.equal(totalSecs, 120);
  for (const s of C.WARMUP_STEPS) {
    assert.doesNotMatch(s.cue, /injur|prevent|diagnos|treat|medical|static hold/i);
  }
});

test('Brief F (b): Session streaks count SESSIONS never days, totals never reset, auto-freeze on a miss, zero guilt copy', () => {
  const base = Date.UTC(2026, 11, 1, 18, 0, 0);
  const evs = [
    mkEvent('ownedBall.created', 'own-1', { name: 'Rattler Big Bite' }, { ts: base - 1000 }),
    ...realGameEvents('s1', '2026-12-01', base),
    mkEvent('fitness.warmupCompleted', 's1', { steps: 5, durationSec: 120 }, { ts: base + 1000 }),
    ...realGameEvents('s2', '2026-12-08', base + 7 * 864e5),
    mkEvent('fitness.warmupCompleted', 's2', { steps: 5, durationSec: 120 }, { ts: base + 7 * 864e5 + 1000 }),
    // s3 misses warm-up -> streak auto-freezes at 2 (never resets to 0!)
    ...realGameEvents('s3', '2026-12-15', base + 14 * 864e5),
  ];
  const P1 = project(evs);
  const st1 = C.fitnessStreak(P1);
  assert.equal(st1.unit, 'sessions');
  assert.equal(st1.streak, 2);
  assert.equal(st1.frozen, true);
  assert.equal(st1.warmupsTotal, 2);
  assert.doesNotMatch(st1.statusText, /broke|lost|failed|reset|day streak/i);

  // s4 warms up -> resumes climbing to 3 and earns Loose & Ready (3 sessions)
  evs.push(
    ...realGameEvents('s4', '2026-12-22', base + 21 * 864e5),
    mkEvent('fitness.warmupCompleted', 's4', { steps: 5, durationSec: 120 }, { ts: base + 21 * 864e5 + 1000 }),
  );
  const P2 = project(evs);
  const st2 = C.fitnessStreak(P2);
  assert.equal(st2.streak, 3);
  assert.equal(st2.frozen, false);
  assert.equal(st2.warmupsTotal, 3);

  const stats = C.pwStats(P2, '2026-12-24');
  const r = C.pwEvaluate(stats, null, base + 22 * 864e5, C.badgesFor(true));
  const ids = r.earned.map(b => b.id);
  assert.ok(ids.includes('fit-warmup-1'), 'Lane-Ready earned');
  assert.ok(ids.includes('fit-streak-3'), 'Loose & Ready earned');
});

test('Brief F (c): League-Night Activity Summary is labelled an estimate, supports 1-tap manual steps, never publishes steps-per-game', () => {
  const base = Date.UTC(2026, 11, 20, 18, 0, 0);
  const evs = [
    mkEvent('ownedBall.created', 'own-1', { name: 'Rattler Big Bite' }, { ts: base - 1000 }),
    ...realGameEvents('s1', '2026-12-20', base),
    mkEvent('fitness.stepsLogged', 's1', { steps: 2500 }, { ts: base + 30 * 60000 }),
  ];
  const P = project(evs);
  const act = C.sessionActivitySummary(P, 's1');
  assert.ok(act);
  assert.equal(act.isEstimate, true);
  assert.match(act.label, /estimate/i);
  assert.equal(act.deliveries, 12);
  assert.ok(act.minutes >= 10);
  assert.ok(act.estKcal > 0);
  assert.equal(act.manualSteps, 2500);
  assert.equal('stepsPerGame' in act, false);
  assert.doesNotMatch(JSON.stringify(act), /steps.?per.?game/i);

  const cardFit = C.bowlerFitnessSummary(P);
  assert.equal(cardFit.isEstimate, true);
  assert.equal(cardFit.manualStepsTotal, 2500);
  assert.doesNotMatch(JSON.stringify(cardFit), /steps.?per.?game/i);
});

test('Brief F (d): 60-Second Between-Games Reset is capped at 60s and logs non-scoring ResetCompleted event', () => {
  assert.equal(C.RESET_MAX_SECS, 60);
  const total = C.RESET_STEPS.reduce((a, s) => a + s.secs, 0);
  assert.ok(total <= 60);
  const base = Date.UTC(2026, 11, 20, 18, 0, 0);
  const P = project([
    mkEvent('fitness.resetCompleted', 's1', { afterGame: 1, durationSec: 45 }, { ts: base }),
  ]);
  assert.equal(P.fitness.length, 1);
  assert.equal(P.fitness[0].type, 'fitness.resetCompleted');
  assert.equal(P.shots.length, 0);
  assert.equal(P.games.length, 0);
});

test('Brief F (e): Sore-Spot 1-tap log feeds next session warm-up cues with plain not-medical-advice copy', () => {
  const base = Date.UTC(2026, 11, 20, 18, 0, 0);
  const P = project([
    mkEvent('session.created', 's1', { date: '2026-12-20', kind: 'tonight' }, { ts: base }),
    mkEvent('fitness.soreSpotLogged', 's1', { spot: 'shoulder', label: 'Shoulder' }, { ts: base + 5000 }),
  ]);
  assert.match(C.SORE_SPOT_NOTE, /not medical advice/i);
  const stepsNext = C.warmupStepsFor(P, 's2');
  const armStep = stepsNext.find(s => s.id === 'arms');
  assert.ok(armStep.focusNote, 'Arm swings highlights shoulder focus cue for next session');
  assert.match(armStep.focusNote, /Shoulder/);
  assert.match(armStep.focusNote, /not medical advice/i);
  const legStep = stepsNext.find(s => s.id === 'slide'); // v155: legs step is now slide-leg swings
  assert.equal(legStep.focusNote, null);
});

test('Brief F Gate: Kill switch OFF disables fitness with zero effect on scoring, non-fitness badges, and data parity', async () => {
  assert.equal(FITNESS_ENABLED, true);
  assert.equal(isFitnessOn({}), true);
  assert.equal(isFitnessOn({ fitness: false }), false);
  assert.equal(isFitnessOn({ fitness: true }, false), false);

  const base = Date.UTC(2026, 11, 20, 18, 0, 0);
  const scoringEvs = [
    mkEvent('ownedBall.created', 'own-1', { name: 'Rattler Big Bite' }, { ts: base - 1000 }),
    ...realGameEvents('s1', '2026-12-20', base),
  ];
  const withFitnessEvs = [
    ...scoringEvs,
    mkEvent('fitness.warmupCompleted', 's1', { steps: 5, durationSec: 120 }, { ts: base + 100 }),
    mkEvent('fitness.resetCompleted', 's1', { afterGame: 1, durationSec: 50 }, { ts: base + 200 }),
    mkEvent('fitness.soreSpotLogged', 's1', { spot: 'wrist', label: 'Wrist' }, { ts: base + 300 }),
    mkEvent('fitness.stepsLogged', 's1', { steps: 1500 }, { ts: base + 400 }),
  ];

  const P0 = project(scoringEvs);
  const P1 = project(withFitnessEvs);
  // Scoring, games, shots, health are 100% identical with or without fitness events
  assert.deepEqual(P1.games, P0.games);
  assert.deepEqual(P1.shots, P0.shots);
  assert.deepEqual(P1.scores, P0.scores);
  assert.deepEqual(P1.health, P0.health);

  // Kill switch OFF: non-fitness badges identical
  const eval0 = C.pwEvaluate(C.pwStats(P0, '2026-12-24'), null, base + 9000, C.badgesFor(false));
  const eval1 = C.pwEvaluate(C.pwStats(P1, '2026-12-24'), null, base + 9000, C.badgesFor(false));
  assert.deepEqual(eval1.earned.map(b => b.id), eval0.earned.map(b => b.id));
  assert.ok(!eval1.earned.some(b => b.fitness));

  // Backup / restore data parity with fitness events
  const db1 = await createDB(memoryBackend()).open();
  await db1.append(withFitnessEvs);
  const backup = await buildBackup(db1);
  const db2 = await createDB(memoryBackend()).open();
  const parsed = await readBackup(JSON.stringify(backup), db2);
  assert.equal(parsed.hashOk, true);
  await restoreBackup(db2, parsed);
  assert.equal(projectionHash(db2.projection()), projectionHash(db1.projection()));
});

test('Brief F Gate: Example sessions are strictly excluded from fitness stats, streaks, and badges', () => {
  const base = Date.UTC(2026, 11, 20, 18, 0, 0);
  const evs = [
    mkEvent('session.created', 'ex-1', { date: '2026-12-20', kind: 'tonight', example: true }, { ts: base, prov: { kind: 'user', ref: 'example' } }),
    mkEvent('shot.logged', 'ex-sh-1', { sessionId: 'ex-1', game: 1, frame: 1, roll: 1, down: 10, leave: [], foul: false }, { ts: base + 1000, prov: { kind: 'user', ref: 'example' } }),
    mkEvent('fitness.warmupCompleted', 'ex-1', { steps: 5, durationSec: 120 }, { ts: base + 2000 }),
    mkEvent('fitness.stepsLogged', 'ex-1', { steps: 3500 }, { ts: base + 3000 }),
    mkEvent('fitness.soreSpotLogged', 'ex-1', { spot: 'knee', label: 'Knee' }, { ts: base + 4000 }),
  ];
  const P = project(evs);
  assert.equal(C.realFitnessEvents(P).length, 0);
  assert.equal(C.fitnessStreak(P).warmupsTotal, 0);
  assert.equal(C.fitnessStreak(P).streak, 0);
  assert.equal(C.sessionActivitySummary(P, 'ex-1'), null);
  assert.equal(C.lastSoreSpot(P), null);
  const cardFit = C.bowlerFitnessSummary(P);
  assert.equal(cardFit.sessionsCount, 0);
  assert.equal(cardFit.manualStepsTotal, null);
});
