// v109 A-2: left-hand single source of truth. ap_profile.hand is the one stored hand; legacy copies fold in once; one 'profile' event.
import test from 'node:test';
import assert from 'node:assert/strict';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
globalThis.location = globalThis.location || { hostname: 'localhost', host: 'localhost', origin: 'http://localhost', href: 'http://localhost/', search: '', hash: '', protocol: 'http:' };
globalThis.window = globalThis.window || globalThis; globalThis.addEventListener = globalThis.addEventListener || (() => {});
const H = await import('../../js/cc/hand.js');
const S = await import('../../js/store.js');
const C = await import('../../js/cc/community.js');
const handKeys = () => [...mem.keys()].filter(k => /hand|profile/i.test(k)).sort();

test('Me editor case: hand saved with entered{} and no entered.hand reads as left everywhere', () => {
  mem.clear(); localStorage.setItem('ap_profile', JSON.stringify({ hand: 'left', style: 'two', entered: {} }));
  assert.equal(H.hand(), 'left'); assert.equal(H.isLefty(), true);
  assert.ok(C.profileTags(S.profile()).includes('lefty'), 'identity tag');
});
test('legacy pinwraith.profile.v1 migrates into ap_profile once and is removed', () => {
  mem.clear(); localStorage.setItem('pinwraith.profile.v1', JSON.stringify({ hand: 'left', twoHanded: true }));
  H.migrateHand.call; assert.equal(H.hand(), 'left');
  assert.equal(localStorage.getItem('pinwraith.profile.v1'), null);
  assert.deepEqual(handKeys(), ['ap_profile']);
});
test('legacy ap_prefs.hand migrates into ap_profile and is removed from prefs', () => {
  mem.clear(); localStorage.setItem('ap_prefs', JSON.stringify({ hand: 'left', onboarded: true }));
  // migrateHand runs once per module load; emulate a fresh load by calling the exported migration only if not yet run
  assert.equal(H.hand(), 'left');
  assert.equal(JSON.parse(localStorage.getItem('ap_prefs')).hand, undefined);
  assert.equal(JSON.parse(localStorage.getItem('ap_prefs')).onboarded, true);
  assert.deepEqual([...mem.keys()].filter(k => k !== 'ap_prefs').sort(), ['ap_profile']);
});
test('setHand writes only ap_profile.hand and fires the single profile change event', () => {
  mem.clear(); let n = 0; const off = H.onProfileChange('profile', () => n++);
  H.setHand('left');
  assert.equal(H.hand(), 'left'); assert.equal(n, 1);
  H.setHand('right'); assert.equal(H.hand(), 'right'); assert.equal(n, 2);
  assert.deepEqual(handKeys(), ['ap_profile']);   // handAsked lives in prefs only if set; no second hand key
  assert.equal(JSON.parse(localStorage.getItem('ap_profile')).entered.hand, true);
  off && off();
});
