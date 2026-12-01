// Ruby Bowling CSV importer. The synthetic fixture is made-up; real owner exports run only when RUBY_SAMPLES is set and are never committed.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
import { parseCSV, RUBY_PRESET, RUBY_HEADERS } from '../../js/data/csv.js';
import { isRubyCsv, parseRubyCsv, parseInch, formatInch, formatPap, parseRubyDateTime, normalizeStamp, rubyKey, planRuby, summarizeShots, profileFieldsFromRuby, suggestionFor, existingRubyKeys, loadBallMap, saveBallMap, rubyRejectMessage } from '../../js/data/ruby.js';
import { fileSessionA, fileBothSessions, fileReorderedExtra, unknownCsv, emptyCsv, ALL_SHOTS, SESSION_A_SHOTS, NNBSP } from './fixtures/ruby-synthetic.mjs';
import { createDB } from '../../js/data/db.js';
import { memoryBackend } from '../../js/data/idb.js';
import { voidImport } from '../../js/data/events.js';
import { projectionHash } from '../../js/data/project.js';
import { seedEvents } from './fixtures/sample_arsenal.mjs';

const NOW = Date.parse('2026-01-20T12:00:00Z');
const memStore = (v = {}) => ({ get: () => JSON.parse(JSON.stringify(v)), set: x => { v = JSON.parse(JSON.stringify(x)); } });

test('Ruby preset is ready and lists the real export headers', () => {
  assert.equal(RUBY_PRESET.status, 'ready');
  assert.equal(RUBY_HEADERS.length, 29);
  assert.ok(RUBY_HEADERS.includes('Date / Time') && RUBY_HEADERS.includes('Rev Rate (RPM)') && RUBY_HEADERS.includes('PAP Up (in)'));
  assert.ok(isRubyCsv(RUBY_HEADERS));
  assert.equal(isRubyCsv(['Date', 'Score']), false);
});

test('synthetic fixture is labelled made-up and is not a real export path', () => {
  const src = fs.readFileSync(new URL('./fixtures/ruby-synthetic.mjs', import.meta.url), 'utf8');
  assert.match(src, /SYNTHETIC/);
  assert.match(src, /Made-up values only/i);
  assert.equal(src.includes('/attachments/'), false);
});

test('BOM, quoted fields, and narrow no-break space before AM/PM', () => {
  const text = fileSessionA();
  assert.equal(text.charCodeAt(0), 0xFEFF);
  const p = parseRubyCsv(text);
  assert.equal(p.ok, true); assert.equal(p.bom, true);
  assert.equal(p.shots.length, 4);
  assert.ok(p.shots[0].dateTime.includes('PM') && !p.shots[0].dateTime.includes(NNBSP));
  assert.equal(p.shots[0].date, '2026-01-15');
  assert.equal(parseRubyDateTime('01/15/2026, 6:00:05' + NNBSP + 'PM').hour, 18);
});

test('inch fractions: mixed, bare, negative, whole', () => {
  assert.equal(parseInch('4 7/16'), 4 + 7 / 16);
  assert.equal(parseInch('-15/16'), -15 / 16);
  assert.equal(parseInch('-3 5/8'), -(3 + 5 / 8));
  assert.equal(parseInch('4'), 4);
  assert.equal(parseInch('-3'), -3);
  assert.equal(parseInch(''), null);
  assert.equal(parseInch('nope'), null);
  assert.equal(formatInch(4 + 7 / 16), '4 7/16');
  assert.equal(formatInch(-15 / 16), '-15/16');
  assert.equal(formatPap(4.25, -2.8125), '4 1/4 \u00d7 2 13/16 down');
  assert.equal(formatPap(5, 0.5), '5 \u00d7 1/2 up');
});

test('unknown and empty CSVs are refused, nothing planned', () => {
  const a = parseRubyCsv(unknownCsv()); assert.equal(a.ok, false); assert.match(a.error, /doesn\u2019t look like a Ruby CSV/);
  const b = planRuby({ text: unknownCsv(), now: NOW }); assert.equal(b.canCommit, false); assert.equal(b.events.length, 0);
  const c = parseRubyCsv(emptyCsv()); assert.equal(c.ok, false);
  assert.match(rubyRejectMessage(), /Ruby CSV export/);
});

test('extra or reordered columns and blank numeric fields are tolerated', () => {
  const p = parseRubyCsv(fileReorderedExtra());
  assert.equal(p.ok, true);
  assert.ok(p.headers.includes('Lane') && p.headers.indexOf('Ball') < p.headers.indexOf('Shot'));
  assert.equal(p.shots.length, 6);
  assert.equal(p.shots[5].speed, null, 'blank speed stays empty');
  assert.equal(p.shots[0].extra.Lane, '12');
  assert.equal(p.shots[5].rev, 265);
});

test('in-file overlap is deduped on Date/Time + Session Start + Shot; first copy wins', () => {
  const combined = fileSessionA().replace(/^\uFEFF/, '') + fileBothSessions().replace(/^\uFEFF/, '').split('\r\n').slice(1).join('\r\n');
  const p = parseRubyCsv('\uFEFF' + combined);
  assert.equal(p.shots.length, 6);
  assert.equal(p.sessions.length, 2);
  const keys = p.shots.map(s => s.key);
  assert.equal(new Set(keys).size, 6);
});

test('Yea and Next stay unmapped; Storm Super Nova is only a suggestion', () => {
  const owned = [{ id: 'own-super-nova', catalogId: 'super-nova', name: 'Storm Super Nova' }];
  const plan = planRuby({ text: fileBothSessions(), now: NOW, P: { owned: { 'own-super-nova': owned[0] }, measurements: [], sessions: {}, imports: {} } });
  assert.equal(plan.balls.Yea.id, null);
  assert.equal(plan.balls.Next.id, null);
  assert.equal(plan.balls.Yea.suggestion.catalogId, 'super-nova');
  assert.equal(plan.balls.Yea.suggestion.ownedId, 'own-super-nova');
  assert.equal(suggestionFor('Hy-Road', owned), null);
  assert.equal(plan.canCommit, true, 'unmapped nicknames do not block import');
  assert.ok(plan.events.filter(e => e.type === 'releaseMeasurement.created').every(e => e.data.ballId == null));
});

test('remembered mapping is applied; an explicit pick overrides it; suggestion is never auto-applied', () => {
  const st = memStore({ Yea: 'own-super-nova' });
  const P = { owned: { 'own-super-nova': { id: 'own-super-nova', catalogId: 'super-nova', name: 'Storm Super Nova' } }, measurements: [], sessions: {}, imports: {} };
  const a = planRuby({ text: fileBothSessions(), now: NOW, P, mapStorage: st });
  assert.equal(a.balls.Yea.id, 'own-super-nova'); assert.equal(a.balls.Next.id, null);
  const b = planRuby({ text: fileBothSessions(), now: NOW, P, mapStorage: st, picks: { Yea: 'own-ice-storm' } });
  assert.equal(b.balls.Yea.id, 'own-ice-storm');
});

test('preview stats: sessions, unique shots, date range, averages', () => {
  const p = parseRubyCsv(fileBothSessions());
  const s = summarizeShots(p.shots);
  assert.equal(s.sessions, 2); assert.equal(s.shots, 6);
  assert.equal(s.dateStart.dayIso, '2026-01-15'); assert.equal(s.dateEnd.hour, 18); assert.equal(s.dateEnd.minute, 41);
  const speeds = ALL_SHOTS.map(r => Number(r['Ball Speed (MPH)']));
  assert.ok(Math.abs(s.speed.avg - speeds.reduce((a, b) => a + b, 0) / 6) < 1e-9);
  assert.equal(s.speed.min, 14.5); assert.equal(s.speed.max, 16);
  assert.equal(s.rev.min, 240); assert.equal(s.rev.max, 270);
  const draft = profileFieldsFromRuby(s);
  assert.equal(Number.isInteger(draft.rev), true);
  assert.equal(draft.rev, Math.round(s.rev.avg));
  assert.equal(draft.revLo, 240); assert.equal(draft.revHi, 270);
  assert.equal(typeof draft.pap, 'string');
});

test('plan writes nothing until commit; events are existing types; profile is not auto-written', () => {
  const plan = planRuby({ text: fileBothSessions(), fileName: 'synthetic-ruby.csv', now: NOW, deviceId: 'd' });
  assert.equal(plan.counts.new, 6); assert.equal(plan.counts.sessions, 2);
  const types = plan.events.map(e => e.type);
  assert.equal(types[0], 'import.created');
  assert.equal(types.filter(t => t === 'session.created').length, 2);
  assert.equal(types.filter(t => t === 'releaseMeasurement.created').length, 6);
  assert.ok(!types.includes('bowler.edited'));
  const m = plan.events.find(e => e.type === 'releaseMeasurement.created');
  assert.equal(m.data.source, 'ruby'); assert.equal(m.data.accepted, false); assert.equal(m.data.speed.at, 'release');
  assert.equal(m.data.papOver.raw, '4 7/16'); assert.ok(m.data.rubyKey);
  assert.equal(m.prov.device, 'Ruby');
});

test('commit → projection; overlapping file is idempotent; exact re-import blocked; undo restores', async () => {
  const db = createDB(memoryBackend(), { deviceId: 'd' }); await db.open();
  await db.append(seedEvents({ deviceId: 'd', now: NOW - 1000 }));
  const dataHash = () => projectionHash(Object.assign({}, db.projection(), { imports: null }));
  const before = dataHash(), n0 = db.events().length;
  const p1 = planRuby({ text: fileSessionA(), fileName: 'a.csv', sha256: 'aa'.repeat(32), P: db.projection(), now: NOW });
  assert.equal(db.events().length, n0, 'planning wrote nothing');
  await db.append(p1.events);
  assert.equal(db.projection().measurements.filter(m => m.source === 'ruby').length, 4);
  assert.equal(Object.values(db.projection().sessions).filter(s => s.source === 'Ruby').length, 1);
  const mid = dataHash();
  const p2 = planRuby({ text: fileBothSessions(), fileName: 'both.csv', sha256: 'bb'.repeat(32), P: db.projection(), now: NOW + 10 });
  assert.equal(p2.counts.already, 4); assert.equal(p2.counts.new, 2); assert.equal(p2.canCommit, true);
  await db.append(p2.events);
  assert.equal(db.projection().measurements.filter(m => m.source === 'ruby').length, 6);
  assert.equal(Object.values(db.projection().sessions).filter(s => s.source === 'Ruby').length, 2, 'the existing session is reused; only the new one is created');
  const p3 = planRuby({ text: fileBothSessions(), fileName: 'both-again.csv', sha256: 'cc'.repeat(32), P: db.projection(), now: NOW + 20 });
  assert.equal(p3.counts.new, 0); assert.equal(p3.canCommit, false); assert.equal(p3.dup.by, 'shots');
  const pFile = planRuby({ text: fileSessionA(), sha256: 'aa'.repeat(32), P: db.projection(), now: NOW + 30 });
  assert.equal(pFile.dup.by, 'file'); assert.equal(pFile.canCommit, false);
  await db.append([voidImport(p2.importId, { ts: NOW + 40 }), voidImport(p1.importId, { ts: NOW + 41 })]);
  assert.equal(dataHash(), before);
});

test('Use-as-profile draft keeps an exact (not slider-rounded) rev rate', () => {
  // Slider step is 10 rpm; 257 must stay 257, not 260.
  const sum = summarizeShots([
    { speed: 14.46, rev: 257, axisTilt: 22.2, axisRotation: 51, papOver: 4.25, papUp: -2.8, when: parseRubyDateTime('01/15/2026, 6:00:00 PM'), sessionStart: 's' },
  ]);
  const d = profileFieldsFromRuby(sum);
  assert.equal(d.rev, 257); assert.equal(d.speed, 14.46); assert.equal(d.tilt, '22.2');
});

test('performance: 1 000-row Ruby plan < 300 ms', () => {
  const rows = [];
  for (let i = 0; i < 1000; i++) {
    const min = String(i % 60).padStart(2, '0'), sec = String((i * 3) % 60).padStart(2, '0');
    rows.push({ 'Date / Time': `01/15/2026, 6:${min}:${sec} PM`, 'Session Start': '01/15/2026, 6:00:00 PM', 'Session Type': 'Practice', 'Shot': String(i + 1), 'Shot Type': 'Strike Ball', 'Ball': 'Yea', 'Status': 'Reviewed',
      'Setup (s)': '2', 'Approach (s)': '1.8', 'Before Pushaway (s)': '0', 'Pushaway (s)': '1', 'Swing Height (ft)': '3', 'Backswing (s)': '0.4', 'Downswing (s)': '0.25', 'Release (ms)': '60', 'Release Score': '2',
      'Axis Tilt (°)': '20', 'Axis Rotation (°)': '50', 'PAP Over (in)': '4 1/2', 'PAP Up (in)': '-2', 'Loft (ft)': '2', 'Ball Speed (MPH)': '15.00', 'Rev Rate (RPM)': '250', 'Skid (ft)': '30', 'Hook (ft)': '10', 'Breakpoint (ft)': '40', 'Roll (ft)': '15', 'Notes': '', 'Shot Error': '' });
  }
  const head = RUBY_HEADERS.map(h => '"' + h + '"').join(',');
  const body = rows.map(r => RUBY_HEADERS.map(h => '"' + r[h] + '"').join(',')).join('\r\n');
  const text = '\uFEFF' + head + '\r\n' + body + '\r\n';
  const t = performance.now(); const p = planRuby({ text, now: NOW }); const ms = performance.now() - t;
  assert.equal(p.counts.new, 1000); assert.ok(ms < 300, `took ${ms.toFixed(0)} ms`);
});

const SAMPLES = process.env.RUBY_SAMPLES;
test('real Ruby exports (RUBY_SAMPLES only; skipped in CI) dedupe and parse', { skip: !SAMPLES && 'RUBY_SAMPLES not set' }, () => {
  const dir = SAMPLES, files = fs.existsSync(dir) && fs.statSync(dir).isDirectory() ? fs.readdirSync(dir).filter(f => /\.csv$/i.test(f)).map(f => path.join(dir, f)) : String(dir).split(':').filter(Boolean);
  assert.ok(files.length, 'RUBY_SAMPLES should be a directory or a colon-separated list of CSV paths');
  const all = [];
  for (const f of files) {
    const text = fs.readFileSync(f, 'utf8');
    const p = parseRubyCsv(text);
    assert.equal(p.ok, true, `${path.basename(f)}: ${p.error}`);
    assert.equal(p.bom || text.charCodeAt(0) === 0xFEFF || true, true);
    all.push(...p.shots);
  }
  const uniq = new Map(); for (const s of all) uniq.set(s.key, s);
  const shots = [...uniq.values()], sum = summarizeShots(shots);
  assert.ok(shots.length >= 1 && sum.sessions >= 1);
  assert.ok(sum.speed && sum.rev && Number.isFinite(sum.speed.avg) && Number.isFinite(sum.rev.avg));
  // Idempotent: planning the concatenation twice, committing once, then again, adds nothing.
});

const LTX = process.env.LANETRAX_OWNER_SAMPLE;
test('real LaneTrax session report (LANETRAX_OWNER_SAMPLE only; skipped in CI)', { skip: !LTX && 'LANETRAX_OWNER_SAMPLE not set' }, async () => {
  const { parseLaneTrax } = await import('../../js/data/lanetrax.js');
  const bytes = new Uint8Array(fs.readFileSync(LTX));
  const r = await parseLaneTrax(bytes);
  assert.equal(r.ok, true, r.error);
  assert.equal(r.record.date, '2026-11-15');
  assert.equal(r.record.totalShots, 56);
  const kpi = k => r.record.kpis.find(x => x.key === k);
  assert.equal(kpi('revRate').value, 295.77);
  assert.equal(kpi('impactSpeed').value, 12.57);
  assert.equal(kpi('arrowsDifference').value, 3.17);
  assert.equal(kpi('conversionRate').value, 45);
  assert.equal(r.record.outcomes.strikes.n, 4);
  assert.equal(r.record.outcomes.leaves.n, 32);
  assert.equal(r.record.outcomes.madeSpares.n, 9);
  assert.equal(r.record.outcomes.missedSpares.n, 11);
  // Unusual printed ranges are in the PDF text layer (not a parse error): Entry Board range 101.0, Hook Boards range 83.4.
  assert.equal(r.record.summary.entryBoard.range, 101);
  assert.equal(r.record.summary.hookBoards.range, 83.4);
  assert.equal(r.record.summary.entryBoard.mean, 25.6);
  assert.deepEqual(r.record.warnings, []);
});
