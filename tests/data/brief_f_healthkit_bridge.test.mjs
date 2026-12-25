// v144 Brief F First Floor: Apple HealthKit bridge unit tests (mocked PinWraithHealth plugin).
import test from 'node:test';
import assert from 'node:assert/strict';
import * as WK from '../../js/cc/wake.js';

function mockWin(plugin) {
  return plugin ? { Capacitor: { Plugins: { PinWraithHealth: plugin } } } : {};
}

const enabledPrefs = (over = {}) => ({
  fitness: true,
  appleHealth: Object.assign(
    { enabled: true, read: { activeCalories: true, heartRate: true, steps: true, workouts: true }, write: true },
    over
  ),
});

test('v144 HealthKit bridge is completely hidden on regular Web/PWA', async () => {
  const webWin = mockWin(null);
  assert.equal(WK.isHealthBridgeAvailable(enabledPrefs(), webWin), false);
  const r = await WK.readHealthWindow('2026-12-24T18:00:00Z', '2026-12-24T19:00:00Z', enabledPrefs(), webWin);
  assert.equal(r.status, 'unavailable');
  assert.equal(WK.shouldShowManualSteps(r), true);
  const w = await WK.writeHealthWorkout({ startIso: '2026-12-24T18:00:00Z', endIso: '2026-12-24T19:00:00Z', estKcal: 240 }, enabledPrefs(), webWin);
  assert.equal(w.written, false);
});

test('v144 HealthKit bridge respects FITNESS_ENABLED kill switch and prefs.fitness=false', async () => {
  let readCalls = 0, writeCalls = 0;
  const win = mockWin({
    readSessionWindow: async () => { readCalls++; return { calories: 280, heartRateAvg: 112, heartRatePeak: 138, steps: 2100 }; },
    writeBowlingWorkout: async () => { writeCalls++; return { written: true }; },
  });
  assert.equal(WK.isHealthBridgeAvailable(enabledPrefs(), win, false), false);
  assert.equal(WK.isHealthBridgeAvailable(Object.assign(enabledPrefs(), { fitness: false }), win, true), false);
  await WK.readHealthWindow('2026-12-24T18:00:00Z', '2026-12-24T19:00:00Z', enabledPrefs(), win, false);
  await WK.writeHealthWorkout({ startIso: '2026-12-24T18:00:00Z', endIso: '2026-12-24T19:00:00Z', estKcal: 240 }, enabledPrefs(), win, false);
  assert.equal(readCalls, 0);
  assert.equal(writeCalls, 0);
});

test('v144 Watch present: Watch calories labelled Apple Health, HR & steps shown, manual steps hidden automatically', async () => {
  const win = mockWin({
    readSessionWindow: async () => ({ calories: 312.4, heartRateAvg: 114.2, heartRatePeak: 141.7, steps: 2430, hasExistingWorkout: false }),
  });
  const hk = await WK.readHealthWindow('2026-12-24T18:00:00Z', '2026-12-24T19:00:00Z', enabledPrefs(), win);
  assert.equal(hk.status, 'ok');
  const fmt = WK.formatHealthLines(hk, 220);
  assert.equal(fmt.empty, false);
  assert.equal(fmt.caloriesSource, 'apple_health');
  assert.equal(fmt.caloriesText, '312 kcal (Apple Health)');
  assert.equal(fmt.heartRateText, 'Heart rate: 114 bpm avg · 142 bpm peak (Apple Health)');
  assert.equal(fmt.stepsText, '2,430 steps (Apple Health)');
  // Manual steps automatically hidden when HealthKit steps are present
  assert.equal(WK.shouldShowManualSteps(hk), false);
});

test('v144 No Watch (HR absent): heart-rate line omitted completely (never 0 bpm), calories fall back to labelled estimate', async () => {
  const win = mockWin({
    readSessionWindow: async () => ({ calories: null, heartRateAvg: null, heartRatePeak: null, steps: 1850, hasExistingWorkout: false }),
  });
  const hk = await WK.readHealthWindow('2026-12-24T18:00:00Z', '2026-12-24T19:00:00Z', enabledPrefs(), win);
  const fmt = WK.formatHealthLines(hk, 245);
  assert.equal(fmt.empty, false);
  assert.equal(fmt.heartRateText, null);
  assert.equal(fmt.caloriesSource, 'estimate');
  assert.equal(fmt.caloriesText, '~245 kcal (estimate)');
  assert.equal(fmt.stepsText, '1,850 steps (Apple Health)');
  assert.equal(WK.shouldShowManualSteps(hk), false);
});

test('v144 Denied/empty read renders "No Apple Health data" quietly with zero errors, zero re-prompt, and shows manual steps fallback', async () => {
  let reqCalls = 0;
  const win = mockWin({
    requestPermissions: async () => { reqCalls++; return { ok: true }; },
    readSessionWindow: async () => ({ calories: null, heartRateAvg: null, heartRatePeak: null, steps: null, hasExistingWorkout: false }),
  });
  const hk = await WK.readHealthWindow('2026-12-24T18:00:00Z', '2026-12-24T19:00:00Z', enabledPrefs(), win);
  assert.equal(hk.status, 'no_data');
  const fmt = WK.formatHealthLines(hk, 210);
  assert.equal(fmt.empty, true);
  assert.equal(fmt.emptyText, 'No Apple Health data');
  assert.equal(fmt.heartRateText, null);
  assert.equal(fmt.caloriesSource, 'estimate');
  assert.equal(fmt.caloriesText, '~210 kcal (estimate)');
  assert.equal(reqCalls, 0);
  assert.equal(WK.shouldShowManualSteps(hk), true);
});

test('v144 Per-type optional READ toggles filter returned metrics', async () => {
  const win = mockWin({
    readSessionWindow: async () => ({ calories: 300, heartRateAvg: 120, heartRatePeak: 145, steps: 2000, hasExistingWorkout: false }),
  });
  const p = enabledPrefs({ read: { activeCalories: true, heartRate: false, steps: false, workouts: true } });
  const hk = await WK.readHealthWindow('2026-12-24T18:00:00Z', '2026-12-24T19:00:00Z', p, win);
  assert.equal(hk.calories, 300);
  assert.equal(hk.heartRateAvg, null);
  assert.equal(hk.heartRatePeak, null);
  assert.equal(hk.steps, null);
  assert.equal(WK.shouldShowManualSteps(hk), true);
});

test('v144 Automatic WRITE on End night skips when Watch workout exists, writes automatically with no confirm prompt when absent', async () => {
  let writes = [];
  const winExisting = mockWin({
    readSessionWindow: async () => ({ calories: 320, hasExistingWorkout: true }),
    writeBowlingWorkout: async payload => { writes.push(payload); return { written: true }; },
  });
  const r1 = await WK.writeHealthWorkout({ startIso: '2026-12-24T18:00:00Z', endIso: '2026-12-24T19:30:00Z', estKcal: 260 }, enabledPrefs(), winExisting);
  assert.equal(r1.written, false);
  assert.equal(r1.reason, 'existing_workout');
  assert.equal(writes.length, 0);

  const winFresh = mockWin({
    readSessionWindow: async () => ({ calories: null, hasExistingWorkout: false }),
    writeBowlingWorkout: async payload => { writes.push(payload); return { written: true }; },
  });
  const r2 = await WK.writeHealthWorkout({ startIso: '2026-12-24T18:00:00Z', endIso: '2026-12-24T19:30:00Z', estKcal: 260 }, enabledPrefs(), winFresh);
  assert.equal(r2.written, true);
  assert.equal(r2.calories, 260);
  assert.equal(r2.caloriesSource, 'estimate');
  assert.equal(writes.length, 1);
  assert.equal(writes[0].caloriesSource, 'estimate');
});

test('v144 sessionTimeWindow derives valid ISO window from session timestamps or estimate fallback', () => {
  const start = Date.UTC(2026, 11, 24, 18, 0, 0);
  const end = Date.UTC(2026, 11, 24, 19, 15, 0);
  const w1 = WK.sessionTimeWindow({ sessions: { s1: { startedTs: start, endedTs: end } }, shots: [] }, 's1', 45);
  assert.equal(w1.startIso, '2026-12-24T18:00:00.000Z');
  assert.equal(w1.endIso, '2026-12-24T19:15:00.000Z');
  const w2 = WK.sessionTimeWindow({ sessions: { s2: { ts: start } }, shots: [] }, 's2', 60);
  assert.equal(w2.startIso, '2026-12-24T18:00:00.000Z');
  assert.equal(w2.endIso, '2026-12-24T19:00:00.000Z');
});
