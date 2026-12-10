import { balls, specOK, exampleSets } from '../data.js';
import { h } from '../ui.js';
import { setBall } from '../ctl.js';
import { go } from '../router.js';
import { backBar } from './ball.js';
import { proj, ready } from '../hub.js';
import { lastGames, sessionsOf } from '../cc/card.js';
import * as CO from '../cc/corner.js';
import { cornerBlock } from './corner.js';
import { hand } from '../cc/hand.js';
import { helpDot, withHelp } from './help.js';
// v1 text, kept verbatim
function gapsText() {
  const oils = ['heavy', 'medium', 'light'];
  const cnt = Object.fromEntries(oils.map(o => [o, balls.filter(b => b.oil.includes(o)).length]));
  const thin = oils.slice().sort((a, b) => cnt[a] - cnt[b])[0];
  const tbd = balls.filter(b => !specOK(b)).length;
  return { cnt, thin, tbd };
}
// GAP (f): the v1 static "Assessment" (fixed profile text and uncited x/10 ratings) is removed. In its place, one computed
// line from the Bowler Card (js/cc/card.js) with a link; it says what to do when there is no data yet.
export async function render() {
  await ready();
  const g = gapsText();
  const cv = h('canvas', { class:'chart', id:'rgChart', role:'img', 'aria-label':`Chart of core RG (across) against differential (up) for ${balls.filter(specOK).length} balls. Tap a dot to open the ball. The Arsenal list has every ball with its specs.` });
  const maxc = Math.max(g.cnt.heavy, g.cnt.medium, g.cnt.light);
  const bars = h('div', { class:'bars' }, ...['heavy', 'medium', 'light'].map(o => h('div', { class:'bar-row' + (o === g.thin ? ' thin' : '') }, h('span', { class:'bar-k', text:o[0].toUpperCase() + o.slice(1) + ' oil' }), h('span', { class:'bar' }, h('i', { style:{ width:(g.cnt[o] / maxc * 100) + '%' } })), h('b', { class:'num', text:String(g.cnt[o]) }))));
  const legend = h('ol', { class:'cm-legend', id:'coreLegend', 'aria-label':'Core map key' });
  const el = h('section', { class:'screen detail' }, backBar('Arsenal insights', '#/arsenal'),
    (() => { const P = proj(), L = P ? lastGames(P, 10) : null;
      // Sim bug 7: lead with the last 10 games (practice left out); arsenal charts sit behind one tap.
      return h('div', { class:'card', id:'insLast' }, withHelp(h('h2', { class:'card-title', text:L ? `Last ${L.n} ${L.n === 1 ? 'game' : 'games'}` : 'Last 10 games' }), 'sc-average', 'Average'),
        h('p', { class:'bc-headline', id:'insLastHead', text:L ? `${L.avg} average, high ${L.high}, low ${L.low}.` : (P && P.sessions && Object.values(P.sessions).some(x => x.event === 'practice') ? 'Only practice so far. Practice stays out of your average; league or open games show here.' : 'Score a game on Tonight or import scores to see your last 10 games here.') }),
        L && L.scored ? h('dl', { class:'bc-figs' }, h('div', { class:'bc-fig' }, h('dt', { text:'First-ball strikes' }), h('dd', { text:`${L.scored.strikes} of ${L.scored.first}` })),
          h('div', { class:'bc-fig' }, h('dt', { text:'Spares made' }), h('dd', { text:`${L.scored.spareMade} of ${L.scored.spare}` }))) : null,
        L ? h('p', { class:'muted small', id:'insLastN', text:`${L.n} ${L.n === 1 ? 'game' : 'games'}${L.scored ? `, ${L.scoredGames} scored ball by ball` : ''}; practice nights left out.` }) : null,
        // Item 3: corner pin left alone across all scored games (enough samples only; counts from frames).
        P ? cornerBlock('insCorner', CO.cornerInsight(CO.cornerLeaves(sessionsOf(P).flatMap(x => x.games), hand()), { scope:'all', hand: hand() })) : null); })(),
    // Clutter audit C6: the "Your game" card repeated the Bowler Card headline; Insights keeps only the link to it.
    h('a', { class:'btn ghost block', id:'insGame', href:'#/card' }, 'My Bowler Card \u203a'),
    h('details', { class:'card tn-more', id:'insArsenal' }, h('summary', { text:'Arsenal charts: oil coverage, core map, bag builder' }),
    h('div', { class:'card' }, withHelp(h('h2', { class:'card-title', text:'Catalog reference coverage (not your bag)' }), 'ln-oil', 'Coverage by oil'), bars, h('p', { class:'muted small', text:`Thinnest is ${g.thin}. ${g.tbd ? g.tbd + ' ball' + (g.tbd === 1 ? '' : 's') + ' still spec TBD.' : `All ${balls.length} reference models have specs.`}` })),
    h('div', { class:'card' }, withHelp(h('h2', { class:'card-title', text:'Core map: RG vs differential' }), 'eq-rg', 'Core map'), h('div', { class:'chart-wrap' }, cv), legend, h('p', { class:'muted small', text:'Low RG = revs up earlier. High differential = more flare / hook potential.' })),
    h('div', { class:'card' }, withHelp(h('h2', { class:'card-title', text:'Example model sets · not owned or packed' }), 'bm-matchup', 'Bag builder'), ...exampleSets().map(({ title, rows, note }) => h('div', { class:'bagset', 'data-set':title }, h('h3', { text:title }), note ? h('p', { class:'muted small', 'data-set-note':title, text:note }) : null, h('div', { class:'bag-row' }, ...rows.map(([b, r]) => h('button', { class:'sugg-ball', 'data-ball':b.id, onclick:() => { setBall(b); go('#/lane?ball=' + encodeURIComponent(b.ownedId || b.id)); } }, h('span', { class:'swatch', style:{ background:b.color } }), h('span', {}, b.name, h('small', { text:r }))))))), h('p', { class:'muted small', id:'insSetsNote', text:'Only balls with verified specs and a lane line are suggested here. Bring a plastic spare of your own; the lane model does not draw plastic.' }))));
  let pts = [];
  function draw() {
    const r = cv.getBoundingClientRect(); if (!r.width) return; const dpr = Math.min(3, devicePixelRatio || 1);
    const W = r.width, H = r.height; cv.width = W * dpr; cv.height = H * dpr; const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cs = getComputedStyle(document.documentElement), ink = cs.getPropertyValue('--text-2').trim(), grid = cs.getPropertyValue('--line').trim(), txt = cs.getPropertyValue('--text').trim(), acc = cs.getPropertyValue('--accent-ink').trim();
    const L = 44, R = 14, T = 12, B = 34, x0 = 2.45, y0 = 0.01, y1 = 0.06;
    // v114: widen the RG axis to the catalog so a ball past 2.62 (Scout Reactive, 2.65) is on the map, not clipped.
    const x1 = Math.max(2.62, Math.ceil((Math.max(...balls.filter(specOK).map(b => b.rg)) + 0.005) * 100) / 100);
    const X = v => L + (v - x0) / (x1 - x0) * (W - L - R), Y = v => H - B - (v - y0) / (y1 - y0) * (H - T - B);
    c.clearRect(0, 0, W, H); c.strokeStyle = grid; c.fillStyle = ink; c.font = '11px system-ui'; c.lineWidth = 1;
    const xStep = W < 520 ? 0.04 : 0.02; for (let v = 2.45; v <= x1 + 0.001; v = Math.round((v + xStep) * 100) / 100) {   // v114: wider steps on phones so RG labels don't run together
      c.beginPath(); c.moveTo(X(v), T); c.lineTo(X(v), H - B); c.stroke(); c.textAlign = 'center'; c.fillText(v.toFixed(2), X(v), H - B + 14); }
    for (let v = 0.01; v <= 0.0601; v += 0.01) { c.beginPath(); c.moveTo(L, Y(v)); c.lineTo(W - R, Y(v)); c.stroke(); c.textAlign = 'right'; c.fillText(v.toFixed(2), L - 6, Y(v) + 4); }
    c.fillStyle = acc; c.textAlign = 'center'; c.fillText('RG', (L + W - R) / 2, H - 4); c.save(); c.translate(11, (T + H - B) / 2); c.rotate(-Math.PI / 2); c.fillText('Differential', 0, 0); c.restore();
    const cb = balls.filter(specOK);
    // v114 (owner): every dot stays at its true RG / differential. Balls with identical specs share one spot and become one merged marker.
    pts = cb.map(b => ({ b, x:X(b.rg), y:Y(b.diff) }));
    // v114 (owner): dots within 14 px are merged into one marker labelled with their numbers ("5\u00b76\u00b714"), or "5 +2" if that doesn't fit.
    const nm = b => b.name.replace('Radical ', '').replace(' Pro Line Urethane', '');
    const clusters = coreClusters(pts, 14);
    clusters.forEach(cl => { const cols = [...new Set(cl.idx.map(i => pts[i].b.color))];
      if (cols.length === 1) c.fillStyle = cols[0];
      else { const g = c.createLinearGradient(cl.x - cl.r, cl.y, cl.x + cl.r, cl.y); cols.forEach((col, k) => { g.addColorStop(k / cols.length, col); g.addColorStop((k + 1) / cols.length, col); }); c.fillStyle = g; }
      c.beginPath(); c.arc(cl.x, cl.y, cl.r, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 1; c.stroke(); });
    c.textAlign = 'center'; c.textBaseline = 'middle';
    clusters.forEach(cl => { const nums = cl.idx.map(i => i + 1), full = nums.join('\u00b7');
      c.font = 'bold 8.5px system-ui';
      let t = nums.length === 1 ? full : c.measureText(full).width <= 2 * cl.r - 4 ? full : `${nums[0]} +${nums.length - 1}`;
      // a merged marker gets a solid dark disc behind its label so the striped ball colours don't break up the text
      if (nums.length > 1) { c.beginPath(); c.arc(cl.x, cl.y, cl.r - 1.5, 0, 7); c.fillStyle = 'rgba(12,16,16,.82)'; c.fill(); }
      c.fillStyle = '#fff'; c.fillText(t, cl.x, cl.y + 0.5); });
    c.textBaseline = 'alphabetic'; c.textAlign = 'left';
    cv.dataset.labels = 'numbers';
    if (legend) { legend.hidden = false; { const own = ownedCatalogIds(proj());
      const item = i => h('span', { class:'cm-key' + (own.has(pts[i].b.id) ? ' owned' : '') }, h('b', { text:String(i + 1) }), ' ' + nm(pts[i].b) + (own.has(pts[i].b.id) ? ' \u2605' : ''));
      legend.replaceChildren(...clusters.map(cl => cl.idx.length === 1 ? h('li', {}, item(cl.idx[0]))
        : h('li', { class:'cm-group' }, ...cl.idx.map((i, k) => [k ? ', ' : '', item(i)]).flat(), h('span', { class:'muted', text:': same spot on this chart' })))); } }
  }
  cv.addEventListener('click', e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let best = null, bd = 1e9; pts.forEach(p => { const d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; best = p; } }); if (best && bd < 24) go(`#/ball/${best.b.id}`); });
  const ro = new ResizeObserver(draw);
  return { el, title:'Insights', mounted() { ro.observe(cv); draw(); }, destroy() { ro.disconnect(); } };
}

const ownedCatalogIds = P => new Set(Object.values((P && P.owned) || {}).filter(o => !o.removed).map(o => o.catalogId).filter(Boolean));
// v114: group dots whose centres are within `d` px (transitive). Each cluster sits at the mean of its members' true positions.
export function coreClusters(pts, d = 14) {
  const par = pts.map((_, i) => i), find = i => par[i] === i ? i : (par[i] = find(par[i]));
  for (let i = 0; i < pts.length; i++) for (let k = i + 1; k < pts.length; k++) if (Math.hypot(pts[i].x - pts[k].x, pts[i].y - pts[k].y) < d) par[find(k)] = find(i);
  const m = new Map(); pts.forEach((_, i) => { const r = find(i); if (!m.has(r)) m.set(r, []); m.get(r).push(i); });
  return [...m.values()].map(idx => { idx.sort((a, b) => a - b); const x = idx.reduce((s, i) => s + pts[i].x, 0) / idx.length, y = idx.reduce((s, i) => s + pts[i].y, 0) / idx.length;
    return { idx, x, y, r: idx.length > 1 ? 10 : 6.5 }; }).sort((a, b) => a.idx[0] - b.idx[0]);
}
