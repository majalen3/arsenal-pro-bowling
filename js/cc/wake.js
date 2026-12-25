// Screen Wake Lock while a game is open; released at final frame, leaving Tonight, or after 10 idle min.
export const IDLE_MS = 10 * 60 * 1000;
let lock = null, wanted = false, timer = null, hooked = false;
export const supported = () => typeof navigator !== 'undefined' && !!(navigator.wakeLock && navigator.wakeLock.request);
export const held = () => !!lock;
async function acquire() {
  if (!supported() || lock || document.visibilityState !== 'visible') return;
  try { lock = await navigator.wakeLock.request('screen'); lock.addEventListener('release', () => { lock = null; }); } catch (_) { lock = null; }
}
function drop() { if (lock) { try { lock.release(); } catch (_) {} } lock = null; }
// Call on every Tonight draw: on = a game is open and the setting allows it. Each call while on counts as activity.
export function keepAwake(on) {
  wanted = !!on; clearTimeout(timer);
  if (!wanted) { drop(); return; }
  if (!hooked) { hooked = true; document.addEventListener('visibilitychange', () => { if (wanted && document.visibilityState === 'visible') acquire(); }); }
  acquire(); timer = setTimeout(() => { wanted = false; drop(); }, IDLE_MS);
}
// Pure: should we hold the lock? (pref default on; only while a game is open)
export const shouldHold = (gameOpen, pref) => !!gameOpen && pref !== false;
// Text size: rem-based scale on <html>. Normal 100%, Large 112.5%, Extra large 125% (WCAG 1.4.4 resize text).
export const TEXT_SIZES = { normal: '100%', large: '112.5%', xl: '125%' };
export function applyTextSize(v) { const k = TEXT_SIZES[v] ? v : 'normal'; document.documentElement.dataset.text = k; return k; }
// v128 Alley mode: bigger scoring targets and stronger borders under lane glare. Stored in prefs.alley, applied as <html data-alley="1">.
export function applyAlley(on) { const el = document.documentElement; if (on === true) el.setAttribute('data-alley', '1'); else el.removeAttribute('data-alley'); return on === true; }

export const isWraithMode = (p = {}) => !!p && p.brand === 'wraith' && p.theme === 'dark';
export function toggleWraithPrefs(p = {}) {
  const c = p && typeof p === 'object' ? p : {};
  if (isWraithMode(c)) { const pr = c.wraithPrev, ok = pr && pr.brand && pr.theme && !(pr.brand === 'wraith' && pr.theme === 'dark'); return { brand: ok ? pr.brand : 'heritage', theme: ok ? pr.theme : 'light', wraithPrev: null }; }
  const b = c.brand || 'heritage', t = c.theme || (b === 'heritage' ? 'light' : 'dark');
  return { brand: 'wraith', theme: 'dark', wraithPrev: { brand: b, theme: t } };
}

// v143 Brief F (Fitness Ground Floor): first-class kill switch. Off disables all fitness UI/prompts/badges with zero effect on scoring, non-fitness badges, or sync.
export const FITNESS_ENABLED = true;
export const isFitnessOn = (p = {}, enabled = FITNESS_ENABLED) => !!enabled && (!p || p.fitness !== false);
