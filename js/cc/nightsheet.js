// League-night series export and adjustment notes (v92). Pure: a session + optional notes in,
// CSV rows / a print model out. Never invents a center, frames, balls, or a handicap; a blank stays blank.
// Notes persist under ap_adjnotes (and a copy on prefs.adjNotes so a phone backup includes them).
import { sessionsOf } from './card.js';
import { handicap as hdcpOf, DEFAULTS as LEAGUE_DEFAULTS } from './league.js';
import { toCSV } from '../data/csv.js';

export const TEXT_MAX = 280;
export const CHIPS = ['2 boards left', '2 boards right', 'Ball change', 'Speed up', 'Speed down'];
export const KEY = 'ap_adjnotes';

const cleanStr = (v, n) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, n);
const cleanId = v => { const s = String(v == null ? '' : v).trim(); return s && s.length <= 80 ? s : null; };
const num = (v, lo, hi) => { const n = +v; return Number.isFinite(n) && n >= lo && n <= hi ? Math.round(n) : null; };
const newId = () => 'adj-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);

export function normalizeNote(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const sessionId = cleanId(raw.sessionId); if (!sessionId) return null;
  const text = cleanStr(raw.text, TEXT_MAX); if (!text) return null;
  return { id: cleanId(raw.id) || newId(), sessionId, game: num(raw.game, 1, 99), frame: num(raw.frame, 1, 10), text, ts: Number.isFinite(+raw.ts) ? +raw.ts : 0 };
}

let mem = [];
const readJSON = k => { try { const v = JSON.parse((globalThis.localStorage && localStorage.getItem(k)) || ''); return v; } catch (e) { return null; } };
const writeJSON = (k, v) => { try { if (globalThis.localStorage) localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

export function loadNotes() {
  const fromKey = readJSON(KEY);
  const fromPrefs = (readJSON('ap_prefs') || {}).adjNotes;
  const rows = Array.isArray(fromKey) && fromKey.length ? fromKey : (Array.isArray(fromPrefs) && fromPrefs.length ? fromPrefs : mem);
  return (Array.isArray(rows) ? rows : []).map(normalizeNote).filter(Boolean);
}

export function saveNotes(list) {
  const rows = (list || []).map(normalizeNote).filter(Boolean);
  mem = rows;
  writeJSON(KEY, rows);
  const prefs = Object.assign({}, readJSON('ap_prefs') || {}, { adjNotes: rows });
  writeJSON('ap_prefs', prefs);
  return rows;
}

export function notesFor(sessionId, list = loadNotes()) {
  return list.filter(n => n.sessionId === sessionId).sort((a, b) => (a.ts || 0) - (b.ts || 0) || a.id.localeCompare(b.id));
}

export function upsertNote(list, raw) {
  const x = normalizeNote(raw); if (!x) return (list || []).slice();
  const out = (list || []).slice(), i = out.findIndex(e => e.id === x.id);
  if (i < 0) out.push(x); else out[i] = x;
  return saveNotes(out);
}

export const dropNote = (list, id) => saveNotes((list || []).filter(e => e.id !== id));

export function noteLabel(n) {
  if (!n) return '';
  if (n.game && n.frame) return `Game ${n.game}, frame ${n.frame}`;
  if (n.game) return `Game ${n.game}`;
  return 'This night';
}

function centerOf(P, sid) {
  const meta = (P && P.sessions && P.sessions[sid]) || {};
  if (meta.centerId && P.centers && P.centers[meta.centerId] && P.centers[meta.centerId].name) return String(P.centers[meta.centerId].name).trim();
  return '';
}

function explicitDate(P, s, sid) {
  const candidates = [
    (P.sessions && P.sessions[sid] && P.sessions[sid].date),
    ...((s.scores || []).map(x => x.date)),
    s.agg && s.agg.date
  ];
  for (const c of candidates) {
    const raw = String(c || '').slice(0, 10);
    if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  }
  return '';
}

// Series model for one night. nameOf(id) -> ball name. leagueCfg is prefs().league when the night is a league night.
export function seriesOf(P, sessionId, { nameOf = id => id, leagueCfg = null, notes = null } = {}) {
  const s = sessionsOf(P).find(x => x.id === sessionId);
  if (!s) return null;
  const meta = (P.sessions || {})[sessionId] || {};
  const games = [];
  for (const g of s.games) {
    games.push({
      game: g.game, score: g.score != null && Number.isFinite(+g.score) ? +g.score : null, complete: !!g.complete,
      frames: (g.frames || []).map(f => (f.marks || []).join('')).join(' '),
      balls: (g.balls || []).map(id => nameOf(id)).filter(Boolean)
    });
  }
  for (const x of s.scores) {
    games.push({
      game: x.game != null && Number.isFinite(+x.game) ? +x.game : null,
      score: Number.isFinite(+x.score) ? +x.score : null, complete: true, frames: '',
      balls: x.ballId ? [nameOf(x.ballId)].filter(Boolean) : [], logged: true
    });
  }
  const scored = games.filter(g => g.score != null);
  const series = scored.length ? scored.reduce((a, g) => a + g.score, 0) : null;
  const average = scored.length ? Math.round(series / scored.length) : null;
  let handicap = null, handicapSeries = null;
  if (meta.event === 'league' && leagueCfg && leagueCfg.myAvg != null) {
    handicap = hdcpOf(leagueCfg.myAvg, Object.assign({}, LEAGUE_DEFAULTS, leagueCfg));
    if (handicap != null && series != null) handicapSeries = series + handicap * scored.length;
  }
  const date = explicitDate(P, s, sessionId);
  return {
    id: sessionId, date, source: s.source || '', center: centerOf(P, sessionId),
    event: meta.event || '', games, series, average, n: scored.length, handicap, handicapSeries,
    notes: notes != null ? notes : notesFor(sessionId)
  };
}

export const SERIES_CSV_HEAD = ['date', 'center', 'game', 'score', 'complete', 'frames', 'balls', 'series', 'average', 'handicap', 'handicap_series'];

export function seriesRows(sheet) {
  if (!sheet) return [SERIES_CSV_HEAD];
  const rows = [SERIES_CSV_HEAD];
  const games = sheet.games || [];
  games.forEach((g, i) => {
    const last = i === games.length - 1;
    rows.push([
      sheet.date || '', sheet.center || '', g.game != null ? g.game : '', g.score != null ? g.score : '',
      g.complete ? 'yes' : 'no', g.frames || '', (g.balls || []).join(' | '),
      last && sheet.series != null ? sheet.series : '', last && sheet.average != null ? sheet.average : '',
      last && sheet.handicap != null ? sheet.handicap : '', last && sheet.handicapSeries != null ? sheet.handicapSeries : ''
    ]);
  });
  if (!games.length) rows.push([sheet.date || '', sheet.center || '', '', '', '', '', '', sheet.series != null ? sheet.series : '', sheet.average != null ? sheet.average : '', sheet.handicap != null ? sheet.handicap : '', sheet.handicapSeries != null ? sheet.handicapSeries : '']);
  for (const n of sheet.notes || []) rows.push(['note', noteLabel(n), '', '', '', n.text, '', '', '', '', '']);
  return rows;
}

export const seriesCSV = sheet => toCSV(seriesRows(sheet));
export const fileStem = sheet => 'pinwraith-series-' + (sheet && sheet.date ? sheet.date : 'undated');

const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function printHTML(sheet, { title = 'PinWraith' } = {}) {
  if (!sheet) return '';
  const games = (sheet.games || []).map(g => `<tr><td>${g.game != null ? g.game : ''}</td><td>${g.score != null ? g.score : ''}</td><td>${esc(g.frames)}</td><td>${esc((g.balls || []).join(', '))}</td></tr>`).join('');
  const notes = (sheet.notes || []).map(n => `<li><strong>${esc(noteLabel(n))}:</strong> ${esc(n.text)}</li>`).join('');
  const hdcp = sheet.handicap != null ? `<p>Handicap ${sheet.handicap} per game${sheet.handicapSeries != null ? ` · series with handicap ${sheet.handicapSeries}` : ''}.</p>` : '';
  const tot = sheet.series != null ? `<p><strong>Series ${sheet.series}</strong>${sheet.average != null ? ` · average ${sheet.average}` : ''} (${sheet.n} game${sheet.n === 1 ? '' : 's'}).</p>` : '<p>No scores on this night.</p>';
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(title)} series${sheet.date ? ' \u00b7 ' + esc(sheet.date) : ''}</title>
<style>
  body{font:16px/1.45 system-ui,sans-serif;color:#111;background:#fff;margin:24px;max-width:720px}
  h1{font-size:1.4rem;margin:0 0 .3rem} .sub{color:#444;margin:0 0 1rem}
  table{border-collapse:collapse;width:100%;margin:1rem 0} th,td{border:1px solid #ccc;padding:.4rem .55rem;text-align:left;vertical-align:top}
  th{background:#f4f4f4} ul{padding-left:1.2rem} @media print{body{margin:0}}
</style></head><body>
<h1>Series sheet</h1>
<p class="sub">${esc(sheet.date || 'Date not set')}${sheet.center ? ' \u00b7 ' + esc(sheet.center) : ''}${sheet.event ? ' \u00b7 ' + esc(sheet.event) : ''}</p>
<table><thead><tr><th>Game</th><th>Score</th><th>Frames</th><th>Balls</th></tr></thead><tbody>${games || '<tr><td colspan="4">No games logged.</td></tr>'}</tbody></table>
${tot}${hdcp}
${notes ? '<h2>Adjustment notes</h2><ul>' + notes + '</ul>' : ''}
<p class="sub">${esc(title)}. Values shown are only what was logged.</p>
</body></html>`;
}

// Text share (v150): scores and series only. Never health data, notes, or invented numbers.
export function shareText(sheet, { example = false } = {}) {
  if (!sheet) return '';
  const scored = (sheet.games || []).filter(g => g.score != null && Number.isFinite(+g.score));
  if (!scored.length) return '';
  const lines = [`PinWraith${example ? ' (Example)' : ''} bowling${sheet.date ? ' \u00b7 ' + sheet.date : ''}`];
  lines.push(scored.map(g => `Game ${g.game != null ? g.game : '?'}: ${+g.score}${g.complete ? '' : ' (in progress)'}`).join(' \u00b7 '));
  if (sheet.series != null && scored.length > 1) lines.push(`Series ${sheet.series}${sheet.average != null ? ' \u00b7 avg ' + sheet.average : ''}`);
  else if (sheet.average != null && scored.length === 1) lines.push(`Average ${sheet.average}`);
  return lines.join('\n');
}
export const smsHref = text => 'sms:?&body=' + encodeURIComponent(text || '');
