// Compare views draw every ball's line finishing at the pocket (owner t122u). Drawing/target layer only: simulatePath and
// analyze() are unchanged; this only searches the inputs (aim, then feet) for each ball so its model line enters at board 17.5
// (1-3 for a right-hander; the lane mirrors for a left-hander), and cuts the drawn path at the head pin. Everything it derives
// is an estimate and is labelled as one.
import { analyze, HEAD_Y, RANGES, xToBoard } from '../engine.js';
export const POCKET = 17.5, TOL = 0.5;
const err = a => a && !a.gutter && a.entryBoard != null ? Math.abs(a.entryBoard - POCKET) : 99;
// The drawn path ends where the model line crosses the head-pin line (no wandering past it into the pit).
export function cutAtPins(a) {
  const pts = a.points || [], out = [];
  for (let i = 0; i < pts.length; i++) {
    if (pts[i].y <= HEAD_Y && i) { const p = pts[i - 1], c = pts[i], f = (p.y - HEAD_Y) / (p.y - c.y); out.push({ ...c, x: p.x + (c.x - p.x) * f, y: HEAD_Y }); return Object.assign({}, a, { points: out }); }
    out.push(pts[i]);
  }
  return Object.assign({}, a, { points: out });
}
export function fitToPocket(ball, base = {}) {
  const at = ov => { const a = analyze(ball, ov); return { ov, a, e: err(a) }; };
  let best = at(base);
  if (best.e > TOL / 2) {
    const [lo, hi] = RANGES.aim, rels = [base.release];
    for (let d = 1; d <= 10; d++) rels.push(base.release + d, base.release - d);
    for (const release of rels) {
      if (release == null || release < RANGES.release[0] || release > RANGES.release[1]) continue;
      for (let aim = lo; aim <= hi; aim += 0.5) { const c = at({ ...base, release, aim }); if (c.e < best.e) best = c; }
      if (best.e <= TOL / 2) break;
    }
    for (let aim = best.ov.aim - 0.5; aim <= best.ov.aim + 0.5; aim += 0.1) { const c = at({ ...best.ov, aim: Math.round(aim * 10) / 10 }); if (c.e < best.e) best = c; }
  }
  const fitted = best.ov.release !== base.release || best.ov.aim !== base.aim;
  const end = cutAtPins(best.a), last = end.points[end.points.length - 1];
  return { result: end, ov: best.ov, fitted, ok: best.e <= TOL, endBoard: last ? xToBoard(last.x) : null, entryBoard: best.a.entryBoard };
}

// v113: Compare difference summary.
const f1c = v => v == null ? '\u2014' : (+v).toFixed(1);
// Pure: takes the compared balls plus their same-line model results (from engine analyze) and
// returns short lines saying what differs, or plainly why it can't tell. Never guesses specs.
const isGen = s => !s || /^(use your (own )?lane notes|no verified catalog guidance)\.?$/i.test(String(s).trim());
const strip = s => String(s || '').trim().replace(/\.$/, '');
const joinAnd = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];

export function noSpecsReason(b, { specOK, coverKind }) {
  if (!specOK(b)) return `${b.name} has no verified specs, so its line can't be drawn.`;
  const ck = coverKind(b);
  if (ck === 'Plastic') return `${b.name} is plastic: it goes straight, so there's no hook line to compare.`;
  return `${b.name}'s cover (${ck === 'unverified' || !b.cover ? 'not verified' : b.cover}) isn't modelled, so its line can't be drawn.`;
}

// ps: balls; res: analyze(b) per ball (same line); deps: { specOK, modelOK, coverKind }
export function compareDiff(ps, res, deps) {
  const ok = ps.map(b => !!deps.modelOK(b));
  const notes = ps.filter((b, i) => !ok[i]).map(b => noSpecsReason(b, deps));
  const modelled = ps.map((b, i) => i).filter(i => ok[i]);
  const items = [];
  const add = (label, val) => { const v = ps.map((b, i) => val(b, i)); const shown = v.filter((x, i) => x != null); if (new Set(v.map(x => x == null ? '\u2205' : x)).size > 1 || (shown.length && shown.length < v.length)) items.push({ label, vals: v }); };
  add('RG', b => b.rg != null ? String(b.rg) : null);
  add('Differential', b => b.diff != null ? String(b.diff) : null);
  add('Cover', b => { const ck = b.cover ? deps.coverKind(b) : null; if (!ck) return null; return b.coverName && !b.coverName.toLowerCase().includes(ck.toLowerCase()) ? `${ck} (${b.coverName})` : (b.coverName || ck); });
  add('Breakpoint', (b, i) => ok[i] && res[i] && res[i].bpBoard != null ? `${f1c(res[i].bpBoard)} @ ${Math.round(res[i].bpFeet)} ft` : null);
  add('Same-line entry', (b, i) => ok[i] && res[i] && res[i].entryBoard != null ? `${f1c(res[i].entryBoard)}${res[i].call ? ' \u00b7 ' + (deps.callLabel ? deps.callLabel(res[i].call) : res[i].call) : ''}` : null);
  add('Use when', b => isGen(b.when) ? null : strip(b.when));
  let sameModel = null;
  if (modelled.length >= 2) {
    const key = i => [f1c(res[i].entryBoard), f1c(res[i].bpBoard), Math.round(res[i].bpFeet), res[i].call].join('|');
    const groups = {}; modelled.forEach(i => (groups[key(i)] ||= []).push(ps[i].name));
    const same = Object.values(groups).filter(g => g.length > 1);
    if (same.length) { const i = modelled.find(j => ps[j].name === same[0][0]);
      // specs differ only if a spec we show (RG, differential, cover) differs between the same-model balls
      const idx = same[0].map(n => ps.findIndex(b => b.name === n)), specKey = j => [ps[j].rg, ps[j].diff, deps.coverKind(ps[j])].join('|');
      const specsDiffer = new Set(idx.map(specKey)).size > 1;
      sameModel = `${joinAnd(same[0])} model the same on this line (entry ${f1c(res[i].entryBoard)}, breakpoint ${f1c(res[i].bpBoard)} @ ${Math.round(res[i].bpFeet)} ft)${specsDiffer ? ', even though their specs differ' : ''}.`; }
  }
  if (!items.length && !notes.length && !sameModel) notes.push(`${joinAnd(ps.map(b => b.name))} have the same specs and model the same on this line.`);
  return { items, notes, sameModel };
}
