// Tournament / travel prep card (v90). Pure: projection + a saved prep + optional known patterns in,
// a card model out. Never invents a pattern length, ratio or a center; a blank stays blank. The suggested
// 6-ball bag uses advisor.advise (existing fill / checks). Recent form uses lastGames from the log book.
// Persist as prefs().preps under ap_prefs (migration-safe: a missing key is an empty list). No event-log writes.
import { advise } from './advisor.js';
import { packList, RULE18 } from './bag.js';
import { lastGames } from './card.js';
import { catOf } from './cats.js';

export { RULE18 };

export const DEFAULT_CHECKS = [
  { id: 'shoes', label: 'Shoes' },
  { id: 'tape', label: 'Tape' },
  { id: 'towel', label: 'Towel' },
  { id: 'grips', label: 'Grips / inserts' },
  { id: 'rosin', label: 'Rosin' },
  { id: 'shammy', label: 'Shammy' },
  { id: 'cleaner', label: 'Cleaner (before play starts)' }
];

export const newId = () => 'prep-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);

export function blankPrep(id) {
  return { id: id || newId(), name: '', date: '', centerId: null, centerName: '', patternSlug: null, patternName: '',
    patternFt: null, patternMl: null, patternRatio: null, patternOwn: false, slots: [], spare: null,
    checklist: DEFAULT_CHECKS.map(x => ({ id: x.id, label: x.label, done: false })) };
}

const cleanStr = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const cleanDate = v => { const s = String(v == null ? '' : v).trim(); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };
const cleanId = v => { const s = String(v == null ? '' : v).trim(); return s && s.length <= 80 ? s : null; };
const num = (v, lo, hi) => { const n = +v; return Number.isFinite(n) && n >= lo && n <= hi ? n : null; };

export function normalize(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const b = blankPrep(cleanId(raw.id) || newId());
  b.name = cleanStr(raw.name, 80);
  b.date = cleanDate(raw.date);
  b.centerId = cleanId(raw.centerId);
  b.centerName = cleanStr(raw.centerName, 80);
  b.patternSlug = cleanId(raw.patternSlug);
  b.patternName = cleanStr(raw.patternName, 80);
  b.patternFt = num(raw.patternFt, 20, 70);
  b.patternMl = num(raw.patternMl, 5, 50);
  b.patternRatio = num(raw.patternRatio, 1, 15);
  b.patternOwn = !!raw.patternOwn;
  b.slots = Array.isArray(raw.slots) ? raw.slots.map(cleanId).filter(Boolean) : [];
  b.spare = cleanId(raw.spare);
  if (Array.isArray(raw.checklist)) {
    b.checklist = raw.checklist.map((x, i) => {
      if (!x || typeof x !== 'object') return null;
      const label = cleanStr(x.label, 60); if (!label) return null;
      return { id: cleanId(x.id) || 'item-' + i, label, done: !!x.done };
    }).filter(Boolean);
  }
  return b;
}

export function loadList(raw) {
  const rows = raw && Array.isArray(raw.events) ? raw.events : raw;
  return Array.isArray(rows) ? rows.map(normalize).filter(Boolean) : [];
}

export function upsert(list, ev) {
  const x = normalize(ev); if (!x) return (list || []).slice();
  const out = (list || []).slice(), i = out.findIndex(e => e.id === x.id);
  if (i < 0) out.push(x); else out[i] = x;
  return out;
}

export const drop = (list, id) => (list || []).filter(e => e.id !== id);

export function pickActive(list, id, today = '') {
  const rows = list || [];
  if (id && rows.some(e => e.id === id)) return rows.find(e => e.id === id);
  const upcoming = rows.filter(e => e.date && e.date >= today).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
  if (upcoming.length) return upcoming[0];
  const dated = rows.filter(e => e.date).sort((a, b) => b.date.localeCompare(a.date));
  return dated[0] || rows[0] || null;
}

// Known centers only (projection). A typed name lives on the prep record; we never write a center.* event.
export function centersOf(P) {
  const out = [], seen = new Set();
  const add = (id, name) => { const n = cleanStr(name, 80); if (!n) return; const k = (id || '') + '|' + n.toLowerCase(); if (seen.has(k)) return; seen.add(k); out.push({ id: id || null, name: n }); };
  for (const c of Object.values((P && P.centers) || {})) add(c.id, c.name);
  for (const s of Object.values((P && P.sessions) || {})) add(s.centerId, s.centerName || ((P.centers || {})[s.centerId] || {}).name);
  return out.sort((a, b) => a.name.localeCompare(b.name));
}

// Known patterns only: optional catalog rows plus session-saved patterns with the fields they actually have.
export function patternsOf(catalog = [], P = null) {
  const out = [], seen = new Set();
  const add = p => {
    if (!p) return;
    const slug = cleanId(p.slug || p.patternSlug), name = cleanStr(p.name || p.patternName, 80);
    if (!slug && !name) return;
    const k = (slug || '') + '|' + name.toLowerCase(); if (seen.has(k)) return; seen.add(k);
    out.push({ slug, name, ft: num(p.ft, 20, 70), ml: num(p.ml, 5, 50), ratio: num(p.ratio, 1, 15), own: !!(p.own || p.patternOwn) });
  };
  for (const r of catalog) add(r);
  for (const s of Object.values((P && P.sessions) || {})) if (s.patternName || s.patternSlug) add({ slug: s.patternSlug, name: s.patternName, ft: s.ft, ml: s.ml, ratio: s.ratio, own: s.patternOwn });
  return out.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
}

// Footage only when the record or a known catalog/session row has it. A bare name is display-only.
export function resolvePattern(ev, known = []) {
  if (!ev) return null;
  const hit = known.find(p => ev.patternSlug && p.slug === ev.patternSlug)
    || (!ev.patternSlug && ev.patternName ? known.find(p => p.name === ev.patternName && p.ft != null) : null);
  const ft = ev.patternFt != null ? ev.patternFt : (hit && hit.ft != null ? hit.ft : null);
  const ml = ev.patternMl != null ? ev.patternMl : (hit && hit.ml != null ? hit.ml : null);
  const ratio = ev.patternRatio != null ? ev.patternRatio : (hit && hit.ratio != null ? hit.ratio : null);
  const name = ev.patternName || (hit && hit.name) || '';
  if (!name && ft == null && !ev.patternSlug) return null;
  return { slug: ev.patternSlug || (hit && hit.slug) || null, name, ft, ml, ratio, own: !!(ev.patternOwn || (hit && hit.own)) };
}

// Advise only gets a pattern when length is known. A name without footage is shown, not fed to demand.
export function advisePattern(p) {
  if (!p || p.ft == null) return null;
  return { name: p.name || 'Pattern', ft: p.ft, ml: p.ml ?? null, ratio: p.ratio ?? null };
}

export function formOf(P, n = 10) {
  const g = lastGames(P, n);
  if (!g) return { none: true, text: 'No finished games in the log book yet.' };
  let text = `Last ${g.n} game${g.n === 1 ? '' : 's'}: ${g.avg} average, high ${g.high}, low ${g.low}`;
  if (g.scored && g.scored.first) {
    const t = g.scored;
    text += `. ${t.strikes} strike${t.strikes === 1 ? '' : 's'} in ${t.first} first ball${t.first === 1 ? '' : 's'} over ${g.scoredGames} scored game${g.scoredGames === 1 ? '' : 's'}`;
  }
  return { none: false, n: g.n, avg: g.avg, high: g.high, low: g.low, scored: g.scored, scoredGames: g.scoredGames, text };
}

function itemOf(P, id) {
  const o = P && P.owned && P.owned[id]; if (!o) return null;
  const c = catOf(o.catalogId);
  return { ownedId: o.id, catalogId: o.catalogId || null, name: o.name || (c && c.name) || 'Unknown ball', benchmark: !!o.benchmark, status: o.status, note: o.note || '', cat: c };
}

export function serviceOf(P, slots, spareId, ev) {
  const items = (slots || []).map(id => itemOf(P, id)).filter(Boolean);
  const spare = spareId ? itemOf(P, spareId) : null;
  return packList(items, spare, { health: P && P.health, eventDate: ev && ev.date || null, format: 'tournament6' }).service;
}

export function suggestBag(P, ev, known = []) {
  const pat = advisePattern(resolvePattern(ev, known));
  const a = advise(P, { event: 'tournament', bring: 6, pattern: pat || undefined, style: (P.bowler || {}).style, health: P.health, eventDate: ev && ev.date || undefined });
  if (a.none) return { none: true, reason: a.reason, rows: [], spare: null, slots: [], service: [] };
  return { none: false, rows: a.rows, spare: a.spare, why: a.why, slots: a.slots, service: serviceOf(P, a.slots, a.spare, ev) };
}

export function applySuggestion(ev, sug) {
  const x = normalize(ev); if (!x || !sug || sug.none) return x;
  x.slots = (sug.slots || []).slice();
  x.spare = sug.spare || null;
  return x;
}

// Prefer slots saved on the prep (not tonight's bag.saved, so packing a tournament does not become tonight's bag).
export function displayBag(P, ev, sug) {
  const saved = ev && ev.slots && ev.slots.length, ids = saved ? ev.slots : (sug && !sug.none ? sug.slots : []);
  const spareId = saved ? ev.spare : (sug && sug.spare);
  const roleOf = (sug && sug.rows) || [];
  const rows = [];
  for (const id of ids) {
    if (id === spareId) continue;
    const it = itemOf(P, id); if (!it) continue;
    const r = roleOf.find(x => x.ownedId === id);
    rows.push({ role: r && r.label ? r.label : (r && r.role === 'benchmark' ? 'Start ball' : 'Ball'), ownedId: it.ownedId, name: it.name });
  }
  if (spareId) { const sp = itemOf(P, spareId); if (sp) rows.push({ role: 'Spare', ownedId: sp.ownedId, name: sp.name }); }
  return { rows, spare: spareId || null, service: serviceOf(P, ids, spareId, ev), fromSaved: !!saved };
}
