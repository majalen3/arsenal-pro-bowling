// GAP (a): data protection. iOS Safari (not installed) can clear site data after 7 days without a visit
// (webkit.org/tracking-prevention); Home Screen apps are exempt. We ask the browser to keep storage
// (navigator.storage.persist), offer install once after the first saved game, and nudge a backup file.
// Thresholds are team calls (GAP_REVIEW_1 §2, "A"): nudge when no backup and more than 3 games, or the last backup is older than 14 days.
export const NUDGE_GAMES = 3, NUDGE_DAYS = 14, DAY = 864e5;
// Pure: should the recap show the backup nudge?
export function needsBackup({ games = 0, lastBackupAt = 0, snoozeUntil = 0, now = Date.now() } = {}) {
  if (snoozeUntil && now < snoozeUntil) return false;
  if (!lastBackupAt) return games > NUDGE_GAMES;
  return games > 0 && now - lastBackupAt > NUDGE_DAYS * DAY;
}
// Pure: "Last backup" in plain words.
export function lastBackupText(at, now = Date.now()) {
  if (!at) return 'No backup file yet.';
  const d = Math.floor((now - at) / DAY);
  return 'Last backup file: ' + (d <= 0 ? 'today.' : d === 1 ? 'yesterday.' : d + ' days ago.');
}
// Retention permission / installation is not a backup or a permanent-storage promise.
export function protectLabel({ persisted = false, standalone = false, signedIn = false } = {}) {
  if (signedIn) return 'On this phone and in your account';
  if (persisted || standalone) return 'Saved on this phone';
  return 'Saved on this phone only';
}
// ---- browser glue (no-ops where unsupported)
let deferred = null;
export function listenInstall(onInstalled) {
  if (typeof window === 'undefined') return;
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; });
  window.addEventListener('appinstalled', () => { deferred = null; if (onInstalled) onInstalled(); });
}
export const canPrompt = () => !!deferred;
export async function promptInstall() {
  if (!deferred) return false; const e = deferred; deferred = null;
  try { await e.prompt(); const c = await e.userChoice; return c && c.outcome === 'accepted'; } catch (_) { return false; }
}
export function isStandalone() {
  try { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (_) { return false; }
}
export function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
export async function persisted() {
  try { return !!(navigator.storage && navigator.storage.persisted && await navigator.storage.persisted()); } catch (_) { return false; }
}
// Ask once per call site; browsers grant silently by heuristics (installed, engaged) or say no.
export async function askPersist() {
  try { return !!(navigator.storage && navigator.storage.persist && await navigator.storage.persist()); } catch (_) { return false; }
}
export async function state({ signedIn = false } = {}) { const p = await persisted(), s = isStandalone(); return { persisted: p, standalone: s, signedIn, label: protectLabel({ persisted: p, standalone: s, signedIn }) }; }
// How to install, in plain words for this browser.
export function installHow() {
  if (canPrompt()) return null; // the Install button does it
  if (isIOS()) return 'In Safari, tap Share, then Add to Home Screen.';
  return 'Use your browser menu: Install app or Add to Home screen.';
}
export function lastBackupAt(meta = {}) { return meta.backupDownloadedAt || 0; }
// Download the backup file and record when (shared by More and the recap nudge).
export async function saveBackupFile(db, prefsObj) {
  const { buildBackup, backupName } = await import('../data/backup.js');
  const b = await buildBackup(db, { prefs: prefsObj, legacy: db.meta.legacySnapshot || null });
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(b)], { type: 'application/json' })); a.download = backupName(); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  await db.setMeta('backupDownloadedAt', Date.now());
}
// n3 (v89): Add to Home Screen help for QR visitors. Pure, so the copy per platform is unit-tested.
// Platform-correct path: iOS Safari has no install prompt (Share, then Add to Home Screen); Android Chrome can show its own
// Install prompt when the browser offered one; anything else gets the browser-menu words. The first-visit offline limit is
// stated plainly: the app can open without signal only after one full open with signal (the service worker must finish).
export const OFFLINE_LIMIT = 'Open PinWraith once with signal. After that it opens at the lanes without signal.';
export function installHelp({ ios = false, standalone = false, prompt = false, dismissed = false } = {}) {
  if (standalone || dismissed) return null;
  if (ios) return { platform: 'ios', title: 'Put PinWraith on your Home Screen', steps: ['In Safari, tap Share (the square with an arrow).', 'Tap Add to Home Screen, then Add.'], offline: OFFLINE_LIMIT };
  if (prompt) return { platform: 'prompt', title: 'Install PinWraith on this phone', steps: ['Tap Install. It adds an icon and opens like an app.'], offline: OFFLINE_LIMIT };
  return { platform: 'menu', title: 'Put PinWraith on your Home Screen', steps: ['Open your browser menu.', 'Tap Install app or Add to Home screen.'], offline: OFFLINE_LIMIT };
}
// True once the service worker is active, i.e. the shell is stored for offline use (install waits for the full precache).
// Waits up to `wait` ms for a first-visit worker to finish installing.
export async function offlineReady(wait = 8000) {
  try {
    if (!('serviceWorker' in navigator)) return false;
    const r = await navigator.serviceWorker.getRegistration(); if (r && r.active) return true;
    return await Promise.race([navigator.serviceWorker.ready.then(x => !!(x && x.active)), new Promise(res => setTimeout(() => res(false), wait))]);
  } catch (_) { return false; }
}
