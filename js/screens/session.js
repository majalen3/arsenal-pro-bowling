// Session results (BC): after a session, what changed and what to work on. One headline, ≤2 supporting stats, one
// next focus; games, comparison, LaneTrax detail and import notes sit behind "Details". Pure numbers from js/cc/card.js.
import { h, icon, toast, emptyState, sheet, APP_NAME } from '../ui.js';
import { go, back } from '../router.js';
import { ready, proj, add } from '../hub.js';
import { on, prefs, setPrefs, profile } from '../store.js';
import { catOf } from '../cc/cats.js';
import * as C from '../cc/card.js';
import * as WK from '../cc/wake.js';
import { isExampleSession } from '../data/seed.js';
import { fixState, fixPanel } from './fixgame.js';
import * as CM from '../cc/center.js';
import * as DR from '../cc/drill.js';
import { helpDot, withHelp } from './help.js';
import { gameTotalButton } from './gametotal.js';
import * as CO from '../cc/corner.js';
import { cornerBlock } from './corner.js';
import { hand } from '../cc/hand.js';
import * as NS from '../cc/nightsheet.js';
export const ballName = (P, id) => { const o = id && P.owned && P.owned[id]; return o ? (o.name || (catOf(o.catalogId) || {}).name || 'Ball') : id ? ((catOf(id) || {}).name || id) : null; };
const fmtDate = d => { if (!d) return 'Undated'; const t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); };
export const backBar = (title, fallback) => h('header', { class: 'appbar' }, h('button', { class: 'icon-btn', 'aria-label': 'Back', html: icon('back'), onclick: () => back(fallback) }), h('h1', { class: 'title', text: title }));
const sign = (d, u) => { const r = Math.round(d); return (r > 0 ? '+' : r < 0 ? '\u2212' : '\u00b1') + Math.abs(r) + (u === '%' ? ' pts' : ''); };   // C2: whole numbers
export function marksRow(g) {
  return h('ol', { class: 'bc-frames', 'aria-label': `Game ${g.game} frames` }, ...g.frames.map(f => h('li', {}, h('span', { class: 'bc-m', text: f.marks.join(' ') || '\u00a0' }), h('span', { class: 'bc-c', text: f.cum != null ? String(f.cum) : '' }))));
}

export function seriesSheet(P, id) {
  const nameOf = bid => ballName(P, bid) || '';
  const leagueCfg = (P.sessions[id] || {}).event === 'league' ? (prefs().league || {}) : null;
  return NS.seriesOf(P, id, { nameOf, leagueCfg });
}
export function downloadSeries(sheet) {
  if (!sheet) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + NS.seriesCSV(sheet)], { type: 'text/csv' }));
  a.download = NS.fileStem(sheet) + '.csv'; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
export function printSeries(sheet) {
  if (!sheet) return;
  const w = window.open('', '_blank');
  if (!w) { toast('Allow pop-ups to print the series sheet.'); return; }
  w.document.open(); w.document.write(NS.printHTML(sheet, { title: APP_NAME })); w.document.close(); w.focus();
  setTimeout(() => { try { w.print(); } catch (e) {} }, 250);
}
export function openAdjSheet(sid, { game = null, frame = null, onSaved = null } = {}) {
  const P = proj(), s = C.sessionsOf(P).find(x => x.id === sid);
  const games = s ? [...new Set([...s.games.map(g => g.game), ...s.scores.map(x => x.game)].filter(n => n != null))].sort((a, b) => a - b) : [];
  let gSel = game, fSel = frame;
  const text = h('textarea', { id: 'adjText', maxlength: String(NS.TEXT_MAX), rows: '3', 'aria-label': 'Adjustment note', placeholder: 'e.g. 2 boards left' });
  const frameSel = () => {
    const sel = h('select', { id: 'adjFrame', 'aria-label': 'Frame (optional)', onchange: e => { fSel = e.target.value ? +e.target.value : null; } },
      h('option', { value: '', selected: fSel == null ? '' : null, text: 'Whole game' }),
      ...Array.from({ length: 10 }, (_, i) => h('option', { value: String(i + 1), selected: fSel === i + 1 ? '' : null, text: 'Frame ' + (i + 1) })));
    return h('label', { class: 'fld', id: 'adjFrameFld', hidden: gSel == null ? '' : null }, h('span', { text: 'Frame' }), sel);
  };
  let frameWrap = frameSel();
  const gameBox = h('label', { class: 'fld' }, h('span', { text: 'Tied to' }), h('select', { id: 'adjGame', 'aria-label': 'Game (optional)', onchange: e => {
    gSel = e.target.value ? +e.target.value : null; if (gSel == null) fSel = null;
    const next = frameSel(); frameWrap.replaceWith(next); frameWrap = next;
  } }, h('option', { value: '', selected: gSel == null ? '' : null, text: 'Whole night' }), ...games.map(n => h('option', { value: String(n), selected: gSel === n ? '' : null, text: 'Game ' + n }))));
  const chips = h('div', { class: 'row gap wrap', id: 'adjChips' }, ...NS.CHIPS.map((c, i) => h('button', { class: 'chip', type: 'button', id: 'adjChip' + i, onclick: () => { text.value = (text.value ? text.value.replace(/\s+$/, '') + ' ' : '') + c; text.focus(); } }, c)));
  const sh = sheet({ title: 'Adjustment note', id: 'adjSheet', body: h('div', { class: 'stack' },
    h('p', { class: 'small muted', text: 'A short note after the game or at the end of the night. Nothing is added during scoring.' }),
    chips, h('label', { class: 'fld' }, h('span', { text: 'Note' }), text), gameBox, frameWrap,
    h('button', { class: 'btn primary block', id: 'adjSave', type: 'button', onclick: () => {
      const v = text.value.trim(); if (!v) { toast('Write a short note first.'); return; }
      const saved = NS.upsertNote(NS.loadNotes(), { sessionId: sid, game: gSel, frame: gSel ? fSel : null, text: v, ts: Date.now() }); setPrefs({ adjNotes: saved });
      sh.close(); toast('Note saved.'); if (onSaved) onSaved();
    } }, 'Save note')) });
  return sh;
}

export async function render({ params, query }) {
  await ready();
  const { comparePredMeas, predMeasPanel } = await import('../cc/predmeas.js');
  const id = params[0], el = h('section', { class: 'screen bc' }), body = h('div', { class: 'stack' });
  el.append(backBar('Session', '#/results'), body);
  const fx = fixState();   // sim2 #4: fix a frame of any game on this night
  // IA P2: Results > "Fix a frame" (?fix=1) opens straight on the frame picker of the night's last scored game.
  let fixFirst = !!(query && query.get('fix'));
  if (fixFirst) { const P0 = proj(), s0 = P0 && C.sessionsOf(P0, { includeExample: true }).find(x => x.id === id), g0 = s0 && [...s0.games].reverse().find(g => g.throws && g.throws.length);
    if (g0) { Object.assign(fx, { game: g0.game, pick: g0.game, f: null, throws: [] }); fx.leave && fx.leave.clear(); fx.foul = false; } else fixFirst = false; }
  function draw() {
    const P = proj(), list = C.sessionsOf(P, { includeExample: true }), s = list.find(x => x.id === id); body.innerHTML = '';
    if (!s) { body.append(emptyState('Session not found', 'It may have been undone. Your nights are listed in the Log book.', { label: 'Open the Log book', run: () => go('#/results') })); return; }
    const r = C.recapOf(s.example ? [s] : list.filter(x => !x.example), id, { myAvg: !s.example && (P.sessions[id] || {}).event === 'league' ? (prefs().league || {}).myAvg : null }), st = s.stats;   // sim2 #8, same as Tonight's recap
    body.append(h('p', { class: 'bc-sub muted', id: 'sessWhen', text: `${fmtDate(s.date)} \u00b7 ${s.source}${s.ballId ? ' \u00b7 ' + ballName(P, s.ballId) : ''}` }, s.example ? h('span', { class: 'pill ex-badge', 'data-example': '', text: 'Example' }) : null),
      h('div', { class: 'card bc-head', id: 'sessRecap' }, h('p', { class: 'bc-headline', id: 'sessHead', text: r.head }),
        r.support.length ? h('dl', { class: 'bc-figs' }, ...r.support.map(x => h('div', { class: 'bc-fig', 'data-k': x.k }, h('dt', { text: x.label }), h('dd', { text: x.text })))) : null,
        (() => { const gr = DR.goalResult(P, id, (P.sessions[id] || {}).goal); return gr ? h('p', { class: 'small', id: 'sessGoal', text: 'Your goal: ' + gr.text }) : null; })(),
        r.focus ? h('p', { class: 'bc-focus', id: 'sessFocus', text: r.focus.text }) : null,
        r.focus ? (() => { const fc = prefs().focus, set = !!(fc && fc.from === id && fc.text === r.focus.text);
          return h('button', { class: 'btn ghost block', id: 'sessSetFocus', 'aria-pressed': String(set), onclick: () => { setPrefs({ focus: set ? null : { text: r.focus.text, from: id, ts: Date.now() } }); toast(set ? 'Focus cleared.' : 'Saved. It shows on Strike line next time.'); draw(); } }, set ? 'Next-time focus saved \u2713' : 'Make this my next focus'); })() : null,
        // Item 3: corner pin left alone (flat/ring 10, flat/ring 7 for LH), only with enough first balls; counts from frames.
        cornerBlock('sessCorner', CO.cornerInsight(CO.cornerLeaves(s.games, hand()), { scope: 'night', hand: hand() }))));
    const rubyCmp = comparePredMeas({ P, profile: profile(), sessionId: id });
    if (!rubyCmp.empty) body.append(predMeasPanel(rubyCmp, { scope: 'this session' }));
    // v148: Full Session Stats (bowling + physical), opened from Activity, trend bars, Log book and Night recap.
    const FS = C.sessionBowlingStats(P, id);
    if (FS) {
      const pctTxt = (v, made, n) => n ? `${Math.round(v)}% (${made} of ${n})` : 'No chances';
      const nm = bid => bid ? (ballName(P, bid) || 'Ball') : 'House ball / not set';
      const kv = h('dl', { class: 'kv', id: 'sessFullBowling' },
        h('dt', { text: 'Series total' }), h('dd', { id: 'sessSeriesTotal', text: FS.series != null ? String(FS.series) + (FS.games.length > 1 ? ` (${FS.games.length} games)` : '') : 'Not finished' }),
        h('dt', { text: 'Strikes' }), h('dd', { text: pctTxt(FS.strikePct, FS.strikes, FS.first) }),
        h('dt', { text: 'Spares' }), h('dd', { text: pctTxt(FS.sparePct, FS.spareMade, FS.spareChances) }),
        h('dt', { text: 'Single-pin spares' }), h('dd', { text: pctTxt(FS.singlePct, FS.singleMade, FS.single) }),
        h('dt', { text: 'Split conversion' }), h('dd', { id: 'sessSplits', text: FS.splits.n ? `${FS.splits.made} of ${FS.splits.n}` : 'No splits left' }));
      const card = h('div', { class: 'card', id: 'sessFullStats' }, h('h2', { class: 'card-title', text: 'Full session stats' }), kv);
      if (FS.leaves.length) card.append(h('h3', { class: 'section-title', text: 'Leave breakdown' }), h('table', { class: 'bc-tbl', id: 'sessFullLeaves' },
        h('thead', {}, h('tr', {}, h('th', { text: 'Leave' }), h('th', { text: 'Made' }))),
        h('tbody', {}, ...FS.leaves.map(l => h('tr', {}, h('th', { text: C.leavePinLabel(l.leave) }), h('td', { text: `${l.made} of ${l.n}` }))))));
      if (FS.byBall.length) card.append(h('h3', { class: 'section-title', text: 'By ball' }), h('table', { class: 'bc-tbl', id: 'sessFullByBall' },
        h('thead', {}, h('tr', {}, h('th', { text: 'Ball' }), h('th', { text: 'Shots' }), h('th', { text: 'Avg' }), h('th', { text: 'Strikes' }), h('th', { text: 'Leaves' }))),
        h('tbody', {}, ...FS.byBall.map(b => h('tr', {}, h('th', { text: nm(b.ballId) }), h('td', { text: String(b.shots) }), h('td', { text: b.avg != null ? String(b.avg) : 'Not set' }),
          h('td', { text: b.first ? `${b.strikes} of ${b.first}` : 'None' }), h('td', { text: b.leaves ? `${b.leavesMade} of ${b.leaves}` : 'None' }))))));
      if (!s.example && WK.isFitnessOn(prefs())) {
        const act = C.sessionActivitySummary(P, id);
        const lb = C.poundsLifted(P, id);
        const phys = h('dl', { class: 'kv', id: 'sessFullPhysical' },
          h('dt', { text: 'Deliveries' }), h('dd', { text: act ? String(act.deliveries) + (act.deliveriesEstimated ? ' (est.)' : '') : 'None' }),
          h('dt', { text: 'Lb lifted' }), h('dd', { id: 'sessLbLifted', text: lb.pounds != null ? lb.pounds.toLocaleString() : 'Not counted' }),
          h('dt', { text: 'Active time' }), h('dd', { text: act ? `~${act.minutes} min` : 'None' }),
          h('dt', { text: 'Calories' }), h('dd', { id: 'sessKcal', text: act ? `~${act.estKcal} kcal (estimate)` : 'None' }),
          h('dt', { text: 'Warm-up' }), h('dd', { id: 'sessWarmupState', text: act && act.warmupDone ? 'Warmed up' : 'No warm-up logged' }),
          h('dt', { text: 'Sore-spot check' }), h('dd', { id: 'sessSoreState', text: act && act.soreSpot ? act.soreSpot.label : 'Not checked in' }));
        card.append(h('h3', { class: 'section-title', text: 'Physical & health' }), phys);
        if (lb.note) card.append(h('p', { class: 'small muted', id: 'sessLbNote', text: lb.note }));
        const pNow = prefs();
        if (act && WK.liveStripEligible(pNow)) {
          const tw = WK.sessionTimeWindow(P, id, act.minutes);
          if (tw) WK.readHealthWindow(tw.startIso, tw.endIso, pNow).then(hk => {
            if (!phys.isConnected || !hk || hk.status !== 'ok') return;
            if (hk.calories != null && hk.calories > 0) { const k = card.querySelector('#sessKcal'); if (k) k.textContent = `${Math.round(hk.calories)} kcal (Apple Watch)`; }
            if (hk.steps != null && hk.steps > 0) phys.append(h('dt', { text: 'Steps' }), h('dd', { id: 'sessFullSteps', text: `${Math.round(hk.steps).toLocaleString()} (Apple Health)` }));
            if (hk.heartRateAvg != null || hk.heartRatePeak != null) phys.append(h('dt', { text: 'Heart rate' }), h('dd', { id: 'sessFullHr', text: [hk.heartRateAvg != null ? `${Math.round(hk.heartRateAvg)} bpm avg` : null, hk.heartRatePeak != null ? `${Math.round(hk.heartRatePeak)} peak` : null].filter(Boolean).join(' · ') + ' (Apple Health)' }));
          }).catch(() => {});
        } else if (act && act.manualSteps) phys.append(h('dt', { text: 'Steps' }), h('dd', { text: `${act.manualSteps.toLocaleString()} (logged by you)` }));
      }
      const acts = h('div', { class: 'btn-grid', id: 'sessFullActions' });
      if (!s.example) acts.append(h('button', { class: 'btn ghost', id: 'sessSharePng', type: 'button', onclick: async () => { try { const ND = await import('../cc/nightdone.js'); const res = await ND.shareNightPng(proj(), id); if (res === 'empty') toast('Finish a game to share this night.'); } catch (e) { toast('Could not draw the card.', { kind: 'bad' }); } } }, 'Share night recap PNG'));
      acts.append(h('button', { class: 'btn ghost', id: 'sessFullCsv', type: 'button', onclick: () => { const m = seriesSheet(P, id); if (!m) return; downloadSeries(m); toast('Session CSV saved.'); } }, 'Export session CSV'));
      card.append(acts);
      body.append(card);
    }
    if (s.games.length || s.scores.length) body.append(h('div', { class: 'card', id: 'sessGames' }, withHelp(h('h2', { class: 'card-title', text: s.games.length + s.scores.length === 1 ? 'Game' : `Games \u00b7 ${st.series != null ? st.series + ' series' : ''}` }), 'sc-average', 'Series and average'),
      ...s.games.map(g => h('div', { class: 'bc-game' }, h('div', { class: 'row between' }, h('b', { text: `Game ${g.game}` }), h('span', { class: 'bc-score', text: g.score != null ? String(g.score) + (g.complete ? '' : ' (in progress)') : '\u2014' })), marksRow(g), fixPanel(id, g, fx, draw))),
      ...s.scores.map(x => h('div', { class: 'row between bc-game' }, h('b', { text: `Game ${x.game || ''}` }), h('span', { class: 'bc-score', text: String(x.score) })))));
    // Item 2: a game total (score only) is one tap from the night view.
    body.append(gameTotalButton('sessAddTotal', { sessionId: id, onDone: () => draw() }));
    // Details: everything that passes usability but only sometimes changes a decision.
    const det = h('details', { class: 'card bc-more', id: 'sessDetails' }, h('summary', { text: 'Details' }));
    const T = st.throws;
    // Game by game (sim bug 7): score, ball(s), moves, with the sample size of each line.
    if (r.perGame.length) det.append(h('h3', { class: 'section-title', text: 'Game by game' }), h('ul', { class: 'plain small', id: 'sessPerGame' },
      ...r.perGame.map(x => h('li', { text: `Game ${x.game}: ${x.score != null ? x.score : 'not finished'} \u00b7 ${x.balls.map(b => ballName(P, b)).join(', ') || 'ball not set'} \u00b7 ${x.moves} ${x.moves === 1 ? 'move' : 'moves'} \u00b7 ${x.throws} balls thrown` }))));
    if (r.cmp.length) det.append(h('h3', { class: 'section-title', text: 'Compared with' }), h('table', { class: 'bc-tbl', id: 'sessCmp' },
      h('thead', {}, h('tr', {}, h('th', { text: '' }), h('th', { text: 'This night' }), h('th', { text: 'Last' }), h('th', { text: 'Your avg' }))),
      h('tbody', {}, ...r.cmp.map(x => h('tr', { 'data-k': x.k, 'data-small': x.small ? '' : null }, h('th', { text: x.label }),
        // C2: on a small sample the row shows the count ("2 of 2") and no change; rates and changes show from C.MIN_SHOTS chances.
        h('td', { text: x.small && x.count ? `${x.count.made} of ${x.count.n}` : (x.unit === '%' ? Math.round(x.v) : x.v) + (x.unit || '') }), h('td', { text: !x.small && x.dPrev != null ? sign(x.dPrev, x.unit) : '\u2014' }), h('td', { text: !x.small && x.dMean != null ? sign(x.dMean, x.unit) : '\u2014' }))))),
      r.cmp.some(x => x.small) ? h('p', { class: 'muted small', id: 'sessCmpNote', text: `Counts until there are ${C.MIN_SHOTS} chances; then rates and changes.` }) : '');
    if (T) det.append(h('h3', { class: 'section-title', text: 'Strikes, spares, opens' }), h('dl', { class: 'kv', id: 'sessSSO' },
      h('dt', { text: 'Strikes' }), h('dd', { text: `${T.strikes} of ${T.first} first balls` }),
      h('dt', { text: 'Single-pin spares' }), h('dd', { text: T.single ? `${T.singleMade} of ${T.single}` : '\u2014' }),
      h('dt', { text: 'Multi-pin spares' }), h('dd', { text: T.multi ? `${T.multiMade} of ${T.multi}` : '\u2014' }),
      h('dt', { text: 'Open frames' }), h('dd', { text: `${T.opens} of ${T.frames}` }),
      null));
    // Scoring fix 3: the same games by ball and by leave (sample size on every row; no ranking words).
    const BB = s.games.length ? C.byBall(s.games) : [];
    if (BB.length) det.append(h('h3', { class: 'section-title', text: 'By ball' }), h('table', { class: 'bc-tbl', id: 'sessByBall' },
      h('thead', {}, h('tr', {}, h('th', { text: 'Ball' }), h('th', { text: 'Strikes' }), h('th', { text: 'Spares' }))),
      h('tbody', {}, ...BB.map(x => h('tr', {}, h('th', { text: x.ballId ? ballName(P, x.ballId) : 'Not set' }), h('td', { text: x.first ? `${x.strikes} of ${x.first}` : '\u2014' }), h('td', { text: x.spare ? `${x.spareMade} of ${x.spare}` : '\u2014' }))))));
    if (T && T.leaves.length) det.append(h('h3', { class: 'section-title', text: 'By leave' }), h('table', { class: 'bc-tbl', id: 'sessByLeave' },
      h('thead', {}, h('tr', {}, h('th', { text: 'Leave' }), h('th', { text: 'Made' }))),
      h('tbody', {}, ...T.leaves.map(l => h('tr', {}, h('th', { text: l.leave }), h('td', { text: `${l.made} of ${l.n}` }))))));
    if (st.ltx) {
      const L = st.ltx, sm = L.summary || {};
      det.append(h('h3', { class: 'section-title', text: 'LaneTrax report' }), h('dl', { class: 'kv', id: 'sessLtx' },
        h('dt', { text: 'Shots' }), h('dd', { text: String(L.shots) }),
        h('dt', { text: 'Strikes' }), h('dd', { text: `${L.strikes} of ${L.first} (${L.strikePct}%)` }),
        h('dt', { text: 'Spares made' }), h('dd', { text: `${L.spareMade} of ${L.spare} (${L.sparePct}%)` }),
        L.rev != null ? h('dt', { text: 'Rev rate' }) : null, L.rev != null ? h('dd', { text: `${Math.round(L.rev)} rpm \u00b7 Level ${L.levels.revRate}` }) : null,
        L.impactSpeed != null ? h('dt', { text: 'Impact speed' }) : null, L.impactSpeed != null ? h('dd', { text: `${L.impactSpeed} mph \u00b7 Level ${L.levels.impactSpeed}` }) : null,
        L.arrows != null ? h('dt', { text: 'Arrows' }) : null, L.arrows != null ? h('dd', { text: `${L.arrows} boards off \u00b7 Level ${L.levels.arrowsDifference}` }) : null,
        sm.breakpointBoard ? h('dt', { text: 'Breakpoint' }) : null, sm.breakpointBoard ? h('dd', { text: `board ${sm.breakpointBoard.mean} at ${sm.breakpointDistance ? sm.breakpointDistance.mean + ' ft' : '?'}` }) : null,
        sm.impactAngle ? h('dt', { text: 'Entry angle' }) : null, sm.impactAngle ? h('dd', { text: `${sm.impactAngle.mean}\u00b0 (measured by LaneTrax)` }) : null),
        h('p', { class: 'muted small', text: 'Levels 1\u20135 are LaneTrax\u2019s own scale (docs.lanetrax.app).' }));
      for (const dd of det.querySelectorAll('#sessLtx dd')) dd.append(h('span', { class:'prov', 'data-prov':'device', text:'measured' }));
      // Tag this report to a ball so it feeds the Bag Advisor.
      const owned = Object.values(P.owned || {}).filter(o => o.status !== 'retired');
      const sel = h('select', { id: 'sessBall', 'aria-label': 'Ball used in this session' }, h('option', { value: '', text: 'Not set' }), ...owned.map(o => h('option', { value: o.id, text: ballName(P, o.id), selected: o.id === s.ballId })));
      sel.onchange = async () => { await add('session.edited', s.id, { fields: { ballId: sel.value || null } }); toast(sel.value ? `Tagged to ${ballName(P, sel.value)}. It now counts in Bag Advisor.` : 'Ball cleared.'); };
      det.append(h('label', { class: 'fld' }, h('span', { text: 'Ball used (feeds Bag Advisor)' }), sel));
      if (L.warnings && L.warnings.length) det.append(h('h3', { class: 'section-title', text: `Import notes (${L.warnings.length})` }), h('ul', { class: 'plain small', id: 'sessWarn' }, ...L.warnings.map(w => h('li', { text: typeof w === 'string' ? w : `${String(w.code || '').replace(/_/g, ' ').toLowerCase()}${w.detail ? ': ' + w.detail : ''}` }))));
    }
    const sheetModel = seriesSheet(P, id);
    const adj = NS.notesFor(id);
    body.append(h('div', { class: 'card', id: 'sessExport' }, h('h2', { class: 'card-title', text: 'Series export' }),
      h('p', { class: 'small muted', text: sheetModel && sheetModel.n ? `${sheetModel.n} game${sheetModel.n === 1 ? '' : 's'}${sheetModel.series != null ? ' \u00b7 series ' + sheetModel.series : ''}${sheetModel.average != null ? ' \u00b7 avg ' + sheetModel.average : ''}${sheetModel.handicap != null ? ' \u00b7 handicap ' + sheetModel.handicap : ''}` : 'Export the scores that are already on this night. Blank fields stay blank.' }),
      h('div', { class: 'btn-grid' }, h('button', { class: 'btn ghost', id: 'sessExportCsv', type: 'button', onclick: () => { if (!sheetModel) return; downloadSeries(sheetModel); toast('Series CSV saved.'); } }, 'Download series (CSV)'),
        h('button', { class: 'btn ghost', id: 'sessPrint', type: 'button', onclick: () => printSeries(sheetModel) }, 'Print series'))));
    body.append(h('div', { class: 'card', id: 'sessAdj' }, h('h2', { class: 'card-title', text: 'Adjustment notes' }),
      adj.length ? h('ul', { class: 'plain stack', id: 'sessAdjList' }, ...adj.map(n => h('li', { class: 'row between', 'data-adj': n.id },
        h('div', {}, h('b', { text: NS.noteLabel(n) }), h('p', { class: 'small', text: n.text })),
        h('button', { class: 'icon-btn', type: 'button', id: 'sessAdjDel-' + n.id, 'aria-label': 'Remove note', html: icon('close'), onclick: () => { const left = NS.dropNote(NS.loadNotes(), n.id); setPrefs({ adjNotes: left }); toast('Note removed'); draw(); } })))) : h('p', { class: 'muted', id: 'sessAdjEmpty', text: 'No notes on this night yet.' }),
      h('button', { class: 'btn ghost block', id: 'sessAddNote', type: 'button', onclick: () => openAdjSheet(id, { onSaved: draw }) }, 'Add an adjustment note')));
    // M3: spare drill tries on this night (practice only; never in a score or average).

    const dr = DR.drillStats((P.sessions[id] || {}).drill);
    if (dr.n) det.append(h('h3', { class: 'section-title', text: 'Spare drill' }), h('ul', { class: 'plain small', id: 'sessDrill' }, ...dr.byLeave.map(x => h('li', { text: `${x.leave.includes('-') ? x.leave : x.leave + ' pin'}: ${x.made} of ${x.n} made` }))));
    // M1: a note for next time at this center (shown on Tonight before the first ball there). Behind Details; plain text.
    const raw = P.sessions[id] || {}, ctr = raw.centerId && P.centers[raw.centerId];
    if (ctr) { const ta = h('input', { id: 'sessCenterNote', maxlength: '140', autocomplete: 'off', placeholder: 'e.g. 3rd arrow hooked early on 15', value: CM.noteOf(P, ctr.id) || '' });
      ta.onchange = async () => { await add('center.edited', ctr.id, { fields: { note: CM.cleanNote(ta.value) } }); toast(`Saved. It shows on Strike line next time at ${ctr.name}.`); };
      det.append(h('label', { class: 'fld' }, h('span', { text: `Note for next time at ${ctr.name}` }), ta)); }
    if (det.children.length > 1) body.append(det);
    if (WK.isFitnessOn(prefs()) && !isExampleSession(P, id)) {
      const act = C.sessionActivitySummary(P, id);
      if (act) {
        const stepIn = h('input', { id: 'fitStepsInput', type: 'number', inputmode: 'numeric', min: '1', max: '100000', placeholder: act.manualSteps ? String(act.manualSteps) : 'Optional steps', 'aria-label': 'Manual steps for this session', value: act.manualSteps ? String(act.manualSteps) : '' });
        const saveSteps = async n => {
          const v = Math.round(+n);
          if (!Number.isFinite(v) || v < 1 || v > 100000) { toast('Enter a step count from 1 to 100,000.', { kind: 'bad' }); return; }
          await add('fitness.stepsLogged', id, { steps: v });
          toast(`${v.toLocaleString()} steps saved for this session.`);
          draw();
        };
        const curSpot = act.soreSpot ? act.soreSpot.spot : null;
        body.append(h('div', { class: 'card fit-card', id: 'sessFitness' },
          h('div', { class: 'row between' },
            h('h2', { class: 'card-title', text: act.label }),
            h('span', { class: 'pill', text: 'Estimate' })),
          (() => {
            const statsP = h('p', { class: 'small', id: 'sessFitStats', text: `~${act.minutes} min est. · ${act.deliveries} deliveries${act.deliveriesEstimated ? ' (est.)' : ''} · ~${act.estKcal} kcal (estimate)${act.warmupDone ? ' · Warm-up done' : ''}` });
            const hkBox = h('div', { class: 'fit-sub', id: 'sessHkBox', hidden: true });
            const pNow = prefs();
            if (WK.isHealthBridgeAvailable(pNow) && WK.healthPrefsOf(pNow).enabled) {
              const tw = WK.sessionTimeWindow(P, id, act.minutes);
              if (tw) WK.readHealthWindow(tw.startIso, tw.endIso, pNow).then(hk => {
                if (!hkBox.isConnected) return;
                const fmt = WK.formatHealthLines(hk, act.estKcal);
                if (fmt.caloriesSource === 'apple_health') statsP.textContent = `~${act.minutes} min est. · ${act.deliveries} deliveries${act.deliveriesEstimated ? ' (est.)' : ''} · ${fmt.caloriesText}${act.warmupDone ? ' · Warm-up done' : ''}`;
                hkBox.innerHTML = '';
                hkBox.hidden = false;
                if (fmt.empty) hkBox.append(h('p', { class: 'small muted', id: 'sessHkEmpty', text: fmt.emptyText }));
                else {
                  if (fmt.stepsText) hkBox.append(h('p', { class: 'small', id: 'sessHkSteps', text: fmt.stepsText }));
                  if (fmt.heartRateText) hkBox.append(h('p', { class: 'small', id: 'sessHkHr', text: fmt.heartRateText }));
                }
                const mBox = document.getElementById('sessManualStepsBox');
                if (mBox) mBox.hidden = !WK.shouldShowManualSteps(hk);
              }).catch(() => {});
            }
            return h('div', {}, statsP, hkBox);
          })(),
          act.manualSteps ? h('p', { class: 'small muted', id: 'sessFitStepsVal', text: `Steps logged by you: ${act.manualSteps.toLocaleString()}` }) : null,
          h('div', { class: 'fit-sub', id: 'sessManualStepsBox' },
            h('span', { class: 'small muted', text: 'Optional 1-tap steps (your count):' }),
            h('div', { class: 'fit-chips' }, ...C.STEP_PRESETS.map(n => h('button', { class: 'btn ghost sm fit-chip', type: 'button', 'data-step-preset': String(n), 'aria-pressed': String(act.manualSteps === n), onclick: () => saveSteps(n) }, n.toLocaleString()))),
            h('div', { class: 'row gap fit-steps-row' }, stepIn, h('button', { class: 'btn ghost', id: 'fitStepsSave', type: 'button', onclick: () => saveSteps(stepIn.value) }, 'Save steps'))),
          h('div', { class: 'fit-sub', id: 'sessSoreSpot' },
            h('span', { class: 'small', text: 'Sore-spot check (feeds next session’s warm-up):' }),
            h('div', { class: 'fit-chips' }, ...C.SORE_SPOTS.map(sp => h('button', { class: 'btn ghost sm fit-chip', type: 'button', 'data-sore': sp.id, 'aria-pressed': String(curSpot === sp.id), onclick: async () => { await add('fitness.soreSpotLogged', id, { spot: sp.id, label: sp.label }); toast(sp.id === 'none' ? 'Logged: felt great.' : `Logged: ${sp.label}. Next session’s warm-up will highlight a gentle cue.`); draw(); } }, sp.label))),
            h('p', { class: 'small muted', id: 'sessSoreNote', text: C.SORE_SPOT_NOTE })),
          h('a', { class: 'btn ghost block', id: 'sessActivityLink', href: '#/activity' }, 'Activity & Apple Health \u203a')));
      }
    }
    body.append(h('a', { class: 'btn ghost block', href: '#/card', id: 'sessToCard' }, 'My Bowler Card'));
  }
  draw();
  if (query && query.get('note') === '1') setTimeout(() => openAdjSheet(id, { onSaved: draw }), 0);
  if (query && query.get('export') === '1') setTimeout(() => { const elx = body.querySelector('#sessExport'); if (elx) elx.scrollIntoView({ block: 'start' }); }, 0);
  if (fixFirst) setTimeout(() => { const b = el.querySelector(`.fix-game[data-game="${fx.game}"]`); if (b) b.scrollIntoView({ block: "center" }); }, 60);
  const off = on('data', () => { if (body.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return; const o = new Set([...body.querySelectorAll('details[open]')].map(d => d.id)); draw(); for (const i of o) { const d = body.querySelector('#' + i); if (d) d.open = true; } });
  return { el, title: 'Session', destroy() { off(); } };
}
