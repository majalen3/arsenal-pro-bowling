// Add a ball (docs/TEAM_PROMPT_ADD_BALL.md). Pure: search → maker lookup result → confirmed spec → engine card + grid.
// Never invents a value: every field is {v, prov}; a field nobody printed stays absent and the UI says "spec TBD".
// Engine = the unchanged 2-D simulatePath (via analyze / modelLine); cc3d stays off.
import { balls, coverKind, modelOK } from '../data.js';
import { SPEC_ROWS, CATALOG_META } from '../data/spec_catalog.js';
import { norm } from '../data/match.js';
import { S, START, OIL_LEN, analyze } from '../engine.js';
import { modelLine, presetFor } from './model.js';
import { levelOf, angularity, rule31 } from './rank.js';
import { cellOfCat, overlaps, holes } from './bag.js';

export const BENCH_ID = 'rattler-big-bite';
// USBC Approved Ball List as read 10/20/2026 (ARSENAL_MANAGER_RESEARCH §7). Only exact or month-exact entries; ambiguous
// colourways (Ice Storm, Scout) are left out on purpose.
export const USBC_SRC = { kind: 'usbc', ref: 'USBC Approved Ball List', date: '2026-10-20' };
export const USBC = { 'rattler-big-bite': '2024-06-25', 'deadly-rattler': '2023-09-19', rattler: '2022-09-20', 'rattler-nu': '2024-05-28',
  'super-nova': '2022-08-02', 'hy-road': '2008-10', 'hy-road-pearl': '2013-05', 'hy-road-x': '2018-09-11', 'hy-road-40': '2025-05-06',
  astrophysix: '2019-05-07', 'guru-supreme': '2015-09', innovator: '2022-09-20', 'bigfoot-hybrid': '2022-10-18', trailblazer: '2021-09-21',
  'counter-attack': '2019-05-21' };
// Brands the server lookup can try (arsenal-pro-api lib/specfetch.js BRANDS).
export const LOOKUP_BRANDS = ['Storm', 'Roto Grip', '900 Global', 'Brunswick', 'Radical', 'DV8', 'Hammer', 'Ebonite', 'Track', 'Columbia 300', 'Motiv'];
export const UNSUPPORTED = {};
// t123u: when the lookup misses, a real next step: the maker's own product search (Storm, Roto Grip and 900 Global share
// stormbowling.com; its /product_search/?q= is robots-allowed). Other makers: their home page. Never a review/retail site.
const MAKER_HOME = { Storm: 'https://www.stormbowling.com', 'Roto Grip': 'https://www.stormbowling.com', '900 Global': 'https://www.stormbowling.com',
  Brunswick: 'https://www.brunswickbowling.com', Radical: 'https://www.radicalbowling.com', DV8: 'https://www.dv8bowling.com', Hammer: 'https://hammerbowling.com',
  Ebonite: 'https://www.ebonite.com', Track: 'https://www.trackbowling.com', 'Columbia 300': 'https://www.columbia300.com', Motiv: 'https://www.motivbowling.com' };
export function makerSearch(brand, name) {
  const home = MAKER_HOME[brand]; if (!home) return null;
  return /stormbowling/.test(home) ? { url: `${home}/product_search/?q=${encodeURIComponent(String(name || '').trim())}`, label: `Search ${brand} on stormbowling.com` } : { url: home, label: `Open the ${brand} site` };
}
const BRAND_ALIAS = { rotogrip: 'Roto Grip', 'roto grip': 'Roto Grip', '900g': '900 Global', '900 global': '900 Global', columbia: 'Columbia 300',
  'columbia 300': 'Columbia 300', dv8: 'DV8', 'dv 8': 'DV8', strikeforce: 'KR Strikeforce', 'kr strikeforce': 'KR Strikeforce', 'kr': 'KR Strikeforce' };
const COND_OIL = { Heavy: ['heavy'], 'Medium-Heavy': ['heavy', 'medium'], Medium: ['medium'], 'Medium-Light': ['medium', 'light'], Light: ['light'], Dry: ['light'] };
const ENGINE_COVERS = ['Solid', 'Pearl', 'Hybrid', 'Urethane'];
const slug = s => norm(s).replace(/ /g, '-');
const APP_PROV = { kind: 'catalog', ref: 'app catalog (data.js)' };
const coverTypeOf = c => { if (/not urethane/i.test(c || '')) return 'Not Urethane'; const m = /\b(solid|pearl|hybrid|urethane|plastic|polyester)\b/i.exec(c || ''); if (!m) return null; const k = m[1].toLowerCase(); return k === 'polyester' ? 'Plastic' : k[0].toUpperCase() + k.slice(1); };
const F = (v, prov, note) => (v == null || v === '' ? undefined : Object.assign({ v, prov }, note ? { note } : {}));
const pack = o => Object.fromEntries(Object.entries(o).filter(([, x]) => x !== undefined));

// ---- Catalogue: app balls (data.js) first, then the maker-sourced catalogue rows; app wins on a name clash.
function appEntry(b) {
  const p = b.specStatus === 'secondary' && b.source ? { kind:'catalog', ref:b.attribution || hostOf(b.source), url:b.source, date:b.checked, secondary:true } : b.source ? { kind:'manufacturer', ref:hostOf(b.source), url:b.source, date:b.checked } : APP_PROV, ct = b.specStatus === 'unverified' ? null : coverKind(b);
  const pn = b.weight != null ? `${b.weight} lb` : 'weight not stated';
  return { id: b.id, brand: b.brand, name: b.name, src: 'app', source:b.source, checked:b.checked, specStatus:b.specStatus, flag:b.specStatus === 'unverified' ? 'Specs unverified; enter them from the maker sheet or box.' : b.specStatus === 'secondary' ? `Specs from ${b.attribution || 'a public reference'}, not the maker; check them against the box.` : null, fields: pack({
    rg: F(b.rg, p, pn), diff: F(b.diff, p, pn), coverstock: F(b.coverName, p), coverType: F(ct, p), finish: F(b.finish, p), core: F(b.coreName, p),
    symmetry: F(b.core, p), year: F(b.year, p), usbc: F(USBC[b.id], USBC_SRC), oil: F(b.oil && b.oil.length ? b.oil.slice() : null, { kind:'catalog', ref:'app oil tag (heuristic)' }) }) };
}
// Catalogue rows are read from each maker's own page (tools/catalog/README.md): manufacturer provenance with that URL + read date.
// Fields the row marks as derived (read from the maker's wording, not a labelled cell) carry a derived chip.
const hostOf = u => { try { return new URL(u).host.replace(/^www\./, ''); } catch (e) { return 'maker page'; } };
function rowEntry(r) {
  const id = 'sc-' + slug(r.brand + ' ' + r.name), base = { id, brand: r.brand, name: r.name, src: 'catalog', source: r.source || null, checked: r.checked || null, specStatus: r.specStatus };
  // v70: "archive" = a web.archive.org copy of the maker's own page (still maker data, labelled archived); "secondary" = Wikipedia with
  // attribution (catalog provenance, flagged); "community" / "unverified" = name only.
  if (r.specStatus === 'community') return Object.assign(base, { fields: {}, flag: 'Community-reported name only (a public forum post); specs unverified. Enter them from the box or the maker page.' });
  if (!['maker', 'archive', 'secondary'].includes(r.specStatus)) return Object.assign(base, { fields: {}, flag: 'No maker page found for this ball; specs unverified. Enter them from the box or the maker page.' });
  const p = r.specStatus === 'archive' ? { kind: 'manufacturer', ref: 'archived ' + hostOf(r.original), url: r.source, original: r.original, date: r.checked, archived: true }
    : r.specStatus === 'secondary' ? { kind: 'catalog', ref: r.attribution || hostOf(r.source), url: r.source, date: r.checked, secondary: true }
    : { kind: 'manufacturer', ref: hostOf(r.source), url: r.source, date: r.checked }, der = new Set(r.derived || []);
  if (r.specStatus === 'archive') Object.assign(base, { original: r.original, sourceAlso: r.sourceAlso || null });
  if (r.specStatus === 'secondary') base.attribution = r.attribution;
  const d = Object.assign({}, p, { kind: 'derived', ref: 'read from the maker\u2019s wording' }), P = k => (der.has(k) ? d : p);
  const w = r.weight, wNote = w == null ? 'weight not stated' : w === 15 ? '15 lb' : `${w} lb value; 15 lb not printed`;
  const num = k => { const x = F(r[k], p, wNote); if (x && w != null && w !== 15) x.weightMismatch = true; return x; };
  const ct = r.coverType ? coverTypeOf(r.coverType) || r.coverType : null;
  return Object.assign(base, { fields: pack({
    rg: num('rg'), diff: num('diff'), intDiff: num('intDiff'), coverstock: F(r.coverstock, P('coverstock')), coverType: F(ct, P('coverType'), ct !== r.coverType ? `maker says "${r.coverType}"` : null),
    finish: F(r.finish, P('finish')), core: F(r.core, p), symmetry: F(r.symmetry, P('symmetry')), releaseDate: F(r.release, p), condition: F(r.conditionText, P('condition')),
    oil: F(COND_OIL[r.condition] ? COND_OIL[r.condition].slice() : null, Object.assign({}, d, { ref: 'maker condition' })) }),
    flag: r.specStatus === 'secondary' ? `Specs from ${r.attribution || 'a public reference'}, not the maker; check them against the box.` : null });
}
export const CATALOG_NOTE = CATALOG_META.note;
let LIST = null;
export function catalog() {
  if (LIST) return LIST;
  const app = balls.map(appEntry), seen = new Set(app.map(e => norm(e.brand + ' ' + e.name)));
  LIST = app.concat(SPEC_ROWS.map(rowEntry).filter(e => !seen.has(norm(e.brand + ' ' + e.name))));
  return LIST;
}
export const entryById = id => catalog().find(e => e.id === id) || null;
// v107 P1-2: the one source for catalogue counts shown in the app. models/brands = the full searchable catalogue (Add Ball, Welcome);
// reference = the older data.js app rows, a subset shown on Arsenal as "reference set".
export function catalogueCounts() {
  const all = catalog();
  return { models: all.length, brands: new Set(all.map(e => e.brand).filter(Boolean)).size, reference: balls.length };
}

// ---- Search. Exact = one unambiguous alias; everything else is a ranked candidate the user must tap. Typo tolerant.
const ROMAN = { ii: '2', iii: '3', iv: '4', v: '5', vi: '6' };
const canon = s => norm(s).split(' ').map(t => ROMAN[t] || t).join(' ');
const squash = s => s.replace(/ /g, '');
function lev(a, b) { if (Math.abs(a.length - b.length) > 2) return 3; let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; } return p[b.length]; }
const tokEq = (a, b) => a === b || (a.length >= 4 && b.length >= 4 && lev(a, b) <= (Math.min(a.length, b.length) >= 7 ? 2 : 1));
function fuzzyDice(a, b) {
  const A = a.split(' ').filter(Boolean), B = b.split(' ').filter(Boolean), used = new Set(); let i = 0;
  for (const t of A) { const j = B.findIndex((u, k) => !used.has(k) && tokEq(t, u)); if (j >= 0) { used.add(j); i++; } }
  return i ? (2 * i) / (A.length + B.length) : 0;
}
// v81 speed: the brand keys and each entry's canonical name are built once (the catalogue is fixed once loaded), not on every
// keystroke; search() and browse() were rebuilding them for every entry and every sort comparison. Same results (tested).
let BKEYS = null, BKEYS_FOR = null;
function brandKeys() {
  const all = catalog(); if (BKEYS && BKEYS_FOR === all) return BKEYS;
  const brands = [...new Set(all.map(e => e.brand).concat(LOOKUP_BRANDS, Object.keys(UNSUPPORTED)))];
  BKEYS_FOR = all; return (BKEYS = brands.map(b => [norm(b), b]).concat(Object.entries(BRAND_ALIAS)).sort((x, y) => y[0].length - x[0].length));
}
const CANON = new WeakMap();
const canonOf = e => { let c = CANON.get(e); if (!c) { c = { n: canon(e.name), f: canon(e.brand + ' ' + e.name) }; CANON.set(e, c); } return c; };
export function detectBrand(input) {
  const n = norm(input); if (!n) return { brand: null, rest: '' };
  const keys = brandKeys();
  for (const [k, b] of keys) if (n === k || n.startsWith(k + ' ')) return { brand: b, rest: n.slice(k.length).trim() };
  return { brand: null, rest: n };
}
let IDX = null;
function index() {
  if (IDX) return IDX;
  const m = new Map(), put = (k, id) => { if (!k) return; const s = m.get(k) || new Set(); s.add(id); m.set(k, s); };
  for (const e of catalog()) { const n = canon(e.name), f = canon(e.brand + ' ' + e.name); put(n, e.id); put(f, e.id); put(squash(n), e.id); put(squash(f), e.id);
    if (n.startsWith('original ')) { put(n.slice(9) + ' original', e.id); put(n.slice(9), e.id); put(canon(e.brand) + ' ' + n.slice(9), e.id); } }
  return (IDX = m);
}
// → {query, brand, exact: entry|null, candidates:[{entry, score}]} (top 6, score ≥ 0.4).
export function search(input, { limit = 6 } = {}) {
  const q = canon(input), { brand, rest } = detectBrand(input), qr = canon(rest);
  if (!q) return { query: input, brand: null, exact: null, candidates: [] };
  const hit = index().get(q) || index().get(squash(q));
  if (hit && hit.size === 1) { const e = entryById([...hit][0]); return { query: input, brand: brand || e.brand, exact: e, candidates: [] }; }
  const c = catalog().map(e => {
    const { n, f } = canonOf(e);
    // With a brand typed, only the model words count (the brand word alone must not make "Storm Phaze 2" look like "Ice Storm").
    const w = brand && qr ? qr : q;
    let s = brand && qr ? fuzzyDice(w, n) : Math.max(fuzzyDice(w, f), fuzzyDice(w, n));
    if (w.length >= 3 && (n.startsWith(w) || (!brand && f.startsWith(w)))) s = Math.max(s, 0.6 + 0.3 * w.length / n.length);
    else if (w.length >= 4 && n.includes(w)) s = Math.max(s, 0.6);
    if (brand && e.brand !== brand) s *= 0.6;
    return { entry: e, score: +s.toFixed(3) };
  }).filter(x => x.score >= 0.4).sort((a, b) => b.score - a.score || (a.entry.src === 'app' ? -1 : 1) || a.entry.name.localeCompare(b.entry.name)).slice(0, limit);
  return { query: input, brand, exact: null, candidates: c };
}

// Browse (welcome, add-ball and kit lists): EVERY catalogue entry whose brand + name contains what was typed, so a partial
// name never hides a family ("Hy-Road" → all five Hy-Roads, "Rattler" → every Rattler, "Phaze 2" = "Phaze II" = "phaze2").
// Each typed word must start a word of the brand + name (case, hyphens and II/2 ignored), or the squashed text must appear
// inside the squashed brand + name. The exact alias stays first; typo-tolerant fuzzy candidates from search() follow.
const PREFIX_ROMAN = { 1: 'i', 2: 'ii', 3: 'iii', 4: 'iv', 5: 'v', 6: 'vi' };
let MQ_IN = null, MQ = '';   // the last query's canonical form (browse() asks once per catalogue entry with the same input)
export function matches(e, input) {
  if (input !== MQ_IN) { MQ_IN = input; MQ = canon(input); }
  const q = MQ; if (!q) return true;
  const hay = canonOf(e).f.split(' '), qt = q.split(' ');
  if (qt.every(t => hay.some(w => w.startsWith(t) || (PREFIX_ROMAN[w] && PREFIX_ROMAN[w].startsWith(t) && t.length > 0 && /^[iv]+$/.test(t))))) return true;
  const sq = squash(q); return sq.length >= 5 && squash(hay.join(' ')).includes(sq);
}
export function browse(input, { fuzzy = true } = {}) {
  const all = catalog(); if (!canon(input)) return all.slice();
  const r = search(input, { limit: all.length }), seen = new Set(), out = [];
  const push = e => { if (e && !seen.has(e.id)) { seen.add(e.id); out.push(e); } };
  push(r.exact);
  const q = canon(input), hit = all.filter(e => matches(e, input));
  hit.sort((a, b) => { const ca = canonOf(a), cb = canonOf(b), pa = ca.n.startsWith(q) || ca.f.startsWith(q), pb = cb.n.startsWith(q) || cb.f.startsWith(q);
    return (pb - pa) || (a.src === b.src ? 0 : a.src === 'app' ? -1 : 1) || (a.brand + ' ' + a.name).localeCompare(b.brand + ' ' + b.name); }).forEach(push);
  if (fuzzy) r.candidates.forEach(c => push(c.entry));
  return out;
}

// Colourway families for search and welcome lists (Now-phase o3). Only models whose maker pages
// already treat the rows as colourways of one ball: Ice Storm, Brunswick TZone / Target Zone, and Viz-a-Ball.
// Hy-Road Pearl/Solid/X/40 stay separate models. A lone member is not grouped. browse() itself is unchanged.
const ICE_STORM_NAMES = new Set(['ice storm', 'ice black white gold', 'ice ocean blue white', 'ice teal silver graphite']);
export function colorwayFamily(e) {
  if (!e) return null;
  const n = canon(e.name), src = String(e.source || '');
  if (e.brand === 'Storm' && (ICE_STORM_NAMES.has(n) || /ice-storm-bowling-ball/.test(src))) {
    const colorway = n === 'ice storm' ? 'Colorway not specified' : e.name.replace(/^Ice\s+/i, '').trim() || e.name;
    return { brand: 'Storm', model: 'Ice Storm', colorway };
  }
  const viz = e.name.match(/^(.*?)(?:\s+)viz-?a-?ball$/i);
  if (viz) return { brand: e.brand, model: 'Viz-a-Ball', colorway: viz[1].trim() || e.name };
  if (/\bt-?zone\b|\btarget zone\b/i.test(e.name)) {
    const colorway = e.name.replace(/\btarget zone\b/ig, '').replace(/\bt-?zone\b/ig, '').trim() || e.name;
    return { brand: e.brand, model: 'TZone', colorway };
  }
  return null;
}
export function groupColorways(entries) {
  const groups = new Map(), out = [];
  for (const e of entries || []) {
    const f = colorwayFamily(e);
    if (!f) { out.push({ type: 'ball', entry: e }); continue; }
    const key = canon(f.brand + ' ' + f.model);
    let g = groups.get(key);
    if (!g) { g = { type: 'family', brand: f.brand, model: f.model, key, members: [] }; groups.set(key, g); out.push(g); }
    g.members.push(e);
  }
  return out.map(x => (x.type === 'family' && x.members.length < 2) ? { type: 'ball', entry: x.members[0] } : x);
}

// ---- Maker lookup result (GET /api/spec-lookup) → fields with manufacturer provenance, for one ball weight.
export function oilFromCondition(txt) {
  const t = String(txt || '').toLowerCase(), o = [];
  if (/heavy/.test(t)) o.push('heavy'); if (/medium/.test(t)) o.push('medium'); if (/light|dry/.test(t)) o.push('light');
  return o.length && o.length < 3 ? o : null;
}
// Source chain (owner t139u; arsenal-pro-api lib/specchain.js): every field of a lookup result may carry its own `src`
// {type: maker | archived-maker | usbc | secondary, url, host, fetchedAt, original?, attribution?}. Older results (no src) are the maker page.
// Maker wins, then the archived maker page, then USBC (approval date only), then a public reference; a later source only fills gaps.
const SRC_TYPES = ['maker', 'archived-maker', 'usbc', 'secondary'];
export function provOfSrc(src, fallback) {
  const date = ((src && src.fetchedAt) || '').slice(0, 10) || (fallback && fallback.date) || null;
  if (!src || !SRC_TYPES.includes(src.type)) return fallback;
  const url = src.url || null;
  if (src.type === 'maker') return { kind: 'manufacturer', ref: src.host || 'maker page', url, date };
  if (src.type === 'archived-maker') return { kind: 'manufacturer', ref: 'archived ' + hostOf(src.original || url), url, original: src.original || null, date, archived: true, capturedAt: src.capturedAt || null };
  if (src.type === 'usbc') return { kind: 'usbc', ref: 'USBC Approved Ball List', url, date, listDate: src.listDate || null };
  return { kind: 'catalog', ref: src.attribution || src.host || 'public reference', url, date, secondary: true };
}
// Short, plain chip text for one field's provenance (the screen shows it next to the value).
export function sourceLabel(p) {
  if (!p) return null;
  if (p.archived) return 'archived maker page';
  if (p.secondary) return 'not the maker \u00b7 ' + String(p.ref || 'public reference').replace(/\s*\(.*$/, '');
  if (p.kind === 'usbc') return 'USBC list';
  return null;   // maker + everything else: schema.chip()
}
const STEP_LABEL = { maker: 'Maker page', 'archived-maker': 'Archived maker page', usbc: 'USBC list', secondary: 'Public reference' };
const STEP_OUT = { found: 'found', 'nothing-new': 'nothing new', 'not-found': 'no page', 'no-specs': 'no specs', 'not-listed': 'not listed', skipped: 'not needed', blocked: 'not allowed', busy: 'busy', error: 'unavailable', 'out-of-time': 'ran out of time' };
// "Maker page: no page · Archived maker page: found · USBC list: found" (what was checked, in order; plain words).
export function chainSummary(res) {
  const c = res && Array.isArray(res.chain) ? res.chain : null; if (!c) return null;
  return c.filter(x => x.outcome !== 'skipped').map(x => `${STEP_LABEL[x.step] || x.step}: ${STEP_OUT[x.outcome] || x.outcome}`).join(' \u00b7 ') || null;
}
// Fields that did not come from the maker's own live page (the user is asked to check these against the box).
export function nonMakerFields(fields) { return Object.entries(fields || {}).filter(([k, x]) => x && x.prov && (x.prov.archived || x.prov.secondary || (x.prov.kind === 'usbc' && k !== 'usbc'))).map(([k]) => k); }
export function fromLookup(res, weight = 15) {
  if (!res || (res.status !== 'found' && res.status !== 'usbc-only')) return null;
  const src = res.source || {}, p0 = { kind: 'manufacturer', ref: src.host || 'maker page', url: src.url || null, date: (src.fetchedAt || '').slice(0, 10) || null };
  const d = Object.assign({}, p0, { kind: 'derived', ref: 'read from the maker\u2019s wording' }), f = res.fields || {}, out = {};
  const pOf = x => provOfSrc(x && x.src, p0), dOf = (x, label) => Object.assign({}, pOf(x), { kind: 'derived', ref: label });
  const put = (k, x) => { if (x && x.v != null && x.v !== '') out[k] = { v: x.v, prov: x.derived ? dOf(x, x.label) : pOf(x) }; };
  ['coverstock', 'finish', 'core', 'symmetry', 'releaseDate', 'condition'].forEach(k => put(k, f[k]));
  if (f.coverType) out.coverType = { v: coverTypeOf(f.coverType.v) || f.coverType.v, prov: f.coverType.derived ? dOf(f.coverType, f.coverType.label) : pOf(f.coverType) };
  const ws = res.weights || {}, row = ws[String(weight)], hw = res.headlineWeight, pw = provOfSrc((res.extraWeightSrc && res.extraWeightSrc[weight]) || res.weightsSrc, p0);
  if (row) { for (const k of ['rg', 'diff', 'intDiff']) if (row[k] != null) out[k] = { v: row[k], prov: pw, note: `${weight} lb` }; }
  if (!row || row.intDiff == null) for (const k of ['rg', 'diff', 'intDiff']) if (!out[k] && f[k] && f[k].v != null) {
    const note = hw == null ? 'weight not stated' : hw === weight ? `${hw} lb` : `${hw} lb value; ${weight} lb not printed`;
    out[k] = { v: f[k].v, prov: pOf(f[k]), note }; if (hw != null && hw !== weight) out[k].weightMismatch = true;
  }
  if (out.condition) { const o = oilFromCondition(out.condition.v); if (o) out.oil = { v: o, prov: Object.assign({}, d, { ref: 'maker condition' }) }; }
  // USBC: an approval date, shown as "USBC approval" (never a release date). Several listings: the first date.
  if (res.usbc && res.usbc.v) out.usbc = { v: res.usbc.v, prov: provOfSrc(res.usbc.src, USBC_SRC), note: res.usbc.dates && res.usbc.dates.length > 1 ? `first of ${res.usbc.dates.length} listings` : null };
  if (out.usbc && !out.usbc.note) delete out.usbc.note;
  return { fields: out, weights: Object.keys(ws).map(Number).sort((a, b) => b - a), source: pOf({ src }) || p0, title: src.title || null, types: [...new Set([...(res.sourceTypes || (res.status === 'found' ? ['maker'] : [])), ...(res.weightsSrc && res.weightsSrc.type && Object.keys(ws).length ? [res.weightsSrc.type] : [])])], chain: res.chain || null, conflicts: res.conflicts || [] };
}
// Maker wins; a catalogue value that disagrees is kept as a visible conflict, never silently dropped.
const NUM_TOL = { rg: 0.005, diff: 0.002, intDiff: 0.002 };
export function merge(base = {}, maker = {}) {
  const fields = Object.assign({}, base), conflicts = [];
  for (const [k, x] of Object.entries(maker)) {
    const b = base[k];
    if (b && b.v != null && k !== 'oil') {
      const differ = typeof x.v === 'number' && typeof b.v === 'number' ? Math.abs(x.v - b.v) > (NUM_TOL[k] || 0) : ['coverType', 'symmetry'].includes(k) && String(x.v) !== String(b.v);
      if (differ) conflicts.push({ field: k, maker: x.v, other: b.v, otherProv: b.prov, newProv: x.prov || null, note: x.note || null });
    }
    fields[k] = x;
  }
  return { fields, conflicts };
}
// ---- Engine-ready catalog object (same shape data.js uses) + what's missing for a model run.
export function toCat(fields, { id, brand, name }) {
  const v = k => (fields[k] ? fields[k].v : null), ct = v('coverType');
  return { id, brand, name, rg: v('rg'), diff: v('diff'), cover: ct ? (ct === 'Urethane' || ct === 'Plastic' ? ct : ct + ' Reactive') : '', core: v('symmetry') || '',
    coreName: v('core') || null, coverName: v('coverstock') || null, finish: v('finish') || null, oil: v('oil') || [], added: true };
}
export function missing(fields) {
  const m = [];
  if (!fields.rg) m.push('RG'); if (!fields.diff) m.push('differential');
  if (!fields.coverType) m.push('cover type'); else if (!ENGINE_COVERS.includes(fields.coverType.v)) m.push(`${fields.coverType.v} cover (the 2-D model covers reactive and urethane only)`);
  if (!fields.symmetry) m.push('core symmetry');
  return m;
}
export const engineReady = fields => missing(fields).length === 0;

// ---- Engine comparison: new ball vs the benchmark at the SAME release (the benchmark's best line on tonight's pattern),
// plus the new ball's own best line. Engine state restored. Timed.
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
function readAt(cat, preset, line, ov) {
  const keep = { pattern: S.pattern, finish: S.finish, oil: S.oil };
  try { S.pattern = preset; S.finish = 'factory'; S.oil = 1; const a = analyze(cat, Object.assign({ release: line.feet, aim: line.aim }, ov));
    const ph = a.phases || {}; return { skid: r1(ph.skid), hook: r1(ph.hook), roll: r1(ph.rollLen), bpFt: a.bpFeet == null ? null : Math.round(a.bpFeet), bpBoard: a.bpBoard == null ? null : r1(a.bpBoard),
      entry: a.entryBoard == null ? null : r1(a.entryBoard), angle: a.angle == null ? null : r1(a.angle), strike: !!a.strike, call: a.call || '' };
  } finally { Object.assign(S, keep); }
}
const r1 = x => (x == null || isNaN(x) ? null : Math.round(x * 10) / 10);
export function compare(cat, { bench = balls.find(b => b.id === BENCH_ID), speed = START.speed, rev = START.rev, ft = 38, hand = 'right' } = {}) {
  const t0 = now(), preset = presetFor(ft), r31 = rule31(ft), ov = { speed, rev };
  if (!cat || !modelOK(cat)) return { none: true, reason: 'specs not published: no engine run', ms: 0 };
  const benchLine = modelLine(bench, { speed, rev, ft, target31: r31.target });
  const line = benchLine.none ? { feet: 15, aim: -3, assumed: true } : benchLine;
  const a = readAt(cat, preset, line, ov), b = readAt(bench, preset, line, ov), own = modelLine(cat, { speed, rev, ft, target31: r31.target });
  const d = (x, y) => (x == null || y == null ? null : r1(x - y));
  const delta = { skid: d(a.skid, b.skid), hook: d(a.hook, b.hook), bpFt: d(a.bpFt, b.bpFt), bpBoard: d(a.bpBoard, b.bpBoard), angle: d(a.angle, b.angle) };
  return { none: false, preset, presetLen: OIL_LEN[preset], ft, hand, release: { feet: line.feet, aim: line.aim, target: line.target ?? null, speed, rev, assumedLine: !!line.assumed },
    ball: a, bench: b, benchName: bench.name, own, delta, coach: coachLine(cat.name, bench.name, a, delta, own), ms: Math.round((now() - t0) * 10) / 10 };
}
// Coach voice: ≤ 2 sentences, starts with a ball name.
export function coachLine(name, benchName, a, dl, own) {
  if (dl.skid == null) return `${name} has no model read on this line.`;
  const s = Math.abs(dl.skid) < 0.5 ? `about the same length as ${benchName}` : dl.skid > 0 ? `${Math.abs(dl.skid)} ft longer than ${benchName}` : `${Math.abs(dl.skid)} ft earlier than ${benchName}`;
  const ang = dl.angle == null || Math.abs(dl.angle) < 0.3 ? '' : dl.angle > 0 ? `, ${dl.angle}\u00b0 more entry angle` : `, ${Math.abs(dl.angle)}\u00b0 less entry angle`;
  const tail = own && !own.none ? ` Its own model line is ${own.feet} at the feet to ${own.target} at the arrows.` : ' No strike line in the model on this preset.';
  // Adding the benchmark itself: compare it with the app's reference row instead of "X reads like X".
  const same = canon(name) === canon(benchName);
  const sb = same ? s.replace(`than ${benchName}`, 'than the app reference row').replace(`as ${benchName}`, 'as the app reference row') : s;
  return `${name} ${same ? 'at this weight reads' : 'reads'} ${sb}${ang} on the same release.` + tail;
}
// ---- Bag placement: strength × shape cell, overlaps with owned balls, holes it fills or leaves.
export function placement(cat, items) {
  const cell = cellOfCat(cat), me = { ownedId: '__new', catalogId: cat.id, name: cat.name, cat };
  const ov = overlaps(items.concat([me])).filter(o => o.a === '__new' || o.b === '__new');
  const before = holes(items), after = holes(items.concat([me]));
  return { level: cell.level, shape: cell.shape, tbd: cell.tbd, overlaps: ov, fills: before.filter(x => !after.includes(x)), holesLeft: after, holesBefore: before,
    levelProv: levelOf(cat) == null ? null : (cat.oil && cat.oil.length ? 'oil tag' : null), angularity: angularity(cat) };
}
export function ownedEvent(cat, fields, { weight, src, entryId, conflicts = [] }) {
  return { catalogId: cat.id, name: `${cat.brand} ${cat.name}`.trim(), status: 'inBag', note: null, added: true, weight: weight ?? null,
    spec: { cat, fields, src: src || null, entryId: entryId || null, conflicts: conflicts.map(c => ({ field: c.field, maker: c.maker, other: c.other })) } };
}
