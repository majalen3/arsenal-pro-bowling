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

// v144 First Floor (iOS Apple HealthKit bridge): strictly opt-in, iOS wrapper only (invisible on Web/PWA),
// gated by FITNESS_ENABLED kill switch. Denied/empty Apple reads render as "No Apple Health data" (no error, no re-prompt).
export const HK_READ_TYPES = ['activeCalories', 'heartRate', 'steps', 'workouts'];
export const getHealthPlugin = (win = typeof window !== 'undefined' ? window : null) =>
  (win && win.Capacitor && win.Capacitor.Plugins && win.Capacitor.Plugins.PinWraithHealth) || null;
export const isHealthBridgeAvailable = (p = {}, win = typeof window !== 'undefined' ? window : null, enabled = FITNESS_ENABLED) =>
  isFitnessOn(p, enabled) && !!getHealthPlugin(win);
export function healthPrefsOf(p = {}) {
  const h = (p && p.appleHealth && typeof p.appleHealth === 'object') ? p.appleHealth : {};
  const r = (h.read && typeof h.read === 'object') ? h.read : {};
  return {
    enabled: h.enabled === true,
    read: {
      activeCalories: r.activeCalories !== false,
      heartRate: r.heartRate !== false,
      steps: r.steps !== false,
      workouts: r.workouts !== false,
    },
    write: h.write === true,
  };
}
export async function requestHealthPermissions(hp, win = typeof window !== 'undefined' ? window : null) {
  const pl = getHealthPlugin(win);
  if (!pl || typeof pl.requestPermissions !== 'function') return { ok: false, available: false };
  const cfg = healthPrefsOf({ appleHealth: hp });
  const read = HK_READ_TYPES.filter(k => cfg.read[k]);
  try {
    const res = await pl.requestPermissions({ read, write: !!cfg.write });
    return Object.assign({ ok: true, available: true }, res && typeof res === 'object' ? res : {});
  } catch (_) {
    return { ok: false, available: true };
  }
}
export function sessionTimeWindow(P, sid, estMinutes = 45) {
  const raw = (P && P.sessions && P.sessions[sid]) || {};
  const shots = ((P && P.shots) || []).filter(x => x && x.sessionId === sid && x.ts);
  const tsList = shots.map(x => +x.ts).filter(Number.isFinite);
  const startMs = Number(raw.startedTs || raw.ts || (tsList.length ? Math.min(...tsList) : 0));
  if (!Number.isFinite(startMs) || startMs <= 0) return null;
  const mins = Math.max(10, Math.min(360, Number(estMinutes) || 45));
  let endMs = Number(raw.endedTs || (tsList.length >= 2 ? Math.max(...tsList) : 0));
  if (!Number.isFinite(endMs) || endMs <= startMs + 60000) endMs = startMs + mins * 60000;
  return { startIso: new Date(startMs).toISOString(), endIso: new Date(endMs).toISOString() };
}
const numOrNull = v => (typeof v === 'number' && Number.isFinite(v) && v > 0) ? v : null;
export async function readHealthWindow(startIso, endIso, p = {}, win = typeof window !== 'undefined' ? window : null, enabled = FITNESS_ENABLED) {
  const empty = { status: 'no_data', calories: null, heartRateAvg: null, heartRatePeak: null, steps: null, hasExistingWorkout: false };
  if (!isHealthBridgeAvailable(p, win, enabled)) return Object.assign({}, empty, { status: 'unavailable' });
  const cfg = healthPrefsOf(p);
  if (!cfg.enabled || !startIso || !endIso) return empty;
  if (!HK_READ_TYPES.some(k => cfg.read[k])) return empty;
  const pl = getHealthPlugin(win);
  if (!pl || typeof pl.readSessionWindow !== 'function') return empty;
  try {
    const raw = (await pl.readSessionWindow({ startIso, endIso })) || {};
    const calories = cfg.read.activeCalories ? numOrNull(raw.calories) : null;
    const heartRateAvg = cfg.read.heartRate ? numOrNull(raw.heartRateAvg) : null;
    const heartRatePeak = cfg.read.heartRate ? numOrNull(raw.heartRatePeak) : null;
    const steps = cfg.read.steps ? numOrNull(raw.steps) : null;
    const hasExistingWorkout = cfg.read.workouts ? !!raw.hasExistingWorkout : false;
    const hasAny = calories != null || heartRateAvg != null || heartRatePeak != null || steps != null || hasExistingWorkout;
    return { status: hasAny ? 'ok' : 'no_data', calories, heartRateAvg, heartRatePeak, steps, hasExistingWorkout };
  } catch (_) {
    return empty;
  }
}
export function formatHealthLines(hk, estKcal = null) {
  const hasCal = !!(hk && hk.calories != null && hk.calories > 0);
  const caloriesSource = hasCal ? 'apple_health' : 'estimate';
  const caloriesText = hasCal
    ? `${Math.round(hk.calories)} kcal (Apple Health)`
    : (estKcal != null ? `~${Math.round(estKcal)} kcal (estimate)` : null);
  let heartRateText = null;
  if (hk && (hk.heartRateAvg != null || hk.heartRatePeak != null)) {
    const parts = [];
    if (hk.heartRateAvg != null) parts.push(`${Math.round(hk.heartRateAvg)} bpm avg`);
    if (hk.heartRatePeak != null) parts.push(`${Math.round(hk.heartRatePeak)} bpm peak`);
    heartRateText = `Heart rate: ${parts.join(' · ')} (Apple Health)`;
  }
  const stepsText = (hk && hk.steps != null && hk.steps > 0)
    ? `${Math.round(hk.steps).toLocaleString()} steps (Apple Health)`
    : null;
  const empty = !hasCal && !heartRateText && !stepsText;
  return { empty, emptyText: 'No Apple Health data', caloriesText, caloriesSource, heartRateText, stepsText };
}
export async function writeHealthWorkout({ startIso, endIso, estKcal = null } = {}, p = {}, win = typeof window !== 'undefined' ? window : null, enabled = FITNESS_ENABLED) {
  if (!isHealthBridgeAvailable(p, win, enabled)) return { written: false, reason: 'unavailable' };
  const cfg = healthPrefsOf(p);
  if (!cfg.enabled || !cfg.write || !startIso || !endIso) return { written: false, reason: 'disabled' };
  const pl = getHealthPlugin(win);
  if (!pl || typeof pl.writeBowlingWorkout !== 'function') return { written: false, reason: 'unavailable' };
  let watchCal = null, hasExisting = false;
  if (typeof pl.readSessionWindow === 'function') {
    try {
      const ex = (await pl.readSessionWindow({ startIso, endIso })) || {};
      hasExisting = !!ex.hasExistingWorkout;
      watchCal = numOrNull(ex.calories);
    } catch (_) {}
  }
  if (hasExisting) return { written: false, reason: 'existing_workout' };
  const calories = watchCal != null ? Math.round(watchCal) : (estKcal != null ? Math.round(estKcal) : 0);
  const caloriesSource = watchCal != null ? 'apple_health' : 'estimate';
  try {
    const res = await pl.writeBowlingWorkout({ startIso, endIso, calories, caloriesSource });
    return { written: !!(res && res.written !== false), calories, caloriesSource };
  } catch (_) {
    return { written: false, reason: 'error' };
  }
}

// Fallback-only manual step entry: hide automatically whenever Apple Health steps are present for the session.
export const shouldShowManualSteps = hk => !(hk && typeof hk.steps === 'number' && Number.isFinite(hk.steps) && hk.steps > 0);

// v148: live session strip (#/bowl). Pure: one compact line from a readHealthWindow result, or null when there is no real data.
// Never returns dashes or placeholder numbers; each part appears only when Apple Health returned it.
export function liveStripParts(hk) {
  if (!hk || hk.status !== 'ok') return null;
  const parts = [];
  if (hk.steps != null && hk.steps > 0) parts.push({ k: 'steps', text: Math.round(hk.steps).toLocaleString('en-US') + ' steps' });
  const bpm = hk.heartRateLatest != null && hk.heartRateLatest > 0 ? hk.heartRateLatest : hk.heartRateAvg;
  if (bpm != null && bpm > 0) parts.push({ k: 'hr', text: Math.round(bpm) + ' bpm' + (bpm === hk.heartRateLatest && hk.heartRateLatest !== hk.heartRateAvg ? '' : ' avg') });
  if (hk.calories != null && hk.calories > 0) parts.push({ k: 'kcal', text: Math.round(hk.calories) + ' kcal' });
  return parts.length ? parts : null;
}
export const liveStripEligible = (p = {}, win = typeof window !== 'undefined' ? window : null) => isHealthBridgeAvailable(p, win) && healthPrefsOf(p).enabled;
