import { mkEvent } from './events.js';
export const EXAMPLE_ID = 'example-arsenal';
// Phones that loaded the earlier starter set carry this import id; it is still recognised so the offer is not repeated.
export const LEGACY_SEED_ID = 'seed-owner-2026-10-23';
export const SEED_ID = EXAMPLE_ID;
export const EXAMPLE_BALLS = [
  // [ownedId, catalogId, name, status, note]
  ['ex-bigfoot-hybrid', 'bigfoot-hybrid', 'Radical Bigfoot Hybrid', 'inBag', 'Example benchmark'],
  ['ex-innovator', 'innovator', 'Radical Innovator', 'inBag', null],
  ['ex-astrophysix', 'astrophysix', 'Storm AstroPhysiX', 'inBag', null],
  ['ex-hy-road', 'hy-road', 'Storm Original Hy-Road', 'inBag', null],
  ['ex-conspiracy-pearl', 'conspiracy-pearl', 'Radical Conspiracy Pearl', 'inBag', null],
  ['ex-ice-storm', 'ice-storm', 'Storm Ice Storm', 'inBag', 'Example spare ball'],
  ['ex-counter-attack', 'counter-attack', 'Radical Counter Attack Solid', 'benched', null],
  ['ex-hy-road-x', 'hy-road-x', 'Storm Hy-Road X', 'benched', null],
  ['ex-trailblazer', 'trailblazer', 'Radical Trail Blazer', 'benched', null],
  ['ex-rattler-nu', 'rattler-nu', 'Radical Rattler NU', 'benched', null],
];
export const EXAMPLE_BAGS = [
  ['ex-bag-tournament', 'Example tournament 6', 'tournament6', ['ex-bigfoot-hybrid', 'ex-innovator', 'ex-astrophysix', 'ex-hy-road', 'ex-conspiracy-pearl', 'ex-ice-storm'], 'ex-ice-storm'],
  ['ex-bag-league', 'Example league 3', 'league3', ['ex-bigfoot-hybrid', 'ex-hy-road', 'ex-ice-storm'], 'ex-ice-storm'],
];
export const EXAMPLE_LABEL = 'Example arsenal (not a real bowler)';
// keep is accepted for the old call shape; the example never writes bowler fields.
export function seedEvents({ deviceId = null, now = Date.now(), importId = EXAMPLE_ID } = {}) {
  const EX = { kind: 'user', ref: 'example', importId };
  const o = (extra) => Object.assign({ deviceId, ts: now, prov: EX, importId }, extra);
  const out = [mkEvent('import.created', importId, { kind: 'seed', label: EXAMPLE_LABEL, fileName: null, counts: { balls: EXAMPLE_BALLS.length, bags: EXAMPLE_BAGS.length } }, o())];
  EXAMPLE_BALLS.forEach(([id, cat, name, status, note], i) => out.push(mkEvent('ownedBall.created', id, { catalogId: cat, name, status, note, benchmark: id === 'ex-bigfoot-hybrid', example: true }, o({ ts: now + i + 1 }))));
  EXAMPLE_BAGS.forEach(([id, name, format, slots, spare], i) => out.push(mkEvent('bag.saved', id, { name, format, slots: slots.map(s => ({ owned: s, locked: false })), spare, excluded: [] }, o({ ts: now + 20 + i }))));
  return out;
}
export const exampleEvents = seedEvents;

// v135: "Example" badge helpers, presentation only; read existing provenance, store nothing.
const exImp = s => /^example-arsenal(-\d+)?$/.test(s || '') || s === LEGACY_SEED_ID;
const exEvent = e => !!e && ((e.prov && e.prov.ref === 'example') || exImp(e.importId) || !!(e.data && e.data.example === true));
export const isExampleProv = e => !!e && (e.example === true || !!(e.prov && e.prov.ref === 'example') || exImp(e.importId || (e.prov && e.prov.importId)));
export const isExampleOwned = isExampleProv;
// v137 (Brief A): a bag shows the Example badge iff it currently contains at least one example owned ball (clears when the last example ball leaves).
export function bagHasExample(P, bag) {
  if (!P || !bag) return false;
  const owned = P.owned || {}, ids = (bag.slots || []).map(s => s && s.owned).filter(Boolean);
  if (bag.spare) ids.push(bag.spare);
  return ids.some(id => isExampleOwned(owned[id]));
}
// Legacy helper kept for provenance inspection: a bag's first non-voided bag.saved event carries example provenance.
export function exampleBagIds(events) {
  const evs = (events || []).filter(e => e && e.type), vids = new Set(), vimps = new Set(), first = new Map();
  for (const e of evs) { if (e.type === 'event.voided' && e.data) vids.add(e.data.target); if (e.type === 'import.voided' && e.data) vimps.add(e.data.importId); }
  for (const e of evs.slice().sort((a, b) => (a.ts - b.ts) || ((a.seq || 0) - (b.seq || 0))))
    if (e.type === 'bag.saved' && !vids.has(e.id) && !(e.importId && vimps.has(e.importId)) && !first.has(e.entityId)) first.set(e.entityId, exEvent(e));
  return new Set([...first].filter(([, x]) => x).map(([id]) => id));
}
// v137 (Brief A): one provenance rule for sessions/nights across Card, recaps, trophies and Log book.
const exSessCache = new WeakMap();
function exampleSessionSet(P) {
  let set = exSessCache.get(P);
  if (set) return set;
  set = new Set();
  // #85/#88: an example ball stays an example ball after its arsenal import is undone (the owned record is gone,
  // the shot still names the seeded id), so the sample classification is durable.
  const exIds = new Set(EXAMPLE_BALLS.map(b => b[0]));
  const owned = P.owned || {}, gone = P.ownedDeleted || {};
  const everLoaded = Object.keys(P.imports || {}).some(id => exImp(id));
  const isExBall = id => !!id && ((everLoaded && exIds.has(id)) || isExampleOwned(owned[id]) || isExampleOwned(gone[id]));
  const seen = new Map(); // sid -> allExample boolean
  const mark = (sid, ex) => { if (!sid) return; seen.set(sid, seen.has(sid) ? (seen.get(sid) && ex) : ex); };
  for (const [id, sm] of Object.entries(P.sessions || {})) {
    if (isExampleProv(sm)) set.add(id);
    else if (sm && isExBall(sm.ballId)) mark(id, true);
  }
  for (const s of P.shots || []) { mark(s.sessionId, isExampleProv(s) || isExBall(s.ballId)); }
  for (const sc of P.scores || []) { mark(sc.sessionId, isExampleProv(sc) || isExBall(sc.ballId)); }
  for (const a of P.aggregates || []) { mark(a.sessionId, isExampleProv(a) || isExBall(a.ballId)); }
  for (const m of P.measurements || []) { mark(m.sessionId, isExampleProv(m) || isExBall(m.ballId)); }
  for (const [sid, allEx] of seen) if (allEx) set.add(sid);
  exSessCache.set(P, set);
  return set;
}
export const exampleSessionSetOf = P => (P ? exampleSessionSet(P) : new Set());
export function isExampleSession(P, sid) {
  if (!P || !sid) return false;
  return exampleSessionSet(P).has(sid);
}
// A night is example if its creating session.created event is example or every non-voided event that created it is.
export function isExampleNight(events, sid) {
  const evs = (events || []).filter(e => e && e.type), vids = new Set(), vimps = new Set();
  for (const e of evs) { if (e.type === 'event.voided' && e.data) vids.add(e.data.target); if (e.type === 'import.voided' && e.data) vimps.add(e.data.importId); }
  const mine = evs.filter(e => !vids.has(e.id) && !(e.importId && vimps.has(e.importId)) && (e.entityId === sid || (e.data && e.data.sessionId === sid)) && /^(session\.created|shot\.logged|game\.logged|sessionAggregate\.created|releaseMeasurement\.created)$/.test(e.type));
  if (!mine.length) return false;
  const sc = mine.find(e => e.type === 'session.created');
  if (sc && exEvent(sc)) return true;
  return mine.every(exEvent);
}
