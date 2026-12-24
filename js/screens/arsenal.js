import { balls, CLASSES, rgTxt, diffTxt, coverKind, fitBalls } from '../data.js';
import { S } from '../engine.js';
import { app } from '../store.js';
import { h, icon, toast } from '../ui.js';
import { setBall } from '../ctl.js';
import { go } from '../router.js';
import { owned } from './pickers.js';
import { PATTERN_LABEL } from '../labels.js';
import { ready, proj, add } from '../hub.js';
import { isExampleOwned } from '../data/seed.js';   // v135: Example badge helpers (presentation only)
import * as BE from '../cc/bagedit.js';
import { catOf, isManualOwned } from '../cc/cats.js';
import * as A from '../cc/armory.js';
import * as UX from '../cc/ux.js';
import { helpDot, withHelp } from './help.js';
import * as ST from '../cc/status.js';
const exBadge = () => h('span', { class:'pill ex-badge', 'data-example':'', text:'Example' });
const st = { q:'', f:'all', picked:[] };
const PAT_OIL = { house:'medium', cheetah:'medium', sport:'heavy', scorpion:'heavy', shark:'heavy', dry:'light' };
const short = c => c.split(' / ')[0].replace('Strong ', 'Str. ').replace('Medium ', 'Med. ').replace('Asymmetrical', 'Asym').replace('Symmetrical', 'Sym');
export function tile(b, { onCompareToggle, picked }) {
  const oil = PAT_OIL[S.pattern], fits = b.oil && b.oil.includes(oil) ? PATTERN_LABEL[S.pattern] : null;   // from each ball's oil tags, as the Fits row
  const t = h('article', { class:'btile' + (b.id === app.ball.id ? ' current' : ''), 'data-ball':b.id },
    h('a', { class:'btile-link', href:`#/ball/${b.id}`, 'aria-describedby':null },
      h('span', { class:'ball-orb', style:{ '--c':b.color }, 'aria-hidden':'true' }),
      h('span', { class:'btile-text' }, h('span', { class:'btile-name', text:b.name }), h('span', { class:'btile-brand', text:`${b.brand}${b.year ? ' · ' + b.year : ''}` }), h('span', { class:'btile-role', text:b.role }))),
    // Clutter audit C10: the row shows name + a "fits" chip; RG, Diff, cover and read are one tap away (ball page Specs, or Compare).
    fits ? h('div', { class:'btile-fits' }, h('span', { class:'pill', 'data-fits':'', text:`Fits ${fits}` })) : null,
    h('div', { class:'btile-actions' },
      b.id === app.ball.id ? h('span', { class:'pill gold', text:'Strike line' }) : h('button', { class:'btn sm primary', 'aria-label':`Strike line`, onclick:() => { setBall(b); go('#/lane?ball=' + encodeURIComponent(b.ownedId || b.id)); } }, 'Strike line'),
      h('button', { class:'btn sm ghost cmp-btn', 'aria-pressed':String(picked), 'aria-label':`${picked ? 'Picked' : 'Compare'} ${b.name}`, onclick:() => onCompareToggle(b) }, h('span', { html:icon(picked ? 'check' : 'compare') }), picked ? 'Picked' : 'Compare')));
  return t;
}
// Armory (owner brief 2026-10-24): owned balls on lit shelves with gold nameplates; retired balls on the Old Friends shelf (owner, 2026-10-31).
// One takeaway: what is in your bag. Maintenance and Old Friends sit behind a tap; the full catalog stays below.
function pedestal(it, why, P) {
  const c = it.cat, onLane = it.id === app.ball.ownedId;
  const specs = c && c.rg != null ? `RG ${rgTxt(c)} \u00b7 Diff ${diffTxt(c)}` : 'Specs not entered';
  return h('article', { class:'ped' + (onLane ? ' onlane' : ''), 'data-own':it.id },
    h('a', { class:'ped-link', href:`#/ball/${it.id}` },
      h('span', { class:'ped-lit', 'aria-hidden':'true' }, h('span', { class:'ball-orb', style:{ '--c':it.color || 'var(--text-3)' } })),
      h('span', { class:'plate' }, h('span', { class:'plate-name', text:(it.benchmark ? '\u2605 ' : '') + it.name }), P && isExampleOwned((P.owned || {})[it.id]) ? exBadge() : null,
        it.status !== 'inBag' ? h('span', { class:'plate-role', 'data-status':it.status, text:ST.LABEL[it.status] || it.status }) : it.role ? h('span', { class:'plate-role', text:it.role }) : null, h('span', { class:'plate-spec num sr-only', text:specs }), why && it.status !== 'retired' ? h('span', { class:'plate-why', 'data-why-not':it.id, 'data-why':why.key, text:'Why not: ' + why.text }) : null, onLane ? h('span', { class:'sr-only', text:'on lane' }) : null)),
    it.earned.length || onLane ? h('div', { class:'ped-marks' }, onLane ? h('span', { class:'pill gold', text:'Strike line' }) : null, ...it.earned.map(m => h('span', { class:'pill', 'data-m':m.id, text:m.text }))) : null);
}
// v74 (owner t129u): My balls is a grid of tiles, 3 across, each only the ball picture (our own orb) and its name. Tap a tile and the ball
// page has all of it (specs, layout, surface, games, Keep in bag, edit, status/retire). One sort control, remembered. Keep is a
// corner badge only, so the page stays Arsenal -> ball = 2 taps. The shelves, milestones and Old Friends stay folded below (v73).
import { levelOf } from '../cc/rank.js';
import * as PERF from '../perf.js';
import { prefs, setPrefs } from '../store.js';
import * as KP from '../cc/keep.js';
function mine(P, rerender) {
  const sh = A.shelves(P, catOf), list = sh.bag.concat(sh.bench), bag = ST.currentBag(P);
  const kept = new Set(bag ? bag.slots.filter(s => s.locked).map(s => s.owned) : []);
  const sort = A.SORTS.some(x => x[0] === prefs().armSort) ? prefs().armSort : 'name';
  const find = h('input', { type:'search', class:'search', id:'armFind', placeholder:'Find a ball', 'aria-label':'Find one of your balls', autocomplete:'off', value:st.mq || '' });
  const sel = h('select', { id:'armSort', class:'arm-sort', 'aria-label':'Sort my balls' }, ...A.SORTS.map(([k, l]) => h('option', { value:k, selected:k === sort, text:l })));
  const grid = h('ul', { class:'plain arm-grid', id:'armList', 'aria-label':'My balls' });
  const fill = () => {
    const endFill = PERF.span('arsenal.grid', list.length);
    const q = (st.mq || '').trim().toLowerCase(), key = sel.value;
    const rows = A.sortBalls(list.filter(it => A.matchesQuery(it, q)), key, { level:it => levelOf(it.cat), created:it => (P.owned[it.id] || {}).createdTs || 0 });
    grid.replaceChildren(...rows.map(it => {
      const on = kept.has(it.id), nm = (it.benchmark ? '\u2605 ' : '') + it.name;
      return h('li', { class:'arm-tile', 'data-own':it.id },
        h('a', { class:'arm-tile-link', href:`#/ball/${it.id}`, 'aria-label':on ? `${nm}, kept in bag` : nm },
          h('span', { class:'ball-orb arm-orb', style:{ '--c':it.color || 'var(--text-3)' }, 'aria-hidden':'true' }),
          h('span', { class:'arm-tile-name', text:nm }),
          isManualOwned(P.owned[it.id]) ? h('span', { class:'arm-tile-unv', 'data-unverified':'', text:'Unverified' }) : null,
          isExampleOwned(P.owned[it.id]) ? exBadge() : null,
          on ? h('span', { class:'arm-tile-keep', 'data-kept':'', 'aria-hidden':'true', html:icon('pin', 'pin-on') }) : null));
    }));
    if (q && !rows.length) grid.append(h('li', { class:'muted small arm-none', text:'No ball by that name or brand.' }));
    endFill();
  };
  find.oninput = () => { st.mq = find.value; fill(); };
  sel.onchange = () => { setPrefs({ armSort:sel.value }); fill(); };
  fill();
  const dot = helpDot('ap-status', 'Ball status');   // help bubbles on: one "?" beside the search (no extra words when off)
  return h('section', { class:'card', id:'armMine', 'aria-label':'My balls' }, h('div', { class:'arm-find-row' }, find, sel, dot), grid,
    list.length ? null : h('a', { class:'btn primary block', id:'armAddFirst', href:'#/add-ball' }, 'Add your first ball'));
}
function armory(P) {
  const sh = A.shelves(P, catOf), badges = A.starterBadges(P), next = UX.flag('nextUp') ? A.nextUp(P) : null;
  if (badges.length) UX.count('badge.view');
  if (next) UX.count('nextup.view');
  // P1.3: the same "why not" as the ball page and the builder, for any ball not in tonight's bag (status.js).
  const why = it => ST.whyNotFor(P, it.id);
  const shelf = (items, id, label, extra) => h('div', { class:'shelf', id, role:'list', 'aria-label':label }, ...items.map(it => h('div', { role:'listitem' }, pedestal(it, why(it), P))), extra || null);
  const empty = h('div', { role:'listitem' }, h('a', { class:'ped ped-empty', id:'armEmpty', href:'#/add-ball' }, h('span', { class:'ped-lit', 'aria-hidden':'true' }, h('span', { class:'ped-slot' })), h('span', { class:'plate' }, h('span', { class:'plate-name', text:'Add ball' }), h('span', { class:'plate-role', text:'Empty pedestal' }))));
  const fold = (id, label, n, body) => h('details', { class:'card arm-fold', id, open:id === 'armBench' && !sh.bag.length }, h('summary', {}, h('span', { text:label }), h('span', { class:'pill', text:String(n) })), body);
  return h('section', { class:'armory', id:'armory', 'aria-labelledby':'armBagH' },
    withHelp(h('h2', { class:'group-h', id:'armBagH', text:`${ST.LABEL.inBag} \u00b7 ${sh.bag.length}` }), 'ap-status', 'Ball status'),
    shelf(sh.bag, 'armBag', ST.LABEL.inBag, empty),
    sh.bench.length ? fold('armBench', ST.LABEL.proShop, sh.bench.length, shelf(sh.bench, 'armBenchShelf', ST.LABEL.proShop)) : null,
    badges.length ? h('section', { class:'card', id:'armMilestones', 'aria-labelledby':'armMarksH' }, h('h2', { class:'card-title', id:'armMarksH', text:'Milestones' }),
      h('div', { class:'badge-shelf' }, ...badges.map(m => h('a', { class:'badge-card', href:m.href, 'data-badge':m.id, onclick:() => UX.count('badge.open') }, h('b', { text:m.title }), h('span', { class:'small muted', text:m.note })))),
      h('p', { class:'muted small', text:'Private, from what you have logged. Nothing to unlock or keep up with.' })) : null,
    next ? h('a', { class:'next-up small', id:'armNext', href:next.href, onclick:() => UX.count('nextup.open'), text:next.text }) : null,
    fold('armHall', 'Old Friends', sh.hall.length, sh.hall.length ? h('div', { class:'stack' }, shelf(sh.hall, 'armHallShelf', 'Old Friends'),
        h('button', { class:'btn ghost block', id:'armHallShare', onclick:() => import('./export.js').then(m => m.shareOldFriends()) }, 'Share an Old Friends card'))
      : h('div', { class:'stack', id:'armHallNone' }, h('p', { class:'muted small', text:'Retired balls rest here with their record. Set a ball\u2019s Status to Retired on its page or in Bag.' }), h('a', { class:'btn ghost sm', href:'#/bag' }, 'Open Bag'))),
    h('p', { class:'muted small', id:'armNote', text:'Marks appear only from games you log with frames.' }));
}
export async function render() {
  await ready(); const P = proj(), T = A.title(P);
  const search = h('input', { type:'search', class:'search', id:'arsSearch', placeholder:'Search name, cover, role', 'aria-label':'Search balls', value:st.q, autocomplete:'off' });
  const chips = h('div', { class:'chips scroll', role:'group', 'aria-label':'Filter balls' });
  const grid = h('div', { class:'bgrid', id:'arsGrid' });
  const tray = h('div', { class:'tray', id:'tray', hidden:true });
  const sugg = h('div', { class:'sugg', id:'sugg' });
  let catN = null;
  const count = h('p', { class:'muted small', id:'arsCount', 'aria-live':'polite' });
  const opts = [['all', 'All'], ['bag', 'My bag'], ['heavy', 'Heavy oil'], ['medium', 'Medium oil'], ['light', 'Light oil'], ['Solid', 'Solid'], ['Pearl', 'Pearl'], ['Hybrid', 'Hybrid'], ['Urethane', 'Urethane']];
  const drawChips = () => { chips.innerHTML = ''; opts.forEach(([v, l]) => chips.append(h('button', { class:'chip', 'data-f':v, 'aria-pressed':String(st.f === v), onclick:() => { st.f = v; drawChips(); draw(); } }, l))); };
  const match = b => { const own = owned(), q = st.q.trim().toLowerCase();
    return (!q || A.matchesQuery(b, q) || (b.cover + ' ' + b.role + ' ' + (b.coverName || '')).toLowerCase().includes(q))
      && (st.f === 'all' || (st.f === 'bag' ? own.includes(b.id) : ['heavy', 'medium', 'light'].includes(st.f) ? b.oil.includes(st.f) : coverKind(b) === st.f)); };
  const toggle = b => { const i = st.picked.indexOf(b.id); if (i >= 0) st.picked.splice(i, 1); else { if (st.picked.length >= 3) { toast('Compare up to 3 balls'); return; } st.picked.push(b.id); } draw(); };
  function draw() {
    const list = balls.filter(match); grid.innerHTML = ''; let lastCls = -1;
    // v107 P1-2: the data.js rows are a reference subset of the full catalogue; both counts come from A.catalogueCounts() once the folded section opens.
    count.textContent = catN ? `${list.length} of ${catN.reference} reference models \u00b7 ${catN.models} catalogue models \u00b7 ${catN.brands} brands` : `${list.length} of ${balls.length} reference models`;
    if (!list.length) grid.append(h('div', { class:'empty' }, h('h3', { text:'No balls match' }), h('p', { class:'muted', text:'Try a different word, or clear the filters.' }), h('button', { class:'btn ghost', onclick:() => { st.q = ''; st.f = 'all'; search.value = ''; drawChips(); draw(); } }, 'Clear filters')));
    list.sort((a, b) => a.cls - b.cls).forEach(b => {
      if (b.cls !== lastCls) { lastCls = b.cls; grid.append(h('h2', { class:'group-h', text:CLASSES[b.cls] })); }
      grid.append(tile(b, { onCompareToggle:toggle, picked:st.picked.includes(b.id) }));
    });
    tray.hidden = !st.picked.length;
    tray.innerHTML = '';
    if (st.picked.length) tray.append(h('div', { class:'tray-balls' }, ...st.picked.map(id => { const b = balls.find(x => x.id === id); return h('span', { class:'tray-ball' }, h('span', { class:'swatch', style:{ background:b.color } }), b.name); })),
      h('button', { class:'btn ghost sm', onclick:() => { st.picked = []; draw(); } }, 'Clear'),
      h('button', { class:'btn primary', id:'trayGo', disabled:st.picked.length < 2 ? true : null, onclick:() => go(`#/compare?ids=${st.picked.join(',')}`) }, st.picked.length < 2 ? 'Pick one more' : `Compare ${st.picked.length}`));
    const oil = PAT_OIL[S.pattern], fit = fitBalls(oil, app.ball.id);   // v105: only balls with a lane line
    sugg.innerHTML = '';
    sugg.append(h('div', { class:'sugg-h' }, h('span', { class:'label', text:`Fits ${PATTERN_LABEL[S.pattern]} · ${oil} oil` }), h('span', { class:'muted small', text:'from each ball\u2019s oil tags' })),
      h('div', { class:'sugg-row' }, ...fit.map(b => h('button', { class:'sugg-ball', onclick:() => { setBall(b); go('#/lane?ball=' + encodeURIComponent(b.ownedId || b.id)); toast(`${b.name} · Strike line`); }}, h('span', { class:'sr-only', text:'Strike line' }), h('span', { class:'swatch', style:{ background:b.color } }), h('span', {}, b.name, h('small', { text:b.role }))))));
  }
  search.oninput = () => { st.q = search.value; draw(); };
  drawChips(); draw();
  const el = h('section', { class:'screen list-screen' },
    h('header', { class:'appbar arm-head' }, h('div', { class:'arm-titles' }, h('span', { class:'arm-team', text:T.team }), h('h1', { class:'title', text:T.title })), h('div', { class:'appbar-actions' }, h('a', { class:'btn primary sm', id:'arsAdd', href:'#/add-ball' }, 'Add ball'), h('a', { class:'btn ghost sm', href:'#/arsenal/insights' }, 'Insights'))),
    P ? mine(P, () => go(location.hash, { replace:true })) : null,
    P && Object.keys(P.owned || {}).length ? h('details', { class:'card tn-more', id:'armShelvesD' }, h('summary', { text:'Shelf view, milestones, Old Friends' }), armory(P)) : null,
    h('details', { class:'card tn-more', id:'armMoreD' }, h('summary', { text:'More: export, catalog reference' }),
    P ? h('div', { class:'arm-export' }, h('button', { class:'btn ghost', id:'arsExport', onclick:async () => (await import('./export.js')).openExport() }, 'Export my arsenal')) : null,   // item E: sheet, bag card, CSV, backup
    h('a', { class:'btn ghost block', id:'arsFullCatalog', href:'#/welcome' }, 'Search the complete shared catalog'),
    withHelp(h('h2', { class:'group-h arm-cat', text:'Catalog reference models · not owned' }), 'eq-cover-types', 'Ball types'),
    h('div', { class:'list-tools' }, search, chips, count), sugg, grid), tray);
  el.querySelector('#armMoreD').addEventListener('toggle', async e => {
    if (!e.target.open || catN) return;
    catN = (await import('../cc/addball.js')).catalogueCounts();   // v107: loaded only when opened, so the cold Arsenal load stays light
    opts[0][1] = `All ${catN.reference}`; drawChips(); draw();
  });
  return { el, title:T.title };
}
