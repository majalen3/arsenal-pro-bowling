// Share cards (owner 2026-10-31, tactic 2): drawn on this phone, never posted for you. Share sheet when the phone has one,
// else a PNG download. Three cards share one frame: the bag card (js/screens/export.js), Old Friends and Season Wrapped.
// Non-evaluative: counts and the bowler's own words; no averages, no "best", no comparisons.
import { toast, APP_NAME, h, sheet, segmented } from '../ui.js';
import { prefs, setPrefs } from '../store.js';
import * as C from '../cc/card.js';
import { smsHref } from '../cc/nightsheet.js';
export const FONT = '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,system-ui,sans-serif';
export const W = 1080, H = 1350, PAD = 72;
// v79: share cards wear the chosen look's brand pair (css/app.css (THEME TOKENS block) --brand / --brand-hi); frame() refreshes them, so a theme change shows on the next card.
export let GREEN = '#0F4D34', GOLD = '#DAAF37';
function brandColors() { const cs = getComputedStyle(document.documentElement); GREEN = cs.getPropertyValue('--brand').trim() || GREEN; GOLD = cs.getPropertyValue('--brand-hi').trim() || GOLD; }
export function fit(ctx, t, w) { t = String(t || ''); if (ctx.measureText(t).width <= w) return t; while (t.length > 1 && ctx.measureText(t + '\u2026').width > w) t = t.slice(0, -1); return t + '\u2026'; }

// v151: each custom theme gets its own share-page design, not a recolor. Motif drawn behind panels.
export const THEME_NAMES = { fun:'Fun', girly:'Girly', wraith:'Wraith', professional:'Professional', casual:'Casual', retro:'Retro', golden:'Golden Age', unicorn:'Unicorn Rainbow', athletic:'Cool Athletic', space:'Space Explorer' };
export function themeOf() { const b = document.documentElement.dataset.brand; return THEME_NAMES[b] ? b : 'wraith'; }
function star(c,x,y,r,col){c.save();c.fillStyle=col;c.beginPath();for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,rr=i%2?r*.45:r;c[i?'lineTo':'moveTo'](x+Math.cos(a)*rr,y+Math.sin(a)*rr);}c.closePath();c.fill();c.restore();}
export function drawThemeMotif(c, theme, hh = H) {
  c.save();
  if (theme==='wraith') { c.strokeStyle='rgba(63,224,176,.35)';c.lineWidth=10;for(let i=0;i<5;i++){c.beginPath();c.bezierCurveTo(80,420+i*150,420,300+i*170,700,520+i*130);c.stroke();} c.fillStyle='rgba(255,255,255,.10)';c.beginPath();c.ellipse(880,430,90,150,0,0,7);c.fill(); }
  else if (theme==='professional') { c.strokeStyle='rgba(255,255,255,.07)';c.lineWidth=2;for(let x=40;x<W;x+=42){c.beginPath();c.moveTo(x,218);c.lineTo(x,hh-96);c.stroke();} c.fillStyle='rgba(90,58,36,.55)';c.fillRect(0,hh-230,W,18);c.fillStyle=GOLD;c.fillRect(0,hh-206,W,4); }
  else if (theme==='retro') { c.strokeStyle='rgba(212,175,55,.5)';c.lineWidth=5;for(let i=0;i<9;i++){const a=Math.PI*(.55+i*.11);c.beginPath();c.moveTo(930,300);c.lineTo(930+Math.cos(a)*520,300+Math.sin(a)*520);c.stroke();} c.strokeStyle=GOLD;c.lineWidth=6;c.strokeRect(28,238,W-56,hh-362);c.strokeRect(48,258,W-96,hh-402); }
  else if (theme==='golden') { const cols=['#E4572E','#F2C14E','#17616B','#FFF6DF'];cols.forEach((col,i)=>{c.fillStyle=col;c.fillRect(0,222+i*22,W,22);c.fillRect(0,hh-190+i*22,W,22);});for(let i=0;i<7;i++)star(c,120+i*140,360+(i%2)*46,30,i%2?'#FFF6DF':'#F2C14E'); }
  else if (theme==='girly') { for(let i=0;i<26;i++){c.fillStyle=i%3?'rgba(255,209,232,.35)':'rgba(255,255,255,.5)';c.beginPath();c.arc(70+(i*173)%940,300+(i*211)%820,14+(i%4)*9,0,7);c.fill();} c.fillStyle='#FFD1E8';c.beginPath();c.ellipse(800,380,52,30,-.5,0,7);c.ellipse(900,380,52,30,.5,0,7);c.fill();c.beginPath();c.arc(850,380,22,0,7);c.fill(); }
  else if (theme==='fun') { const cols=['#FF6B6B','#FFD166','#5EE1E6','#B6F09C','#FF8FD8'];for(let i=0;i<42;i++){c.fillStyle=cols[i%5];const x=60+(i*149)%960,y=290+(i*197)%850;if(i%3){c.beginPath();c.arc(x,y,10+(i%3)*5,0,7);c.fill();}else{c.beginPath();c.moveTo(x,y-18);c.lineTo(x+18,y+14);c.lineTo(x-18,y+14);c.closePath();c.fill();}} }
  else if (theme==='casual') { c.strokeStyle='rgba(235,200,126,.75)';c.lineWidth=4;c.setLineDash([16,12]);c.strokeRect(34,244,W-68,hh-374);c.setLineDash([]);c.fillStyle='rgba(255,255,255,.08)';c.fillRect(0,980,W,120); }
  else if (theme==='unicorn') { const cols=['#FF8FD8','#FFB35C','#FFF3A6','#9BF2C0','#BDEBFF','#C9B8FF'];cols.forEach((col,i)=>{c.strokeStyle=col;c.lineWidth=26;c.beginPath();c.arc(540,760,430-i*30,Math.PI,0);c.stroke();});for(let i=0;i<12;i++)star(c,90+(i*167)%900,320+(i*173)%760,18,'rgba(255,255,255,.85)'); }
  else if (theme==='athletic') { c.fillStyle='rgba(182,240,156,.32)';for(let i=0;i<4;i++){c.save();c.translate(0,760+i*105);c.transform(1,0,-.45,1,0,0);c.fillRect(240,0,W,34);c.restore();} c.fillStyle='#050505';c.beginPath();c.roundRect?c.roundRect(700,285,130,82,36):c.rect(700,285,130,82);c.roundRect?c.roundRect(855,285,130,82,36):c.rect(855,285,130,82);c.fill();c.fillRect(820,312,45,14);c.strokeStyle='#B6F09C';c.lineWidth=7;c.beginPath();c.moveTo(700,300);c.lineTo(620,272);c.moveTo(985,300);c.lineTo(1040,272);c.stroke(); }
  else if (theme==='space') { for(let i=0;i<70;i++){c.fillStyle=i%5?'rgba(255,255,255,.8)':'#5EE1E6';c.beginPath();c.arc(40+(i*137)%1000,260+(i*181)%900,i%7?2.5:5,0,7);c.fill();} c.fillStyle='#FFB35C';c.beginPath();c.arc(875,390,72,0,7);c.fill();c.strokeStyle='#5EE1E6';c.lineWidth=10;c.beginPath();c.ellipse(875,400,150,42,-.35,0,7);c.stroke(); }
  c.restore();
}
// Header band (eyebrow + title), subtitle, footer with the app name and a source note. Returns the 2d context.
export function frame(canvas, { eyebrow, title, sub, note }) {
  brandColors(); canvas.width = W; canvas.height = H; const c = canvas.getContext('2d'); const theme = themeOf();
  c.fillStyle = GREEN; c.fillRect(0, 0, W, H); drawThemeMotif(c, theme);
  c.fillStyle = '#000'; c.fillRect(0, 0, W, 210); c.fillStyle = GOLD; c.fillRect(0, 210, W, 8);
  c.textBaseline = 'alphabetic'; c.fillStyle = GOLD; c.font = `800 34px ${FONT}`; c.fillText(fit(c, String(eyebrow || '').toUpperCase(), W - 2 * PAD), PAD, 92);
  c.fillStyle = '#fff'; c.font = `800 64px ${FONT}`; c.fillText(fit(c, title, W - 2 * PAD), PAD, 170);
  if (sub) { c.font = `600 30px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.82)'; c.fillText(fit(c, sub, W - 2 * PAD), PAD, 280); }
  c.fillStyle = '#000'; c.fillRect(0, H - 96, W, 96); c.fillStyle = GOLD; c.font = `700 28px ${FONT}`; c.fillText(APP_NAME, PAD, H - 38); c.font = `600 24px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.75)'; c.fillText(THEME_NAMES[theme] + ' theme', PAD + 190, H - 38);
  if (note) { c.fillStyle = 'rgba(255,255,255,.7)'; c.font = `500 24px ${FONT}`; const n = fit(c, note, W - 2 * PAD - 220); c.fillText(n, W - PAD - c.measureText(n).width, H - 38); }
  return c;
}
export function panel(c, x, y, w, hh) { c.fillStyle = 'rgba(0,0,0,.28)'; c.beginPath(); c.roundRect ? c.roundRect(x, y, w, hh, 22) : c.rect(x, y, w, hh); c.fill(); }
export function orb(c, x, y, r, color) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = color || '#6b7a72'; c.fill(); c.lineWidth = 4; c.strokeStyle = GOLD; c.stroke(); }
const pl = (n, s) => `${n} ${s}${n === 1 ? '' : 's'}`;

// Old Friends: the retired balls with the games you bowled together and the milestones they earned. No averages.
export function drawOldFriends(m, canvas = document.createElement('canvas')) {
  const list = m.hall || [];
  const c = frame(canvas, { eyebrow: 'Old Friends', title: (m.name ? m.name + '\u2019s ' : 'My ') + 'retired friends', sub: list.length ? `${pl(list.length, 'ball')} on the shelf` : '', note: 'Games from the bowler\u2019s own log' });
  const shown = list.slice(0, 6), rowH = 148, top = 330;
  if (!shown.length) { c.fillStyle = '#fff'; c.font = `600 40px ${FONT}`; c.fillText('No retired balls yet.', PAD, top + 80); }
  shown.forEach((r, i) => {
    const y = top + i * rowH, cy = y + 62, x = PAD + 112, w = W - x - PAD;
    panel(c, PAD - 16, y, W - 2 * PAD + 32, rowH - 18); orb(c, PAD + 44, cy, 40, r.color);
    c.fillStyle = '#fff'; c.font = `800 40px ${FONT}`; c.fillText(fit(c, r.name, w), x, cy - 8);
    c.fillStyle = GOLD; c.font = `600 28px ${FONT}`; c.fillText(fit(c, [r.brand, r.added ? 'with you since ' + r.added : ''].filter(Boolean).join(' \u00b7 ') || 'An old friend', w), x, cy + 30);
    const line = [r.games ? pl(r.games, 'game') + ' together' : '', ...(r.earned || []).filter(e => e.id !== 'g200').map(e => e.text)].filter(Boolean).join(' \u00b7 ');
    if (line) { c.fillStyle = 'rgba(255,255,255,.78)'; c.font = `500 26px ${FONT}`; c.fillText(fit(c, line, w), x, cy + 64); }
  });
  if (list.length > shown.length) { c.fillStyle = '#fff'; c.font = `600 30px ${FONT}`; c.fillText(`+ ${list.length - shown.length} more`, PAD, top + shown.length * rowH + 30); }
  return canvas;
}
// Season Wrapped: plain counts (js/cc/community.js wrappedLines). Rates only with MIN_SHOTS chances.
export function drawWrapped(w, lines, { name = null } = {}, canvas = document.createElement('canvas')) {
  const c = frame(canvas, { eyebrow: 'Season Wrapped', title: (name ? name + '\u2019s ' : 'My ') + w.season, sub: `${w.from} to ${w.to}`, note: 'Counts from the bowler\u2019s own log' });
  if (!lines.length) { c.fillStyle = '#fff'; c.font = `600 40px ${FONT}`; c.fillText('No nights logged this season yet.', PAD, 410); return canvas; }
  const top = 330, rowH = 112, shown = lines.slice(0, 8);
  shown.forEach(([k, v], i) => {
    const y = top + i * rowH; panel(c, PAD - 16, y, W - 2 * PAD + 32, rowH - 16);
    c.fillStyle = GOLD; c.font = `700 26px ${FONT}`; c.fillText(fit(c, k.toUpperCase(), W - 2 * PAD), PAD + 8, y + 38);
    c.fillStyle = '#fff'; c.font = `800 38px ${FONT}`; c.fillText(fit(c, v, W - 2 * PAD - 16), PAD + 8, y + 82);
  });
  return canvas;
}
// v147: Night recap card (1080 x 1350), drawn on this phone. Solo night: games, total / series, high game, average, highlights.
// Family & Friends night: the final standings. Date and alley only when known. Footer: the app name and a subtle pinwraith.com.
export const RECAP_SITE = 'pinwraith.com';
const fmtDate = d => { if (!d) return ''; const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(d)); if (!m) return String(d);
  return new Date(+m[1], +m[2] - 1, +m[3]).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }); };
export function drawNightRecap(d = {}, canvas = document.createElement('canvas')) {
  const fam = d.kind === 'family';
  const sub = [fmtDate(d.date), d.center || ''].filter(Boolean).join('  \u00b7  ');
  const c = frame(canvas, { eyebrow: fam ? 'Family & Friends night' : 'Night recap', title: fam ? 'Final standings' : 'My bowling night', sub, note: RECAP_SITE });
  const top = sub ? 330 : 290;
  if (fam) {
    const rows = (d.standings || []).slice(0, 6);
    if (d.games) { c.fillStyle = 'rgba(255,255,255,.82)'; c.font = '600 30px ' + FONT; c.fillText(pl(d.games, 'game') + ' \u00b7 ' + pl(rows.length, 'bowler'), PAD, top - 6); }
    const rowH = 128, y0 = top + 24;
    rows.forEach((r, i) => {
      const y = y0 + i * rowH; panel(c, PAD - 16, y, W - 2 * PAD + 32, rowH - 16);
      c.fillStyle = GOLD; c.font = '800 52px ' + FONT; c.fillText(String(r.place || i + 1), PAD + 8, y + 72);
      c.fillStyle = '#fff'; c.font = '800 44px ' + FONT; c.fillText(fit(c, r.name, 520), PAD + 90, y + 70);
      c.fillStyle = GOLD; c.font = '800 56px ' + FONT; const t = String(r.total == null ? '\u2014' : r.total); c.fillText(t, W - PAD - 8 - c.measureText(t).width, y + 66);
      c.fillStyle = 'rgba(255,255,255,.75)'; c.font = '500 24px ' + FONT; const g = pl(r.games || 0, 'game') + (r.high != null ? ' \u00b7 high ' + r.high : '');
      c.fillText(g, W - PAD - 8 - c.measureText(g).width, y + 98);
    });
    if (!rows.length) { c.fillStyle = '#fff'; c.font = '600 40px ' + FONT; c.fillText('No finished games yet.', PAD, top + 80); }
    return canvas;
  }
  const scores = (d.scores || []).filter(x => Number.isFinite(+x)).map(Number);
  const n = scores.length, total = scores.reduce((a, x) => a + x, 0), high = n ? Math.max(...scores) : null, avg = n ? Math.round(total / n) : null;
  panel(c, PAD - 16, top, W - 2 * PAD + 32, 300);
  const hero = String(d.hero != null ? d.hero : total);
  c.fillStyle = '#fff'; c.font = '800 190px ' + FONT; c.fillText(hero, PAD + 16, top + 210);
  const hw = c.measureText(hero).width;
  c.fillStyle = GOLD; c.font = '700 40px ' + FONT; c.fillText(fit(c, d.heroLabel || (n > 1 ? 'total over ' + n + ' games' : 'game'), 420), PAD + 30 + hw, top + 205);
  const figs = [[pl(n, 'game'), scores.join(', ') || '\u2014'], ['High game', high == null ? '\u2014' : String(high)], ['Average', avg == null ? '\u2014' : String(avg)]];
  if (n > 1) figs.splice(1, 0, ['Total', String(total)]);
  const fy = top + 340, fh = 118;
  figs.slice(0, 4).forEach(([k, v], i) => {
    const y = fy + i * fh; panel(c, PAD - 16, y, W - 2 * PAD + 32, fh - 14);
    c.fillStyle = GOLD; c.font = '700 26px ' + FONT; c.fillText(k.toUpperCase(), PAD + 8, y + 40);
    c.fillStyle = '#fff'; c.font = '800 40px ' + FONT; c.fillText(fit(c, v, W - 2 * PAD - 16), PAD + 8, y + 88);
  });
  const hi = (d.highlights || []).filter(Boolean);
  if (hi.length) { c.fillStyle = 'rgba(255,255,255,.82)'; c.font = '600 30px ' + FONT; c.fillText(fit(c, hi.join('  \u00b7  '), W - 2 * PAD), PAD, fy + Math.min(figs.length, 4) * fh + 40); }
  return canvas;
}

// v151 Share it page: Last Game / Lifetime, theme selection with live preview, share by text or image.
// Lifetime counts real logged games only. Example sessions are labeled and never feed Lifetime.
export function shareData(P, sessionId, kind) {
  const list = C.sessionsOf(P, { includeExample: true });
  const s = list.find(x => x.id === sessionId);
  if (kind === 'lifetime') {
    const real = list.filter(x => !x.example);
    const scores = real.flatMap(x => [...x.games.filter(g => g.complete && g.score != null).map(g => g.score), ...x.scores.map(y => +y.score).filter(Number.isFinite)]);
    const nonPr = real.filter(x => (x.meta && x.meta.event) !== 'practice');
    const avgScores = nonPr.flatMap(x => [...x.games.filter(g => g.complete && g.score != null).map(g => g.score), ...x.scores.map(y => +y.score).filter(Number.isFinite)]);
    const card = C.bowlerCard(P);
    const avg = avgScores.length ? Math.round(avgScores.reduce((a, x) => a + x, 0) / avgScores.length) : null;
    return { kind, example: false, empty: !scores.length, title: 'My bowling lifetime', hero: avg != null ? avg : scores.length, heroLabel: avg != null ? 'lifetime average' : 'games logged',
      figs: [['Games', String(scores.length)], ['Nights', String(real.length)], ['High game', scores.length ? String(Math.max(...scores)) : '\u2014'],
        ['Strikes', card.throws && card.throws.first ? Math.round(card.throws.strikePct) + '%' : '\u2014']],
      highlights: scores.length ? ['From your real logged games only'] : ['No real games logged yet'],
      text: scores.length ? `My PinWraith lifetime: ${scores.length} games${avg != null ? ', ' + avg + ' average' : ''}, high ${Math.max(...scores)}. pinwraith.com` : '' };
  }
  const scores = s ? [...s.games.filter(g => g.complete && g.score != null).map(g => g.score), ...s.scores.map(y => +y.score).filter(Number.isFinite)] : [];
  const total = scores.reduce((a, x) => a + x, 0);
  return { kind: 'last', example: !!(s && s.example), empty: !scores.length, date: s && s.date, title: 'My last game',
    hero: scores.length ? scores[scores.length - 1] : '\u2014', heroLabel: 'last game',
    figs: [['Games', scores.join(', ') || '\u2014'], ['Series', scores.length ? String(total) : '\u2014'],
      ['Average', scores.length ? String(Math.round(total / scores.length)) : '\u2014'], ['High game', scores.length ? String(Math.max(...scores)) : '\u2014']],
    highlights: [s && s.example ? 'Example session' : 'From your logged games'],
    text: scores.length ? `PinWraith${s && s.example ? ' (Example)' : ''} last game: ${scores[scores.length - 1]}${scores.length > 1 ? ' \u00b7 series ' + total : ''}. pinwraith.com` : '' };
}
export function drawShareCard(d = {}, canvas = document.createElement('canvas')) {
  const c = frame(canvas, { eyebrow: d.kind === 'lifetime' ? 'Lifetime' : 'Last game', title: d.title || 'My bowling', sub: d.example ? 'Example session' : (d.date || ''), note: RECAP_SITE });
  const top = 330;
  panel(c, PAD - 16, top, W - 2 * PAD + 32, 280);
  c.fillStyle = '#fff'; c.font = '800 180px ' + FONT; const hero = String(d.hero != null ? d.hero : '\u2014'); c.fillText(hero, PAD + 16, top + 200);
  const hw2 = c.measureText(hero).width; c.fillStyle = GOLD; c.font = '700 40px ' + FONT; c.fillText(fit(c, d.heroLabel || '', 400), PAD + 40 + hw2, top + 195);
  (d.figs || []).slice(0, 4).forEach(([k, v], i) => { const y = top + 320 + i * 118; panel(c, PAD - 16, y, W - 2 * PAD + 32, 104);
    c.fillStyle = GOLD; c.font = '700 26px ' + FONT; c.fillText(String(k).toUpperCase(), PAD + 8, y + 40);
    c.fillStyle = '#fff'; c.font = '800 40px ' + FONT; c.fillText(fit(c, v, W - 2 * PAD - 16), PAD + 8, y + 88); });
  if ((d.highlights || []).length) { c.fillStyle = 'rgba(255,255,255,.85)'; c.font = '600 30px ' + FONT; c.fillText(fit(c, d.highlights.join('  \u00b7  '), W - 2 * PAD), PAD, top + 320 + Math.min((d.figs || []).length, 4) * 118 + 42); }
  return canvas;
}
const SHARE_THEMES = ['fun','girly','wraith','professional','casual','retro','golden','unicorn','athletic','space'];
export function openSharePage(P, sessionId) {
  let kind = 'last';
  const preview = h('canvas', { id: 'sharePreview', class: 'share-preview', 'aria-label': 'Share page preview' });
  const note = h('p', { class: 'small muted', id: 'shareNote' });
  const paint = () => { const d = shareData(P, sessionId, kind); drawShareCard(d, preview);
    note.textContent = d.empty ? (kind === 'lifetime' ? 'Lifetime counts real logged games only. None yet, so this page is honestly empty.' : 'No finished game on this night yet.')
      : (d.example ? 'Example session, labeled on the page. Lifetime never counts example games.' : 'Scores only. No health data, no notes.'); return d; };
  const themeGrid = h('div', { class: 'theme-pick share-theme-pick', role: 'radiogroup', 'aria-label': 'Share page theme', id: 'shareThemePick' },
    h('div', { class: 'theme-group', text: 'Adult themes' }),
    ...SHARE_THEMES.slice(0, 7).map(b => themeOpt(b)), h('div', { class: 'theme-group', text: 'Kid themes' }), ...SHARE_THEMES.slice(7).map(b => themeOpt(b)));
  function themeOpt(b) { return h('button', { type: 'button', role: 'radio', class: 'theme-opt', id: 'share-theme-' + b, 'data-look': b, 'data-brand': b, 'data-theme': document.documentElement.dataset.theme || 'dark',
    'aria-checked': String(themeOf() === b), onclick: () => { setPrefs({ brand: b, wraithPrev: null }); document.documentElement.dataset.brand = b;
      themeGrid.querySelectorAll('.theme-opt').forEach(x => x.setAttribute('aria-checked', String(x.dataset.look === b))); paint(); } },
    h('span', { class: 'theme-preview', 'aria-hidden': 'true' }), h('span', { text: THEME_NAMES[b] })); }
  const body = h('div', { class: 'stack', id: 'sharePage' },
    segmented('Share page', [['last', 'Last Game'], ['lifetime', 'Lifetime']], kind, v => { kind = v; paint(); }, 'wide'),
    preview, note,
    h('h3', { class: 'section-title', text: 'Pick your page theme' }), themeGrid,
    h('div', { class: 'btn-grid' },
      h('button', { class: 'btn primary', id: 'shareItImage', type: 'button', onclick: async () => { const d = paint(); if (d.empty) { toast('Nothing to share yet.'); return; }
        await sharePng(drawShareCard(d), 'pinwraith-share-' + kind + '.png', d.title, 'Share page saved as an image.', d.text); } }, 'Share image'),
      h('button', { class: 'btn ghost', id: 'shareItText', type: 'button', onclick: async () => { const d = paint(); if (!d.text) { toast('Nothing to share yet.'); return; }
        if (navigator.share) { try { await navigator.share({ title: 'PinWraith bowling', text: d.text }); } catch (e) { if (!e || e.name !== 'AbortError') location.href = smsHref(d.text); } }
        else location.href = smsHref(d.text); } }, 'Share by text')));
  paint();
  return sheet({ title: 'Share it', id: 'shareSheet', body, wide: true });
}

// Share sheet with the PNG (plus an optional text line) when the phone supports files; otherwise download the PNG.
// Optional text-copy fallback: when the PNG cannot be shared or downloaded and text is given, copy the text. Never posts anywhere by itself.
export async function sharePng(canvas, name, title, savedMsg = 'Card saved as an image.', text = '') {
  const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
  const file = blob && typeof File === 'function' ? new File([blob], name, { type: 'image/png' }) : null;
  if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share(text ? { files: [file], title, text } : { files: [file], title }); return 'shared'; } catch (e) { if (e && e.name === 'AbortError') return 'cancelled'; }
  }
  if (blob) {
    try {
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast(savedMsg); return 'saved';
    } catch (e) { /* fall through to the text copy */ }
  }
  if (text && navigator.clipboard && navigator.clipboard.writeText) {
    try { await navigator.clipboard.writeText(text); toast('Recap copied as text.'); return 'copied'; } catch (e) { /* clipboard blocked */ }
  }
  toast('Could not draw the card.', { kind: 'bad' }); return 'failed';
}

// Share it opens from session bottom and game end.
