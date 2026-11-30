// SYNTHETIC Ruby Bowling CSV fixture. Made-up values only, clearly labelled.
// Do not replace this with a real export; owner files must never be committed.
import { RUBY_HEADERS } from '../../../js/data/csv.js';

const H = RUBY_HEADERS;
// All fields quoted, optional UTF-8 BOM, comma delimited — the shape of a real Ruby export.
function line(obj, extra) {
  const cells = H.map(h => obj[h] != null ? obj[h] : '');
  if (extra) for (const [k, v] of Object.entries(extra)) { /* appended after known headers when requested */ }
  const cols = extra ? cells.concat(Object.values(extra)) : cells;
  const keys = extra ? H.concat(Object.keys(extra)) : H;
  return { keys, cols };
}
function csv(rows, { bom = true, extraHeaders = [], reorder = null } = {}) {
  let headers = H.concat(extraHeaders);
  if (reorder) headers = reorder(headers.slice());
  const body = rows.map(r => {
    const map = Object.assign({}, r);
    return headers.map(h => '"' + String(map[h] != null ? map[h] : '').replace(/"/g, '""') + '"').join(',');
  });
  const head = headers.map(h => '"' + h.replace(/"/g, '""') + '"').join(',');
  return (bom ? '\uFEFF' : '') + [head, ...body].join('\r\n') + '\r\n';
}

// Narrow no-break space before AM/PM, as Ruby writes it.
const NNBSP = '\u202F';
const t = (clock) => `01/15/2026, ${clock}${NNBSP}PM`;

// Session A (6:00 PM): 4 shots, ball nickname "Yea"
// Session B (6:40 PM): 2 shots, ball nickname "Next"
// Values are made up and labelled synthetic; they are not from a real bowler.
function shot(o) {
  return Object.assign({
    'Session Type': 'Practice', 'Shot Type': 'Strike Ball', 'Status': 'Reviewed',
    'Setup (s)': '2.0', 'Approach (s)': '1.8', 'Before Pushaway (s)': '0.00', 'Pushaway (s)': '1.0',
    'Swing Height (ft)': '3.5', 'Backswing (s)': '0.40', 'Downswing (s)': '0.25',
    'Release (ms)': '60', 'Release Score': '2.00',
    'Axis Tilt (°)': '20', 'Axis Rotation (°)': '50',
    'PAP Over (in)': '4 1/2', 'PAP Up (in)': '-2',
    'Loft (ft)': '2.0', 'Ball Speed (MPH)': '15.00', 'Rev Rate (RPM)': '250',
    'Skid (ft)': '30', 'Hook (ft)': '10', 'Breakpoint (ft)': '40', 'Roll (ft)': '15',
    'Notes': '', 'Shot Error': '',
  }, o);
}

const SESSION_A = '01/15/2026, 6:00:00' + NNBSP + 'PM';
const SESSION_B = '01/15/2026, 6:40:00' + NNBSP + 'PM';

// 4 unique shots in session A
export const SESSION_A_SHOTS = [
  shot({ 'Date / Time': t('6:00:05'), 'Session Start': SESSION_A, 'Shot': '1', 'Ball': 'Yea', 'Ball Speed (MPH)': '15.10', 'Rev Rate (RPM)': '240', 'Axis Tilt (°)': '18', 'Axis Rotation (°)': '55', 'PAP Over (in)': '4 7/16', 'PAP Up (in)': '-15/16' }),
  shot({ 'Date / Time': t('6:01:10'), 'Session Start': SESSION_A, 'Shot': '2', 'Ball': 'Yea', 'Ball Speed (MPH)': '14.80', 'Rev Rate (RPM)': '260', 'Axis Tilt (°)': '22', 'Axis Rotation (°)': '48', 'PAP Over (in)': '4 1/16', 'PAP Up (in)': '-2 13/16' }),
  shot({ 'Date / Time': t('6:02:20'), 'Session Start': SESSION_A, 'Shot': '3', 'Ball': 'Yea', 'Ball Speed (MPH)': '15.40', 'Rev Rate (RPM)': '255', 'Axis Tilt (°)': '19', 'Axis Rotation (°)': '60', 'PAP Over (in)': '5 5/8', 'PAP Up (in)': '-3 5/8' }),
  shot({ 'Date / Time': t('6:03:00'), 'Session Start': SESSION_A, 'Shot': '4', 'Ball': 'Yea', 'Ball Speed (MPH)': '14.50', 'Rev Rate (RPM)': '245', 'Axis Tilt (°)': '21', 'Axis Rotation (°)': '45', 'PAP Over (in)': '4', 'PAP Up (in)': '-3', 'Notes': 'synthetic note', 'Shot Error': '' }),
];
// 2 unique shots in session B (different nickname)
export const SESSION_B_SHOTS = [
  shot({ 'Date / Time': t('6:40:08'), 'Session Start': SESSION_B, 'Shot': '1', 'Ball': 'Next', 'Ball Speed (MPH)': '16.00', 'Rev Rate (RPM)': '270', 'Axis Tilt (°)': '16', 'Axis Rotation (°)': '40', 'PAP Over (in)': '3 1/2', 'PAP Up (in)': '-2 1/2' }),
  shot({ 'Date / Time': t('6:41:12'), 'Session Start': SESSION_B, 'Shot': '2', 'Ball': 'Next', 'Ball Speed (MPH)': '15.20', 'Rev Rate (RPM)': '265', 'Axis Tilt (°)': '17', 'Axis Rotation (°)': '42', 'PAP Over (in)': '3 7/8', 'PAP Up (in)': '-1 11/16' }),
];

export const ALL_SHOTS = SESSION_A_SHOTS.concat(SESSION_B_SHOTS);

// File 1: session A only (4 shots). File 2: both sessions (6 shots). They OVERLAP on session A.
export const fileSessionA = () => csv(SESSION_A_SHOTS, { bom: true });
export const fileBothSessions = () => csv(ALL_SHOTS, { bom: true });
// Same six shots, extra column, headers reordered, no BOM, a blank numeric field on the last row.
export function fileReorderedExtra() {
  const rows = ALL_SHOTS.map((r, i) => Object.assign({}, r, { 'Lane': '12', 'Ball Speed (MPH)': i === 5 ? '' : r['Ball Speed (MPH)'] }));
  return csv(rows, { bom: false, extraHeaders: ['Lane'], reorder: hs => { const x = hs.slice(); const i = x.indexOf('Shot'); const j = x.indexOf('Ball'); if (i >= 0 && j >= 0) { [x[i], x[j]] = [x[j], x[i]]; } return x; } });
}
export const unknownCsv = () => 'Date,Score\n2026-01-15,200\n';
export const emptyCsv = () => '\uFEFF';
export { csv, H as RUBY_HEADERS, SESSION_A, SESSION_B, NNBSP, t };
