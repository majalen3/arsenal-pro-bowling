import { isExampleProv, isExampleSession } from '../data/seed.js';
// Display-only physics provenance. A device release input NEVER makes the simulated path measured.
export function releaseSource(field, value) {
  if (field && field.v != null && +field.v === +value) {
    if (field.prov && field.prov.kind === 'device') return ['device', 'measured'];
    return ['user', 'entered'];
  }
  return ['assumed', 'input']; // tune controls / fallback, not a sensor reading
}
export const aboutAngle = n => Number.isFinite(n) ? `about ${Math.round(n)}°` : 'no angle';
export function pathSummary(a) {
  if (!a || !Number.isFinite(a.entryBoard)) return 'No path estimate: specs are unverified.';
  if (a.gutter) return 'This model path leaves the lane before the pins.';
  const end = `reaches the pins near board ${Math.round(a.entryBoard)}`;
  if (!Number.isFinite(a.bpBoard) || !Number.isFinite(a.bpFeet)) return `No breakpoint shown; ${end}.`;
  return `Breaks near board ${Math.round(a.bpBoard)} at ${Math.round(a.bpFeet)} ft; ${end}.`;
}

// Owned instances can contain maker facts or user-entered facts. A numeric value alone never proves a maker source.
export function specSource(cat, key) {
  if (cat?.[key] == null) return ['assumed','unverified'];
  const p = cat.specFields?.[key]?.prov;
  if (p) return [p.kind || 'user', p.kind === 'manufacturer' ? 'maker' : p.kind === 'user' ? 'you reported' : 'catalog'];
  return cat.source ? ['manufacturer','maker'] : ['catalog','catalog'];
}

// ---- v130 (Part B Phase 3): one plain spec-provenance line for every ball detail page. Read-only; never invents a source or date.
const hostOf = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (_) { return null; } };
const isUrl = u => /^https:\/\//.test(u || '');
export function specProvenance(b, own) {
  const manual = !!(own && (own.manual || String(own.catalogId || '').startsWith('custom-'))) || String((b && b.id) || '').startsWith('custom-') || !!(own && own.spec && own.spec.cat && own.spec.cat.src === 'manual');
  const fields = (b && b.specFields) || {};
  const provs = Object.values(fields).map(f => f && f.prov).filter(Boolean);
  const userTyped = provs.some(p => p.kind === 'user');
  const hasSpecs = !!(b && (b.rg != null || b.diff != null));
  if (manual) {
    return { kind: 'user', text: hasSpecs ? 'Specs entered by you. Not checked against a manufacturer sheet.' : 'Specs entered by you (added by name). Specs not on file.', url: null };
  }
  // Source and checked date: the catalogue row's own fields first, else the maker provenance stored on the ball's spec fields.
  const sourced = provs.filter(p => p.kind === 'manufacturer' || p.kind === 'catalog');
  const url = isUrl(b && b.source) ? b.source : ((sourced.find(p => isUrl(p.url)) || {}).url || null);
  const dates = [b && b.checked].concat(sourced.map(p => p.date)).filter(d => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}/.test(d)).sort();
  const checked = dates.length ? dates[dates.length - 1].slice(0, 10) : null;
  const unverified = (b && b.specStatus === 'unverified') || !hasSpecs;
  if (unverified) {
    const parts = ['Specs not yet verified from a manufacturer sheet'];
    if (userTyped) parts.push('some specs entered by you');
    if (url) parts.push('maker page on file has no spec block');
    if (checked) parts.push(`checked ${checked}`);
    return { kind: 'unverified', text: parts.join(' · ') + '.', url: null };
  }
  const ref = sourced.find(p => p.url === url) || sourced[0] || null;
  const label = ref && ref.archived ? 'Spec source: archived maker page' : ref && ref.secondary ? `Spec source: ${ref.ref || 'public reference'} (not the maker)` : url ? `Spec source: maker page${hostOf(url) ? ' (' + hostOf(url) + ')' : ''}` : 'Spec source: catalogue record';
  const parts = [label, checked ? `checked ${checked}` : 'checked date not recorded'];
  if (userTyped) parts.push('some specs entered by you');
  return { kind: 'sourced', text: parts.join(' · ') + '.', url };
}

// ---- v130 (Part B Phase 3): the bowler's own logged first-ball hits (Pocket / High / Light) for one ball, across local games.
// Returns null under 3 logged hits. Read-only: counts stored tags, never touches the model.
export function loggedHits(P, ball) {
  if (!P || !ball) return null;
  const ownId = ball.ownedId || null, catId = ball.id || null;
  const catOfOwn = ownId && P.owned && P.owned[ownId] ? P.owned[ownId].catalogId : catId;
  const copies = ownId ? Object.values(P.owned || {}).concat(Object.values(P.ownedDeleted || {})).filter(o => o.catalogId === catOfOwn).length : 0;
  let pocket = 0, high = 0, light = 0;
  for (const s of (P.shots || [])) {
    if (isExampleProv(s) || isExampleSession(P, s.sessionId)) continue;
    if (s.roll != null && s.roll !== 1) continue;
    const m = s.miss; if (m !== 'pocket' && m !== 'high' && m !== 'light') continue;
    const mine = ownId ? (s.ballId === ownId || (copies <= 1 && !String(s.ballId || '').startsWith('own-') && (s.ballId === catId || s.catalogId === catId)))
      : (s.ballId === catId || s.catalogId === catId);
    if (!mine) continue;
    if (m === 'pocket') pocket++; else if (m === 'high') high++; else light++;
  }
  const n = pocket + high + light;
  if (n < 3) return null;
  let note = 'Mostly balanced around the pocket so far.';
  if (high >= 2 * light && high >= 2) note = 'Hitting high more often than light. The model may be reading a touch early or strong for your hand.';
  else if (light >= 2 * high && light >= 2) note = 'Hitting light more often than high. The model may be holding a touch late for your hand.';
  return { pocket, high, light, n, note };
}
