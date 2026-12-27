import { START } from '../engine.js';
import * as PERF from '../perf.js';
import { fmtHalf } from '../labels.js';
import { h, icon, toast, segmented, sheet, APP_NAME, brandMark } from '../ui.js';
import { go, retab } from '../router.js';
import { ready, proj, add, addMany, loadStarter } from '../hub.js';
import { isExampleOwned } from '../data/seed.js';   // v137: Example badge follows present bag contents
import { on, today, deviceId, prefs, setPrefs, profile, app, saveState } from '../store.js';
import { balls, specOK } from '../data.js';
import { mkEvent, voidEvent } from '../data/events.js';
import { playOrder } from '../data/scoring.js';
import * as Q from '../cc/quicklog.js';
import * as R from '../cc/rank.js';
import { loadIndex } from '../patdata.js';
import { catOf, ballFor, ballKey } from '../cc/cats.js';
import { standOf, lineFor } from '../cc/line.js';
import { openNight, newNightId, dayKey } from '../cc/night.js';
import * as PR from '../cc/protect.js';
import * as WK from '../cc/wake.js';
import { applyTheme } from '../main.js';
import * as hub from '../hub.js';
const exBadge = () => h('span', { class:'pill ex-badge', 'data-example':'', text:'Example' });
const exOwned = id => isExampleOwned((hub.proj().owned || {})[id]);
import { helpDot, withHelp } from './help.js';
import * as HAND from '../cc/hand.js';
import * as UX from '../cc/ux.js';   // Now item 5: on-device counts + local flags
import { TAP_GUARD_MS, tapIgnoredMessage } from '../cc/scoreui.js';
// v101 (speed): what only the full page needs (the bag, advice, the swap sheet, recap, drills, league) loads after the empty-state
// check, so a first visit ("Your arsenal is empty") does not fetch ~20 modules it never runs. render() awaits heavy() before the first
// full draw; draw() re-checks, so loading an example arsenal from the empty page works too. main.js warms these for returning users.
let FX, A, packList, isSpareBall, sessionsOf, recapOf, warmupStepsFor, RESET_STEPS, RESET_MAX_SECS, realFitnessEvents, sessionActivitySummary, LG, CM, OP, DR, ST, openSwapSheet, swapNeedsReady, BE, gameTotalButton, handAsk, handLine, ND, HEAVY = null, heavyDone = false;
const heavy = () => HEAVY || (HEAVY = Promise.all([import('../cc/fix.js'), import('../cc/advisor.js'), import('../cc/bag.js'), import('../cc/card.js'), import('../cc/league.js'), import('../cc/center.js'), import('../cc/ownpat.js'),
  import('../cc/drill.js'), import('../cc/status.js'), import('./status.js'), import('../cc/bagedit.js'), import('./gametotal.js'), import('./hand.js'), import('../cc/nightdone.js')])
  .then(([fx, a, bag, card, lg, cm, op, dr, st, sw, be, gt, hd, nd]) => { FX = fx; A = a; ({ packList, isSpareBall } = bag); ({ sessionsOf, recapOf, warmupStepsFor, RESET_STEPS, RESET_MAX_SECS, realFitnessEvents, sessionActivitySummary } = card); LG = lg; CM = cm; OP = op; DR = dr; ST = st;
    ({ openSwapSheet, swapNeedsReady } = sw); BE = be; ({ gameTotalButton } = gt); ({ handAsk, handLine } = hd); ND = nd; heavyDone = true; }));
export { TAP_GUARD_MS, tapIgnoredMessage };
export { standOf };
const short = n => String(n || '').replace(/^(Radical|Storm|Hammer|900 Global|Columbia 300|Roto Grip|Motiv)\s+/, '');
// F03: the Lane screen's ball follows Tonight's pick (or the ball in hand on Bowl). Quiet: no events, Lane reads app.ball on open.
const laneBall = x => { const c = x && (ballFor(x.id) || x.cat); if (c && ballKey(app.ball) !== ballKey(c)) { app.ball = c; saveState(); } };
const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const provChip = (prov, label) => h('span', { class: 'prov', 'data-prov': prov || null, text: label });
const SRC_PROV = { [R.SRC.assumed]: 'assumed', [R.SRC.model]: 'model', [R.SRC.spec]: 'manufacturer', [R.SRC.usbc]: 'usbc', [R.SRC.bowl]: 'usbc', [R.SRC.tag]: 'catalog' };
// v147 Family & Friends: the open family night is the newest unended kind 'family' session (openNight only looks at kind 'tonight',
// so a family night never takes over the solo night, and the solo night never takes over a family night).
export function openFamily(P) {
  let best = null;
  for (const s of Object.values((P && P.sessions) || {})) {
    if (!s || s.kind !== 'family' || s.ended) continue;
    const t = Math.max(s.ts || 0, s.editTs || 0);
    if (!best || t > best.t) best = { id: s.id, t };
  }
  return best ? best.id : null;
}
export function newFamilyId(P, now = Date.now()) {
  const d = dayKey(now); let n = 1; while ((P.sessions || {})['family-' + d + '-' + n]) n++; return 'family-' + d + '-' + n;
}
export const LEFT_KEY = 'ap_left_game';   // set by Leave: Strike line does not bounce back into an open game this tab session
// After the game only. Locked to the quiet card (simulated 10-person panel, 2026-11-29). Never shown mid-scoring.
export function perfectGameEl(game, onDismiss) {
  const score = h('p', { class: 'perfect-score', id: 'ql300Score', text: '300' });
  const line = h('p', { class: 'perfect-line small', id: 'ql300Line', text: game ? `A perfect game · game ${game}.` : 'A perfect game.' });
  const go = h('button', { class: 'btn ghost', id: 'ql300Dismiss', onclick: onDismiss }, 'Continue');
  return h('div', { id: 'ql300', role: 'status' }, brandMark({ size: 48, decorative: true }), score, line, go);
}

let IDX = null, TERT = null;
// The bowler's hand: only what they told us (cc/hand.js; owner 2026-10-24: no auto-detection). Unset reads boards right-handed.
export const handOf = () => HAND.handOr();
export async function render(o = {}) {
  const t0 = performance.now();
  // IA P1.5: Tonight plans the night (bag, start line, who's bowling); the score pad lives on #/bowl ("Start bowling").
  // #/tonight with a night in progress goes straight to #/bowl (replaceState: no second render) unless the bowler tapped Leave.
  // #/tonight?lanes=1 (Bag top "Oil & lanes"): open the lane setup straight away.
  const lanesAsk = !!(o.query && o.query.get('lanes'));
  let BOWL = !!o.bowl, drawn = false, extraOpen = lanesAsk;
  const shareHere = new Set(), shareDone = new Set();   // nights whose one share offer this screen is showing / has closed
  await ready();
  if (Object.keys(proj().owned).length) await heavy();
  const FAMILY = !!o.family;   // v147: Family & Friends night on one phone (#/family): its own session (kind 'family'), never the solo night
  let sid = FAMILY ? (openFamily(proj()) || newFamilyId(proj())) : openNight(proj()) || newNightId(proj());
  // The current night: stays put across midnight; a new one only after "End night" (or 4 h idle on the next open).
  const curSid = () => { if (FAMILY) return sid; const s = proj().sessions[sid]; if (s && s.ended) sid = openNight(proj()) || newNightId(proj()); return sid; };
  const body = h('div', { class: 'stack', id: 'tonightBody' });
  const net = h('span', { class: 'pill net-chip', id: 'netChip', role: 'status', hidden: navigator.onLine, text: 'Offline \u00b7 saved on this phone' });
  // HOME_GAME_FLOW (docs/HOME_GAME_FLOW.md): #/tonight is the Building (home base); #/bowl is the game page: its own bar with a
  // Leave button, no tab bar, no Help or Me. Leaving keeps the night open; the Building offers "Back to the game".
  const actBtn = h('a', { class: 'icon-btn', id: 'tnActivityBtn', href: '#/activity', hidden: !BOWL, 'aria-label': 'Activity and Apple Health' }); actBtn.innerHTML = icon('activity');
  const leave = h('button', { class: 'btn ghost sm', id: 'tnLeave', hidden: !BOWL, 'aria-label': FAMILY ? 'Back to Home (this night stays saved on this phone)' : 'Back to Strike line (your night stays open)', onclick: () => { if (FAMILY) return go('#/home'); sessionStorage.setItem(LEFT_KEY, '1'); go('#/tonight'); } }, FAMILY ? 'Home' : '\u2190 Strike line');
  const gamePill = h('span', { class: 'pill game-pill', id: 'tnGamePill', hidden: !BOWL, text: 'In the game' });
  const wraithBtn = h('button', { class: 'btn ghost sm wraith-toggle', id: 'tnWraith', type: 'button', hidden: !BOWL, onclick: () => { const next = WK.toggleWraithPrefs(prefs()); setPrefs(next); applyTheme(next.theme, next.brand); paintWraith(); } });
  const paintWraith = () => { const on = WK.isWraithMode(prefs()); wraithBtn.setAttribute('aria-pressed', String(on)); wraithBtn.setAttribute('aria-label', on ? 'Turn Wraith Mode off' : 'Turn Wraith Mode on'); wraithBtn.textContent = on ? 'Wraith on' : 'Wraith'; };
  paintWraith();
  const bar = h('header', { class: 'appbar' + (BOWL ? ' game-bar' : '') }, h('h1', { class: 'title', id: 'tnTitle', text: FAMILY ? 'Family & Friends' : BOWL ? 'Game' : 'Strike line' }), h('div', { class: 'appbar-actions' }, net, gamePill, actBtn, wraithBtn, leave));
  // v148: live Apple Health strip (steps / heart rate) above the game. Hidden unless the on-device iOS bridge returns real data.
  const liveStrip = h('p', { class: 'live-strip', id: 'bowlLiveStrip', role: 'status', hidden: true });
  const el = h('section', { class: 'screen list-screen' + (BOWL ? ' game-screen' : ''), id: 'tonight' }, bar, BOWL && !FAMILY ? liveStrip : null, body);
  let liveTimer = null, liveBusy = false;
  async function refreshLiveStrip() {
    if (!BOWL || FAMILY || liveBusy || !liveStrip.isConnected) return;
    const p = prefs();
    if (!WK.liveStripEligible(p)) { liveStrip.hidden = true; liveStrip.textContent = ''; return; }
    liveBusy = true;
    try {
      const P = proj(), sid = curSid(), raw = (P.sessions || {})[sid] || {};
      const shots = (P.shots || []).filter(x => x && x.sessionId === sid && x.ts);
      const startMs = Number(raw.startedTs || raw.ts || (shots.length ? Math.min(...shots.map(x => +x.ts)) : 0));
      if (!Number.isFinite(startMs) || startMs <= 0 || raw.ended) { liveStrip.hidden = true; return; }
      const hk = await WK.readHealthWindow(new Date(startMs).toISOString(), new Date(Math.max(Date.now(), startMs + 60000)).toISOString(), p);
      const parts = WK.liveStripParts(hk);
      liveStrip.textContent = '';
      if (!parts) { liveStrip.hidden = true; return; }
      parts.forEach((x, i) => { if (i) liveStrip.append(h('span', { class: 'live-sep', 'aria-hidden': 'true', text: '\u00b7' })); liveStrip.append(h('span', { class: 'live-part', 'data-k': x.k, text: x.text })); });
      liveStrip.setAttribute('aria-label', 'Live from Apple Health: ' + parts.map(x => x.text).join(', '));
      liveStrip.hidden = false;
    } catch (_) { liveStrip.hidden = true; } finally { liveBusy = false; }
  }
  if (BOWL) sessionStorage.removeItem(LEFT_KEY);
  const setNet = () => { net.hidden = navigator.onLine; };
  window.addEventListener('online', setNet); window.addEventListener('offline', setNet);
  const ql = { leave: new Set(), foul: false, tag: null };   // quick-log taps not yet written
  let bagRowsOpen = false, drillOpen = false, swapOpen = null, lastTap = 0, busy = false, moreOpen = false, savedMsg = '', shownMsg = '', frameT0 = 0, edit = null, lastEdit = null, pickFix = false, ballOpen = false, teamOpen = null, hide300 = false, hide300For = 0, warmupStep = 0, warmupSkippedSid = null, resetKey = null, resetSkippedKey = null, resetLeft = 60, resetTimer = null;
  const stopResetTimer = () => { if (resetTimer) { clearInterval(resetTimer); resetTimer = null; } };
  let local = {};   // UI state not yet written (avoids re-render churn while typing)
  const sess = () => Object.assign({ kind: FAMILY ? 'family' : 'tonight', patternSlug: null, ft: null, ml: null, ratio: null, centerId: null, surface: 'unknown', stage: 'fresh', bagId: null, game: 1, pickId: null, reads: [] }, (proj().sessions || {})[curSid()], local);
  async function save(fields) {
    const id = curSid(); fields = Object.assign({ editTs: Date.now() }, fields);
    Object.assign(local, fields);
    const P = proj(), ev = P.sessions[id] ? mkEvent('session.edited', id, { fields }, { deviceId: deviceId(), prov: { kind: 'user' } })
      : mkEvent('session.created', id, Object.assign({ kind: FAMILY ? 'family' : 'tonight', date: dayKey(Date.now()) }, sess(), fields), { deviceId: deviceId(), prov: { kind: 'user' } });
    await addMany([ev]); local = {}; draw();
  }
  const swapIn = (P, bag, from, to) => add('bag.saved', bag.id, BE.swap(P, bag, from, to));
  // F02: the owned ball the throws are credited to (Throwing chip), else the pick.
  function inHand(P, s, cur) {
    if (!s.throwId || (cur && s.throwId === cur.id)) return cur;
    const o = (P.owned || {})[s.throwId]; if (!o) return cur;
    const x = bagOf(P, s).list.find(y => y.ownedId === s.throwId), cat = ballFor(o.id);
    return { id: s.throwId, catalogId: o.catalogId || null, cat, name: x ? x.name : short(o.name || (cat || {}).name || 'Spare ball') };
  }
  // #88 Case A: real (non-example) owned balls added after the example arsenal was loaded, Ready ones only.
  function ownBallsAfterExample(P) {
    let loadedAt = null;
    for (const [id, imp] of Object.entries(P.imports || {})) if (/^example-arsenal(-\d+)?$/.test(id) && !imp.undone && imp.ts != null) loadedAt = loadedAt == null ? imp.ts : Math.min(loadedAt, imp.ts);
    if (loadedAt == null) return [];
    return Object.values(P.owned || {}).filter(o => o && !isExampleOwned(o) && ST.inMyBag(o) && o.createdTs != null && o.createdTs > loadedAt)
      .sort((a, b) => (b.createdTs - a.createdTs)).map(o => o.id);
  }
  function bagOf(P, s) {
    if (!ST) return { bag: null, bags: [], list: [], spare: null };   // v146: heavy modules not loaded yet (zero-ball scoring)
    // P1.1: ONE saved bag. Tonight, the builder and the ball chip all read the latest bag.saved (status.js currentBag).
    const bags = Object.values(P.bags), bag = ST.currentBag(P);
    // P1.3: only what is actually packed (status.js) — a ball moved to Maintenance / Retired drops out at once.
    const ids = bag ? ST.packedIds(P, bag) : Object.values(P.owned).filter(ST.inMyBag).map(o => o.id);
    // Alpha fix 7 (v85): a plastic / polyester ball is the spare ball even when the bag names none, so it is never offered as
    // a weaker hook option ("Spare Ball if it hooks early").
    // #88 Case A: once the bowler adds a ball of their own after loading the example arsenal, that ball joins tonight's
    // bag ahead of the example balls, so a new game is credited to their own ball instead of an example ball.
    for (const id of ownBallsAfterExample(P)) if (!ids.includes(id)) ids.unshift(id);
    const spare = bag && ids.includes(bag.spare) ? bag.spare : ids.find(id => P.owned[id] && isSpareBall(P.owned[id], catOf(P.owned[id].catalogId))) || null;
    const list = ids.filter(id => id !== spare && P.owned[id]).map(id => { const o = P.owned[id]; const c = catOf(o.catalogId);
      return { ownedId: id, catalogId: o.catalogId || null, name: short(o.name || (c && c.name)), benchmark: !!o.benchmark, finish: o.finish || 'factory' }; });
    return { bag, bags, list, spare: spare && P.owned[spare] ? P.owned[spare] : null };
  }
  const gameOf = (P, s, who = 'me') => { const game = s.game || 1, src = who === 'me' ? P.shots : (P.teamShots || []).filter(x => x.who === who), mine = playOrder(src.filter(x => x.sessionId === curSid() && x.frame != null && (x.game || 1) === game));
    return { game, who, mine, st: Q.stateOf(mine.map(x => ({ down: x.down, leave: x.leave || [], foul: !!x.foul }))) }; };
  function enterGameChrome() { el.querySelector('#tnTitle').textContent = 'Game'; requestAnimationFrame(() => { document.title = 'Game \u00b7 ' + APP_NAME; }); bar.classList.add('game-bar'); el.classList.add('game-screen'); leave.hidden = false; gamePill.hidden = false; sessionStorage.removeItem(LEFT_KEY);
    bar.querySelectorAll('#helpToggle, #meBtn, .help-toggle').forEach(x => x.remove()); }
  function draw() {
    const endDraw = PERF.span('tonight.draw');
    if (BOWL && !FAMILY) { refreshLiveStrip(); if (!liveTimer) liveTimer = setInterval(refreshLiveStrip, 30000); }
  // v146: lightweight zero-ball scoring page (house ball). Same pad as the full Bowl page; ball advice loads only if a ball is added.
  const drawHouseBall = (P) => {
    const s = sess(), g = gameOf(P, s);
    body.append(h('div', { class: 'card tn-now', id: 'tnNow' },
      h('p', { class: 'tn-line', id: 'tnNowLine' }, h('b', { text: 'House ball' }), ' ', aimChip(null, null, null))),
      quickLog(P, s, null, bowlerOf(P), handOf(P), null, g, null));
    if (!g.mine.length) body.append(familyLink());   // v147: before the first ball only, so the scoring pad never moves mid-game
    drawn = true;
    endDraw('bowl');
  };
    if (FAMILY) {
      // v147: like the game page, the family header drops Help / Me / Activity so the title fits on one line.
      bar.querySelectorAll('#helpToggle, #meBtn, .help-toggle').forEach(x => x.remove()); actBtn.hidden = true;
      el.classList.add('ff-screen'); gamePill.hidden = true;   // the feedback icon and 'In the game' pill step aside too (CSS), so the header stays one row
      if (!LG) { import('../cc/league.js').then(m => { LG = m; if (el.isConnected) draw(); }).catch(e => console.error(e)); return; }
      body.innerHTML = ''; drawn = true; drawFamily(proj(), sess()); endDraw('family'); return;
    }
    const P = proj(), s = sess(), b = bowlerOf(P), hand = handOf(P);
    const keepOpen = document.getElementById('tnMore'); if (keepOpen) moreOpen = keepOpen.open;
    body.innerHTML = '';
    // v146: a zero-ball profile can still score on #/bowl (house ball / score-only friendly): no "add a ball first" gate there.
    if (!Object.keys(P.owned).length && !BOWL) {
      body.append(buildingLine('Find the line you start on, then bowl. It needs a ball you own: add yours, then pack tonight\u2019s bag.'),
        h('div', { class: 'card', id: 'noBag' }, h('h2', { class: 'card-title', text: 'Your arsenal is empty' }),
        h('p', { class: 'muted', text: 'Search the catalog for the balls you own. Nothing is preloaded. You can also look around first with an example arsenal (10 catalog balls, marked \u201cexample\u201d, not a real bowler\u2019s).' }),
        h('a', { class: 'btn primary block', id: 'findMyBalls', href: '#/welcome' }, 'Find my balls'),
        h('button', { class: 'btn block', id: 'addOwnBall', onclick: () => go('#/add-ball') }, 'Add a ball with its specs'),
        h('button', { class: 'btn ghost block', id: 'loadStarter', onclick: async () => { await loadStarter(); toast('Example arsenal loaded. Remove it any time on Me \u2192 Imports.'); } }, 'Look around with an example arsenal')));
      return;
    }
    // v146: zero-ball #/bowl scores with a house ball before the heavy modules load (keeps the Bowl Lighthouse budget);
    // once a ball is owned, or the game is complete (recap / reset cards need them), the full draw takes over.
    if (!heavyDone && BOWL && !Object.keys(P.owned).length && !gameOf(P, sess()).st.done) { drawHouseBall(P); return; }
    if (!heavyDone) { heavy().then(draw); return; }   // an arsenal appeared on this screen (example loaded, import): fetch the rest, then draw
    const pat = s.ft != null ? { slug: s.patternSlug, name: s.patternName || s.patternSlug, ft: s.ft, ml: s.ml, ratio: s.ratio } : null;
    const center = s.centerId ? P.centers[s.centerId] : null;
    const prevCenters = new Set(Object.values(P.sessions).filter(x => x.id !== curSid() && x.centerId).map(x => x.centerId));
    const d = R.demandOf({ pattern: pat, tert: TERT, surface: s.surface, stage: s.stage });
    const { bag, list, spare } = bagOf(P, s);
    const bf = R.benchFirstReason({ patternKnown: !!pat, centerKnown: !!center, centerNew: !!center && !prevCenters.has(center.id), tournamentFirstGame: !!bag && bag.format === 'tournament6' && (s.game || 1) === 1 });
    const r = R.rank(list, { demand: d.demand, benchFirst: bf, style: b.style || 'tweener' });
    // One first ball (P1.5): the advisor's start ball unless the bowler picked another on the pad or a read moved it.
    const adv = adviceOf(P, s, b), advA = adv && adv.a && !adv.a.none ? adv.a.A : null;
    let cur = r.order.find(x => x.id === s.pickId) || (advA && r.order.find(x => x.id === advA.ownedId)) || r.pick;
    // #88 Case A: with no pick of their own, the bowler's own ball added after the example arsenal wins over an example start ball.
    if (cur && exOwned(cur.id) && !s.pickId) { const own = ownBallsAfterExample(P).map(id => r.order.find(x => x.id === id)).find(Boolean); if (own) cur = own; }
    const L = cur ? lineFor(ballFor(cur.id) || cur.cat, { speed: num(b.speed), rev: num(b.rev), ft: pat ? pat.ft : null }) : null;
    const ml = L ? L.ml : null, stand = L ? L.stand : null;
    // F02: the ball in hand (a mid-game change on the pad) drives the Bowl top line; the pick stays the advice.
    const hb = inHand(P, s, cur), HL = hb === cur ? L : (hb ? lineFor(ballFor(hb.id) || hb.cat, { speed: num(b.speed), rev: num(b.rev), ft: pat ? pat.ft : null }) : null);
    // Scoring fix 4: league team (frames in lineup order) or Baker (one team game). One pad; the pill says who is up.
    const team = teamOf(P, s), g = team ? team.g : gameOf(P, s);
    const gameOpen = (team ? team.started : g.mine.length > 0) && !g.st.done;
    if (!gameOpen && !list.length && Object.keys(P.owned).length) body.append(h('div', { class:'card', id:'noPackedBalls' }, h('h2', { class:'card-title', text:'Your arsenal is saved' }), h('p', { class:'small', text:'Choose which physical balls to bring tonight. Adding a ball does not pack it automatically.' }), h('a', { class:'btn primary block', href:'#/bag' }, 'Pack a bag for tonight')));
    // A night in progress (a game open, or between games before End night) is "in the game": opening the app lands back on the
    // game page. After Leave the Building stays the Building (this tab session) and offers "Back to the game".
    if (!BOWL && !drawn && (gameOpen || (g0(P) && g.st.done && !s.ended)) && !sessionStorage.getItem(LEFT_KEY)) { BOWL = true; history.replaceState(null, '', '#/bowl'); retab('bowl'); enterGameChrome(); }
    const firstDraw = !drawn;
    laneBall((gameOpen || BOWL) ? hb : cur);   // F03: Lane opens with the ball Tonight / Bowl names
    drawn = true;
    if (firstDraw && lanesAsk && !BOWL) setTimeout(() => { const x = el.querySelector('#tnSetup'); if (x) x.scrollIntoView({ block: 'start' }); }, 60);
    WK.keepAwake(WK.shouldHold(gameOpen, prefs().wakeLock));
    // ---- coach line (≤ 2 sentences, starts with a ball name)
    const coach = !cur ? 'Add balls to a bag to get a pick.' : cur === r.pick && bf && cur.benchmark ? `${cur.name} first: ${bf}, so start with your benchmark and read it.`
      : `${cur.name} for demand ${d.demand} of 5${cur.level != null ? ' (level ' + cur.level + ')' : ''}.` + (stand ? ` Stand ${stand.feet}, aim ${fmtHalf(ml.target)} at the arrows.` : '');
    // ---- setup
    const patIn = h('input', { id: 'tnPattern', type: 'search', list: 'tnPatList', autocomplete: 'off', placeholder: 'House shot (assumed 38 ft)', 'aria-label': 'Pattern', value: pat ? pat.name : s.patternOwn ? s.patternName || '' : '' });
    const dl = h('datalist', { id: 'tnPatList' }, ...(IDX || []).map(x => h('option', { value: x.name })));
    patIn.onchange = async () => { if (!IDX) { try { IDX = await loadIndex(); TERT = R.tertiles(IDX); } catch (e) { /* offline and not cached: the name is kept as your own */ } }   // a name entered before the index arrived still resolves
    const v = patIn.value.trim(), row = IDX && IDX.find(x => x.name.toLowerCase() === v.toLowerCase());
      if (!v) await save({ pickId: null, patternOwn: false, patternSlug: null, patternName: null, ft: null, ml: null, ratio: null }); else if (row) await save({ pickId: null, patternOwn: false, patternSlug: row.slug, patternName: row.name, ft: row.ft, ml: row.ml, ratio: row.ratio }); else { const o = OP.ownPattern(v); if (!o) return toast('Type a pattern name', { kind: 'bad' }); await save(o); toast(`Saved as your own pattern. Length not entered, so 38 ft is assumed: add details if you know them.`); } };
    // M2 (Sim2 #9): your own / house pattern. Any name is kept; length, volume and ratio are optional, behind one tap.
    const ownDet = s.patternOwn ? (() => { const f = (id, lbl, val, ph) => h('label', { class: 'fld' }, h('span', { text: lbl }), h('input', { id, autocomplete: 'off', inputmode: 'decimal', placeholder: ph, value: val == null ? '' : String(val) }));
      const d = h('details', { class: 'tn-more', id: 'tnOwnPat' }, h('summary', { text: s.ft != null ? 'Pattern details' : 'Add details (length, volume, ratio)' }),
        f('tnOwnFt', 'Length (ft)', s.ft, 'e.g. 41'), f('tnOwnMl', 'Volume (mL, optional)', s.ml, 'e.g. 24'), f('tnOwnRatio', 'Ratio (optional)', s.ratio, 'e.g. 3:1'),
        h('button', { class: 'btn block', id: 'tnOwnSave', onclick: async () => { const q = id => d.querySelector('#' + id).value; const o = OP.ownPattern(s.patternName, { ft: q('tnOwnFt'), ml: q('tnOwnMl'), ratio: q('tnOwnRatio') });
          if (q('tnOwnFt').trim() && o.ft == null) return toast('Length as feet, e.g. 41', { kind: 'bad' }); await save(o); toast(o.ft != null ? `${o.patternName}: ${o.ft} ft, used for the pick and line.` : 'Saved. Length still assumed 38 ft.'); } }, 'Save details'));
      return d; })() : null;
    const cIn = h('input', { id: 'tnCenter', autocomplete: 'off', placeholder: 'Center name', 'aria-label': 'Center', value: center ? center.name : '' });
    cIn.onchange = async () => { const v = cIn.value.trim(); if (!v) return save({ centerId: null }); const id = 'center-' + slug(v);
      if (!P.centers[id]) await add('center.created', id, { fields: { name: v, surface: s.surface } }); await save({ centerId: id }); };
    const cList = h('datalist', { id: 'tnCenterList' }, ...Object.values(P.centers).filter(c => c.name).map(c => h('option', { value: c.name })));
    cIn.setAttribute('list', 'tnCenterList');
    // M1: optional lane pair (kept on the night; shown next time at this center).
    const lpIn = h('input', { id: 'tnLanes', autocomplete: 'off', placeholder: 'e.g. 15-16', 'aria-label': 'Lane pair (optional)', value: s.lanePair || '' });
    lpIn.onchange = async () => { const v = lpIn.value.trim(), c = CM.cleanPair(v); if (v && !c) return toast('Lane pair like 15-16', { kind: 'bad' }); await save({ lanePair: c }); };
    const whoHere = !BOWL && !gameOpen && ((adv && adv.ev) === 'league' || (s.mode || 'solo') !== 'solo');   // Who's bowling sits on Tonight itself
    const setup = h('div', { class: 'card', id: 'tnSetup' }, withHelp(h('h2', { class: 'card-title', text: 'Lanes tonight' }), 'ln-house', 'Lanes tonight'),
        h('label', { class: 'fld' }, h('span', {}, 'Pattern ', s.patternOwn ? provChip(s.ft != null ? 'user' : 'assumed', OP.ownLabel(s)) : pat ? provChip('usbc', 'Kegel library') : provChip('assumed', 'assumed house 38 ft')), patIn, dl),
        ownDet,
        h('label', { class: 'fld' }, h('span', { text: 'Center' }), cIn, cList),
        center ? h('label', { class: 'fld' }, h('span', { text: 'Lane pair (optional)' }), lpIn) : null,
        h('div', { class: 'fld' }, h('span', {}, 'Lane surface ', s.surface === 'unknown' ? provChip('assumed', 'unknown') : null), segmented('Lane surface', [['unknown', 'Unknown'], ['wood', 'Wood'], ['synthetic', 'Synthetic']], s.surface, v => { save({ surface: v, pickId: null }); if (center) add('center.edited', center.id, { fields: { surface: v } }); })),
        h('div', { class: 'fld' }, h('span', { text: 'Lane condition' }), segmented('Lane condition', [['fresh', 'Fresh'], ['transition', 'Transition'], ['burn', 'Burned']], s.stage, v => save({ stage: v, pickId: null }))),
        h('div', { class: 'fld' }, h('span', { text: 'Game' }), segmented('Game', [[1, '1'], [2, '2'], [3, '3'], [4, '4+']], s.game || 1, v => save({ game: +v }), 'wide')),
        whoHere ? null : h('div', { class: 'fld' }, h('span', { text: 'Scoring' }), scoringSeg(s)),
        familyLink(),
        !whoHere && (s.mode || 'solo') !== 'solo' ? teamSetup(s) : null,
        goalField(s),
        BOWL && gameOpen ? null : h('button', { class: 'btn ghost block', id: 'tnBagLink', onclick: () => go('#/bag') }, 'Bag builder \u203a'));
    const preview = UX.flag('stepPreview') && !gameOpen;
    const alt = (x, lbl) => x ? h('button', { class:'alt btn', 'data-alt':lbl, 'aria-label':preview ? `${lbl} ${x.name}` : lbl,
      onclick:() => { UX.tap(x.id, lbl.toLowerCase()); return save({ pickId:x.id, throwId:null }); } },
      h('small', { class:'muted', text:lbl + (preview ? ' ' : '') }), preview ? h('b', { class:'step-name', text:x.name }) : null)
      : h('div', { class:'alt muted', text:`No ${lbl.toLowerCase()} ball in this bag` });
    const alts = cur ? h('div', { class:'step-ladder' },
      h('div', { class:'alts' }, alt(r.weaker && cur === r.pick ? r.weaker : R.readMove(r, cur.id, 'early'), 'Weaker'), alt(r.stronger && cur === r.pick ? r.stronger : R.readMove(r, cur.id, 'weak'), 'Stronger')),
      preview ? h('p', { class:'small muted step-hint', id:'stepHint', text:'Try feet/aim first. These switch to another ball in your bag.' }) : null) : null;
    const pl = cur ? R.plan(r, ml) : null;
    const thenLine = pl && (pl.B || pl.C) ? h('p', { class: 'small', id: 'tnThen' }, h('b', { text: 'Then: ' }), [pl.B ? `${pl.B.name} if it hooks early` : null, pl.C ? `${pl.C.name} later` : null].filter(Boolean).join(' \u2192 ')) : null;
    // ---- pick card: name + stand/eyes up front; the why, specs and model numbers behind one tap (GAP §2c).
    let pick = null;
    if (cur) {
      const lineBox = !ml || ml.none ? h('p', { class: 'muted small', id: 'tnModel', text: (ml && ml.reason) || 'Specs not published: no model line' })
        : h('dl', { class: 'kv', id: 'tnModel' }, h('dt', { text: 'Feet (stand)' }), h('dd', { id: 'tnFeet' }, String(stand.feet), provChip(stand.assumed ? 'assumed' : null, stand.assumed ? 'offset 7 assumed' : 'your offset')),
          h('dt', { text: 'Laydown' }), h('dd', {}, String(ml.feet), ml.kept ? provChip('user', 'your line (set on Strike line)') : provChip('model', '2-D model')),
          h('dt', { text: 'Aim (arrows)' }), h('dd', { text: String(ml.target) }),
          ...(ml.kept ? [] : [h('dt', { text: 'Breakpoint' }), h('dd', {}, `board ${ml.bp} at ${ml.bpFt} ft`, provChip('model','model')),
          h('dt', { text: 'Holds' }), h('dd', {}, `${ml.holds} of ${ml.of} small misses (\u00b10.5 mph, \u00b120 rpm, \u00b11 board)`, provChip('model','model'))]));
      pick = h('div', { class: 'card pick', id: 'tnPick' },
        h('div', { class: 'row between' }, h('span', { class: 'ball-name', id: 'tnPickName', text: cur.name }, exOwned(cur.id) ? exBadge() : null)),
        stand ? h('p', { class: 'tn-line', id: 'tnStand', text: `Feet ${stand.feet} \u00b7 aim ${fmtHalf(ml.target)} at the arrows` }) : null,
        stand ? h('button', { class: 'btn primary block', id: 'tnFind', onclick: () => go('#/target?find=1&ball=' + encodeURIComponent(cur.id || cur.catalogId || '')) }, 'Strike line \u203a') : null,
        gameOpen ? null : alts,
        h('details', { class: 'tn-more', id: 'tnPickMore' }, h('summary', { text: 'Why this ball, specs and model' }),
          h('span', { class: 'pill gold', id: 'tnLevel', text: cur.level != null ? `Level ${cur.level} \u00b7 demand ${d.demand}` : `specs not published \u00b7 demand ${d.demand}` }),
          h('ul', { class: 'why', id: 'tnWhy' }, ...cur.why.concat(d.why.slice(0, 2)).map(w => h('li', {}, w.t, provChip(SRC_PROV[w.src] || null, w.src)))),
          lineBox,
          stand ? h('p', { class: 'muted small', text: `Model runs on the nearest preset (${ml.preset}, ${ml.presetLen} ft) with your ${num(b.speed) || START.speed} mph and ${num(b.rev) || START.rev} rpm. An estimate, not a promise.` }) : null));
    }
    const reads = cur ? h('div', { class: 'card', id: 'tnReads' }, withHelp(h('h2', { class: 'card-title', text: 'How did it read?' }), 'tg-hit', 'How did it read'),
      h('div', { class: 'btn-grid' }, ...Object.entries(R.READS).map(([k, l]) => h('button', { class: 'btn', 'data-read': k, onclick: async () => {
        const nx = R.readMove(r, cur.id, k), rd = (s.reads || []).concat([{ read: k, ballId: cur.id, ts: Date.now() }]).slice(-6);
        await save({ pickId: nx ? nx.id : cur.id, throwId: null, reads: rd });
        toast(nx ? `${nx.name}: ${k === 'early' || k === 'angular' ? 'one step ' + (k === 'early' ? 'weaker' : 'smoother') : 'one step ' + (k === 'weak' ? 'stronger' : 'more angular')}.` : `${cur.name} is already the ${k === 'early' ? 'weakest' : k === 'weak' ? 'strongest' : 'closest'} fit in this bag. Move feet and aim instead.`);
      } }, l)))) : null;
    const pend = P.measurements.filter(m => !m.accepted && m.source === 'lanetrax');
    const measNudge = pend.length ? h('a', { class: 'btn ghost block', id: 'tnMeasNudge', href: '#/card' }, `${pend.length} LaneTrax ${pend.length === 1 ? 'number' : 'numbers'} to review on your Bowler Card \u203a`) : null;
    if (BOWL) {   // the game page; the Building (even with a game open after Leave) draws below
      // ---- Bowl (#/bowl), and game open (sim bug 4): ball \u00b7 feet \u00b7 aim, the ball-change line, the scoring card, Weaker/Stronger. The rest behind one tap.
      body.append(h('div', { class: 'card tn-now', id: 'tnNow' },
        h('p', { class: 'tn-line', id: 'tnNowLine' }, h('b', { text: hb ? hb.name : (Object.keys(P.owned).length ? 'No ball' : 'House ball') }), ' ', aimChip(HL && HL.stand, HL && HL.ml, hb && (hb.id || hb.catalogId))),
        gameOpen ? null : thenLine),   // C3: during a game the ball-change plan sits under details
        warmupCard(P, s, g) || '',   // returns null once frame 1 is bowled; Element.append(null) would print the text "null"
        !gameOpen && !team ? familyLink() : '',
        quickLog(P, s, cur, b, hand, stand, g, team),   // v73 no-scroll Score page (owner t127u): Weaker/Stronger and the read moved into the one details below (docs/CUTS_V73.md)
        // HOME_GAME_FLOW: mid-game this holds ball, line and lane/scoring details only (no bag advisor or Bag builder link); between games the advisor returns.
        h('details', { class: 'card tn-more', id: 'tnMore', open: moreOpen, ontoggle: e => { moreOpen = e.target.open; } }, h('summary', { text: 'Ball change, read and details' }), alts || '', reads || '',
          ...(gameOpen ? [] : advisorCard(P, s, b, adv, cur && { name: cur.name, ml, catalogId: cur.catalogId })), h('p', { class: 'coach', id: 'tnCoach', text: coach }), gameOpen && thenLine ? thenLine : '', pick || '', '', !gameOpen && s.event === 'practice' ? drillCard(P, s) : '', setup));
      if (gameOpen) requestAnimationFrame(padToThumb);
      endDraw('bowl'); return;
    }
    // ---- Tonight (IA P1.5): bag and start line, hand, who's bowling, Start bowling. The rest behind "More details".
    const [advCard, bagCard, whyBox] = advisorCard(P, s, b, adv, cur && { name: cur.name, ml, catalogId: cur.catalogId });
    const night = g0(P) && !s.ended;
    const back = returnedCard(P); if (back) body.append(back);
    if (night) body.append(buildingLine('Your night is open. Change the lanes or the line here, then go back to the game.'));
    if (night) body.append(h('button', { class: 'btn primary block tn-start', id: 'tnStartBowl', 'data-back': '', onclick: () => go('#/bowl') }, `Back to the game \u00b7 game ${s.game || 1}`));
    body.append(advCard);
    // v72 (owner t119 "Merge and execute"): the strike finder comes before scoring. Strike line is the way in, right under
    // the start line; Start bowling stays one tap away further down as a plain (not primary) button.
    body.append(strikeStrip(cur));
    const lastCard = lastTimeCard(P, s, center); if (lastCard) body.append(lastCard);
    const fc = prefs().focus;
    if (fc && fc.text && fc.from !== curSid()) body.append(h('div', { class: 'row between tn-focus', id: 'tnFocus' }, h('p', { class: 'small', text: fc.text.replace(/^Next focus: /, 'Your focus: ') }),
      h('button', { class: 'icon-btn', 'aria-label': 'Clear focus', html: icon('close'), onclick: () => { setPrefs({ focus: null }); draw(); } })));
    // P1.6: "Right-handed \u00b7 change"; asks once while unset (never during a game). IA P2: the Stand \u00b7 Aim chip shares the hand row
    // (both are "your line"; the Lane mirrors by hand), so the 44 px chip doesn't add a row and League Tonight stays <= 1110 px.
    const ask = handAsk(), chip = ask ? null : advCard.querySelector('#tnAimChip');
    if (!ask) body.append(chip ? h('div', { class: 'row between wrap tn-hand-row' }, handLine(), chip) : handLine());   // the one-time hand question sits under Start bowling (v72)
    if (whoHere) body.append(whoCard(s));
    if (s.event === 'practice') body.append(drillCard(P, s));
    if (!night) body.append(h('button', { class: 'btn ghost block tn-start', id: 'tnStartBowl', onclick: () => go('#/bowl') },
      (s.game || 1) > 1 ? `Start bowling \u00b7 game ${s.game || 1}` : 'Start bowling'));
    if (ask) body.append(ask);
    if (bagCard) body.append(bagCard);
    body.append(h('details', { class: 'tn-more tn-extra', id: 'tnExtra', open: extraOpen, ontoggle: e => { extraOpen = e.target.open; } }, h('summary', { text: 'More details' }),
      h('p', { class: 'coach', id: 'tnCoach', role: 'status', text: coach }), alts || '', thenLine || '', whyBox || '', setup));
    if (measNudge) body.append(measNudge);
    endDraw();
  }
  // ---- v147 Family & Friends night on one phone (#/family): 2-6 bowlers, pass the phone, frame-by-frame turns.
  // Reuses the league turn rule (LG.nextUp: lineup order, whoever has bowled the fewest frames is up) and the same score pad.
  // Every family throw is written with who 'ff-N', so it lives in P.teamShots and never feeds the owner's own stats or averages.
  // No league, handicap or sanction wording anywhere on this page. House balls are fine: no owned ball is needed.
  const familyLink = () => h('a', { class: 'btn ghost block ff-link', id: 'tnFamilyLink', href: '#/family' }, 'Family & Friends night \u00b7 pass one phone \u203a');
  let ffCount = 2;
  const ffName = (players, i) => ((players[i] && players[i].name) || '').trim() || `Player ${i + 1}`;
  function familyTeam(P, s) {
    const players = (s.players || []).slice(0, 6);
    const lineup = players.map((p, i) => ({ who: p.who || 'ff-' + (i + 1), name: ffName(players, i), status: 'in' }));
    const games = {}; for (const x of lineup) games[x.who] = gameOf(P, s, x.who);
    const done = {}; for (const [k, v] of Object.entries(games)) done[k] = v.st.done ? 10 : v.st.frame - 1;
    const up = lineup.length ? LG.nextUp(lineup, done) : null;
    const g = up ? games[up.who] : (lineup.length ? games[lineup[0].who] : gameOf(P, s, 'ff-1'));
    return { mode: 'family', lg: {}, lineup, games, g, started: Object.values(games).some(v => v.mine.length > 0), up, players };
  }
  // Standings across the night: completed games per bowler, total, high game; ties share a place.
  function familyRows(P, s, team) {
    const sid = curSid(), last = s.game || 1, rows = team.lineup.map(b => {
      const scores = [];
      for (let gm = 1; gm <= last; gm++) {
        const mine = playOrder((P.teamShots || []).filter(x => x.who === b.who && x.sessionId === sid && x.frame != null && (x.game || 1) === gm));
        if (!mine.length) continue;
        const st = Q.stateOf(mine.map(x => ({ down: x.down, leave: x.leave || [], foul: !!x.foul })));
        if (st.done) scores.push(st.total);
      }
      const cur = team.games[b.who], cums = cur ? cur.st.frames.map(f => f.cum).filter(v => v != null) : [];
      const total = scores.reduce((a, x) => a + x, 0);
      return { who: b.who, name: b.name, games: scores.length, scores, total, high: scores.length ? Math.max(...scores) : null, avg: scores.length ? Math.round(total / scores.length) : null,
        sofar: cur && !cur.st.done && cums.length ? cums[cums.length - 1] : null };
    });
    const sorted = rows.slice().sort((a, b) => b.total - a.total || (b.high || 0) - (a.high || 0));
    sorted.forEach((r, i) => { r.place = i > 0 && sorted[i - 1].total === r.total ? sorted[i - 1].place : i + 1; });
    return sorted;
  }
  function familyStandings(P, s, team, { final = false } = {}) {
    const rows = familyRows(P, s, team), game = s.game || 1;
    const anyDone = rows.some(r => r.games);
    return h('div', { class: 'card ff-stand', id: 'ffStandings' },
      h('h2', { class: 'card-title', id: 'ffStandTitle', text: final ? 'Final standings' : anyDone ? 'Standings' : `Scores \u00b7 game ${game}` }),
      h('table', { class: 'bc-tbl ff-tbl', id: 'ffStandTbl' },
        h('thead', {}, h('tr', {}, h('th', { text: '#' }), h('th', { text: 'Bowler' }), h('th', { text: 'Games' }), h('th', { text: 'Total' }), h('th', { text: 'High' }))),
        h('tbody', {}, ...rows.map(r => h('tr', { 'data-who': r.who, class: r.place === 1 && r.games ? 'ff-lead' : '' },
          h('td', { text: r.games ? String(r.place) : '\u2013' }), h('th', { text: r.name }), h('td', { text: String(r.games) }),
          h('td', { text: r.games ? String(r.total) : r.sofar != null ? `${r.sofar} so far` : '\u2014' }), h('td', { text: r.high != null ? String(r.high) : '\u2014' }))))),
      h('p', { class: 'muted small', text: 'Totals add up each bowler\u2019s finished games tonight. Just for fun on this phone.' }));
  }
  function familySetup(P, s) {
    const saved = (s.players || []).slice(0, 6);
    // The chosen count is the saved players list length, so it survives redraws and reloads until "Start the night".
    const count = Math.max(2, Math.min(6, saved.length >= 2 ? saved.length : ffCount));
    const names = Array.from({ length: count }, (_, i) => (saved[i] && saved[i].name) || '');
    const inputs = names.map((nm, i) => {
      const inp = h('input', { id: 'ffName' + (i + 1), autocomplete: 'off', maxlength: 20, placeholder: `Player ${i + 1}`, 'aria-label': `Bowler ${i + 1} name`, value: nm });
      return h('label', { class: 'fld ff-name' }, h('span', { text: `Bowler ${i + 1}` }), inp);
    });
    const start = async () => {
      const players = inputs.map((l, i) => ({ who: 'ff-' + (i + 1), name: l.querySelector('input').value.trim().slice(0, 20) }));
      await save({ players, ffStarted: true, game: s.game || 1 });
    };
    return h('div', { class: 'card ff-setup', id: 'ffSetup' },
      h('h2', { class: 'card-title', text: 'Family & Friends night' }),
      h('p', { class: 'ff-lead-line', id: 'ffIntro', text: 'Pass the phone. Everyone bowls their own game, one frame at a time, and the phone says who is up next.' }),
      h('p', { class: 'small muted', text: 'House balls are fine: nobody needs their own ball. 2 to 6 bowlers on this one phone.' }),
      h('div', { class: 'fld' }, h('span', { text: 'How many bowlers?' }),
        segmented('How many bowlers', [2, 3, 4, 5, 6].map(n => [n, String(n)]), count, v => {
          const keep = inputs.map((l, i) => ({ who: 'ff-' + (i + 1), name: l.querySelector('input').value.trim().slice(0, 20) }));
          ffCount = +v;
          const players = Array.from({ length: ffCount }, (_, i) => keep[i] || { who: 'ff-' + (i + 1), name: '' });
          save({ players });
        }, 'wide')),
      h('div', { class: 'ff-names', id: 'ffNames' }, ...inputs),
      h('button', { class: 'btn primary block', id: 'ffStart', onclick: start }, 'Start the night'),
      h('a', { class: 'btn ghost block', href: '#/bowl' }, 'Just score my own game \u203a'));
  }
  function drawFamily(P, s) {
    const players = s.players || [];
    const ffShots = (P.teamShots || []).some(x => x.sessionId === curSid());
    if (!s.ffStarted && !ffShots) { body.append(familySetup(P, s)); return; }
    if (players.length < 2) { body.append(familySetup(P, s)); return; }
    const team = familyTeam(P, s), g = team.g, game = s.game || 1;
    const allDone = !team.up;
    if (s.ended) {
      body.append(familyStandings(P, s, team, { final: true }),
        h('div', { class: 'card ff-share', id: 'ffShareCard' },
          h('button', { class: 'btn primary block', id: 'ffShare', onclick: () => shareFamily(P, s, team) }, 'Share night recap PNG'),
          h('p', { class: 'small muted', id: 'ffShareMsg', role: 'status' })),
        h('button', { class: 'btn block', id: 'ffNew', onclick: async () => { sid = newFamilyId(proj()); ffCount = 2; draw(); } }, 'Start a new Family & Friends night'),
        h('a', { class: 'btn ghost block', href: '#/home' }, 'Back to Home'));
      return;
    }
    const up = team.up;
    const nextAfter = (() => { if (!up) return null; const i = team.lineup.indexOf(up); for (let k = 1; k < team.lineup.length; k++) { const c = team.lineup[(i + k) % team.lineup.length]; const gg = team.games[c.who]; if (gg && !gg.st.done) return c; } return null; })();
    body.append(h('div', { class: 'card ff-up', id: 'ffUp', role: 'status' },
      h('p', { class: 'ff-up-k', text: allDone ? `Game ${game} finished` : 'Up next' }),
      h('p', { class: 'ff-up-name', id: 'ffUpName', text: allDone ? 'Everyone has finished this game' : up.name }),
      h('p', { class: 'small muted', id: 'ffUpSub', text: allDone ? 'Check the standings, then start the next game or end the night.' : `Game ${game} \u00b7 frame ${g.st.frame}${nextAfter ? ' \u00b7 then ' + nextAfter.name : ''} \u00b7 pass the phone` })));
    body.append(quickLog(P, s, null, bowlerOf(P), handOf(P), null, g, team));
    if (!allDone) body.append(familyStandings(P, s, team));
  }
  async function shareFamily(P, s, team) {
    const msg = document.getElementById('ffShareMsg');
    try {
      const K = await import('./cards.js');
      const rows = familyRows(P, s, team);
      const center = s.centerId && P.centers[s.centerId] ? P.centers[s.centerId].name : null;
      const games = Math.max(0, ...rows.map(r => r.games));
      const canvas = K.drawNightRecap({ kind: 'family', date: s.date || dayKey(s.ts || Date.now()), center, games, standings: rows });
      const text = 'Family & Friends night: ' + rows.map(r => `${r.name} ${r.total}`).join(', ') + '. pinwraith.com';
      const res = await K.sharePng(canvas, 'pinwraith-family-night.png', 'Family & Friends night', 'Recap card saved as an image.', text);
      if (msg) msg.textContent = res === 'shared' ? 'Shared.' : res === 'cancelled' ? '' : 'Recap card saved as an image.';
    } catch (e) { if (msg) msg.textContent = 'Could not draw the card.'; }
  }

  // P1.5 "Who's bowling": just me, a league team (frames in lineup order) or Baker; Add a bowler one tap away.
  function scoringSeg(s) { return segmented('Scoring', [['solo', 'Just me'], ['league', 'League team'], ['baker', 'Baker']], s.mode || 'solo', v => save({ mode: v }), 'wide'); }
  function whoCard(s) {
    const mode = s.mode || 'solo';
    return h('div', { class: 'card', id: 'tnWho' }, h('h2', { class: 'card-title', id: 'tnWhoT', text: 'Who\u2019s bowling' }), scoringSeg(s),
      mode !== 'solo' ? teamSetup(s) : h('button', { class: 'btn ghost block', id: 'tnAddBowler', onclick: () => { addMate(); save({ mode: 'league' }); } }, 'Add a bowler'));
  }
  function addMate() {
    const lg = prefs().league || {}, tm = (lg.team || []).slice(0, 3);
    if (tm.length < 3) setPrefs({ league: Object.assign({}, lg, { team: tm.concat([{ who: 'tm-' + Date.now().toString(36), name: '', avg: null, status: 'in' }]) }) });
  }
  // ---- M3 spare drill (practice nights, no game open): your most-missed leaves, Made / Missed per try, one line of totals.
  // Attempts sit on the night (session.edited {drill}); they never touch a score or an average.
  function drillCard(P, s) {
    const L = DR.drillLeaves(P), st = DR.drillStats(s.drill), by = Object.fromEntries(st.byLeave.map(x => [x.leave, x]));
    const tap = (leave, made) => async () => { if (Date.now() - lastTap < TAP_GUARD_MS) return; lastTap = Date.now(); drillOpen = true; await save({ drill: DR.addAttempt(s.drill, leave, made) }); };
    const d = h('details', { class: 'card tn-more', id: 'tnDrill', open: drillOpen, ontoggle: e => { drillOpen = e.target.open; } },
      h('summary', { text: st.n ? `Spare drill · ${st.made} of ${st.n} made` : 'Spare drill' }),
      h('p', { class: 'small muted', id: 'tnDrillFrom', text: L.from === 'your misses' ? 'Your most-missed leaves from your scored games.' : 'No misses logged yet, so the two corner pins.' }),
      ...L.list.map(x => { const b = by[x.leave]; return h('div', { class: 'drill-row', 'data-leave': x.leave },
        h('p', { class: 'small' }, h('b', { text: x.leave.includes('-') ? x.leave : x.leave + ' pin' }), ` · ${x.why}` + (b ? ` · tonight ${b.made} of ${b.n}` : '')),
        h('div', { class: 'btn-grid' }, h('button', { class: 'btn', 'data-drill': 'made', onclick: tap(x.leave, true) }, 'Made'), h('button', { class: 'btn', 'data-drill': 'miss', onclick: tap(x.leave, false) }, 'Missed'))); }),
      h('p', { class: 'muted small', text: 'Practice only: drill tries never count in a score or your average.' }));
    return d;
  }
  // ---- M3 one process goal (optional, chosen before a game; read on the recap with its n). Spares made, never a score.
  function goalField(s) {
    const g = DR.cleanGoal(s.goal), k = g ? g.k : 'none';
    const tgt = h('select', { id: 'tnGoalN', 'aria-label': 'Goal: how many of 10' }, ...Array.from({ length: 10 }, (_, i) => h('option', { value: String(i + 1), text: `${i + 1} of 10`, selected: g ? g.target === i + 1 : i === 7 })));
    tgt.onchange = () => save({ goal: { k, target: +tgt.value } });
    return h('div', { class: 'fld', id: 'tnGoal' }, h('span', { text: 'One goal for tonight (optional)' }),
      segmented('Goal', [['none', 'None'], ['single', 'Single-pin spares'], ['drill', 'Drill spares']], k, v => save({ goal: v === 'none' ? null : { k: v, target: g ? g.target : 8 } }), 'wide'),
      g ? tgt : null);
  }
  // ---- M1 center memory: before the first ball of a night only. One line (numbers first), the note you left, one button;
  // older visits behind a tap. Nothing here is a recommendation: it is what you did last time.
  function lastTimeCard(P, s, center) {
    if (!center || g0(P)) return null;
    const vs = CM.visitsOf(P, center.id, curSid()), note = CM.noteOf(P, center.id); if (!vs.length && !note) return null;
    const nameOf = id => { const o = P.owned[id]; return o ? short(o.name || (catOf(o.catalogId) || {}).name) : null; };
    const v = vs[0], f = v ? CM.setupOf(v) : null, same = f && Object.keys(f).every(k => k === 'pickId' || (s[k] ?? null) === (f[k] ?? null));
    return h('div', { class: 'card', id: 'tnLast' }, h('h2', { class: 'card-title', text: `Last time at ${center.name}` }),
      v ? h('p', { class: 'small', id: 'tnLastLine', text: CM.lineOf(v, nameOf) }) : null,
      note ? h('p', { class: 'small', id: 'tnLastNote' }, h('b', { text: 'Your note: ' }), note) : null,
      f && !same ? h('button', { class: 'btn block', id: 'tnUseLast', onclick: async () => { await save(f); toast('Last setup copied. The pick is worked out again for it.'); } }, 'Use last setup') : null,
      vs.length > 1 ? h('details', { class: 'tn-more', id: 'tnLastAll' }, h('summary', { text: `All ${vs.length} visits` }), h('ul', { class: 'plain small' }, ...vs.slice(0, 10).map(x => h('li', { text: CM.lineOf(x, nameOf) })))) : null);
  }
  const g0 = P => P.shots.some(x => x.sessionId === curSid()) || (P.teamShots || []).some(x => x.sessionId === curSid());
  // ---- CC1 quick log: strike 1 tap; a one-pin spare 3 taps (pin, Log leave, /). Each tap is one shot.logged event in
  // IndexedDB before the screen moves on, so killing the tab loses nothing already shown.
  function teamOf(P, s) {
    const mode = s.mode || 'solo'; if (mode === 'solo') return null;
    const lg = Object.assign({}, LG.DEFAULTS, prefs().league || {}), lineup = LG.lineupOf(lg);
    if (mode === 'baker') { const bg = gameOf(P, s, 'baker'); return { mode, lg, lineup, games: { baker: bg }, g: bg, started: bg.mine.length > 0, up: bg.st.done ? null : LG.bakerOwner(bg.st.frame, lineup) }; }
    const games = {}; for (const x of lineup) if (x.status === 'in') games[x.who] = gameOf(P, s, x.who);
    const done = {}; for (const [k, v] of Object.entries(games)) done[k] = v.st.done ? 10 : v.st.frame - 1;
    const up = LG.nextUp(lineup, done);
    return { mode, lg, lineup, games, g: up ? games[up.who] : games.me, started: Object.values(games).some(v => v.mine.length > 0), up };
  }
  // League settings (behind one tap, never during a frame): the bowler's average, handicap basis / %, up to 3 teammates.
  function teamSetup(s) {
    const lg = Object.assign({}, LG.DEFAULTS, prefs().league || {}), tm = (lg.team || []).slice(0, 3);
    const setLg = patch => { setPrefs({ league: Object.assign({}, prefs().league || {}, patch) }); draw(); };
    const setTm = (i, patch) => setLg({ team: tm.map((x, j) => j === i ? Object.assign({}, x, patch) : x) });
    const numIn = (id, label, val, on) => h('input', { id, type: 'number', inputmode: 'numeric', min: 0, max: 300, 'aria-label': label, value: val == null ? '' : String(val), onchange: e => on(e.target.value === '' ? null : Math.trunc(+e.target.value)) });
    // P1.5: the bowlers first (names, Add a bowler); averages, handicap and game totals behind one tap.
    const hd = lg.myAvg != null ? `your average ${lg.myAvg} \u00b7 ${lg.pct}% of ${lg.basis}` : `${lg.pct}% of ${lg.basis} \u00b7 your average not set`;
    return h('div', { class: 'lg-setup', id: 'tnTeamBox' },
      ...tm.map((t, i) => h('div', { class: 'lg-mate', 'data-mate': i },
        h('div', { class: 'lg-row' },
          h('label', { class: 'fld' }, h('span', { text: `Bowler ${i + 2}` }), h('input', { id: `lgName${i}`, autocomplete: 'off', value: t.name || '', disabled: t.status === 'vacancy', onchange: e => setTm(i, { name: e.target.value.trim().slice(0, 24) }) })),
          h('label', { class: 'fld' }, h('span', { text: 'Average' }), numIn(`lgAvg${i}`, `Bowler ${i + 2} average`, t.avg, v => setTm(i, { avg: v }))),
          h('button', { class: 'icon-btn', 'aria-label': `Remove bowler ${i + 2}`, html: icon('close'), onclick: () => setLg({ team: tm.filter((_, j) => j !== i) }) })),
        segmented(`Bowler ${i + 2} status`, [['in', 'Bowling'], ['absent', 'Absent'], ['vacancy', 'Vacancy']], t.status || 'in', v => setTm(i, { status: v }), 'wide'))),
      tm.length < 3 ? h('button', { class: 'btn ghost block', id: 'lgAdd', onclick: () => setLg({ team: tm.concat([{ who: 'tm-' + Date.now().toString(36), name: '', avg: null, status: 'in' }]) }) }, 'Add a bowler') : null,
      h('details', { class: 'tn-more', id: 'tnTeam', open: !!teamOpen, ontoggle: e => { teamOpen = e.target.open; } }, h('summary', {}, 'Handicap ', h('span', { class: 'muted small', id: 'tnTeamSum', text: '\u00b7 ' + hd })),
        h('label', { class: 'fld' }, h('span', { text: 'Your league average' }), numIn('lgMyAvg', 'Your league average', lg.myAvg, v => setLg({ myAvg: v }))),
        h('div', { class: 'fld' }, h('span', { text: 'Handicap basis' }), segmented('Handicap basis', LG.BASES.map(x => [x, String(x)]), lg.basis, v => setLg({ basis: +v }), 'wide')),
        h('div', { class: 'fld' }, h('span', { text: 'Handicap percent' }), segmented('Handicap percent', LG.PCTS.map(x => [x, x + '%']), lg.pct, v => setLg({ pct: +v }), 'wide')),
        h('p', { class: 'muted small', id: 'lgRule', text: `Handicap = (basis \u2212 average) \u00d7 percent, fractions dropped. USBC uses ${LG.USBC_PCT}% unless your league rule says otherwise (Rule 100d-2).` }),
        h('p', { class: 'muted small', id: 'lgTotalWhy', text: 'Short on time? Skip the frames: add just your final score for a game.' }),
        gameTotalButton('lgAddTotal', { sessionId: curSid(), onDone: () => draw() }),
        h('p', { class: 'muted small', text: `Only your own frames count in your stats.${(s.mode || 'solo') === 'baker' ? ' Baker games are not in averages (USBC Rule 3a).' : ''}` })));
  }
  // Team board (behind one tap): scratch, handicap and total per spot, absentee / vacancy per USBC Rule 112.
  function teamBoard(team, game) {
    const run = st => { const c = st.frames.map(f => f.cum).filter(v => v != null); return c.length ? `${c[c.length - 1]} so far` : '\u2014'; };
    const cfg = team.lg, rows = [];
    let tt;
    if (team.mode === 'baker') {
      const st = team.games.baker.st, hd = team.lineup.reduce((a, b) => a + (b.status === 'in' ? LG.handicap(b.avg, cfg) || 0 : 0), 0);
      rows.push(['Team game', st.done ? String(st.total) : run(st), String(hd), st.done ? String(st.total + hd) : '\u2014']);
      tt = null;
    } else {
      const spots = team.lineup.map(b => { const g = team.games[b.who], x = LG.spotScore(b, g && g.st.done ? g.st.total : null, cfg);
        rows.push([b.name, x.kind === 'bowled' ? (x.scratch != null ? String(x.scratch) : g ? run(g.st) : '\u2014') : `${x.scratch} (${x.kind === 'vacancy' ? 'vacancy' : 'absentee'})`, x.hdcp == null ? 'no average' : String(x.hdcp), LG.total(x) != null ? String(LG.total(x)) : '\u2014']); return x; });
      tt = LG.teamTotal(spots);
    }
    return h('details', { class: 'tn-more', id: 'qlBoard', open: !!(team.g.st.done) }, h('summary', { text: `Team board \u00b7 game ${game}` }),
      h('table', { class: 'bc-tbl', id: 'qlBoardTbl' }, h('thead', {}, h('tr', {}, h('th', { text: 'Bowler' }), h('th', { text: 'Scratch' }), h('th', { text: 'Hdcp' }), h('th', { text: 'Total' }))),
        h('tbody', {}, ...rows.map(r => h('tr', {}, h('th', { text: r[0] }), ...r.slice(1).map(v => h('td', { text: v })))),
          tt ? h('tr', { class: 'tot' }, h('th', { text: 'Team' }), h('td', { text: tt.done ? String(tt.scratch) : '\u2014' }), h('td', { text: String(tt.hdcp) }), h('td', { text: tt.done ? String(tt.total) : '\u2014' })) : null)),
      h('p', { class: 'muted small', text: `Handicap ${cfg.pct}% of ${cfg.basis}, fractions dropped (USBC Rule 100d-2). ${team.mode === 'baker' ? 'Baker games are not in averages (Rule 3a); team handicap here is the sum of each bowler\u2019s, check your league rule.' : 'Absentee = average \u2212 10, vacancy = 120 (Rule 112).'}` }));
  }
  function quickLog(P, s, cur, b, hand, stand, g, team) {
    const sid = curSid();
    if (edit && (edit.game !== g.game || edit.sid !== sid || (team && !team.games[edit.who]))) edit = null;
    // sim2 #3: a fix works on the frame owner's game (mine or a teammate's), whoever is up now.
    if (edit && team && team.games[edit.who]) g = team.games[edit.who];
    const { game, mine, st: live, who } = g, meUp = edit ? who === 'me' : !team || (team.mode !== 'baker' && (!team.up || team.up.who === 'me'));
    const whoF = who && who !== 'me' ? { who } : {};
    const fam = !!(team && team.mode === 'family');
    const league = !!(team && (team.mode === 'league' || fam)), nameOf = w => league ? ((team.lineup.find(x => x.who === (w || 'me')) || {}).name || 'Teammate') : null;
    const tagOf = w => league ? ` \u00b7 ${nameOf(w)}` : '';
    const st = edit ? Q.editState(edit.f, edit.throws) : live, facingLeave = st.standing.length < 10;
    // Scoring fix 3: "Throwing this ball" chip. The pick is advice; this is the ball the throws are credited to. With the
    // spare-ball rule on (More > off by default), a delivery at a leave is credited to the bag's spare ball.
    const bg = bagOf(P, s), mk = (id, name) => ({ id, catalogId: (P.owned[id] || {}).catalogId || null, name });
    const balls = bg.list.map(x => mk(x.ownedId, x.name)).concat(bg.spare ? [mk(bg.spare.id, short(bg.spare.name || (catOf(bg.spare.catalogId) || {}).name || 'Spare ball'))] : []);
    const thrown = balls.find(x => x.id === s.throwId) || (cur ? mk(cur.id, cur.name) : null);
    const spareBall = bg.spare && prefs().spareRule ? balls[balls.length - 1] : null;
    const credit = facingLeave && spareBall ? spareBall : thrown;
    // Writes one or more throws (the two-tap spare writes two) as shot.logged events, then shows "Saved".
    const write = async throws => {
      // sim bug 2: a repeat tap inside 400 ms (or while the last write is still in flight) is a double tap, not a second ball.
      const now = performance.now();
      if (live.done || busy || now - lastTap < TAP_GUARD_MS) {
        savedMsg = tapIgnoredMessage({ done: live.done, busy });
        const el = document.getElementById('qlSaved');
        if (el) { el.textContent = savedMsg; el.className = 'ql-saved small ql-flash'; shownMsg = savedMsg; }
        return;
      }
      lastTap = now; busy = true; lastEdit = null; pickFix = false; const tapPainted = PERF.tapToPaint('score.tap');
      try {
        if (!proj().sessions[sid]) await addMany([mkEvent('session.created', sid, Object.assign({ kind: FAMILY ? 'family' : 'tonight', date: dayKey(Date.now()) }, sess(), { editTs: Date.now() }), { deviceId: deviceId(), prov: { kind: 'user' } })]);   // first throw opens the night
        let seq = mine.map(x => ({ down: x.down, leave: x.leave || [], foul: !!x.foul })), at = live;
        for (const t of throws) {
          const facing = at.standing.length < 10, split = !facing && !t.foul && t.leave.length > 0 && Q.leaveHint(t.leave).split;
          const cb = meUp ? (facing && spareBall ? spareBall : thrown || {}) : {};
          await add('shot.logged', sid, Object.assign({ sessionId: sid, game, frame: at.frame, roll: at.roll, down: t.down, leave: t.leave, foul: !!t.foul, split: !!split,
            ballId: cb.id || null, catalogId: cb.catalogId || null, miss: !facing && meUp ? ql.tag : null }, whoF));
          seq = seq.concat([t]); at = Q.stateOf(seq);
        }
        if (at.frame !== live.frame || at.done) { const tf = Date.now(); if (frameT0) (window.__apFrameMs = window.__apFrameMs || []).push(tf - frameT0); frameT0 = tf; }
        savedMsg = (at.done ? `Saved \u2713 game ${game}` : `Saved \u2713 frame ${live.frame}`) + tagOf(who);
      } finally { busy = false; }
      ql.leave.clear(); ql.foul = false; ql.tag = null; draw(); tapPainted();
    };
    // Scoring fix 2: fix any frame. The frame is re-entered on the same pad; when it is complete the old shots are voided and
    // the new ones written in one append, so the log keeps both and "Undo fix" puts the old frame back.
    const editPush = async throws => {
      const now = performance.now();
      if (busy || now - lastTap < TAP_GUARD_MS) {
        savedMsg = tapIgnoredMessage({ busy });
        const el = document.getElementById('qlSaved');
        if (el) { el.textContent = savedMsg; el.className = 'ql-saved small ql-flash'; shownMsg = savedMsg; }
        return;
      }
      lastTap = now;
      edit.throws.push(...throws); ql.leave.clear(); ql.foul = false;
      if (!Q.editState(edit.f, edit.throws).closed) return draw();
      busy = true;
      try {
        const f = edit.f, o = { deviceId: deviceId(), prov: { kind: 'user' } };
        const x = FX.fixEvents({ sid, game, f, old: mine.filter(z => z.frame === f), throws: edit.throws, who, fallback: thrown && meUp ? thrown : null }, o);
        await addMany(x.events); lastEdit = x.undo;
        savedMsg = `Saved \u2713 frame ${f} fixed` + tagOf(who); edit = null;
      } finally { busy = false; }
      draw();
    };
    const undoFix = async () => { const u = lastEdit; if (!u) return; lastEdit = null; const o = { deviceId: deviceId(), prov: { kind: 'user' } };
      await addMany(FX.undoEvents(u, o)); savedMsg = `Saved \u2713 frame ${u.f} restored` + tagOf(u.who); draw(); };
    const startFix = (f, w = who) => { edit = { f, game, sid, who: w, throws: [] }; ql.leave.clear(); ql.foul = false; ql.tag = null; pickFix = false; draw(); };
    const push = throws => edit ? editPush(throws) : write(throws);
    const log = kind => push([Q.throwOf(kind, st.standing, { leave: [...ql.leave], foul: ql.foul })]);
    // Two-tap spare (scoring fix 1): pins left on ball 1, then one tap writes the leave and the spare.
    const spareNow = () => { const t1 = Q.throwOf('leave', st.standing, { leave: [...ql.leave] }); return push([t1, { down: t1.leave.length, leave: [], foul: false }]); };
    // v112: current running total = last scored frame from scoreGame, on its own line under the frame strip so the header pill never wraps.
    const runCums = (live.frames || []).map(f => f.cum).filter(v => v != null), runNow = runCums.length ? runCums[runCums.length - 1] : null;
    const frames = h('div', { class: 'frames', id: 'qlFrames', role: 'list', 'aria-label': `Game ${game} frames` }, ...Array.from({ length: 10 }, (_, i) => {
      const fr = live.frames[i], fixable = fr && fr.marks.length && (live.done || i < live.frame - 1);
      const cls = 'fr' + ((edit ? i === edit.f - 1 : !live.done && i === live.frame - 1) ? ' cur' : '') + (fixable ? ' fixable' : '');
      const mk = fr ? fr.marks.join(' ') : '';
      return h('div', { class: cls, role: 'listitem', 'data-f': i + 1, onclick: fixable && !edit ? () => startFix(i + 1) : null, 'aria-label': `${league ? nameOf(who) + ', f' : 'F'}rame ${i + 1}: ${mk || 'not bowled'}${fr && fr.split ? ', split' : ''}${fr && fr.cum != null ? ', ' + fr.cum : ''}` },
        h('span', { class: 'muted', text: String(i + 1) }), h('b', { text: (fr && fr.split ? '\u25CB' : '') + mk }), h('span', { class: 'num', text: fr && fr.cum != null ? String(fr.cum) : '' }));
    }));
    const head = h('div', { class: 'row between' }, h('h2', { class: 'card-title', text: `Quick log \u00b7 game ${game}` }),
      h('span', { class: 'pill', id: 'qlWhere', text: edit ? `Fixing ${league ? (who === 'me' ? 'your ' : nameOf(who) + '\u2019s ') : ''}frame ${edit.f} \u00b7 ball ${st.roll}` : st.done ? `Final ${st.total}` : team && team.up ? `Up: ${team.up.name} \u00b7 frame ${st.frame}` : `Frame ${st.frame} \u00b7 ball ${st.roll}` }));
    // C3: "Saved ✓" flashes once per new write, then fades; the text stays for screen readers and the frame strip shows the result.
    const fresh = savedMsg && savedMsg !== shownMsg; shownMsg = savedMsg;
    const runLine = runNow != null && !st.done && !edit ? h('p', { class: 'small muted ql-run', id: 'qlRun', text: `Total ${runNow}` }) : null;
    const saved = h('p', { class: `ql-saved small ${fresh ? 'ql-flash' : 'ql-quiet'}`, id: 'qlSaved', role: 'status', text: savedMsg });
    const chip = credit && meUp && !(live.done && !edit) ? h('button', { class: 'chip ql-ball', id: 'qlBall', 'aria-expanded': String(ballOpen), 'aria-controls': 'qlBallPick', onclick: () => { ballOpen = !ballOpen; draw(); } },
      h('span', { class: 'chip-k', text: credit === spareBall && facingLeave ? 'Spare ball ' : 'Ball ' }), credit.name, h('span', { class: 'sr-only', text: ', change' })) : null;
    const pickBall = ballOpen && chip ? h('div', { class: 'ql-ballpick', id: 'qlBallPick', role: 'group', 'aria-label': 'Throwing this ball' },
      ...balls.map(x => h('button', { class: 'btn ghost', 'data-ball': x.id, 'aria-pressed': String(thrown && x.id === thrown.id), onclick: () => { ballOpen = false; save({ throwId: x.id }); } }, x.name)),
      bg.spare ? h('button', { class: 'btn ghost ql-rule', id: 'qlSpareRule', 'aria-pressed': String(!!prefs().spareRule), onclick: () => { setPrefs({ spareRule: !prefs().spareRule }); draw(); } },
        `Spares with ${balls[balls.length - 1].name}: ${prefs().spareRule ? 'on' : 'off'}`) : null,
      h('button', { class: 'btn ghost ql-rule', id: 'qlBallDone', onclick: () => { ballOpen = false; draw(); } }, 'Back to scoring')) : null;
    const card = h('div', { class: 'card', id: 'tnLog' }, head, frames, runLine, h('div', { class: 'row between ql-sub' }, saved, chip || ''));
    if (live.done && !edit) {
      card.append(h('p', { class: 'coach', text: `${team && team.mode === 'baker' ? 'Team ' : ''}${st.total} in game ${game}.` }));
      if (Number(st.total) === 300) {
        if (!(hide300 && hide300For === game)) {
          const dismiss = () => { hide300 = true; hide300For = game; draw(); };
          card.append(perfectGameEl(game, dismiss));
        }
      }
      if (team && !fam) card.append(teamBoard(team, game));
      if (fam) {
        card.append(familyStandings(P, s, team));
        card.append(h('button', { class: 'btn primary block', id: 'qlNext', onclick: () => { stopResetTimer(); resetKey = null; save({ game: game + 1 }); } }, `Start game ${game + 1}`),
          h('button', { class: 'btn ghost block', id: 'ffEnd', onclick: async () => { await save({ ended: true, endedTs: Date.now() }); draw(); } }, 'End night & see final standings'));
        return card;
      }
      const rc = nightRecap(P, sid, game);
      if (rc) card.append(rc);
      const rs = resetCard(P, sid, game); if (rs) card.append(rs);
      card.append(h('button', { class: 'btn primary block', id: 'qlNext', onclick: () => { stopResetTimer(); resetKey = null; save({ game: game + 1 }); } }, `Start game ${game + 1}`),
        h('button', { class: 'btn ghost block', id: 'qlEnd', onclick: async () => { const endedTs = Date.now(); await save({ ended: true, endedTs }); const pNow = prefs(); if (WK.isHealthBridgeAvailable(pNow) && WK.healthPrefsOf(pNow).write && sessionActivitySummary) { const P2 = proj(), act2 = sessionActivitySummary(P2, sid), tw = act2 && WK.sessionTimeWindow(P2, sid, act2.minutes); if (tw) WK.writeHealthWorkout({ startIso: tw.startIso, endIso: tw.endIso, estKcal: act2.estKcal }, pNow).catch(() => {}); } import('../feedback.js').then(m => m.gamesFinished(game)).catch(() => {}); toast('Night saved in your Log book.'); go('#/results?night=' + encodeURIComponent(sid)); } }, 'End night'));
      const pn = protectNudge(P); if (pn) card.append(pn);
    } else {
      const pins = h('div', { class: 'pins', id: 'qlPins', role: 'group', 'aria-label': facingLeave ? 'Tap the pins still standing' : 'Tap the pins left standing' },
        ...Q.LAYOUT.map(([pin, col]) => { const up = st.standing.includes(pin);
          return h('button', { class: 'pin', 'data-pin': pin, 'aria-pressed': String(ql.leave.has(pin)), disabled: !up, 'aria-label': `Pin ${pin}`, style: { gridColumn: `${col + 1} / span 2`, gridRow: String(pin >= 7 ? 1 : pin >= 4 ? 2 : pin >= 2 ? 3 : 4) },
            onclick: () => { ql.leave.has(pin) ? ql.leave.delete(pin) : ql.leave.add(pin); draw(); } }, String(pin)); }));
      const n = ql.leave.size;
      // sim2 #5: two rows in a 6-column grid. Row 1 logs the ball; row 2 is Foul, Undo and Fix (or Cancel fix), all in thumb reach.
      const tools = tl();
      const cancel = edit ? h('button', { class: 'btn ghost', id: 'qlFixCancel', onclick: () => { edit = null; ql.leave.clear(); ql.foul = false; draw(); } }, 'Cancel fix', h('span', { class: 'btn-sub', text: `${league ? nameOf(who) + ' \u00b7 ' : ''}frame ${edit.f} unchanged` })) : null;
      // Alpha fix 9 (v85): the main button says what it will record. Foul on: a foul (0 pins). A full rack on a second ball
      // (after a foul) is a spare, not a strike. Same button id and position, so nothing moves under the thumb.
      const lastMark = ((st.frames || [])[st.frames.length - 1] || { marks: [] }).marks.slice(-1)[0], fresh = st.roll === 1 || (st.frame === 10 && (lastMark === 'X' || lastMark === '/'));
      const allLbl = ql.foul ? 'F Foul (0 pins)' : fresh ? 'X Strike' : '/ Spare (all 10)';
      const row1 = [facingLeave ? h('button', { class: 'btn primary', id: 'qlSpare', onclick: () => log('all') }, ql.foul ? 'F Foul (0 pins)' : '/ Spare') : n ? null : h('button', { class: 'btn primary', id: 'qlStrike', 'data-records': ql.foul ? 'F' : fresh ? 'X' : '/', onclick: () => log('all') }, allLbl),
        !facingLeave && n && !ql.foul && (st.roll === 1 || (st.frame === 10 && st.roll === 2)) ? h('button', { class: 'btn primary', id: 'qlSpareNow', onclick: spareNow }, `${n === 1 ? 'Pin' : n + ' pins'} left, then / spare`) : null,
        h('button', { class: 'btn ghost', id: 'qlLeave', disabled: !n, onclick: () => log('leave') }, n ? `Log ${n} standing` : 'Tap pins standing'),
        facingLeave ? h('button', { class: 'btn ghost', id: 'qlMiss', onclick: () => log('none') }, '\u2013 Missed all') : null].filter(Boolean);
      const row2 = [h('button', { class: 'btn ghost', id: 'qlFoul', 'aria-pressed': String(ql.foul), onclick: () => { ql.foul = !ql.foul; draw(); } }, 'F Foul')].concat(cancel ? [cancel] : tools.row);
      const span = (row, x) => { x.style.gridColumn = `span ${6 / row.length}`; return x; };
      const btns = h('div', { class: 'btn-grid ql-btns', id: 'qlBtns' }, ...row1.map(x => span(row1, x)), ...row2.map(x => span(row2, x)));
      // sim2 #5: the spare hint sits on top of the pad, so it shows without scrolling.
      // sim bug 1: hints from the bowler's own hand and strike stand (the same stand as the start line), 20 only when unknown.
      const base = stand ? stand.feet : 20;
      const hint = edit || !meUp ? null : Q.leaveHint(facingLeave ? st.standing : [...ql.leave], base, hand);
      const hintEl = hint ? h('p', { class: 'small ql-hint', id: 'qlHint' }, hint.split ? h('span', { class: 'pill', id: 'qlSplit', text: 'Split' }) : null, ' ',
        `${hint.leave.join('-')}: ` + hint.keys.map(k => `key pin ${k.key} \u2192 stand ${k.board}${k.move === 'none' ? '' : ' (move ' + k.move + ')'}`).join('; or ') + '. Same target.',
        // C3: provenance stays (screen readers, long-press title) but no chips on the pad during scoring.
        h('span', { class: 'sr-only', text: ` From ${stand ? `${hand === 'left' ? 'lefty' : 'righty'} \u00b7 strike stand ${base}` : `${hand === 'left' ? 'lefty' : 'righty'} \u00b7 board 20 assumed`}, 3-6-9 spare system.` })) : null;
      if (hintEl) hintEl.title = `${stand ? `Your strike stand ${base}` : 'Board 20 assumed (no strike stand yet)'}; 3-6-9 spare system`;
      // the ball picker (or the frame picker) takes the pad's place while open, so the sticky pad never covers it
      card.append(pickBall || (pickFix && tools.picker ? h('div', { class: 'ql-pad', id: 'qlPad' }, tools.picker)
        : h('div', { class: 'ql-pad', id: 'qlPad' }, hintEl, pins, btns)));
      if (!facingLeave && !edit && meUp) card.append(h('div', { class: 'fld ql-hit' },
        segmented('First ball hit (optional)', [['pocket', 'Hit: Pocket'], ['high', 'High'], ['light', 'Light']], ql.tag, v => { ql.tag = ql.tag === v ? null : v; draw(); }, 'wide')));
    }
    // triggers: first balls + reads this session, newest last
    const seq = P.shots.filter(x => x.sessionId === sid && x.roll === 1 && x.frame != null).map(x => ({ ts: x.ts, miss: x.miss || (x.down === 10 ? 'strike' : null) }))
      .concat((s.reads || []).map(x => ({ ts: x.ts, read: x.read }))).sort((a, b) => a.ts - b.ts);
    const tr = R.trigger(seq, { hand });
    if (tr) card.append(h('div', { class: 'warn-box', id: 'qlTrigger', role: 'status' }, tr.text, provChip('assumed', 'team rule')));
    if (team && !fam && !(live.done && !edit) && !edit) card.append(teamBoard(team, game));
    if (edit || !live.done) return card;
    // between games: the same Undo / Fix as blocks under the recap
    const t2 = tl();
    for (const x of t2.row) { x.classList.add('block'); card.append(x); }
    if (pickFix && t2.picker) card.append(t2.picker);
    return card;
    // Undo last ball / Undo fix, and Fix a frame with whose frame it is (sim2 #3: my frames any time, a teammate's by name).
    function tl() {
      const row = [];
      const pool = team ? Object.values(team.games).flatMap(v => v.mine) : mine;
      const last = pool.slice().sort((a, b) => (a.ts || 0) - (b.ts || 0))[pool.length - 1];
      if (lastEdit && lastEdit.game === game && lastEdit.sid === sid) { const t = `${league ? nameOf(lastEdit.who) + ' \u00b7 ' : ''}frame ${lastEdit.f}`; row.push(h('button', { class: 'btn ghost', id: 'qlUndoFix', onclick: undoFix }, 'Undo fix', h('span', { class: 'btn-sub', text: t }))); }
      else if (last) row.push(h('button', { class: 'btn ghost', id: 'qlUndo', onclick: async () => { await addMany([voidEvent(last.id, { deviceId: deviceId(), prov: { kind: 'user' } })]); draw(); } }, 'Undo ball', h('span', { class: 'btn-sub', text: `${league ? nameOf(last.who) + ' \u00b7 ' : ''}frame ${last.frame}` })));
      const rows = (league ? team.lineup.filter(x => team.games[x.who]).map(x => ({ who: x.who, name: x.name, st: team.games[x.who].st })) : [{ who, name: null, st: live }])
        .map(r => Object.assign(r, { frames: r.st.frames.filter(fr => fr.marks.length && (r.st.done || fr.f < r.st.frame)).map(fr => fr.f) })).filter(r => r.frames.length);
      if (!rows.length) return { row, picker: null };
      row.push(h('button', { class: 'btn ghost', id: 'qlFix', 'aria-expanded': String(pickFix), onclick: () => { pickFix = !pickFix; draw(); } }, 'Fix a frame'));
      const own = r => r.who === 'me' ? 'your' : `${r.name}\u2019s`;
      const picker = h('div', { class: 'fix-pick', id: 'qlFixPick', role: 'group', 'aria-labelledby': 'qlFixQ' }, h('p', { class: 'small muted', id: 'qlFixQ', text: league ? 'Fix whose frame?' : 'Fix which frame?' }),
        ...rows.map(r => h('div', { class: 'fix-row', 'data-who': r.who }, league ? h('p', { class: 'small', text: r.who === 'me' ? 'You' : r.name }) : null,
          h('div', { class: 'fix-grid' }, ...r.frames.map(f => h('button', { class: 'btn ghost', 'data-fix': f, 'data-who': r.who, 'aria-label': league ? `Fix ${own(r)} frame ${f}` : `Fix frame ${f}`, onclick: () => startFix(f, r.who) }, String(f)))))),
        h('button', { class: 'btn ghost block', id: 'qlFixBack', onclick: () => { pickFix = false; draw(); } }, 'Back to scoring'));
      return { row, picker };
    }
  }
  // ---- GAP (a), between games only: one install offer (once ever), else a backup nudge (no file and >3 games, or file >14 days old).
  // ---- Building pieces (HOME_GAME_FLOW)
  function buildingLine(text) { return h('p', { class: 'small muted bld-line', id: 'tnBuildingLine', text }); }
  function strikeStrip(c) {
    const id = c && (c.id || c.catalogId);
    // v76 (owner t140u): ONE button. "Strike line" was two doors to the same answer; the answer screen (#/strike)
    // now has Standard | Forgiving line and an Adjust button to the Lane view. The id stays for deep links and tests.
    return h('div', { class: 'tn-strike', id: 'tnStrike' }, h('a', { class: 'btn primary block', id: 'tnFindLine', href: '#/lane' + (id ? '?ball=' + encodeURIComponent(id) : '') }, 'Strike line \u203a'));
  }
  function arsenalStrip(P, packedN) {
    const owned = Object.values(P.owned || {}).filter(o => ST.statusOf(o) !== 'retired').length;
    return h('div', { class: 'card bld-strip', id: 'tnArsenal' },
      h('p', { id: 'tnArsenalLine' }, h('b', { text: `Arsenal: ${owned} ${owned === 1 ? 'ball' : 'balls'}` }), ` \u00b7 Tonight\u2019s bag: ${packedN} packed`),
      h('div', { class: 'btn-grid' }, h('a', { class: 'btn ghost', id: 'tnPack', href: '#/bag' }, 'Pack bag'), h('a', { class: 'btn ghost', id: 'tnAddBalls', href: '#/welcome' }, 'Add balls'), h('a', { class: 'btn ghost', id: 'tnArmory', href: '#/arsenal' }, 'Arsenal')));
  }
  // The old return page after End night (#/tonight?night=<id>) still shows the Night saved card; End night now goes to the Log book.
  function returnedCard(P) { return ND.nightDoneCard(P, o.query && o.query.get('night'), { here: shareHere, done: shareDone }, draw); }
  function protectNudge(P) {
    const pf = prefs(), db = hub.db; if (!db) return null;
    if (!PR.isStandalone() && !pf.installAsked) {
      const done = async inst => { setPrefs({ installAsked: true }); PR.askPersist(); if (inst && await PR.promptInstall()) toast('Installed.'); draw(); };
      const how = PR.installHow();
      return h('div', { class: 'tn-recap', id: 'tnProtect', role: 'note' },
        h('p', { class: 'small', text: 'Your games are stored in this browser. Browsers can clear website data, including after 7 days in some Safari cases. Home Screen installation may help retention; keep a separate backup.' }),
        how ? h('p', { class: 'small', id: 'tnInstallHow', text: how }) : h('button', { class: 'btn ghost block', id: 'tnInstall', onclick: () => done(true) }, 'Install the app'),
        h('button', { class: 'btn ghost block', id: 'tnInstallLater', onclick: () => done(false) }, how ? 'Got it' : 'Not now'));
    }
    const at = PR.lastBackupAt(db.meta);
    if (!PR.needsBackup({ games: P.games.length, lastBackupAt: at, snoozeUntil: pf.backupSnooze || 0 })) return null;
    return h('div', { class: 'tn-recap', id: 'tnBackup', role: 'note' },
      h('p', { class: 'small', text: `${PR.lastBackupText(at)} ${P.games.length} ${P.games.length === 1 ? 'game' : 'games'} saved; keep a private backup file and test restoring it on a compatible version.` }),
      h('button', { class: 'btn ghost block', id: 'tnBackupNow', onclick: async () => { await PR.saveBackupFile(db, prefs()); toast('Backup file saved.'); draw(); } }, 'Download backup'),
      h('button', { class: 'btn ghost block', id: 'tnBackupLater', onclick: () => { setPrefs({ backupSnooze: Date.now() + PR.NUDGE_DAYS * PR.DAY }); draw(); } }, 'Remind me in 14 days'));
  }
  // ---- between games / end of night (sim bug 7): series vs average, strikes, spares with pins left, one focus.
  function nightRecap(P, sid, gameNo) {
    const lgAvg = (P.sessions[sid] || {}).event === 'league' ? (prefs().league || {}).myAvg : null;   // sim2 #8
    const list = sessionsOf(P), r = recapOf(list, sid, { myAvg: lgAvg }); if (!r) return null;
    const box = h('div', { class: 'tn-recap', id: 'tnRecap' }, h('p', { class: 'bc-headline', id: 'tnRecapHead', text: r.head }),
      r.support.length ? h('dl', { class: 'bc-figs' }, ...r.support.map(x => h('div', { class: 'bc-fig', 'data-k': x.k }, h('dt', { text: x.label }), h('dd', { text: x.text })))) : null);
    if (r.focus) { const fc = prefs().focus, set = fc && fc.from === sid && fc.text === r.focus.text;
      box.append(h('p', { class: 'bc-focus', id: 'tnRecapFocus', text: r.focus.text }),
        h('button', { class: 'btn ghost block', id: 'tnSetFocus', 'aria-pressed': String(!!set), onclick: () => { setPrefs({ focus: set ? null : { text: r.focus.text, from: sid, ts: Date.now() } }); toast(set ? 'Focus cleared.' : 'Saved. It shows on Strike line next time.'); draw(); } }, set ? 'Next-time focus saved \u2713' : 'Make this my next focus')); }
    const gr = DR.goalResult(P, sid, (P.sessions[sid] || {}).goal); if (gr) box.append(h('p', { class: 'small', id: 'tnGoalResult', text: 'Your goal: ' + gr.text }));
    box.append(h('a', { class: 'btn ghost block', id: 'tnRecapAll', href: '#/session/' + encodeURIComponent(sid) }, 'Whole night, game by game \u203a'),
      h('div', { class: 'btn-grid', id: 'tnAdjRow' },
        h('button', { class: 'btn ghost', id: 'tnAddNote', type: 'button', onclick: () => import('./session.js').then(m => m.openAdjSheet(sid, { game: gameNo, onSaved: draw })) }, 'Add an adjustment note'),
        h('a', { class: 'btn ghost', id: 'tnExportSeries', href: '#/session/' + encodeURIComponent(sid) + '?export=1' }, 'Export series')));
    return box;
  }
  // ---- Bag Advisor (TEAM_PROMPT_BAG_ADVISOR.md): event \u2192 packed bag with roles, evidence and a start line.
  // The advisor's answer for the night's event (null until an event is picked); Tonight and the pad share it.
  function adviceOf(P, s, b) {
    const ap = prefs().advisor || {}, ev = s.event || ap.last || null; if (!ev) return { ev: null };
    const mem = ap[ev] || {}, pat = s.ft != null ? { slug: s.patternSlug, name: s.patternName || s.patternSlug, ft: s.ft, ml: s.ml, ratio: s.ratio } : null;
    const cur = ST.currentBag(P), mine = cur && cur.event === ev ? cur : null, bring = (mine && A.bringOf(mine.bring)) || A.EVENTS[ev].bring;
    const a = A.advise(P, { event: ev, bring, fixed: mine ? { slots: ST.packedIds(P, mine), spare: mine.spare } : null, pattern: pat, tert: TERT, surface: s.surface, style: b.style || 'tweener', health: P.health, swaps: mine ? {} : mem.swaps || {}, current: cur ? cur.slots.map(x => x.owned) : [],
      line: c => lineFor(c, { speed: num(b.speed), rev: num(b.rev), ft: pat ? pat.ft : null }).ml });
    return { ev, mem, pat, mine, bring, a };
  }
  // One start line (P1.5): the ball the pad will credit (the advisor's start ball, or the bowler's own pick / read move).
  function startLine(S) {
    if (!S || !S.name) return '';
    const ml = S.ml, st = ml && !ml.none ? standOf(ml.feet) : null;
    return h('p', { class: 'coach', id: 'advStart', role: 'status', text: st ? `Start with: ${S.name}, from feet ${st.feet}, aim ${fmtHalf(ml.target)} at the arrows.` : `Start with: ${S.name}. ${(ml && ml.reason) || 'Specs not published: no model line'}, so set feet and aim on Strike line.` },
      st ? (ml && ml.kept ? provChip('user', 'your line (set on Strike line)') : provChip(st.assumed ? 'assumed' : 'model', '2-D model')) : null, ' ', aimChip(st, ml, S.catalogId || (S.cat && S.cat.id) || null));
  }
  // Now item 3 (PRODUCT_EVAL_1 #3, 2026-11-02): the Stand \u00b7 Aim chip opens Targeting in one tap (it used to open the Lane, then
  // Targeting was a second tap). Lane is one tap back from Targeting's header. Without a model line Targeting still sets feet and aim.
  function aimChip(st, ml, cid) {
    return h('a', { class: 'chip aim-chip', id: 'tnAimChip', href: '#/target' + (cid || BOWL ? '?' + [cid ? 'ball=' + encodeURIComponent(cid) : '', BOWL ? 'game=1' : ''].filter(Boolean).join('&') : ''), onclick: () => UX.count('aim.chip'), 'aria-label': st ? `Stand ${st.feet}, aim ${fmtHalf(ml.target)}: open Strike line` : 'Stand · Aim › — set on Strike line' },
      st ? `Stand ${st.feet} \u00b7 Aim ${fmtHalf(ml.target)} \u203a` : 'Stand \u00b7 Aim \u203a');
  }
  function advisorCard(P, s, b, adv, start) {
    const ap = prefs().advisor || {}, ev = adv.ev;
    const card = h('div', { class: 'card adv', id: 'tnAdvisor' }, withHelp(h('h2', { class: 'card-title', id: 'advTitle', text: 'Where are you bowling?' }), 'bm-matchup', 'Ball choice'));
    const pick = h('div', { class: 'seg wrap', role: 'radiogroup', 'aria-labelledby': 'advTitle', id: 'advEvent' }, ...Object.entries(A.EVENTS).map(([k, e]) =>
      h('button', { class: 'seg-opt', role: 'radio', 'aria-checked': String(k === ev), 'data-event': k, onclick: () => { setPrefs({ advisor: Object.assign({}, prefs().advisor, { last: k }) }); save({ event: k, pickId: null }); } }, e.short)));
    card.append(pick);
    if (!ev) { card.append(startLine(start), h('p', { class: 'muted small', text: 'Pick one: the bag to pack for it appears here.' })); return [card]; }
    // P1.1/P1.2: when the saved bag is for this event, Tonight shows exactly that bag (its Bring N); else a fresh suggestion.
    const { mem, mine, bring, a } = adv;
    if (a.none) { card.append(h('p', { class: 'muted', text: a.reason }), h('button', { class: 'btn block', onclick: () => go('#/arsenal') }, 'Open Arsenal \u203a')); return [card]; }
    card.append(startLine(start && start.name ? start : { id: a.A.ownedId, name: a.A.name, ml: a.line, catalogId: a.A.catalogId }));
    const packed = !!(mine && mine.packedTs);
    // P1.5: the bag itself is its own card under Start bowling (the lanes-first answer stays on top).
    const bagCard = h('div', { class: 'card adv', id: 'tnBag' }, h('h2', { class: 'card-title', id: 'advBagT', text: (() => { const n = Object.values(P.owned || {}).filter(o => ST.statusOf(o) !== 'retired').length; return `Tonight\u2019s bag \u00b7 Bring ${Math.min(bring, n)} of ${n} owned`; })() }, a.rows.some(r => exOwned(r.ownedId)) ? exBadge() : null));   // alpha fix 7: never 'Bring 3 of 2'
    const list = h('ul', { class: 'adv-list', id: 'advList' }, ...a.rows.map(r => {
      const li = h('li', { class: 'adv-row', 'data-owned': r.ownedId, 'data-role': r.role },
        h('div', { class: 'adv-head' }, h('b', { text: r.name }), exOwned(r.ownedId) ? exBadge() : null, h('span', { class: 'pill' + (r.role === 'benchmark' ? ' gold' : ''), text: r.label || r.role })),
        h('p', { class: 'small muted', text: r.reason }),
        r.warning ? h('p', { class: 'small adv-warn', 'data-warn': '' }, '\u26a0 ' + r.warning) : null);
      li.append(h('button', { class: 'btn ghost', 'data-swap': r.ownedId, 'aria-haspopup': 'dialog', 'aria-label': `Swap ${r.name}`, type: 'button', onclick: () => {
        if (mine) {
          const plan = BE.swapPlan(P, mine, r.ownedId); if (!plan) return;
          openSwapSheet(P, mine, r.ownedId, { onPick: async (from, x) => {   // v99: the same sheet as Bag
            await swapIn(proj(), ST.currentBag(proj()) || mine, from.ownedId, x.ownedId);
            if (swapNeedsReady(x)) await add('ownedBall.edited', x.ownedId, { fields: { status: 'inBag' } });
            toast(`${x.name} in, ${from.name} out.` + (swapNeedsReady(x) ? ` ${x.name} is now Ready.` : ''));
          } });
          return;
        }
        if (!a.bench.length) { toast('No other ball in your bag or at home. Change a ball\u2019s Status on its page.'); return; }
        swapOpen = swapOpen === r.ownedId ? null : r.ownedId; draw();
      } }, 'Swap'));
      if (swapOpen === r.ownedId && !mine) li.append(h('div', { class: 'chips', role: 'group', 'aria-label': `Swap ${r.name} for` }, ...a.bench.map(x => h('button', { class: 'btn ghost', 'data-swap-to': x.ownedId, type: 'button', onclick: async () => {
        const m = Object.assign({}, prefs().advisor), e2 = Object.assign({}, m[ev]); e2.swaps = Object.assign({}, e2.swaps); for (const [k, v] of Object.entries(e2.swaps)) if (v === r.ownedId) delete e2.swaps[k];
        e2.swaps[r.ownedId] = x.ownedId; m[ev] = e2; swapOpen = null; setPrefs({ advisor: m }); draw(); toast(`${x.name} in for ${r.name}.`); } }, x.name))));
      return li; }));
    // v72: Strike line is for the line; the bag's rows fold under one line of ball names (the Bag tab is the full builder).
    const rowsBox = h('details', { class: 'tn-more adv-rows', id: 'tnBagRows', open: bagRowsOpen || !!swapOpen, ontoggle: e => { bagRowsOpen = e.target.open; } },
      h('summary', { id: 'tnBagNames', text: a.rows.map(r => r.name).join(' \u00b7 ') }), list);
    bagCard.append(rowsBox);
    // Clutter audit C7: each row is name + role + one reason; results, confidence and the model's assumptions sit behind one tap.
    const sl = start && start.name ? start.ml : a.line, assumed = sl && !sl.none && standOf(sl.feet).assumed;
    rowsBox.append(h('details', { class: 'tn-more', id: 'advDetails' }, h('summary', { text: 'More details' }),
      h('ul', { class: 'plain' }, ...a.rows.map(r => h('li', { class: 'small', 'data-ev-of': r.ownedId }, h('b', { text: r.name + ' ' }),
        provChip(r.confidence.key === 'measured' ? 'device' : r.confidence.key === 'spec' ? 'catalog' : 'assumed', r.confidence.label), r.evidence ? h('span', { 'data-evidence': '' }, ' ', r.evidence) : null))),
      assumed ? h('p', { class: 'small muted', id: 'advOffset' }, 'Stand = laydown + 7 boards (offset 7 assumed). Set your own on Strike line.') : null));
    const n = a.rows.length;
    bagCard.append(h('div', { class: 'btn-grid' }, h('button', { class: 'btn primary', id: 'advPack', onclick: async () => {
      const ids = a.slots.concat(a.spare ? [a.spare] : []), slots = ids.map(o => ({ owned: o, locked: !!(mine && (mine.slots.find(x => x.owned === o) || {}).locked) }));
      await add('bag.saved', ST.TONIGHT_BAG, { name: `${A.EVENTS[ev].label}`, format: BE.formatOfBring(bring), bring, slots, spare: a.spare || null, excluded: [], eventDate: (mine && mine.eventDate) || today(), source: 'advisor', event: ev, packedTs: Date.now() });
      const m = Object.assign({}, prefs().advisor), e2 = Object.assign({}, m[ev], { packedTs: Date.now(), swaps: {} }); m[ev] = e2; setPrefs({ advisor: m });
      await save({ bagId: ST.TONIGHT_BAG, pickId: a.A.ownedId }); UX.count('bag.built'); toast(`Packed: ${a.rows.map(r => r.name).join(', ')}.`); if (UX.once('first.bag')) setTimeout(() => import('../feedback.js').then(m => m.offerOptIn('bag')).catch(() => {}), 3000); } }, packed ? 'Packed \u2713 Pack again' : `Pack these ${n}`),
      h('button', { class: 'btn ghost', id: 'advBuilder', onclick: () => go('#/bag') }, `Bag builder \u00b7 Bring ${bring} \u203a`)));
    // P1.5: the reasoning behind one tap (Why not the others, Then, Why this bag, What would change it).
    const whyBox = h('details', { class: 'tn-more', id: 'advMore', open: true }, h('summary', { text: 'Why this bag' }));
    if (a.left.length) whyBox.append(h('details', { class: 'why-not-list', id: 'advLeft' }, h('summary', { text: `Why not the others? (${a.left.length})` }),
      h('ul', { class: 'plain' }, ...a.left.map(x => h('li', { class: 'small', 'data-why-not': x.ownedId, 'data-why': x.key }, h('b', { text: x.name + ': ' }), x.text)))));
    if (a.plan.length) whyBox.append(h('p', { class: 'small', id: 'advPlan' }, h('b', { text: 'Then: ' }), a.plan.map(x => `${x.k} ${x.name} (${x.when})`).join(' \u2192 ')));
    whyBox.append(h('p', { class: 'small', id: 'advWhy' }, h('b', { text: 'Why this bag: ' }), a.why),
      h('p', { class: 'small muted', id: 'advChange' }, h('b', { text: 'What would change it: ' }), a.change, ' ', h('a', { class: 'srclink', href: A.MIN_SRC.url, target: '_blank', rel: 'noopener', text: A.MIN_SRC.label })));
    if (a.noData) whyBox.append(h('div', { class: 'row', id: 'advNoData' }, h('button', { class: 'btn sm', onclick: () => go('#/import') }, 'Import results')));
    if (packed) { const pl = packList(a.slots.map(o => ({ ownedId: o, catalogId: P.owned[o] && P.owned[o].catalogId, name: short(P.owned[o] && (P.owned[o].name || (catOf(P.owned[o].catalogId) || {}).name)), benchmark: o === a.A.ownedId, status: P.owned[o] && P.owned[o].status })),
        a.spare ? { ownedId: a.spare, name: short(P.owned[a.spare].name) } : null, { health: P.health });
      bagCard.append(h('details', { class: 'adv-pack', id: 'advPackList', open: true }, h('summary', { text: `Pack list \u00b7 ${pl.rows.length} ball${pl.rows.length === 1 ? '' : 's'}` }),
        h('ol', { class: 'small' }, ...pl.rows.map(x => h('li', {}, h('b', { text: x.name }), ` \u00b7 ${x.role}`))))); }
    return [card, bagCard, whyBox];
  }
  // Scoring fix 1: keep the pad in the lower half (thumb reach) while a game is open, unless "details" is open.
  function padToThumb() {
    const pad = document.getElementById('qlPad'); if (!pad || moreOpen) return;
    const r = pad.getBoundingClientRect(), tb = document.getElementById('tabs'), tr = tb ? tb.getBoundingClientRect() : null;
    const room = (tr && tr.top > innerHeight / 2 ? tr.top : innerHeight) - 8;
    if (r.bottom > room || r.top < innerHeight * 0.3) window.scrollBy(0, r.bottom - room);
    // sim2 #5: a taller pad (hint, Undo, Fix) must not sit over the Saved line / ball chip above it while pinned.
    const prev = pad.previousElementSibling, pb = prev ? prev.getBoundingClientRect().bottom : 0, pt = pad.getBoundingClientRect().top;
    if (pb > pt + 1) window.scrollBy(0, pb - pt);
  }
  // ---- v143 Brief F: (a) Lane-Ready Warm-Up (2-min dynamic tap-through) & (d) 60s Between-Games Reset (skippable, capped)
  function warmupCard(P, s, g) {
    if (!WK.isFitnessOn(prefs()) || !warmupStepsFor || !realFitnessEvents) return null;
    const sid = curSid();
    if ((s.game || 1) !== 1 || (g && g.mine && g.mine.length > 0) || warmupSkippedSid === sid) return null;
    if (realFitnessEvents(P).some(e => e.type === 'fitness.warmupCompleted' && e.sessionId === sid)) return null;
    const steps = warmupStepsFor(P, sid);
    const idx = Math.max(0, Math.min(steps.length - 1, warmupStep));
    const st = steps[idx], last = idx === steps.length - 1;
    return h('div', { class: 'card fit-card', id: 'fitWarmupCard' },
      h('div', { class: 'row between' },
        h('h2', { class: 'card-title', text: 'Lane-ready warm-up' }),
        h('span', { class: 'pill', id: 'fitWarmupProg', text: `${idx + 1} of ${steps.length} · ~${st.secs}s` })),
      h('p', { class: 'fit-step-title', id: 'fitWarmupTitle', text: st.title }),
      h('p', { class: 'small', id: 'fitWarmupCue', text: st.cue }),
      st.focusNote ? h('p', { class: 'small fit-focus', id: 'fitWarmupFocus', text: st.focusNote }) : null,
      h('div', { class: 'row gap fit-actions' },
        h('button', { class: 'btn primary grow', id: 'fitWarmupNext', type: 'button', onclick: async () => {
          if (!last) { warmupStep = idx + 1; draw(); return; }
          warmupStep = 0;
          await add('fitness.warmupCompleted', sid, { steps: steps.length, durationSec: 120 });
          toast('Warm-up logged — loose and ready for frame 1.');
          draw();
        } }, last ? 'Finish warm-up' : 'Next step'),
        h('button', { class: 'btn ghost', id: 'fitWarmupSkip', type: 'button', onclick: () => { warmupSkippedSid = sid; warmupStep = 0; draw(); } }, 'Skip')));
  }
  function resetCard(P, sid, game) {
    if (!WK.isFitnessOn(prefs()) || !RESET_STEPS || !realFitnessEvents) return null;
    const k = sid + '#' + game;
    if (resetSkippedKey === k) return null;
    if (realFitnessEvents(P).some(e => e.type === 'fitness.resetCompleted' && e.sessionId === sid && e.afterGame === game)) return null;
    const active = resetKey === k;
    const finish = async () => {
      const secs = Math.min(RESET_MAX_SECS, Math.max(1, RESET_MAX_SECS - resetLeft));
      stopResetTimer(); resetKey = null;
      await add('fitness.resetCompleted', sid, { afterGame: game, durationSec: secs });
      toast('60-second reset logged.');
      draw();
    };
    const start = () => {
      stopResetTimer(); resetKey = k; resetLeft = RESET_MAX_SECS;
      resetTimer = setInterval(() => {
        resetLeft = Math.max(0, resetLeft - 1);
        const tEl = document.getElementById('fitResetClock');
        if (tEl) tEl.textContent = `${resetLeft}s left (60s cap)`;
        if (resetLeft <= 0) { finish(); }
      }, 1000);
      draw();
    };
    return h('div', { class: 'fit-reset', id: 'fitResetCard' },
      h('div', { class: 'row between' },
        h('b', { text: '60-second between-games reset' }),
        h('span', { class: 'pill', id: 'fitResetClock', text: active ? `${resetLeft}s left (60s cap)` : 'Optional · 60s max' })),
      active ? h('ul', { class: 'plain small fit-reset-list' }, ...RESET_STEPS.map(x => h('li', {}, h('b', { text: x.title + ': ' }), x.cue)))
        : h('p', { class: 'small muted', text: 'Quick shake-out, water, and one loose swing before the next game.' }),
      h('div', { class: 'row gap fit-actions' },
        active ? h('button', { class: 'btn primary grow', id: 'fitResetDone', type: 'button', onclick: finish }, 'Done reset')
          : h('button', { class: 'btn ghost grow', id: 'fitResetStart', type: 'button', onclick: start }, 'Start 60s reset'),
        h('button', { class: 'btn ghost', id: 'fitResetSkip', type: 'button', onclick: () => { stopResetTimer(); resetKey = null; resetSkippedKey = k; draw(); } }, 'Skip')));
  }
  function bowlerOf(P) { return P.bowler || {}; }
  function num(f) { const v = f && typeof f === 'object' ? f.v : f; return v === '' || v == null || isNaN(+v) ? null : +v; }
  draw();
  // The pattern index waits for the first paint (v80). A pattern name entered before it arrives awaits it (see patIn.onchange). No redraw is
  // triggered by a touch: a redraw between pointerdown and click would swallow the tap.
  if (!IDX) PERF.painted.then(loadIndex).then(x => { IDX = x; TERT = R.tertiles(x); draw(); }).catch(() => {});
  const offs = [on('data', () => { if (!body.contains(document.activeElement) || document.activeElement.tagName === 'BUTTON') draw(); })];
  if (BOWL && !FAMILY && WK.liveStripEligible(prefs())) refreshLiveStrip();
  window.__apTonightMs = Math.round(performance.now() - t0);
  return { el, title: BOWL ? 'Game' : 'Strike line', mounted() { if (document.getElementById('tnNow')) padToThumb(); },
    destroy() { clearInterval(liveTimer); stopResetTimer(); WK.keepAwake(false); offs.forEach(f => f()); window.removeEventListener('online', setNet); window.removeEventListener('offline', setNet); } };
}
