// My Bowler Card (BC). Leads with one takeaway + next drill, then ≤6 headline figures league bowlers check
// (average, single-pin spares, first-ball average, carry, strikes, speed·revs). Everything else is behind a tap.
// Numbers come from js/cc/card.js with source, n and dates; measured values replace typed ones only after you confirm.
import { formatPapText } from '../cc/drillcard.js';   // v139 Brief C
import { h, toast, confirmSheet, APP_NAME } from '../ui.js';
import { ready, proj, addMany } from '../hub.js';
import { on, profile, lsSet, LS, emit, deviceId, prefs, setPrefs } from '../store.js';
import { mkEvent } from '../data/events.js';
import { adjust } from '../ctl.js';
import * as C from '../cc/card.js';
import * as WK from '../cc/wake.js';
import { backBar, ballName } from './session.js';
import { pwText } from '../labels.js';
import { helpDot, withHelp } from './help.js';
import { drawThemeMotif, themeOf, THEME_NAMES } from './cards.js';
const FIGHELP = { avg: 'sc-average', single: 'sc-spare', spare: 'sc-spare', carry: 'sc-pocket', strike: 'sc-strike', release: 'bm-revs' };
const STYLE = { stroker: 'Stroker', tweener: 'Tweener', cranker: 'Cranker' };
const MATCH = { matched: 'speed and revs matched', 'speed-dominant': 'speed-dominant (more speed than revs)', 'rev-dominant': 'rev-dominant (more revs than speed)' };
const nd = x => [x.nLabel || (x.n != null ? `n=${x.n}` : null), x.dates].filter(Boolean).join(' \u00b7 ');
function spark(points, label) {
  if (points.length < 2) return null;
  const W = 280, H = 44, vs = points.map(p => p.v), lo = Math.min(...vs), hi = Math.max(...vs), rng = hi - lo || 1;
  const xy = points.map((p, i) => [Math.round((i / (points.length - 1)) * (W - 8) + 4), Math.round(H - 4 - ((p.v - lo) / rng) * (H - 8))]);
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('class', 'bc-spark'); svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `${label}: ${points.map(p => p.v).join(', ')} (oldest to newest)`);
  const pl = document.createElementNS(ns, 'polyline'); pl.setAttribute('points', xy.map(p => p.join(',')).join(' ')); svg.append(pl);
  const c = document.createElementNS(ns, 'circle'); const last = xy[xy.length - 1]; c.setAttribute('cx', last[0]); c.setAttribute('cy', last[1]); c.setAttribute('r', 4); svg.append(c);
  return svg;
}
// On-device PNG (canvas → blob). Colours come from the theme tokens; nothing leaves the phone unless you share it.
async function sharePng(card, head, figs) {
  const cs = getComputedStyle(document.documentElement), tok = k => cs.getPropertyValue(k).trim();
  const cv = document.createElement('canvas'), W = 1080, H = 1080; cv.width = W; cv.height = H; const g = cv.getContext('2d');
  g.fillStyle = tok('--brand') || tok('--bg'); g.fillRect(0, 0, W, H); drawThemeMotif(g, themeOf(), H); g.fillStyle='rgba(0,0,0,.45)'; g.fillRect(0,0,W,220);
  g.fillStyle = tok('--brand-hi') || tok('--accent'); g.font = '800 54px system-ui, sans-serif'; g.fillText('My Bowler Card', 72, 130); g.font='600 26px system-ui, sans-serif'; g.fillStyle='rgba(255,255,255,.8)'; g.fillText(THEME_NAMES[themeOf()] + ' theme', 72, 215);
  g.fillStyle = 'rgba(255,255,255,.82)'; g.font = '500 30px system-ui, sans-serif'; g.fillText(`${card.sessions} sessions \u00b7 ${card.games} games \u00b7 ${APP_NAME}`, 72, 180);
  figs.forEach((f, i) => { const x = 72 + (i % 2) * 480, y = 290 + Math.floor(i / 2) * 190;
    g.fillStyle = '#fff'; g.font = '800 72px system-ui, sans-serif'; g.fillText(`${f.v}${f.unit === '%' ? '%' : ''}`, x, y);
    g.fillStyle = 'rgba(255,255,255,.8)'; g.font = '600 30px system-ui, sans-serif'; g.fillText(f.label + (f.unit && f.unit !== '%' ? ` (${f.unit})` : ''), x, y + 46); });
  g.fillStyle = '#fff'; g.font = '600 32px system-ui, sans-serif';
  const words = head.text.split(' '); let line = '', y = 900;
  for (const w of words) { if (g.measureText(line + w).width > W - 144) { g.fillText(line, 72, y); line = ''; y += 44; } line += w + ' '; } g.fillText(line, 72, y);
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); if (!blob) { toast('Could not make the image', { kind: 'bad' }); return; }
  const file = new File([blob], 'bowler-card.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'My Bowler Card' }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'bowler-card.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Saved bowler-card.png');
}
// v154: medal share card. Earned badge only, theme motif, name/description/date. No health, notes, or scores.
async function shareMedal(b, whenText) {
  const cs = getComputedStyle(document.documentElement), tok = k => cs.getPropertyValue(k).trim();
  const cv = document.createElement('canvas'), W = 1080, H = 1080; cv.width = W; cv.height = H; const g = cv.getContext('2d');
  g.fillStyle = tok('--brand') || tok('--bg'); g.fillRect(0, 0, W, H); drawThemeMotif(g, themeOf(), H);
  g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, 0, W, 220);
  g.fillStyle = tok('--brand-hi') || tok('--accent'); g.font = '800 54px system-ui, sans-serif'; g.fillText('Medal earned', 72, 130);
  g.font = '600 26px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.8)'; g.fillText(THEME_NAMES[themeOf()] + ' theme \u00b7 ' + APP_NAME, 72, 180);
  g.strokeStyle = tok('--brand-hi') || tok('--accent'); g.lineWidth = 10; g.beginPath(); g.arc(W / 2, 430, 130, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#fff'; g.font = '800 120px system-ui, sans-serif'; g.textAlign = 'center'; g.fillText('\u2713', W / 2, 475);
  g.font = '800 64px system-ui, sans-serif';
  const wrap = (text, y, lh, maxW) => { const words = String(text).split(' '); let line = ''; for (const w of words) { if (g.measureText(line + w).width > maxW && line) { g.fillText(line.trim(), W / 2, y); y += lh; line = ''; } line += w + ' '; } if (line.trim()) { g.fillText(line.trim(), W / 2, y); y += lh; } return y; };
  let y = wrap(b.name, 680, 74, W - 160);
  g.font = '500 36px system-ui, sans-serif'; g.fillStyle = 'rgba(255,255,255,.85)'; y = wrap(b.desc, y + 16, 48, W - 200);
  if (whenText) { g.font = '600 32px system-ui, sans-serif'; g.fillText(whenText, W / 2, Math.min(y + 30, 1000)); }
  g.textAlign = 'left';
  const blob = await new Promise(r => cv.toBlob(r, 'image/png')); if (!blob) { toast('Could not make the image', { kind: 'bad' }); return; }
  const file = new File([blob], 'pinwraith-medal.png', { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: b.name + ' medal' }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pinwraith-medal.png'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast('Saved pinwraith-medal.png');
}
export async function render() {
  await ready();
  const el = h('section', { class: 'screen bc' }), body = h('div', { class: 'stack', id: 'bcBody' });
  el.append(backBar('My Bowler Card', '#/results'), body);
  async function useMeasured(k, m, P) {
    const label = k === 'style' ? `${STYLE[m]}` : `${m.v} ${m.unit}`;
    if (!await confirmSheet({ title: `Use ${label}?`, text: k === 'style' ? 'From your measured rev rate (bowling.com ranges). Tonight and Bag Advisor will use it.' : `Measured by LaneTrax (${nd(m)}). Replaces what you typed; Tonight, Strike line and Bag Advisor will use it.`, confirm: 'Use measured', danger: false })) return;
    const pr = Object.assign({}, profile() || {}), evs = [];
    if (k === 'style') { pr.style = m; evs.push(mkEvent('bowler.edited', 'me', { fields: { style: m } }, { deviceId: deviceId(), prov: { kind: 'user', method: 'bowler-card' } })); }
    else {
      const f = { v: m.v, unit: m.unit, prov: { kind: 'device', ref: 'lanetrax', label: `LaneTrax \u00b7 ${m.dates}`, n: m.n } }; if (k === 'speed') f.at = m.src.at || 'unknown';
      pr[k] = m.v; evs.push(mkEvent('bowler.edited', 'me', { fields: { [k]: f } }, { deviceId: deviceId(), prov: { kind: 'device', ref: 'lanetrax' } }));
      for (const x of P.measurements.filter(x => !x.accepted && x.source === 'lanetrax' && x[k])) evs.push(mkEvent('releaseMeasurement.accepted', x.id, { measurementId: x.id, fields: { [k]: f } }, { deviceId: deviceId(), prov: { kind: 'user' } }));
      adjust({ [k]: m.v });
    }
    lsSet(LS.profile, pr); await addMany(evs); emit('profile'); toast(`Now using ${label}.`);
  }
  function draw() {
    const P = proj(), c = C.bowlerCard(P, { profile: profile() || {} }), head = C.headline(c), allFigs = C.figures(c);
    // C5: the front shows 4 outcome tiles; Speed · revs (an input) moves into Release, Carry into Accuracy, each tile's source into Sources.
    const OUTCOME = ['avg', 'strike', 'single', 'spare', 'firstAvg'], figs = allFigs.filter(f => OUTCOME.includes(f.k)).slice(0, 4), moved = k => allFigs.find(f => f.k === k);
    body.innerHTML = '';
    body.append(h('div', { class: 'card bc-head', id: 'bcHead' }, h('p', { class: 'bc-headline', id: 'bcHeadline' }, head.text, figs.length ? null : helpDot('sc-average', 'Average')),
      c.takeaways && c.takeaways.leak ? null : c.takeaways ? h('p', { class: 'bc-focus', text: c.takeaways.drill.text }) : null,
      (lf => lf && !head.text.includes(C.leaveName(lf.leave)) ? h('p', { class: 'bc-focus', id: 'bcLeave', text: lf.text }) : null)(C.leaveFocus(c))));   // F08
    if (figs.length) body.append(h('dl', { class: 'bc-figs bc-grid', id: 'bcFigs' }, ...figs.map(f => h('div', { class: 'bc-fig', 'data-k': f.k },
      h('dt', {}, f.label, FIGHELP[f.k] ? helpDot(FIGHELP[f.k], f.label) : null), h('dd', {}, h('span', { class: 'bc-v', text: pwText(f.v) }), f.unit ? h('span', { class: 'bc-u', text: f.unit === '%' ? '%' : ' ' + f.unit }) : null),
      h('dd', { class: 'bc-n', text: f.n ? `${f.n} ${f.nUnit || ''}`.trim() : f.src })))));
    const sp = spark(c.avgTrend.length >= 2 ? c.avgTrend : c.trend, c.avgTrend.length >= 2 ? 'Average by session' : 'Strike % by session');
    if (sp) body.append(h('div', { class: 'card bc-trend', id: 'bcTrend' }, h('p', { class: 'small muted', text: c.avgTrend.length >= 2 ? `Average by session, last ${c.avgTrend.length}` : `Strike % by session, last ${c.trend.length}` }), sp));
    body.append(leavesSection(P));
    // ---- Details (behind taps). Empty sections say exactly what to log or import.
    const sec = (id, title, kids, empty) => h('details', { class: 'card bc-more', id }, h('summary', { text: title }), ...(kids && kids.filter(Boolean).length ? kids.filter(Boolean) : [h('p', { class: 'muted small bc-empty', text: empty })]));
    const row = (k, v, meta) => [h('dt', { text: k }), h('dd', {}, v, meta ? h('span', { class: 'bc-n', text: ' ' + meta }) : null)];
    const rel = [], sr = moved('release'), carry = moved('carry');
    if (sr) rel.push(h('p', { id: 'bcSpeedRevs' }, h('b', { text: 'Speed \u00b7 revs: ' }), `${sr.v} ${sr.unit}`, h('span', { class: 'bc-n', text: ` ${sr.src}${sr.n ? ' \u00b7 ' + sr.n + ' ' + sr.nUnit : ''}` })));
    for (const [k, name] of [['speed', 'Speed'], ['rev', 'Rev rate']]) { const x = c[k]; if (!x.typed && !x.measured) continue;
      rel.push(h('dl', { class: 'kv' }, ...(x.typed ? row(name, `${x.typed.v} ${x.typed.unit}`, x.typed.src.label) : []), ...(x.measured ? row('Measured', `${x.measured.v} ${x.measured.unit}`, `LaneTrax${x.measured.src.at ? ' ' + x.measured.src.at : ''} \u00b7 ${nd(x.measured)}`) : [])));
      if (x.measured && (!x.typed || Math.abs(x.typed.v - x.measured.v) >= (k === 'rev' ? 5 : 0.2))) rel.push(x.measured.enough ? h('button', { class: 'btn sm', 'data-use': k, onclick: () => useMeasured(k, x.measured, P) }, `Use measured ${name.toLowerCase()}`)
        : h('p', { class: 'muted small', text: `${x.measured.n} of ${C.MIN_SHOTS} shots measured before it can replace yours (${C.SRC.shots.label}).` })); }
    if (c.style) { rel.push(h('p', { id: 'bcStyle', text: `${c.style.k[0].toUpperCase() + c.style.k.slice(1)} rev range (${c.style.from} ${Math.round((c.rev.measured || c.rev.typed).v)} rpm)${c.style.note ? ', ' + c.style.note : ''}${c.match ? '; ' + MATCH[c.match.k] + ` (balanced at this speed: ${c.match.lo}\u2013${c.match.hi} rpm)` : ''}.` }),
      h('p', { class: 'muted small', text: `${C.SRC.style.label} (${C.SRC.style.how}). ${C.SRC.usbcStyle.label}. ${c.match ? C.SRC.match.label + ' (' + C.SRC.match.how + ').' : ''} No style is better than another.` }));
      if (c.rev.measured && c.rev.measured.enough && c.style.typed !== c.style.k && c.style.typed !== 'two') rel.push(h('button', { class: 'btn sm', 'data-use': 'style', onclick: () => useMeasured('style', c.style.k, P) }, `Use ${c.style.k}`)); }
    const tr = c.release; const trk = [['Tilt', tr.tilt], ['Rotation', tr.rotation], ['PAP', tr.pap && { ...tr.pap, v: formatPapText(tr.pap.v) }]].filter(([, v]) => v);
    if (trk.length) rel.push(h('dl', { class: 'kv' }, ...trk.flatMap(([k, v]) => row(k, `${v.v}${v.unit === '°' ? '\u00b0' : ' ' + (v.unit || '')}`, 'you reported'))));
    else rel.push(h('p', { class: 'muted small', text: 'Tilt, rotation and PAP: type them in Me \u203a Bowler profile. LaneTrax does not measure them.' }));
    const cons = c.consistency, lvRow = (k, x, what) => x ? row(k, `Level ${x.level} of 5`, `${what} ${x.v} ${x.unit} \u00b7 ${x.n} shots \u00b7 ${x.date}`) : [];
    const spare = [];
    if (c.spare.single || c.spare.multi) spare.push(h('dl', { class: 'kv' }, ...(c.spare.single ? row('Single pin', `${c.spare.single.made} of ${c.spare.single.n} (${c.spare.single.v}%)`, `your games \u00b7 ${c.spare.single.dates || ''}`) : []), ...(c.spare.multi ? row('Multi pin', `${c.spare.multi.made} of ${c.spare.multi.n} (${c.spare.multi.v}%)`, 'your games') : [])));
    if (c.leaves.length) spare.push(h('p', { class: 'small', text: 'By leave: ' + c.leaves.slice(0, 8).map(l => `${l.leave} ${l.made}/${l.n}`).join(', ') }));
    if (c.spare.ltx) spare.push(h('dl', { class: 'kv' }, ...row('LaneTrax spares', `${c.spare.ltx.made} of ${c.spare.ltx.n} (${c.spare.ltx.v}%)`, c.spare.ltx.dates)));
    const acc = [], A = c.accuracy, Tn = c.tend;
    if (carry) acc.push(h('dl', { class: 'kv', id: 'bcCarry' }, ...row('Carry', `${carry.v}%`, `${carry.src} \u00b7 ${carry.n} ${carry.nUnit}`)));
    if (A.arrows) acc.push(h('dl', { class: 'kv' }, ...row('At the arrows', `${A.arrows.v} boards off target`, `LaneTrax \u00b7 ${nd(A.arrows)}`)));
    if (A.pocket) acc.push(h('dl', { class: 'kv' }, ...row('Pocket hits', `${A.pocket.v}%`, `${A.pocket.n} first balls you tagged`)));
    if (Tn.breakpointBoard) acc.push(h('dl', { class: 'kv' }, ...row('Breakpoint', `board ${Tn.breakpointBoard.v}${Tn.breakpointDistance ? ' at ' + Tn.breakpointDistance.v + ' ft' : ''}`, nd(Tn.breakpointBoard)),
      ...(Tn.entryBoard ? row('Pocket entry', `board ${Tn.entryBoard.v}`, nd(Tn.entryBoard)) : []), ...(Tn.impactAngle ? row('Entry angle', `${Tn.impactAngle.v}\u00b0`, 'measured by LaneTrax (real degrees)') : [])));
    const tk = c.takeaways;
    body.append(...[
      tk ? sec('bcTake', 'Coach notes', [h('ul', { class: 'plain' }, h('li', {}, h('b', { text: 'Strength: ' }), tk.strength.text), tk.leak ? h('li', {}, h('b', { text: 'Leak: ' }), tk.leak.text) : null, h('li', {}, h('b', { text: 'Next drill: ' }), tk.drill.text)), h('p', { class: 'muted small', text: `Levels: ${C.SRC.levels.label} (${C.SRC.levels.how}). Drill: ${tk.drill.rule}.` })], '') : null,
      sec('bcSpares', 'Spares', spare, 'Score a game from Strike line (tap the pins left standing) to see single- and multi-pin spares.'),
      sec('bcRelease', 'Release: speed, revs, style', rel.length ? rel : null, 'Import a LaneTrax report (Me \u203a LaneTrax report) or type speed and revs in Me \u203a Bowler profile.'),
      sec('bcCons', 'Consistency (LaneTrax levels)', cons ? [h('dl', { class: 'kv' }, ...lvRow('Speed', cons.speed, 'avg impact'), ...lvRow('Revs', cons.rpm, 'avg'), ...lvRow('Arrows', cons.arrows, 'avg off'), ...lvRow('Spares', cons.conversion, 'conversion')), h('p', { class: 'muted small', text: 'LaneTrax levels speed and revs by how much they vary shot to shot (5 = tightest).' })] : null, 'Import a LaneTrax report to see speed, rev and accuracy consistency.'),
      sec('bcAcc', 'Accuracy and breakpoint', acc, 'Import a LaneTrax report for arrows, breakpoint and entry. Tag "First ball hit" in the game for pocket %.'),
      sec('bcSrc', 'Sources and thresholds', [figs.length ? h('ul', { class: 'plain small bc-src', id: 'bcFigSrc' }, ...figs.map(f => h('li', { text: `${f.label}: ${[f.src, f.n ? `${f.n} ${f.nUnit || ''}`.trim() : null].filter(Boolean).join(' \u00b7 ')}` }))) : null, h('ul', { class: 'plain small bc-src' }, ...Object.values(C.SRC).map(s => h('li', {}, s.url ? h('a', { href: s.url, target: '_blank', rel: 'noopener' }, s.label) : s.label, ` (${s.how})`)))], '')].filter(Boolean));   // Element.append(null) would print "null"
    body.append(seasonGoalCard(P));   // v131 (Part B Phase 4): optional season goal
    body.append(trophyCase(P));
    if (WK.isFitnessOn(prefs())) { const fc = fitnessSummaryCard(P); if (fc) body.append(fc); }   // v126 (BA-29): private trophy case, evaluated from all history, silent on first install
    body.append(h('div', { class: 'btn-grid' }, h('a', { class: 'btn ghost', href: '#/results', id: 'bcToSessions' }, 'Log book'),
      figs.length ? h('button', { class: 'btn ghost', id: 'bcShare', onclick: () => sharePng(c, head, figs) }, 'Share as image') : h('a', { class: 'btn ghost', href: '#/import?kind=lanetrax', id: 'bcImport' }, 'Import LaneTrax')));
  }
  function drawKeep() { const open = new Set([...body.querySelectorAll('details[open]')].map(d => d.id)); draw(); for (const id of open) { const d = body.querySelector('#' + id); if (d) d.open = true; } }
  draw();
  const offs = [on('data', drawKeep), on('profile', drawKeep)];
  return { el, title: 'My Bowler Card', destroy() { offs.forEach(f => f()); } };
}

// ---- v126 (BA-29): private trophy case. Earned badges + at most 9 in progress (closest first), "Next up" shows 3.
// Nothing is shared, posted or ranked; no popups or toasts. The first evaluation records past badges silently.
function achLoad() { try { return JSON.parse(localStorage.getItem(C.ACH_KEY)); } catch (e) { return null; } }
function achSave(v) { try { localStorage.setItem(C.ACH_KEY, JSON.stringify(v)); } catch (e) { /* private mode: still shown, just not remembered */ } }
const achDate = iso => { const d = new Date(iso); return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }); };
const BUCKETS = [0, 10, 20, 30, 40, 50, 60, 70, 80, 90];
function trophyCase(P) {
  const fitOn = WK.isFitnessOn(prefs()), stats = C.pwStats(P), r = C.pwEvaluate(stats, achLoad(), Date.now(), C.badgesFor(fitOn));
  const fitSt = fitOn ? C.fitnessStreak(P) : null;
  achSave(r.store);
  const when = b => (r.store.ids[b.id] || {}).earnedAt;
  const badge = (b, meta, cls) => h('li', { class: 'pw-badge ' + cls, 'data-badge': b.id },
    h('span', { class: 'pw-badge-mark', 'aria-hidden': 'true', text: cls.includes('earned') ? '\u2713' : '\u25cb' }),
    h('div', { class: 'pw-badge-body' }, h('b', { class: 'pw-badge-name', text: b.name }), h('span', { class: 'pw-badge-desc small', text: b.desc }), meta));
  const earned = r.earned.slice().sort((a, b) => String(when(b)).localeCompare(String(when(a))));
  const active = C.pwActiveSet(r.progress), next = active.slice(0, 3);
  const rate = Math.round(C.pwSeasonRate(stats) * 100);
  const prog = p => {
    const b = p.badge, bucket = BUCKETS.filter(x => x <= p.pct).pop();
    const txt = b.rate ? `${rate}% of ${stats.seasonWeeksElapsed} week${stats.seasonWeeksElapsed === 1 ? '' : 's'}` : b.goal === 1 ? (p.value ? 'Almost' : 'Not yet') : `${Math.floor(p.value)} of ${b.goal}${b.unit ? ' ' + b.unit : ''}`;
    return badge(b, h('div', { class: 'pw-prog' }, h('progress', { class: `pw-bar pw-p${bucket}`, max: '100', value: String(p.pct), 'aria-label': `${b.name}: ${p.pct}%` }), h('span', { class: 'pw-prog-t small', text: txt })), 'pw-badge--progress');
  };
  return h('details', { class: 'card bc-more pw-case', id: 'bcTrophies', open: true },
    h('summary', {}, 'Trophy case ', h('span', { class: 'pw-count', id: 'pwCount', text: `${earned.length} earned` })),
    h('p', { class: 'small muted pw-private', id: 'pwPrivate', text: 'Private: only on this device. Past games count too. A medal is shared only if you tap Share medal.' }),
    stats.seasonWeeksElapsed ? h('p', { class: 'small pw-rate', id: 'pwRate' }, h('b', { text: `Weekly streak: ${rate}%` }), ` of ${stats.seasonWeeksElapsed} week${stats.seasonWeeksElapsed === 1 ? '' : 's'} this season logged (${stats.leagueWeeksLogged}). A skipped week only lowers the rate.`) : null,
    fitSt ? h('p', { class: 'small pw-rate', id: 'pwFitStreak', text: fitSt.statusText }) : null,
    earned.length ? h('ul', { class: 'pw-grid', id: 'pwEarned', 'aria-label': 'Earned badges' }, ...earned.map(b => { const wt = (r.store.ids[b.id] || {}).retro ? 'From games logged earlier' : `Earned ${achDate(when(b))}`; return badge(b, [h('span', { class: 'pw-badge-when small', text: wt }), b.fitness ? null : h('button', { class: 'btn sm ghost pw-share', type: 'button', 'data-share-medal': b.id, onclick: () => shareMedal(b, wt) }, 'Share medal')], 'pw-badge--earned'); })) // health badges are private: never in a share
      : h('p', { class: 'small muted pw-empty', text: 'No badges yet. Every game you log counts, including games you logged before.' }),
    next.length ? h('p', { class: 'pw-next', id: 'pwNext' }, h('b', { text: 'Next up: ' }), next.map(p => p.badge.rate ? `${p.badge.name} ${Math.round(C.pwSeasonRate(stats) * 100)}% of weeks` : `${p.badge.name} ${p.pct}%`).join(' \u00b7 ')) : null,
    active.length ? h('ul', { class: 'pw-grid', id: 'pwActive', 'aria-label': 'In progress' }, ...active.map(prog)) : null);
}

function fitnessSummaryCard(P) {
  const f = C.bowlerFitnessSummary(P);
  if (!f.sessionsCount && !f.streak.warmupsTotal) return null;
  return h('div', { class: 'card fit-card', id: 'bcFitness' },
    h('div', { class: 'row between' },
      h('h2', { class: 'card-title', text: f.label }),
      h('span', { class: 'pill', text: 'Estimate' })),
    h('p', { class: 'small', id: 'bcFitLine', text: `~${f.totalMinutes} min est. · ${f.totalDeliveries} deliveries · ~${f.totalEstKcal.toLocaleString()} kcal est. across ${f.sessionsCount} real session${f.sessionsCount === 1 ? '' : 's'}` }),
    f.manualStepsTotal != null ? h('p', { class: 'small muted', id: 'bcFitSteps', text: `Logged manual steps: ${f.manualStepsTotal.toLocaleString()} across ${f.manualStepsSessions} session${f.manualStepsSessions === 1 ? '' : 's'}` }) : null,
    h('p', { class: 'small muted', id: 'bcFitStreak', text: f.streak.statusText }),
    (() => {
      const pNow = prefs();
      if (!WK.isHealthBridgeAvailable(pNow) || !WK.healthPrefsOf(pNow).enabled) return null;
      const latest = C.sessionsOf(P)[0];
      const tw = latest && WK.sessionTimeWindow(P, latest.id, (C.sessionActivitySummary(P, latest.id) || {}).minutes);
      if (!tw) return null;
      const box = h('div', { class: 'fit-sub', id: 'bcHkBox', hidden: true });
      const act0 = C.sessionActivitySummary(P, latest.id);
      WK.readHealthWindow(tw.startIso, tw.endIso, pNow).then(hk => {
        if (!box.isConnected) return;
        const fmt = WK.formatHealthLines(hk, act0 ? act0.estKcal : null);
        box.innerHTML = '';
        box.hidden = false;
        if (fmt.empty) box.append(h('p', { class: 'small muted', id: 'bcHkEmpty', text: fmt.emptyText }));
        else {
          const bits = [fmt.caloriesText, fmt.stepsText, fmt.heartRateText].filter(Boolean);
          box.append(h('p', { class: 'small', id: 'bcHkLine', text: `Last session · ${bits.join(' · ')}` }));
        }
      }).catch(() => {});
      return box;
    })());
}

// ---- v131 (Part B Phase 4): optional Season Goal. One target league average; progress from logged non-practice games. Inline edit, no modal.
function seasonGoalCard(P) {
  const card = h('div', { class: 'card sg-card', id: 'seasonGoal' });
  const goal = prefs().seasonGoal;
  const save = v => { setPrefs({ seasonGoal: v }); draw2(); };
  let editing = false;
  const draw2 = () => {
    card.innerHTML = '';
    const g = prefs().seasonGoal;
    if (editing || g == null) {
      if (!editing && g == null) {
        card.append(h('div', { class: 'row between sg-row' }, h('span', { class: 'small muted', text: 'Season goal (optional): a league average to aim for.' }),
          h('button', { class: 'btn ghost sg-btn', id: 'sgSet', type: 'button', onclick: () => { editing = true; draw2(); } }, 'Set a goal')));
        return;
      }
      const inp = h('input', { type: 'number', inputmode: 'numeric', min: C.SEASON_GOAL_MIN, max: C.SEASON_GOAL_MAX, id: 'sgInput', class: 'field sg-input', 'aria-label': 'Season goal league average', value: g != null ? String(g) : '' });
      const err = h('p', { class: 'small sg-err', id: 'sgErr', role: 'status' });
      card.append(h('h2', { class: 'card-title', text: 'Season goal' }),
        h('label', { class: 'fld' }, h('span', { text: `Target league average (${C.SEASON_GOAL_MIN}–${C.SEASON_GOAL_MAX})` }), inp), err,
        h('div', { class: 'btn-grid' }, h('button', { class: 'btn ghost sg-btn', id: 'sgSave', type: 'button', onclick: () => { const v = Math.round(+inp.value); if (!inp.value.trim() || !Number.isFinite(v) || v < C.SEASON_GOAL_MIN || v > C.SEASON_GOAL_MAX) { err.textContent = `Enter an average from ${C.SEASON_GOAL_MIN} to ${C.SEASON_GOAL_MAX}.`; return; } editing = false; save(v); } }, 'Save goal'),
          h('button', { class: 'btn ghost sg-btn', id: 'sgCancel', type: 'button', onclick: () => { editing = false; draw2(); } }, 'Cancel')));
      setTimeout(() => inp.focus(), 0);
      return;
    }
    const r = C.seasonGoalProgress(P, g);
    card.append(h('h2', { class: 'card-title', text: 'Season goal' }),
      h('p', { class: 'sg-text', id: 'sgText', text: r ? r.text : 'Season goal not set.' }),
      h('div', { class: 'btn-grid' }, h('button', { class: 'btn ghost sg-btn', id: 'sgEdit', type: 'button', onclick: () => { editing = true; draw2(); } }, 'Edit goal'),
        h('button', { class: 'btn ghost sg-btn', id: 'sgClear', type: 'button', onclick: () => { setPrefs({ seasonGoal: null }); draw2(); toast('Season goal cleared.'); } }, 'Clear goal')));
  };
  void goal; draw2();
  return card;
}

// ---- v136 (Owner Brief #3): Leave Analytics section on My Bowler Card.
// Most Wanted on top, 10-pin shaded diagram (tap a pin for its numbers), one tap deeper: cuts, full sortable table,
// single-pin summary, splits, and top-3 season-half trend. Minimum display sample = 3 everywhere; zero fake/sample data.
const DECK_ROWS = [[7, 8, 9, 10], [4, 5, 6], [2, 3], [1]];
const fmtPct = v => (v == null ? '\u2014' : `${v}%`);
const fmtHalf = x => (!x.n ? '\u2014' : x.pct != null ? `${x.pct}% (${x.made}/${x.n})` : `${x.made}/${x.n}`);
const fmtDelta = d => (d == null ? '\u2014' : `${d > 0 ? '+' : d < 0 ? '\u2212' : ''}${Math.abs(d)} pts`);
function leavesSection(P) {
  const sec = h('section', { class: 'card bc-leaves', id: 'bcLeaves', 'aria-labelledby': 'bcLeavesH' });
  const nameOf = id => ballName(P, id) || id;
  const initSeason = C.leaveAnalytics(P, { scope: 'season', nameOf });
  const state = { scope: !initSeason.total && initSeason.totalCareerLeaves ? 'career' : 'season', ball: 'all', center: 'all', league: 'all', sort: 'most', pin: null, deepOpen: false };

  function render() {
    sec.innerHTML = '';
    const L = C.leaveAnalytics(P, { scope: state.scope, ball: state.ball, center: state.center, league: state.league, nameOf });
    sec.append(h('div', { class: 'lv-hd' },
      h('h2', { class: 'card-title', id: 'bcLeavesH', text: 'Leaves' }),
      L.totalCareerLeaves ? h('div', { class: 'lv-scope', role: 'group', 'aria-label': 'Leave timeframe' },
        h('button', { type: 'button', class: 'btn sm ghost lv-seg', id: 'lvScopeSeason', 'aria-pressed': String(state.scope === 'season'), onclick: () => { state.scope = 'season'; render(); } }, 'This season'),
        h('button', { type: 'button', class: 'btn sm ghost lv-seg', id: 'lvScopeCareer', 'aria-pressed': String(state.scope === 'career'), onclick: () => { state.scope = 'career'; render(); } }, 'Career')) : null));

    if (!L.totalCareerLeaves) {
      sec.append(h('p', { class: 'muted small lv-empty', id: 'bcLeavesEmpty', text: 'Finish a game with pin leaves in Tonight to see your most-left pins, spare percentages, and splits.' }));
      return;
    }

    // Most Wanted callout on top
    const mw = L.mostWanted;
    if (mw) {
      const mwStat = mw.pct != null ? `${mw.pct}% (${mw.made} of ${mw.n})` : `${mw.made} of ${mw.n} (count only until ${C.LEAVE_MIN_SAMPLE}+)`;
      sec.append(h('div', { class: 'lv-mw', id: 'bcMostWanted' },
        h('span', { class: 'lv-mw-eyebrow', text: 'Most Wanted' }),
        h('strong', { class: 'lv-mw-name', text: C.leavePinLabel(mw.leave) }),
        h('span', { class: 'lv-mw-stat', text: mwStat })));
    } else {
      sec.append(h('p', { class: 'muted small lv-empty', id: 'bcLeavesCutEmpty', text: 'No leaves in this cut yet. Switch to Career or clear a filter below.' }));
    }

    // 10-pin shaded diagram (4-3-2-1 triangle, zero inline styles, >=44px tap targets)
    const deck = h('div', { class: 'lv-deck', id: 'bcPinDeck', role: 'group', 'aria-label': 'Ten-pin leave frequency diagram' });
    for (const row of DECK_ROWS) {
      deck.append(h('div', { class: 'lv-row' }, ...row.map(num => {
        const info = L.pins[num - 1];
        const sel = state.pin === num;
        return h('button', {
          type: 'button',
          class: `lv-pin lv-h${info.heat}`,
          'data-lv-pin': String(num),
          'aria-pressed': String(sel),
          'aria-label': `Pin ${num}: left standing ${info.standingN} ${info.standingN === 1 ? 'time' : 'times'}`,
          onclick: () => { state.pin = sel ? null : num; render(); }
        }, String(num));
      })));
    }
    sec.append(deck);

    // Inline readout for tapped pin
    const pInfo = state.pin ? L.pins[state.pin - 1] : null;
    if (pInfo) {
      const sTxt = !pInfo.singleN ? 'Not left alone in this cut'
        : pInfo.singlePct != null ? `Single-pin: ${pInfo.singleMade} of ${pInfo.singleN} (${pInfo.singlePct}%)`
        : `Single-pin: ${pInfo.singleMade} of ${pInfo.singleN} (need ${C.LEAVE_MIN_SAMPLE}+ for %)`;
      const aTxt = !pInfo.standingN ? 'Not left standing in any leave.'
        : pInfo.inLeavePct != null ? `Left standing ${pInfo.standingN} ${pInfo.standingN === 1 ? 'time' : 'times'} total · ${pInfo.inLeaveMade} of ${pInfo.inLeaveN} converted (${pInfo.inLeavePct}%)`
        : `Left standing ${pInfo.standingN} ${pInfo.standingN === 1 ? 'time' : 'times'} total · ${pInfo.inLeaveMade} of ${pInfo.inLeaveN} converted`;
      sec.append(h('div', { class: 'lv-detail', id: 'bcPinDetail', role: 'status' },
        h('b', { text: `${pInfo.pin}-pin` }),
        h('p', { class: 'small', text: sTxt }),
        h('p', { class: 'small muted', text: aTxt })));
    } else {
      sec.append(h('p', { class: 'muted small lv-hint', text: 'Tap any pin for its numbers. Darker shading = left standing more often.' }));
    }

    // One tap deeper: cuts, full sortable per-leave table, single-pin summary, splits, and top-3 season trend
    const deep = h('details', { class: 'bc-more lv-deep', id: 'bcLeavesDeep' },
      h('summary', { text: `Full leave table, cuts, splits & trends (${L.rows.length})` }));
    if (state.deepOpen) deep.open = true;
    deep.ontoggle = () => { state.deepOpen = deep.open; };

    // Cuts bar: Ball, Centre, League
    const mkSel = (id, label, val, opts, allTxt, onCh) => h('label', { class: 'lv-cut' },
      h('span', { class: 'small muted', text: label }),
      h('select', { id, 'aria-label': label, onchange: e => { onCh(e.target.value); render(); } },
        h('option', { value: 'all', selected: val === 'all' ? '' : null, text: allTxt }),
        ...opts.map(o => h('option', { value: o.id, selected: val === o.id ? '' : null, text: o.name }))));
    deep.append(h('div', { class: 'lv-cuts', id: 'bcLeaveCuts' },
      mkSel('lvCutBall', 'Ball', state.ball, L.options.balls, 'All balls', v => { state.ball = v; }),
      mkSel('lvCutCenter', 'Centre', state.center, L.options.centers, 'All centres', v => { state.center = v; }),
      mkSel('lvCutLeague', 'League', state.league, L.options.leagues, 'All leagues', v => { state.league = v; })));

    // Sortable per-leave table
    const sorted = C.sortLeaveRows(L.rows, state.sort);
    const sortBtns = [['most', 'Most left'], ['low', 'Lowest %'], ['high', 'Highest %'], ['pins', 'Pins']];
    deep.append(h('h3', { class: 'section-title', text: 'Per-leave table' }),
      h('div', { class: 'lv-sort', role: 'group', 'aria-label': 'Sort leave table' },
        ...sortBtns.map(([k, lbl]) => h('button', { type: 'button', class: 'btn sm ghost lv-seg', 'data-lv-sort': k, 'aria-pressed': String(state.sort === k), onclick: () => { state.sort = k; render(); } }, lbl))));
    if (sorted.length) {
      deep.append(h('table', { class: 'bc-tbl lv-tbl', id: 'lvTable' },
        h('thead', {}, h('tr', {}, h('th', { text: 'Leave' }), h('th', { text: 'Left' }), h('th', { text: 'Made' }), h('th', { text: 'Conv %' }))),
        h('tbody', {}, ...sorted.map(r => h('tr', { 'data-leave': r.leave },
          h('th', { text: C.leavePinLabel(r.leave) + (r.split ? ' (S)' : '') }),
          h('td', { text: String(r.n) }),
          h('td', { text: String(r.made) }),
          h('td', { text: fmtPct(r.pct) }))))),
        h('p', { class: 'muted small', text: `Percentages show at ${C.LEAVE_MIN_SAMPLE}+ leaves; below ${C.LEAVE_MIN_SAMPLE} shows count only.` }));
    } else {
      deep.append(h('p', { class: 'muted small', text: 'No leaves match the selected cut.' }));
    }

    // Single-pin summary
    deep.append(h('h3', { class: 'section-title', text: 'Single-pin summary' }));
    if (L.singlePins.length) {
      deep.append(h('table', { class: 'bc-tbl lv-tbl', id: 'lvSingle' },
        h('thead', {}, h('tr', {}, h('th', { text: 'Pin' }), h('th', { text: 'Left' }), h('th', { text: 'Made' }), h('th', { text: 'Conv %' }))),
        h('tbody', {}, ...L.singlePins.map(p => h('tr', { 'data-pin-row': String(p.pin) },
          h('th', { text: `${p.pin}-pin` }),
          h('td', { text: String(p.singleN) }),
          h('td', { text: String(p.singleMade) }),
          h('td', { text: fmtPct(p.singlePct) }))))));
    } else {
      deep.append(h('p', { class: 'muted small', text: 'No single-pin leaves in this cut.' }));
    }

    // Splits section (season/cut aggregate + by type)
    deep.append(h('h3', { class: 'section-title', text: `Splits (${state.scope === 'season' ? L.season.label : 'career'})` }));
    if (L.splits.n) {
      const spSum = L.splits.pct != null ? `${L.splits.made} of ${L.splits.n} converted (${L.splits.pct}%)` : `${L.splits.made} of ${L.splits.n} converted (need ${C.LEAVE_MIN_SAMPLE}+ for %)`;
      deep.append(h('p', { class: 'small', id: 'lvSplitsSum', text: spSum }),
        h('table', { class: 'bc-tbl lv-tbl', id: 'lvSplits' },
          h('thead', {}, h('tr', {}, h('th', { text: 'Split' }), h('th', { text: 'Left' }), h('th', { text: 'Made' }), h('th', { text: 'Conv %' }))),
          h('tbody', {}, ...L.splits.rows.map(r => h('tr', { 'data-split': r.leave },
            h('th', { text: r.leave }),
            h('td', { text: String(r.n) }),
            h('td', { text: String(r.made) }),
            h('td', { text: fmtPct(r.pct) }))))));
    } else {
      deep.append(h('p', { class: 'muted small', id: 'lvSplitsSum', text: 'No splits recorded in this cut.' }));
    }

    // Top-3 leaves trend: first half vs second half of season
    deep.append(h('h3', { class: 'section-title', text: `Top-3 leaves trend (${L.season.label})` }));
    if (L.trend.rows.length) {
      deep.append(h('table', { class: 'bc-tbl lv-tbl', id: 'lvTrend' },
        h('thead', {}, h('tr', {}, h('th', { text: 'Leave' }), h('th', { text: '1st half' }), h('th', { text: '2nd half' }), h('th', { text: 'Change' }))),
        h('tbody', {}, ...L.trend.rows.map(r => h('tr', { 'data-trend': r.leave },
          h('th', { text: C.leavePinLabel(r.leave) }),
          h('td', { text: fmtHalf(r.first) }),
          h('td', { text: fmtHalf(r.second) }),
          h('td', { text: fmtDelta(r.delta) }))))));
    } else {
      deep.append(h('p', { class: 'muted small', id: 'lvTrendEmpty', text: 'Log at least 2 games this season to compare first half vs second half.' }));
    }

    sec.append(deep);
  }
  render();
  return sec;
}
