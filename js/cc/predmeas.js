// Read-only predicted-vs-measured comparison for imported Ruby sensor shots.
// Uses the existing 2-D model (modelLine / analyze) and profile-or-START release inputs.
// Never writes profile, measurements, or engine state (S is restored after every call).
import { h } from '../ui.js';
import { START, S, OIL_LEN, analyze } from '../engine.js';
import { balls, modelOK } from '../data.js';
import { modelLine } from './model.js';
import { rubyMeasurements, summarizeShots, parseRubyDateTime } from '../data/ruby.js';

export function modelInputs(profile) {
  const has = (v) => v != null && v !== '' && Number.isFinite(+v);
  const speed = has(profile && profile.speed) ? +profile.speed : START.speed;
  const rev = has(profile && profile.rev) ? +profile.rev : START.rev;
  return { speed, rev, fromProfile: has(profile && profile.speed) || has(profile && profile.rev) };
}

function shotOf(m) {
  const when = parseRubyDateTime(m.dateTime) || (m.date && { year: +m.date.slice(0, 4), month: +m.date.slice(5, 7), day: +m.date.slice(8, 10), hour: 0, minute: 0, second: 0, dayIso: m.date });
  return {
    sessionStart: m.sessionStart, when, ballId: m.ballId || null,
    speed: m.speed && m.speed.v, rev: m.rev && m.rev.v,
    axisTilt: m.axisTilt && m.axisTilt.v, axisRotation: m.axisRotation && m.axisRotation.v,
    papOver: m.papOver && m.papOver.v, papUp: m.papUp && m.papUp.v,
    breakpoint: m.breakpoint, skid: m.skid, hook: m.hook, roll: m.roll, loft: m.loft,
  };
}

function extraStats(shots) {
  const stat = (vals) => { const v = vals.filter(x => x != null && Number.isFinite(x)); if (!v.length) return null; return { n: v.length, avg: v.reduce((a, b) => a + b, 0) / v.length, min: Math.min(...v), max: Math.max(...v) }; };
  return { breakpoint: stat(shots.map(s => s.breakpoint)), skid: stat(shots.map(s => s.skid)), hook: stat(shots.map(s => s.hook)), roll: stat(shots.map(s => s.roll)), loft: stat(shots.map(s => s.loft)), rotation: stat(shots.map(s => s.axisRotation)) };
}

export function catalogFor(P, ballId) {
  if (!ballId) return null;
  const own = P && P.owned && P.owned[ballId];
  const id = own ? own.catalogId : ballId;
  return (own && own.spec && own.spec.cat) || balls.find(b => b.id === id) || null;
}

function pickCatalog(P, rows, ballId) {
  if (ballId) return catalogFor(P, ballId);
  const ids = [...new Set(rows.map(m => m.ballId).filter(Boolean))];
  if (ids.length === 1) return catalogFor(P, ids[0]);
  return null;
}

const r1 = v => Math.round(v * 10) / 10;
const r2 = v => Math.round(v * 100) / 100;

function metric(key, label, unit, pred, meas, digits) {
  const rnd = digits === 0 ? Math.round : digits === 2 ? r2 : r1;
  const predicted = pred == null || !Number.isFinite(+pred) ? null : rnd(+pred);
  const measured = meas && Number.isFinite(meas.avg) ? rnd(meas.avg) : null;
  const diff = predicted != null && measured != null ? rnd(measured - predicted) : null;
  return { key, label, unit, predicted, measured, diff, measuredN: meas ? meas.n : 0, measuredMin: meas ? meas.min : null, measuredMax: meas ? meas.max : null };
}

function takeawayOf(predicted, metrics, n) {
  if (predicted.none) {
    return predicted.reason || 'Measured averages are from your Ruby import. The model has no line for this ball.';
  }
  const rev = metrics.find(m => m.key === 'rev');
  const speed = metrics.find(m => m.key === 'speed');
  const bp = metrics.find(m => m.key === 'breakpoint');
  const closeRev = !rev || rev.diff == null || Math.abs(rev.diff) < 25;
  const closeSp = !speed || speed.diff == null || Math.abs(speed.diff) < 0.5;
  const closeBp = !bp || bp.diff == null || Math.abs(bp.diff) < 2;
  const shotWord = n === 1 ? 'shot' : 'shots';
  if (closeRev && closeSp && closeBp && (rev && rev.diff != null || speed && speed.diff != null || bp && bp.diff != null)) {
    return `Across ${n} Ruby ${shotWord}, measured speed, revs and breakpoint are close to what the model uses.`;
  }
  const lineFor = (m) => {
    const d = m.diff, abs = Math.abs(d), higher = d > 0;
    if (m.unit === 'rpm') return `Your measured ${m.label.toLowerCase()} is ${Math.round(abs)} rpm ${higher ? 'higher' : 'lower'} than the ${Math.round(m.predicted)} rpm the model uses.`;
    if (m.unit === 'mph') return `Your measured speed is ${r2(abs)} mph ${higher ? 'faster' : 'slower'} than the ${r2(m.predicted)} mph the model uses.`;
    if (m.key === 'breakpoint') return `The model expected the breakpoint ${r1(abs)} ft ${higher ? 'shorter' : 'farther down-lane'} than your Ruby ${shotWord} averaged.`;
    return `Across ${n} Ruby ${shotWord}, measured averages sit next to what the model already computes. This panel does not change your profile or the model.`;
  };
  if (rev && rev.diff != null && Math.abs(rev.diff) >= 25) return lineFor(rev);
  if (speed && speed.diff != null && Math.abs(speed.diff) >= 0.5) return lineFor(speed);
  if (bp && bp.diff != null && Math.abs(bp.diff) >= 2) return lineFor(bp);
  return `Across ${n} Ruby ${shotWord}, measured averages sit next to what the model already computes. This panel does not change your profile or the model.`;
}

// Pure comparison. Never auto-calibrates; does not write events or profile.
export function comparePredMeas({ P = null, profile = null, ballId = null, sessionId = null, cat = null, ft = null, finish = 'factory' } = {}) {
  const rows = rubyMeasurements(P).filter(m => {
    if (sessionId && m.sessionId !== sessionId) return false;
    if (ballId && m.ballId !== ballId) return false;
    return true;
  });
  if (!rows.length) return { empty: true, n: 0, metrics: [], takeaway: null };
  const shots = rows.map(shotOf);
  const measured = Object.assign(summarizeShots(shots), extraStats(shots));
  const input = modelInputs(profile);
  const ball = cat || pickCatalog(P, rows, ballId);
  const oilFt = ft == null ? OIL_LEN.house : ft;
  const predicted = { speed: input.speed, rev: input.rev, fromProfile: input.fromProfile, none: true, reason: null, bpFt: null, bpBoard: null, entryBoard: null, angle: null, skid: null, hook: null, roll: null, preset: null };
  if (!ball) predicted.reason = 'Import is not mapped to a catalog ball, so the model has no line to compare.';
  else if (!modelOK(ball)) predicted.reason = 'Specs unverified or cover not supported: no model line.';
  else {
    const keep = { pattern: S.pattern, finish: S.finish, oil: S.oil };
    try {
      const ml = modelLine(ball, { speed: input.speed, rev: input.rev, ft: oilFt, finish });
      if (ml.none) { predicted.reason = ml.reason || 'No strike line found.'; predicted.preset = ml.preset || null; }
      else {
        predicted.none = false;
        predicted.preset = ml.preset;
        predicted.feet = ml.feet;
        predicted.aim = ml.aim;
        predicted.bpBoard = ml.bp;
        predicted.bpFt = ml.bpFt;
        S.pattern = ml.preset; S.finish = finish; S.oil = 1;
        const a = analyze(ball, { speed: input.speed, rev: input.rev, release: ml.feet, aim: ml.aim });
        predicted.entryBoard = a.entryBoard == null ? null : r1(a.entryBoard);
        predicted.angle = a.angle == null ? null : r1(a.angle);
        predicted.skid = a.phases && a.phases.skid != null ? r1(a.phases.skid) : null;
        predicted.hook = a.phases && a.phases.hook != null ? r1(a.phases.hook) : null;
        predicted.roll = a.phases && a.phases.rollLen != null ? r1(a.phases.rollLen) : null;
      }
    } finally { Object.assign(S, keep); }
  }
  const metrics = [
    metric('rev', 'Rev rate', 'rpm', predicted.rev, measured.rev, 0),
    metric('speed', 'Speed', 'mph', predicted.speed, measured.speed, 2),
    metric('breakpoint', 'Breakpoint', 'ft', predicted.bpFt, measured.breakpoint, 1),
    metric('skid', 'Skid', 'ft', predicted.skid, measured.skid, 1),
    metric('entry', 'Entry angle', '°', predicted.angle, null, 1),
  ].filter(m => m.predicted != null || m.measured != null);
  return { empty: false, n: rows.length, sessions: measured.sessions, measured, predicted, metrics, takeaway: takeawayOf(predicted, metrics, rows.length), ballId: ballId || (ball && (rows.find(m => m.ballId) || {}).ballId) || null };
}

function fmt(v, unit) {
  if (v == null || !Number.isFinite(v)) return '—';
  if (unit === 'rpm') return String(Math.round(v)) + ' rpm';
  if (unit === 'mph') return r2(v).toFixed(2) + ' mph';
  if (unit === '°') return r1(v).toFixed(1) + '°';
  return r1(v).toFixed(1) + ' ' + unit;
}
function fmtDiff(m) {
  if (m.diff == null) return '—';
  const sign = m.diff > 0 ? '+' : m.diff < 0 ? '−' : '±';
  const abs = Math.abs(m.diff);
  const n = m.unit === 'rpm' ? String(Math.round(abs)) : m.unit === 'mph' ? r2(abs).toFixed(2) : r1(abs).toFixed(1);
  return sign + n + ' ' + (m.unit === '°' ? '°' : m.unit);
}

// Empty state (no imported Ruby shots in this scope) or the comparison table. Read-only; no calibrate control.
export function predMeasPanel(cmp, { scope = 'these shots' } = {}) {
  const importBtn = h('a', { class: 'btn ghost', href: '#/import?kind=ruby', id: 'predMeasImport' }, 'Import Ruby CSV');
  if (!cmp || cmp.empty) {
    return h('div', { class: 'card', id: 'predMeas' },
      h('h2', { class: 'card-title', text: 'Predicted vs measured' }),
      h('p', { class: 'muted', id: 'predMeasEmpty', text: 'No imported Ruby sensor shots for ' + scope + '. Import a Ruby CSV to compare what the model predicted with your sensor averages.' }),
      importBtn);
  }
  const head = h('tr', {}, h('th', { text: 'Metric' }), h('th', { text: 'Model' }), h('th', { text: 'Measured' }), h('th', { text: 'Diff' }));
  const body = cmp.metrics.map(m => h('tr', { 'data-metric': m.key },
    h('th', { scope: 'row', text: m.label }),
    h('td', { text: fmt(m.predicted, m.unit) }),
    h('td', { text: fmt(m.measured, m.unit) }),
    h('td', { class: 'pm-d', text: fmtDiff(m) })));
  const meta = `${cmp.n} Ruby shot${cmp.n === 1 ? '' : 's'}${cmp.sessions ? ' in ' + cmp.sessions + ' session' + (cmp.sessions === 1 ? '' : 's') : ''}. Averages only; nothing is applied to your profile or the model.`;
  return h('div', { class: 'card', id: 'predMeas' },
    h('h2', { class: 'card-title', text: 'Predicted vs measured' }),
    h('p', { class: 'small muted', id: 'predMeasMeta', text: meta }),
    h('table', { class: 'pm-tbl', id: 'predMeasTable' }, h('thead', {}, head), h('tbody', {}, ...body)),
    h('p', { class: 'pm-take', id: 'predMeasTakeaway', text: cmp.takeaway }));
}
