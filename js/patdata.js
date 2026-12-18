// Pattern library (Kegel Pattern Library via CarryDown). Loaded on demand only.
let idx = null, steps = null;
export const SOURCE = 'Kegel Pattern Library via CarryDown';
let idxP = null;   // one fetch even when the first touch and the post-paint timer both ask (v80)
export function loadIndex() {
  if (idx) return Promise.resolve(idx);
  return idxP || (idxP = (async () => {
    const r = await fetch('data/patterns-index.json'); if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json();
    idx = j.rows.map(([slug, name, series, ft, ratio, ml, src, len]) => ({ slug, name, series, ft, ratio, ml, src, len }));
    return idx;
  })().catch(e => { idxP = null; throw e; }));
}
export async function loadSteps(slug) {
  if (!steps) { const r = await fetch('data/patterns-steps.json'); if (!r.ok) throw new Error('HTTP ' + r.status); steps = await r.json(); }
  return (steps[slug] || []).map(([dir, bl, br, loads, ft0, ft1, mics]) => ({ dir, bl, br, loads, ft0, ft1, mics }));
}
// v125 BA-26: a library pattern picked for tonight -> the session fields Tonight, the advisor and Strike line already read.
export const sportFields = row => ({ pickId: null, patternOwn: false, patternSlug: row.slug, patternName: row.name, ft: row.ft, ml: row.ml != null ? row.ml : null, ratio: row.ratio != null ? row.ratio : null });
export const CLEAR_PATTERN = { pickId: null, patternOwn: false, patternSlug: null, patternName: null, ft: null, ml: null, ratio: null };
export function matchPatterns(rows, q, n = 30) {
  const ws = String(q || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
  return (rows || []).filter(p => ws.every(w => (p.name + ' ' + (p.series || '') + ' ' + (p.ft || '')).toLowerCase().includes(w))).slice(0, n);
}

// ---- v131 (Part B Phase 4): Pattern of the week. Deterministic by ISO week (local calendar day), same for everyone that week.
// Prefers patterns with full length, volume and ratio data; falls back to the whole list if none qualify.
export function isoWeekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = d.getUTCDay() || 7; d.setUTCDate(d.getUTCDate() + 4 - day);
  const y0 = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - y0) / 86400000 + 1) / 7);
  return d.getUTCFullYear() * 100 + week;
}
export function patternOfWeek(list, date = new Date()) {
  const all = (list || []).filter(p => p && p.slug);
  const full = all.filter(p => Number.isFinite(+p.ft) && p.ft != null && Number.isFinite(+p.ml) && p.ml != null && Number.isFinite(+p.ratio) && p.ratio != null);
  const pool = (full.length ? full : all).slice().sort((a, b) => (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
  if (!pool.length) return null;
  const k = isoWeekKey(date);
  let x = Math.imul(k, 2654435761) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x = (x ^ (x >>> 13)) >>> 0;   // spread neighbouring weeks (Math.imul keeps 32-bit precision)
  return pool[x % pool.length];
}
