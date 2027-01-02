// Bowler Card (TEAM_PROMPT_BOWLER_CARD.md). Synthetic sessions are TEST DATA (ids 'test-sess-*'); LaneTrax data is the anonymized fixture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seedEvents } from './fixtures/sample_arsenal.mjs';
import { project } from '../../js/data/project.js';
import { mkEvent } from '../../js/data/events.js';
import { planLaneTrax } from '../../js/data/importer.js';
import * as C from '../../js/cc/card.js';
const EXPECTED = JSON.parse(readFileSync(new URL('../fixtures/lanetrax/session-report.expected.json', import.meta.url)));
const base = () => seedEvents({ now: 1000 });
// TEST DATA: one game, frames 1..k strikes, others 9 + leave [p] then spare (made if f is odd when mixed=true).
function game(sid, k, { p = 10, mixed = false, ts = 5000, ball = 'own-test' } = {}) {
  const out = []; let t = ts;
  for (let f = 1; f <= 10; f++) {
    if (f <= k) { out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: f, roll: 1, down: 10, leave: [], ballId: ball }, { ts: t++ })); if (f === 10) { out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: 10, roll: 2, down: 10, leave: [], ballId: ball }, { ts: t++ })); out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: 10, roll: 3, down: 10, leave: [], ballId: ball }, { ts: t++ })); } continue; }
    const made = !mixed || f % 2 === 1;
    out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: f, roll: 1, down: 9, leave: [p], ballId: ball, miss: 'pocket' }, { ts: t++ }));
    out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: f, roll: 2, down: made ? 1 : 0, leave: made ? [] : [p], ballId: ball }, { ts: t++ }));
    if (f === 10 && made) out.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: 10, roll: 3, down: 9, leave: [p], ballId: ball }, { ts: t++ }));
  }
  return out;
}
test('LaneTrax levels: thresholds as published (fetched table)', () => {
  assert.equal(C.levelOf('speedSD', 0.3), 5); assert.equal(C.levelOf('speedSD', 1), 4); assert.equal(C.levelOf('speedSD', 2.01), 1);
  assert.equal(C.levelOf('rpmSD', 25), 4); assert.equal(C.levelOf('rpmSD', 100), 2); assert.equal(C.levelOf('arrows', 3), 3);
  assert.equal(C.levelOf('conversion', 90), 5); assert.equal(C.levelOf('conversion', 64.9), 2); assert.equal(C.levelOf('conversion', 39), 1);
  assert.equal(C.levelOf('conversion', null), null);
});
test('style (bowling.com ranges) and match (MOTIV rule): cited, labelled, never ranked', () => {
  assert.equal(C.styleOf(231).k, 'stroker'); assert.equal(C.styleOf(300).k, 'tweener'); assert.equal(C.styleOf(450).k, 'cranker'); assert.match(C.styleOf(150).note, /below/);
  assert.equal(C.matchOf(17, 320).k, 'matched'); assert.equal(C.matchOf(17, 250).k, 'speed-dominant'); assert.equal(C.matchOf(15, 300).k, 'rev-dominant');
  assert.deepEqual([C.matchOf(21, 500).lo, C.matchOf(21, 500).hi], [500, 550]);
});
test('walk/throwStats: strikes, single-pin conversion, opens (test data)', () => {
  const P = project(base().concat(game('test-sess-a', 4, { mixed: true })));
  const s = C.sessionsOf(P).find(x => x.id === 'test-sess-a');
  const t = s.stats.throws;
  assert.equal(t.first, 10); assert.equal(t.strikes, 4); assert.equal(t.strikePct, 40);
  assert.equal(t.single, 6); assert.equal(t.singleMade, 3); assert.equal(t.multi, 0); assert.equal(t.opens, 3); assert.equal(t.frames, 10);
  assert.deepEqual(t.leaves[0], { leave: '10', n: 6, made: 3 }); assert.equal(t.firstAvg, 9.4); assert.equal(t.carryPct, 40);
  assert.equal(s.source, 'Scored in PinWraith'); assert.equal(s.stats.games, 1);
});
test('LaneTrax fixture: session row, card numbers carry source + n + dates', () => {
  const p = planLaneTrax({ record: EXPECTED, now: 9000, deviceId: 'd' });
  const P = project(base().concat(p.events));
  const list = C.sessionsOf(P), s = list.find(x => x.agg);
  assert.equal(s.source, 'LaneTrax'); assert.equal(s.stats.ltx.shots, 90); assert.equal(s.stats.ltx.strikePct, 12.8); assert.equal(s.stats.ltx.first, 47); assert.equal(s.stats.ltx.spare, 39);
  const c = C.bowlerCard(P);
  assert.equal(c.rev.measured.v, 231.4); assert.equal(c.rev.measured.n, 90); assert.equal(c.rev.measured.dates, '2000-01-01'); assert.ok(c.rev.measured.enough);
  assert.equal(c.style.k, 'stroker'); assert.equal(c.consistency.arrows.level, 4); assert.equal(c.consistency.speed.level, 1);
  assert.equal(c.strike.ltx.v, 12.8); assert.equal(c.spare.ltx.made, 8); assert.equal(c.spare.ltx.n, 39);
  assert.match(c.tend.impactAngle.src.note, /real degrees/);
  assert.equal(c.takeaways.strength.k, 'arrows'); assert.ok(c.takeaways.leak); assert.ok(c.takeaways.drill.text.length < 140);
  const f = C.figures(c); assert.deepEqual(f.map(x => x.k), ['spare', 'strike', 'release']); for (const x of f) assert.ok(x.src);
});
test('compare: vs previous session and vs mean (test data)', () => {
  const P = project(base().concat(game('test-sess-1', 2, { ts: 5000 }), game('test-sess-2', 6, { ts: 90000 })));
  for (const [id, d] of [['test-sess-1', '2026-01-01'], ['test-sess-2', '2026-01-08']]) P.sessions[id] = { id, date: d };
  const list = C.sessionsOf(P); assert.equal(list[0].id, 'test-sess-2');
  const cmp = C.compare(list, 'test-sess-2'), st = cmp.find(x => x.k === 'strikePct');
  assert.equal(st.v, 60); assert.equal(st.prev, 20); assert.equal(st.dPrev, 40);   // v137: 10 true first balls per game (10th-frame fill ball excluded)
  assert.deepEqual(st.count, { made: 6, n: 10, what: 'first balls' }); assert.equal(st.small, true);   // C2: 10 < MIN_SHOTS -> counts, no delta
  const r = C.recapOf(list, 'test-sess-2'); if (r && r.head) assert.doesNotMatch(r.head, /points from last session/);
  const all = list.filter(x => x.stats.strikePct != null); assert.equal(st.mean, Math.round(all.reduce((s, x) => s + x.stats.strikePct, 0) / all.length * 10) / 10);
});
test('tagging a LaneTrax session to a ball feeds the advisor (aggregate gets ballId)', () => {
  const p = planLaneTrax({ record: EXPECTED, now: 9000, deviceId: 'd' });
  const sid = p.events.find(e => e.type === 'session.created').entityId;
  const P = project(base().concat(p.events, [mkEvent('session.edited', sid, { fields: { ballId: 'own-test' } }, { ts: 9999 })]));
  assert.equal(P.aggregates[0].ballId, 'own-test'); assert.equal(C.sessionsOf(P)[0].ballId, 'own-test');
});
test('empty: no invented numbers; headline says what to do', () => {
  const P = project([]); const c = C.bowlerCard(P);
  assert.ok(c.empty); assert.equal(c.takeaways, null); assert.equal(C.figures(c).length, 0); assert.match(C.headline(c).text, /Score a game|import/);
});
test('recap: one headline change, ≤2 supporting stats, one fixable focus (test data)', () => {
  const P = project(base().concat(game('test-sess-1', 2, { ts: 5000 }), game('test-sess-2', 6, { ts: 90000, mixed: true })));
  for (const [id, d] of [['test-sess-1', '2026-01-01'], ['test-sess-2', '2026-01-08']]) P.sessions[id] = { id, date: d };
  const list = C.sessionsOf(P), r = C.recapOf(list, 'test-sess-2');
  assert.match(r.head, /^\d+ game: (\d+ pins (over|under)|right on) your \d+ average\.$/); assert.ok(r.support.length <= 2);
  assert.match(r.support[0].text, /^\d+ of \d+/); assert.equal(r.support[1].label, 'Spares made'); assert.equal(r.perGame.length, 1);
  assert.match(r.focus.text, /^Next focus: the 10 pin, 2 of 4 made tonight\.$/);
  assert.doesNotMatch(JSON.stringify(r), /good job|great|awesome/i);
  const p = planLaneTrax({ record: EXPECTED, now: 9000, deviceId: 'd' }); const P2 = project(base().concat(p.events)); const l2 = C.sessionsOf(P2);
  const r2 = C.recapOf(l2, l2.find(x => x.agg).id); assert.match(r2.head, /^6 strikes on 47 first balls; 8 of 39 spares made\.$/); assert.match(r2.focus.text, /^Next focus:/);
});

test('Sim2 #10: strikes alone are not "tagged"; pocket shows only after a non-strike tag', () => {
  const ev = base(), sid = 'test-sess-pk', o = { ts: 4000 };
  ev.push(mkEvent('session.created', sid, { kind: 'tonight', date: '2026-10-20' }, o));
  let t = 4100; for (let f = 1; f <= 12; f++) ev.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: Math.min(f, 10), roll: f <= 10 ? 1 : f - 9, down: 10, leave: [] }, { ts: t++ }));
  const P = project(ev), list = C.sessionsOf(P), r = C.recapOf(list, sid);
  const st = r.support.find(x => x.k === 'strike'); assert.ok(st); assert.doesNotMatch(st.text, /tagged/);
  const P2 = project(base().concat(game('test-sess-pk2', 3)));
  const r2 = C.recapOf(C.sessionsOf(P2), 'test-sess-pk2'); assert.match(r2.support.find(x => x.k === 'strike').text, /pocket \d+ of \d+ tagged/);
});

test('Sim2 #7: the Card average leaves practice out and says so', () => {
  const ev = base(), o = { ts: 4000 };
  ev.push(mkEvent('session.created', 'test-sess-pr', { kind: 'tonight', date: '2026-10-19', event: 'practice' }, o));
  ev.push(...game('test-sess-pr', 12, { ts: 4100 }));
  const P = project(ev), c = C.bowlerCard(P), f = C.figures(c);
  assert.equal(c.practiceGames, 1); assert.equal(c.avgGames, 0); assert.equal(f.find(x => x.k === 'avg'), undefined, 'no average from practice alone');
  assert.equal(C.lastGames(P), null);
  ev.push(mkEvent('session.created', 'test-sess-lg', { kind: 'tonight', date: '2026-10-20', event: 'league' }, o));
  ev.push(...game('test-sess-lg', 0, { ts: 6000 }));
  const c2 = C.bowlerCard(project(ev)), a = C.figures(c2).find(x => x.k === 'avg');
  assert.ok(a); assert.equal(a.n, 1); assert.equal(a.src, 'your games, practice left out'); assert.equal(a.v, C.lastGames(project(ev)).avg);
});

test('Sim2 #11: untouched welcome defaults read "default (not entered)", typed values "you reported"', () => {
  const dflt = { v: 15, unit: 'mph', prov: { kind: 'user', ref: 'default' } }, dr = { v: 220, unit: 'rpm', prov: { kind: 'user', ref: 'default' } };
  const ev = base(); ev.push(mkEvent('bowler.edited', 'me', { fields: { speed: dflt, rev: dr } }, { ts: 3000 }));
  const c = C.bowlerCard(project(ev));
  assert.equal(c.speed.typed.src.label, 'default (not entered)');
  assert.equal(C.figures(c).find(x => x.k === 'release').src, 'default (not entered)');
  ev.push(mkEvent('bowler.edited', 'me', { fields: { speed: { v: 16, unit: 'mph', prov: { kind: 'user' } }, rev: { v: 300, unit: 'rpm', prov: { kind: 'user' } } } }, { ts: 3100 }));
  const c2 = C.bowlerCard(project(ev));
  assert.equal(c2.speed.typed.src.label, 'you reported'); assert.equal(C.figures(c2).find(x => x.k === 'release').src, 'you reported');
});

test('F08: leaveFocus names the leave with the lowest make rate, seen twice or more, in plain counts', async () => {
  const C = await import('../../js/cc/card.js');
  const lf = C.leaveFocus({ leaves: [{ leave: '10', n: 4, made: 1 }, { leave: '6-10', n: 3, made: 2 }, { leave: '7', n: 1, made: 0 }] });
  assert.equal(lf.leave, '10'); assert.equal(lf.text, 'Leave to work on: the 10 pin, 1 of 4 made.');
  assert.ok(!/bad|poor|weak|great|good/i.test(lf.text), 'no judging words');
  assert.equal(C.leaveFocus({ leaves: [{ leave: '10', n: 2, made: 2 }] }), null, 'all made: nothing to name');
  assert.equal(C.leaveFocus({}), null);
});

test('v114 league-game Insights verification: one complete league game (192) shows in Insights with games, average, strike % and spare %', () => {
  // Frames: X, 9/, 7-2, 8/, X, 9-0, X, X, 8/, X X X = 192.
  const frames = [[[10, []]], [[9, [9]], [1, []]], [[7, [7, 8, 9]], [2, [9]]], [[8, [8, 9]], [2, []]], [[10, []]], [[9, [9]], [0, [9]]], [[10, []]], [[10, []]], [[8, [8, 9]], [2, []]], [[10, []], [10, []], [10, []]]];
  const mk = (sid, event) => { const ev = [mkEvent('session.created', sid, { kind: 'tonight', date: '2026-12-10', event }, { ts: 5000 })]; let t = 5001;
    frames.forEach((fr, i) => fr.forEach(([down, leave], k) => ev.push(mkEvent('shot.logged', sid, { sessionId: sid, game: 1, frame: i + 1, roll: k + 1, down, leave }, { ts: t++ })))); return ev; };
  const L = C.lastGames(project(base().concat(mk('test-sess-lg114', 'league'))));
  assert.ok(L, 'league game appears in the recent-games view');
  assert.equal(L.n, 1); assert.equal(L.avg, 192); assert.equal(L.high, 192);
  assert.equal(L.scored.strikes, 5); assert.equal(L.scored.first, 10); assert.equal(L.scored.totalStrikes, 7);
  assert.equal(L.scored.spareMade, 3); assert.equal(L.scored.spare, 5);
  const Pr = C.lastGames(project(base().concat(mk('test-sess-pr114', 'practice'))));
  assert.equal(Pr, null, 'the same game as practice stays out of Insights');
});

// ---- v126 (BA-29): achievements trophy case
import { stateOf as achState } from '../../js/cc/quicklog.js';
// frames as notation: X strike, 9/ spare, 9- open, 9 misses. leaves: the pins left by a non-strike first ball (default: highest pins).
function achGame(ev, sid, game, frames, ts, leaves = {}) {
  const throws = [];
  frames.forEach((fr, i) => { const f = i + 1; let k = 0;
    for (const ch of fr) {
      const st = achState(throws), facing = st.standing.slice(); let down, leave;
      if (ch === 'X') { down = 10; leave = []; }
      else if (ch === '/') { down = facing.length; leave = []; }
      else if (ch === '-') { down = 0; leave = facing; }
      else { down = +ch; leave = (k === 0 && leaves[f]) ? leaves[f] : facing.slice(down); }
      k++;
      const th = { sessionId: sid, game, frame: f, roll: st.roll, down, leave, foul: false }; throws.push(th);
      ev.push(mkEvent('shot.logged', sid, th, { ts: ts++ }));
    } });
  return ts;
}
const SPARES = ['9/', '9/', '9/', '9/', '9/', '9/', '9/', '9/', '9/', '9/9'];   // 190, clean
const OPENS = ['9-', '9-', '9-', '9-', '9-', '9-', '9-', '9-', '9-', '9-'];    // 90
function achHistory() {
  const ev = []; let t = 100;
  const night = (sid, date, extra = {}) => ev.push(mkEvent('session.created', sid, Object.assign({ kind: 'tonight', date }, extra), { ts: t++ }));
  night('a1', '2026-10-05', { centerId: 'c1' });
  t = achGame(ev, 'a1', 1, ['X', 'X', 'X', '9/', '9/', '9/', '9/', '9/', '9/', '9/9'], t);          // turkey, clean-ish  (strikes then spares)
  t = achGame(ev, 'a1', 2, SPARES, t);
  t = achGame(ev, 'a1', 3, OPENS, t);
  night('a2', '2026-10-12');
  ev.push(mkEvent('game.logged', 'a2', { sessionId: 'a2', game: 1, score: 205, date: '2026-10-12' }, { ts: t++ }));
  ev.push(mkEvent('game.logged', 'a2', { sessionId: 'a2', game: 2, score: 150, date: '2026-10-12' }, { ts: t++ }));
  night('a3', '2026-10-26');
  t = achGame(ev, 'a3', 1, ['7-', '9/', '9/', '9/', '9/', '9/', '9/', '9/', '9/', '9/9'], t, { 1: [7, 10] });   // 7-10 missed
  t = achGame(ev, 'a3', 2, ['8/', '9/', '9/', '9/', '9/', '9/', '9/', '9/', '9/', '9/9'], t, { 1: [8, 10] });   // 8-10 split converted
  return ev;
}
test('v126 pwStats adapter reads real local history: games, series, strikes, clean games, splits, weeks, centers, bags', () => {
  const P = project(seedEvents().concat(achHistory()));
  const s = C.pwStats(P, '2026-11-02');
  assert.equal(s.games, 7, '5 pin-scored games + 2 typed totals');
  assert.equal(s.highGame, 212, 'the turkey + spares game');
  assert.ok(s.highSeries > 0 && s.highSeries <= 3 * 205, 'best 3 consecutive games in one session');
  assert.equal(s.totalStrikes, 3);
  assert.equal(s.turkeyCount, 1);
  assert.equal(s.splitConversions, 1, '8-10 converted; 7-10 missed');
  assert.equal(s.has710Split, false);
  assert.ok(s.cleanGames >= 2, 'spare games with no opens are clean');
  assert.equal(s.leagueWeeksLogged, 3, 'weeks of Oct 5, Oct 12, Oct 26');
  assert.equal(s.seasonWeeksElapsed, 5, 'Oct 5 week through Nov 2 week');
  assert.equal(s.centersVisited, 1);
  assert.equal(s.bagsPacked, 2);
  assert.ok(s.ballsOwned >= 1);
  const empty = C.pwStats(project([]), '2026-11-02');
  assert.equal(empty.games, 0); assert.equal(empty.highGame, 0); assert.equal(C.pwSeasonRate(empty), 0);
});
test('v126 weekly streak is a rate over season weeks, never a daily chain', () => {
  assert.equal(C.pwSeasonRate({ leagueWeeksLogged: 9, seasonWeeksElapsed: 10, byeWeeks: 0 }), 0.9);
  assert.equal(C.pwSeasonRate({ leagueWeeksLogged: 8, seasonWeeksElapsed: 10, byeWeeks: 1 }), 8 / 9, 'byes do not count against you');
  assert.equal(C.pwSeasonRate({ leagueWeeksLogged: 3, seasonWeeksElapsed: 2 }), 1, 'capped at 100%');
  const P = project(achHistory());
  const a = C.pwStats(P, '2026-11-02'), b = C.pwStats(P, '2026-11-16');
  assert.equal(a.leagueWeeksLogged, b.leagueWeeksLogged);
  assert.ok(C.pwSeasonRate(b) < C.pwSeasonRate(a), 'a skipped week lowers the rate');
  assert.ok(C.pwSeasonRate(b) > 0, 'nothing breaks or resets to zero');
  const badge = C.ACH_BADGES.find(x => x.id === 'season-rate-90');
  assert.equal(Math.round(badge.metric({ leagueWeeksLogged: 9, seasonWeeksElapsed: 10 })), 90);
});
test('v126 retroactive and silent on first install; later unlocks are reported once', () => {
  const P = project(seedEvents().concat(achHistory()));
  const stats = Object.assign(C.pwStats(P, '2026-10-26'), { highGame: 205 });
  const first = C.pwEvaluate(stats, null, 1000);
  assert.equal(first.silent, true);
  assert.deepEqual(first.newlyEarned, [], 'past games light up without a burst of unlocks');
  const ids = first.earned.map(b => b.id);
  for (const id of ['game-200', 'clean-1', 'split-1', 'bag-first']) assert.ok(ids.includes(id), id + ' earned from past games');
  assert.ok(Object.values(first.store.ids).every(x => x.retro === true));
  const again = C.pwEvaluate(stats, JSON.parse(JSON.stringify(first.store)), 2000);
  assert.equal(again.silent, false); assert.deepEqual(again.newlyEarned, []);
  const later = C.pwEvaluate(Object.assign({}, stats, { games: 50 }), again.store, 3000);
  assert.deepEqual(later.newlyEarned.map(b => b.id), ['games-50']);
  assert.equal(later.store.ids['games-50'].retro, false);
  const kept = C.pwEvaluate(Object.assign({}, stats, { games: 0 }), later.store, 4000);
  assert.ok(kept.store.ids['games-50'], 'an earned badge never expires');
});
test('v126 active set is at most 9, unearned and closest first; catalogue is 9 and private', () => {
  assert.ok(C.ACH_BADGES.length <= 9);
  assert.equal(C.ACH_ACTIVE_MAX, 9);
  const many = Array.from({ length: 30 }, (_, i) => ({ id: 'x' + i, fam: 'T', name: 'x' + i, desc: 'Did x', metric: s => s.v, goal: 100 }));
  const r = C.pwEvaluate({ v: 10 }, null, 1, many);
  const act = C.pwActiveSet(r.progress);
  assert.equal(act.length, 9);
  assert.equal(C.pwActiveSet(r.progress, 50).length, 9, 'callers cannot raise the cap');
  const prog = [{ badge: { id: 'a' }, pct: 20, done: false }, { badge: { id: 'b' }, pct: 80, done: false }, { badge: { id: 'c' }, pct: 100, done: true }, { badge: { id: 's', secret: true }, pct: 90, done: false }];
  assert.deepEqual(C.pwActiveSet(prog).map(p => p.badge.id), ['b', 'a']);
  const src = readFileSync(new URL('../../js/screens/card.js', import.meta.url), 'utf8');
  assert.ok(!/leaderboard|points/i.test(src.slice(src.indexOf('function trophyCase'))), 'trophy case: no rank or points; v154 medal share is earned-only and tap-only');
  assert.match(src, /data-share-medal/, 'earned medals can be shared by tap (v154)');
});
test('v140 split rule (Gate 1.2): 9-10, 8-9-10, 4-3 and [6,10] are not splits; 1-2-4-10 washout and true gaps are splits', async () => {
  const { isSplit } = await import('../../js/data/scoring.js');
  for (const l of [[6, 10], [9, 10], [8, 9, 10], [3, 4], [2, 4, 5, 8], [1, 2, 10], [10], [3, 6, 10]]) assert.equal(isSplit(l), false, l.join('-') + ' is not a split');
  for (const l of [[7, 10], [8, 10], [3, 10], [2, 7], [4, 6], [1, 2, 4, 10], [1, 3, 6, 7]]) assert.equal(isSplit(l), true, l.join('-') + ' is a split');
  const count = (leaves, second) => { const ev = [mkEvent('session.created', 'sp', { kind: 'tonight', date: '2026-11-02' }, { ts: 1 })];
    achGame(ev, 'sp', 1, [leaves.ch, '9/', '9/', '9/', '9/', '9/', '9/', '9/', '9/', '9/9'], 10, { 1: leaves.pins }); return C.pwStats(project(ev)).splitConversions; };
  assert.equal(count({ ch: '8/', pins: [6, 10] }), 0, 'converted 6-10 is a spare, not a split conversion');
  assert.equal(count({ ch: '8-', pins: [6, 10] }), 0);
  assert.equal(count({ ch: '8/', pins: [9, 10] }), 0, 'converted 9-10 is not a split conversion');
  assert.equal(count({ ch: '6/', pins: [1, 2, 4, 10] }), 1, 'converted 1-2-4-10 washout counts as a split conversion');
  assert.equal(count({ ch: '8/', pins: [8, 10] }), 1);
  assert.equal(count({ ch: '8-', pins: [8, 10] }), 0, 'a missed split is not a conversion');
});

// ---- v131 (Part B Phase 4): Pattern of the week, Season goal, games since last surface note.
test('v131 pattern of week: deterministic within an ISO week, changes across weeks, prefers full data, null on empty', async () => {
  const PD = await import('../../js/patdata.js');
  const fs = await import('node:fs');
  const j = JSON.parse(fs.readFileSync(new URL('../../data/patterns-index.json', import.meta.url)));
  const L = j.rows.map(([slug, name, series, ft, ratio, ml, src, len]) => ({ slug, name, series, ft, ratio, ml, src, len }));
  assert.equal(PD.isoWeekKey(new Date(2026, 11, 18)), 202651);
  assert.equal(PD.isoWeekKey(new Date(2027, 0, 3)), 202653); assert.equal(PD.isoWeekKey(new Date(2027, 0, 4)), 202701);
  const a = PD.patternOfWeek(L, new Date(2026, 11, 14)), b = PD.patternOfWeek(L, new Date(2026, 11, 20));
  assert.equal(a.slug, b.slug);
  const picks = new Set(); for (let w = 0; w < 52; w++) { const p = PD.patternOfWeek(L, new Date(2026, 0, 5 + w * 7)); assert.ok(p && p.ml != null, 'full data'); picks.add(p.slug); }
  assert.ok(picks.size > 30, `varies across weeks (${picks.size})`);
  assert.equal(PD.patternOfWeek([]), null);
  assert.equal(PD.patternOfWeek([{ slug: 'x', ft: 40 }]).slug, 'x');
});
test('v131 season goal: progress from non-practice games, pins to go, reached, no games, invalid goal', async () => {
  const C = await import('../../js/cc/card.js');
  const P = { sessions: {}, shots: [], scores: [{ sessionId: 's1', score: 180 }, { sessionId: 's1', score: 190 }, { sessionId: 's2', score: 300 }], games: [] };
  P.sessions.s2 = { event: 'practice' };
  assert.deepEqual(C.seasonLeagueGames(P).sort(), [180, 190]);
  const r = C.seasonGoalProgress(P, 195);
  assert.equal(r.avg, 185); assert.equal(r.n, 2); assert.equal(r.text, 'Season goal: 195 league average · currently 185 across 2 league games (10 pins to go).');
  assert.equal(C.seasonGoalProgress(P, 185).text, 'Goal reached: 185 league average across 2 league games.');
  assert.equal(C.seasonGoalProgress({ sessions: {}, shots: [], scores: [] }, 195).text, 'Season goal: 195 league average · no league games logged yet.');
  assert.equal(C.seasonGoalProgress(P, 20), null); assert.equal(C.seasonGoalProgress(P, 'abc'), null);
});
test('v131 games since surface note: total before any note, since last note/care after, singular wording', async () => {
  const ARM = await import('../../js/cc/armory.js');
  const own = { id: 'own-a', catalogId: 'r' };
  const P = { owned: { 'own-a': own }, games: [{ balls: ['own-a'], ts: 10 }, { balls: ['own-a'], ts: 20 }, { balls: ['own-b'], ts: 30 }], scores: [], gamesLogged: [], surface: [], service: [] };
  assert.equal(ARM.gamesSinceCare(P, own).text, '2 games logged with this ball; no surface note yet.');
  P.surface.push({ ballId: 'own-a', ts: 25 });
  assert.equal(ARM.gamesSinceCare(P, own).text, '0 games logged since last surface note.');
  P.games.push({ balls: ['own-a'], ts: 40 });
  assert.equal(ARM.gamesSinceCare(P, own).text, '1 game logged since last surface note.');
  P.service.push({ ballId: 'own-a', ts: 45, type: 'refresh' });
  assert.equal(ARM.gamesSinceCare(P, own).text, '0 games logged since last surface note.');
  assert.equal(ARM.gamesSinceCare({ owned: {}, games: [], surface: [], service: [] }, own), null);
});

// ---- v137 (Owner Brief A — Truth in numbers): golden first-ball test + unified example-data exclusion
import { exampleEvents, EXAMPLE_ID } from '../../js/data/seed.js';

test('v137 Brief A golden first-ball test: 7 games, 41/70 true first-ball strikes = 58.6% (10th-frame extras excluded from first-ball stats, kept in score & totalStrikes)', () => {
  // 7 complete games with 41 true first-ball strikes out of 70 true first balls (= 58.6%)
  // and 10 extra 10th-frame full-rack fill balls (4 strikes + 6 non-strikes = 45 total strikes across 80 full racks -> 56.3% under the old bug).
  const spec = [
    // [f1..f9, f10]  (each game has 10 true first balls)
    ['X','X','X','X','X','X','9/','9/','9/','XXX'],   // 7 first-ball X, +2 extra racks (2 X) = 9 total X
    ['X','X','X','X','X','9/','9/','9/','9/','XX9'],   // 6 first-ball X, +2 extra racks (1 X, 1 9) = 7 total X
    ['X','X','X','X','X','9/','9/','9/','9/','X9/'],   // 6 first-ball X, +1 extra rack (0 X, 9) = 6 total X
    ['X','X','X','X','X','9/','9/','9/','9/','9/X'],   // 5 first-ball X, +1 extra rack (1 X) = 6 total X
    ['X','X','X','X','X','9/','9/','9/','9/','9/8'],   // 5 first-ball X, +1 extra rack (0 X, 8) = 5 total X
    ['X','X','X','X','X','X','9/','9/','9/','9/7'],    // 6 first-ball X, +1 extra rack (0 X, 7) = 6 total X
    ['X','X','X','X','X','X','9/','9/','9/','X81'],    // 6 first-ball X, +1 extra rack (0 X, 8) = 6 total X
  ];
  // Check: game 1 has +2 extra racks (f10r2, f10r3); game 2 has +2 (f10r2, f10r3); game 3 has +1 (f10r2); game 4 has +1 (f10r3); game 5 has +1 (f10r3); game 6 has +1 (f10r3); game 7 has +1 (f10r2) -> 9 extra racks.
  // Make game 3 'X9-' -> wait, let's make game 7 'X8/'? No, if f10 is 'XX8', that's +2 extra racks -> total 10 extra racks!
  // Let's adjust game 7 f10 to '9/8' (+1) and game 3 f10 to 'X9/' (+1), game 1 'XXX' (+2), game 2 'XX9' (+2), game 4 '9/X' (+1), game 5 '9/8' (+1), game 6 'XX7' (+2) -> total 10 extra racks!
  // Wait: if game 6 is 5 strikes in f1..9 + 'XX7' -> 6 first-ball X, +2 extra racks (1 X, 7). Let's keep exact 41 first-ball X and 45 total X across 80 racks!
  const games7 = [
    ['X','X','X','X','X','X','9/','9/','9/','XXX'],    // 7 fb X, 9 total X, 12 racks (f10r2=10, f10r3=10)
    ['X','X','X','X','X','9/','9/','9/','9/','XX8'],   // 6 fb X, 7 total X, 12 racks (f10r2=10, f10r3=8)
    ['X','X','X','X','X','9/','9/','9/','9/','X9/'],   // 6 fb X, 6 total X, 11 racks (f10r2=9)
    ['X','X','X','X','X','9/','9/','9/','9/','9/X'],   // 5 fb X, 6 total X, 11 racks (f10r3=10)
    ['X','X','X','X','X','9/','9/','9/','9/','9/8'],   // 5 fb X, 5 total X, 11 racks (f10r3=8)
    ['X','X','X','X','X','9/','9/','9/','9/','X81'],   // 6 fb X, 6 total X, 11 racks (f10r2=8)
    ['X','X','X','X','X','9/','9/','9/','9/','X72'],   // 6 fb X, 6 total X, 11 racks? Wait: 12+12+11+11+11+11+11 = 79. Make game 6 'XX7' -> 80 racks, 46 total X; make game 4 '9/9' -> 45 total X!
  ];
  games7[3] = ['X','X','X','X','X','9/','9/','9/','9/','9/9'];  // 5 fb X, 5 total X, 11 racks (f10r3=9)
  games7[5] = ['X','X','X','X','X','9/','9/','9/','9/','XX7'];  // 6 fb X, 7 total X, 12 racks (f10r2=10, f10r3=7)
  // Verify hand totals:
  // First-ball X: 7 + 6 + 6 + 5 + 5 + 6 + 6 = 41 / 70 = 58.6%
  // Total X:      9 + 7 + 6 + 5 + 5 + 7 + 6 = 45 (old buggy denominator 80 racks => 45/80 = 56.3%)
  // True first-ball pins: 41 * 10 + 29 * 9 = 410 + 261 = 671 -> 671 / 70 = 9.5857 -> 9.6 pins
  // (Old buggy first-ball pins over 80 racks: 671 + 10+10+10+8+9+9+8+10+7+7 = 759 / 80 = 9.5)
  const ev = [mkEvent('session.created', 'gold-s1', { kind: 'tonight', date: '2026-12-19', event: 'league', ended: true }, { ts: 1000 })];
  games7.forEach((fr, idx) => achGame(ev, 'gold-s1', idx + 1, fr, 2000 + idx * 100));
  const P = project(ev);
  const sess = C.sessionsOf(P).find(s => s.id === 'gold-s1');
  const t = C.throwStats(sess.games);
  assert.equal(t.first, 70);
  assert.equal(t.strikes, 41);
  assert.equal(t.strikePct, 58.6);
  assert.equal(t.totalStrikes, 45);
  assert.equal(t.firstAvg, 9.6);
  // Bowler Card + figures match exact corrected definition
  const card = C.bowlerCard(P);
  assert.equal(card.strike.games.v, 58.6);
  assert.equal(card.strike.games.n, 70);
  const figs = C.figures(card);
  assert.equal(figs.find(f => f.k === 'strike').v, 58.6);
  assert.equal(figs.find(f => f.k === 'strike').n, 70);
  assert.equal(figs.find(f => f.k === 'firstAvg').v, 9.6);
  assert.equal(figs.find(f => f.k === 'firstAvg').n, 70);
  // Post-night recap and in-game recapOf match exact corrected definition
  const nr = C.nightRecap(P, 'gold-s1');
  assert.ok(nr.highlights.includes('41 strikes on 70 first balls'), nr.highlights.join(' | '));
  const rc = C.recapOf(C.sessionsOf(P), 'gold-s1');
  assert.match(rc.head + ' ' + rc.support.map(x => x.text).join(' '), /41 strikes on 70 first balls|41 of 70/);
  // Total strikes in pwStats keeps 10th-frame extra strikes (45)
  assert.equal(C.pwStats(P, '2026-12-19').totalStrikes, 45);
});

test('v137 Brief A: example balls, bags and nights (including a sample 300) never enter averages, trophies, night recaps or comparisons', () => {
  const exEv = exampleEvents({ now: 1000 });
  // Add an example night with a perfect 300 game (prov.ref: 'example')
  const EX = { kind: 'user', ref: 'example', importId: EXAMPLE_ID };
  exEv.push(mkEvent('session.created', 'ex-night-300', { kind: 'tonight', date: '2026-12-01', event: 'league', ended: true }, { ts: 1500, prov: EX, importId: EXAMPLE_ID }));
  const perfect = ['X','X','X','X','X','X','X','X','X','XXX'];
  achGame(exEv, 'ex-night-300', 1, perfect, 1600);
  // Tag all shots of ex-night-300 as example provenance
  for (const e of exEv) if (e.type === 'shot.logged' && e.data.sessionId === 'ex-night-300') { e.prov = EX; e.importId = EXAMPLE_ID; }
  // Now add a real night with a 190 game
  const realEv = [
    mkEvent('ownedBall.created', 'own-real-1', { catalogId: 'hy-road', name: 'Storm Hy-Road', status: 'inBag' }, { ts: 5000, prov: { kind: 'user' } }),
    mkEvent('session.created', 'real-night-1', { kind: 'tonight', date: '2026-12-19', event: 'league', ended: true }, { ts: 6000, prov: { kind: 'user' } }),
  ];
  achGame(realEv, 'real-night-1', 1, ['9/','9/','9/','9/','9/','9/','9/','9/','9/','9/9'], 6100); // 190 clean? Wait: make 1 open so Clean Machine doesn't fire from real night!
  // Replace frame 1 with 8- (open) so score < 200 and NOT clean
  const realEv2 = [
    mkEvent('ownedBall.created', 'own-real-1', { catalogId: 'hy-road', name: 'Storm Hy-Road', status: 'inBag' }, { ts: 5000, prov: { kind: 'user' } }),
    mkEvent('session.created', 'real-night-1', { kind: 'tonight', date: '2026-12-19', event: 'league', ended: true }, { ts: 6000, prov: { kind: 'user' } }),
  ];
  achGame(realEv2, 'real-night-1', 1, ['8-','9/','9/','9/','9/','9/','9/','9/','9/','9/9'], 6100); // score 179, not clean
  const P = project([...exEv, ...realEv2]);
  // 1. Default sessionsOf excludes example night; includeExample includes it and marks example: true
  assert.deepEqual(C.sessionsOf(P).map(s => s.id), ['real-night-1']);
  const allS = C.sessionsOf(P, { includeExample: true });
  assert.equal(allS.length, 2);
  assert.equal(allS.find(s => s.id === 'ex-night-300').example, true);
  assert.equal(allS.find(s => s.id === 'real-night-1').example, false);
  // 2. Bowler Card excludes sample 300
  const card = C.bowlerCard(P);
  assert.equal(card.games, 1);
  assert.equal(card.avgTrend[0].v, 179);
  // 3. nightRecap on real night NEVER compares against sample 300, treats it as first real night, and NEVER fires 200 Club / Clean Machine / First Bag Packed
  const nr = C.nightRecap(P, 'real-night-1');
  assert.ok(nr);
  assert.equal(nr.pb.kind, 'first');
  assert.doesNotMatch(nr.pb.text, /300|off your best/);
  assert.equal(nr.vsAvg, null);
  assert.ok(!nr.earnedTonight.includes('200 Club') && !nr.earnedTonight.includes('Clean Machine') && !nr.earnedTonight.includes('First Bag Packed'), nr.earnedTonight.join(', '));
  // nightRecap on example night returns null
  assert.equal(C.nightRecap(P, 'ex-night-300'), null);
  // 4. pwStats excludes sample 300, example balls, and example bags
  const st = C.pwStats(P, '2026-12-19');
  assert.equal(st.games, 1);
  assert.equal(st.highGame, 179);
  assert.equal(st.cleanGames, 0);
  assert.equal(st.ballsOwned, 1);
  assert.equal(st.bagsPacked, 0);
  const evAch = C.pwEvaluate(st, null);
  assert.ok(!evAch.earned.some(b => ['game-200','clean-1','bag-first','turkey-10'].includes(b.id)), evAch.earned.map(b => b.id).join(', '));
  // 5. recapOf & compare exclude example nights even when list includes them
  const cmp = C.compare(allS, 'real-night-1');
  assert.ok(cmp.every(m => m.prev === null && m.mean === null));
});
