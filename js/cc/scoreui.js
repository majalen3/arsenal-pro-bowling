// Scoring pad helpers that must not change the pad layout. Pure; the 400 ms guard lives with the write path.
export const TAP_GUARD_MS = 400;
export function tapIgnoredMessage({ done = false, busy = false } = {}) {
  if (done) return 'Tap ignored. The game is already finished.';
  if (busy) return 'Tap ignored. Still saving the last shot.';
  return 'Tap ignored. Wait a moment.';
}
