// P1.1 / P1.4 (IA_PLAN, wireframe 03): edits on THE saved bag (status.js currentBag). Pure: each returns the
// bag.saved data to append under the same bag id, so Tonight, the builder and the ball chip keep reading one bag.
import * as ST from './status.js';
import { levelOf } from './rank.js';
import { catOf } from './cats.js';
import { isSpareBall, cellOf } from './bag.js';
export const formatOfBring = n => n <= 3 ? 'league3' : n === 4 ? 'league4' : n === 6 ? 'tournament6' : 'custom';
const base = bag => { const nb = Object.assign({ slots: [], spare: null, excluded: [] }, bag); delete nb.id; delete nb.ts; nb.slots = (bag && bag.slots || []).map(s => Object.assign({}, s)); return nb; };
const home = (P, id) => ST.statusOf(P.owned[id]) === 'benched';
const lvl = (P, id) => levelOf(catOf((P.owned[id] || {}).catalogId));
const slotFor = (P, id, locked = false) => Object.assign({ owned: id, locked }, home(P, id) ? { fromHome: true } : {});
// Fit line for a swap candidate, vs the ball coming out (spare involved: role note from the catalog cover).
const fam = c => { const v = String((c && (c.cover || c.coverstock)) || ''); return /polyester|plastic/i.test(v) ? 'p' : /reactive|\b(solid|pearl|hybrid)\b/i.test(v) && !/urethane/i.test(v) ? 'r' : /urethane/i.test(v) ? 'u' : null; };
export function swapEffect(from, to) {
  if (!from || !to) return '';
  const fs = isSpareBall(from, from.cat), ts = isSpareBall(to, to.cat), ff = fam(from.cat), tf = fam(to.cat);
  if (fs && ts) return 'Spare ball';
  if (fs && ff !== 'r') {
    if (tf === 'p') return 'Spare ball';
    if (tf === 'u') return `Hooks a little more than ${from.name}: urethane`;
    if (tf !== 'r') return 'Cover not published: the app can’t say how it differs.';
    const r = to.cat.role && !/unverified/i.test(to.cat.role) ? ` (${to.cat.role.toLowerCase()})` : '';
    return `Hooks more than ${from.name}${r}; better as a strike ball`;
  }
  if (ts && tf !== 'r') return `Spare ball: goes straighter than ${from.name}, for spares`;
  const fc = cellOf(from.catalogId), c = cellOf(to.catalogId);
  if (!fc || !c || fc.tbd || c.tbd) return 'Specs not published: the app can’t say how it differs.';
  if (c.level > fc.level) return `Stronger (level ${c.level} vs ${fc.level}): more hook on heavier oil.`;
  if (c.level < fc.level) return `Weaker (level ${c.level} vs ${fc.level}): less hook, for drier lanes.`;
  if (c.shape !== fc.shape) return `Same strength, ${c.shape} shape instead of ${fc.shape}.`;
  return 'Same strength and shape: little changes.';
}

// v99: Swap lists every owned ball not in tonight's bag, except retired ones. Groups: Ready to bring, At home, At the pro shop.
export const swapOffered = o => !!o && ST.statusOf(o) !== 'retired';
export function swapPlan(P, bag, fromId) {
  const from = ST.itemOfOwned(P, fromId); if (!from) return null;
  const packed = new Set(ST.packedIds(P, bag));
  const spareSwap = !!(bag && bag.spare === fromId);
  const list = Object.keys(P.owned || {}).map(id => ST.itemOfOwned(P, id)).filter(x => x && x.ownedId !== fromId && !packed.has(x.ownedId) && swapOffered(P.owned[x.ownedId]));
  const row = x => Object.assign({}, x, { effect: swapEffect(from, x) });
  const mine = list.filter(x => x.status === 'inBag').map(row);
  const home = list.filter(x => x.status === 'benched').map(row);
  const shop = list.filter(x => x.status === 'proShop').map(row);
  const nameSort = (a, b) => (a.name || '').localeCompare(b.name || '');
  mine.sort(nameSort); home.sort(nameSort);
  return {
    from, spareSwap, title: spareSwap ? `Swap spare · ${from.name}` : `Swap ${from.name}`,
    mine, home, shop, empty: !list.length,
    emptyText: 'Every other ball you own is already in tonight’s bag, or retired.'
  };
}

// Swap one ball for another (the replacement takes the slot; "grab from home" when it is At home).
// Swapping the spare only accepts another spare ball and keeps the spare role; a hook ball is a no-op.
export function swap(P, bag, fromId, toId) {
  const nb = base(bag);
  if (!toId || toId === fromId || !P.owned[toId] || !swapOffered(P.owned[toId])) return nb;   // v99: any owned ball but a retired one
  const spareSwap = nb.spare === fromId;
  nb.slots = nb.slots.filter(s => s.owned !== toId);
  const sl = slotFor(P, toId), j = nb.slots.findIndex(s => s.owned === fromId);
  if (j >= 0) nb.slots[j] = sl; else nb.slots.push(sl);
  if (spareSwap) nb.spare = toId;
  return nb;
}
// [Bring] from "Left out" is additive (live eval 2026-11-10: it used to swap out a packed ball, once the only one with specs):
// the ball goes in and, when the bag is already at Bring N, the bag grows to N + 1. { data, out: null, grew } or { blocked: 'status' }.
export function bringIn(P, bag, id, bring) {
  if (!ST.offered(P.owned[id])) return { blocked: 'status' };
  const packed = ST.packedIds(P, bag), nb = base(bag);
  nb.slots = nb.slots.filter(s => s.owned !== id).concat([slotFor(P, id)]);
  const size = packed.includes(id) ? packed.length : packed.length + 1;
  return { data: nb, out: null, grew: size > bring ? size : null };
}
const modeled = (P, id) => lvl(P, id) != null;
// Balls Bring N and Suggest again may add, not yet packed: Ready to bring first, then At home (packed as "grab from home"; new
// balls start Ready to bring; At home still fills a bag as grab-from-home); within each, the ones with specs first, then by name.
export function readyIds(P, except = []) {
  const name = id => String((P.owned[id] || {}).name || id), home = id => ST.statusOf(P.owned[id]) === 'benched' ? 1 : 0;
  return Object.keys(P.owned || {}).filter(id => ST.offered(P.owned[id]) && !except.includes(id))
    .sort((a, b) => (home(a) - home(b)) || (modeled(P, b) - modeled(P, a)) || name(a).localeCompare(name(b)));
}
// Bring N (the size control) never silently reshuffles: going up keeps every packed ball and adds (the advisor's picks first,
// then other Ready balls); going down takes out balls without specs first and never the last ball with specs, the spare or a
// 📌 Always bring ball. → { data, added, removed, size }.
export function resize(P, bag, n, advised = null) {
  const nb = base(bag), was = new Map((bag && bag.slots || []).map(s => [s.owned, s])), ids = ST.packedIds(P, bag).slice(), added = [], removed = [];
  if (ids.length < n) {
    const pref = advised ? (advised.slots || []).concat(advised.spare ? [advised.spare] : []).filter(id => ST.offered(P.owned[id])) : [];
    for (const id of pref.concat(readyIds(P, ids))) { if (ids.length >= n) break; if (!ids.includes(id)) { ids.push(id); added.push(id); } }
  }
  while (ids.length > n) {
    const free = ids.filter(id => id !== nb.spare && !(was.get(id) || {}).locked), nMod = ids.filter(id => modeled(P, id)).length;
    const pickOut = free.slice().reverse().find(id => !modeled(P, id)) || (nMod > 1 ? free.slice().reverse().find(id => modeled(P, id)) : null);
    if (!pickOut) break; ids.splice(ids.indexOf(pickOut), 1); removed.push(pickOut);
  }
  nb.slots = ids.map(id => was.get(id) ? Object.assign({}, was.get(id)) : slotFor(P, id));
  if (nb.spare && !ids.includes(nb.spare)) nb.spare = null;
  if (!nb.spare && advised && advised.spare && ids.includes(advised.spare)) nb.spare = advised.spare;
  return { data: nb, added, removed, size: ids.length };
}
// Suggest again: the advisor's answer, topped up to Bring N from what is packed now (then other Ready balls), so a re-suggest
// never shrinks the bag to one ball when the bowler owns more.
export function topUp(P, answer, n, current = []) {
  const ids = (answer.slots || []).concat(answer.spare ? [answer.spare] : []), out = { slots: answer.slots.slice(), spare: answer.spare || null };
  const keep = current.filter(id => ST.offered(P.owned[id]) && !ids.includes(id)).sort((a, b) => modeled(P, b) - modeled(P, a));
  for (const id of keep.concat(readyIds(P, ids.concat(keep)))) { if (out.slots.length + (out.spare ? 1 : 0) >= n) break; if (!out.slots.includes(id) && id !== out.spare) out.slots.push(id); }
  return out;
}
// Shake it up (owner t120 "need a random or shake it up function"): a different random-but-sensible bag of the same size from the
// balls the bowler owns and can bring (Ready to bring, then At home as "grab from home"). Kept balls (Keep in bag) always stay; at
// least one ball with specs stays in, the spare stays the spare when any is available; the exact same set is avoided when another one exists. Pure: rand is
// injectable for tests. Nothing leaves the arsenal; the caller keeps the previous bag for Undo. → { data, ids, added, removed, same }.
export function shakeUp(P, bag, n, rand = Math.random) {
  const was = new Map((bag && bag.slots || []).map(s => [s.owned, s])), now = ST.packedIds(P, bag);
  const pool = Object.keys(P.owned || {}).filter(id => ST.offered(P.owned[id]));
  const kept = now.filter(id => ((was.get(id) || {}).locked || id === (bag && bag.spare)) && pool.includes(id));   // the spare keeps its job
  const size = Math.max(Math.min(n || now.length || 1, pool.length), kept.length);
  const free = pool.filter(id => !kept.includes(id)), anyModel = pool.some(id => modeled(P, id));
  const shuffle = xs => { const a = xs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const key = ids => ids.slice().sort().join('|'), cur = key(now);
  let ids = null;
  // Alpha fix 7 (v85): Ready to bring balls come first; At home balls only fill what Ready balls cannot (first 24 tries), and
  // only when no other all-Ready mix exists does a shake pull one from home (the last 8 tries).
  const ready = free.filter(id => !home(P, id)), atHome = free.filter(id => home(P, id));
  for (let t = 0; t < 32; t++) {
    const order = t < 24 ? shuffle(ready).concat(shuffle(atHome)) : shuffle(free);
    let pick = kept.concat(order.slice(0, size - kept.length));
    if (anyModel && !pick.some(id => modeled(P, id))) {   // keep one ball the app can place
      const ms = free.filter(id => modeled(P, id)), m = shuffle(ms.filter(id => !home(P, id)))[0] || shuffle(ms)[0], out = pick.filter(id => !kept.includes(id)).pop();
      if (m && out) pick = pick.filter(id => id !== out).concat([m]);
    }
    ids = pick; if (key(pick) !== cur) break;
  }
  const nb = base(bag);
  nb.slots = ids.map(id => was.get(id) ? Object.assign({}, was.get(id)) : slotFor(P, id));
  if (nb.spare && !ids.includes(nb.spare)) nb.spare = null;
  return { data: nb, ids, added: ids.filter(id => !now.includes(id)), removed: now.filter(id => !ids.includes(id)), same: key(ids) === cur };
}
export function pin(bag, id, on) { const nb = base(bag); nb.slots = nb.slots.map(s => s.owned === id ? Object.assign(s, { locked: !!on }) : s); return nb; }
// A filled answer (advisor.advise) → the bag, keeping 📌 Always bring and the bag's other fields.
export function fromAnswer(P, bag, a, extra = {}) {
  const nb = base(bag), was = new Map((bag && bag.slots || []).map(s => [s.owned, s]));
  const ids = a.slots.concat(a.spare ? [a.spare] : []);
  nb.slots = ids.map(o => Object.assign(slotFor(P, o, !!(was.get(o) || {}).locked)));
  nb.spare = a.spare || null; nb.excluded = [];
  return Object.assign(nb, extra, extra.bring ? { format: formatOfBring(extra.bring) } : {});
}
