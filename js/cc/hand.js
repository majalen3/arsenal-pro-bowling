// Explicit handedness (owner 2026-10-24, IA_PLAN P1.6): the bowler's hand comes ONLY from what they told us on the Bowler profile
// (welcome, More, or the one-time question). No guessing from imports, starter data, welcome defaults or the model.
// Unset = null; screens then read boards right-handed (the USBC / lane-diagram convention) and say so.
import { profile, setProfile, prefs, setPrefs, rawGet, rawSet, LS } from '../store.js';
// p.entered (Sim2 #11) marks what the bowler actually touched on welcome; an untouched welcome default is not an answer.
// v109 A-2: ap_profile.hand is the ONE stored handedness. The Sim2 #11 "entered" flag only ever guarded speed/revs defaults (no
// welcome default hand exists), but the Me profile editor and the Ruby fill created `entered` without `entered.hand`, so a hand
// saved in Me read "Hand not set" in the summary, the Lefty tag and the Strike line. Now any explicit left/right counts, unless it is
// marked as a default (handSource 'default'). Legacy copies (the pack's pinwraith.profile.v1, ap_prefs.hand) are folded in once.
const isHand = v => v === 'left' || v === 'right';
export function handOfProfile(p) {
  if (!p || !isHand(p.hand)) return null;
  if (p.handSource === 'default') return null;
  return p.hand;
}
const LEGACY_KEYS = ['pinwraith.profile.v1'];
export function migrateHand() {
  const p = profile() || {}; let found = null;
  for (const k of LEGACY_KEYS) { try { const o = JSON.parse(rawGet(k)); if (o && isHand(o.hand)) { found = found || o.hand; try { localStorage.removeItem(k); } catch (_) {} } } catch (_) {} }
  const pr = prefs(); if (isHand(pr.hand)) { found = found || pr.hand; const q = Object.assign({}, pr); delete q.hand; rawSet(LS.prefs, JSON.stringify(q)); }
  const stale = p.entered && isHand(p.hand) && !p.entered.hand && p.handSource !== 'default';
  if (!isHand(p.hand) && found) { setHand(found); return true; }
  if (stale) { const n = Object.assign({}, p, { entered: Object.assign({}, p.entered, { hand: true }) }); setProfile(n); return true; }
  return false;
}
export const hand = () => { migrateHand(); return handOfProfile(profile()); };
export const isLefty = () => hand() === 'left';
export const handOr = () => hand() || 'right';
export const HAND_LABEL = { right: 'Right-handed', left: 'Left-handed' };
// Ask once: until the bowler answers or taps "Not now".
export const needsAsk = (p = profile(), pr = prefs()) => !handOfProfile(p) && !pr.handAsked;
export function setHand(v) {
  if (v !== 'left' && v !== 'right') throw new Error('hand must be left or right');
  const p = Object.assign({}, profile() || {}); p.hand = v; p.handSource = 'user-reported';
  p.entered = Object.assign({}, p.entered || {}, { hand: true });
  setProfile(p); setPrefs({ handAsked: true });
}
export const dismissAsk = () => setPrefs({ handAsked: true });
// One change event for every view: store.js emit('profile') from setProfile. Subscribe with onHandChange(fn).
export { on as onProfileChange } from '../store.js';
