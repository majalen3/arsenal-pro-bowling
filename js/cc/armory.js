// Armory (owner brief 2026-10-24): the Arsenal screen as a trophy room. Pure helpers, no DOM.
// Shelves come from the owned balls (status is the user's own: inBag = Ready / proShop = Maintenance / retired; the old benched counts as Ready). Milestones come only
// from games the bowler logged with frames (P.games / P.shots). Nothing is shown until it is earned, and nothing is invented.
import { playOrder } from '../data/scoring.js';
import { isExampleProv, isExampleSession } from '../data/seed.js';
import { APP_NAME } from '../ui.js';
export const TEAM = APP_NAME;   // app name line (product name; not a bowling team)
const short = n => String(n || '').replace(/^(Radical|Storm|Hammer|900 Global|Columbia 300|Roto Grip|Motiv|Brunswick|DV8|Ebonite|Track)\s+/, '');
// Header line: "PinWraith · Sam's Arsenal". No name on file means plain "Arsenal" (we never make one up).
export function title(P) { const b = (P && P.bowler) || {}, n = b.name && typeof b.name === 'object' ? b.name.v : b.name;
  return { team: TEAM, title: n && String(n).trim() ? `${String(n).trim()}\u2019s Arsenal` : 'Arsenal' }; }
// Per owned ball: games it threw the most first balls in (its "games"), best complete game among those.
export function records(P) {
  const by = {}, games = {};
  for (const s of (P && P.shots) || []) if (s.frame != null && s.sessionId && !isExampleProv(s) && !isExampleSession(P, s.sessionId)) (games[s.sessionId + '#' + (s.game || 1)] = games[s.sessionId + '#' + (s.game || 1)] || []).push(s);
  const scoreOf = {}; for (const g of (P && P.games) || []) scoreOf[g.key] = g;
  for (const [k, list] of Object.entries(games)) {
    const n = {}; for (const s of playOrder(list)) if ((s.roll || 1) === 1 && s.ballId) n[s.ballId] = (n[s.ballId] || 0) + 1;
    const top = Object.entries(n).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
    if (!top) continue;
    const r = by[top[0]] = by[top[0]] || { games: 0, complete: 0, best: null, sum: 0 }, g = scoreOf[k];
    r.games++;
    if (g && g.complete && g.score != null) { r.complete++; r.sum += g.score; r.best = r.best == null ? g.score : Math.max(r.best, g.score); }
  }
  return by;
}
// Earned milestones only, highest first. Thresholds are round counts, not ratings: no "good job", no comparison to others.
const GAMES = [100, 50, 25, 10, 1];
export function milestones(rec) {
  if (!rec || !rec.games) return [];
  const out = [];
  if (rec.best === 300) out.push({ id: 'p300', text: '300 game' });
  else if (rec.best != null && rec.best >= 200) out.push({ id: 'g200', text: `${rec.best} best` });
  const g = GAMES.find(x => rec.games >= x);
  out.push({ id: 'n' + g, text: g === 1 ? 'First game logged' : `${g}+ games` });
  return out;
}
// Shelves: bag (Ready, highlighted), bench (Maintenance), hall (retired). Sorted by name inside each shelf.
export function shelves(P, catOf) {
  const rec = records(P), out = { bag: [], bench: [], hall: [] };
  for (const [id, o] of Object.entries((P && P.owned) || {})) {
    const cat = catOf ? catOf(o.catalogId) : null, st = o.status === 'proShop' || o.status === 'retired' ? o.status : 'inBag';
    const item = { id, catalogId: o.catalogId || null, cat, name: short(o.name || (cat && cat.name) || 'Ball'), ownedName: o.name || null, status: st, benchmark: !!o.benchmark,
      color: cat && cat.color || null, role: cat && cat.role || null, rec: rec[id] || null, earned: milestones(rec[id]) };
    (st === 'retired' ? out.hall : st === 'inBag' ? out.bag : out.bench).push(item);
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => (b.benchmark - a.benchmark) || a.name.localeCompare(b.name));
  return out;
}

// v108 P1-3: a plastic / polyester spare goes straight, so it ranks after every hook ball in a strength sort, and after balls with
// no strength data. Cover text only (cat.cover / coverstock / role); nothing is guessed.
export const isPlasticBall = it => { const c = (it && (it.cat || it)) || {}; return /polyester|plastic/i.test(`${c.cover || ''} ${c.coverstock || ''} ${c.role || ''}`); };
const numLevel = v => (typeof v === 'number' && Number.isFinite(v) ? v : null);
// v108 P1-3: brand-aware search. The displayed tile name drops the brand ("Storm Ice Storm" shows "Ice Storm"), so the old name-only
// filter found only Ice Storm for "Storm". The haystack is brand + model name (as owned and as shown) + core. Every query word must
// appear (partial, case- and punctuation-insensitive), so "storm nova", "radical rattler" and "hy road" all match.
const normQ = s => String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export function searchText(it) {
  const c = (it && (it.cat || it)) || {};
  return normQ([c.brand, it && it.ownedName, it && it.name, c.name, c.coreName, c.core].filter(Boolean).join(' '));
}
export function matchesQuery(it, q) {
  const t = normQ(q).split(' ').filter(Boolean); if (!t.length) return true;
  const hay = searchText(it); return t.every(w => hay.includes(w));
}
// v74 Arsenal grid sort. Only real data: name, maker (catalogue brand), strength 1-5 (the app's oil tag, cc/rank.js levelOf),
// date added (owned-ball event time), games logged (records). A ball with no value for the key goes last, then by name.
export const SORTS = [['name', 'Name'], ['brand', 'Brand'], ['strength', 'Strongest to weakest'], ['newest', 'Newest'], ['used', 'Most used']];
export function sortBalls(items, key, { level = () => null, created = () => 0 } = {}) {
  const nm = (a, b) => String(a.name).localeCompare(String(b.name), undefined, { sensitivity: 'base' });
  const by = {
    name: nm,
    brand: (a, b) => { const x = a.cat && a.cat.brand || '', y = b.cat && b.cat.brand || ''; return !x !== !y ? (x ? -1 : 1) : x.localeCompare(y) || nm(a, b); },
    strength: (a, b) => { const pa = isPlasticBall(a), pb = isPlasticBall(b); if (pa !== pb) return pa ? 1 : -1;
      const x = numLevel(level(a)), y = numLevel(level(b)); return (x == null) !== (y == null) ? (x == null ? 1 : -1) : (x == null ? 0 : y - x) || nm(a, b); },
    newest: (a, b) => (created(b) || 0) - (created(a) || 0) || nm(a, b),
    used: (a, b) => ((b.rec && b.rec.games) || 0) - ((a.rec && a.rec.games) || 0) || nm(a, b),
  };
  return items.slice().sort(by[key] || by.name);
}

// Starter cards describe actions already taken, never a skill rating. Recomputed after undo/import removal.
const STARTERS = [
  { id:'first-ball', title:'First ball added', note:'Your equipment, kept together.', href:'#/bag', has:P => Object.values(P.owned || {}).some(o => !isExampleProv(o)) },
  { id:'first-night', title:'First night logged', note:'A night to look back on.', href:'#/results', has:P => Object.values(P.sessions || {}).some(s => s.ended && !isExampleSession(P, s.id) && ((P.shots || []).some(x => x.sessionId === s.id && !isExampleProv(x)) || (P.scores || []).some(x => x.sessionId === s.id && !isExampleProv(x)))) },
  { id:'first-line', title:'First line saved', note:'A starting point for next time.', href:'#/lane', has:P => Object.keys(P.lines || {}).length > 0 },
  { id:'first-surface', title:'First surface note', note:'A record of what changed.', href:'#/bag', has:P => (P.surface || []).length > 0 },
];
export function starterBadges(P = {}) { return STARTERS.filter(x => x.has(P)).map(({ id, title, note, href }) => ({ id, title, note, href })); }
// At most ONE optional idea. No countdown, completion fraction, deadline or loss state.
export function nextUp(P = {}) {
  if (!Object.keys(P.owned || {}).length) return { text:'Next up: add a ball you own, if you want to keep it here.', href:'#/add-ball' };
  if (!Object.keys(P.lines || {}).length) return { text:'Next up: save a line if it would help next time.', href:'#/lane' };
  if (!(P.surface || []).length) return { text:'Next up: note a surface change when you make one.', href:'#/bag' };
  return null;
}

// ---- v131 (Part B Phase 4): games logged with one ball since its last surface note or care entry (refresh / resurface / detox).
// Uses the same game counting as ball health (P.health): quick-log games, logged scores and games-logged entries for this ball.
export function gamesSinceCare(P, own) {
  if (!P || !own) return null;
  const copies = Object.values(P.owned || {}).concat(Object.values(P.ownedDeleted || {})).filter(o => o.catalogId === own.catalogId).length;
  const keys = new Set([own.id]); if (copies <= 1 && own.catalogId) keys.add(own.catalogId);
  const owned = P.owned || {}, byCat = {};
  for (const [id, o] of Object.entries(owned)) if (o && o.catalogId) byCat[o.catalogId] = o.catalogId in byCat ? null : id;
  const canon = b => (owned[b] ? b : byCat[b] || b);
  const ts = [];
  const use = (b, t, n = 1) => { if (b && (keys.has(b) || canon(b) === own.id)) for (let i = 0; i < n; i++) ts.push(t || 0); };
  if (isExampleProv(own)) return null;
  for (const g of P.games || []) if (!isExampleSession(P, g.sessionId)) for (const b of g.balls || []) use(b, g.ts);
  for (const x of P.scores || []) if (x.ballId && !isExampleProv(x) && !isExampleSession(P, x.sessionId)) use(x.ballId, x.ts);
  for (const x of P.gamesLogged || []) if (x.ballId && !isExampleProv(x) && !isExampleSession(P, x.sessionId)) use(x.ballId, x.ts, x.games | 0);
  const care = [];
  for (const s of P.surface || []) if (s.ballId && !isExampleProv(s) && keys.has(s.ballId)) care.push(s.ts || 0);
  for (const s of P.service || []) if (s.ballId && !isExampleProv(s) && keys.has(s.ballId)) care.push(s.ts || 0);
  const total = ts.length;
  if (!care.length) {
    if (!total) return null;
    return { n: total, care: false, text: `${total} game${total === 1 ? '' : 's'} logged with this ball; no surface note yet.` };
  }
  const last = Math.max(...care), n = ts.filter(t => t > last).length;
  return { n, care: true, text: `${n} game${n === 1 ? '' : 's'} logged since last surface note.` };
}
