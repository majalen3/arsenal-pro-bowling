// Ruby Bowling sensor CSV (DATA_SYSTEM §6.1). On-device only: the bowler picks a file they exported.
// Detects the real Ruby headers (a sample arrived 2026-11-29). Per-shot rows are stored as
// releaseMeasurement.created events so the locked event-log schema and projection stay unchanged.
import { mkEvent } from './events.js';
import { fnv, uuid } from './schema.js';
import { parseCSV, headerFingerprint, RUBY_HEADERS } from './csv.js';

export const RUBY_SOURCE = 'ruby';
export const MAP_KEY = 'ap_ruby_ball_map';
// Nicknames seen on Ruby exports. Offer Storm Super Nova as a suggestion only; never auto-assign it.
export const RUBY_HINT = { labels: ['yea', 'next'], catalogId: 'super-nova', name: 'Storm Super Nova' };

export function isRubyCsv(headers) {
  if (!headers || !headers.length) return false;
  const have = new Set(headers.map(h => String(h == null ? '' : h).trim()));
  return RUBY_HEADERS.every(h => have.has(h));
}

export function rubyRejectMessage() {
  return 'This doesn\u2019t look like a Ruby CSV export. PinWraith looks for columns like Date / Time, Session Start, Shot, Ball Speed (MPH) and Rev Rate (RPM). Nothing was imported.';
}

// Ruby prints times with a narrow no-break space before AM/PM (U+202F). Treat all Unicode spaces as a normal space.
export const normalizeStamp = s => String(s == null ? '' : s).replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ').replace(/\s+/g, ' ').trim();

export function rubyKey(dateTime, sessionStart, shot) {
  return normalizeStamp(dateTime) + '\t' + normalizeStamp(sessionStart) + '\t' + String(shot == null ? '' : shot).trim();
}

export function parseInch(s) {
  let t = String(s == null ? '' : s).trim(); if (!t) return null;
  let sign = 1;
  if (t[0] === '-') { sign = -1; t = t.slice(1).trim(); } else if (t[0] === '+') t = t.slice(1).trim();
  let m = t.match(/^(\d+)\s+(\d+)\s*\/\s*(\d+)$/);
  if (m && +m[3]) return sign * (+m[1] + (+m[2] / +m[3]));
  m = t.match(/^(\d+)\s*\/\s*(\d+)$/);
  if (m && +m[2]) return sign * (+m[1] / +m[2]);
  const n = Number(t); return Number.isFinite(n) ? sign * n : null;
}

function gcd(a, b) { a = Math.abs(a); b = Math.abs(b); while (b) { const t = a % b; a = b; b = t; } return a || 1; }
export function formatInch(v) {
  if (v == null || !Number.isFinite(v)) return null;
  const sign = v < 0 ? '-' : '', x = Math.abs(v), six = Math.round(x * 16), whole = Math.floor(six / 16); let n = six % 16;
  if (!n) return sign + String(whole);
  const g = gcd(n, 16); n /= g; const d = 16 / g;
  return sign + (whole ? whole + ' ' : '') + n + '/' + d;
}
export function formatPap(over, up) {
  if (over == null && up == null) return '';
  const o = formatInch(over) || '0';
  if (up == null || up === 0) return o + ' \u00d7 0';
  return o + ' \u00d7 ' + formatInch(Math.abs(up)) + (up > 0 ? ' up' : ' down');
}

const DATE_FMTS = [
  /^(\d{1,2})\/(\d{1,2})\/(\d{4}),\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AP]M)$/i,
  /^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})(?::(\d{2}))?$/,
];
export function parseRubyDateTime(s) {
  const t = normalizeStamp(s); if (!t) return null;
  let m = t.match(DATE_FMTS[0]);
  if (m) {
    let hh = +m[4]; const ap = m[7].toUpperCase(); if (ap === 'PM' && hh < 12) hh += 12; if (ap === 'AM' && hh === 12) hh = 0;
    const y = +m[3], mo = +m[1], d = +m[2], mi = +m[5], se = m[6] != null ? +m[6] : 0;
    return { year: y, month: mo, day: d, hour: hh, minute: mi, second: se, dayIso: isoDay(y, mo, d), stamp: t };
  }
  m = t.match(DATE_FMTS[1]);
  if (m) {
    const y = +m[1], mo = +m[2], d = +m[3];
    return { year: y, month: mo, day: d, hour: +m[4], minute: +m[5], second: m[6] != null ? +m[6] : 0, dayIso: isoDay(y, mo, d), stamp: t };
  }
  return null;
}
const isoDay = (y, mo, d) => y + '-' + String(mo).padStart(2, '0') + '-' + String(d).padStart(2, '0');
const pad = n => String(n).padStart(2, '0');
const stampSort = p => p ? p.year * 1e10 + p.month * 1e8 + p.day * 1e6 + p.hour * 1e4 + p.minute * 100 + p.second : 0;

const NUM = {
  'Setup (s)': 'setup', 'Approach (s)': 'approach', 'Before Pushaway (s)': 'beforePushaway', 'Pushaway (s)': 'pushaway',
  'Swing Height (ft)': 'swingHeight', 'Backswing (s)': 'backswing', 'Downswing (s)': 'downswing',
  'Release (ms)': 'releaseMs', 'Release Score': 'releaseScore',
  'Axis Tilt (°)': 'axisTilt', 'Axis Rotation (°)': 'axisRotation',
  'Loft (ft)': 'loft', 'Ball Speed (MPH)': 'speed', 'Rev Rate (RPM)': 'rev',
  'Skid (ft)': 'skid', 'Hook (ft)': 'hook', 'Breakpoint (ft)': 'breakpoint', 'Roll (ft)': 'roll',
};
const TEXT = { 'Session Type': 'sessionType', 'Shot Type': 'shotType', 'Ball': 'ball', 'Status': 'status', 'Notes': 'notes', 'Shot Error': 'shotError' };

function num(v) { if (v == null) return null; const t = String(v).trim().replace(',', '.'); if (!t) return null; const n = Number(t); return Number.isFinite(n) ? n : NaN; }

export function parseRubyCsv(text) {
  const parsed = parseCSV(text), errors = [...parsed.errors], issues = [];
  if (!parsed.rows.length) return { ok: false, error: 'The file has no rows.', rows: [], shots: [], sessions: [], issues, errors, bom: parsed.bom, delimiter: parsed.delimiter, headers: [] };
  const headers = parsed.rows[0].map(h => String(h == null ? '' : h).trim());
  if (!isRubyCsv(headers)) return { ok: false, error: rubyRejectMessage(), rows: parsed.rows, shots: [], sessions: [], issues, errors, bom: parsed.bom, delimiter: parsed.delimiter, headers };
  const col = name => headers.indexOf(name);
  const shots = [], seen = new Map();
  parsed.rows.slice(1).forEach((r, ri) => {
    const row = ri + 2, get = name => { const i = col(name); return i < 0 ? '' : (r[i] == null ? '' : r[i]); };
    const dateTime = get('Date / Time'), sessionStart = get('Session Start'), shotRaw = String(get('Shot')).trim();
    const key = rubyKey(dateTime, sessionStart, shotRaw);
    const issue = text => issues.push({ level: 'error', row, text });
    if (!normalizeStamp(dateTime) || !normalizeStamp(sessionStart) || !shotRaw) { issue(`Row ${row}: Date / Time, Session Start and Shot are required to identify a shot.`); return; }
    if (seen.has(key)) { const prev = seen.get(key); const same = RUBY_HEADERS.every(h => String(get(h)).trim() === String(prev.raw[h] || '').trim()); if (!same) issue(`Row ${row}: shot ${shotRaw} in this session is already in the file with different values; the first copy is kept.`); return; }
    const dt = parseRubyDateTime(dateTime), ss = parseRubyDateTime(sessionStart);
    if (!dt) issue(`Row ${row}: date/time '${dateTime}' was not understood.`);
    const o = { row, key, dateTime: normalizeStamp(dateTime), sessionStart: normalizeStamp(sessionStart), date: dt ? dt.dayIso : null, when: dt, sessionWhen: ss, shot: Number(shotRaw), raw: {} };
    if (!Number.isFinite(o.shot)) { issue(`Row ${row}: Shot '${shotRaw}' is not a number.`); return; }
    for (const h of RUBY_HEADERS) o.raw[h] = get(h);
    for (const [h, f] of Object.entries(TEXT)) o[f] = String(get(h)).trim() || '';
    for (const [h, f] of Object.entries(NUM)) {
      const raw = get(h), v = num(raw);
      if (raw.trim() && Number.isNaN(v)) { issue(`Row ${row}: ${h} '${raw}' is not a number.`); o[f] = null; }
      else o[f] = Number.isFinite(v) ? v : null;
    }
    o.papOver = parseInch(get('PAP Over (in)')); o.papUp = parseInch(get('PAP Up (in)'));
    o.papOverRaw = String(get('PAP Over (in)')).trim(); o.papUpRaw = String(get('PAP Up (in)')).trim();
    if (o.papOverRaw && o.papOver == null) issue(`Row ${row}: PAP Over '${o.papOverRaw}' was not understood.`);
    if (o.papUpRaw && o.papUp == null) issue(`Row ${row}: PAP Up '${o.papUpRaw}' was not understood.`);
    // Extra columns (not in the known header list) are kept as strings.
    o.extra = {}; headers.forEach((h, i) => { if (!RUBY_HEADERS.includes(h) && String(r[i] || '').trim()) o.extra[h] = String(r[i]).trim(); });
    seen.set(key, o); shots.push(o);
  });
  const sessions = groupSessions(shots);
  return { ok: true, error: null, rows: parsed.rows, shots, sessions, issues, errors, bom: parsed.bom, delimiter: parsed.delimiter, headers, fingerprint: headerFingerprint(headers) };
}

function groupSessions(shots) {
  const m = new Map();
  for (const s of shots) {
    const k = s.sessionStart; if (!m.has(k)) m.set(k, { sessionStart: k, when: s.sessionWhen, type: s.sessionType || '', shots: [] });
    m.get(k).shots.push(s);
  }
  return [...m.values()].sort((a, b) => stampSort(a.when) - stampSort(b.when));
}

export function summarizeShots(shots) {
  const stat = (vals) => { const v = vals.filter(x => x != null && Number.isFinite(x)); if (!v.length) return null; return { n: v.length, avg: v.reduce((a, b) => a + b, 0) / v.length, min: Math.min(...v), max: Math.max(...v) }; };
  const dates = shots.map(s => s.when).filter(Boolean).sort((a, b) => stampSort(a) - stampSort(b));
  return {
    shots: shots.length,
    sessions: new Set(shots.map(s => s.sessionStart)).size,
    dateStart: dates[0] || null,
    dateEnd: dates[dates.length - 1] || null,
    speed: stat(shots.map(s => s.speed)),
    rev: stat(shots.map(s => s.rev)),
    tilt: stat(shots.map(s => s.axisTilt)),
    rotation: stat(shots.map(s => s.axisRotation)),
    papOver: stat(shots.map(s => s.papOver)),
    papUp: stat(shots.map(s => s.papUp)),
  };
}

export function profileFieldsFromRuby(sum) {
  if (!sum || !sum.shots) return null;
  const r2 = v => Math.round(v * 100) / 100, r1 = v => Math.round(v * 10) / 10;
  const out = {};
  if (sum.speed) out.speed = r2(sum.speed.avg);
  if (sum.rev) { out.rev = Math.round(sum.rev.avg); out.revLo = Math.round(sum.rev.min); out.revHi = Math.round(sum.rev.max); }
  if (sum.tilt) out.tilt = String(r1(sum.tilt.avg));
  if (sum.papOver || sum.papUp) out.pap = formatPap(sum.papOver && sum.papOver.avg, sum.papUp && sum.papUp.avg);
  return out;
}

export function rubyMeasurements(P) { return ((P && P.measurements) || []).filter(m => m.source === RUBY_SOURCE && m.rubyKey); }
export function existingRubyKeys(P) { return new Set(rubyMeasurements(P).map(m => m.rubyKey)); }
export function summarizeRuby(P) { const rows = rubyMeasurements(P); return rows.length ? Object.assign(summarizeShots(rows.map(m => measurementAsShot(m))), { shotsSaved: rows.length }) : null; }
function measurementAsShot(m) {
  return { sessionStart: m.sessionStart, when: parseRubyDateTime(m.dateTime) || (m.date && { year: +m.date.slice(0, 4), month: +m.date.slice(5, 7), day: +m.date.slice(8, 10), hour: 0, minute: 0, second: 0, dayIso: m.date }), speed: m.speed && m.speed.v, rev: m.rev && m.rev.v, axisTilt: m.axisTilt && m.axisTilt.v, axisRotation: m.axisRotation && m.axisRotation.v, papOver: m.papOver && m.papOver.v, papUp: m.papUp && m.papUp.v };
}

export function suggestionFor(label, owned = []) {
  if (!RUBY_HINT.labels.includes(String(label || '').trim().toLowerCase())) return null;
  const hit = owned.find(o => o && (o.catalogId === RUBY_HINT.catalogId || /super\s*nova/i.test(o.name || '')));
  return { catalogId: RUBY_HINT.catalogId, name: RUBY_HINT.name, id: hit ? hit.id : RUBY_HINT.catalogId, ownedId: hit ? hit.id : null, label: hit ? (hit.name || RUBY_HINT.name) : RUBY_HINT.name };
}

export const loadBallMap = storage => (storage && storage.get && storage.get()) || {};
export function saveBallMap(map, storage) { if (storage && storage.set) storage.set(map); return map; }

export function planRuby({ text, fileName = null, size = null, sha256 = null, picks = {}, remembered = null, P = null, deviceId = null, now = Date.now(), importId = null, mapStorage = null } = {}) {
  const parsed = parseRubyCsv(text);
  const plan = { kind: 'ruby-csv', fileName, size, sha256, errors: [...parsed.errors], issues: parsed.issues, headers: parsed.headers, bom: parsed.bom, delimiter: parsed.delimiter, fingerprint: parsed.fingerprint, shots: parsed.shots, sessions: parsed.sessions, balls: {}, events: [], counts: {}, ok: parsed.ok };
  if (!parsed.ok) { plan.errors.unshift(parsed.error); plan.canCommit = false; return plan; }
  const mem = remembered || loadBallMap(mapStorage);
  const names = [...new Set(parsed.shots.map(s => s.ball).filter(Boolean))];
  const owned = Object.values((P && P.owned) || {});
  plan.balls = {};
  for (const n of names) {
    const hint = suggestionFor(n, owned);
    const chosen = Object.prototype.hasOwnProperty.call(picks, n) ? picks[n] : (Object.prototype.hasOwnProperty.call(mem, n) ? mem[n] : null);
    plan.balls[n] = { input: n, id: chosen || null, remembered: Object.prototype.hasOwnProperty.call(mem, n), suggestion: hint };
  }
  const have = existingRubyKeys(P);
  const unique = parsed.shots, already = unique.filter(s => have.has(s.key)), fresh = unique.filter(s => !have.has(s.key));
  const fileDups = (parsed.rows.length - 1) - unique.length;
  plan.summary = summarizeShots(unique);
  plan.already = already; plan.fresh = fresh;
  plan.semKey = fnv(unique.map(s => s.key).sort().join('\n'));
  importId = importId || 'imp-ruby-' + (sha256 ? sha256.slice(0, 16) : plan.semKey) + '-' + uuid().slice(0, 8);
  plan.importId = importId;
  const sessionsUsed = new Map();
  for (const s of Object.values((P && P.sessions) || {})) if (s && s.source === 'Ruby' && s.sessionStart) sessionsUsed.set(s.sessionStart, s.id);
  const newSessionStarts = new Set();
  for (const s of fresh) if (!sessionsUsed.has(s.sessionStart)) newSessionStarts.add(s.sessionStart);
  const base = { deviceId, ts: now, importId };
  let seq = 1;
  const ev = (type, ent, data) => mkEvent(type, ent, data, Object.assign({ seq: seq++, prov: { kind: 'device', device: 'Ruby', method: 'csv-import', importId } }, base));
  const events = [ev('import.created', importId, { kind: 'ruby-csv', label: `Ruby CSV \u00b7 ${unique.length} shot${unique.length === 1 ? '' : 's'}`, fileName, size, sha256, semKey: plan.semKey, fingerprint: plan.fingerprint, counts: { rows: parsed.rows.length - 1, unique: unique.length, inFileDuplicates: Math.max(0, fileDups), already: already.length, new: fresh.length, sessions: plan.sessions.length } })];
  for (const sess of plan.sessions) {
    if (!newSessionStarts.has(sess.sessionStart)) continue;
    const sid = importId + '-s-' + fnv(sess.sessionStart);
    sessionsUsed.set(sess.sessionStart, sid);
    events.push(ev('session.created', sid, { date: sess.when ? sess.when.dayIso : null, kind: (sess.type || 'Practice').toLowerCase(), source: 'Ruby', label: 'Ruby ' + (sess.type || 'session'), sessionStart: sess.sessionStart }));
  }
  fresh.forEach((s, i) => {
    const sessionId = sessionsUsed.get(s.sessionStart) || (importId + '-s-' + fnv(s.sessionStart));
    const ballId = s.ball && plan.balls[s.ball] ? plan.balls[s.ball].id : null;
    events.push(ev('releaseMeasurement.created', importId + '#m' + i, {
      date: s.date, dateTime: s.dateTime, sessionStart: s.sessionStart, sessionId, shot: s.shot, shotType: s.shotType || null, sessionType: s.sessionType || null, status: s.status || null,
      ballId: ballId || null, ballName: s.ball || null,
      speed: s.speed != null ? { v: s.speed, unit: 'mph', at: 'release' } : null,
      rev: s.rev != null ? { v: s.rev, unit: 'rpm' } : null,
      axisTilt: s.axisTilt != null ? { v: s.axisTilt, unit: 'deg' } : null,
      axisRotation: s.axisRotation != null ? { v: s.axisRotation, unit: 'deg' } : null,
      papOver: s.papOver != null ? { v: s.papOver, unit: 'in', raw: s.papOverRaw || null } : null,
      papUp: s.papUp != null ? { v: s.papUp, unit: 'in', raw: s.papUpRaw || null } : null,
      loft: s.loft, skid: s.skid, hook: s.hook, breakpoint: s.breakpoint, roll: s.roll,
      setup: s.setup, approach: s.approach, pushaway: s.pushaway, swingHeight: s.swingHeight, backswing: s.backswing, downswing: s.downswing, releaseMs: s.releaseMs, releaseScore: s.releaseScore,
      notes: s.notes || '', shotError: s.shotError || '', extra: Object.keys(s.extra).length ? s.extra : null,
      n: 1, source: RUBY_SOURCE, rubyKey: s.key, accepted: false,
    }));
  });
  plan.events = events;
  plan.counts = { rows: parsed.rows.length - 1, unique: unique.length, inFileDuplicates: Math.max(0, fileDups), already: already.length, new: fresh.length, sessions: plan.sessions.length, newSessions: newSessionStarts.size };
  const exactFile = P && sha256 && Object.values(P.imports || {}).find(i => !i.undone && i.sha256 === sha256);
  plan.dup = exactFile ? { by: 'file', import: exactFile } : (fresh.length === 0 && already.length ? { by: 'shots', import: null } : null);
  plan.canCommit = fresh.length > 0;
  return plan;
}
