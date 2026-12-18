// Bottom-sheet pickers used from the Lane screen: ball, conditions (pattern / surface / oil), tune, lines.
import { balls, rgTxt, coverKind, CLASSES, modelOK } from '../data.js';
import { S, RANGES, FINISHES, PATTERNS, readInfo } from '../engine.js';
import { app, linesForBall, applyLine, profile, esc } from '../store.js';
import { h, icon, sheet, segmented, stepper, toast } from '../ui.js';
import { adjust, setBall, target } from '../ctl.js';
import { arrowsBoard } from '../cc/geom.js';
import { PATTERN_LABEL, PATTERN_HINT, FINISH_LABEL, fmtBoard } from '../labels.js';
import { go } from '../router.js';
import { ballFor, ballKey } from '../cc/cats.js';
import { proj, db, add } from '../hub.js';
import { loadIndex, sportFields, CLEAR_PATTERN, matchPatterns } from '../patdata.js';
import { presetFor } from '../cc/model.js';
import { openNight, newNightId, dayKey } from '../cc/night.js';
import { deviceId } from '../store.js';
import { releaseSource, specSource } from '../cc/provenance.js';
let med = null;
export const readMed = () => { if (med == null) { const a = balls.filter(modelOK).map(b => readInfo(b, 0)?.f).filter(Number.isFinite).sort((a,b)=>a-b); med = a.length ? a[Math.floor(a.length/2)] : null; } return med; };
const legacyReviewNeeded = () => !!db?.meta.ownershipReview?.needed;
export const owned = () => { const p = profile(), P = proj(); if (p?.ownedVersion !== 1 && (!p?.owned || !p.owned.length) && legacyReviewNeeded()) return balls.map(b => b.id); return P ? [...new Set(Object.values(P.owned).map(o => o.catalogId))] : (p?.owned || []); };
export function ballRow(b, { onPick, onCompare, current }) {
  const r = modelOK(b) ? readInfo(b, readMed()) : null;
  const row = h('div', { class:'brow' + (current ? ' current' : '') },
    h('button', { class:'brow-main', 'aria-current':current ? 'true' : null, onclick:() => onPick(b) },
      h('span', { class:'swatch', style:{ background:b.color }, 'aria-hidden':'true' }),
      h('span', { class:'brow-text' }, h('span', { class:'brow-name', text:b.name }), h('span', { class:'brow-meta' }, `${coverKind(b)} · RG ${rgTxt(b)}`, b.rg != null ? h('span', {class:'prov','data-prov':specSource(b, 'rg')[0],text:specSource(b, 'rg')[1]}) : null, r ? ` · reads ${r.tag}` : '', r ? h('span',{class:'prov','data-prov':'model',text:'model'}) : null)),
      current ? h('span', { class:'pill gold', text:'Strike line' }) : null),
    onCompare && !current ? h('button', { class:'icon-btn', 'aria-label':`Compare ${b.name} with ${app.ball.name}`, title:'Compare with ball on lane', html:icon('compare'), onclick:() => onCompare(b) }) : null);
  return row;
}
export function filterBalls(q, f) {
  const own = owned(); q = (q || '').trim().toLowerCase();
  const legacyEmpty = legacyReviewNeeded() && !(profile()?.owned || []).length;
  const candidates = f === 'bag' && proj() && !legacyEmpty ? Object.keys(proj().owned).map(ballFor).filter(Boolean) : balls;
  return candidates.filter(b => (!q || (b.name + ' ' + b.brand + ' ' + b.cover + ' ' + b.role).toLowerCase().includes(q))
    && (f === 'all' || (f === 'bag' ? own.includes(b.id) : b.oil.includes(f))));
}
export function openBallSheet() {
  let q = '', f = 'all';
  const list = h('div', { class:'blist', role:'list' });
  const search = h('input', { type:'search', class:'search', placeholder:'Search your balls or catalog models', 'aria-label':'Search balls', autocomplete:'off' });
  const chips = h('div', { class:'chips', role:'group', 'aria-label':'Filter' });
  const opts = [['all','Reference catalog'], ['bag','My bag'], ['heavy','Heavy oil'], ['medium','Medium'], ['light','Light oil']];
  const drawChips = () => { chips.innerHTML = ''; opts.forEach(([v, l]) => chips.append(h('button', { class:'chip', 'aria-pressed':String(f === v), 'data-f':v, onclick:() => { f = v; drawChips(); draw(); } }, l))); };
  const draw = () => {
    list.innerHTML = ''; const res = filterBalls(q, f);
    if (!res.length) list.append(h('p', { class:'muted pad', text:'No balls match. Clear the search or pick All.' }));
    res.forEach(b => list.append(ballRow(b, { current:ballKey(b) === ballKey(app.ball), onPick:x => { s.close(); setBall(x); }, onCompare:x => { s.close(); setTimeout(() => go(`#/compare?ids=${app.ball.id},${x.id}`), 0); } })));
  };
  search.oninput = () => { q = search.value; draw(); };
  drawChips(); draw();
  const s = sheet({ title:'Choose a ball', body:h('div', {}, search, chips, list, h('a', { class:'btn ghost block', href:'#/welcome', onclick:() => s.close() }, 'Search complete catalog / add owned balls')), id:'ballSheet' });
}
// v125 BA-26: tonight's named library pattern, if the open night has one.
export function namedPattern() {
  const P = proj(); if (!P) return null; const s = (P.sessions || {})[openNight(P) || ''] || null;
  return s && s.patternSlug && s.ft != null && !s.patternOwn ? { slug: s.patternSlug, name: s.patternName || s.patternSlug, ft: +s.ft } : null;
}
async function saveNightPattern(fields) {
  const P = proj() || { sessions: {} }, id = openNight(P) || newNightId(P), f = Object.assign({ editTs: Date.now() }, fields);
  await add(P.sessions[id] ? 'session.edited' : 'session.created', id, P.sessions[id] ? { fields: f } : Object.assign({ kind: 'tonight', date: dayKey(Date.now()) }, f), { deviceId: deviceId(), prov: { kind: 'user' } });
}
export function openConditions() {
  const named = namedPattern();
  const sportBox = h('div', { class:'sport-pick', id:'sportPick', hidden: !(S.pattern === 'sport') });
  const showSport = async () => {
    sportBox.hidden = false; if (sportBox.dataset.ready) return; sportBox.dataset.ready = '1';
    const search = h('input', { type:'search', class:'search', id:'sportSearch', placeholder:'Search 700+ patterns, e.g. Shark, USBC', 'aria-label':'Search sport patterns', autocomplete:'off' });
    const now = h('p', { class:'small', id:'sportNow' });
    const list = h('div', { class:'plist', id:'sportList', role:'list' });
    const generic = h('button', { class:'btn ghost block', id:'sportGeneric', onclick: async () => { await saveNightPattern(CLEAR_PATTERN); adjust({ pattern:'sport' }, { animate:true }); s.close(); } }, 'Use the plain Sport preset (42 ft)');
    sportBox.append(h('h3', { class:'label', text:'Which sport pattern?' }), now, search, list, generic);
    let all = [];
    const drawNow = () => { const n = namedPattern(); now.textContent = n ? `Tonight: ${n.name} (${n.ft} ft)` : 'Pick the pattern you are bowling. Its length sets Strike line and the bag.'; };
    const draw = () => { list.innerHTML = ''; const res = matchPatterns(all, search.value);
      if (!res.length) list.append(h('p', { class:'muted small pad', text:'No patterns match.' }));
      res.forEach(p => list.append(h('button', { class:'prow', 'data-slug':p.slug, role:'listitem', onclick: async () => {
        await saveNightPattern(sportFields(p)); adjust({ pattern: presetFor(p.ft) }, { animate:true }); s.close();
        toast(`${p.name}: ${p.ft} ft, used for Strike line and the bag`); } },
        h('span', { class:'prow-main' }, h('span', { class:'prow-name', text:p.name }), h('span', { class:'prow-meta', text:p.series || '' })),
        h('span', { class:'prow-len' }, h('b', { class:'num', text:`${p.ft}\u2032` }))))); };
    let t; search.oninput = () => { clearTimeout(t); t = setTimeout(draw, 120); };
    drawNow();
    try { all = await loadIndex(); draw(); } catch (e) { list.append(h('p', { class:'muted small pad', text:'Pattern library unavailable. You can still use the plain Sport preset.' })); }
  };
  const body = h('div', { class:'stack' },
    h('h3', { class:'label', text:'Pattern' }),
    h('div', { class:'opt-grid' }, PATTERNS.map(p => h('button', { class:'opt', 'aria-pressed':String(S.pattern === p), 'data-p':p, onclick:e => { adjust({ pattern:p }, { animate:true }); body.querySelectorAll('[data-p]').forEach(x => x.setAttribute('aria-pressed', String(x.dataset.p === p))); if (p === 'sport') showSport(); else { sportBox.hidden = true; if (namedPattern()) saveNightPattern(CLEAR_PATTERN); } } },
      h('span', { class:'opt-t', text:PATTERN_LABEL[p] }), h('span', { class:'opt-s', text: p === 'sport' ? 'Search 700+ patterns' : PATTERN_HINT[p] })))),
    sportBox,
    h('h3', { class:'label', text:'Surface' }),
    segmented('Surface', FINISHES.map(f => [f, FINISH_LABEL[f].replace(' grit', '')]), S.finish, v => adjust({ finish:v }, { animate:true }), 'wrap'),
    stepper({ id:'oil', label:'Oil volume', min:RANGES.oil[0], max:RANGES.oil[1], step:RANGES.oil[2], value:S.oil, fmt:v => '×' + (+v).toFixed(1), onChange:v => adjust({ oil:v }), hint:'1.0 is a typical house volume. Higher = more oil.' }),
    h('button', { class:'btn ghost', onclick:() => { s.close(); go('#/learn/patterns'); } }, 'Browse 700+ real patterns'));
  const s = sheet({ title:'Lane conditions', body, id:'condSheet' });
  if (S.pattern === 'sport') showSport();
}
export function tunePanel() {
  const rows = [
    stepper({ id:'speed', label:'Speed', unit:'mph', min:12, max:22, step:.5, value:S.speed, onChange:v => adjust({ speed:v }) }),
    stepper({ id:'rev', label:'Rev rate', unit:'rpm', min:100, max:500, step:10, value:S.rev, onChange:v => adjust({ rev:v }) }),
    stepper({ id:'release', label:'Laydown (board the ball lands on)', min:1, max:39, step:1, value:S.release, onChange:v => adjust({ release:v, keepTarget:true }), hint:'Stand (feet) = laydown + your slide offset. Moving it keeps your target.' }),
    stepper({ id:'target', label:'Target at arrows', min:1, max:39, step:.5, value:target(), fmt:fmtBoard, onChange:v => adjust({ target:v }), hint:'Board you aim over at 15 ft. The model reaches only about 0.8 board either side of your feet board here.' }),
  ];
  const wrap = h('div', { class:'tune stack' }, ...rows);
  const sources = () => { const bw = proj()?.bowler || {}; rows.forEach((row,i) => { const src = i < 2 ? releaseSource(bw[i === 0 ? 'speed' : 'rev'], i === 0 ? S.speed : S.rev) : ['assumed','input']; row.querySelector('.step-val').append(h('span',{class:'prov','data-prov':src[0],text:src[1]})); }); };
  wrap.sync = () => { rows[0].setValue(S.speed); rows[1].setValue(S.rev); rows[2].setValue(S.release); rows[3].setValue(target()); sources(); };
  sources();
  return wrap;
}
export function openTune() { const p = tunePanel(); const s = sheet({ title:'Tune your shot', body:p, id:'tuneSheet' }); return { s, p }; }
export function openLines() {
  const ls = linesForBall();
  const body = h('div', { class:'stack' });
  if (!ls.length) body.append(h('p', { class:'muted', text:`No saved lines for ${app.ball.name} yet. Tap the bookmark on Strike line to save the line you're throwing.` }));
  ls.forEach(l => body.append(h('button', { class:'line-row', onclick:() => { applyLine(l); s.close(); } },
    h('span', { class:'line-name', text:l.name }), h('span', { class:'line-meta', text:`Laydown ${l.release} · Target ${fmtBoard(l.eyes != null ? +l.eyes : +arrowsBoard(+l.release, +l.aim).toFixed(1))} · ${l.speed} mph · ${PATTERN_LABEL[l.pattern] || l.pattern}${l.synced ? '' : ' · on this device'}` }))));
  body.append(h('button', { class:'btn ghost', onclick:() => { s.close(); go('#/results'); } }, 'All lines and sessions'));
  const s = sheet({ title:`Lines · ${app.ball.name}`, body, id:'linesSheet' });
}
