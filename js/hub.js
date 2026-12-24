// Glue between the UI (store.js) and the v1 event log (js/data/). Opens IndexedDB after first paint, migrates v0 once,
// offers (never auto-loads) the Example arsenal, and emits 'data' on every change.
import { setSink, pendingWrites, rawGet, rawSet, hydrateOwnedState, setOwnedMirror, deviceId, emit, on, profile, lsGet, lsSet, objGet, LS } from './store.js';
import { createDB } from './data/db.js';
import { bestBackend, memoryBackend } from './data/idb.js';
import { mkEvent, voidImport } from './data/events.js';
import { seedEvents, SEED_ID, LEGACY_SEED_ID } from './data/seed.js';
import { LEGACY_KEYS } from './data/migrate.js';
import { prepareFoundation } from './data/foundation.js';
import { registerOwned } from './cc/cats.js';
import * as PERF from './perf.js';
export let db = null;
let readyP = null;
export const ready = () => readyP || (readyP = init());
// Added balls resolve via cats.catOf. registerOwned only needs to run when the projection is a new object (it was running on every
// call: 150k times in one profiling session, v75 owner t134u); db.projection() hands back the same object until the log changes.
let registered = null;
export const proj = () => { const P = db ? db.projection() : null; if (P && P !== registered) { registerOwned(P); registered = P; } return P; };
async function init() {
  const t0 = performance.now(), endInit = PERF.span('hub.init');
  let be; try { be = await bestBackend(); } catch (e) { be = memoryBackend(); }
  db = createDB(be, { deviceId: deviceId() }); await db.open();
  const legacy = {}; for (const k of LEGACY_KEYS) { const v = rawGet(k); if (v != null) legacy[k] = v; }
  const capturedPending = pendingWrites();
  const r = await db.migrate(legacy);
  await prepareFoundation(db, legacy);
  const guard = objGet('ap_sync_guard') || {};
  if (guard.account && !db.meta.accountBinding) await db.setMeta('accountBinding', guard.account);
  if (guard.blocked || (guard.account && db.meta.accountBinding && guard.account !== db.meta.accountBinding)) await db.setMeta('privacyConflict', true);
  rawSet('ap_sync_guard', JSON.stringify({ v:1, account:db.meta.accountBinding || guard.account || null, blocked:!!db.meta.privacyConflict }));
  registerOwned(db.projection()); hydrateOwnedState();
  // Writes made before the log opened are already inside the migrated ap_* snapshot, so drop only the captured prefix when migration ran; later pending writes must still append.
  setSink((type, id, data) => db.append([mkEvent(type, id, data, { deviceId: deviceId(), prov: { kind: 'user' } })]), { dropPending:r.ran ? capturedPending : 0 });
  // Nothing is auto-loaded (de-brand 2026-10-31): a fresh phone starts empty and Tonight offers the clearly labelled
  // Example arsenal on one tap. `seeded` is still stamped so older code paths keep their meaning.
  if (!db.meta.seeded) await db.setMeta('seeded', Date.now());
  await migrateStatus();
  on('profile', syncOwnedFromProfile);
  db.on(() => { emit('data'); setTimeout(migrateStatus, 0); });   // a restored or synced old backup can bring `excluded` back
  window.__apData = { backend: be.kind, bootMs: Math.round(performance.now() - t0), events: () => db.events().length, hash: () => db.hash(), projection: () => db.projection() };
  emit('data');
  PERF.painted.then(() => import('./sync.js')).then(m => m.startOutbox(db)).catch(() => {});   // v80: after the first screen paints
  endInit();
  return db;
}
// The More → "My bag" picker still writes ap_profile.owned; mirror new picks into ownedBall events (never removes).
function syncOwnedFromProfile() {
  const p = profile(); if (!db || !p || p.ownedVersion === 1 || !Array.isArray(p.owned)) return;
  const P = db.projection(), have = new Set(Object.values(P.owned).map(o => o.catalogId).filter(Boolean));
  const add = p.owned.filter(id => typeof id === 'string' && !have.has(id)).map(id => mkEvent('ownedBall.created', 'own-' + id, { catalogId: id, name: null, status: 'inBag' }, { deviceId: deviceId(), prov: { kind: 'user' } }));
  if (add.length) db.append(add);
}
// P1.3: Exclude is gone. Any bag still carrying `excluded` has its list cleared (At home is now just Ready, so no ball changes status). Idempotent, so it is safe on every change. status.js loads only when needed (fast boot).
let migrating = false;
async function migrateStatus() {
  if (!db || migrating) return; const P = db.projection(); if (!Object.values(P.bags || {}).some(b => (b.excluded || []).length)) return;
  const ev = (await import('./cc/status.js')).migrateExcluded(P); if (!ev.length) return;
  migrating = true;
  try { await db.append(ev.map(([t, id, d]) => mkEvent(t, id, d, { deviceId: deviceId(), prov: { kind: 'app', ref: 'status-migration-2026-10-24' } }))); } finally { migrating = false; }
}
export async function add(type, entityId, data, o = {}) { await ready(); return db.append([mkEvent(type, entityId, data, Object.assign({ deviceId: deviceId(), prov: { kind: 'user' } }, o))]); }
export async function addMany(list) { await ready(); return db.append(list); }
export async function undoImport(importId) { await ready(); return db.append([voidImport(importId, { deviceId: deviceId() })]); }
// The ap_* keys are the hot mirror the v1 screens + v1 API read. After a restore onto a wiped phone they are empty while the
// log is full: rebuild each EMPTY key from the projection (never overwrites a key that has data). No events are recorded.
export function hydrateMirror() {
  if (!db) return 0; const P = db.projection(); let n = 0;
  const vals = o => Object.values(o);
  if (!lsGet(LS.lines).length && vals(P.lines).length) { lsSet(LS.lines, vals(P.lines).map(l => ({ ballId: l.ballId, ownedId: l.ownedId || null, catalogId: l.catalogId || null, eyes: l.eyes, name: l.name, release: l.release, aim: l.aim, speed: l.speed, rev: l.rev, oil: l.oil, finish: l.finish, pattern: l.pattern, note: l.note || '', updatedAt: l.ts, synced: false }))); n++; emit('lines'); }
  if (!lsGet(LS.surface).length && P.surface.length) { lsSet(LS.surface, P.surface.map(s => ({ ballId: s.ballId, date: s.date, finish: s.finish, synced: false }))); n++; }
  if (!lsGet(LS.notes).length && P.notes.length) { lsSet(LS.notes, P.notes.map(x => ({ lane: x.lane, oil: x.oil, adjustment: x.adjustment, synced: false }))); n++; }
  const legacyShots = P.shots.filter(x => x.frame == null && x.miss);
  if (!lsGet(LS.shots).length && legacyShots.length) { lsSet(LS.shots, legacyShots.map(x => ({ t: x.ts, ballId: x.ballId, pattern: x.pattern, miss: x.miss, before: x.before, after: x.after }))); n++; }
  if (!objGet(LS.profile) && (Object.keys(P.bowler).length || Object.keys(P.owned).length)) {
    const b = P.bowler, v = f => (f && typeof f === 'object' && 'v' in f) ? f.v : f;
    const pr = { hand: b.hand === 'left' || b.hand === 'right' ? b.hand : null,   // explicit hand only; never guessed
                 style: b.style || null, speed: v(b.speed) ?? '', rev: v(b.rev) ?? '', pap: v(b.pap) ?? '', tilt: v(b.tilt) ?? '', ownedVersion: 1, owned: vals(P.owned).map(o => o.catalogId).filter(Boolean) };
    lsSet(LS.profile, pr); n++; emit('profile');
  }
  if (n) emit('alley');
  return n;
}
// gen/base: the app loads the Example arsenal; tests pass their own fixture (tests/data/fixtures/sample_arsenal.mjs).
export async function loadStarter(gen = seedEvents, base = SEED_ID) {
  await ready(); const P = db.projection(), mine = k => k && (k.startsWith(base) || k.startsWith(LEGACY_SEED_ID));
  if (Object.values(P.owned).some(o => mine(o.importId))) return [];
  const n = Object.keys(P.imports).filter(k => k.startsWith(base)).length, keep = Object.keys(P.bowler || {}).filter(k => P.bowler[k] != null && P.bowler[k] !== '');
  return db.append(gen({ deviceId: deviceId(), importId: n ? base + '-' + (n + 1) : base, keep }));
}

// Reversal is append-only and limited to the explicitly confirmed review batch. Never wipes a database.
export async function undoOwnershipReview() {
  await ready(); const r = db.meta.ownershipReview;
  if (!r?.confirmed || !r.importId) return;
  await undoImport(r.importId);
  let original = {}; try { original = JSON.parse(db.meta.foundationSnapshot?.keys.ap_profile || '{}'); } catch (_) {}
  setOwnedMirror(original.owned || [], original.ownedVersion);
  await db.setMeta('ownershipReview', { ...r, needed:true, confirmed:false, undoneAt:Date.now() });
}

// v140 (Gate 2.2): in-app Clear all data — wipes IndexedDB event log + app localStorage keys and resets in-memory mirrors.
export async function clearAllData() {
  await ready();
  await db.wipe();
  registered = null;
  try { for (const k of Object.keys(localStorage)) if (/^(ap_|pw_)/.test(k)) localStorage.removeItem(k); } catch (_) {}
  try { for (const k of Object.keys(sessionStorage)) if (/^(ap_|pw_)/.test(k)) sessionStorage.removeItem(k); } catch (_) {}
  emit('profile'); emit('state'); emit('data');
}
