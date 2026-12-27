// v148: Activity redesign + Full Session Stats pure computations.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkEvent } from '../../js/data/events.js';
import { project } from '../../js/data/project.js';
import * as C from '../../js/cc/card.js';
import { liveStripParts, liveStripEligible } from '../../js/cc/wake.js';

const DAY = 86400000;
const base = new Date(2026, 11, 14, 18, 0, 0).getTime();
const dayStr = ts => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const owned = (id, weight, ts = base - 10000) => mkEvent('ownedBall.created', id, Object.assign({ name: id }, weight != null ? { weight } : {}), { ts });
function game(sid, g, ts, ballId, kind = 'strike') {
  const evs = [];
  const shot = (f, roll, down, leave) => evs.push(mkEvent('shot.logged', `${sid}-g${g}-f${f}-${roll}`, { sessionId: sid, game: g, frame: f, roll, down, leave, foul: false, ballId }, { ts: ts + (f * 3 + roll) * 60000 }));
  for (let f = 1; f <= 9; f++) {
    if (kind === 'strike') shot(f, 1, 10, []);
    else { shot(f, 1, 9, [10]); shot(f, 2, 0, [10]); }
  }
  if (kind === 'strike') { shot(10, 1, 10, []); shot(10, 2, 10, []); shot(10, 3, 10, []); }
  else { shot(10, 1, 9, [10]); shot(10, 2, 0, [10]); }
  return evs;
}
function night(sid, i, games, ballId) {
  const ts = base + i * DAY;
  const evs = [mkEvent('session.created', sid, { date: dayStr(ts), kind: 'tonight', startedTs: ts, endedTs: ts + 60 * 60000 }, { ts })];
  games.forEach((kind, gi) => evs.push(...game(sid, gi + 1, ts, ballId, kind)));
  return evs;
}

test('friendly dates: "Tue, Dec 22", never raw ISO; bad input -> Undated', () => {
  assert.equal(C.friendlyDate('2026-12-22'), 'Tue, Dec 22');
  assert.equal(C.friendlyDate('2026-12-01'), 'Tue, Dec 1');
  assert.equal(C.friendlyDate(null), 'Undated');
  assert.equal(C.friendlyDate('garbage'), 'Undated');
  assert.doesNotMatch(C.friendlyDate('2026-12-22'), /\d{4}-\d{2}-\d{2}/);
});

test('pounds lifted = deliveries x known owned weight; house-ball and unknown weights left out with a note', () => {
  const evs = [owned('b15', 15), owned('bnull', null), ...night('n1', 0, ['strike'], 'b15')];
  const ts = base + 50 * 60000;
  evs.push(mkEvent('shot.logged', 'n1-x1', { sessionId: 'n1', game: 2, frame: 1, roll: 1, down: 5, leave: [1, 2, 3, 4, 6], foul: false, ballId: null }, { ts }));
  evs.push(mkEvent('shot.logged', 'n1-x2', { sessionId: 'n1', game: 2, frame: 1, roll: 2, down: 2, leave: [1, 2, 3], foul: false, ballId: 'bnull' }, { ts: ts + 1000 }));
  const lb = C.poundsLifted(project(evs), 'n1');
  assert.equal(lb.counted, 12);
  assert.equal(lb.pounds, 12 * 15);
  assert.equal(lb.skipped, 2);
  assert.match(lb.note, /left out/);
  const lb2 = C.poundsLifted(project([owned('bnull', null), ...night('h1', 0, ['open'], null)]), 'h1');
  assert.equal(lb2.pounds, null, 'never guesses a weight');
  assert.match(lb2.note, /Not counted/);
});

test('trend bars: hidden until 2 real nights, last 10 window, oldest to newest, switchable metric', () => {
  const one = project([owned('b15', 15), ...night('n0', 0, ['strike'], 'b15')]);
  assert.equal(C.trendBars(one).show, false);
  const evs = [owned('b15', 15)];
  for (let i = 0; i < 12; i++) evs.push(...night('n' + i, i, ['strike'], 'b15'));
  const P = project(evs);
  const t = C.trendBars(P, 'deliveries');
  assert.equal(t.show, true);
  assert.equal(t.bars.length, 10);
  assert.equal(t.bars[0].id, 'n2');
  assert.equal(t.bars[9].id, 'n11');
  assert.ok(t.bars.every(b => b.value === 12 && b.level === 10));
  assert.ok(t.bars.every(b => /^\w{3}, \w{3} \d+$/.test(b.label)));
  const lb = C.trendBars(P, 'pounds');
  assert.equal(lb.metric, 'pounds');
  assert.equal(lb.bars[0].value, 180);
  assert.equal(C.trendBars(P, 'minutes').bars[0].value > 0, true);
});

test('stamina Game 1 -> 2 -> 3 averages, gating at 2 nights with 2+ games, warm-up pattern only at 3+ nights per side', () => {
  const evs = [owned('b15', 15), ...night('a', 0, ['strike', 'open'], 'b15'), ...night('b', 1, ['strike'], 'b15')];
  let st = C.staminaByGame(project(evs));
  assert.equal(st.show, false, 'only one night has 2+ games');
  evs.push(...night('c', 2, ['strike', 'open', 'open'], 'b15'));
  st = C.staminaByGame(project(evs));
  assert.equal(st.show, true);
  assert.deepEqual(st.positions.map(p => p.label), ['Game 1', 'Game 2', 'Game 3']);
  assert.equal(st.positions[0].avg, 300);
  assert.ok(st.positions[1].avg < 300);
  assert.match(st.sentence, /below game 1/);
  assert.equal(st.warmup, null);
  const ev2 = [owned('b15', 15)];
  for (let i = 0; i < 6; i++) {
    ev2.push(...night('w' + i, i, ['strike', 'open'], 'b15'));
    if (i < 3) ev2.push(mkEvent('fitness.warmupCompleted', 'w' + i, { steps: 5, durationSec: 120 }, { ts: base + i * DAY }));
  }
  const st2 = C.staminaByGame(project(ev2));
  assert.ok(st2.warmup, 'warm-up pattern shown with 3 per side');
  assert.equal(st2.warmup.warmNights, 3);
  assert.match(st2.warmup.text, /pattern, not proof/i);
});

test('readiness dots and recurring sore-spot counts; sample sessions never counted anywhere', () => {
  const evs = [owned('b15', 15), ...night('r1', 0, ['strike', 'open'], 'b15'), ...night('r2', 1, ['strike'], 'b15'), ...night('r3', 2, ['open'], 'b15')];
  evs.push(mkEvent('fitness.warmupCompleted', 'r1', { steps: 5 }, { ts: base }));
  evs.push(mkEvent('fitness.warmupCompleted', 'r3', { steps: 5 }, { ts: base + 2 * DAY }));
  for (const [i, sid] of [[0, 'r1'], [1, 'r2'], [2, 'r3']]) evs.push(mkEvent('fitness.soreSpotLogged', sid, { spot: 'wrist', label: 'Wrist' }, { ts: base + i * DAY + 1000 }));
  evs.push(mkEvent('fitness.soreSpotLogged', 'r3', { spot: 'shoulder', label: 'Shoulder' }, { ts: base + 2 * DAY + 2000 }));
  evs.push(mkEvent('fitness.soreSpotLogged', 'r3', { spot: 'none', label: 'Felt great' }, { ts: base + 2 * DAY + 3000 }));
  const ex = night('example-night', 3, ['strike', 'strike'], 'b15').map(e => Object.assign({}, e, { prov: { ref: 'example' } }));
  evs.push(...ex);
  evs.push(mkEvent('fitness.soreSpotLogged', 'example-night', { spot: 'knee', label: 'Knee' }, { ts: base + 3 * DAY, prov: { ref: 'example' } }));
  const P = project(evs);
  assert.equal(C.activityNights(P).length, 3);
  const r = C.readinessSummary(P);
  assert.equal(r.nights, 3);
  assert.equal(r.warmed, 2);
  assert.equal(r.text, 'Warmed up 2 of 3 nights');
  assert.equal(r.soreText, 'Wrist 3\u00d7 \u00b7 Shoulder 1\u00d7');
  assert.equal(C.trendBars(P).bars.length, 3);
  assert.ok(!C.trendBars(P).bars.some(b => b.id === 'example-night'));
  assert.equal(C.seasonActivity(P).nights, 3);
  assert.equal(C.poundsLifted(P, 'example-night').pounds, null);
});

test('Full Session Stats: series, strike/spare/single-pin %, splits, leaves, per-ball shots/avg/strikes/leaves', () => {
  const P = project([owned('b15', 15), owned('b14', 14), ...night('s1', 0, ['strike', 'open'], 'b15')]);
  const fs = C.sessionBowlingStats(P, 's1');
  assert.equal(fs.series, 300 + 90);
  assert.equal(fs.games.length, 2);
  assert.equal(fs.strikePct, 50);
  assert.equal(fs.single, 10);
  assert.equal(fs.singleMade, 0);
  assert.equal(fs.splits.n, 0);
  assert.ok(fs.leaves.some(l => l.leave === '10' && l.n === 10 && l.made === 0));
  assert.equal(fs.byBall.length, 1);
  assert.equal(fs.byBall[0].shots, 12 + 20);
  assert.equal(fs.byBall[0].strikes, 10);
  assert.equal(fs.byBall[0].avg, 195);
  assert.equal(C.sessionBowlingStats(P, 'missing'), null);
});

test('live strip parts: only real data, never dashes; hidden without bridge or when sync off', () => {
  assert.equal(liveStripParts(null), null);
  assert.equal(liveStripParts({ status: 'no_data', steps: null }), null);
  assert.equal(liveStripParts({ status: 'ok', steps: 0, heartRateAvg: null, calories: null }), null);
  assert.deepEqual(liveStripParts({ status: 'ok', steps: 1840, heartRateAvg: 118.4, calories: 96 }).map(p => p.text), ['1,840 steps', '118 bpm avg', '96 kcal']);
  assert.deepEqual(liveStripParts({ status: 'ok', steps: null, heartRateAvg: 101 }).map(p => p.text), ['101 bpm avg']);
  assert.equal(liveStripEligible({}, {}), false);
  assert.equal(liveStripEligible({ appleHealth: { enabled: true } }, { Capacitor: { Plugins: { PinWraithHealth: {} } } }), true);
  assert.equal(liveStripEligible({ appleHealth: { enabled: false } }, { Capacitor: { Plugins: { PinWraithHealth: {} } } }), false);
});
