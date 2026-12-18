// v130 (Part B Phase 3): spec provenance line, logged-shot feedback vs the model, and a first-class left-handed set (from the A-2 failure).
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
globalThis.location = globalThis.location || { hostname: 'localhost', host: 'localhost', origin: 'http://localhost', href: 'http://localhost/', search: '', hash: '', protocol: 'http:' };
globalThis.window = globalThis.window || globalThis; globalThis.addEventListener = globalThis.addEventListener || (() => {});
const PV = await import('../../js/cc/provenance.js');
const H = await import('../../js/cc/hand.js');
const S = await import('../../js/store.js');
const C = await import('../../js/cc/community.js');
const { balls } = await import('../../js/data.js');

test('v130 provenance: catalogue ball with a maker page shows that source and its checked date', () => {
  const b = balls.find(x => x.id === 'rattler-big-bite');
  const r = PV.specProvenance(b, null);
  assert.equal(r.kind, 'sourced'); assert.equal(r.url, b.source);
  assert.match(r.text, /Spec source: maker page \(radicalbowling\.com\)/); assert.ok(r.text.includes(`checked ${b.checked}`));
});
test('v130 provenance: maker-catalogue ball keeps source + date from its stored spec fields (was "No manufacturer page found")', () => {
  const url = 'https://www.motivbowling.com/products/balls/light-medium-oil/venom-shock.html';
  const b = { id: 'sc-motiv-venom-shock', ownedId: 'own-1', name: 'Venom Shock', rg: 2.48, diff: 0.034, specFields: { rg: { v: 2.48, prov: { kind: 'manufacturer', ref: 'motivbowling.com', url, date: '2026-11-10' } } } };
  const r = PV.specProvenance(b, { id: 'own-1', catalogId: b.id });
  assert.equal(r.kind, 'sourced'); assert.equal(r.url, url); assert.match(r.text, /motivbowling\.com/); assert.match(r.text, /checked 2026-11-10/);
});
test('v130 provenance: unverified catalogue ball says so plainly and keeps its real checked date', () => {
  const b = balls.find(x => x.id === 'hy-road-pearl');
  const r = PV.specProvenance(b, null);
  assert.equal(r.kind, 'unverified'); assert.match(r.text, /^Specs not yet verified from a manufacturer sheet/); assert.ok(r.text.includes(`checked ${b.checked}`));
});
test('v130 provenance: ball added by name reads "Specs entered by you"; no invented source or date', () => {
  const own = { id: 'own-2', catalogId: 'custom-abc', manual: true };
  const r = PV.specProvenance({ id: 'custom-abc', ownedId: 'own-2', rg: null, diff: null }, own);
  assert.equal(r.kind, 'user'); assert.match(r.text, /^Specs entered by you/); assert.equal(r.url, null); assert.doesNotMatch(r.text, /checked \d/);
  const typed = PV.specProvenance({ id: 'custom-abc', ownedId: 'own-2', rg: 2.5, diff: 0.04 }, own);
  assert.match(typed.text, /^Specs entered by you/);
});
test('v130 provenance: sourced ball without a checked date says the date is not recorded', () => {
  const r = PV.specProvenance({ id: 'x', rg: 2.5, diff: 0.04, source: 'https://example.com/ball' }, null);
  assert.match(r.text, /checked date not recorded/);
});

const shot = (ballId, catalogId, miss, roll = 1) => ({ ballId, catalogId, miss, roll, frame: 1 });
test('v130 logged hits: hidden under 3 hits; exact counts from 3; only this ball and first-ball tags count', () => {
  const P = { owned: { 'own-a': { catalogId: 'rattler' }, 'own-b': { catalogId: 'nova' } }, shots: [shot('own-a', 'rattler', 'high'), shot('own-a', 'rattler', 'pocket')] };
  const ball = { id: 'rattler', ownedId: 'own-a', name: 'Rattler' };
  assert.equal(PV.loggedHits(P, ball), null);
  P.shots.push(shot('own-a', 'rattler', 'high'), shot('own-b', 'nova', 'light'), shot('own-a', 'rattler', 'light', 2), shot('own-a', 'rattler', null), shot('own-a', 'rattler', 'light'));
  const r = PV.loggedHits(P, ball);
  assert.deepEqual([r.pocket, r.high, r.light, r.n], [1, 2, 1, 4]);
});
test('v130 logged hits: directional note only when High or Light clearly dominates', () => {
  const mk = tags => ({ owned: { 'own-a': { catalogId: 'r' } }, shots: tags.map(t => shot('own-a', 'r', t)) });
  const ball = { id: 'r', ownedId: 'own-a' };
  assert.match(PV.loggedHits(mk(['high', 'high', 'pocket', 'light']), ball).note, /^Hitting high more often than light/);
  assert.match(PV.loggedHits(mk(['light', 'light', 'light', 'high']), ball).note, /^Hitting light more often than high/);
  assert.equal(PV.loggedHits(mk(['high', 'light', 'pocket']), ball).note, 'Mostly balanced around the pocket so far.');
  assert.equal(PV.loggedHits(mk(['pocket', 'pocket', 'pocket', 'high']), ball).note, 'Mostly balanced around the pocket so far.');
  assert.match(PV.loggedHits(mk(['high', 'light', 'light']), ball).note, /^Hitting light more often than high/);   // light 2 = 2x high
  assert.equal(PV.loggedHits(mk(['high', 'high', 'light', 'light', 'pocket']), ball).note, 'Mostly balanced around the pocket so far.');
});
test('v130 logged hits: legacy shots keyed by catalogue id count for the single owned copy only', () => {
  const ball = { id: 'r', ownedId: 'own-a' };
  const one = { owned: { 'own-a': { catalogId: 'r' } }, shots: [shot('r', null, 'high'), shot('r', 'r', 'high'), shot(null, 'r', 'pocket')] };
  assert.equal(PV.loggedHits(one, ball).n, 3);
  const two = { owned: { 'own-a': { catalogId: 'r' }, 'own-c': { catalogId: 'r' } }, shots: one.shots };
  assert.equal(PV.loggedHits(two, ball), null);
});

// ---- Left-handed set (A-2: a hand saved in Me read "Hand not set") ----
test('v130 lefty: saving Left-handed persists in the profile store (ap_profile) and survives a re-read', () => {
  mem.clear(); H.setHand('left');
  const saved = JSON.parse(localStorage.getItem('ap_profile'));
  assert.equal(saved.hand, 'left'); assert.equal(saved.handSource, 'user-reported');
  assert.equal(H.hand(), 'left'); assert.equal(H.isLefty(), true); assert.equal(S.profile().hand, 'left');
});
test('v130 lefty: Me profile summary and identity tag read Left-handed / Lefty, never "Hand not set"', () => {
  mem.clear(); localStorage.setItem('ap_profile', JSON.stringify({ hand: 'left', style: 'stroker', entered: {} }));   // the A-2 Me editor shape
  const p = S.profile();
  assert.equal(H.handOfProfile(p) ? H.HAND_LABEL[H.handOfProfile(p)] : 'Hand not set', 'Left-handed');
  assert.ok(C.profileTags(p).includes('lefty')); assert.ok(!C.profileTags(p).includes('righty'));
  H.setHand('right'); assert.equal(H.HAND_LABEL[H.handOfProfile(S.profile())], 'Right-handed'); assert.ok(C.profileTags(S.profile()).includes('righty'));
});
test('v130 lefty: Strike line reads handedness only from cc/hand.js and mirrors from it', async () => {
  const fs = await import('node:fs');
  const lane = fs.readFileSync(new URL('../../js/screens/lane.js', import.meta.url), 'utf8');
  assert.match(lane, /const isLefty = HAND\.isLefty/); assert.match(lane, /lefty:isLefty/);
  const draw = fs.readFileSync(new URL('../../js/lane.js', import.meta.url), 'utf8');
  assert.match(draw, /isL\(\) \? -1 : 1/);
});
