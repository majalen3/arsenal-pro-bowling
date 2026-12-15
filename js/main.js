import { restoreState, startSync, deviceId, prefs, setPrefs, profile, rawGet } from './store.js';
import { route, redirect, start, go, setDecorate } from './router.js';
import { helpToggle } from './screens/help.js';
import { $, $$, toast, icon, brandMark, siteFooter } from './ui.js';
import { listenInstall, isStandalone, askPersist } from './cc/protect.js';
import { applyTextSize } from './cc/wake.js';
import * as PERF from './perf.js';
import * as UX from './cc/ux.js';   // Now item 5: on-device counts only (localStorage ap_ux, never synced)
// theme (v79, owner t144u): mode = dark (default), light or system; brand = one of BRANDS (colors live in the THEME TOKENS block of css/app.css as tokens).
// An unset or unknown brand falls back to DEFAULT_BRAND, so an older install keeps working and lands on the default look.
export const DEFAULT_BRAND = 'wraith';
export const BRANDS = ['wraith', 'pine', 'maple', 'night', 'heritage'];
const FRESH = !rawGet('ap_prefs') && !rawGet('ap_state') && !profile();
if (FRESH) setPrefs({ brand:'heritage', theme:'light' });   // v123: Heritage is the new-bowler face; existing installs keep their look
export function applyTheme(t = prefs().theme || 'dark', b = prefs().brand) {
  const dark = t === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : t !== 'light';
  const el = document.documentElement;
  el.dataset.theme = dark ? 'dark' : 'light'; el.dataset.brand = BRANDS.includes(b) ? b : DEFAULT_BRAND;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(el).getPropertyValue('--bg').trim() || (dark ? '#0B0F0D' : '#F3F5F8');
}
applyTextSize(prefs().textSize); applyTheme(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());
restoreState(); deviceId();
// GAP (a): keep the install offer for later (shown once after the first saved game, never mid-game). Installed apps ask for persistent storage at boot (no prompt there).
listenInstall(() => UX.count('app.installed')); if (isStandalone()) askPersist();
// IA P2 (owner 2026-10-31: "Do the 5-tab layout but keep Help off by default"): Tonight / Bowl / Results / Bag / Learn, Me in the top bar.
// Lane and Target are tools (no tab of their own): they open from the Stand · Aim chip in the Building and the game, and from Learn.
route(/^\/lane$/, 'tonight', () => import('./screens/lane.js'));
route(/^\/target$/, 'tonight', () => import('./screens/target.js'));
// v78 (owner t143u): the strike line page (#/strike, screens/strike.js) is retired from navigation; the Lane view is the strike page and
// the Optimize button on it runs the Forgiving sweep. To restore the page: re-add the route below and drop the redirect (docs/CUTS_V73.md #22).
// route(/^\/strike$/, 'tonight', () => import('./screens/strike.js'));
redirect(/^\/strike$/, '/lane');
route(/^\/arsenal\/insights$/, 'arsenal', () => import('./screens/insights.js'));
route(/^\/arsenal\/sheet$/, 'arsenal', () => import('./screens/export.js'));
route(/^\/ball\/([\w-]+)$/, 'arsenal', () => import('./screens/ball.js'));
route(/^\/compare$/, 'arsenal', () => import('./screens/compare.js'));
route(/^\/add-ball$/, 'arsenal', () => import('./screens/addball.js'));
route(/^\/team$/, 'bag', () => import('./screens/team.js'));
route(/^\/conduct$/, 'bag', () => import('./screens/conduct.js'));
route(/^\/drill-card$/, 'bag', () => import('./screens/drillscan.js'));
route(/^\/prep$/, 'bag', () => import('./screens/prep.js'));
route(/^\/me\/drill-card$/, 'me', () => import('./screens/drillscan.js'));
// Bag tab: the bag builder (front door). Arsenal tab: the Armory (#/arsenal; the old #/bag?view=all still renders it under the Arsenal tab).
route(/^\/arsenal$/, 'arsenal', () => import('./screens/arsenal.js'));   // PRODUCT_SPINE: the arsenal manager is its own place (was #/bag?view=all, still works)
// v81 speed: the front door (#/bag) loads only the bag builder; the old #/bag?view=all loads only the Armory (was both, every time: 8 modules, ~39 KB).
const BAG_SCREEN = { render: o => (o.query && o.query.get('view') === 'all' ? import('./screens/arsenal.js') : import('./screens/bag.js')).then(m => m.render(o)) };
route(/^\/bag$/, (p, q) => (q && q.get('view') === 'all' ? 'arsenal' : 'bag'), () => Promise.resolve(BAG_SCREEN));
route(/^\/learn$/, 'learn', () => import('./screens/learn.js'));
route(/^\/learn\/patterns$/, 'learn', () => import('./screens/patterns.js'));
route(/^\/learn\/lane-model$/, 'learn', () => import('./screens/learn.js').then(m => ({ render: m.renderModel })));   // v119 P2-4: same Learn module, no new module
route(/^\/pattern\/([\w.-]+)$/, 'learn', () => import('./screens/pattern.js'));
route(/^\/glossary$/, 'learn', () => import('./screens/help.js'));
route(/^\/guide$/, 'learn', () => import('./screens/help.js'));
route(/^\/results$/, 'results', () => import('./screens/sessions.js'));
route(/^\/session\/([\w.%-]+)$/, 'results', () => import('./screens/session.js'));
route(/^\/card$/, 'results', () => import('./screens/card.js'));
route(/^\/wrapped$/, 'results', () => import('./screens/wrapped.js'));
route(/^\/me$/, 'me', () => import('./screens/more.js'));
route(/^\/me\/usage$/, 'me', () => import('./screens/usage.js'));   // Now item 5: local flags, smoke tests, on-device counts
route(/^\/kit$/, 'me', () => import('./screens/kit.js'));
route(/^\/import$/, 'me', () => import('./screens/import.js'));
route(/^\/welcome$/, null, () => import('./screens/welcome.js'));
route(/^\/tonight$/, 'tonight', () => import('./screens/tonight.js'));
route(/^\/bowl$/, 'bowl', () => import('./screens/tonight.js').then(m => ({ render: o => m.render(Object.assign({}, o, { bowl: true })) })));
// Old hashes land on their new home (IA_PLAN §7 P2).
redirect(/^\/building$/, '/bag');   // PRODUCT_SPINE: the old home now opens the front door (tonight's bag)
redirect(/^\/game$/, '/bowl');
redirect(/^\/sessions$/, '/results');

redirect(/^\/more$/, '/me');
redirect(/^\/patterns$/, '/learn/patterns');
// tab bar / rail. HOME_GAME_FLOW (owner 2026-11-10: "the building, then the scoring page should be an in-game page"): the Building
// (#/tonight) is home; scoring (#/bowl) is a focused game page with no tab of its own and no tab bar, entered from the Building.
// PRODUCT_SPINE (owner 2026-11-11, t115/t116: "bag building first, then arsenal manager, then the strike finder, then a log book;
// everything a max three clicks away"): the four tabs ARE the spine, in that order. The Bag (#/bag) is the front door. Strike line
// is the old Building (#/tonight: where, start line, Strike line, Start bowling); scoring (#/bowl) sits inside the night.
// Learn and the Glossary moved off the tab bar: Help "?" and Me (top right) on every spine screen, Learn from Me and from Strike line.
// Click-depth map and exceptions: docs/PRODUCT_SPINE.md.
const TABS = [['bag', 'Bag', 'bag'], ['arsenal', 'Arsenal', 'arsenal'], ['tonight', 'Strike line', 'target'], ['results', 'Log book', 'results']];
const nav = $('#tabs');
nav.innerHTML = TABS.map(([k, l, ic]) => `<a class="tab" href="#/${k}" data-tab="${k}">${icon(ic)}<span>${l}</span></a>`).join('');
function setTab(t) { $$('.tab', nav).forEach(a => { if (a.dataset.tab === t) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); document.body.dataset.tab = t || 'none'; }
// first run: skippable onboarding (existing v1 users with saved state skip it automatically)
if (!profile() && !prefs().onboarded && !rawGet('ap_state') && !location.hash) history.replaceState(null, '', '#/welcome');
// Owner bug 2026-10-24 ("the help feature does nothing, I can't find any '?'"): a "?" switch in every app bar (not Welcome).
// HOME_GAME_FLOW v70: Lane and Target opened from the game page stay "in the game": no tab bar, no Help or Me, one "<- Game" button.
// The game context starts on #/bowl (or a ?game=1 deep link to Lane/Target) and ends on any other screen. Opened from the Building
// or Learn, Lane and Target keep the normal tab bar.
const GAME_CTX = 'ap_game_ctx', GAME_TOOLS = new Set(['/lane', '/target']);
let firstDecor = true;
function gameContext(path) {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  // A fresh visit straight to Lane/Target is out of the game; a reload of an in-game tool stays in it.
  if (firstDecor) { firstDecor = false; const nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
    if (GAME_TOOLS.has(path) && q.get('game') !== '1' && nav.type !== 'reload') sessionStorage.removeItem(GAME_CTX); }
  if (path === '/bowl' || (GAME_TOOLS.has(path) && q.get('game') === '1')) sessionStorage.setItem(GAME_CTX, '1');
  else if (!GAME_TOOLS.has(path)) sessionStorage.removeItem(GAME_CTX);
  return GAME_TOOLS.has(path) && sessionStorage.getItem(GAME_CTX) === '1';
}
function titleClipped(h1) {
  if (!h1) return false;
  if (h1.scrollWidth > h1.clientWidth + 1) return true;   // v91: was >=, which is always true, so the emblem never showed
  // Flex titles with overflow:hidden + ellipsis can report equal scroll/client widths while the letters are still cut off.
  const cs = getComputedStyle(h1), probe = document.createElement('span');
  probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;left:0;top:0;margin:0;padding:0;border:0';
  probe.style.fontFamily = cs.fontFamily; probe.style.fontSize = cs.fontSize;
  probe.style.fontWeight = cs.fontWeight; probe.style.fontStyle = cs.fontStyle;
  probe.style.letterSpacing = cs.letterSpacing; probe.style.fontStretch = cs.fontStretch;
  probe.textContent = (h1.textContent || '').trim();
  document.body.append(probe); const w = probe.offsetWidth; probe.remove();
  return w > h1.clientWidth + 1;
}
setDecorate((el, path) => {
  if (/^\/(me|learn|guide|glossary)$/.test(path) && !el.querySelector('#siteFoot')) el.append(siteFooter());
  UX.count('screen.' + (path.split('/')[1] || 'tonight'));
  const inGame = gameContext(path);
  document.body.toggleAttribute('data-ingame', inGame);
  if (inGame) {   // in-game tool: its own bar keeps only the tool's controls plus the way back to the game
    const bar = el.querySelector('.appbar');
    if (bar && !bar.querySelector('#gameBack')) {
      const gb = Object.assign(document.createElement('a'), { className:'btn ghost sm game-back', id:'gameBack', href:'#/bowl', textContent:'\u2190 Game' });
      gb.setAttribute('aria-label', 'Back to the game');
      const acts = path === '/lane' && bar.querySelector('.appbar-actions');   // Lane: beside its tools, so the ball header keeps its row
      if (acts) acts.prepend(gb); else bar.prepend(gb);
    }
    return;
  }
  if (path === '/welcome' || path === '/bowl' || location.hash.startsWith('#/bowl')) return;   // the game page keeps only its own Leave button (no Help, no Me)
  const bar = el.querySelector('.appbar'); if (!bar || bar.querySelector('#helpToggle')) return;
  const t = helpToggle(() => go(location.hash || '#/tonight', { replace:true })), acts = bar.querySelector('.appbar-actions');
  if (acts) acts.prepend(t); else bar.append(t);
  // IA P2: "Me" (profile and settings) top-right on every screen; it replaces the More tab.
  if (path !== '/me') { const me = Object.assign(document.createElement('a'), { className:'icon-btn me-btn', id:'meBtn', href:'#/me', innerHTML:icon('me') }); me.setAttribute('aria-label', 'Me: profile and settings'); t.after(me); }
  // Feedback (owner t163u): one tap from the main screens where the top bar has room (Me has its own card). Not on the game page, Lane or Target (see above).
  if (!/^\/(me|lane|target)$/.test(path)) { const h0 = bar.offsetHeight, fb = Object.assign(document.createElement('button'), { className:'icon-btn fb-btn', id:'fbBtn', type:'button', innerHTML:icon('chat'), onclick:() => import('./feedback.js').then(m => m.openFeedback()) }); fb.setAttribute('aria-label', 'Send feedback'); fb.setAttribute('aria-haspopup', 'dialog'); t.before(fb);
    // Only where it fits: if the bar would grow (a title or the actions wrap) or a title would be cut, the screen keeps just Me (Feedback is the first card there, 2 taps).
    const h1 = bar.querySelector('h1'); if (bar.offsetHeight > h0 + 1 || (h1 && h1.scrollWidth > h1.clientWidth + 1)) fb.remove(); }
  // After Help, Me and Feedback are in the bar, add Echo Stitch only when it still fits. Welcome still shows Ball Key Echo at 48 px.
  if (!bar.querySelector('.brand-mark')) {
    const h0 = bar.offsetHeight, w0 = document.documentElement.scrollWidth;
    const mark = brandMark({ size: 28, stitch: true, decorative: true });
    const hook = bar.querySelector('.arm-titles, h1.title');
    if (hook) bar.insertBefore(mark, hook); else bar.prepend(mark);
    const h1 = bar.querySelector('h1:not(.sr-only)') || bar.querySelector('h1');
    if (bar.offsetHeight > h0 + 1 || document.documentElement.scrollWidth > Math.max(w0, innerWidth) + 1 || titleClipped(h1)) mark.remove();
    else {
      // v91: layout can settle after this first measure (fonts, late header buttons); drop the emblem if the title ends up cut, never the title.
      const recheck = () => { if (mark.isConnected && (h1 ? h1.scrollWidth > h1.clientWidth + 1 : false)) mark.remove(); };
      requestAnimationFrame(() => requestAnimationFrame(recheck)); setTimeout(recheck, 400);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(recheck);
      // A text-size change (Me > Text size, or a restored profile) re-flows the bar after this measure: re-check then too.
      const mo = new MutationObserver(() => { requestAnimationFrame(recheck); if (!mark.isConnected) mo.disconnect(); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-text'] });
    }
  }
  if (fbRaw().includes('"surveyDue":true')) import('./feedback.js').then(m => m.maybeSurvey()).catch(() => {});
});
// Feedback state (js/feedback.js) is read here as a string so the module loads only when something needs it.
function fbRaw() { try { return localStorage.getItem('ap_fb') || ''; } catch (e) { return ''; } }
// Crash reports: OFF unless the bowler turned them on in Me > Privacy. Then the scrubbed error goes to our API (rate-limited there and here).
const fbErr = (kind, err, msg) => { if (fbRaw().includes('"crash":true')) import('./feedback.js').then(m => m.reportError(kind, err, msg)).catch(() => {}); };
addEventListener('error', e => fbErr('error', e.error, e.message));
addEventListener('unhandledrejection', e => fbErr('rejection', e.reason));
// Do not preload Lane + Tonight + their model tools on every Me/Welcome visit.
// These same-origin hints shorten the selected route's graph without fetching unrelated screens.
const routePreloads = { __proto__:null,
  // v81 speed: each list is exactly the route screen's static import closure minus the shell (index.html) and BOOT_REST, so the
  // browser fetches the whole graph in one flat round instead of one level per round trip, and nothing the route does not use.
  // tests/data/preload_routes.test.mjs recomputes the closures and fails when a list drifts. Exception, measured: Lane and Target
  // keep their short v80 lists (the full Lane closure made Lighthouse's Lane LCP ~0.26 s worse in 6 of 6 runs); the test allows them a subset.
  '/me':['screens/more','account','data/team','data/account','screens/account','cc/hand','ctl'],
  '/welcome':['screens/welcome','cc/ownership','cc/addball','cc/bag','cc/rank','cc/model','data/match','data/spec_catalog','ctl','cc/hand'],
  '/tonight':['screens/tonight','cc/hand','cc/line','cc/model','cc/night','cc/quicklog','cc/rank','cc/scoreui','cc/target','labels','patdata'],
  '/arsenal':['screens/arsenal','cc/keep','cc/status','cc/bag','cc/rank','cc/bagedit','cc/armory','labels','screens/pickers','cc/provenance','ctl','cc/hand'],
  '/bag':['screens/bag','screens/status','cc/status','cc/bag','cc/rank','patdata','cc/night','cc/quicklog','cc/bagedit','cc/advisor'],
  '/lane':['screens/lane','lane','deck','ctl','labels','screens/pickers'],
  '/target':['screens/target','lane','cc/target'],
  '/results':['screens/sessions','cc/nightdone','screens/session','cc/hand','screens/corner','cc/corner','cc/card','cc/quicklog','cc/rank','screens/gametotal','cc/night','cc/status','cc/bag','cc/gametotal','cc/drill','cc/center','screens/fixgame','cc/fix','data/csv','data/validate','labels','cc/nightsheet','cc/league'],
  '/learn':['screens/learn'],
  '/team':['screens/team','data/team','cc/community','cc/card','cc/quicklog','cc/rank','cc/export','cc/status','cc/bag','cc/armory','screens/account','data/account','account']
};
// v101: what Tonight loads only once an arsenal exists (screens/tonight.js heavy()). A first visit (nothing saved, no onboarding) skips them,
// a returning visit warms them together with the route, as before. Not part of routePreloads: the test checks that list against static imports.
const lazyPreloads = Object.assign(Object.create(null), { '/tonight': ['cc/nightdone','screens/hand','screens/status','screens/gametotal','cc/status','cc/bag','cc/gametotal','cc/bagedit','cc/drill','cc/card','cc/ownpat','cc/center','cc/league','cc/advisor','cc/fix'] });
// The event log and what it needs: not part of the first paint, needed by every screen right after it.
const BOOT_REST = ['hub', 'data/db', 'data/idb', 'data/seed', 'data/migrate', 'data/schema', 'data/scoring', 'data/project', 'data/foundation', 'data/events', 'data/privacy'];
const initialPath = location.hash.replace(/^#/, '').split('?')[0] || '/bag';
function hintRoute() {
  const key = initialPath === '/bowl' ? '/tonight' : initialPath, returning = !!(profile() || prefs().onboarded || rawGet('ap_state'));
  for (const name of [...BOOT_REST, ...(routePreloads[key] || []), ...(returning ? lazyPreloads[key] || [] : [])]) {
    const link = document.createElement('link'); link.rel = 'modulepreload'; link.href = 'js/' + name + '.js'; document.head.append(link);
  }
}
// v95 LH: Me's LCP is #acctPitch, two seconds after the shell. Hint its short graph now so that card
// is already in flight during the first paint; other routes keep the v80 delay.
hintRoute();
// v80 (owner t150u, speed): the shell (tab bar) paints first; the route's preloads and the router start one frame later, so the
// first paint competes with nothing but the shell's own files. The timer is the fallback for a page opened in a background tab.
const firstScreen = new Promise(resolve => {
  let started = false;
  const go1 = () => {
    if (started) return; started = true;
    PERF.mark('main.evaluated');
    resolve(start($('#view'), setTab));
  };
  requestAnimationFrame(() => setTimeout(go1, 0)); setTimeout(go1, 300);
});
startSync();
// Feedback waiting to send, or opt-in counts on: send after the first screen paints (never on the game page; feedback.js checks).
firstScreen.then(() => { const r = fbRaw(); if (/"queue":\[\{|"usage":true/.test(r)) setTimeout(() => import('./feedback.js').then(m => m.boot()).catch(() => {}), 1500); });
// v1 event log opens after first paint (IndexedDB; never blocks the lane)
import('./hub.js').then(m => m.ready()).catch(e => console.error(e));
// service worker with prompt-to-update
if ('serviceWorker' in navigator && /^https:|^http:\/\/localhost/.test(location.protocol + '//' + location.host)) {
  // Bulk offline caching starts after the actual first screen paints, not while
  // route modules and privacy controls compete for a cold connection.
  firstScreen.then(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))))
    .then(() => navigator.serviceWorker.register('sw.js')).then(reg => {
    const prompt = w => { if (document.querySelector('#qlPad')) return; toast('A new version is ready.', { ms:15000, action:{ label:'Refresh', run:() => w.postMessage('skip') } }); };
    if (reg.waiting && navigator.serviceWorker.controller) prompt(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w && w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) prompt(w); }); });
  }).catch(() => {});
  const hadCtl = !!navigator.serviceWorker.controller; let reloaded = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (reloaded || !hadCtl) return; reloaded = true; location.reload(); });
}
PERF.painted.then(() => { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l); });
window.addEventListener('offline', () => toast('Offline. Saved data and cached tools work; optional sync waits for a connection.'));
