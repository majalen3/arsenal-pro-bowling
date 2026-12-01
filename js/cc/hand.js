// Explicit handedness (owner 2026-10-24, IA_PLAN P1.6): the bowler's hand comes ONLY from what they told us on the Bowler profile
// (welcome, More, or the one-time question). No guessing from imports, starter data, welcome defaults or the model.
// Unset = null; screens then read boards right-handed (the USBC / lane-diagram convention) and say so.
import { profile, setProfile, prefs, setPrefs } from '../store.js';
// p.entered (Sim2 #11) marks what the bowler actually touched on welcome; an untouched welcome default is not an answer.
export function handOfProfile(p) {
  if (!p || (p.hand !== 'left' && p.hand !== 'right')) return null;
  if (p.entered && !p.entered.hand) return null;
  return p.hand;
}
export const hand = () => handOfProfile(profile());
export const isLefty = () => hand() === 'left';
export const handOr = () => hand() || 'right';
export const HAND_LABEL = { right: 'Right-handed', left: 'Left-handed' };
// Ask once: until the bowler answers or taps "Not now".
export const needsAsk = (p = profile(), pr = prefs()) => !handOfProfile(p) && !pr.handAsked;
export function setHand(v) {
  if (v !== 'left' && v !== 'right') throw new Error('hand must be left or right');
  const p = Object.assign({}, profile() || {}); p.hand = v; p.handSource = 'user-reported';
  if (p.entered) p.entered = Object.assign({}, p.entered, { hand: true });
  setProfile(p); setPrefs({ handAsked: true });
}
export const dismissAsk = () => setPrefs({ handAsked: true });
// o11 (v89): the optional "About your throw" card on the welcome review. Only what the bowler typed or tapped is kept;
// blank stays unknown (never a default), so the lane model keeps saying "assumed" until they answer.
export const SPEED = { min: 8, max: 25 }, REVS = { min: 100, max: 600 };
export function throwPatch(p, { hand = null, speed = '', rev = '' } = {}) {
  const out = Object.assign({}, p || {}), entered = Object.assign({}, out.entered || {}), problems = [];
  const s = String(speed == null ? '' : speed).trim(), r = String(rev == null ? '' : rev).trim();
  if (hand === 'left' || hand === 'right') { out.hand = hand; out.handSource = 'user-reported'; entered.hand = true; }
  if (s) { const v = Number(s); if (Number.isFinite(v) && v >= SPEED.min && v <= SPEED.max) { out.speed = Math.round(v * 10) / 10; entered.speed = true; } else problems.push(`Ball speed is a number from ${SPEED.min} to ${SPEED.max} mph.`); }
  if (r) { const v = Number(r); if (Number.isInteger(v) && v >= REVS.min && v <= REVS.max) { out.rev = v; entered.rev = true; } else problems.push(`Rev rate is a whole number from ${REVS.min} to ${REVS.max} rpm.`); }
  if (out.entered) out.entered = entered;   // no entered map = every saved field already counts as the bowler's own
  const was = p || {}, we = was.entered || {}, changed = out.hand !== was.hand || out.speed !== was.speed || out.rev !== was.rev || (out.entered && (entered.hand !== we.hand || entered.speed !== we.speed || entered.rev !== we.rev));
  return { profile: out, problems, changed: !!changed && !problems.length };
}
export function saveThrow(ans) {
  const r = throwPatch(profile(), ans);
  if (r.problems.length) return r;
  if (r.changed) setProfile(r.profile);
  if (ans && (ans.hand === 'left' || ans.hand === 'right')) setPrefs({ handAsked: true });
  return r;
}
