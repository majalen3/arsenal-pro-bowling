import { balls } from '../data.js';
import { allLines, applyLine, deleteLine, restoreLine, lsGet, LS, saveNote, logFinish, on, today, prefs } from '../store.js';
import { h, icon, toast, confirmSheet, emptyState, segmented } from '../ui.js';
import { go } from '../router.js';
import { arrowsBoard } from '../cc/geom.js';
import { PATTERN_LABEL, FINISH_LABEL, fmtBoard } from '../labels.js';
import { FINISHES } from '../engine.js';
import { ready, proj, db } from '../hub.js';
import { isExampleNight, isExampleSession } from '../data/seed.js';   // v135: Example badge helpers (presentation only)
import * as C from '../cc/card.js';
import { helpDot, withHelp } from './help.js';
import { nightDoneCard } from '../cc/nightdone.js';
import { SYNC_LOCAL } from '../cc/protect.js';   // v107 P1-1: one sync statement
import * as NS from '../cc/nightsheet.js';
const st = { tab:null, q:'' };
const seen = { here:new Set(), done:new Set() };   // PRODUCT_SPINE: one share offer per night (cc/nightdone.js)   // first open: Nights if any session exists, else Lines if you saved one
const MISS_LABEL = { left:'Left', right:'Right', high:'High', light:'Light' };
const predMeasEmpty = (scope) => h('div', { class:'card', id:'predMeas' },
  h('h2', { class:'card-title', text:'Predicted vs measured' }),
  h('p', { class:'muted', id:'predMeasEmpty', text:'No imported Ruby sensor shots for ' + scope + '. Import a Ruby CSV to compare what the model predicted with your sensor averages.' }),
  h('a', { class:'btn ghost', href:'#/import?kind=ruby', id:'predMeasImport' }, 'Import Ruby CSV'));

const ago = t => { const s = (Date.now() - t) / 1000; return s < 60 ? 'just now' : s < 3600 ? Math.round(s / 60) + ' min ago' : s < 86400 ? Math.round(s / 3600) + ' h ago' : new Date(t).toLocaleDateString(); };
export async function render({ query } = {}) {
  await ready();
  if (!st.tab) { const P = proj(); st.tab = P && C.sessionsOf(P, { includeExample: true }).length ? 'nights' : allLines().length ? 'lines' : 'nights'; }
  const body = h('div', { class:'stack', id:'sessBody' });
  const seg = segmented('Session view', [['nights', 'Nights'], ['lines', 'Lines'], ['shots', 'Lane taps'], ['notes', 'Notes']], st.tab, v => { st.tab = v; draw(); }, 'wide');
  function lines() {
    const q = h('input', { type:'search', class:'search', placeholder:'Search lines, balls, patterns', 'aria-label':'Search saved lines', value:st.q });
    const list = h('div', { class:'stack', id:'lineList' });
    const fill = () => { const all = allLines(), qq = st.q.trim().toLowerCase(); list.innerHTML = '';
      const res = all.filter(l => { const b = balls.find(x => x.id === l.ballId); return !qq || (l.name + ' ' + (b ? b.name : '') + ' ' + (PATTERN_LABEL[l.pattern] || l.pattern) + ' ' + (l.note || '')).toLowerCase().includes(qq); });
      if (!all.length) { list.append(emptyState('No saved lines yet', `On Strike line, tap the bookmark to save the line you are throwing. It shows up here. ${SYNC_LOCAL}`, { label:'Go to Strike line', run:() => go('#/lane') })); return; }
      if (!res.length) { list.append(h('p', { class:'muted', text:'No lines match.' })); return; }
      res.forEach(l => { const b = balls.find(x => x.id === l.ballId);
        list.append(h('div', { class:'line-card' },
          h('button', { class:'line-row', onclick:() => { applyLine(l); go('#/lane'); toast(`Loaded \u201c${l.name}\u201d`); } }, h('span', { class:'sr-only', text:'Load on lane: ' }),
            h('span', { class:'swatch', style:{ background:b ? b.color : '#888' } }),
            h('span', { class:'line-text' }, h('span', { class:'line-name', text:l.name }), h('span', { class:'line-meta', text:`${b ? b.name : l.ballId} \u00b7 Laydown ${l.release} \u2192 ${fmtBoard(+arrowsBoard(+l.release, +l.aim).toFixed(1))} \u00b7 ${l.speed} mph \u00b7 ${PATTERN_LABEL[l.pattern] || l.pattern}` }), l.note ? h('span', { class:'line-note', text:l.note }) : null),
            h('span', { class:'sync-ic', title:l.synced ? 'Synced' : SYNC_LOCAL, html:icon(l.synced ? 'check' : 'cloudOff') })),
          h('button', { class:'icon-btn', 'aria-label':`Delete ${l.name}`, html:icon('trash'), onclick:async () => {
            if (!await confirmSheet({ title:'Delete this line?', text:`\u201c${l.name}\u201d will be removed from this device and the server.` })) return;
            await deleteLine(l); toast('Line deleted', { action:{ label:'Undo', run:() => { restoreLine(l); toast('Restored'); } } }); } })));
      }); };
    q.oninput = () => { st.q = q.value; fill(); };
    fill(); return [allLines().length ? q : null, list].filter(Boolean);
  }
  function shots() {
    const a = lsGet(LS.shots).slice().reverse();
    if (!a.length) return [emptyState('No shots logged yet', 'On Strike line, tap where your ball went (Left, Right, High, Light). Each tap moves you and is logged here, on this device only.', { label:'Go to Strike line', run:() => go('#/lane') })];
    const counts = {}; a.forEach(s => counts[s.miss] = (counts[s.miss] || 0) + 1);
    return [h('div', { class:'chips' }, ...Object.entries(counts).map(([k, n]) => h('span', { class:'pill', text:`${MISS_LABEL[k] || k} \u00d7${n}` }))),
      h('ol', { class:'shot-list' }, ...a.slice(0, 80).map(s => { const b = balls.find(x => x.id === s.ballId);
        return h('li', {}, h('b', { text:MISS_LABEL[s.miss] || s.miss }), h('span', { text:` \u2192 laydown ${s.before.release}\u2192${s.after.release}, speed ${s.before.speed}\u2192${s.after.speed}` }), h('small', { class:'muted', text:` ${b ? b.name : ''} \u00b7 ${PATTERN_LABEL[s.pattern] || ''} \u00b7 ${ago(s.t)}` })); })),
      h('p', { class:'muted small', text:'Shots stay on this phone only.' })];
  }
  function notes() {
    const surf = lsGet(LS.surface).slice().reverse(), ns = lsGet(LS.notes).slice().reverse();
    const ballSel = h('select', { id:'surfBall', 'aria-label':'Ball' }, ...balls.map(b => h('option', { value:b.id, text:b.name })));
    const finSel = h('select', { id:'surfFin', 'aria-label':'Surface' }, ...FINISHES.map(f => h('option', { value:f, text:FINISH_LABEL[f] })));
    const lane = h('input', { id:'nLane', placeholder:'Center / lanes', 'aria-label':'Center or lanes', autocomplete:'off' }), oil = h('input', { id:'nOil', placeholder:'Oil, e.g. fresh house', 'aria-label':'Oil', autocomplete:'off' }), adj = h('input', { id:'nAdj', placeholder:'What worked', 'aria-label':'Adjustment', autocomplete:'off' });
    return [
      h('div', { class:'card' }, withHelp(h('h2', { class:'card-title', text:'Surface log' }), 'eq-surface', 'Surface log'),
        h('form', { class:'inline-form', onsubmit:e => { e.preventDefault(); logFinish(ballSel.value, finSel.value); toast('Surface logged'); draw(); } }, h('label', { class:'fld' }, h('span', { text:'Ball' }), ballSel), h('label', { class:'fld' }, h('span', { text:'Surface' }), finSel), h('button', { class:'btn primary', type:'submit' }, 'Log today')),
        surf.length ? h('ul', { class:'plain' }, ...surf.slice(0, 20).map(x => { const b = balls.find(y => y.id === x.ballId); return h('li', { text:`${x.date} \u2014 ${b ? b.name : x.ballId}: ${FINISH_LABEL[x.finish] || x.finish}` }); })) : h('p', { class:'muted', text:'Nothing logged yet.' })),
      h('div', { class:'card' }, withHelp(h('h2', { class:'card-title', text:'Pattern notes' }), 'ln-oil', 'Pattern notes'),
        h('form', { class:'stack', onsubmit:e => { e.preventDefault(); if (saveNote(lane.value, oil.value, adj.value)) { toast('Note saved'); draw(); } else toast('Fill in all three fields', { kind:'bad' }); } },
          h('label', { class:'fld' }, h('span', { text:'Center / lanes' }), lane), h('label', { class:'fld' }, h('span', { text:'Oil' }), oil), h('label', { class:'fld' }, h('span', { text:'What worked' }), adj), h('button', { class:'btn primary', type:'submit' }, 'Save note')),
        ns.length ? h('ul', { class:'plain' }, ...ns.slice(0, 30).map(x => h('li', {}, h('b', { text:x.lane }), ` \u00b7 ${x.oil}: ${x.adjustment}`))) : h('p', { class:'muted', text:'No notes yet.' })),
      (adjN => h('div', { class:'card', id:'lbAdjNotes' }, h('h2', { class:'card-title', text:'Adjustment notes' }),
        adjN.length ? h('ul', { class:'plain stack', id:'lbAdjList' }, ...adjN.slice(0, 40).map(n => {
          const ses = (proj().sessions || {})[n.sessionId] || {};
          const when = ses.date || '';
          return h('li', {}, h('a', { href:'#/session/' + encodeURIComponent(n.sessionId), class:'block' },
            h('b', { text:(when ? when + ' \u00b7 ' : '') + NS.noteLabel(n) }), h('div', { class:'small', text:n.text })));
        })) : h('p', { class:'muted', id:'lbAdjEmpty', text:'No adjustment notes yet. Add one from a night recap, or after a game ends.' })))(NS.loadNotes())];
  }
  // Nights (BC): every scored or imported session, newest first. One line each: what you'd check first (average or strikes).
  function nights() {
    const P = proj(), list = P ? C.sessionsOf(P, { includeExample: true }) : [];
    // v73 30-second test: one key stat first (big number), the rest one tap down (docs/CUTS_V73.md).
    const statTile = (k, v, sub) => h('div', { class:'lb-tile', 'data-stat':k }, h('b', { class:'num', text:v }), h('span', { class:'small muted', text:sub }));
    // v91: a real empty state (what lands here, then the one next step) instead of two zero tiles; the sensor card waits below the primary action.
    if (!list.length) return [h('div', { class:'card empty-state', id:'lbStat' }, h('h2', { class:'card-title', text:'No games logged yet' }),
        h('p', { class:'muted', text:'Score a game and every frame, average and night lands here. Nothing is guessed.' }),
        h('a', { class:'btn primary block', id:'lbScore', href:'#/tonight' }, 'Score a game')),
      predMeasEmpty('your log book')];
    const fmt = d => { if (!d) return 'Undated'; const t = new Date(d + 'T12:00:00'); return isNaN(t) ? d : t.toLocaleDateString(undefined, { weekday:'short', month:'short', day:'numeric' }); };
    const line = x => { const s = x.stats; if (s.avg != null) return `${s.games} game${s.games === 1 ? '' : 's'} \u00b7 ${s.avg} avg${s.games > 1 ? ' \u00b7 ' + s.series + ' series' : ''}`;
      if (s.ltx) return `${s.ltx.shots} shot${s.ltx.shots === 1 ? '' : 's'} \u00b7 ${s.ltx.strikes} strike${s.ltx.strikes === 1 ? '' : 's'} \u00b7 ${s.ltx.spareMade}/${s.ltx.spare} spare${s.ltx.spare === 1 ? '' : 's'}`;
      if (x.ruby) return `${x.ruby} Ruby shot${x.ruby === 1 ? '' : 's'} \u00b7 predicted vs measured`;
      const t = s.throws; if (!t) return 'Saved';
      // v112: an in-progress game shows its current running total (last scored frame from scoreGame); pending strike/spare frames stay blank.
      const open = (x.games || []).filter(g => !g.complete && g.throws && g.throws.length), rt = open.map(g => { const c = (g.frames || []).map(f => f.cum).filter(v => v != null); return c.length ? c[c.length - 1] : null; }).filter(v => v != null).pop();
      return `In progress \u00b7 ${t.strikes} strike${t.strikes === 1 ? '' : 's'} on ${t.first} first ball${t.first === 1 ? '' : 's'}${rt != null ? ` \u00b7 ${rt}\u00a0so\u00a0far` : ''}`; };
    // IA P2: Results opens on the last night's recap (same headline as the night view), with Fix a frame one tap away.
    // v141 (Ready Gate Loop 2): real nights ONLY drive the headline, average, game count, and stat tiles.
    // Example nights never appear in Log book stats even when no real games exist yet; they stay badged in #nightList below.
    const isEx = x => !!(x.example || isExampleSession(P, x.id) || isExampleNight(db ? db.events() : [], x.id));
    const realList = list.filter(x => !isEx(x));
    const nightListEl = h('ul', { class:'plain night-list', id:'nightList' }, ...list.map(x => h('li', {}, h('a', { class:'night-row', href:'#/session/' + encodeURIComponent(x.id), 'data-sid':x.id },
      h('span', { class:'line-text' }, h('span', { class:'line-name', text:fmt(x.date) }), h('span', { class:'line-meta', text:line(x) }), isEx(x) ? h('span', { class:'pill ex-badge', 'data-example':'', text:'Example' }) : null),
      h('span', { class:'pill', text:x.source === 'Scored in PinWraith' || x.source === 'Scored on Tonight' ? 'Scored' : x.source })))));
    const rubyCard = list.some(x => x.ruby) ? null : predMeasEmpty('your log book');
    if (!realList.length) {
      return [
        h('div', { class:'card empty-state', id:'lbStat' },
          h('h2', { class:'card-title', text:'No games logged yet' }),
          h('p', { class:'muted', text:'Example nights below are for trying the app and never count toward your stats. Score a game to log your first real night.' }),
          h('a', { class:'btn primary block', id:'lbScore', href:'#/tonight' }, 'Score a game')),
        ...(rubyCard ? [rubyCard] : []),
        nightListEl,
        h('details', { class:'card tn-more', id:'lbMore' },
          h('summary', { text:'More: Bowler Card, Season Wrapped, CSV' }),
          h('div', { class:'btn-grid' }, h('a', { class:'btn ghost', href:'#/card', id:'goCard' }, 'My Bowler Card'), h('a', { class:'btn ghost', href:'#/wrapped', id:'goWrapped2' }, 'Season Wrapped')))
      ];
    }
    const last = realList[0], ls = last.stats || {}, tn = today(), yday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }, isTonight = last.date === tn;
    const stat = h('div', { class:'lb-stat', id:'lbStat' }, statTile('games', String(ls.games || (ls.ltx ? 1 : 0)), (() => { const one = (ls.games || (ls.ltx ? 1 : 0)) === 1, g = one ? 'game' : 'games'; return isTonight ? `${g} tonight` : last.date === yday() ? `${g} last night` : last.date ? `${g} on ${fmt(last.date)}` : `${g} last time`; })()),
      ls.avg != null ? statTile('avg', String(ls.avg), 'average') : ls.ltx ? statTile('strikes', String(ls.ltx.strikes), 'strikes') : statTile('avg', '\u2014', 'average'));
    const r = C.recapOf(realList, last.id, { myAvg: (P.sessions[last.id] || {}).event === 'league' ? (prefs().league || {}).myAvg : null });
    const fixable = last.games.some(g => g.throws && g.throws.length);
    const lastCard = h('div', { class:'card', id:'resLast' }, h('div', { class:'card-h' }, h('h2', { class:'card-title', text:'Latest night' }), h('span', { class:'muted small', id:'resLastWhen', text:fmt(last.date) })),
      h('p', { class:'bc-headline', id:'resLastHead', text:r ? r.head : line(last) }),
      h('div', { class:'btn-grid' }, h('a', { class:'btn primary', id:'resRecap', href:'#/session/' + encodeURIComponent(last.id) }, 'Full recap \u203a'),
        fixable ? h('a', { class:'btn ghost', id:'resFix', href:'#/session/' + encodeURIComponent(last.id) + '?fix=1' }, 'Fix a frame') : null));
    return [stat, ...(rubyCard ? [rubyCard] : []), lastCard,
      nightListEl,
      // GAP (c): every game as a spreadsheet file, made on the phone (toCSV quotes per RFC 4180 and guards formulas).
      h('button', { class:'btn ghost block', id:'gamesCsv', onclick:async () => { const [{ ballName }, { toCSV }] = await Promise.all([import('./session.js'), import('../data/csv.js')]); const rows = C.gamesRows(P, id => ballName(P, id) || id);
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + toCSV(rows)], { type:'text/csv' })); a.download = `pinwraith-games-${today()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
        toast(`Saved ${rows.length - 1} game${rows.length === 2 ? '' : 's'} as CSV`); } }, 'Export games (CSV)')].reduce((acc, x, i, arr) => i === arr.length - 1 ? acc.concat([h('details', { class:'card tn-more', id:'lbMore' }, h('summary', { text:'More: Bowler Card, Season Wrapped, CSV' }), h('div', { class:'btn-grid' }, h('a', { class:'btn ghost', href:'#/card', id:'goCard' }, 'My Bowler Card'), h('a', { class:'btn ghost', href:'#/wrapped', id:'goWrapped2' }, 'Season Wrapped')), x)]) : acc.concat([x]), []);
  }
  const nightId = query && query.get('night');
  if (nightId) st.tab = 'nights';   // End night lands here (PRODUCT_SPINE: the night goes into the Log book)
  function draw() { body.innerHTML = ''; const done = st.tab === 'nights' && nightId ? nightDoneCard(proj(), nightId, seen, draw) : null; if (done) body.append(done); body.append(...(st.tab === 'nights' ? nights() : st.tab === 'lines' ? lines() : st.tab === 'shots' ? shots() : notes())); }
  draw();
  const offs = [on('data', () => st.tab === 'nights' && draw()), on('lines', () => st.tab === 'lines' && draw()), on('alley', () => st.tab === 'notes' && !body.contains(document.activeElement) && draw()), on('prefs', () => st.tab === 'notes' && !body.contains(document.activeElement) && draw())];
  const el = h('section', { class:'screen list-screen' }, h('header', { class:'appbar' }, h('h1', { class:'title' }, 'Log book', helpDot('sc-average', 'Average'))), h('div', { class:'list-tools' }, seg), body);
  return { el, title:'Log book', destroy() { offs.forEach(f => f()); } };
}
