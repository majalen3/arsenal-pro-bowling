// Bowler Card + session results (BC). Pure and DOM-free (node --test). Every number carries {src, n, dates}.
// Sources: LaneTrax Levels table (docs.lanetrax.app, fetched); bowling.com style ranges (search excerpt) with the USBC caveat
// that labels are not definitive (USBC 2010 study, search excerpt); MOTIV speed↔rev balance rule (search excerpt);
// USBC Rule 319a 21-game minimum (search excerpt). Anything else is labelled "app estimate".
import { stateOf } from './quicklog.js';
import { playOrder, isSplit } from '../data/scoring.js';
import { isExampleProv, isExampleSession } from '../data/seed.js';
export const SRC = {
  levels: { label: 'LaneTrax Levels table', how: 'fetched', url: 'https://docs.lanetrax.app/ios/pastsessions/past-sessions' },
  style: { label: 'bowling.com ranges: stroker 200–300, tweener 300–400, cranker 400+ rpm', how: 'search excerpt', url: 'https://www.bowling.com/knowledge-hub/bowling-balls/bowler-types/all' },
  usbcStyle: { label: 'USBC: style labels are not definitive (2010 study used 220/325/520 rpm as examples)', how: 'search excerpt', url: 'https://images.bowl.com/bowl/media/legacy/internap/bowl/usbowler/pdfs/2010/USBowler_WINTER_PDF.pdf' },
  match: { label: 'MOTIV: 17 mph ↔ 300–350 rpm is balanced; ±50 rpm per mph', how: 'search excerpt', url: 'https://www.motivbowling.com/blog/am-i-rev-or-speed-dominant.html' },
  games: { label: 'USBC Rule 319a: 21 games', how: 'search excerpt', url: 'https://bowl.com/welcome/recent-rule-changes' },
  shots: { label: 'app estimate: 30 shots', how: 'app estimate', url: null },
};
export const MIN_SHOTS = 30, MIN_GAMES = 21;
// LaneTrax Levels (fetched). Lower SD / arrows is better; conversion higher is better. Level 1 = beyond level 2.
export const LEVELS = {
  speedSD: [0.3, 1, 1.5, 2], rpmSD: [10, 25, 50, 100], arrows: [1, 2, 3, 5], conversion: [90, 80, 65, 40],
};
export function levelOf(kind, v) {
  if (v == null || !Number.isFinite(+v)) return null;
  const t = LEVELS[kind]; if (!t) return null;
  if (kind === 'conversion') { for (let i = 0; i < 4; i++) if (v >= t[i]) return 5 - i; return 1; }
  for (let i = 0; i < 4; i++) if (v <= t[i]) return 5 - i; return 1;
}
const pct = (a, b) => (b ? Math.round((a / b) * 1000) / 10 : null);
const r1 = v => (v == null ? null : Math.round(v * 10) / 10);
// Alpha fix 5 (v85): the bowler's local calendar day, never UTC (a 9 pm league night in Chicago is not tomorrow).
const dayOf = ts => { const d = new Date(ts); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const span = ds => { const d = ds.filter(Boolean).sort(); return d.length ? (d[0] === d[d.length - 1] ? d[0] : `${d[0]} – ${d[d.length - 1]}`) : null; };
// ---- deliveries of one game: each throw with rack/facing/made, via quicklog.stateOf (USBC scoring walk)
const ALL_PINS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
export function walk(throws) {
  const out = [];
  let f = 1, roll = 1, standing = ALL_PINS, m0 = null, m1 = null;
  for (let i = 0; i < throws.length; i++) {
    if (f > 10) break;
    const pm = roll === 1 ? null : roll === 2 ? m0 : m1;
    const rack = roll === 1 || (f === 10 && (pm === 'X' || pm === '/'));
    const t = throws[i], facing = standing.slice(), down = t.foul ? 0 : t.down;
    out.push({ t, frame: f, roll, rack, facing, down, strike: rack && !t.foul && down === 10, made: !rack && !t.foul && down === facing.length, leave: (t.leave || []).slice().sort((a, b) => a - b) });
    const left = t.foul ? (rack ? ALL_PINS : standing) : (t.leave || []).filter(p => standing.includes(p));
    const mark = t.foul ? 'F' : rack && down === 10 ? 'X' : !rack && down === facing.length ? '/' : down === 0 ? '-' : String(down);
    if (f < 10) {
      if (roll === 1 && mark !== 'X') { m0 = mark; roll = 2; standing = t.foul ? ALL_PINS : left; }
      else { f++; roll = 1; standing = ALL_PINS; m0 = null; m1 = null; }
    } else {
      if (roll === 1) { m0 = mark; roll = 2; standing = (mark === 'X' || t.foul) ? ALL_PINS : left; }
      else if (roll === 2) {
        m1 = mark;
        if (!(m0 === 'X' || m1 === '/')) f = 11;
        else { roll = 3; standing = (m1 === 'X' || m1 === '/' || (m0 === 'X' && t.foul)) ? ALL_PINS : left; }
      } else f = 11;
    }
  }
  return out;
}
// ---- per-throw-set stats: strikes, spares (single vs multi), opens, per-leave conversion, pocket
export function throwStats(games) {
  let first = 0, firstPins = 0, pocketNS = 0, strikes = 0, totalStrikes = 0, single = 0, singleMade = 0, multi = 0, multiMade = 0, frames = 0, opens = 0, tagged = 0, pocket = 0, leftUp = 0;
  const byLeave = {};
  for (const g of games) {
    const d = walk(g.throws);
    for (const x of d) {
      if (x.strike) totalStrikes++;
      // v137 (Brief A): true first balls only (frames 1-9 roll 1 + frame 10 roll 1 = 10 per complete game).
      // 10th-frame extra balls still count toward score and totalStrikes, never toward first-ball stats.
      if (x.roll === 1) { first++; firstPins += x.down; if (x.strike) strikes++;
        const m = x.t.miss; if (x.strike || m === 'pocket' || m === 'high' || m === 'light') { tagged++; if (x.strike || m === 'pocket') pocket++; if (!x.strike && m === 'pocket') pocketNS++; } }
      else if (!x.rack && x.facing.length) {
        const k = x.facing.join('-'); const L = byLeave[k] = byLeave[k] || { leave: k, n: 0, made: 0 }; L.n++; if (x.made) L.made++; else leftUp += x.facing.length - (x.t.foul ? 0 : Math.min(x.down, x.facing.length));
        if (x.facing.length === 1) { single++; if (x.made) singleMade++; } else { multi++; if (x.made) multiMade++; }
      }
    }
    const st = stateOf(g.throws);
    for (const f of st.frames) { if (!f.marks.length) continue; const closed = st.done || f.f < st.frame; if (!closed) continue; frames++; if (!f.marks.some(m => m === 'X' || m === '/')) opens++; }
  }
  const spare = single + multi, spareMade = singleMade + multiMade;
  return { first, strikes, totalStrikes, strikePct: pct(strikes, first), firstAvg: first ? r1(firstPins / first) : null, carryN: strikes + pocketNS, carryPct: pocket && tagged > strikes ? pct(strikes, strikes + pocketNS) : null, spare, spareMade, sparePct: pct(spareMade, spare), single, singleMade, singlePct: pct(singleMade, single),
    multi, multiMade, multiPct: pct(multiMade, multi), leftUp, frames, opens, openPct: pct(opens, frames), tagged, pocket, pocketPct: pct(pocket, tagged),
    leaves: Object.values(byLeave).sort((a, b) => b.n - a.n || (a.leave < b.leave ? -1 : 1)) };
}
// ---- sessions: quick-log/CSV games and LaneTrax aggregates, one row per session id
export function sessionsOf(P, { includeExample = false } = {}) {
  const S = {}, exS = id => isExampleSession(P, id), skip = (item, sid) => !includeExample && (isExampleProv(item) || exS(sid));
  const get = id => (S[id] = S[id] || { id, games: [], scores: [], agg: null, ts: 0, date: null, meta: (P.sessions || {})[id] || {} });
  const byGame = {};
  for (const s of P.shots || []) if (s.frame != null && s.sessionId && !skip(s, s.sessionId)) { const k = s.sessionId + '#' + (s.game || 1); (byGame[k] = byGame[k] || { sessionId: s.sessionId, game: s.game || 1, throws: [], balls: new Set(), ts: 0 }); byGame[k].throws.push(s); if (s.ballId) byGame[k].balls.add(s.ballId); byGame[k].ts = Math.max(byGame[k].ts, s.ts); }
  for (const g of Object.values(byGame)) { g.throws = playOrder(g.throws); const x = get(g.sessionId); const st = stateOf(g.throws); x.games.push({ game: g.game, throws: g.throws, balls: [...g.balls].sort(), score: st.ok ? st.total : null, complete: !!(st.ok && st.complete), frames: st.frames, ts: g.ts }); x.ts = Math.max(x.ts, g.ts); }
  for (const sc of P.scores || []) if (sc.sessionId && !skip(sc, sc.sessionId)) { const x = get(sc.sessionId); x.scores.push(sc); x.ts = Math.max(x.ts, sc.ts); if (sc.date) x.date = x.date || sc.date; }
  for (const a of P.aggregates || []) if (a.sessionId && !skip(a, a.sessionId)) { const x = get(a.sessionId); x.agg = a; x.ts = Math.max(x.ts, a.ts); x.date = a.date || x.date; }
  for (const m of P.measurements || []) if (m.sessionId && m.source === 'ruby' && !skip(m, m.sessionId)) {
    const x = get(m.sessionId);
    x.ruby = (x.ruby || 0) + 1;
    x.ts = Math.max(x.ts, m.ts || 0);
    x.date = x.date || m.date || null;
    if (!x.ballId && m.ballId) x.ballId = m.ballId;
  }
  return Object.values(S).map(x => {
    x.games.sort((a, b) => a.game - b.game);
    x.date = x.meta.date || x.date || (x.ts ? dayOf(x.ts) : null);
    x.source = x.agg ? 'LaneTrax' : (x.meta.source === 'Ruby' || x.ruby) && !x.games.length && !x.scores.length ? 'Ruby' : x.games.length ? 'Scored in PinWraith' : x.scores.some(s => s.importId) ? 'CSV import' : 'Logged scores';
    x.ballId = x.ballId || x.meta.ballId || (x.agg && x.agg.ballId) || null;
    x.example = exS(x.id);
    x.stats = statsOf(x);
    return x;
  }).filter(x => x.games.length || x.scores.length || x.agg || x.ruby).sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.ts - a.ts);
}
export function statsOf(x) {
  const scores = [...x.games.filter(g => g.complete && g.score != null).map(g => g.score), ...x.scores.map(s => +s.score).filter(Number.isFinite)];
  const t = x.games.length ? throwStats(x.games) : null, a = x.agg, o = a && a.outcomes || {};
  const out = { games: scores.length, series: scores.length ? scores.reduce((s, v) => s + v, 0) : null, avg: scores.length ? Math.round(scores.reduce((s, v) => s + v, 0) / scores.length) : null, high: scores.length ? Math.max(...scores) : null, throws: t };
  if (a) {
    const K = k => (a.kpis || []).find(z => z.key === k), first = o.strikes && o.leaves ? o.strikes.n + o.leaves.n : null, spare = o.madeSpares && o.missedSpares ? o.madeSpares.n + o.missedSpares.n : null;
    out.ltx = { shots: a.totalShots ?? null, first, strikes: o.strikes ? o.strikes.n : null, strikePct: o.strikes ? o.strikes.pct : null, spare, spareMade: o.madeSpares ? o.madeSpares.n : null, sparePct: o.madeSpares ? o.madeSpares.pct : null,
      rev: K('revRate') ? K('revRate').value : null, impactSpeed: K('impactSpeed') ? K('impactSpeed').value : null, arrows: K('arrowsDifference') ? K('arrowsDifference').value : null,
      levels: Object.fromEntries((a.kpis || []).filter(k => k.key).map(k => [k.key, k.level])), summary: a.summary || {}, warnings: a.warnings || [] };
  }
  out.strikePct = t && t.first ? t.strikePct : out.ltx ? out.ltx.strikePct : null;
  out.sparePct = t && t.spare ? t.sparePct : out.ltx ? out.ltx.sparePct : null;
  out.openPct = t && t.frames ? t.openPct : null;
  return out;
}
// Comparison: this session vs the previous session that has the metric, and vs the mean of all sessions with it.
export const METRICS = [['avg', 'Average', ''], ['strikePct', 'Strikes', '%'], ['sparePct', 'Spares made', '%'], ['openPct', 'Open frames', '%']];
// The count behind a session rate (strikes of first balls, spares made of chances, opens of frames).
export function countOf(st, k) {
  const t = st.throws, l = st.ltx;
  if (k === 'strikePct') return t && t.first ? { made: t.strikes, n: t.first, what: 'first balls' } : l && l.first ? { made: l.strikes, n: l.first, what: 'first balls' } : null;
  if (k === 'sparePct') return t && t.spare ? { made: t.spareMade, n: t.spare, what: 'chances' } : l && l.spare ? { made: l.spareMade, n: l.spare, what: 'chances' } : null;
  if (k === 'openPct') return t && t.frames ? { made: t.opens, n: t.frames, what: 'frames' } : null;
  return null;
}
export function compare(list, id) {
  const i = list.findIndex(x => x.id === id); if (i < 0) return [];
  const me = list[i], older = list.slice(i + 1).filter(x => !x.example);
  return METRICS.map(([k, label, unit]) => {
    const v = me.stats[k]; if (v == null) return null;
    const prev = older.find(x => x.stats[k] != null), all = list.filter(x => (x.id === id || !x.example) && x.stats[k] != null);
    const mean = all.length > 1 ? r1(all.reduce((s, x) => s + x.stats[k], 0) / all.length) : null;
    // Clutter audit C2: each rate carries its count; `small` = fewer than MIN_SHOTS chances tonight or last time (show counts, no deltas).
    const c = countOf(me.stats, k), pc = prev ? countOf(prev.stats, k) : null, small = unit === '%' && (!c || c.n < MIN_SHOTS || (pc && pc.n < MIN_SHOTS));
    return { k, label, unit, v, prev: prev ? prev.stats[k] : null, prevDate: prev ? prev.date : null, dPrev: prev ? r1(v - prev.stats[k]) : null, mean, dMean: mean != null ? r1(v - mean) : null, nSessions: all.length, count: c, small };
  }).filter(Boolean);
}
// ---- style / match (cited rules only)
export function styleOf(rev) {
  if (rev == null) return null;
  const k = rev >= 400 ? 'cranker' : rev >= 300 ? 'tweener' : 'stroker';
  return { k, note: rev < 200 ? 'below the published 200 rpm floor' : null, src: SRC.style };
}
export function matchOf(speed, rev) {
  if (speed == null || rev == null) return null;
  const lo = Math.round(300 + 50 * (speed - 17)), hi = Math.round(350 + 50 * (speed - 17));
  return { k: rev < lo ? 'speed-dominant' : rev > hi ? 'rev-dominant' : 'matched', lo, hi, src: SRC.match };
}
// Shot-weighted mean of a number across aggregates. Returns {v, n, sessions, dates}.
function wmean(aggs, pick) {
  let s = 0, n = 0; const used = [];
  for (const a of aggs) { const v = pick(a); const w = a.totalShots || 0; if (v == null || !Number.isFinite(+v) || !w) continue; s += v * w; n += w; used.push(a); }
  return n ? { v: r1(s / n), n, sessions: used.length, dates: span(used.map(a => a.date)), ids: used.map(a => a.sessionId) } : null;
}
const fv = f => (f == null ? null : typeof f === 'object' ? (f.v == null || f.v === '' ? null : +f.v) : +f);
// ---- the card
export function bowlerCard(P, opts = {}) {
  const list = (opts.sessions || sessionsOf(P)).filter(x => !x.example && !isExampleSession(P, x.id)), aggs = (P.aggregates || []).filter(a => a.source === 'LaneTrax' && !isExampleProv(a) && !isExampleSession(P, a.sessionId));
  const b = Object.assign({}, opts.profile || {}, P.bowler || {}), typed = (k, u) => fv(b[k]) == null ? null : { v: fv(b[k]), unit: u, src: b[k] && b[k].prov && b[k].prov.kind === 'device' ? { label: b[k].prov.label || 'device', how: 'measured, accepted by you' } : b[k] && b[k].prov && b[k].prov.ref === 'default' ? { label: 'default (not entered)', how: 'default' } : { label: 'you reported', how: 'typed' }, n: null, dates: null };
  const S = k => a => a.summary && a.summary[k] && (a.summary[k].unit === 'mph' || a.summary[k].unit === 'board' || a.summary[k].unit === 'ft' || a.summary[k].unit === '°') ? a.summary[k].mean : null;
  const KPI = k => a => { const x = (a.kpis || []).find(z => z.key === k); return x ? x.value : null; };
  const mk = (m, unit, src) => m ? { v: m.v, unit, src, n: m.n, nLabel: `${m.n} shot${m.n === 1 ? '' : 's'}, ${m.sessions} session${m.sessions === 1 ? '' : 's'}`, dates: m.dates, enough: m.n >= MIN_SHOTS } : null;
  const ltxSrc = { label: 'LaneTrax session report', how: 'imported' };
  const speedM = mk(wmean(aggs, S('launchSpeed')) || wmean(aggs, S('averageSpeed')), 'mph', Object.assign({ at: wmean(aggs, S('launchSpeed')) ? 'launch' : 'average' }, ltxSrc));
  const revM = mk(wmean(aggs, KPI('revRate')), 'rpm', ltxSrc);
  const speedT = typed('speed', 'mph'), revT = typed('rev', 'rpm');
  const speed = { typed: speedT, measured: speedM }, rev = { typed: revT, measured: revM };
  const sv = speedM ? speedM.v : speedT && speedT.v, rv = revM ? revM.v : revT && revT.v;
  const style = rv != null ? Object.assign(styleOf(rv), { from: revM ? 'measured' : 'typed', typed: b.style || null }) : null;
  const match = matchOf(sv, rv);
  const release = { tilt: typed('tilt', '°'), rotation: typed('rotation', '°'), pap: b.pap ? { v: typeof b.pap === 'object' ? b.pap.v : b.pap, unit: 'in', src: { label: 'you reported', how: 'typed' } } : null };
  // consistency (LaneTrax levels from the latest report that has them; the level itself is LaneTrax's)
  const lastAgg = aggs.slice().sort((a, b) => (b.date || '').localeCompare(a.date || ''))[0] || null;
  const lvl = k => { const x = lastAgg && (lastAgg.kpis || []).find(z => z.key === k); return x ? { level: x.level, v: x.value, unit: x.unit, metric: x.metric || x.label, date: lastAgg.date, n: lastAgg.totalShots } : null; };
  const consistency = lastAgg ? { speed: lvl('impactSpeed'), rpm: lvl('revRate'), arrows: lvl('arrowsDifference'), conversion: lvl('conversionRate'), src: SRC.levels } : null;
  // results from scored games (all sessions) and LaneTrax outcomes
  // Clutter audit #4: finished games only (a game in progress joins when it ends), the same games Insights counts.
  const allGames = list.flatMap(x => x.games).filter(g => g.complete), T = allGames.length ? throwStats(allGames) : null;
  const gDates = span(list.filter(x => x.games.length).map(x => x.date));
  const gSessions = list.filter(x => x.games.length).length;
  const ltxOut = aggs.reduce((s, a) => { const o = a.outcomes || {}; if (o.strikes && o.leaves) { s.first += o.strikes.n + o.leaves.n; s.strikes += o.strikes.n; } if (o.madeSpares && o.missedSpares) { s.spare += o.madeSpares.n + o.missedSpares.n; s.made += o.madeSpares.n; } return s; }, { first: 0, strikes: 0, spare: 0, made: 0 });
  const ltxDates = span(aggs.map(a => a.date));
  const strike = { games: T && T.first ? { v: T.strikePct, n: T.first, nLabel: `${T.first} first balls, ${gSessions} session${gSessions === 1 ? '' : 's'}`, dates: gDates, src: { label: 'your scored games', how: 'logged' } } : null,
    ltx: ltxOut.first ? { v: pct(ltxOut.strikes, ltxOut.first), n: ltxOut.first, nLabel: `${ltxOut.first} first balls, ${aggs.length} report${aggs.length === 1 ? '' : 's'}`, dates: ltxDates, src: ltxSrc } : null };
  const spare = { single: T && T.single ? { v: T.singlePct, made: T.singleMade, n: T.single, dates: gDates, src: { label: 'your scored games', how: 'logged' } } : null,
    multi: T && T.multi ? { v: T.multiPct, made: T.multiMade, n: T.multi, dates: gDates, src: { label: 'your scored games', how: 'logged' } } : null,
    ltx: ltxOut.spare ? { v: pct(ltxOut.made, ltxOut.spare), made: ltxOut.made, n: ltxOut.spare, dates: ltxDates, src: ltxSrc } : null };
  const accuracy = { arrows: mk(wmean(aggs, KPI('arrowsDifference')), 'boards', Object.assign({ note: 'LaneTrax "Arrows": mean of the closest 50% of arrow differences' }, ltxSrc)),
    pocket: T && T.tagged > T.strikes ? { v: T.pocketPct, n: T.tagged, dates: gDates, src: { label: 'your "First ball hit" tags + strikes', how: 'logged' } } : null };
  const tend = { breakpointBoard: mk(wmean(aggs, S('breakpointBoard')), 'board', ltxSrc), breakpointDistance: mk(wmean(aggs, S('breakpointDistance')), 'ft', ltxSrc),
    entryBoard: mk(wmean(aggs, S('entryBoard')), 'board', ltxSrc), impactAngle: mk(wmean(aggs, S('impactAngle')), '°', Object.assign({ note: 'measured by LaneTrax (real degrees), not the app model' }, ltxSrc)) };
  const trend = list.slice().reverse().map(x => {
    const done = (x.games || []).filter(g => g.complete);
    const t = done.length ? throwStats(done) : null;
    const v = t && t.first ? t.strikePct : x.stats.ltx ? x.stats.ltx.strikePct : null;
    return v != null ? { date: x.date, v, src: x.source } : null;
  }).filter(Boolean);
  // Sim2 #7: the average leaves practice out (USBC averages are certified play only), the same as Insights' last 10 games.
  const isPr = x => (x.meta && x.meta.event) === 'practice', gN = l => l.reduce((s, x) => s + x.stats.games, 0);
  const avgTrend = list.slice().reverse().filter(x => !isPr(x) && x.stats.avg != null).map(x => ({ date: x.date, v: x.stats.avg }));
  const gamesN = gN(list), avgGames = gN(list.filter(x => !isPr(x))), practiceGames = gN(list.filter(isPr));
  const card = { throws: T, speed, rev, style, match, release, consistency, strike, spare, accuracy, tend, trend, avgTrend, games: gamesN, avgGames, practiceGames, sessions: list.length, leaves: T ? T.leaves : [], src: SRC };
  card.takeaways = takeaways(card);
  card.empty = !list.length && !speedT && !revT;
  return card;
}
// Three coach takeaways from levels (LaneTrax thresholds, cited). Conversion from scored games is levelled with the same table.
const DRILL = {
  conversion: (c) => { const L = (c.leaves || []).filter(l => l.n >= 2).sort((a, b) => (a.made / a.n) - (b.made / b.n))[0]; return L ? `Spare drill: 10 shots at the ${L.leave} (${L.made}/${L.n} so far), cross-lane.` : 'Spare drill: 10 shots at the 10 pin and 10 at the 7 pin, cross-lane.'; },
  speed: () => 'Speed drill: 10 shots at one target, note the mph each time. Level 4 is ≤1 mph spread.',
  rpm: () => 'Release drill: 10 shots with the same hand position. Level 4 is ≤25 rpm spread.',
  arrows: () => 'Target drill: 10 shots at one arrow. Level 4 is ≤2 boards average miss.',
};
const NAME = { conversion: 'Spare conversion', speed: 'Speed control', rpm: 'Rev consistency', arrows: 'Accuracy at the arrows' };
export function takeaways(c) {
  const cand = [];
  const conv = c.spare.single || c.spare.multi ? (() => { const n = (c.spare.single ? c.spare.single.n : 0) + (c.spare.multi ? c.spare.multi.n : 0), m = (c.spare.single ? c.spare.single.made : 0) + (c.spare.multi ? c.spare.multi.made : 0); return { v: pct(m, n), n, made: m }; })() : c.spare.ltx;
  if (conv && conv.n) cand.push({ k: 'conversion', level: levelOf('conversion', conv.v), text: `${conv.made} of ${conv.n} spare${conv.n === 1 ? '' : 's'} made, ${Math.round(conv.v)}%` });   // C5: no nested parentheses, whole percent
  if (c.consistency) for (const [k, key] of [['speed', 'speed'], ['rpm', 'rpm'], ['arrows', 'arrows']]) { const x = c.consistency[key]; if (x && x.level) cand.push({ k, level: x.level, text: `${x.metric ? x.metric.toLowerCase() + ' ' : ''}${x.v} ${x.unit}, LaneTrax ${x.date}` }); }
  if (!cand.length) return null;
  const sorted = cand.slice().sort((a, b) => b.level - a.level || a.k.localeCompare(b.k));
  const best = sorted[0], worst = sorted[sorted.length - 1];
  const out = { strength: { k: best.k, text: `${NAME[best.k]}: Level ${best.level} of 5 (${best.text}).` }, src: SRC.levels };
  if (worst !== best) out.leak = { k: worst.k, text: `${NAME[worst.k]}: Level ${worst.level} of 5 (${worst.text}).` };
  else out.leak = null;
  const focus = out.leak ? out.leak.k : best.k;
  out.drill = { k: focus, text: DRILL[focus](c), rule: 'app drill (team rule)' };
  return out;
}
// One plain-language headline for the top of the card (owner rule: one takeaway, few numbers up front).
export function headline(c) {
  if (c.takeaways && c.takeaways.leak) return { text: c.takeaways.leak.text.replace(/\.$/, '') + '. ' + c.takeaways.drill.text.split('.')[0] + '.', k: c.takeaways.drill.k };
  if (c.takeaways) return { text: c.takeaways.strength.text, k: c.takeaways.strength.k };
  if (c.empty) return { text: 'Score a game from Strike line or import a LaneTrax report to fill your card.', k: 'empty' };
  // v110 A-5: a scored game (even a practice night or a score without frames) is data, so never ask to score a game again.
  if (c.games > 0) return c.practiceGames > 0 && c.practiceGames === c.games
    ? { text: 'Practice games are logged. Strikes and spares appear here when you score frames; the average counts league and tournament games only.', k: 'logged' }
    : { text: 'Games are logged. Strikes and spares appear here when you score frames.', k: 'logged' };
  return { text: 'Strikes and spares appear here when you finish a game.', k: 'thin' };
}
// F08: the one leave to work on, from every scored throw on the card (same rule as the recap's next focus): the leave seen
// at least twice with the lowest make rate. Informational, non-evaluative: names the leave and the count, nothing else.
export const leaveName = k => k.includes('-') ? `${k} leave` : `${k} pin`;
export function leaveFocus(c) {
  const L = (c.leaves || []).filter(l => l.n >= 2 && l.made < l.n).sort((a, b) => (a.made / a.n) - (b.made / b.n) || b.n - a.n)[0];
  return L ? { leave: L.leave, made: L.made, n: L.n, text: `Leave to work on: the ${leaveName(L.leave)}, ${L.made} of ${L.n} made.` } : null;
}
// Headline figures, in the order league bowlers check them (average, spares, single pins, first ball, carry, strikes);
// each passes usability (plain bowling words) + applicability (changes a decision). Speed/rev feed ball choice. Max 6.
export function figures(c) {
  const out = [], T = c.throws;
  if (c.avgTrend.length) { const avg = Math.round(c.avgTrend.reduce((s, x) => s + x.v, 0) / c.avgTrend.length); out.push({ k: 'avg', label: 'Average', v: avg, unit: '', n: c.avgGames != null ? c.avgGames : c.games, nUnit: (c.avgGames != null ? c.avgGames : c.games) === 1 ? 'game' : 'games', src: c.practiceGames ? 'your games, practice left out' : 'your games', why: 'league average, handicap' }); }
  if (c.spare.single) out.push({ k: 'single', label: 'Single-pin spares', v: c.spare.single.v, unit: '%', n: c.spare.single.n, nUnit: 'chances', src: c.spare.single.src.label, why: 'spare approach' });
  else if (c.spare.ltx) out.push({ k: 'spare', label: 'Spares made', v: c.spare.ltx.v, unit: '%', n: c.spare.ltx.n, nUnit: 'chances', src: c.spare.ltx.src.label, why: 'spare approach' });
  if (T && T.firstAvg != null) out.push({ k: 'firstAvg', label: 'First-ball average', v: T.firstAvg, unit: 'pins', n: T.first, nUnit: T && T.first === 1 ? 'first ball' : 'first balls', src: 'your scored games', why: 'line and ball choice' });
  if (T && T.carryPct != null && T.carryN >= 5) out.push({ k: 'carry', label: 'Carry', v: T.carryPct, unit: '%', n: T.carryN, nUnit: 'pocket hits', src: 'strikes ÷ pocket hits you tagged', why: 'ball change vs line change' });
  const st = c.strike.games || c.strike.ltx; if (st) out.push({ k: 'strike', label: 'Strikes', v: st.v, unit: '%', n: st.n, nUnit: st.n === 1 ? 'first ball' : 'first balls', src: st.src.label, why: 'scoring pace' });
  const rv = c.rev.measured || c.rev.typed, sp = c.speed.measured || c.speed.typed;
  if (sp && rv) out.push({ k: 'release', label: 'Speed · revs', v: `${sp.v} mph · ${Math.round(rv.v)}`, unit: 'rpm', n: (c.rev.measured || {}).n || null, nUnit: 'shots', src: c.rev.measured ? 'LaneTrax' : [c.speed.typed, c.rev.typed].some(x => x && x.src.how === 'default') ? 'default (not entered)' : 'you reported', why: 'ball choice' });
  for (const f of out) if (f.n === 1 && f.nUnit) f.nUnit = f.nUnit.replace(/s$/, '');
  return out.slice(0, 6);
}
// Session recap (after a session): ONE headline change, ≤2 supporting stats, ONE next focus. Informational, never praise.
const PLURAL = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function focusOf(stats) {
  const t = stats.throws;
  const L = t && t.leaves.filter(l => l.n >= 2 && l.made < l.n).sort((a, b) => (a.made / a.n) - (b.made / b.n) || b.n - a.n)[0];
  if (L) return { k: 'leave', leave: L.leave, text: `Next focus: the ${L.leave.includes('-') ? L.leave + ' leave' : L.leave + ' pin'}, ${L.made} of ${L.n} made tonight.` };
  if (stats.ltx) { const lv = stats.ltx.levels || {}, order = [['conversionRate', 'conversion'], ['impactSpeed', 'speed'], ['revRate', 'rpm'], ['arrowsDifference', 'arrows']].filter(([k]) => lv[k]).sort((a, b) => lv[a[0]] - lv[b[0]]);
    if (order.length) { const k = order[0][1]; return { k, text: 'Next focus: ' + DRILL[k]({ leaves: [] }).replace(/^[A-Z][a-z]+ drill: /, '') }; } }
  return null;
}
// opts.myAvg: the league average typed in Team setup (sim2 #8). Used only when no other sessions give an average, and named as typed.
export function recapOf(list, id, { myAvg = null } = {}) {
  const me = list.find(x => x.id === id); if (!me) return null;
  const s = me.stats, t = s.throws, cmp = compare(list, id), by = k => cmp.find(x => x.k === k);
  const word = { strikePct: 'Strikes', sparePct: 'Spares made', openPct: 'Open frames' };
  let head = null;
  const a = by('avg');
  // Sim bug 7: lead with the series against the bowler's average (other sessions), the number league bowlers check first.
  const done = me.games.filter(g => g.complete && g.score != null);
  const oth = list.filter(x => x.id !== id && !x.example && x.stats.avg != null && x.stats.games), og = oth.reduce((n, x) => n + x.stats.games, 0);
  if (done.length && og) { const ser = done.reduce((x, g) => x + g.score, 0), base = Math.round(oth.reduce((n, x) => n + x.stats.avg * x.stats.games, 0) / og), d = ser - base * done.length;
    head = done.length === 1 ? `${ser} game: ${d === 0 ? 'right on' : Math.abs(d) + ' pins ' + (d > 0 ? 'over' : 'under')} your ${base} average.`
      : `${ser} series over ${done.length} games: ${d === 0 ? 'right on' : Math.abs(d) + ' pins ' + (d > 0 ? 'over' : 'under')} your ${base} average (${base * done.length}).`; }
  const typed = Number.isFinite(+myAvg) && +myAvg > 0 ? Math.round(+myAvg) : null;
  if (!head && done.length && typed) { const ser = done.reduce((x, g) => x + g.score, 0), d = ser - typed * done.length, vs = d === 0 ? 'right on' : Math.abs(d) + ' pins ' + (d > 0 ? 'over' : 'under');
    head = done.length === 1 ? `${ser} game: ${vs} your ${typed} league average (typed in Team setup).`
      : `${ser} series over ${done.length} games: ${vs} your ${typed} league average (${typed * done.length}, typed in Team setup).`; }
  if (!head && a && a.dPrev != null && Math.abs(a.dPrev) >= 5) head = `${a.v} average, ${Math.abs(Math.round(a.dPrev))} pins ${a.dPrev > 0 ? 'over' : 'under'} last session (${a.prev}).`;
  if (!head) for (const k of ['sparePct', 'strikePct', 'openPct']) { const x = by(k); if (x && !x.small && x.dPrev != null && Math.abs(x.dPrev) >= 5) { head = `${word[k]}: ${Math.round(x.v)}%, ${x.dPrev > 0 ? 'up' : 'down'} ${Math.abs(Math.round(x.dPrev))} points from last session.`; break; } }   // C2: only on enough chances
  if (!head && a && a.dPrev != null) head = `${a.v} average, about the same as last session (${a.prev}).`;
  if (!head) head = s.avg != null ? `${s.avg} average over ${PLURAL(s.games, 'game')}${s.high != null && s.games > 1 ? `, high ${s.high}` : ''}.`
    : s.ltx ? `${PLURAL(s.ltx.strikes, 'strike')} on ${PLURAL(s.ltx.first, 'first ball')}; ${s.ltx.spareMade} of ${s.ltx.spare} spares made.` : t ? `${PLURAL(t.strikes, 'strike')} on ${PLURAL(t.first, 'first ball')}.` : me.ruby ? `${me.ruby} Ruby sensor shot${me.ruby === 1 ? '' : 's'} imported.` : 'Session saved.';
  const sup = [];
  // Sim2 #10: the pocket part shows only once a non-strike first ball is tagged (strikes alone are not tags).
  // Sim bug 7: first-ball strikes (pocket when tagged) and spares made with the pins they left, each with its sample size.
  if (t && t.first) sup.push({ k: 'strike', label: 'First-ball strikes', text: `${t.strikes} of ${t.first}` + (t.tagged > t.strikes ? ` \u00b7 pocket ${t.pocket} of ${t.tagged} tagged` : '') });
  if (t && t.spare) sup.push({ k: 'spare', label: 'Spares made', text: `${t.spareMade} of ${t.spare}` + (t.leftUp ? ` \u00b7 ${t.leftUp} ${t.leftUp === 1 ? 'pin' : 'pins'} left on misses` : '') });
  else if (!t && s.ltx && s.ltx.spare) sup.push({ k: 'spare', label: 'Spares made', text: `${s.ltx.spareMade} of ${s.ltx.spare}` });
  if (!t && s.ltx && s.ltx.first) sup.push({ k: 'strike', label: 'Strikes', text: `${s.ltx.strikes} of ${s.ltx.first}` });
  // Per game: score, balls thrown and moves (lane reads logged while the game was open + ball changes). Shown behind a tap.
  const reads = (me.meta && me.meta.reads) || [];
  const perGame = me.games.map(g => { const ts = g.throws.map(x => x.ts).filter(Number.isFinite), a0 = ts.length ? Math.min(...ts) : 0, a1 = ts.length ? Math.max(...ts) : 0;
    let ch = 0; for (let i = 1; i < g.throws.length; i++) if (g.throws[i].ballId && g.throws[i - 1].ballId && g.throws[i].ballId !== g.throws[i - 1].ballId) ch++;
    return { game: g.game, score: g.complete ? g.score : null, balls: g.balls, moves: reads.filter(r => r.ts >= a0 && r.ts <= a1).length + ch, throws: g.throws.length }; });
  return { head, support: sup.slice(0, 2), focus: focusOf(s), cmp, perGame };
}
// Insights lead (sim bug 7): the last N finished games, practice nights left out. Scored games carry strikes/spares; logged
// scores carry the score only. Every figure comes with its sample size.
export function lastGames(P, n = 10) {
  const out = [];
  for (const s of sessionsOf(P)) {
    if ((s.meta && s.meta.event) === 'practice') continue;
    for (const g of s.games.slice().reverse()) if (g.complete && g.score != null) out.push({ score: g.score, ts: g.ts, game: g, date: s.date });
    for (const x of s.scores.slice().reverse()) if (Number.isFinite(+x.score)) out.push({ score: +x.score, ts: x.ts || s.ts, date: s.date });
  }
  out.sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.ts - a.ts);
  const L = out.slice(0, n); if (!L.length) return null;
  const sc = L.map(x => x.score), t = throwStats(L.filter(x => x.game).map(x => x.game));
  return { n: L.length, avg: Math.round(sc.reduce((a, b) => a + b, 0) / sc.length), high: Math.max(...sc), low: Math.min(...sc), scored: t.first ? t : null, scoredGames: L.filter(x => x.game).length };
}
// ---- scoring fix 3: one session's throws by ball (first balls, strikes, spare chances made) and the games CSV rows.
export function byBall(games) {
  const B = {};
  for (const g of games) for (const x of walk(g.throws)) {
    const k = x.t.ballId || '', b = B[k] = B[k] || { ballId: x.t.ballId || null, first: 0, strikes: 0, spare: 0, spareMade: 0, games: new Set() };
    b.games.add(g.game);
    if (x.roll === 1) { b.first++; if (x.strike) b.strikes++; } else if (!x.rack && x.facing.length) { b.spare++; if (x.made) b.spareMade++; }
  }
  return Object.values(B).map(b => Object.assign(b, { games: b.games.size })).sort((a, b) => (b.first + b.spare) - (a.first + a.spare));
}
// One row per scored game. Cells go through toCSV/safeCell (formula guard) in the screen; no negative numbers here.
export const GAMES_CSV_HEAD = ['date', 'session', 'source', 'game', 'score', 'complete', 'balls', 'strikes', 'first_balls', 'spares_made', 'spare_chances', 'open_frames', 'frames'];
export function gamesRows(P, nameOf = id => id) {
  const rows = [GAMES_CSV_HEAD];
  for (const s of sessionsOf(P).slice().reverse()) {
    for (const g of s.games) { const t = throwStats([g]);
      rows.push([s.date || '', s.id, s.source, g.game, g.score != null ? g.score : '', g.complete ? 'yes' : 'no', g.balls.map(nameOf).join(' | '), t.totalStrikes, t.first, t.spareMade, t.spare, t.opens, g.frames.map(f => f.marks.join('')).join(' ')]); }
    for (const x of s.scores) rows.push([s.date || '', s.id, s.source, x.game || '', x.score, 'yes', x.ballId ? nameOf(x.ballId) : '', '', '', '', '', '', '']);
  }
  return rows;
}

// ---- v126 (BA-29): Achievements trophy case. Private, local only. Pure apart from the optional localStorage record.
// Ported from the Grok handoff prototype (code/achievements.js) with the binding rules: retroactive always, silent on first
// install, weekly streak is a RATE (weeks logged / (season weeks - bye weeks), never a daily chain), active set <= 9,
// past-tense recognition copy. Not built: daily streaks, points, leaderboards, expiring badges, quests, loot, sharing.
export const ACH_KEY = 'pinwraith.achievements.v1';
export const ACH_ACTIVE_MAX = 9;
export const ACH_BADGES = [
  { id: 'game-200', fam: 'Skill', name: '200 Club', desc: 'Bowled a 200 game', metric: s => s.highGame, goal: 200, unit: '' },
  { id: 'series-600', fam: 'Skill', name: '600 Series', desc: 'Bowled a 600 three-game series', metric: s => s.highSeries, goal: 600, unit: '' },
  { id: 'clean-1', fam: 'Skill', name: 'Clean Machine', desc: 'Bowled a clean game with no open frames', metric: s => s.cleanGames, goal: 1, unit: 'clean games' },
  { id: 'split-1', fam: 'Skill', name: 'Split Decision', desc: 'Converted a split', metric: s => s.splitConversions, goal: 1, unit: 'splits converted' },
  { id: 'turkey-10', fam: 'Skill', name: 'Turkey Hunter', desc: 'Threw 10 turkeys (3 strikes in a row)', metric: s => s.turkeyCount, goal: 10, unit: 'turkeys' },
  { id: 'over-avg-20', fam: 'Personal Best', name: '20 Over', desc: 'Bowled 20 or more pins over your average in a game', metric: s => s.bestPinsOverAvg, goal: 20, unit: 'pins over average' },
  { id: 'games-50', fam: 'Milestones', name: '50 Games', desc: 'Logged 50 games', metric: s => s.games, goal: 50, unit: 'games' },
  { id: 'season-rate-90', fam: 'Milestones', name: 'Season Regular', desc: 'Logged 90% of your bowling weeks this season (skipped weeks only lower the rate)', metric: s => pwSeasonRate(s) * 100, goal: 90, unit: '% of weeks', rate: true },
  { id: 'bag-first', fam: 'Arsenal', name: 'First Bag Packed', desc: 'Packed a bag for a session', metric: s => s.bagsPacked, goal: 1, unit: 'bags' },
];
// Forgiving weekly streak as a RATE: byes excluded; a missed week lowers it, nothing breaks.
export function pwSeasonRate(s) {
  const denom = Math.max(0, (s.seasonWeeksElapsed || 0) - (s.byeWeeks || 0));
  return denom === 0 ? 0 : Math.min(1, (s.leagueWeeksLogged || 0) / denom);
}
const mondayOf = date => { const [y, m, d] = String(date).split('-').map(Number); const t = new Date(y, m - 1, d); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return dayOf(t.getTime()); };
const weekIdx = wk => { const [y, m, d] = wk.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 6048e5); };
// pwStats adapter: the prototype's stats fields, computed from the real local projection P.
// Games = complete pin-scored games + typed/imported game totals. Throw-level badges only count pin-scored games.
export function pwStats(P, today = dayOf(Date.now())) {
  const S = sessionsOf(P).slice().sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.ts - b.ts);
  const list = [];   // chronological {score, date, game|null, session}
  for (const s of S) {
    const pin = new Set(s.games.filter(g => g.complete && g.score != null).map(g => g.game));
    for (const g of s.games) if (g.complete && g.score != null) list.push({ score: g.score, date: s.date, game: g, session: s });
    for (const x of s.scores) if (Number.isFinite(+x.score) && !pin.has(x.game)) list.push({ score: +x.score, date: x.date || s.date, game: null, session: s });
  }
  const games = list.length, scores = list.map(x => x.score);
  const avg = games ? scores.reduce((a, b) => a + b, 0) / games : 0;
  let totalStrikes = 0, totalSpares = 0, cleanGames = 0, splitConversions = 0, turkeyCount = 0, has710Split = false;
  for (const x of list) if (x.game) {
    const d = walk(x.game.throws), st = stateOf(x.game.throws), t = throwStats([x.game]);
    totalStrikes += t.totalStrikes; totalSpares += t.spareMade;
    if (st.done && t.frames === 10 && t.opens === 0) cleanGames++;
    // splits: a first ball (fresh rack) that left a split; converted when the next delivery cleared it
    for (let i = 0; i < d.length; i++) {
      const w = d[i]; if (!w.rack || w.strike || w.t.foul) continue;
      const left = (w.t.leave || []).slice().sort((a, b) => a - b); if (!left.length || !isSplit(left)) continue;
      const nx = d[i + 1]; if (nx && nx.frame === w.frame && !nx.rack) {
        if (nx.facing.length && nx.made) { splitConversions++; if (left.join('-') === '7-10') has710Split = true; }
      }
    }
    // turkeys: every run of 3 consecutive strikes inside one game
    let run = 0;
    for (const w of d) { if (w.strike) { run++; if (run >= 3) turkeyCount++; } else if (w.rack) run = 0; }
  }
  // series: best 3 consecutive games within one session
  let highSeries = 0;
  const byS = new Map(); for (const x of list) { const k = x.session.id; if (!byS.has(k)) byS.set(k, []); byS.get(k).push(x.score); }
  for (const arr of byS.values()) for (let i = 0; i + 3 <= arr.length; i++) highSeries = Math.max(highSeries, arr[i] + arr[i + 1] + arr[i + 2]);
  // weekly rate: distinct Monday weeks with a logged game, over the weeks from the first logged week to this week
  const weeks = new Set(list.map(x => x.date).filter(Boolean).map(mondayOf));
  const first = [...weeks].sort()[0];
  const seasonWeeksElapsed = first ? Math.max(weeks.size, weekIdx(mondayOf(today)) - weekIdx(first) + 1) : 0;
  const centers = new Set(), patterns = new Set();
  for (const s of S) { const m = s.meta || {}; if (m.centerId) centers.add(m.centerId); const p = m.patternSlug || (m.ft != null ? 'ft' + m.ft : null); if (p) patterns.add(p); }
  const owned = Object.values(P.owned || {}).filter(o => !isExampleProv(o));
  const realBag = b => !isExampleProv(b) && (b.slots || []).some(sl => sl && sl.owned && !isExampleProv((P.owned || {})[sl.owned]));
  return { games, highGame: games ? Math.max(...scores) : 0, highSeries, totalStrikes, totalSpares, cleanGames, splitConversions, has710Split, turkeyCount,
    bestPinsOverAvg: games ? Math.max(0, Math.round(Math.max(...scores) - avg)) : 0,
    leagueWeeksLogged: weeks.size, seasonWeeksElapsed, byeWeeks: 0,
    centersVisited: centers.size, distinctPatterns: patterns.size, ballsOwned: owned.length,
    bagsPacked: Object.values(P.bags || {}).filter(realBag).length, surfaceLogs: (P.surface || []).length, ...(() => { const fs = fitnessStreak(P); return { warmupsTotal: fs.warmupsTotal, warmupStreak: fs.streak, resetsTotal: fs.resetsTotal }; })() };
}
// Evaluate the whole history. store: the saved record ({ first: ts, ids: {...} }) or null when never evaluated.
// First evaluation (store null): everything already earned is recorded and newlyEarned stays empty (silent first install).
export function pwEvaluate(stats, store, now = Date.now(), badges = ACH_BADGES) {
  const first = !store || !store.ids;
  const ids = Object.assign({}, first ? {} : store.ids);
  const earned = [], progress = [], newlyEarned = [];
  for (const b of badges) {
    let v = 0; try { v = Number(b.metric(stats)) || 0; } catch (e) { v = 0; }
    const done = v >= b.goal, pct = Math.max(0, Math.min(100, Math.round(100 * v / b.goal)));
    progress.push({ badge: b, value: v, pct, done });
    if (!done) continue;
    earned.push(b);
    if (!ids[b.id]) { ids[b.id] = { earnedAt: new Date(now).toISOString(), retro: first }; if (!first) newlyEarned.push(b); }
  }
  return { earned, progress, newlyEarned, silent: first, store: { first: first ? now : store.first, ids } };
}
// Active set: at most `max` unearned, non-secret badges, closest first. Never a wall of locked badges.
export function pwActiveSet(progress, max = ACH_ACTIVE_MAX) {
  return progress.filter(p => !p.badge.secret && !p.done).sort((a, b) => b.pct - a.pct || (a.badge.id < b.badge.id ? -1 : 1)).slice(0, Math.max(0, Math.min(max, ACH_ACTIVE_MAX)));
}

// ---- v127 (BA-30): post-night recap, shown only after End night (this card). Research #1 retention mechanic: personal-best
// proximity ("Series 612, 18 pins off your best") plus ONE next target from the private trophy case. Private: nothing shared or ranked.
// Pure. Returns null when the night has no complete games (the old line is kept).
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function nightRecap(P, id) {
  const all = sessionsOf(P), me = all.find(x => x.id === id); if (!me) return null;
  const scoresOf = s => { const pin = new Set(s.games.filter(g => g.complete && g.score != null).map(g => g.game));
    return [...s.games.filter(g => g.complete && g.score != null).map(g => g.score), ...s.scores.filter(x => Number.isFinite(+x.score) && !pin.has(x.game)).map(x => +x.score)]; };
  const mine = scoresOf(me); if (!mine.length) return null;
  const total = mine.reduce((a, b) => a + b, 0), n = mine.length, best = Math.max(...mine);
  // earlier nights only: sessions dated before this one (same date: earlier timestamp), never later nights
  const key = s => (s.date || '') + '#' + String(s.ts || 0).padStart(16, '0');
  const earlier = all.filter(x => x.id !== id && key(x) < key(me)).map(scoresOf).filter(a => a.length);
  const prevHigh = earlier.length ? Math.max(...earlier.flat()) : null;
  const seriesOf = a => { let b = 0; for (let i = 0; i + 3 <= a.length; i++) b = Math.max(b, a[i] + a[i + 1] + a[i + 2]); return b; };
  const prevSeries = earlier.map(seriesOf).filter(Boolean), bestSeries = prevSeries.length ? Math.max(...prevSeries) : null;
  const isSeries = n >= 3, series3 = isSeries ? seriesOf(mine) : 0;
  let pb = null;
  if (isSeries && bestSeries) { const d = series3 - bestSeries;
    pb = { kind: 'series', value: series3, best: bestSeries, gap: -d, record: d > 0,
      text: d > 0 ? `New best series: ${series3}, ${plural(d, 'pin')} over your previous best (${bestSeries}).` : d === 0 ? `Series ${series3}, tying your best series.` : `Series ${series3}, ${plural(-d, 'pin')} off your best series (${bestSeries}).` }; }
  else if (prevHigh != null) { const d = best - prevHigh;
    pb = { kind: 'game', value: best, best: prevHigh, gap: -d, record: d > 0,
      text: d > 0 ? `New high game: ${best}, ${plural(d, 'pin')} over your previous best (${prevHigh}).` : d === 0 ? `High game ${best}, tying your best.` : `High game ${best}, ${plural(-d, 'pin')} off your best (${prevHigh}).` }; }
  else pb = { kind: 'first', value: best, best: null, gap: null, record: false, text: 'Your first logged night: this sets the best to beat next time.' };
  // highlights from pin-scored games: strikes, spares made, clean games
  const pinGames = me.games.filter(g => g.complete && g.score != null), hi = [];
  if (pinGames.length) { const t = throwStats(pinGames); hi.push(`${plural(t.strikes, 'strike')} on ${plural(t.first, 'first ball')}`, `${t.spareMade} of ${plural(t.spare, 'spare chance')} made`);
    const clean = pinGames.filter(g => { const x = throwStats([g]); return x.frames === 10 && x.opens === 0; }).length; if (clean) hi.push(plural(clean, 'clean game')); }
  const avg = earlier.length ? Math.round(earlier.flat().reduce((a, b) => a + b, 0) / earlier.flat().length) : null;
  const vsAvg = avg != null ? total - avg * n : null;
  // one next target: the closest unearned badge in the private trophy case, counting this night
  // trophies as of this night: drop games logged in later nights
  const later = new Set(all.filter(x => x.id !== id && key(x) > key(me)).map(x => x.id));
  const upTo = later.size ? Object.assign({}, P, { shots: (P.shots || []).filter(s => !later.has(s.sessionId)), scores: (P.scores || []).filter(s => !later.has(s.sessionId)) }) : P;
  const stAll = pwStats(upTo), ev = pwEvaluate(stAll, null), next = pwActiveSet(ev.progress, 1)[0] || null;
  const target = next ? { id: next.badge.id, name: next.badge.name, text: next.badge.rate ? `Next badge: ${next.badge.name}, now ${Math.round(pwSeasonRate(stAll) * 100)}% of weeks logged; the badge is for 90%.`
    : next.badge.goal === 1 ? `Next badge: ${next.badge.name} (${next.badge.desc.charAt(0).toLowerCase() + next.badge.desc.slice(1)}).`
    : `Next badge: ${next.badge.name}, ${Math.floor(next.value)} of ${next.badge.goal}${next.badge.unit ? ' ' + next.badge.unit : ''}.` } : null;
  // badges this night completed: earned with all history, not earned without this night
  const without = Object.assign({}, upTo, { shots: (upTo.shots || []).filter(s => s.sessionId !== id), scores: (upTo.scores || []).filter(s => s.sessionId !== id) });
  const before = new Set(pwEvaluate(pwStats(without), null).earned.map(b => b.id));
  const earnedTonight = ev.earned.filter(b => !before.has(b.id)).map(b => b.name);
  return { games: n, scores: mine, total, best, isSeries, hero: isSeries ? series3 || total : n > 1 ? total : mine[0],
    heroLabel: isSeries ? 'series' : n > 1 ? `total over ${n} games` : 'game', pb, highlights: hi, leaveLine: nightLeaveLine(P, id), avg, vsAvg, target, earnedTonight, earlierNights: earlier.length,
    line: `${plural(n, 'game')} \u00b7 ${mine.join(', ')}${n > 1 ? ` \u00b7 ${isSeries ? 'series' : 'total'} ${total}` : ''}` };
}

// ---- v131 (Part B Phase 4): optional Season Goal. One target league average, stored locally in ap_prefs.seasonGoal.
// Progress = every finished scored game and logged score on non-practice nights (practice left out, as Insights does).
export const SEASON_GOAL_MIN = 50, SEASON_GOAL_MAX = 300;
export function seasonLeagueGames(P) {
  const out = [];
  for (const s of sessionsOf(P)) {
    if ((s.meta && s.meta.event) === 'practice') continue;
    for (const g of s.games) if (g.complete && g.score != null) out.push(g.score);
    for (const x of s.scores) if (Number.isFinite(+x.score)) out.push(+x.score);
  }
  return out;
}
export function seasonGoalProgress(P, goal) {
  const g = Math.round(+goal);
  if (!Number.isFinite(g) || g < SEASON_GOAL_MIN || g > SEASON_GOAL_MAX) return null;
  const games = seasonLeagueGames(P), n = games.length;
  if (!n) return { goal: g, n: 0, avg: null, text: `Season goal: ${g} league average · no league games logged yet.` };
  const avg = Math.round(games.reduce((a, b) => a + b, 0) / n), word = `${n} league game${n === 1 ? '' : 's'}`;
  if (avg >= g) return { goal: g, n, avg, reached: true, text: `Goal reached: ${avg} league average across ${word}.` };
  const togo = g - avg;
  return { goal: g, n, avg, reached: false, text: `Season goal: ${g} league average · currently ${avg} across ${word} (${togo} pin${togo === 1 ? '' : 's'} to go).` };
}

// ---- v136 (Owner Brief #3): Leave Analytics. All computation on-device from the existing event log;
// no new data entry; example-arsenal events excluded via provenance; splits reused from existing scoring.
export const LEAVE_MIN_SAMPLE = 3;
export const leavePinLabel = k => (String(k).includes('-') ? String(k) : `${k}-pin`);
const leaveSeasonOf = (now = Date.now()) => {
  const d = new Date(now), y = d.getMonth() >= 7 ? d.getFullYear() : d.getFullYear() - 1;
  return { from: `${y}-08-01`, to: `${y + 1}-07-31`, label: `${y}\u2013${String(y + 1).slice(2)} season` };
};
const leagueOf = meta => {
  if (!meta) return { key: null, name: null };
  const raw = meta.leagueId || meta.league || meta.leagueName;
  if (raw) return { key: 'lg:' + String(raw), name: String(meta.leagueName || meta.league || raw) };
  const evMap = { league: 'League', tournament: 'Tournament', sport: 'Sport shot', practice: 'Practice', newCenter: 'New center' };
  if (meta.event && evMap[meta.event]) return { key: 'ev:' + meta.event, name: evMap[meta.event] };
  return { key: null, name: null };
};
// Single-pass extraction of spare-attempt leaves from one game's ordered throws (USBC frames 1-10).
export function extractGameLeaves(throws, sessionBallId = null) {
  const out = [];
  let f = 1, roll = 1, standing = ALL_PINS, prev = null, m0 = null, m1 = null;
  for (let i = 0; i < throws.length; i++) {
    if (f > 10) break;
    const pm = roll === 1 ? null : roll === 2 ? m0 : m1;
    const rack = roll === 1 || (f === 10 && (pm === 'X' || pm === '/'));
    const t = throws[i], down = t.foul ? 0 : t.down;
    if (!rack && prev && !prev.foul && standing.length > 0) {
      const pins = standing.slice().sort((a, b) => a - b);
      const made = !t.foul && down === pins.length;
      const split = prev.split != null ? !!prev.split : isSplit(pins);
      out.push({ leave: pins.join('-'), pins, made, split, ballId: prev.ballId || t.ballId || sessionBallId || null, ts: t.ts || prev.ts || 0 });
    }
    const left = t.foul ? (rack ? ALL_PINS : standing) : (t.leave || []).filter(p => standing.includes(p));
    const mark = t.foul ? 'F' : rack && down === 10 ? 'X' : !rack && down === standing.length ? '/' : down === 0 ? '-' : String(down);
    if (f < 10) {
      if (roll === 1 && mark !== 'X') { m0 = mark; roll = 2; standing = t.foul ? ALL_PINS : left; prev = t; }
      else { f++; roll = 1; standing = ALL_PINS; prev = null; m0 = null; m1 = null; }
    } else {
      if (roll === 1) { m0 = mark; roll = 2; standing = (mark === 'X' || t.foul) ? ALL_PINS : left; prev = t; }
      else if (roll === 2) {
        m1 = mark;
        if (!(m0 === 'X' || m1 === '/')) { f = 11; prev = null; }
        else { roll = 3; standing = (m1 === 'X' || m1 === '/' || (m0 === 'X' && t.foul)) ? ALL_PINS : left; prev = t; }
      } else { f = 11; prev = null; }
    }
  }
  return out;
}
const leaveCache = new WeakMap();
function realLeaveGames(P) {
  if (P && typeof P === 'object' && leaveCache.has(P)) return leaveCache.get(P);
  const owned = Object.assign({}, P && P.ownedDeleted, P && P.owned);
  const byCat = {};
  for (const [id, o] of Object.entries(owned)) if (o && o.catalogId) byCat[o.catalogId] = o.catalogId in byCat ? null : id;
  const canon = b => (!b ? null : owned[b] ? b : byCat[b] || b);
  const sessions = (P && P.sessions) || {}, centers = (P && P.centers) || {};
  const byGame = new Map();
  for (const s of (P && P.shots) || []) {
    if (s.frame == null || !s.sessionId || isExampleProv(s)) continue;
    const sm = sessions[s.sessionId];
    if (isExampleProv(sm) || isExampleSession(P, s.sessionId)) continue;   // #88 Case C: example-ball games never feed leave analytics
    const k = s.sessionId + '#' + (s.game || 1);
    let g = byGame.get(k);
    if (!g) { g = { key: k, sessionId: s.sessionId, game: s.game || 1, throws: [], ts: 0 }; byGame.set(k, g); }
    g.throws.push(s);
    if ((s.ts || 0) > g.ts) g.ts = s.ts || 0;
  }
  const games = [];
  for (const g of byGame.values()) {
    const sm = sessions[g.sessionId] || {};
    const ordered = playOrder(g.throws);
    const leaves = extractGameLeaves(ordered, sm.ballId || null);
    for (const lv of leaves) lv.ballId = canon(lv.ballId);
    const date = sm.date || (g.ts ? dayOf(g.ts) : null);
    const cid = sm.centerId || (sm.center ? 'name:' + sm.center : null);
    const cname = (sm.centerId && centers[sm.centerId] && centers[sm.centerId].name) || sm.center || null;
    const lg = leagueOf(sm);
    games.push({ key: g.key, sessionId: g.sessionId, game: g.game, date, ts: g.ts, centerId: cid, centerName: cname, leagueKey: lg.key, leagueName: lg.name, leaves });
  }
  games.sort((a, b) => (a.date || '').localeCompare(b.date || '') || (a.ts - b.ts) || (a.game - b.game));
  if (P && typeof P === 'object') leaveCache.set(P, games);
  return games;
}
export function sortLeaveRows(rows, sort = 'most') {
  const arr = rows.slice();
  if (sort === 'low') return arr.sort((a, b) => ((a.pct == null) - (b.pct == null)) || ((a.pct ?? 999) - (b.pct ?? 999)) || (b.n - a.n) || (a.leave < b.leave ? -1 : 1));
  if (sort === 'high') return arr.sort((a, b) => ((a.pct == null) - (b.pct == null)) || ((b.pct ?? -1) - (a.pct ?? -1)) || (b.n - a.n) || (a.leave < b.leave ? -1 : 1));
  if (sort === 'pins') return arr.sort((a, b) => (a.pins.length - b.pins.length) || cmpPins(a.pins, b.pins));
  return arr.sort((a, b) => (b.n - a.n) || ((a.made / a.n) - (b.made / b.n)) || cmpPins(a.pins, b.pins));
}
function cmpPins(a, b) {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
}
function aggregateLeaves(leaves) {
  const byLeave = new Map();
  const pins = Array.from({ length: 10 }, (_, i) => ({ pin: i + 1, standingN: 0, singleN: 0, singleMade: 0, singlePct: null, inLeaveN: 0, inLeaveMade: 0, inLeavePct: null, heat: 0 }));
  let total = 0, converted = 0;
  for (const lv of leaves) {
    total++; if (lv.made) converted++;
    let row = byLeave.get(lv.leave);
    if (!row) { row = { leave: lv.leave, pins: lv.pins, n: 0, made: 0, pct: null, split: lv.split, single: lv.pins.length === 1 }; byLeave.set(lv.leave, row); }
    row.n++; if (lv.made) row.made++;
    if (lv.split) row.split = true;
    if (lv.pins.length === 1) {
      const p = pins[lv.pins[0] - 1];
      p.singleN++; if (lv.made) p.singleMade++;
    }
    for (const num of lv.pins) {
      const p = pins[num - 1];
      p.standingN++; p.inLeaveN++; if (lv.made) p.inLeaveMade++;
    }
  }
  let maxStanding = 0;
  for (const p of pins) if (p.standingN > maxStanding) maxStanding = p.standingN;
  for (const p of pins) {
    p.singlePct = p.singleN >= LEAVE_MIN_SAMPLE ? pct(p.singleMade, p.singleN) : null;
    p.inLeavePct = p.inLeaveN >= LEAVE_MIN_SAMPLE ? pct(p.inLeaveMade, p.inLeaveN) : null;
    p.heat = !p.standingN || !maxStanding ? 0 : Math.min(4, Math.ceil((p.standingN / maxStanding) * 4));
  }
  const rows = [];
  for (const row of byLeave.values()) {
    row.pct = row.n >= LEAVE_MIN_SAMPLE ? pct(row.made, row.n) : null;
    rows.push(row);
  }
  const sorted = sortLeaveRows(rows, 'most');
  const splitRows = sorted.filter(r => r.split);
  const splitN = splitRows.reduce((s, r) => s + r.n, 0), splitMade = splitRows.reduce((s, r) => s + r.made, 0);
  return {
    total, converted, pct: total >= LEAVE_MIN_SAMPLE ? pct(converted, total) : null,
    rows: sorted, mostWanted: sorted[0] || null,
    pins, singlePins: pins.filter(p => p.singleN > 0),
    splits: { n: splitN, made: splitMade, pct: splitN >= LEAVE_MIN_SAMPLE ? pct(splitMade, splitN) : null, rows: splitRows },
  };
}
export function leaveAnalytics(P, { scope = 'season', ball = 'all', center = 'all', league = 'all', now = Date.now(), season = leaveSeasonOf(now), nameOf = null } = {}) {
  const allGames = realLeaveGames(P);
  const owned = Object.assign({}, P && P.ownedDeleted, P && P.owned);
  const bName = id => (nameOf ? nameOf(id) : null) || (owned[id] && owned[id].name) || id;
  const ballMap = new Map(), centerMap = new Map(), leagueMap = new Map();
  let totalCareerLeaves = 0;
  for (const g of allGames) {
    totalCareerLeaves += g.leaves.length;
    if (g.centerId && g.centerName && !centerMap.has(g.centerId)) centerMap.set(g.centerId, g.centerName);
    if (g.leagueKey && g.leagueName && !leagueMap.has(g.leagueKey)) leagueMap.set(g.leagueKey, g.leagueName);
    for (const lv of g.leaves) if (lv.ballId && !ballMap.has(lv.ballId)) ballMap.set(lv.ballId, bName(lv.ballId));
  }
  const matchMeta = g => (center === 'all' || g.centerId === center) && (league === 'all' || g.leagueKey === league);
  const inSeason = g => !!(g.date && g.date >= season.from && g.date <= season.to);
  const pickLeaves = gs => {
    const out = [];
    for (const g of gs) for (const lv of g.leaves) if (ball === 'all' || lv.ballId === ball) out.push(lv);
    return out;
  };
  const scopedGames = allGames.filter(g => matchMeta(g) && (scope === 'career' || inSeason(g)));
  const agg = aggregateLeaves(pickLeaves(scopedGames));
  // Season trend: conversion % for top-3 leaves of the season, first half vs second half of season games.
  const seasonGames = allGames.filter(g => matchMeta(g) && inSeason(g) && (ball === 'all' ? g.leaves.length > 0 : g.leaves.some(lv => lv.ballId === ball)));
  const seasonAgg = scope === 'season' ? agg : aggregateLeaves(pickLeaves(seasonGames));
  const top3 = seasonAgg.rows.slice(0, 3);
  let trendRows = [];
  if (seasonGames.length >= 2 && top3.length) {
    const mid = Math.floor(seasonGames.length / 2);
    const firstG = seasonGames.slice(0, mid), secondG = seasonGames.slice(mid);
    const countIn = (gs, key) => {
      let n = 0, made = 0;
      for (const g of gs) for (const lv of g.leaves) if ((ball === 'all' || lv.ballId === ball) && lv.leave === key) { n++; if (lv.made) made++; }
      return { n, made, pct: n >= LEAVE_MIN_SAMPLE ? pct(made, n) : null };
    };
    trendRows = top3.map(r => {
      const first = countIn(firstG, r.leave), second = countIn(secondG, r.leave);
      return { leave: r.leave, pins: r.pins, n: r.n, first, second, delta: first.pct != null && second.pct != null ? r1(second.pct - first.pct) : null };
    });
  }
  const sortOpts = m => [...m.entries()].map(([id, name]) => ({ id, name })).sort((a, b) => a.name.localeCompare(b.name));
  return Object.assign(agg, {
    scope, season, totalCareerLeaves, games: scopedGames.length,
    options: { balls: sortOpts(ballMap), centers: sortOpts(centerMap), leagues: sortOpts(leagueMap) },
    trend: { games: seasonGames.length, rows: trendRows },
  });
}
// Night recap line (Owner Brief #3 #7): only when a leave occurred 3+ times that night.
export function nightLeaveLine(P, sid) {
  if (!P || !sid) return null;
  const sm = (P.sessions || {})[sid];
  if (isExampleProv(sm) || isExampleSession(P, sid)) return null;
  const byGame = new Map();
  for (const s of P.shots || []) {
    if (s.sessionId !== sid || s.frame == null || isExampleProv(s)) continue;
    const g = s.game || 1;
    let arr = byGame.get(g); if (!arr) { arr = []; byGame.set(g, arr); }
    arr.push(s);
  }
  if (!byGame.size) return null;
  const counts = new Map();
  for (const arr of byGame.values()) {
    for (const lv of extractGameLeaves(playOrder(arr), sm && sm.ballId)) {
      let c = counts.get(lv.leave);
      if (!c) { c = { leave: lv.leave, pins: lv.pins, n: 0, made: 0 }; counts.set(lv.leave, c); }
      c.n++; if (lv.made) c.made++;
    }
  }
  const top = [...counts.values()].filter(c => c.n >= LEAVE_MIN_SAMPLE)
    .sort((a, b) => (b.n - a.n) || ((a.made / a.n) - (b.made / b.n)) || cmpPins(a.pins, b.pins))[0];
  if (!top) return null;
  return `Left the ${leavePinLabel(top.leave)} ${top.n} times, converted ${top.made}`;
}

// ---- v143 Brief F (Fitness Ground Floor): pure, DOM-free helpers. Non-scoring events only; example sessions excluded;
// dynamic warm-up/reset only (looseness & first-ball feel, never injury claims); session streaks (never days, totals never
// reset, auto-freeze on a miss, zero guilt); every activity figure labelled an estimate; never publishes steps-per-game.
export const WARMUP_STEPS = [
  { id: 'jog', title: 'Jog in place', secs: 20, cue: 'Light bounce on your toes to get blood moving and wake up your legs.', spots: ['knee', 'hip', 'ankle'] },
  { id: 'slide', title: 'Slide-leg swings', secs: 20, cue: 'Smooth front-to-back swings each side, then two easy practice slides so your slide knee and hip feel ready to post up.', spots: ['hip', 'knee', 'ankle'] },
  { id: 'torso', title: 'Torso twists', secs: 20, cue: 'Easy side-to-side turns to open your upper back for a free, unhurried swing.', spots: ['back'] },
  { id: 'arms', title: 'Arm swings', secs: 20, cue: 'Loose forward-and-back pendulum swings so your shoulder feels free on ball one. Never muscle the swing.', spots: ['shoulder', 'elbow'] },
  { id: 'wrist', title: 'Wrist & forearm prep', secs: 20, cue: 'Slow wrist circles both ways, open and close your fingers, then a few gentle grip squeezes so your hand feels loose, not tight.', spots: ['wrist', 'forearm', 'thumb', 'fingers', 'elbow'] },
  { id: 'shadow', title: 'Thumb check & shadow approach', secs: 20, cue: 'Check your thumb fit and tape first, then two or three smooth dry steps with a relaxed release motion to dial in timing.', spots: ['thumb', 'fingers', 'wrist', 'forearm', 'shoulder', 'back', 'hip', 'knee'] },
];
export const RESET_MAX_SECS = 60;
export const RESET_STEPS = [
  { id: 'shake', title: 'Shake out hands & shoulders', secs: 20, cue: 'Drop your arms and shake out your fingers and wrists so your grip stays loose.' },
  { id: 'breath', title: 'Slow breath & sip water', secs: 20, cue: 'Two slow breaths and a sip of water to reset your tempo before frame 1.' },
  { id: 'swing', title: 'Loose shadow swing', secs: 20, cue: 'One easy pendulum swing so the first ball of the next game feels smooth.' },
];
// v155 bowler body map: the spots bowling actually loads, in bowler words. Ids for wrist/forearm,
// back, hip and knee keep their old values so past logs still match; labels say slide knee / lower
// back / hip-glute. `focus` is the gentle warm-up cue that spot feeds next time. No diagnosis, ever.
export const SORE_SPOTS = [
  { id: 'none', label: 'Felt great', focus: null },
  { id: 'thumb', label: 'Thumb', focus: 'check your thumb fit and tape, and keep the release relaxed' },
  { id: 'fingers', label: 'Fingers', focus: 'open and close your fingers and keep your grip pressure light' },
  { id: 'wrist', label: 'Wrist/forearm', focus: 'extra-easy wrist circles and grip squeezes for forearm prep' },
  { id: 'forearm', label: 'Forearm', focus: 'extra-easy wrist circles and grip squeezes for forearm prep' },
  { id: 'elbow', label: 'Elbow', focus: 'keep the arm swings loose and let the ball swing itself' },
  { id: 'shoulder', label: 'Shoulder', focus: 'loose pendulum arm swings, no muscling the swing' },
  { id: 'back', label: 'Lower back', focus: 'easy torso twists and a smooth, unhurried approach' },
  { id: 'knee', label: 'Slide knee', focus: 'easy slide-leg swings and practice slides, post up gently' },
  { id: 'hip', label: 'Hip/glute', focus: 'easy leg swings to loosen the hip for your slide' },
  { id: 'ankle', label: 'Ankle/foot', focus: 'light bounces and an easy first slide' },
];
export const SORE_SPOT_NOTE = 'For your own bowling log only — not medical advice.';
export const STEP_PRESETS = [1500, 2500, 3500];
export const FITNESS_BADGES = [
  { id: 'fit-warmup-1', fam: 'Readiness', name: 'Lane-Ready', desc: 'Completed a lane-ready warm-up', metric: s => s.warmupsTotal || 0, goal: 1, unit: 'warm-ups', fitness: true },
  { id: 'fit-streak-3', fam: 'Readiness', name: 'Loose & Ready', desc: 'Warmed up across 3 sessions', metric: s => s.warmupStreak || 0, goal: 3, unit: 'sessions', fitness: true },
  { id: 'fit-warmup-10', fam: 'Readiness', name: '10 Warm-Ups', desc: 'Completed 10 lane-ready warm-ups', metric: s => s.warmupsTotal || 0, goal: 10, unit: 'warm-ups', fitness: true },
];
export const badgesFor = (fitnessOn = true) => fitnessOn ? [...ACH_BADGES, ...FITNESS_BADGES] : ACH_BADGES;

export function realFitnessEvents(P) {
  return ((P && P.fitness) || []).filter(e => e && !isExampleProv(e) && !(e.sessionId && isExampleSession(P, e.sessionId)));
}
export function lastSoreSpot(P, excludeSid = null) {
  const evs = realFitnessEvents(P).filter(e => e.type === 'fitness.soreSpotLogged' && (!excludeSid || e.sessionId !== excludeSid));
  if (!evs.length) return null;
  const last = evs[evs.length - 1];
  if (!last.spot || last.spot === 'none') return null;
  const meta = SORE_SPOTS.find(x => x.id === last.spot);
  return { spot: last.spot, label: meta ? meta.label : (last.label || last.spot), focus: meta ? meta.focus : null, ts: last.ts, sessionId: last.sessionId };
}
export function warmupStepsFor(P, sid = null) {
  const sore = lastSoreSpot(P, sid);
  return WARMUP_STEPS.map(st => {
    const match = sore && st.spots.includes(sore.spot);
    return Object.assign({}, st, {
      focusNote: match ? `From last session (${sore.label}): ${sore.focus || 'keep this movement extra easy and smooth for looseness'}. ${SORE_SPOT_NOTE}` : null,
      soreSpot: match ? sore.label : null,
    });
  });
}
// Session streaks: counted in SESSIONS never days; totals never reset; auto-freeze on a missed warm-up; zero guilt.
export function fitnessStreak(P) {
  const evs = realFitnessEvents(P);
  const warmBySid = new Map();
  let resetsTotal = 0;
  for (const e of evs) {
    if (e.type === 'fitness.warmupCompleted' && e.sessionId) warmBySid.set(e.sessionId, e.ts || 0);
    else if (e.type === 'fitness.resetCompleted') resetsTotal++;
  }
  const realS = sessionsOf(P).slice().sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.ts - b.ts);
  const seen = new Set(realS.map(s => s.id));
  const timeline = realS.map(s => ({ id: s.id, ts: s.ts || 0, date: s.date || '' }));
  for (const [sid, ts] of warmBySid.entries()) if (!seen.has(sid)) timeline.push({ id: sid, ts, date: dayOf(ts) });
  timeline.sort((a, b) => (a.date || '').localeCompare(b.date || '') || a.ts - b.ts);
  let streak = 0, frozen = false;
  for (const s of timeline) {
    if (warmBySid.has(s.id)) { streak++; frozen = false; }
    else if (streak > 0) frozen = true;   // auto-freeze on a miss: streak never resets to 0
  }
  const warmupsTotal = warmBySid.size;
  return {
    unit: 'sessions',
    streak,
    frozen,
    warmupsTotal,
    resetsTotal,
    activeSessionsTotal: timeline.length,
    statusText: warmupsTotal === 0
      ? 'No warm-ups logged yet. Counts by session — never by days.'
      : frozen
        ? `Warm-up streak: ${plural(streak, 'session')} (paused on your last session — resumes on your next warm-up). Lifetime total: ${plural(warmupsTotal, 'warm-up')}.`
        : `Warm-up streak: ${plural(streak, 'session')} · Lifetime total: ${plural(warmupsTotal, 'warm-up')}.`,
  };
}
export function sessionActivitySummary(P, sid) {
  if (!sid || isExampleSession(P, sid)) return null;
  const s = sessionsOf(P).find(x => x.id === sid);
  const evs = realFitnessEvents(P).filter(e => e.sessionId === sid);
  const rawSess = (P.sessions || {})[sid] || {};
  const shots = (P.shots || []).filter(x => x.sessionId === sid && !isExampleProv(x));
  const gamesCount = s ? Math.max(s.games.length, s.scores.length) : 0;
  const deliveries = shots.length || (gamesCount * 17);
  if (!deliveries && !evs.length) return null;
  let minutes = 0;
  if (rawSess.startedTs && rawSess.endedTs && rawSess.endedTs > rawSess.startedTs) {
    minutes = Math.round((rawSess.endedTs - rawSess.startedTs) / 60000);
  } else if (shots.length >= 2) {
    const ts = shots.map(x => x.ts || 0).filter(Boolean);
    if (ts.length >= 2) minutes = Math.round((Math.max(...ts) - Math.min(...ts)) / 60000);
  }
  if (!Number.isFinite(minutes) || minutes < Math.max(5, gamesCount * 8)) minutes = Math.max(10, gamesCount * 18 || Math.round(deliveries * 1.1));
  minutes = Math.min(360, Math.max(1, minutes));
  // Active-time estimate from deliveries thrown, never elapsed minutes x MET (league nights are mostly sitting).
  const estKcal = Math.max(15, Math.round(deliveries * 4.2 + gamesCount * 10));
  const stepsEv = evs.filter(e => e.type === 'fitness.stepsLogged' && Number.isFinite(+e.steps) && +e.steps > 0);
  const manualSteps = stepsEv.length ? Math.round(+stepsEv[stepsEv.length - 1].steps) : null;
  const soreEv = evs.filter(e => e.type === 'fitness.soreSpotLogged');
  const soreSpot = soreEv.length ? { spot: soreEv[soreEv.length - 1].spot, label: soreEv[soreEv.length - 1].label } : null;
  return {
    sessionId: sid,
    isEstimate: true,
    label: 'Estimated activity',
    minutes,
    deliveries,
    deliveriesEstimated: shots.length === 0 && deliveries > 0,
    estKcal,
    manualSteps,
    warmupDone: evs.some(e => e.type === 'fitness.warmupCompleted') || (!!s && !!s.date && realFitnessEvents(P).some(e => e.type === 'fitness.warmupCompleted' && e.ts && dayOf(e.ts) === s.date)),
    resetsDone: evs.filter(e => e.type === 'fitness.resetCompleted').length,
    soreSpot,
  };
}
export function bowlerFitnessSummary(P) {
  const realS = sessionsOf(P);
  let totalDeliveries = 0, totalMinutes = 0, totalEstKcal = 0, manualStepsTotal = 0, manualStepsSessions = 0;
  for (const s of realS) {
    const a = sessionActivitySummary(P, s.id);
    if (!a) continue;
    totalDeliveries += a.deliveries;
    totalMinutes += a.minutes;
    totalEstKcal += a.estKcal;
    if (a.manualSteps != null) { manualStepsTotal += a.manualSteps; manualStepsSessions++; }
  }
  return {
    isEstimate: true,
    label: 'Estimated activity',
    sessionsCount: realS.length,
    totalDeliveries,
    totalMinutes,
    totalEstKcal,
    manualStepsTotal: manualStepsSessions ? manualStepsTotal : null,
    manualStepsSessions,
    streak: fitnessStreak(P),
    lastSore: lastSoreSpot(P),
  };
}

// ---- v152 Health screen: bowling-integrated workload, check-in, manual watch entry, honest trends.
// Evidence guardrails (docs/HEALTH_SCREEN.md): deliveries/games are exact from the log; calories are a labelled
// range, never elapsed-time x MET presented as measured; steps/HR appear only when the bowler entered them or a
// native bridge read them; no readiness/recovery/fatigue score is computed; no diagnosis, no injury-prevention claim.
export const READINESS = [
  { id: 'fresh', label: 'Fresh', score: 5 },
  { id: 'steady', label: 'Steady', score: 4 },
  { id: 'ok', label: 'OK', score: 3 },
  { id: 'tired', label: 'Tired', score: 2 },
  { id: 'sore', label: 'Sore', score: 1 },
];
export const EFFORT = [
  { id: 'easy', label: 'Easy', rpe: 3 },
  { id: 'moderate', label: 'Moderate', rpe: 5 },
  { id: 'hard', label: 'Hard', rpe: 7 },
  { id: 'veryhard', label: 'Very hard', rpe: 9 },
];
export const HEALTH_SOURCE_LABEL = {
  measured: 'From your scored games',
  entered: 'You entered',
  estimate: 'Estimate',
  apple: 'Apple Health',
  example: 'Example',
};
const round10 = v => Math.max(10, Math.round(v / 10) * 10);
export function kcalRange(estKcal) {
  if (!Number.isFinite(+estKcal) || +estKcal <= 0) return null;
  const lo = round10(+estKcal * 0.75), hi = Math.max(lo + 10, round10(+estKcal * 1.25));
  return { lo, hi, text: `~${lo.toLocaleString()}–${hi.toLocaleString()} kcal (estimate)` };
}
// Manual watch entry (the PWA-today path: a website cannot read Apple Health / Health Connect).
// Blank fields stay blank. Anything typed must be plausible; a typo never becomes a health record.
export function validateManualHealth(input = {}) {
  const fields = {
    steps: { label: 'Steps', min: 0, max: 60000 },
    kcal: { label: 'Active calories', min: 0, max: 3000 },
    hrAvg: { label: 'Average heart rate', min: 40, max: 220 },
    hrPeak: { label: 'Peak heart rate', min: 40, max: 230 },
    minutes: { label: 'Duration (minutes)', min: 5, max: 600 },
  };
  const value = {}, errors = [];
  for (const [k, f] of Object.entries(fields)) {
    const raw = input[k];
    if (raw == null || String(raw).trim() === '') continue;
    const n = Number(String(raw).replace(/,/g, ''));
    if (!Number.isFinite(n) || n < f.min || n > f.max) { errors.push(`${f.label} must be between ${f.min} and ${f.max}.`); continue; }
    value[k] = Math.round(n);
  }
  if (value.hrAvg != null && value.hrPeak != null && value.hrPeak < value.hrAvg) errors.push('Peak heart rate cannot be below average heart rate.');
  if (!errors.length && !Object.keys(value).length) errors.push('Enter at least one number from your watch, or leave this blank.');
  return { ok: !errors.length, errors, value };
}
export function manualHealthFor(P, sid) {
  const evs = realFitnessEvents(P).filter(e => e.sessionId === sid);
  let out = null;
  for (const e of evs) {
    if (e.type === 'fitness.manualLogged') out = Object.assign({}, e.manual || {}); // latest entry replaces: clearing a field clears it
    else if (e.type === 'fitness.stepsLogged' && Number.isFinite(+e.steps) && +e.steps > 0) out = Object.assign({}, out, { steps: Math.round(+e.steps) });
  }
  if (!out) return null;
  const clean = {};
  for (const k of ['steps', 'kcal', 'hrAvg', 'hrPeak', 'minutes']) if (Number.isFinite(+out[k]) && +out[k] > 0) clean[k] = Math.round(+out[k]);
  return Object.keys(clean).length ? Object.assign(clean, { source: 'entered' }) : null;
}
export function checkInFor(P, sid, date = null) {
  let evs = realFitnessEvents(P).filter(e => e.sessionId === sid && e.type === 'fitness.checkInLogged');
  if (!evs.length && date) evs = realFitnessEvents(P).filter(e => e.sessionId === 'check-' + date && e.type === 'fitness.checkInLogged');
  if (!evs.length) return null;
  const e = evs[evs.length - 1];
  const readiness = READINESS.find(x => x.id === e.readiness) || null;
  const effort = EFFORT.find(x => x.id === e.effort) || null;
  if (!readiness && !effort) return null;
  return { readiness, effort, ts: e.ts || null };
}
// One row per real session: bowling result + workload + entered watch numbers, side by side. Example sessions excluded.
// Ball-weight load (v155): lb x deliveries, shot by shot, only where the shot names a ball whose
// owned weight is known. It is a simple estimate for comparing your own nights, not a recognized
// metric and never a threshold: it ignores swing speed, rev rate, fit and grip pressure. Coverage
// says what share of counted deliveries it is based on; unknown weight stays unknown, never assumed.
export function ballLoadFor(P, sid) {
  const owned = Object.assign({}, P.ownedDeleted || {}, P.owned || {});
  const byCat = {};
  for (const o of Object.values(owned)) if (o && o.catalogId) byCat[o.catalogId] = o.catalogId in byCat ? null : o; // same catalog owned twice: weight is ambiguous, stays unknown
  const shots = (P.shots || []).filter(x => x.sessionId === sid && x.frame != null && !isExampleProv(x) && !isExampleSession(P, sid));
  let lb = 0, known = 0;
  for (const x of shots) {
    const o = x.ballId ? (owned[x.ballId] || byCat[x.ballId]) : null;
    const w = o && Number.isFinite(+o.weight) && +o.weight >= 6 && +o.weight <= 16 ? +o.weight : null;
    if (w != null) { lb += w; known++; }
  }
  if (!shots.length) return null;
  return { lbDeliveries: known ? lb : null, known, deliveries: shots.length, coverage: Math.round((known / shots.length) * 100) };
}
export function healthSessions(P, limit = 8) {
  return sessionsOf(P).slice(0, limit).map(s => {
    const act = sessionActivitySummary(P, s.id);
    const manual = manualHealthFor(P, s.id);
    const checkIn = checkInFor(P, s.id, s.date);
    const minutes = (manual && manual.minutes) || (act && act.minutes) || null;
    // Series shape (v155): ordered game scores, so game 1 vs game 3 is the bowler's own series,
    // not an average of averages. Clean games counted frame by frame where throws exist.
    // Game scores keyed by game number: a mixed night (game 1 logged as a score, games 2-3 frame
    // by frame) keeps every game in its place; frame-by-frame wins a duplicate game number.
    const byGameNo = new Map();
    for (const sc of s.scores) if (Number.isFinite(+sc.score)) byGameNo.set(sc.game || byGameNo.size + 1, +sc.score);
    for (const g of s.games) if (g.complete && g.score != null) byGameNo.set(g.game, g.score);
    const gameNos = [...byGameNo.keys()].sort((a, b) => a - b);
    const gameScores = gameNos.map(n => byGameNo.get(n));
    const cleanKnownGames = s.games.filter(g => g.complete).length;
    const cleanGames = cleanKnownGames ? s.games.filter(g => g.complete && throwStats([g]).opens === 0).length : null;
    const t = s.stats && s.stats.throws;
    const shots = (P.shots || []).filter(x => x.sessionId === s.id && x.frame != null && x.ts && !isExampleProv(x));
    const spanMin = shots.length >= 2 ? (Math.max(...shots.map(x => x.ts)) - Math.min(...shots.map(x => x.ts))) / 60000 : 0;
    return {
      id: s.id, date: s.date || null, ts: s.ts || 0,
      games: s.stats ? s.stats.games : 0, avg: s.stats ? s.stats.avg : null, series: s.stats ? s.stats.series : null,
      gameScores, firstGame: byGameNo.has(1) ? byGameNo.get(1) : null,
      thirdGame: byGameNo.has(3) ? byGameNo.get(3) : null,
      lastGame: gameNos.length ? byGameNo.get(gameNos[gameNos.length - 1]) : null,
      cleanGames, cleanKnownGames, strikePct: s.stats ? s.stats.strikePct : null, sparePct: s.stats ? s.stats.sparePct : null,
      spareMade: t ? t.spareMade : (s.stats && s.stats.ltx ? s.stats.ltx.spareMade : null),
      spareChances: t ? t.spare : (s.stats && s.stats.ltx ? s.stats.ltx.spare : null),
      ballLoad: ballLoadFor(P, s.id),
      // Pace only from real shot timestamps spanning at least 10 minutes; never from estimated duration.
      pacePerHour: shots.length >= 12 && spanMin >= 10 ? Math.round(shots.length / (spanMin / 60)) : null,
      deliveries: act ? act.deliveries : null, deliveriesEstimated: !!(act && act.deliveriesEstimated),
      minutes, minutesSource: manual && manual.minutes ? 'entered' : 'estimate',
      estKcal: act ? act.estKcal : null, kcal: kcalRange(act && act.estKcal),
      manual, checkIn, warmupDone: !!(act && act.warmupDone),
      soreSpot: act ? act.soreSpot : null,
      // Bowling effort load: effort x games (elapsed minutes would distort it; league nights are mostly sitting). Comparable only across bowling nights.
      effortLoad: checkIn && checkIn.effort && s.stats && s.stats.games ? checkIn.effort.rpe * s.stats.games : null,
    };
  }).filter(r => r.deliveries != null || r.games > 0);
}
const mean = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null;
// Trends only with enough nights to mean anything, always with n, always descriptive ("nights you… averaged…"),
// never causal. Below the minimum the UI says how many more nights it needs instead of showing a fake pattern.
export function healthTrend(P) {
  const rows = healthSessions(P, 60).filter(r => r.avg != null);
  const warm = rows.filter(r => r.warmupDone), noWarm = rows.filter(r => !r.warmupDone);
  const fresh = rows.filter(r => r.checkIn && r.checkIn.readiness && r.checkIn.readiness.score >= 4);
  const low = rows.filter(r => r.checkIn && r.checkIn.readiness && r.checkIn.readiness.score <= 2);
  const cmp = (a, b, min) => (a.length >= min && b.length >= min)
    ? { aAvg: Math.round(mean(a.map(r => r.avg))), bAvg: Math.round(mean(b.map(r => r.avg))), aN: a.length, bN: b.length, ready: true }
    : { aN: a.length, bN: b.length, min, ready: false };
  const dayMs = r => { const d = r.date && Date.parse(r.date + 'T12:00:00'); return Number.isFinite(d) ? d : r.ts; };
  const last7 = healthSessions(P, 60).filter(r => { const t = dayMs(r); return t && Date.now() - t <= 7 * 864e5 && t <= Date.now() + 864e5; });
  return {
    nights: rows.length,
    warmupVsNot: cmp(warm, noWarm, 4),
    freshVsLow: cmp(fresh, low, 4),
    checkIns: rows.filter(r => r.checkIn).length,
    week: {
      nights: last7.length,
      deliveries: last7.reduce((a, r) => a + (r.deliveries || 0), 0),
      minutes: last7.reduce((a, r) => a + (r.minutes || 0), 0),
      effortLoad: last7.reduce((a, r) => a + (r.effortLoad || 0), 0) || null,
    },
  };
}
// ---- v153 Health metrics visual pass: color, charts, positivity (TJ 2027-01-02: "Health metrics page
// need more colors and charts and positivity"). Charts read ONLY real logged nights (healthSessions already
// excludes example sessions); the Example night is never charted. Every chart has a minimum-n state that
// says what the log still needs instead of drawing a pattern from too little data. Positivity is earned:
// wins cite the count that earned them, sore/tired copy is supportive, nothing is praised that did not happen.
// Color is purposeful per metric and comes from the theme tokens every brand/mode already defines, so all
// ten looks keep their own palette; labels and values always carry the meaning, never color alone.
export const HEALTH_TONES = Object.freeze({
  deliveries: 'info', average: 'accent', duration: 'warn', warmup: 'good',
  readiness: 'accent', effort: 'warn', steps: 'good', kcal: 'warn', heart: 'bad',
});
export const HEALTH_STARTER = 'Your first real night starts everything here: workload bars, check-in history, and wins you actually earned. Score a game and this page fills in with your own numbers.';
// Chart-ready points, oldest first, real nights only. `ready` flags gate each chart on its minimum n.
export function healthChartData(P, limit = 12) {
  const rows = healthSessions(P, 60);
  const points = rows.slice(0, limit).slice().reverse().map(r => ({
    id: r.id, date: r.date, deliveries: r.deliveries, deliveriesEstimated: r.deliveriesEstimated,
    avg: r.avg, minutes: r.minutes, warmupDone: r.warmupDone,
    readiness: r.checkIn && r.checkIn.readiness ? { id: r.checkIn.readiness.id, label: r.checkIn.readiness.label, score: r.checkIn.readiness.score } : null,
    effort: r.checkIn && r.checkIn.effort ? { id: r.checkIn.effort.id, label: r.checkIn.effort.label, rpe: r.checkIn.effort.rpe } : null,
  }));
  const checkPoints = points.filter(p => p.readiness || p.effort);
  const scatterPoints = points.filter(p => p.avg != null && p.deliveries != null);
  const warmDots = points.slice(-10).map(p => ({ id: p.id, date: p.date, warmupDone: p.warmupDone }));
  return {
    points, checkPoints, scatterPoints, warmDots,
    nights: rows.length,
    checkIns: rows.filter(r => r.checkIn).length,
    warmupNights: warmDots.filter(d => d.warmupDone).length,
    maxDeliveries: Math.max(1, ...points.map(p => p.deliveries || 0)),
    ready: { workload: points.length >= 1, checkin: checkPoints.length >= 2, scatter: scatterPoints.length >= 3 },
    needs: { checkin: Math.max(0, 2 - checkPoints.length), scatter: Math.max(0, 3 - scatterPoints.length) },
  };
}
// Earned wins only: each line cites the logged count behind it. Empty log -> no wins, never fake praise.
export function healthWins(P) {
  const rows = healthSessions(P, 60);
  if (!rows.length) return [];
  const f = bowlerFitnessSummary(P), st = f.streak, wins = [];
  const scored = rows.filter(r => r.avg != null);
  if (scored.length >= 4 && scored[0].avg >= Math.max(...scored.map(r => r.avg)))
    wins.push({ id: 'best-night', tone: 'accent', text: `Your latest average (${scored[0].avg}) is your best night in the log so far, across ${plural(scored.length, 'scored night')}.` });
  if (st.streak >= 2 && !st.frozen)
    wins.push({ id: 'warmup-streak', tone: 'good', text: `Warm-up streak: ${plural(st.streak, 'session')} and counting. Loose on ball one is becoming your habit.` });
  else if (st.streak >= 2 && st.frozen)
    wins.push({ id: 'warmup-paused', tone: 'good', text: `Your ${st.streak}-session warm-up streak is paused, not lost. One warm-up resumes it.` });
  else if (st.warmupsTotal === 1)
    wins.push({ id: 'first-warmup', tone: 'good', text: 'First warm-up logged. That is the habit started.' });
  if (scored.length >= 6) {
    const last3 = mean(scored.slice(0, 3).map(r => r.avg)), prev3 = mean(scored.slice(3, 6).map(r => r.avg));
    if (last3 - prev3 >= 5)
      wins.push({ id: 'avg-up', tone: 'info', text: `Your last 3 nights averaged ${Math.round(last3)}, up ${Math.round(last3 - prev3)} from the 3 before (${Math.round(prev3)}).` });
  }
  const checkIns = rows.filter(r => r.checkIn).length;
  if (checkIns >= 3)
    wins.push({ id: 'checkins', tone: 'accent', text: `You have checked in on ${plural(checkIns, 'night')}. That is how your own patterns show up.` });
  if (f.totalDeliveries >= 100)
    wins.push({ id: 'deliveries', tone: 'info', text: `${f.totalDeliveries.toLocaleString()} deliveries logged this season. Real work, counted honestly.` });
  if (rows[0].cleanGames >= 1)
    wins.push({ id: 'clean-game', tone: 'good', text: `Clean game${rows[0].cleanGames > 1 ? 's' : ''} on your latest night: ${rows[0].cleanGames} of ${plural(rows[0].cleanKnownGames, 'frame-by-frame game')} with no open frames. That is spare shooting doing its job.` });
  if (rows[0].firstGame != null && rows[0].lastGame != null && rows[0].games >= 3 && rows[0].lastGame - rows[0].firstGame >= 10)
    wins.push({ id: 'strong-finish', tone: 'accent', text: `Strong finish on your latest night: game 1 ${rows[0].firstGame}, last game ${rows[0].lastGame}. You found it as the lanes moved.` });
  if (rows[0].spareChances >= 8 && rows[0].sparePct >= 80)
    wins.push({ id: 'spare-night', tone: 'info', text: `Spare shooting on your latest night: ${rows[0].spareMade} of ${rows[0].spareChances} converted (${Math.round(rows[0].sparePct)}%).` });
  if (rows[0].soreSpot && rows[0].soreSpot.spot === 'none')
    wins.push({ id: 'felt-great', tone: 'good', text: 'You logged "felt great" after your latest night. Love to see it.' });
  if (rows.length >= 3)
    wins.push({ id: 'nights', tone: 'warn', text: `${plural(rows.length, 'real night')} in your log. Every chart here is built from nights you actually bowled.` });
  return wins;
}
// ---- v155 Bowler patterns: health joined to bowling, descriptive only. Every comparison carries
// its n and a minimum below which the UI says what log it needs. Lane transition, center, ball
// changes and practice shots all move these numbers, so copy says "in your logged nights", never
// cause. Series fade is never labelled fatigue: oil moves too.
export function bowlerPatterns(P) {
  const rows = healthSessions(P, 60);
  const scored = rows.filter(r => r.avg != null);
  const cmpAvg = (a, b, pick, min) => (a.length >= min && b.length >= min)
    ? { ready: true, aAvg: Math.round(mean(a.map(pick))), bAvg: Math.round(mean(b.map(pick))), aN: a.length, bN: b.length, min }
    : { ready: false, aN: a.length, bN: b.length, min };
  // Series shape: game 1 vs game 3 across nights that bowled at least 3 scored games.
  const series = rows.filter(r => r.firstGame != null && r.thirdGame != null);
  const fade = series.length >= 4
    ? { ready: true, n: series.length, min: 4, g1: Math.round(mean(series.map(r => r.firstGame))), g3: Math.round(mean(series.map(r => r.thirdGame))) }
    : { ready: false, n: series.length, min: 4 };
  if (fade.ready) fade.diff = fade.g3 - fade.g1;
  // Warm-up vs first game: the game a warm-up could plausibly touch, not the whole night.
  const firsts = rows.filter(r => r.firstGame != null);
  const warmFirst = cmpAvg(firsts.filter(r => r.warmupDone), firsts.filter(r => !r.warmupDone), r => r.firstGame, 4);
  // Readiness vs spare conversion, pooled chances so one 2-chance night cannot swing it.
  const sparePool = list => ({ made: list.reduce((a, r) => a + (r.spareMade || 0), 0), chances: list.reduce((a, r) => a + (r.spareChances || 0), 0), nights: list.length });
  const freshSp = sparePool(rows.filter(r => r.checkIn && r.checkIn.readiness && r.checkIn.readiness.score >= 4 && r.spareChances));
  const lowSp = sparePool(rows.filter(r => r.checkIn && r.checkIn.readiness && r.checkIn.readiness.score <= 2 && r.spareChances));
  const readinessSpare = (freshSp.chances >= 20 && lowSp.chances >= 20)
    ? { ready: true, minChances: 20, aPct: Math.round((freshSp.made / freshSp.chances) * 100), bPct: Math.round((lowSp.made / lowSp.chances) * 100), a: freshSp, b: lowSp }
    : { ready: false, minChances: 20, a: freshSp, b: lowSp };
  // Effort vs average: how hard it felt against what it scored.
  const effortAvg = cmpAvg(
    scored.filter(r => r.checkIn && r.checkIn.effort && r.checkIn.effort.rpe <= 5),
    scored.filter(r => r.checkIn && r.checkIn.effort && r.checkIn.effort.rpe >= 7),
    r => r.avg, 4);
  // Sore pattern: your own logged spots, counted. A pattern to notice, never a diagnosis.
  const soreCounts = {};
  for (const r of rows) if (r.soreSpot && r.soreSpot.spot && r.soreSpot.spot !== 'none') { const spot = r.soreSpot.spot === 'forearm' ? 'wrist' : r.soreSpot.spot; soreCounts[spot] = (soreCounts[spot] || 0) + 1; }
  const sorePattern = Object.entries(soreCounts).map(([spot, n]) => {
    const meta = SORE_SPOTS.find(x => x.id === spot);
    return { spot, label: meta ? meta.label : spot, focus: meta ? meta.focus : null, n };
  }).sort((a, b) => b.n - a.n);
  const feltGreat = rows.filter(r => r.soreSpot && r.soreSpot.spot === 'none').length;
  // Ball load totals where weight is known, with coverage so a partial log reads partial.
  const loads = rows.map(r => r.ballLoad).filter(Boolean);
  const knownDel = loads.reduce((a, l) => a + l.known, 0), countedDel = loads.reduce((a, l) => a + l.deliveries, 0);
  const ballLoad = {
    lbDeliveries: loads.some(l => l.lbDeliveries != null) ? loads.reduce((a, l) => a + (l.lbDeliveries || 0), 0) : null,
    known: knownDel, deliveries: countedDel,
    coverage: countedDel ? Math.round((knownDel / countedDel) * 100) : null,
    nights: loads.filter(l => l.lbDeliveries != null).length,
  };
  return {
    nights: rows.length, scoredNights: scored.length,
    fade, warmFirst, readinessSpare, effortAvg, sorePattern, feltGreat, ballLoad,
    cleanGames: rows.reduce((a, r) => a + (r.cleanGames || 0), 0),
    cleanKnownGames: rows.reduce((a, r) => a + (r.cleanKnownGames || 0), 0),
    cleanKnown: rows.some(r => r.cleanGames != null),
  };
}
// Supportive line for how the bowler said they feel. Sore/tired gets care, never a scolding; no medical claim.
export function healthSupport(P) {
  const rows = healthSessions(P, 8);
  const latest = rows.find(r => r.checkIn && r.checkIn.readiness);
  if (!latest) return null;
  const id = latest.checkIn.readiness.id;
  const lines = {
    fresh: { tone: 'good', text: 'Feeling fresh. Warm up loose, then trust your first look at the lane.' },
    steady: { tone: 'good', text: 'Steady is a great place to bowl from. Same warm-up, same first-ball routine.' },
    ok: { tone: 'accent', text: 'OK counts. An easy warm-up and a patient first game can still turn into your night.' },
    tired: { tone: 'warn', text: 'Tired is information, not a verdict. Keep the warm-up easy and give yourself the first game to find it.' },
    sore: { tone: 'warn', text: 'Sore today, so be kind to it: extra-easy warm-up, smooth and short. Pain that persists or worsens: see a clinician.' },
  };
  return lines[id] ? Object.assign({ readiness: id }, lines[id]) : null;
}
// Labelled preview for the empty state. Never merged into real totals; every surface that shows it says Example.
export const EXAMPLE_HEALTH = Object.freeze({
  example: true, date: 'Example night', games: 3, avg: 186, series: 558,
  deliveries: 51, minutes: 74, kcalText: '~180–310 kcal (estimate)',
  manual: { steps: 2840, kcal: 246, hrAvg: 104, hrPeak: 128 },
  readiness: 'Steady', effort: 'Moderate', warmupDone: true,
});
