// v98: "Try <ball>" on the Strike line. READ-ONLY: it calls the engine's analyze() (which wraps simulatePath, unchanged) and never
// writes S, the event log or the projection. It compares the owner's other Ready-to-bring balls (status inBag) with the ball on
// the lane, under the lane's own pattern, surface, oil, speed and revs, using the metric the Strike line already uses:
// analyze().call === 'STRIKE' (entry board within 0.7 of 17.5 AND entry angle 4-6), plus how many of six small misses still strike
// (the same six nudges as engine.sensitivity: speed +-0.5, revs +-20, laydown +-1).
// A candidate ball is judged on its own kept line when the bowler has one (that is where "Use it" puts them); otherwise on its best
// line within NEAR boards of the stand on the lane (laydown +-4, aim +-1.5 in half steps): a different ball needs a different
// line, and the lane re-seeds one when the ball is switched. The ball on the lane is judged on the line the screen shows: that is the result the
// bowler sees, and Optimize (not a ball change) is the tool for moving its line.
// Margin rule (documented in docs/DECISIONS.md, v98): a ball is suggested only when, on its line, it strikes and holds at least
// MIN_HOLD of 6 small misses, AND the ball on the lane either does not strike or holds at least MIN_GAIN fewer. Ties and small
// gains stay silent. Nothing here ranks ball styles or types; it is one ball against the ball on the lane.
import { analyze } from '../engine.js';
export const MIN_HOLD = 4, MIN_GAIN = 2, NEAR = { rel: 4, aim: 1.5 };
const nudges = [{ speed: +0.5 }, { speed: -0.5 }, { rev: +20 }, { rev: -20 }, { release: +1 }, { release: -1 }];
// How a ball does at one line: { strike, hold (0-6), off (boards from 17.5, smaller is better) }
export function rate(cat, line, base, eng = analyze) {
  const ov = { release: line.release, aim: line.aim }, a = eng(cat, ov);
  const strike = a.call === 'STRIKE';
  const off = a.entryBoard == null || a.gutter ? Infinity : Math.abs(a.entryBoard - 17.5);
  let hold = 0;
  if (strike) for (const n of nudges) {
    const v = { release: line.release, aim: line.aim };
    if (n.speed) v.speed = +base.speed + n.speed; if (n.rev) v.rev = +base.rev + n.rev; if (n.release) v.release = line.release + n.release;
    if (eng(cat, v).call === 'STRIKE') hold++;
  }
  return { strike, hold, off };
}
// Best line within NEAR of `line`: most small misses still strike, then closest to 17.5, then closest to `line`.
export function rateNear(cat, line, base, eng = analyze) {
  let best = null;
  for (let dr = -NEAR.rel; dr <= NEAR.rel; dr++) for (let da = -NEAR.aim; da <= NEAR.aim; da += 0.5) {
    const l = { release: line.release + dr, aim: line.aim + da };
    if (l.release < 5 || l.release > 30) continue;
    if (eng(cat, l).call !== 'STRIKE') continue;
    const r = rate(cat, l, base, eng), d = Math.abs(dr) + Math.abs(da);
    if (!best || r.hold > best.hold || (r.hold === best.hold && (r.off < best.off - 0.05 || (Math.abs(r.off - best.off) <= 0.05 && d < best.d)))) best = { ...r, d, line: l };
  }
  return best || { strike: false, hold: 0, off: Infinity, line };
}
// current: { cat, line:{release, aim} }; candidates: [{ id, cat, line? }] (line defaults to the current line); base: { speed, rev }
// Returns { id, cat, hold, now } for the best clearly-better ball, else null.
export function betterBall({ current, candidates, base, eng = analyze }) {
  // The ball on the lane is judged on the line the screen shows (the result the bowler sees), with the lane's own speed and revs.
  const eng2 = (cat, ov) => eng(cat, Object.assign({ speed: +base.speed, rev: +base.rev }, ov));   // read-only: overrides only
  const now = rate(current.cat, current.line, base, eng2); let best = null;
  for (const c of candidates) {
    if (!c || !c.cat || c.cat === current.cat) continue;
    const r = c.line ? rate(c.cat, c.line, base, eng2) : rateNear(c.cat, current.line, base, eng2);
    if (!r.strike || r.hold < MIN_HOLD) continue;
    if (now.strike && r.hold < now.hold + MIN_GAIN) continue;
    if (!best || r.hold > best.hold || (r.hold === best.hold && r.off < best.off)) best = { id: c.id, cat: c.cat, hold: r.hold, off: r.off, now: now.hold, nowStrike: now.strike };
  }
  return best;
}
// Owned-ball ids that are Ready (status inBag or the old benched; a missing status counts as Ready, like the Arsenal shelves).
// Maintenance (proShop), retired and removed balls are never suggested.
export const readyIds = (owned, exceptId) => Object.entries(owned || {}).filter(([id, o]) => id !== exceptId && o && !o.removed && o.status !== 'proShop' && o.status !== 'retired').map(([id]) => id);
// One small cache per set of conditions: dragging back to a line already seen costs nothing.
const cache = new Map();
export function cached(key, fn) { if (cache.has(key)) return cache.get(key); const v = fn(); cache.set(key, v); if (cache.size > 40) cache.delete(cache.keys().next().value); return v; }
export const clearCache = () => cache.clear();
