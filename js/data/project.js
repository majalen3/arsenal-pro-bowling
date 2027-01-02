// fold(events) → projection (DATA_SYSTEM §2.2). Pure; recomputed from the log, never edited in place.
import { stable, fnv } from './schema.js';
import { scoreGame, playOrder } from './scoring.js';
export const order = (a, b) => (a.ts - b.ts) || ((a.seq || 0) - (b.seq || 0)) || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
export function voidedSet(events) {
  const ids = new Set(), imps = new Set();
  for (const e of events) { if (e.type === 'event.voided' && e.data) ids.add(e.data.target); if (e.type === 'import.voided' && e.data) imps.add(e.data.importId); }
  for (const e of events) if (e.importId && imps.has(e.importId) && e.type !== 'import.voided' && e.type !== 'import.created') ids.add(e.id);
  return { ids, imps };
}
// Per-field last-writer-wins (ts, then event id): conflicts between devices resolve per field (§5).
function lww(target, stamps, fields, e) {
  for (const k of Object.keys(fields || {})) {
    const st = stamps[k];
    if (!st || e.ts > st.ts || (e.ts === st.ts && e.id > st.id)) { target[k] = fields[k]; stamps[k] = { ts: e.ts, id: e.id }; }
  }
}
export function project(events) {
  const evs = events.filter(e => e && e.type).slice().sort(order);
  const { ids: voided, imps } = voidedSet(evs);
  const P = { bowler: {}, owned: {}, lines: {}, notes: [], surface: [], service: [], shots: [], teamShots: [], sessions: {}, centers: {}, bags: {}, aggregates: [], measurements: [], imports: {}, gamesLogged: [], scores: [], fitness: [] };
  const st = { bowler: {}, owned: {}, sessions: {}, centers: {}, bags: {} }, accepted = new Map();
  for (const e of evs) {
    if (voided.has(e.id) || e.type === 'event.voided' || e.type === 'import.voided') continue;
    const d = e.data || {}, id = e.entityId;
    switch (e.type) {
      case 'bowler.edited': lww(P.bowler, st.bowler, d.fields, e); break;
      case 'ownedBall.created': if (!P.owned[id]) { P.owned[id] = { id, createdTs: e.ts, prov: e.prov || null, importId: e.importId || null }; st.owned[id] = {}; } lww(P.owned[id], st.owned[id], d, e); break;
      case 'ownedBall.edited': if (P.owned[id]) lww(P.owned[id], st.owned[id], d.fields, e); break;
      case 'line.created': case 'line.edited': P.lines[id] = Object.assign({}, P.lines[id], d, { key: id, ts: e.ts }); break;
      case 'line.deleted': delete P.lines[id]; break;
      case 'patternNote.created': P.notes.push(Object.assign({ id: e.id, ts: e.ts }, d)); break;
      case 'ball.surfaceLogged': P.surface.push(Object.assign({ id: e.id, ts: e.ts, prov: e.prov || null, importId: e.importId || null }, d)); break;
      case 'ball.serviced': P.service.push(Object.assign({ id: e.id, ts: e.ts, prov: e.prov || null, importId: e.importId || null }, d)); break;
      case 'ball.gamesLogged': P.gamesLogged.push(Object.assign({ id: e.id, ts: e.ts, prov: e.prov || null, importId: e.importId || null }, d)); break;
      case 'game.logged': P.scores.push(Object.assign({ id: e.id, ts: e.ts, prov: e.prov || null, importId: e.importId || null }, d)); break;
      case 'shot.logged': (d.who && d.who !== 'me' ? P.teamShots : P.shots).push(Object.assign({ id: e.id, ts: e.ts, prov: e.prov || null, importId: e.importId || null }, d)); break;
      case 'session.created': if (!P.sessions[id]) { P.sessions[id] = { id, ts: e.ts, prov: e.prov || null, importId: e.importId || null }; st.sessions[id] = {}; } lww(P.sessions[id], st.sessions[id], d, e); break;
      case 'session.edited': if (P.sessions[id]) lww(P.sessions[id], st.sessions[id], d.fields, e); break;
      case 'center.created': case 'center.edited': if (!P.centers[id]) { P.centers[id] = { id }; st.centers[id] = {}; } lww(P.centers[id], st.centers[id], d.fields || d, e); break;
      case 'bag.saved': P.bags[id] = Object.assign({ id, ts: e.ts, prov: e.prov || null, importId: e.importId || null }, d); break;
      case 'bag.deleted': delete P.bags[id]; break;
      case 'sessionAggregate.created': P.aggregates.push(Object.assign({ id: e.id, ts: e.ts, prov: e.prov || null, importId: e.importId || null }, d)); break;
      case 'releaseMeasurement.created': P.measurements.push(Object.assign({ id: e.id, ts: e.ts, prov: e.prov || null, importId: e.importId || null }, d)); break;
      case 'releaseMeasurement.accepted': accepted.set(d.measurementId, { ts: e.ts, fields: d.fields || null }); break;
      case 'import.created': P.imports[id] = Object.assign({ id, ts: e.ts, undone: false }, d); break;
      case 'fitness.warmupCompleted': case 'fitness.resetCompleted': case 'fitness.soreSpotLogged': case 'fitness.stepsLogged': case 'fitness.checkInLogged': case 'fitness.manualLogged': P.fitness.push(Object.assign({ id: e.id, ts: e.ts, type: e.type, sessionId: id, prov: e.prov || null, importId: e.importId || null }, d)); break;
      default: break;   // unknown types are kept in the log, ignored here (forward compatible)
    }
  }
  for (const i of imps) if (P.imports[i]) P.imports[i].undone = true;
  // Alpha fix 3 (v85): a deleted ball is a tombstone field (ownedBall.edited { deleted: true }, per-field LWW, so it syncs and Undo
  // writes deleted: false). It leaves P.owned and every bag; its record stays in P.ownedDeleted so history keeps its name.
  P.ownedDeleted = {};
  for (const id of Object.keys(P.owned)) if (P.owned[id].deleted === true) { P.ownedDeleted[id] = P.owned[id]; delete P.owned[id]; }
  for (const id of Object.keys(P.bags)) { const b = P.bags[id], gone = x => x && Object.prototype.hasOwnProperty.call(P.ownedDeleted, x);
    if ((b.slots || []).some(x => gone(x && x.owned)) || gone(b.spare)) P.bags[id] = Object.assign({}, b, { slots: (b.slots || []).filter(x => !gone(x && x.owned)), spare: gone(b.spare) ? null : b.spare }); }
  for (const a of P.aggregates) { const ss = P.sessions[a.sessionId]; if (ss && ss.ballId && !a.ballId) a.ballId = ss.ballId; }   // BC: a LaneTrax report tagged to a ball
  for (const m of P.measurements) if (accepted.has(m.id)) { m.accepted = true; m.acceptedTs = accepted.get(m.id).ts; }
  // Scoring fix 4: teammates' and Baker throws (data.who) live in P.teamShots, so only the bowler's own frames feed stats
  // (USBC Rule 3a: Baker games are not in averages).
  P.games = gamesOf(P.shots);
  P.health = healthOf(P);
  return P;
}
// Games from quick-log throws (shot.logged with frame/roll), grouped by session + game number.
export function gamesOf(shots) {
  const g = {};
  for (const s of shots) if (s.frame != null && s.sessionId) { const k = s.sessionId + '#' + (s.game || 1); (g[k] = g[k] || { key: k, sessionId: s.sessionId, game: s.game || 1, throws: [], balls: new Set() }).throws.push(s); if (s.ballId) g[k].balls.add(s.ballId); }
  return Object.values(g).map(x => { x.throws = playOrder(x.throws); const r = scoreGame(x.throws.map(t => ({ down: t.down, foul: !!t.foul }))); return { key: x.key, sessionId: x.sessionId, game: x.game, n: x.throws.length, balls: [...x.balls].sort(), score: r.ok ? r.total : null, complete: r.ok && r.complete, ts: Math.max(...x.throws.map(t => t.ts || 0)) }; });
}
// Ball health: games since last service of each type = fold(events). Never typed by the user.
export function healthOf(P) {
  const out = {};
  const exImp = s => /^example-arsenal(-\d+)?$/.test(s || '') || s === 'seed-owner-2026-10-23';
  const isExampleProv = e => !!e && (e.example === true || !!(e.prov && e.prov.ref === 'example') || exImp(e.importId || (e.prov && e.prov.importId)));
  // #85: a seeded example ball id stays an example ball after its import is undone (same rule as js/data/seed.js).
  const exIds = new Set(['ex-bigfoot-hybrid', 'ex-innovator', 'ex-astrophysix', 'ex-hy-road', 'ex-conspiracy-pearl', 'ex-ice-storm', 'ex-counter-attack', 'ex-hy-road-x', 'ex-trailblazer', 'ex-rattler-nu']);
  const everLoaded = Object.keys(P.imports || {}).some(id => exImp(id));
  const isExBall = id => !!id && ((everLoaded && exIds.has(id)) || isExampleProv((P.owned || {})[id]) || isExampleProv((P.ownedDeleted || {})[id]));
  const exSess = new Set(), seenSess = new Map();
  const markSess = (sid, ex) => { if (!sid) return; seenSess.set(sid, seenSess.has(sid) ? (seenSess.get(sid) && ex) : ex); };
  for (const [id, sm] of Object.entries(P.sessions || {})) {
    if (isExampleProv(sm)) exSess.add(id);
    else if (sm && isExBall(sm.ballId)) markSess(id, true);
  }
  for (const s of P.shots || []) markSess(s.sessionId, isExampleProv(s) || isExBall(s.ballId));
  for (const sc of P.scores || []) markSess(sc.sessionId, isExampleProv(sc) || isExBall(sc.ballId));
  for (const a of P.aggregates || []) markSess(a.sessionId, isExampleProv(a) || isExBall(a.ballId));
  for (const [sid, allEx] of seenSess) if (allEx) exSess.add(sid);
  const isExampleSession = (_P, sid) => !!sid && exSess.has(sid);
  // Clutter audit #4: a game can name a ball by its owned id or its catalog id. Count both under one key (the owned
  // ball), so Tonight and Bag read the same games; the record is also reachable by the catalog id.
  const owned = P.owned || {}, byCat = {};
  for (const [id, o] of Object.entries(owned)) if (o && o.catalogId) byCat[o.catalogId] = o.catalogId in byCat ? null : id;
  const canon = b => (owned[b] ? b : byCat[b] || b);
  const used = {};   // canonical ballId → [ts of each game]
  const use = (b, ts) => { const k = canon(b); (used[k] = used[k] || []).push(ts); };
  for (const g of P.games) if (!isExampleSession(P, g.sessionId)) for (const b of g.balls) use(b, g.ts);
  for (const x of P.scores) if (x.ballId && !isExampleProv(x) && !isExampleSession(P, x.sessionId)) use(x.ballId, x.ts);
  for (const x of P.gamesLogged) if (x.ballId && !isExampleProv(x) && !isExampleSession(P, x.sessionId)) for (let i = 0; i < (x.games | 0); i++) use(x.ballId, x.ts);
  const realService = P.service.filter(s => !isExampleProv(s));
  const ids = new Set([...Object.keys(used), ...realService.map(s => s.ballId).filter(Boolean).map(canon)]);
  for (const b of ids) {
    const ts = used[b] || [], last = {};
    for (const s of realService) if (s.ballId && canon(s.ballId) === b) last[s.type] = Math.max(last[s.type] || 0, s.ts);
    const since = {}; for (const t of ['refresh', 'resurface', 'detox']) since[t] = last[t] ? ts.filter(x => x > last[t]).length : null;
    out[b] = { games: ts.length, since };
  }
  for (const [cat, id] of Object.entries(byCat)) if (id && out[id] && !(cat in out)) out[cat] = out[id];
  return out;
}
export const projectionHash = P => fnv(stable(P));
