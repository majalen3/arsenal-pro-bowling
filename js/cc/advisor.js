// Bag Advisor (TEAM_PROMPT_BAG_ADVISOR.md). Pure: projection + event type in, a packed bag with roles, reasons,
// evidence and a start line out. Reuses rank.js (spec fit) and bag.js (fill / checks); never invents a number.
import * as ST from './status.js';
import { rank, demandOf, benchFirstReason, levelOf, SRC, HOUSE_ASSUMED } from './rank.js';
import { fill, dueOf, overlaps, SIZE, isSpareBall } from './bag.js';
import { catOf } from './cats.js';
import { isExampleProv, isExampleSession } from '../data/seed.js';
// Event → bag size (balls besides the spare). Sizes: league 3 / tournament 6 / practice 2–3 (owner spec); sport and
// new center are app choices, labelled as such.
export const EVENTS = {
  league: { label: 'League night', short: 'League', format: 'league3', size: SIZE.league3, bring: 3, spare: true },
  tournament: { label: 'Tournament', short: 'Tournament', format: 'tournament6', size: SIZE.tournament6, bring: 6, spare: true },
  practice: { label: 'Practice', short: 'Practice', format: 'custom', size: 2, bring: 3, spare: true },
  newCenter: { label: 'New center', short: 'New center', format: 'league3', size: SIZE.league3, bring: 3, spare: true, benchFirst: 'new center' },
  sport: { label: 'Sport pattern', short: 'Sport', format: 'tournament6', size: SIZE.tournament6, bring: 6, spare: true, note: 'app choice: 6 balls, flat patterns need more shapes' },
};
// P1.2: "Bring: N" (N counts the spare) is the only bag-size control. The stored bag keeps a v1-compatible format.
export const BRING_OPTS = [2, 3, 4, 6];
export const bringOf = n => { const x = Math.round(Number(n)); return Number.isFinite(x) && x >= 1 ? Math.min(x, 20) : null; };
// P1.4 (wireframe 03): roles in bowler words. Keys stay (data-role); labels are what the bowler reads.
export function roleWords(rows) {
  const lv = rows.map(r => r.level), A = rows.find(r => r.role === 'benchmark'), lvA = A ? A.level : null;
  const top = Math.max(...rows.filter(r => r.role === 'stronger' && r.level != null).map(r => r.level), -Infinity);
  const nStrong = rows.filter(r => r.role === 'stronger').length;
  for (const r of rows) {
    if (r.role === 'benchmark') { r.label = 'Start ball'; r.line = 'Throw this first and read the lanes.'; }
    else if (r.role === 'weaker-control') { r.label = 'If it hooks early'; r.line = 'Weaker: for when the lanes dry out or hook early.'; }
    else if (r.role === 'stronger') { const heavy = nStrong > 1 && r.level === top && top - lvA >= 2;
      r.label = heavy ? 'For heavy oil' : 'If it stops hooking'; r.line = heavy ? 'Strongest: for heavier oil than expected.' : 'Stronger: for when the start ball won\u2019t turn.'; }
    else if (r.role === 'shape change') { const more = r.ang != null && A && A.ang != null && r.ang > A.ang;
      r.label = more ? 'If it stops hooking' : 'If it hooks early'; r.line = more ? 'Same strength, sharper turn at the end.' : 'Same strength, smoother arc.'; }
    else if (r.role === 'spare') { r.label = 'Spares'; r.line = r.plastic ? 'Plastic cover goes straight: aim at the pins left.' : 'Goes straighter: aim at the pins left.'; }
    else { const miss = []; if (!r.cat || r.cat.rg == null) miss.push('RG'); if (!r.cat || r.cat.diff == null) miss.push('differential');
      r.label = 'Specs to add'; r.line = miss.length ? `${miss.join(' and ')} ${miss.length === 1 ? 'isn\u2019t' : 'aren\u2019t'} published, so the app can\u2019t place it yet. Open the ball to add ${miss.length === 1 ? 'it' : 'them'}.` : 'A published spec is missing, so the app can\u2019t place it yet. Open the ball to add it.'; }
  }
  void lv; return rows;
}
// Minimum sample before results can re-order the bag: USBC Rule 319a needs a 21-game league average (bowl.com,
// "Recent rule changes", search excerpt). Below it, results are shown but labelled "app estimate".
export const MIN_GAMES = 21;
export const MIN_SRC = { label: 'USBC Rule 319a: 21 games', url: 'https://bowl.com/welcome/recent-rule-changes' };
// P1.3: the advisor picks from Ready balls. Labels live in status.js.
export const AVAILABLE = o => ST.inMyBag(o);
const pct = (a, b) => (b ? Math.round((a / b) * 100) : null);
const short = n => String(n || '').replace(/^(Radical|Storm|Hammer|900 Global|Columbia 300|Roto Grip|Motiv)\s+/, '');
// Per-ball results from the log: quick-log throws (shot.logged with frame), scores (game.logged with ballId) and
// LaneTrax aggregates tagged to a ball. Pocket = first balls that struck or were tagged "pocket" over first balls.
export function evidenceOf(P, ownedId, catalogId) {
  const uniqueModel = Object.values(P.owned || {}).filter(o => o.catalogId === catalogId).length <= 1;
  const mine = x => x.ballId === ownedId || (uniqueModel && catalogId && x.ballId === catalogId);
  const real = x => !isExampleProv(x) && !isExampleSession(P, x.sessionId);
  const firsts = (P.shots || []).filter(x => mine(x) && real(x) && x.frame != null && x.roll === 1);
  const strikes = firsts.filter(x => x.down === 10).length, tagged = firsts.filter(x => x.down === 10 || x.miss === 'pocket' || x.miss === 'high' || x.miss === 'light');
  const pocket = tagged.filter(x => x.down === 10 || x.miss === 'pocket').length, pocketNonStrike = tagged.filter(x => x.down !== 10 && x.miss === 'pocket').length;
  const games = new Set((P.games || []).filter(g => !isExampleSession(P, g.sessionId) && (g.balls || []).includes(ownedId)).map(g => g.key));
  const scores = (P.scores || []).filter(x => mine(x) && real(x));
  const aggs = (P.aggregates || []).filter(x => mine(x) && real(x));
  const sessions = new Set([...firsts.map(x => x.sessionId), ...scores.map(x => x.sessionId), ...aggs.map(x => x.sessionId)].filter(Boolean));
  const leaves = {}; for (const x of firsts) if (x.down !== 10 && Array.isArray(x.leave) && x.leave.length) { const k = x.leave.slice().sort((a, b) => a - b).join('-'); leaves[k] = (leaves[k] || 0) + 1; }
  const topLeave = Object.entries(leaves).sort((a, b) => b[1] - a[1])[0] || null;
  const nGames = games.size + scores.length;
  const avg = scores.length ? Math.round(scores.reduce((s, x) => s + (+x.score || 0), 0) / scores.length) : null;
  return { n: firsts.length, strikes, strikePct: pct(strikes, firsts.length), pocket, pocketN: tagged.length, pocketPct: pct(pocket, tagged.length),
    carryPct: pocket ? pct(strikes, strikes + pocketNonStrike) : null, games: nGames, sessions: sessions.size, avg, topLeave: topLeave ? { leave: topLeave[0], n: topLeave[1] } : null,
    aggs: aggs.length, enough: nGames >= MIN_GAMES, none: !firsts.length && !scores.length && !aggs.length };
}
export function evidenceText(name, ev) {
  if (ev.none) return null;
  const parts = [];
  // Clutter audit C2: under 30 chances (the card's MIN_SHOTS rule) a count, not a rate; whole percents otherwise.
  const rate = (pc, n, made, what) => n >= 30 ? `${Math.round(pc)}% ${what}` : `${made} of ${n} ${what}`;
  if (ev.pocketN) parts.push(rate(ev.pocketPct, ev.pocketN, ev.pocket != null ? ev.pocket : Math.round(ev.pocketPct * ev.pocketN / 100), 'pocket'));
  if (ev.n) parts.push(rate(ev.strikePct, ev.n, ev.strikes != null ? ev.strikes : Math.round(ev.strikePct * ev.n / 100), 'strikes'));
  if (ev.avg != null) parts.push(`${ev.avg} avg`);
  const base = `${name}: ${parts.join(', ') || 'results logged'} over ${ev.sessions} session${ev.sessions === 1 ? '' : 's'} (n=${ev.n || ev.games}${ev.n ? ' first balls' : ' games'})`;
  return base + (ev.topLeave ? `; most left: ${ev.topLeave.leave} (${ev.topLeave.n}×)` : '');
}
export const confidenceOf = ev => ev.none ? { key: 'spec', label: 'specs only' } : ev.enough ? { key: 'measured', label: `your results (${ev.games} game${ev.games === 1 ? '' : 's'})` } : { key: 'estimate', label: `app estimate (${ev.games} of ${MIN_GAMES} games)` };
// One warning per ball at most: service due first, then overlap.
function warningFor(item, all, health) {
  const d = dueOf(item.cat, health && health[item.ownedId || item.catalogId], 0);
  if (d.length) return `${d[0].type} due (${d[0].atLeast ? '\u2265' : ''}${d[0].n}/${d[0].every} games)`;
  const ov = overlaps(all).find(o => o.a === item.ownedId || o.b === item.ownedId);
  if (ov) { const other = all.find(x => x.ownedId === (ov.a === item.ownedId ? ov.b : ov.a)); return `overlaps ${other ? short(other.name) : 'another ball'} (${ov.why})`; }
  return null;
}
// opts: { event, bring (N incl. spare), fixed: { slots: [ownedId], spare } (the saved bag, P1.1), locked: [ownedId], pattern, tert, surface, style, speed, rev, health, swaps: {ownedId: replacementId}, line: fn(cat) → model line }
export function advise(P, opts = {}) {
  const E = EVENTS[opts.event] || EVENTS.league;
  const itemOf = o => { const c = catOf(o.catalogId);
    return { ownedId: o.id, catalogId: o.catalogId || null, name: o.name || (c && c.name) || 'Unknown ball', benchmark: !!o.benchmark, status: ST.statusOf(o), note: o.note || '', finish: o.finish || 'factory', cat: c }; };
  const pool = Object.values(P.owned || {}).filter(ST.offered).map(itemOf), owned = pool.filter(AVAILABLE);
  if (!owned.length && !(opts.fixed?.slots || []).some(id => pool.some(o => o.ownedId === id))) {
    const away = Object.values(P.owned || {}).filter(o => ST.statusOf(o) === 'proShop').length;
    const reason = away ? `You have ${away} ball${away === 1 ? '' : 's'} in Maintenance, so the bag preview has nothing to pack yet. Open a ball and set Status to Ready \u2014 one tap.` : 'Add a ball first. A new ball starts as Ready, so it shows in the bag preview right away.';
    return { none: true, reason };
  }
  const pat = opts.pattern || null, stage = 'fresh';
  const d = demandOf({ pattern: pat, tert: opts.tert, surface: opts.surface || 'unknown', stage });
  // spec/engine fit order (rank.js) + results: a ball with ≥ MIN_GAMES games and a higher strike % moves ahead of a
  // ball at the same distance from tonight's demand. Fewer games never re-order (shown, labelled app estimate).
  const ev = Object.fromEntries(pool.map(o => [o.ownedId, evidenceOf(P, o.ownedId, o.catalogId)]));
  const bf = E.benchFirst || benchFirstReason({ patternKnown: !!pat, centerKnown: true, centerNew: false, tournamentFirstGame: opts.event === 'tournament' });
  const bring = bringOf(opts.bring) || E.bring, wantSpare = E.spare && bring >= 2;
  let ids, spareId;
  if (opts.fixed) {
    const fx = opts.fixed, inPool = id => pool.some(o => o.ownedId === id);
    spareId = fx.spare && inPool(fx.spare) && (fx.slots || []).includes(fx.spare) ? fx.spare : null;
    if (!spareId) { const sp = pool.find(o => (fx.slots || []).includes(o.ownedId) && isSpareBall(o, o.cat)); if (sp) spareId = sp.ownedId; }   // alpha fix 7: plastic is the spare
    ids = (fx.slots || []).filter(id => id !== spareId && inPool(id));
  } else {
    const lockedIds = (opts.locked || []).filter(id => pool.some(o => o.ownedId === id)), fp = owned.concat(pool.filter(o => lockedIds.includes(o.ownedId) && !owned.includes(o)));
    const fo = { format: E.format, locked: lockedIds, current: opts.current || [], ctx: { format: E.format, pattern: pat, tert: opts.tert, surface: opts.surface, style: opts.style } };
    let f = fill(fp, Object.assign({ size: Math.max(1, wantSpare ? bring - 1 : bring) }, fo));
    if (!wantSpare || !f.spare) f = fill(fp, Object.assign({ size: bring }, fo, !wantSpare ? { excluded: [] } : {}));
    if (!wantSpare && f.spare) { const all2 = fill(fp.filter(o => o.ownedId !== f.spare), Object.assign({ size: bring }, fo)); f = all2.slots.length >= bring ? Object.assign(all2, { spare: null }) : Object.assign(f, { spare: null }); }
    ids = f.slots.map(s => s.owned); spareId = f.spare;
    for (const [from, to] of Object.entries(opts.swaps || {})) { const i = ids.indexOf(from); if (i >= 0 && to && !ids.includes(to) && pool.some(o => o.ownedId === to)) ids[i] = to; }
  }
  const strike = ids.map(id => pool.find(o => o.ownedId === id)).filter(Boolean);
  const r = rank(strike, { demand: d.demand, benchFirst: bf, style: opts.style || 'tweener' });
  const order = r.order.slice();
  for (let pass = 0; pass < order.length; pass++) for (let i = 0; i + 1 < order.length; i++) {
    const a = order[i], b = order[i + 1], ea = ev[a.id], eb = ev[b.id];
    if (a.dist === b.dist && !(bf && a.benchmark) && ea.enough && eb.enough && (eb.strikePct || 0) > (ea.strikePct || 0)) { order[i] = b; order[i + 1] = a; }
  }
  const A = order[0] || null, lvA = A ? A.level : null;
  const all = strike.concat(spareId ? pool.filter(o => o.ownedId === spareId) : []);
  const roleOf = x => x === A ? 'benchmark' : x.level == null || lvA == null ? 'option' : x.level > lvA ? 'stronger' : x.level < lvA ? 'weaker-control' : 'shape change';
  const reasonOf = (x, role) => {
    const lv = x.level != null ? `Level ${x.level} vs demand ${d.demand}` : 'No oil tag (specs not published)';
    if (role === 'benchmark') return bf && x.benchmark ? `Your benchmark (${bf}): start here and read.` : `Closest fit: ${lv.toLowerCase()}.`;
    if (role === 'stronger') return `${lv}: if lanes won\u2019t hook.`;
    if (role === 'weaker-control') return `${lv}: if lanes hook early.`;
    return `${lv}: other shape, same strength.`;
  };
  const rows = order.map(x => { const role = roleOf(x), e = ev[x.id];
    return { ownedId: x.id, catalogId: x.catalogId, name: short(x.name), role, level: x.level, ang: x.ang, reason: reasonOf(x, role), confidence: confidenceOf(e), evidence: evidenceText(short(x.name), e), warning: warningFor({ ownedId: x.id, catalogId: x.catalogId, cat: x.cat, name: x.name }, all, opts.health) }; });
  if (spareId) { const s = pool.find(o => o.ownedId === spareId); rows.push({ ownedId: s.ownedId, catalogId: s.catalogId, name: short(s.name), role: 'spare', level: levelOf(s.cat), plastic: !!(s.cat && /polyester|plastic/i.test(s.cat.coverstock || s.cat.cover || '')), reason: 'Straight at spares (3-6-9).', confidence: confidenceOf(ev[s.ownedId]), evidence: evidenceText(short(s.name), ev[s.ownedId]), warning: null }); }
  roleWords(rows);
  // A → B → C: weaker first (lanes break down as the night goes), then stronger if they never hook.
  const weaker = order.filter(x => x !== A && x.level != null && lvA != null && x.level < lvA).sort((a, b) => b.level - a.level);
  const stronger = order.filter(x => x !== A && x.level != null && lvA != null && x.level > lvA).sort((a, b) => a.level - b.level);
  const B = weaker[0] || stronger[0] || null, C = (B === weaker[0] ? weaker[1] || stronger[0] : stronger[1]) || null;
  const plan = [A && { k: 'A', name: short(A.name), when: 'start' }, B && { k: 'B', name: short(B.name), when: B.level < lvA ? 'lanes hook early or break down' : 'lanes don\u2019t hook' }, C && { k: 'C', name: short(C.name), when: C.level < lvA ? 'later, as they burn' : 'if they still won\u2019t hook' }].filter(Boolean);
  const ml = A && opts.line ? opts.line(A.cat) : null;
  const levels = [...new Set(order.map(x => x.level).filter(x => x != null))].sort((a, b) => b - a);
  const anyEnough = rows.some(x => x.confidence.key === 'measured'), anyData = rows.some(x => x.confidence.key !== 'spec');
  const why = `${strike.length} strike ball${strike.length === 1 ? '' : 's'} covering level${levels.length === 1 ? '' : 's'} ${levels.join('\u2013') || 'unknown'} around demand ${d.demand}${spareId ? ', plus a spare ball' : ''}; ${anyEnough ? 'order uses your results.' : anyData ? `results shown, but under ${MIN_GAMES} games they don\u2019t re-order the bag.` : 'based on specs + your release, no results logged yet.'}`;
  const change = pat ? `${MIN_GAMES}+ logged games with a ball, a lane-condition change, or a ball in maintenance.` : `Setting the pattern (now an assumed ${HOUSE_ASSUMED.ft} ft house shot), ${MIN_GAMES}+ logged games with a ball, or a ball in maintenance.`;
  return { event: opts.event || 'league', E, bring, demand: d, rows, plan, A: A ? { ownedId: A.id, catalogId: A.catalogId, name: short(A.name), cat: A.cat } : null, line: ml, slots: strike.map(x => x.ownedId), spare: spareId,
    why, change, noData: !anyData,    bench: pool.filter(o => !ids.includes(o.ownedId) && o.ownedId !== spareId).map(o => ({ ownedId: o.ownedId, name: short(o.name), level: levelOf(o.cat) })),
    // "Why not this ball?" for every owned ball left out (status.js, the same words as the ball page and the builder).
    left: Object.values(P.owned || {}).filter(o => !ids.includes(o.id) && o.id !== spareId).map(itemOf).map(o => Object.assign({ ownedId: o.ownedId, name: short(o.name), status: o.status },
      ST.whyNot(o, { bag: strike, demand: d.demand, health: opts.health, size: strike.length + (spareId ? 1 : 0) }))), src: { min: MIN_SRC, tag: SRC.tag } };
}

// ---- v129 (Part B Phase 2): suggested first bag. Uses advise() itself (league night), so the balls and the reasoning are the
// bag builder's own. Up to 3 balls for a starter league bag; with exactly 2 Ready balls, both. Null when fewer than 2 are Ready.
export function firstBagSuggestion(P, opts = {}) {
  const ready = Object.values((P && P.owned) || {}).filter(o => ST.statusOf(o) === 'inBag').length;
  if (ready < 2) return null;
  const bring = Math.min(EVENTS.league.bring, ready);
  const a = advise(P, Object.assign({ event: 'league', bring }, opts));
  if (!a || a.none || !a.rows || !a.rows.length) return null;
  return { bring, rows: a.rows, slots: a.rows.map(r => ({ owned: r.ownedId, locked: false })), spare: a.spare || null, names: a.rows.map(r => r.name) };
}
