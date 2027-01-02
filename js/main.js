import { restoreState, startSync, deviceId, prefs, setPrefs, profile, rawGet } from './store.js';
import { route, redirect, start, go, setDecorate } from './router.js';
import { helpToggle } from './screens/help.js';
import { $, $$, toast, icon, brandMark, siteFooter } from './ui.js';
import { listenInstall, isStandalone, askPersist } from './cc/protect.js';
import { applyTextSize, applyAlley } from './cc/wake.js';
import * as PERF from './perf.js';
import * as UX from './cc/ux.js';   // Now item 5: on-device counts only (localStorage ap_ux, never synced)
export const DEFAULT_BRAND = 'wraith';
export const CUSTOM_THEMES = ['fun', 'girly', 'wraith', 'professional', 'casual', 'retro', 'golden', 'unicorn', 'athletic', 'space'];
export const BRANDS = ['fun', 'girly', 'wraith', 'professional', 'casual', 'retro', 'golden', 'unicorn', 'athletic', 'space', 'pine', 'maple', 'night', 'heritage'];
const FRESH = !rawGet('ap_prefs') && !rawGet('ap_state') && !profile();
if (FRESH) setPrefs({ brand:'casual', theme:'light' });   // v123: Heritage is the new-bowler face; existing installs keep their look
export function applyTheme(t = prefs().theme || 'dark', b = prefs().brand) {
  const dark = t === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : t !== 'light';
  const el = document.documentElement;
  el.dataset.theme = dark ? 'dark' : 'light'; el.dataset.brand = BRANDS.includes(b) ? b : DEFAULT_BRAND;
  const m = document.querySelector('meta[name=theme-color]'); if (m) m.content = getComputedStyle(el).getPropertyValue('--bg').trim() || (dark ? '#0B0F0D' : '#F3F5F8');
}
applyTextSize(prefs().textSize); applyAlley(prefs().alley === true); applyTheme(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme());
restoreState(); deviceId();
listenInstall(() => UX.count('app.installed')); if (isStandalone()) askPersist();
route(/^\/lane$/, 'tonight', () => import('./screens/lane.js'));
route(/^\/target$/, 'tonight', () => import('./screens/target.js'));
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
route(/^\/arsenal$/, 'arsenal', () => import('./screens/arsenal.js'));   // PRODUCT_SPINE: the arsenal manager is its own place (was #/bag?view=all, still works)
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
route(/^\/home$/, 'home', () => import('./screens/more.js').then(m => ({ render: m.renderHome })));
route(/^\/activity$/, 'activity', () => import('./screens/more.js').then(m => ({ render: m.renderActivity })));
route(/^\/me$/, 'me', () => import('./screens/more.js'));
route(/^\/me\/usage$/, 'me', () => import('./screens/usage.js'));   // Now item 5: local flags, smoke tests, on-device counts
route(/^\/kit$/, 'me', () => import('./screens/kit.js'));
route(/^\/import$/, 'me', () => import('./screens/import.js'));
route(/^\/welcome$/, null, () => import('./screens/welcome.js'));
route(/^\/tonight$/, 'tonight', () => import('./screens/tonight.js'));
route(/^\/bowl$/, 'bowl', () => import('./screens/tonight.js').then(m => ({ render: o => m.render(Object.assign({}, o, { bowl: true })) })));
route(/^\/family$/, 'bowl', () => import('./screens/tonight.js').then(m => ({ render: o => m.render(Object.assign({}, o, { bowl: true, family: true })) })));   // v147: Family & Friends night on one phone (same module, no new JS file)
redirect(/^\/building$/, '/bag');   // PRODUCT_SPINE: the old home now opens the front door (tonight's bag)
redirect(/^\/game$/, '/bowl');
redirect(/^\/sessions$/, '/results');

redirect(/^\/more$/, '/me');
redirect(/^\/patterns$/, '/learn/patterns');
const TABS = [['home', 'Home', 'building'], ['bag', 'Bag', 'bag'], ['arsenal', 'Arsenal', 'arsenal'], ['tonight', 'Strike line', 'target'], ['results', 'Log book', 'results']];
const nav = $('#tabs');
nav.innerHTML = TABS.map(([k, l, ic]) => `<a class="tab" href="#/${k}" data-tab="${k}">${icon(ic)}<span>${l}</span></a>`).join('');
function setTab(t) { $$('.tab', nav).forEach(a => { if (a.dataset.tab === t) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); document.body.dataset.tab = t || 'none'; }
if (!profile() && !prefs().onboarded && !rawGet('ap_state') && !location.hash) history.replaceState(null, '', '#/welcome');
const GAME_CTX = 'ap_game_ctx', GAME_TOOLS = new Set(['/lane', '/target']);
let firstDecor = true;
function gameContext(path) {
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  if (firstDecor) { firstDecor = false; const nav = (performance.getEntriesByType && performance.getEntriesByType('navigation')[0]) || {};
    if (GAME_TOOLS.has(path) && q.get('game') !== '1' && nav.type !== 'reload') sessionStorage.removeItem(GAME_CTX); }
  if (path === '/bowl' || (GAME_TOOLS.has(path) && q.get('game') === '1')) sessionStorage.setItem(GAME_CTX, '1');
  else if (!GAME_TOOLS.has(path)) sessionStorage.removeItem(GAME_CTX);
  return GAME_TOOLS.has(path) && sessionStorage.getItem(GAME_CTX) === '1';
}
function titleClipped(h1) {
  if (!h1) return false;
  if (h1.scrollWidth > h1.clientWidth + 1) return true;   // v91: was >=, which is always true, so the emblem never showed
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
  if (path !== '/me') { const me = Object.assign(document.createElement('a'), { className:'icon-btn me-btn', id:'meBtn', href:'#/me', innerHTML:icon('me') }); me.setAttribute('aria-label', 'Me: profile and settings'); t.after(me); }
  if (!/^\/(home|me|lane|target)$/.test(path)) { const h0 = bar.offsetHeight, fb = Object.assign(document.createElement('button'), { className:'icon-btn fb-btn', id:'fbBtn', type:'button', innerHTML:icon('chat'), onclick:() => import('./feedback.js').then(m => m.openFeedback()) }); fb.setAttribute('aria-label', 'Send feedback'); fb.setAttribute('aria-haspopup', 'dialog'); t.before(fb);
    const h1 = bar.querySelector('h1'); if (bar.offsetHeight > h0 + 1 || (h1 && h1.scrollWidth > h1.clientWidth + 1)) fb.remove(); }
  if (!bar.querySelector('.brand-mark')) {
    const h0 = bar.offsetHeight, w0 = document.documentElement.scrollWidth;
    const markSvg = brandMark({ size: 28, stitch: true, decorative: true });
    const mark = path === '/home' ? markSvg : Object.assign(document.createElement('a'), { className:'brand-mark-link', id:'homeBtn', href:'#/home' });
    if (mark !== markSvg) { mark.setAttribute('aria-label', 'Home'); mark.append(markSvg); }
    const hook = bar.querySelector('.arm-titles, h1.title');
    if (hook) bar.insertBefore(mark, hook); else bar.prepend(mark);
    const h1 = bar.querySelector('h1:not(.sr-only)') || bar.querySelector('h1');
    if (bar.offsetHeight > h0 + 1 || document.documentElement.scrollWidth > Math.max(w0, innerWidth) + 1 || titleClipped(h1)) mark.remove();
    else {
      const recheck = () => { if (mark.isConnected && (h1 ? h1.scrollWidth > h1.clientWidth + 1 : false)) mark.remove(); };
      requestAnimationFrame(() => requestAnimationFrame(recheck)); setTimeout(recheck, 400);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(recheck);
      const mo = new MutationObserver(() => { requestAnimationFrame(recheck); if (!mark.isConnected) mo.disconnect(); });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-text'] });
    }
  }
  if (fbRaw().includes('"surveyDue":true')) import('./feedback.js').then(m => m.maybeSurvey()).catch(() => {});
});
function fbRaw() { try { return localStorage.getItem('ap_fb') || ''; } catch (e) { return ''; } }
const fbErr = (kind, err, msg) => { if (fbRaw().includes('"crash":true')) import('./feedback.js').then(m => m.reportError(kind, err, msg)).catch(() => {}); };
addEventListener('error', e => fbErr('error', e.error, e.message));
addEventListener('unhandledrejection', e => fbErr('rejection', e.reason));
const routePreloads = { __proto__:null,
  '/me':['screens/more','cc/drillcard','account','data/team','data/account','screens/account','cc/hand','ctl'],
  '/welcome':['screens/welcome','cc/drillcard','cc/ownership','cc/addball','cc/bag','cc/rank','cc/model','data/match','data/spec_catalog','ctl','cc/hand'],
  '/tonight':['screens/tonight','cc/hand','cc/line','cc/model','cc/night','cc/quicklog','cc/rank','cc/scoreui','cc/target','labels','patdata'],
  '/arsenal':['screens/arsenal','cc/keep','cc/status','cc/bag','cc/rank','cc/bagedit','cc/armory','labels','screens/pickers','cc/provenance','ctl','cc/hand','cc/model','cc/night','cc/quicklog','patdata'],
  '/bag':['screens/bag','screens/status','cc/status','cc/bag','cc/rank','patdata','cc/night','cc/quicklog','cc/bagedit','cc/advisor'],
  '/lane':['screens/lane','lane','deck','ctl','labels','screens/pickers'],
  '/target':['screens/target','lane','cc/target'],
  '/results':['screens/sessions','screens/cards','cc/nightdone','cc/card','cc/quicklog','cc/rank','data/csv','data/validate','labels','cc/nightsheet','cc/league'],
  '/learn':['screens/learn'],
  '/team':['screens/team','cc/drillcard','data/team','cc/community','cc/card','cc/quicklog','cc/rank','cc/export','cc/status','cc/bag','cc/armory','screens/account','data/account','account']
};
const lazyPreloads = Object.assign(Object.create(null), { '/tonight': ['cc/nightdone','screens/cards','cc/nightsheet','data/csv','data/validate','screens/hand','screens/status','screens/gametotal','cc/status','cc/bag','cc/gametotal','cc/bagedit','cc/drill','cc/card','cc/ownpat','cc/center','cc/league','cc/advisor','cc/fix'] });
const BOOT_REST = ['hub', 'data/db', 'data/idb', 'data/seed', 'data/migrate', 'data/schema', 'data/scoring', 'data/project', 'data/foundation', 'data/events', 'data/privacy'];
const initialPath = location.hash.replace(/^#/, '').split('?')[0] || '/bag';
function hintRoute() {
  const key = initialPath === '/bowl' ? '/tonight' : initialPath, returning = !!(profile() || prefs().onboarded || rawGet('ap_state'));
  for (const name of [...BOOT_REST, ...(routePreloads[key] || []), ...(returning ? lazyPreloads[key] || [] : [])]) {
    const link = document.createElement('link'); link.rel = 'modulepreload'; link.href = 'js/' + name + '.js'; document.head.append(link);
  }
}
hintRoute();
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
firstScreen.then(() => { const r = fbRaw(); if (/"queue":\[\{|"usage":true/.test(r)) setTimeout(() => import('./feedback.js').then(m => m.boot()).catch(() => {}), 1500); });
import('./hub.js').then(m => m.ready()).catch(e => console.error(e));
if ('serviceWorker' in navigator && /^https:|^http:\/\/localhost/.test(location.protocol + '//' + location.host)) {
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
