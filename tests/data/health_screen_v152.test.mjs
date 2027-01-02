// v152 Health screen: warm-up first, bowling-integrated workload, manual watch entry (PWA path),
// one-tap readiness/effort check-in, honest trends. Guardrails: no invented HR/steps, calories are a
// labelled range, example never counts, health never in shares, no diagnosis/prevention claims.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { mkEvent } from '../../js/data/events.js';
import { project } from '../../js/data/project.js';
import * as C from '../../js/cc/card.js';

const ROOT = path.resolve(import.meta.dirname, '../..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

function night(sid, date, baseTs, score) {
  return [
    mkEvent('session.created', sid, { date, kind: 'tonight', startedTs: baseTs, endedTs: baseTs + 70 * 60000 }, { ts: baseTs }),
    mkEvent('game.logged', sid + '-g1', { sessionId: sid, score, date, ballId: 'own-1' }, { ts: baseTs + 60000 }),
  ];
}

test('v152 manual watch entry: blank stays blank, plausible values pass, typos rejected', () => {
  assert.equal(C.validateManualHealth({}).ok, false);
  assert.equal(C.validateManualHealth({ steps: '', kcal: '  ' }).ok, false);
  const good = C.validateManualHealth({ steps: '2,840', kcal: '246', hrAvg: '104', hrPeak: '128', minutes: '74' });
  assert.equal(good.ok, true);
  assert.deepEqual(good.value, { steps: 2840, kcal: 246, hrAvg: 104, hrPeak: 128, minutes: 74 });
  assert.equal(C.validateManualHealth({ hrAvg: '300' }).ok, false, 'implausible HR rejected');
  assert.equal(C.validateManualHealth({ hrAvg: '120', hrPeak: '100' }).ok, false, 'peak below avg rejected');
  assert.equal(C.validateManualHealth({ steps: '-5' }).ok, false);
  assert.equal(C.validateManualHealth({ steps: 'abc' }).ok, false);
  const partial = C.validateManualHealth({ steps: '3000' });
  assert.equal(partial.ok, true);
  assert.deepEqual(partial.value, { steps: 3000 }, 'partial entry keeps only what was typed');
});

test('v152 calories are a labelled range, never a precise measured-looking number', () => {
  const r = C.kcalRange(246);
  assert.ok(r.lo < 246 && r.hi > 246);
  assert.match(r.text, /estimate/);
  assert.equal(C.kcalRange(0), null);
  assert.equal(C.kcalRange(null), null);
});

test('v152 healthSessions joins bowling result, workload, entered watch numbers, check-in', () => {
  const base = Date.now() - 2 * 864e5;
  const evs = [
    mkEvent('ownedBall.created', 'own-1', { name: 'Rattler' }, { ts: base - 1000 }),
    ...night('s1', '2027-01-01', base, 201),
    mkEvent('fitness.warmupCompleted', 's1', { steps: 5, durationSec: 120 }, { ts: base + 1000 }),
    mkEvent('fitness.checkInLogged', 's1', { readiness: 'steady', effort: 'moderate' }, { ts: base + 2000 }),
    mkEvent('fitness.manualLogged', 's1', { manual: { steps: 2840, kcal: 246, hrAvg: 104, hrPeak: 128, minutes: 74 }, source: 'entered' }, { ts: base + 3000 }),
  ];
  const P = project(evs);
  const rows = C.healthSessions(P);
  assert.equal(rows.length, 1);
  const r = rows[0];
  assert.equal(r.avg, 201);
  assert.equal(r.manual.hrAvg, 104);
  assert.equal(r.manual.source, 'entered');
  assert.equal(r.minutes, 74);
  assert.equal(r.minutesSource, 'entered');
  assert.equal(r.warmupDone, true);
  assert.equal(r.checkIn.readiness.label, 'Steady');
  assert.equal(r.effortLoad, 5 * 1, 'bowling load = effort x games, not elapsed minutes');
});

test('v152 no entered numbers means no HR/steps anywhere in the row (never invented)', () => {
  const base = Date.now() - 864e5;
  const P = project([mkEvent('ownedBall.created', 'own-1', { name: 'Rattler' }, { ts: base }), ...night('s1', '2027-01-01', base, 180)]);
  const r = C.healthSessions(P)[0];
  assert.equal(r.manual, null);
  assert.equal(r.checkIn, null);
  assert.ok(r.kcal && /estimate/.test(r.kcal.text), 'only the labelled estimate remains');
});

test('v152 trends need at least 4 nights each way and always carry n', () => {
  const base = Date.now() - 40 * 864e5;
  const evs = [mkEvent('ownedBall.created', 'own-1', { name: 'Rattler' }, { ts: base })];
  for (let i = 0; i < 2; i++) {
    evs.push(...night('w' + i, '2025-12-0' + (i + 1), base + i * 7 * 864e5, 200));
    evs.push(mkEvent('fitness.warmupCompleted', 'w' + i, { steps: 5 }, { ts: base + i * 7 * 864e5 + 1 }));
  }
  let t = C.healthTrend(project(evs));
  assert.equal(t.warmupVsNot.ready, false, '2 warm-up nights is not a pattern');
  for (let i = 2; i < 8; i++) {
    const warm = i < 4;
    evs.push(...night('n' + i, '2025-12-' + (10 + i), base + i * 7 * 864e5, warm ? 200 : 170));
    if (warm) evs.push(mkEvent('fitness.warmupCompleted', 'n' + i, { steps: 5 }, { ts: base + i * 7 * 864e5 + 1 }));
  }
  t = C.healthTrend(project(evs));
  assert.equal(t.warmupVsNot.ready, true);
  assert.equal(t.warmupVsNot.aN, 4);
  assert.equal(t.warmupVsNot.bN, 4);
  assert.equal(t.warmupVsNot.aAvg, 200);
  assert.equal(t.warmupVsNot.bAvg, 170);
});

test('v152 example preview is labelled and never enters real totals', () => {
  assert.equal(C.EXAMPLE_HEALTH.example, true);
  const P = project([]);
  assert.equal(C.healthSessions(P).length, 0);
  assert.equal(C.bowlerFitnessSummary(P).sessionsCount, 0);
});

test('v152 screen order: warm-up first, latest workout, workload, Apple Health, source legend', () => {
  const more = rd('js/screens/more.js');
  const act = more.slice(more.indexOf('export function renderActivity'));
  const ordered = more.slice(more.indexOf('actWarmupCard'));
  const order = ['actWarmupCard', 'actLatestCard', 'actTrendCard', 'actHealthCard', 'body.append(tracksCard())'].map(id => ordered.indexOf(id));
  assert.ok(order.every(i => i >= 0), 'all cards present');
  assert.deepEqual(order, [...order].sort((a, b) => a - b), 'warm-up at top, integration card below the work');
  assert.match(act, /actWarmupBtn/);
  assert.match(act, /fitness\.manualLogged/, 'manual entry writes a real event');
  assert.match(act, /fitness\.checkInLogged/, 'check-in writes a real event');
  assert.match(act, /No website can read Apple Health or Android Health Connect/);
  assert.doesNotMatch(act, /prevent(s|ing)? injur|diagnos|recovery score|readiness score/i, 'no medical or fake-score claims');
});

test('v152 health data stays out of share surfaces', () => {
  for (const f of ['js/cc/nightsheet.js', 'js/screens/cards.js']) {
    const s = rd(f);
    assert.doesNotMatch(s, /manualLogged|checkInLogged|hrAvg|readiness/i, f + ' must not read health entries');
  }
});

test('v152 checker fixes: warm-up before scoring attaches by day; standalone check-in persists; manual replace clears', () => {
  const base = Date.now() - 864e5;
  const date = new Date(base).toISOString().slice(0, 10);
  // warm-up logged under a synthetic id earlier the same day, session created after
  const evs = [
    mkEvent('ownedBall.created', 'own-1', { name: 'Rattler' }, { ts: base - 1000 }),
    mkEvent('fitness.warmupCompleted', 'warmup-abc', { steps: 5 }, { ts: base }),
    ...night('s1', date, base + 3600e3, 190),
    mkEvent('fitness.checkInLogged', 'check-' + date, { readiness: 'fresh', effort: null }, { ts: base }),
    mkEvent('fitness.manualLogged', 's1', { manual: { steps: 3000, hrAvg: 110 }, source: 'entered' }, { ts: base + 4000e3 }),
    mkEvent('fitness.manualLogged', 's1', { manual: { steps: 3100 }, source: 'entered' }, { ts: base + 5000e3 }),
  ];
  const P = project(evs);
  const r = C.healthSessions(P)[0];
  assert.equal(r.warmupDone, true, 'same-day warm-up attaches to the night');
  assert.equal(r.checkIn.readiness.label, 'Fresh', 'standalone same-day check-in attaches');
  assert.equal(r.manual.steps, 3100);
  assert.equal(r.manual.hrAvg, undefined, 'clearing a field in a later entry clears it (replace, not merge)');
});

test('v152 calorie estimate is delivery-based, not elapsed minutes x MET', () => {
  const base = Date.now() - 864e5;
  const P = project([mkEvent('ownedBall.created', 'own-1', { name: 'Rattler' }, { ts: base }), ...night('s1', '2027-01-01', base, 180)]);
  const act = C.sessionActivitySummary(P, 's1');
  assert.ok(act.estKcal < 150, 'one game estimates well under elapsed-time math, got ' + act.estKcal);
  const ex = C.EXAMPLE_HEALTH;
  const range = C.kcalRange(Math.round(ex.deliveries * 4.2 + ex.games * 10));
  assert.equal(range.text, ex.kcalText, 'example night uses the same formula as real nights');
});
