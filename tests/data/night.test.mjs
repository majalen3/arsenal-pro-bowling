// Sim bugs 1 and 3 (docs/user-simulations.md). TEST DATA only: ids 'test-night-*'.
import test from 'node:test';
import assert from 'node:assert/strict';
import { seedEvents } from './fixtures/sample_arsenal.mjs';
import { project } from '../../js/data/project.js';
import { mkEvent } from '../../js/data/events.js';
import * as N from '../../js/cc/night.js';
import * as Q from '../../js/cc/quicklog.js';
const H = 3600e3, T0 = new Date(2026, 9, 23, 23, 50).getTime();   // 23:50 local
const night = (id, ts, extra = {}) => mkEvent('session.created', id, Object.assign({ kind: 'tonight', date: N.dayKey(ts), game: 1 }, extra), { ts });
const shot = (sid, ts, frame, down = 10) => mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame, roll: 1, down, leave: [], foul: false }, { ts });
test('night: a game that runs past midnight stays in the same session', () => {
  const sid = 'test-night-a', ev = seedEvents({ now: 1 }).concat(night(sid, T0), shot(sid, T0 + 60e3, 1), shot(sid, T0 + 120e3, 2));
  const P = project(ev), after = T0 + 20 * 60e3;   // 00:10 the next day
  assert.notEqual(N.dayKey(after), N.dayKey(T0));
  assert.equal(N.openNight(P, after), sid);
  assert.equal(N.nightInfo(P, P.sessions[sid], after).inProgress, true);
});
test('night: an unfinished game resumes after 4 h idle (≤ 24 h); a finished one does not', () => {
  const sid = 'test-night-b', P = project(seedEvents({ now: 1 }).concat(night(sid, T0), shot(sid, T0 + 1000, 1)));
  assert.equal(N.openNight(P, T0 + 6 * H), sid);
  assert.equal(N.openNight(P, T0 + 30 * H), null);
  const ev = [night('test-night-c', T0)]; for (let f = 1; f <= 12; f++) ev.push(shot('test-night-c', T0 + f * 1000, f > 10 ? 10 : f));
  const P2 = project(seedEvents({ now: 1 }).concat(ev));
  assert.equal(N.openNight(P2, T0 + 2 * H), 'test-night-c', 'within 4 h: same night');
  assert.equal(N.openNight(P2, T0 + 5 * H), null, 'game done and 4 h idle: new night');
});
test('night: "End night" closes it; ids are numbered per day', () => {
  const sid = 'test-night-d', ev = seedEvents({ now: 1 }).concat(night(sid, T0), shot(sid, T0 + 1000, 1), mkEvent('session.edited', sid, { fields: { ended: true } }, { ts: T0 + 2000 }));
  const P = project(ev);
  assert.equal(N.openNight(P, T0 + 3000), null);
  P.sessions[`night-${N.dayKey(T0)}-1`] = { id: 'x' };
  assert.equal(N.newNightId(P, T0), `night-${N.dayKey(T0)}-2`);
});
test('spare hints: lefty and the real strike stand move the numbers (sim bug 1)', () => {
  const r20 = Q.leaveHint([7], 20, 'right').keys[0].board, l20 = Q.leaveHint([7], 20, 'left').keys[0].board, l17 = Q.leaveHint([7], 17, 'left').keys[0].board;
  assert.notEqual(r20, l20); assert.equal(l17, l20 - 3);
});
test('seed: the starter arsenal keeps bowler fields the user already set (sim bug 1 root cause)', () => {
  const P = project([mkEvent('bowler.edited', 'me', { fields: { hand: 'left' } }, { ts: 5 })].concat(seedEvents({ now: 10, keep: ['hand'] })));
  assert.equal(P.bowler.hand, 'left');
  const P2 = project(seedEvents({ now: 10 })); assert.equal(P2.bowler.hand ?? null, null, 'owner 2026-10-24: the starter arsenal never sets a hand');
});

// ---- v127 (BA-30): post-night recap
import * as RC from '../../js/cc/card.js';
import { stateOf as rcState } from '../../js/cc/quicklog.js';
function rcNight(ev, sid, date, games, t, ended = true) {
  ev.push(mkEvent('session.created', sid, { kind: 'tonight', date, ended }, { ts: t++ }));
  games.forEach((frames, gi) => { const throws = [];
    frames.forEach((fr, i) => { for (const ch of fr) { const st = rcState(throws), facing = st.standing.slice(); let down, leave;
      if (ch === 'X') { down = 10; leave = []; } else if (ch === '/') { down = facing.length; leave = []; } else if (ch === '-') { down = 0; leave = facing; } else { down = +ch; leave = facing.slice(down); }
      const th = { sessionId: sid, game: gi + 1, frame: i + 1, roll: st.roll, down, leave, foul: false }; throws.push(th); ev.push(mkEvent('shot.logged', sid, th, { ts: t++ })); } }); });
  return t;
}
const RC_SP = ['9/', '9/', '9/', '9/', '9/', '9/', '9/', '9/', '9/', '9/9'];        // 190
const RC_OP = ['9-', '9-', '8/', '9-', '9/', '9-', '8-', '9/', '9-', '9-'];        // 119
const RC_X6 = ['X', 'X', 'X', 'X', 'X', 'X', '9/', '9/', '9/', '9/9'];            // 245
function rcHistory(extra = []) {
  const ev = []; let t = 1000;
  t = rcNight(ev, 'rc1', '2026-11-02', [RC_X6, RC_SP, RC_OP], t);   // 554
  t = rcNight(ev, 'rc2', '2026-11-09', [RC_SP, RC_OP, RC_SP], t);   // 499
  t = rcNight(ev, 'rc3', '2026-11-16', [RC_X6, RC_SP, RC_SP], t);   // 625
  for (const [sid, date, games] of extra) t = rcNight(ev, sid, date, games, t);
  return ev;
}
test('v127 recap: personal-best proximity for the series (off, new best, first night)', () => {
  const P = project(rcHistory());
  const a = RC.nightRecap(P, 'rc1');
  assert.equal(a.hero, 554); assert.equal(a.heroLabel, 'series');
  assert.equal(a.pb.kind, 'first'); assert.match(a.pb.text, /first logged night/);
  const b = RC.nightRecap(P, 'rc2');
  assert.equal(b.pb.kind, 'series'); assert.equal(b.pb.gap, 55); assert.equal(b.pb.record, false);
  assert.equal(b.pb.text, 'Series 499, 55 pins off your best series (554).');
  assert.equal(b.vsAvg, 499 - 185 * 3);
  const c = RC.nightRecap(P, 'rc3');
  assert.equal(c.pb.record, true); assert.equal(c.pb.text, 'New best series: 625, 71 pins over your previous best (554).');
  assert.deepEqual(c.earnedTonight, ['600 Series']);
  assert.equal(RC.nightRecap(P, 'nope'), null);
});
test('v127 recap: earlier nights only, so reopening an old night ignores later nights', () => {
  const P = project(rcHistory([['rc4', '2026-11-23', [RC_X6, RC_X6, RC_X6]]]));   // later 735
  const c = RC.nightRecap(P, 'rc3');
  assert.equal(c.pb.best, 554, 'later 735 is not the best to compare against');
  assert.equal(c.pb.record, true);
  const d = RC.nightRecap(P, 'rc4');
  assert.equal(d.pb.best, 625); assert.equal(d.pb.record, true);
});
test('v127 recap: one next target from the private trophy case, highlights, and nights under 3 games use the high game', () => {
  const P = project(rcHistory());
  const b = RC.nightRecap(P, 'rc2');
  assert.ok(b.target && b.target.name && b.target.text.startsWith('Next badge: '));
  const upTo2 = project(rcHistory().filter(e => e.entityId !== 'rc3' && !(e.data && e.data.sessionId === 'rc3')));
  assert.equal(RC.pwActiveSet(RC.pwEvaluate(RC.pwStats(upTo2), null).progress, 1)[0].badge.id, b.target.id, 'closest unearned badge as of that night');
  assert.ok(b.highlights.some(x => /strikes on/.test(x)) && b.highlights.some(x => /spare chance/.test(x)));
  assert.ok(!/streak|points|rank|leaderboard/i.test(JSON.stringify(b)), 'no streaks, points or ranks');
  const P2 = project(rcHistory([['rc5', '2026-11-23', [RC_OP, RC_SP]]]));
  const e = RC.nightRecap(P2, 'rc5');
  assert.equal(e.isSeries, false); assert.equal(e.games, 2); assert.equal(e.hero, 309); assert.equal(e.heroLabel, 'total over 2 games');
  assert.equal(e.pb.kind, 'game'); assert.equal(e.pb.best, 245); assert.equal(e.pb.text, 'High game 190, 55 pins off your best (245).');
  const ev = []; rcNight(ev, 'rcE', '2026-11-23', [], 1);
  assert.equal(RC.nightRecap(project(ev), 'rcE'), null, 'no complete games: the old Night saved line stays');
});
test('v127 recap shows only on the Night saved card after End night, never during scoring', async () => {
  const { readFileSync } = await import('node:fs');
  const nd = readFileSync(new URL('../../js/cc/nightdone.js', import.meta.url), 'utf8');
  assert.ok(nd.includes('recapBlock(R)') && nd.includes('if (!ses || !ses.ended) return null;'));
  for (const f of ['../../js/screens/tonight.js', '../../js/cc/quicklog.js', '../../js/cc/scoreui.js']) {
    const src = readFileSync(new URL(f, import.meta.url), 'utf8');
    assert.ok(!/rcRecap|recapBlock/.test(src), f + ' does not draw the recap');
  }
});
