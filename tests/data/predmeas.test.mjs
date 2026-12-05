// v89 predicted-vs-measured panel. Uses only the synthetic Ruby fixture (made-up; not a real export).
// Does not mutate locked engine, scoring or event-log files. comparePredMeas is read-only.
import test from 'node:test'; import assert from 'node:assert/strict';
import { S, START } from '../../js/engine.js';
import { project } from '../../js/data/project.js';
import { planRuby } from '../../js/data/ruby.js';
import { fileBothSessions, fileSessionA } from './fixtures/ruby-synthetic.mjs';
import { seedEvents } from './fixtures/sample_arsenal.mjs';
import { sessionsOf } from '../../js/cc/card.js';
import { comparePredMeas, modelInputs } from '../../js/cc/predmeas.js';

const NOW = Date.parse('2026-01-20T12:00:00Z');

function importRuby(text, { picks = { Yea: 'own-super-nova', Next: 'own-super-nova' }, sha = 'aa' } = {}) {
  const ev = seedEvents({ deviceId: 'd', now: NOW - 1000 });
  const P0 = project(ev);
  const plan = planRuby({ text, fileName: 'synthetic-ruby.csv', sha256: sha.repeat(32), picks, P: P0, now: NOW, deviceId: 'd' });
  assert.ok(plan.canCommit, 'synthetic fixture should plan');
  const P = project(ev.concat(plan.events));
  return { P, plan, ev, events: ev.concat(plan.events) };
}

test('empty when there are no imported Ruby shots', () => {
  const P = project(seedEvents({ deviceId: 'd', now: NOW }));
  const c = comparePredMeas({ P, profile: { speed: 16, rev: 250 } });
  assert.equal(c.empty, true);
  assert.equal(c.n, 0);
  assert.equal(c.takeaway, null);
  const ball = comparePredMeas({ P, ballId: 'own-super-nova' });
  assert.equal(ball.empty, true);
});

test('modelInputs uses the profile when set, otherwise START, and never invents a number', () => {
  assert.deepEqual(modelInputs(null), { speed: START.speed, rev: START.rev, fromProfile: false });
  assert.deepEqual(modelInputs({}), { speed: START.speed, rev: START.rev, fromProfile: false });
  const i = modelInputs({ speed: 15.17, rev: 257 });
  assert.equal(i.speed, 15.17);
  assert.equal(i.rev, 257);
  assert.equal(i.fromProfile, true);
});

test('compares model release and path to measured Ruby averages; takeaway is one line', () => {
  const { P } = importRuby(fileBothSessions());
  const profile = { speed: 16, rev: 250 };
  const c = comparePredMeas({ P, profile, ballId: 'own-super-nova' });
  assert.equal(c.empty, false);
  assert.equal(c.n, 6);
  const by = Object.fromEntries(c.metrics.map(m => [m.key, m]));
  assert.equal(by.rev.predicted, 250);
  assert.equal(by.speed.predicted, 16);
  assert.ok(by.rev.measured != null);
  assert.ok(by.speed.measured != null);
  assert.equal(by.rev.diff, Math.round(by.rev.measured) - 250);
  assert.ok(by.breakpoint.measured != null, 'synthetic fixture includes breakpoint ft');
  assert.ok(by.breakpoint.predicted != null, 'super-nova has a model line');
  assert.equal(typeof c.takeaway, 'string');
  assert.ok(c.takeaway.length > 10 && !c.takeaway.includes('\n'));
  assert.match(c.takeaway, /Ruby|model|measured|revs|speed|breakpoint/i);
});

test('session scope uses only that session’s shots; unmapped ball still shows release rows', () => {
  const { P, plan } = importRuby(fileBothSessions(), { picks: { Yea: 'own-super-nova' } }); // Next stays unmapped
  const sess = Object.values(P.sessions).filter(s => s.source === 'Ruby');
  assert.equal(sess.length, 2);
  const a = sess.find(s => /6:00:00/.test(s.sessionStart));
  const b = sess.find(s => /6:40:00/.test(s.sessionStart));
  const ca = comparePredMeas({ P, profile: { speed: 16, rev: 250 }, sessionId: a.id });
  const cb = comparePredMeas({ P, profile: { speed: 16, rev: 250 }, sessionId: b.id });
  assert.equal(ca.n, 4);
  assert.equal(cb.n, 2);
  assert.equal(ca.empty, false);
  assert.ok(cb.metrics.find(m => m.key === 'rev' && m.measured != null));
  // Session B (Next) is unmapped: speed/rev still compare; path may have no model line.
  const yeaOnly = comparePredMeas({ P, ballId: 'own-super-nova' });
  assert.equal(yeaOnly.n, 4);
  void plan;
});

test('comparePredMeas does not write events or change engine S (no auto-calibrate)', () => {
  const { P, events } = importRuby(fileSessionA());
  const before = { pattern: S.pattern, finish: S.finish, oil: S.oil, speed: S.speed, rev: S.rev, release: S.release, aim: S.aim };
  const n = events.length;
  const c = comparePredMeas({ P, profile: { speed: 15, rev: 300 } });
  assert.equal(c.empty, false);
  assert.deepEqual(
    { pattern: S.pattern, finish: S.finish, oil: S.oil, speed: S.speed, rev: S.rev, release: S.release, aim: S.aim },
    before
  );
  assert.equal(events.length, n);
  assert.ok(!events.some(e => e.type === 'bowler.edited' && e.ts >= NOW));
  const P2 = project(events);
  assert.equal(P2.measurements.length, P.measurements.length);
});

test('sessionsOf lists Ruby-only nights so the log book can open the panel', () => {
  const { P } = importRuby(fileBothSessions());
  const list = sessionsOf(P);
  const ruby = list.filter(s => s.source === 'Ruby' || s.ruby);
  assert.equal(ruby.length, 2);
  assert.equal(ruby[0].ruby + ruby[1].ruby, 6);
  assert.ok(list.every(s => s.stats));
});

test('without a mapped catalog ball the panel still shows measured release vs the model inputs', () => {
  const { P } = importRuby(fileSessionA(), { picks: {} });
  const c = comparePredMeas({ P, profile: { speed: 16, rev: 250 } });
  assert.equal(c.empty, false);
  assert.equal(c.predicted.none, true);
  assert.match(c.predicted.reason, /mapped|catalog|no line/i);
  assert.match(c.takeaway, /model has no line|mapped/i);
  const rev = c.metrics.find(m => m.key === 'rev');
  assert.equal(rev.predicted, 250);
  assert.ok(rev.measured != null);
});
