// v153 Health metrics visual pass: more color, charts, positivity (TJ 2027-01-02).
// Guardrails kept: charts from real logged nights only, Example never charted, minimum-n states,
// wins earned with counts, sore/tired supportive never shaming, no score/diagnosis/prevention claim.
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
function night(sid, date, ts, score, extra = []) {
  return [
    mkEvent('session.created', sid, { date, kind: 'tonight', startedTs: ts, endedTs: ts + 70 * 60000 }, { ts }),
    mkEvent('game.logged', sid + '-g1', { sessionId: sid, score, date, ballId: 'own-1' }, { ts: ts + 60000 }),
    ...extra,
  ];
}
function log(n, { warm = () => false, check = () => null, score = () => 180 } = {}) {
  const base = Date.now() - 60 * DAY;
  const evs = [mkEvent('ownedBall.created', 'own-1', { name: 'Rattler' }, { ts: base })];
  for (let i = 0; i < n; i++) {
    const ts = base + i * 7 * DAY, date = new Date(ts).toISOString().slice(0, 10), sid = 's' + i, extra = [];
    if (warm(i)) extra.push(mkEvent('fitness.warmupCompleted', sid, { steps: 5 }, { ts: ts + 1000 }));
    const c = check(i);
    if (c) extra.push(mkEvent('fitness.checkInLogged', sid, c, { ts: ts + 2000 }));
    evs.push(...night(sid, date, ts, score(i), extra));
  }
  return project(evs);
}

test('v153 chart data: real nights only, oldest first, example never charted', () => {
  const empty = C.healthChartData(project([]));
  assert.equal(empty.points.length, 0);
  assert.equal(empty.ready.workload, false);
  assert.deepEqual(C.healthWins(project([])), [], 'no fake wins on an empty log');
  assert.equal(C.healthSupport(project([])), null);
  const P = log(4, { warm: i => i % 2 === 0, score: i => 170 + i * 10 });
  const cd = C.healthChartData(P);
  assert.equal(cd.points.length, 4);
  assert.deepEqual(cd.points.map(p => p.avg), [170, 180, 190, 200], 'oldest first for charts');
  assert.ok(cd.points.every(p => p.deliveries > 0 && !p.example));
  assert.equal(cd.warmupNights, 2);
  assert.equal(cd.ready.scatter, true);
});

test('v153 minimum-n: check-in chart needs 2, scatter needs 3, needs counts are honest', () => {
  const one = C.healthChartData(log(1, { check: () => ({ readiness: 'fresh', effort: 'easy' }) }));
  assert.equal(one.ready.workload, true, 'one real night still gets its workload bar');
  assert.equal(one.ready.checkin, false);
  assert.equal(one.needs.checkin, 1);
  assert.equal(one.ready.scatter, false);
  assert.equal(one.needs.scatter, 2);
  const two = C.healthChartData(log(2, { check: () => ({ readiness: 'steady', effort: 'moderate' }) }));
  assert.equal(two.ready.checkin, true);
  assert.equal(two.checkPoints.length, 2);
  assert.equal(two.checkPoints[0].readiness.label, 'Steady');
  assert.equal(two.checkPoints[0].effort.label, 'Moderate');
});

test('v153 wins are earned and cite their count', () => {
  const P = log(6, { warm: () => true, check: () => ({ readiness: 'steady', effort: 'moderate' }), score: i => 160 + i * 8 });
  const wins = C.healthWins(P);
  const ids = wins.map(w => w.id);
  assert.ok(ids.includes('warmup-streak'), ids.join(','));
  assert.ok(ids.includes('checkins'));
  assert.ok(ids.includes('avg-up'), 'last 3 vs previous 3 improvement is descriptive with numbers');
  for (const w of wins) assert.match(w.text, /\d/, 'every win cites a logged count: ' + w.text);
  const quiet = C.healthWins(log(1));
  assert.ok(!quiet.some(w => w.id === 'warmup-streak' || w.id === 'avg-up'), 'one plain night earns no streak/improvement praise');
});

test('v153 positivity copy: supportive for sore/tired, no shaming, no medical or score claims', () => {
  const banned = /lazy|shame|guilt|failed|broken streak|you should|prevent(s|ing)? injur|diagnos|recovery score|readiness score|fatigue score/i;
  for (const readiness of ['fresh', 'steady', 'ok', 'tired', 'sore']) {
    const sup = C.healthSupport(log(1, { check: () => ({ readiness, effort: 'hard' }) }));
    assert.ok(sup && sup.text.length > 20, readiness + ' gets a support line');
    assert.doesNotMatch(sup.text, banned, readiness);
  }
  assert.match(C.healthSupport(log(1, { check: () => ({ readiness: 'sore', effort: 'easy' }) })).text, /clinician/);
  assert.doesNotMatch(C.HEALTH_STARTER, banned);
  for (const w of C.healthWins(log(6, { warm: () => true, check: () => ({ readiness: 'sore', effort: 'veryhard' }) })))
    assert.doesNotMatch(w.text, banned, w.id);
});

test('v153 color system: per-metric tones from theme tokens, labels carry meaning', () => {
  assert.equal(C.HEALTH_TONES.deliveries, 'info');
  assert.equal(C.HEALTH_TONES.average, 'accent');
  assert.equal(C.HEALTH_TONES.warmup, 'good');
  assert.equal(C.HEALTH_TONES.heart, 'bad');
  const css = rd('css/app.css');
  const v153 = css.slice(css.indexOf('v153 Health metrics'));
  assert.ok(v153.length > 500);
  assert.doesNotMatch(v153, /#[0-9a-f]{3,8}\b/i, 'no hard-coded colors: every tone is a theme token, all ten looks keep their palette');
  const more = rd('js/screens/more.js');
  const act = more.slice(more.indexOf('export function renderActivity'));
  for (const id of ['actWinsCard', 'actWorkloadChart', 'actScatterChart', 'actCheckinChart', 'actWarmDots', 'actSupport'])
    assert.match(act, new RegExp(id), id + ' rendered');
  assert.match(act, /role: 'img'/, 'charts carry a spoken summary, not color alone');
  assert.match(act, /The example is never charted/);
  assert.doesNotMatch(act, /prevent(s|ing)? injur|diagnos|recovery score|readiness score/i);
});

test('v153 version bump: BUILD and service-worker cache agree', () => {
  assert.match(rd('js/cc/feedback.js'), /BUILD = 'v155'/); // v155: rebased on v154, bowler tailoring
  assert.match(rd('sw.js'), /arsenal-pro-v155/);
});
