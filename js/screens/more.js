import { formatPapText } from '../cc/drillcard.js';
import { isExampleOwned, isExampleProv, isExampleSession } from '../data/seed.js';
const PL = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;   // v139 Brief C: "1 game", never "1 games"
import { profile, setProfile, prefs, setPrefs, deviceId, useCode, status, on, rawGet, rawSet, memMode } from '../store.js';
import { SYNC_LOCAL } from '../cc/protect.js';   // v107 P1-1
import * as hub from '../hub.js';
const { ready } = hub;
import * as PR from '../cc/protect.js';
import * as WK from '../cc/wake.js';
import { h, icon, toast, segmented, sheet, APP_NAME, SLOGAN, SHORT_LINE, VALUE_LINE } from '../ui.js';
import { adjust } from '../ctl.js';
import { go } from '../router.js';
import * as HAND from '../cc/hand.js';
import { applyTheme, BRANDS, DEFAULT_BRAND } from '../main.js';
import { helpDot } from './help.js';
import { START as S } from '../engine.js';
import { accountCard } from './account.js';
import * as PERF from '../perf.js';
import { account } from '../account.js';
import { BUILD as VERSION } from '../cc/feedback.js';   // v111 A-6: one version string, BUILD
export { VERSION };
let communityMod, rubyMod, gameTotalMod, FB;
function fbMod() { return FB ? Promise.resolve(FB) : import('../feedback.js').then(m => (FB = m)); }
function loadMeExtras() {
  return Promise.all([
    import('./community.js').then(m => { communityMod = m; }),
    import('../data/ruby.js').then(m => { rubyMod = m; }),
    import('./gametotal.js').then(m => { gameTotalMod = m; }),
    fbMod()
  ]);
}
// IA P2: the Me screen (header button on every tab): profile, data, appearance, sync, about. PRODUCT_SPINE: Learn, Glossary and patterns links live here (no Learn tab).
export function render() {
  const p = Object.assign({ hand:null, style:null, speed:null, rev:null, entered:{}, pap:'', tilt:'', owned:[] }, profile() || {});
  const editProfile = async () => {
    const { profileForm } = await import('./welcome.js');
    const current = profile() || p, q = { ...current, entered:current.entered ? { ...current.entered } : { speed:current.speed != null && current.speed !== '', rev:current.rev != null && current.rev !== '' } }, f = profileForm(q);
    const s = sheet({ title:'Your profile', id:'profSheet', body:h('div', { class:'stack' }, f.hand, f.style, f.speed, f.rev, f.pap, f.tilt,
      h('button', { class:'btn primary block', id:'profSave', onclick:() => { const bad = f.invalid && f.invalid(); if (bad) { toast(bad, { kind:'bad' }); return; } if (q.hand === 'left' || q.hand === 'right') { q.entered = Object.assign({}, q.entered || {}, { hand:true }); q.handSource = 'user-reported'; } setProfile(q); adjust(Object.fromEntries(['speed','rev'].filter(k => q[k] != null && q[k] !== '').map(k => [k, +q[k]]))); s.close(); toast('Profile saved'); draw(); } }, 'Save profile')) });
  };
  const editBag = () => go('#/welcome' + (hub.db?.meta.ownershipReview?.needed ? '?review=1' : ''));
  const code = h('code', { class:'code', id:'devCode', text:deviceId() });
  const codeIn = h('input', { id:'codeIn', placeholder:'Paste a backup code', 'aria-label':'Backup code', autocomplete:'off', spellcheck:'false' });
  const stat = h('span', { class:'muted small', id:'moreStatus', 'aria-live':'polite' });
  const paintStat = () => stat.textContent = status.text || SYNC_LOCAL;
  const body = h('div', { class:'stack' });
  async function downloadBackup() {
    const db = await ready(); await PR.saveBackupFile(db, prefs()); toast('Backup file saved.'); paintData();
  }
  const dataInfo = h('p', { class:'small', id:'dataInfo', text:'Loading your history\u2026' });
  const dataCounts = h('p', { class:'small', id:'dataCounts' });
  // GAP (a): one plain status chip; the why and the fixes sit behind "Keep it safe".
  const protChip = h('span', { class:'pill', id:'protChip', text:'Checking\u2026' });
  const lastBk = h('p', { class:'small', id:'lastBackup' });
  const protBody = h('div', { class:'stack', id:'protBody' });
  async function paintProtect() {
    const st = await PR.state({ signedIn: !!account.session() }); protChip.textContent = st.label; protChip.className = 'pill' + (st.signedIn || st.standalone || st.persisted ? ' gold' : '');
    protBody.innerHTML = '';
    protBody.append(h('p', { class:'small', text: st.standalone ? 'Installed on this phone. Browser storage can still be lost; keep a separate backup.' : 'Browsers can clear website data. Home Screen installation may improve retention, but is not a backup.' }));
    if (!st.standalone) { const how = PR.installHow();
      protBody.append(how ? h('p', { class:'small', id:'installHow', text:how }) : h('button', { class:'btn ghost block', id:'installBtn', onclick:async () => { if (await PR.promptInstall()) toast('Installed.'); paintProtect(); } }, 'Install the app')); }
    if (!st.persisted && navigator.storage && navigator.storage.persist) protBody.append(h('button', { class:'btn ghost block', id:'askPersist', onclick:async () => { const ok = await PR.askPersist(); toast(ok ? 'Browser retention permission granted; this is not a backup guarantee.' : 'The browser said no. Install the app or keep a backup file.'); paintProtect(); } }, 'Ask the browser to keep my data'));
    protBody.append(h('p', { class:'small muted', text:'Download a backup file below and test restoring it. Keep the file private; loss, corruption or an incompatible version can prevent recovery.' }));
  }
  function paintData() {
    const db = hub.db; if (!db) return; const P = db.projection(), m = db.meta;
    const unsynced = db.events().filter(e => !e.synced).length;
    // Plain words (sim bug 8): what is safe and what to do, counts behind a tap. No developer terms.
    const legacy = !m.backupDownloadedAt && db.meta.legacySnapshot;
    dataInfo.textContent = (db.backend.kind === 'memory' || memMode ? 'Storage is unavailable: some changes last only until this tab closes. Download a backup now. ' : '') + syncLine(m.sync, unsynced) + (legacy ? ' Your data from the older app version is also kept here until you download a backup file.' : '');
    lastBk.textContent = PR.lastBackupText(PR.lastBackupAt(m));
    const realOwned = Object.values(P.owned).filter(o => !isExampleOwned(o)).length;
    const realGames = P.games.filter(g => !isExampleSession(P, g.sessionId)).length;
    const realAggs = P.aggregates.filter(a => !isExampleProv(a) && !isExampleSession(P, a.sessionId)).length;
    const realEvs = db.events().filter(e => !isExampleProv(e) && !isExampleSession(P, e.entityId) && !(e.data && isExampleSession(P, e.data.sessionId))).length;
    dataCounts.textContent = `On this phone: ${PL(realOwned, 'ball')}, ${PL(realGames, 'game')}, ${PL(realAggs, 'LaneTrax report')} (${PL(realEvs, 'saved change')}).`;
  }
  // Server sync of the event log (D3). The quota message comes from the server; the phone keeps everything regardless.
  function syncLine(st, unsynced) {
    if (hub.db?.meta.localRecovery && !['undone','closed'].includes(hub.db.meta.localRecovery.phase)) return 'Local recovery needs review. Sync is paused; no destination changed. Open Import to download the checkpoint, Undo before later edits, or keep completed recovery.';
    if (st?.recoveryBlocked) return 'Account recovery is paused for separate review. Conflicting incoming records were not applied and this attempt uploaded no new local records. Keep this phone’s backup and your account export. Full settings/nonempty-mirror recovery is unsupported here; do not clear this phone.';
    if (!account.active() && (rawGet('ap_backup_sync') !== 'true' || hub.db?.meta.accountBinding)) return `${SYNC_LOCAL} No backup-code copy is made. Download a backup file below.`;
    if (st && st.quota && st.quota.full) return `Server backup is full; your ${unsynced} newest ${unsynced === 1 ? 'change is' : 'changes are'} kept only on this phone. Download a backup file below.`;
    if (!unsynced) return st && st.lastPushAt ? 'Server acknowledged the latest sync to your chosen target.' : 'Saved on this phone. Nothing to back up yet.';
    return `Saved on this phone; ${unsynced} ${unsynced === 1 ? 'change' : 'changes'} waiting to back up${st && st.lastError ? (navigator.onLine === false ? ' (offline, will retry)' : ' (server not reached, will retry)') : ''}.`;
  }
  // Hydration often changes only data counts. Do not tear down unchanged account/privacy
  // text (or focused controls) a second time after the first paint.
  const viewKey = () => JSON.stringify([profile(), hub.db ? Object.keys(hub.db.projection().owned).length : 0, hub.db ? (hub.db.projection().measurements || []).filter(m => m.source === 'ruby').length : 0,
    !!hub.db?.meta.ownershipReview?.needed, !!hub.db?.meta.ownershipReview?.confirmed, hub.db?.meta.accountBinding || null, !!hub.db?.meta.privacyConflict]);
  let paintedKey;
  ready().then(() => { paintData(); if (viewKey() !== paintedKey) draw(); }); paintProtect();
  function rubyProfileBlock() {
  const P = hub.db && hub.db.projection();
  if (!rubyMod) return null;
  const { summarizeRuby, profileFieldsFromRuby } = rubyMod;
  const sum = summarizeRuby(P);
  if (!sum) return null;
  const draft = profileFieldsFromRuby(sum);
  const line = (label, text) => h('div', { class:'row between' }, h('span', { class:'small', text:label }), h('strong', { class:'small', text }));
  const fmt = (st, unit) => { if (!st) return '—'; const n = v => unit === 'rpm' ? String(Math.round(v)) : unit === 'mph' ? (Math.round(v * 100) / 100).toFixed(2) : unit === '°' ? String(Math.round(v * 10) / 10) : String(Math.round(v * 100) / 100); return `${n(st.avg)} ${unit}  (${n(st.min)}–${n(st.max)})`; };
  const pap = (sum.papOver || sum.papUp) ? `${draft.pap}  (across your shots)` : '—';
  const range = sum.dateStart && sum.dateEnd ? `${sum.dateStart.dayIso} to ${sum.dateEnd.dayIso}` : '';
  const apply = () => {
    const cur = Object.assign({ hand:null, style:null, speed:null, rev:null, entered:{}, pap:'', tilt:'', owned:[] }, profile() || {});
    const next = Object.assign({}, cur, draft, { entered: Object.assign({}, cur.entered || {}, { speed:true, rev:true, tilt:true, pap:true }) });
    setProfile(next);
    adjust(Object.fromEntries(['speed','rev'].filter(k => next[k] != null && next[k] !== '').map(k => [k, +next[k]])));
    toast('Profile numbers filled from your Ruby shots.');
    draw();
  };
  return h('div', { class:'stack', id:'rubySensor' },
    h('h3', { class:'section-title', text:'Ruby sensor' }),
    h('p', { class:'small muted', id:'rubySensorMeta', text:`${sum.shots} shot${sum.shots === 1 ? '' : 's'} in ${sum.sessions} session${sum.sessions === 1 ? '' : 's'}${range ? ' · ' + range : ''}. Averages stay here until you choose to use them.` }),
    line('Rev rate', fmt(sum.rev, 'rpm')),
    line('Speed', fmt(sum.speed, 'mph')),
    line('Tilt', fmt(sum.tilt, '°')),
    line('Rotation', fmt(sum.rotation, '°')),
    line('PAP', pap),
    h('button', { class:'btn ghost block', id:'rubyUseProfile', onclick:apply }, 'Use these as my profile numbers'));
}

  function draw() {
    paintedKey = viewKey();
    const pr = profile();
    body.innerHTML = '';
    const build = h('p', { class:'small muted', id:'aboutVersion', text:`Version ${VERSION}` });
    // PRODUCT_SPINE: Learn left the tab bar; it lives here, first on Me (Me is in every spine screen's top bar): a word search
    // (Me -> type -> Enter opens the Glossary), Learn, Glossary and Oil patterns. Click map: docs/PRODUCT_SPINE.md.
    const lq = h('input', { type:'search', class:'search', id:'meSearch', placeholder:'Look up a bowling word', 'aria-label':'Search the Bowling Guide and Glossary', autocomplete:'off', enterkeyhint:'search' });
    body.append(
      h('div', { class:'card', id:'meLearn' }, h('h2', { class:'card-title', text:'Learn' }),
        h('form', { role:'search', id:'meSearchForm', onsubmit:e => { e.preventDefault(); const q = lq.value.trim(); go('#/glossary' + (q ? '?q=' + encodeURIComponent(q) : '')); } }, lq),
        h('div', { class:'btn-grid' }, h('a', { class:'btn ghost', href:'#/learn', id:'meLearnLink' }, 'Learn'), h('a', { class:'btn ghost', href:'#/glossary', id:'meGlossary' }, 'Glossary'), h('a', { class:'btn ghost', href:'#/learn/patterns', id:'mePatterns' }, 'Oil patterns'))),
      h('div', { class:'card' }, h('div', { class:'card-h' }, h('h2', { class:'card-title', text:'Bowler profile' }), h('button', { class:'btn sm ghost', id:'editProfile', onclick:editProfile }, h('span', { html:icon('edit') }), 'Edit')),
        pr ? h('p', { text:`${HAND.handOfProfile(pr) ? HAND.HAND_LABEL[HAND.handOfProfile(pr)] : 'Hand not set'}, ${pr.style === 'two' ? 'two-hander' : (pr.style || 'style not set')}, ${pr.speed != null && pr.speed !== '' ? (+pr.speed).toFixed(1) + ' mph' : 'speed not set'}, ${pr.rev != null && pr.rev !== '' ? pr.rev + ' rpm' : 'revs not set'}${pr.pap ? ', PAP ' + formatPapText(pr.pap) : ''}${pr.tilt ? ', tilt ' + pr.tilt : ''}.` }) : h('p', { class:'muted', text:`Not set. The lane uses mid-range starting values (${S.speed} mph, ${S.rev} rpm) until you enter yours.` }),
        h('div', { class:'row between' }, h('span', { text:`Owned arsenal: ${hub.db ? Object.keys(hub.db.projection().owned).length : 0} physical balls` }), h('button', { class:'btn sm ghost', id:'editBag', onclick:editBag }, hub.db?.meta.ownershipReview?.needed ? 'Review older bag' : 'Add balls')),
        h('div', { class:'row between' }, h('span', { class:'small muted', text:'PAP from your drill card' }), h('a', { class:'btn sm ghost', id:'meDrillScan', href:'#/me/drill-card' }, 'Scan a drill card')),
        rubyProfileBlock()),
      ...(hub.db?.meta.ownershipReview?.needed ? [h('div', { class:'card', id:'legacyReview' }, h('p', { class:'small', text:'Your older catalog view is preserved. It did not prove which physical balls you own. Review your selections; saved balls, games, layouts and aims are not removed.' }), h('a', { class:'btn ghost block', href:'#/welcome?review=1' }, 'Review older bag'))] : []),
      ...(hub.db?.meta.ownershipReview?.confirmed ? [h('button', { class:'btn ghost block', id:'undoOwnershipReview', onclick:async () => { await hub.undoOwnershipReview(); draw(); } }, 'Undo older-bag review (keep all history)')] : []),
      h('div', { class:'card', id:'meFeedback' }, h('div', { class:'card-h' }, h('h2', { class:'card-title', text:'Feedback' }),
          h('button', { class:'btn sm primary', id:'meFeedbackBtn', 'aria-haspopup':'dialog', onclick:() => fbMod().then(m => m.openFeedback()) }, 'Send feedback')),
        h('p', { class:'small muted', text: `A bug, an idea or praise. It goes only to the ${APP_NAME} server, never during a game.` }),
        // v83 (owner t177u): word of mouth is the only channel, so sharing the link is one tap. The bowler's own share sheet; we send nothing.
        h('div', { class:'row gap' }, h('button', { class:'btn sm ghost grow', id:'meShareApp', type:'button', onclick:shareApp }, 'Share the app'),
          FB && FB.settings().usage && FB.settings().crash ? null : h('button', { class:'btn sm ghost grow', id:'meHelpMore', type:'button', 'aria-haspopup':'dialog', onclick:() => fbMod().then(m => m.openOptIn()) }, 'Help improve it'))),
      accountCard(), communityMod ? communityMod.communityCard() : null,
      privacyCard(),
      h('div', { class:'card', id:'dataCard' }, h('div', { class:'card-h' }, h('h2', { class:'card-title', text:'Your data' }), protChip), dataInfo, lastBk,
        h('p',{class:'small muted',id:'syncConflictLimit',text:'Same-account sync uses last-write-wins, not conflict review or server Undo. Export this phone before signing in or changing devices.'}),
        hub.db?.meta.localRecovery && !['undone','closed'].includes(hub.db.meta.localRecovery.phase) ? h('a',{class:'btn ghost block',href:'#/import',id:'reviewLocalRecovery'},'Review local recovery') : null,
        h('details', { class:'tn-more', id:'protMore' }, h('summary', { text:'Keep it safe' }), protBody),
        h('details', { class:'tn-more', id:'dataMore' }, h('summary', { text:'What\u2019s saved' }), dataCounts),
        h('div', { class:'btn-grid' }, h('a', { class:'btn ghost', href:'#/import', id:'goImport' }, 'Import a file'), h('a', { class:'btn ghost', href:'#/import?kind=ruby', id:'goRuby' }, 'Import Ruby CSV'), h('a', { class:'btn ghost', href:'#/import?kind=lanetrax', id:'goLaneTrax' }, 'LaneTrax report'), h('a', { class:'btn ghost', href:'#/card', id:'goCardMore' }, 'My Bowler Card'), h('a', { class:'btn ghost', href:'#/results', id:'goNights' }, 'Log book'), h('a', { class:'btn ghost', href:'#/prep', id:'goPrep' }, 'Tournament prep'), h('button', { class:'btn ghost', id:'moreExport', onclick:async () => (await import('./export.js')).openExport() }, 'Export my arsenal')),
        gameTotalMod ? gameTotalMod.gameTotalButton('moreAddTotal', { onDone: sid => go('#/session/' + encodeURIComponent(sid)) }) : null,
        h('button', { class:'btn ghost block', id:'clearAllData', type:'button', onclick:() => {
          const sh = sheet({ title:'Clear all data?', id:'clearAllSheet', body:h('div', { class:'stack' },
            h('p', { class:'small', text:'This removes all balls, bags, games, lines, notes and settings saved on this device. Download a backup first if you want to keep them.' }),
            h('div', { class:'row gap' },
              h('button', { class:'btn ghost grow', id:'cancelClearAllData', type:'button', onclick:() => sh.close() }, 'Cancel'),
              h('button', { class:'btn primary grow', id:'confirmClearAllData', type:'button', onclick:async () => { sh.close(); await hub.clearAllData(); toast('All local data cleared.'); go('#/welcome', { replace:true }); } }, 'Clear all data'))) });
        } }, 'Clear all data')),
      h('div', { class:'card' }, h('h2', { class:'card-title', text:'Appearance' }), segmented('Mode', [['dark', 'Dark'], ['light', 'Light'], ['system', 'Auto']], prefs().theme || (document.documentElement.dataset.brand === 'heritage' ? 'light' : 'dark'), v => { setPrefs({ theme:v, wraithPrev:null }); applyTheme(v); markLook(); }, 'wide'),
        lookPicker(),
        h('div', { class:'fld', id:'textSizeFld' }, h('span', { text:'Text size' }), segmented('Text size', [['normal', 'Normal'], ['large', 'Large'], ['xl', 'Extra large']], prefs().textSize || 'normal', v => { setPrefs({ textSize:v }); WK.applyTextSize(v); }, 'wide')),
        h('div', { class:'fld', id:'alleyFld' }, h('span', { text:'Alley mode' }), segmented('Alley mode', [['off', 'Off'], ['on', 'On']], prefs().alley === true ? 'on' : 'off', v => { setPrefs({ alley: v === 'on' }); WK.applyAlley(v === 'on'); }, 'wide'),
          h('p', { class:'small muted', id:'alleyNote', text:'Bigger scoring targets and stronger contrast under lane glare.' })),
        h('div', { class:'fld', id:'wakeFld' }, h('span', { text:'Keep the screen on during a game' }), segmented('Keep the screen on during a game', [['on', 'On'], ['off', 'Off']], prefs().wakeLock === false ? 'off' : 'on', v => setPrefs({ wakeLock: v === 'on' }), 'wide'),
          h('p', { class:'small muted', id:'wakeNote', text: WK.supported() ? 'Only while a game is open; off at the last frame or after 10 idle minutes.' : 'This browser can\u2019t keep the screen on; set Auto-Lock in your phone settings instead.' })),
        h('div', { class:'fld', id:'fitnessFld' }, h('span', { text:'Lane-ready fitness' }), segmented('Lane-ready fitness', [['on', 'On'], ['off', 'Off']], WK.isFitnessOn(prefs()) ? 'on' : 'off', v => { setPrefs({ fitness: v === 'on' }); toast(v === 'on' ? 'Lane-ready fitness on.' : 'Lane-ready fitness off. Scoring and stats are unchanged.'); }, 'wide'),
          h('p', { class:'small muted', id:'fitnessNote', text:'Warm-up cards, between-games reset, estimated activity, and warm-up badges. Turning this off leaves scoring and stats untouched.' }))),
      WK.isHealthBridgeAvailable(prefs()) ? (() => {
        const hp = WK.healthPrefsOf(prefs());
        const saveHk = async (next, ask = false) => {
          setPrefs({ appleHealth: next });
          if (ask && next.enabled) await WK.requestHealthPermissions(next);
          draw();
        };
        const toggleRow = (id, label, on, onChange) => h('div', { class:'fld', id }, h('span', { text: label }), segmented(label, [['off', 'Off'], ['on', 'On']], on ? 'on' : 'off', v => onChange(v === 'on'), 'wide'));
        return h('div', { class:'card', id:'appleHealthCard' },
          h('h2', { class:'card-title', text:'Apple Health' }),
          h('p', { class:'small muted', text:'Optional on-device sync on iPhone. Health data stays on this device and is never sent to PinWraith servers.' }),
          toggleRow('hkEnabledFld', 'Apple Health sync', hp.enabled, on => saveHk(Object.assign({}, hp, { enabled: on }), on)),
          hp.enabled ? h('div', { class:'stack', id:'hkTypeToggles' },
            toggleRow('hkCalFld', 'Read active calories', hp.read.activeCalories, on => saveHk(Object.assign({}, hp, { read: Object.assign({}, hp.read, { activeCalories: on }) }), on)),
            toggleRow('hkHrFld', 'Read heart rate', hp.read.heartRate, on => saveHk(Object.assign({}, hp, { read: Object.assign({}, hp.read, { heartRate: on }) }), on)),
            toggleRow('hkStepsFld', 'Read steps', hp.read.steps, on => saveHk(Object.assign({}, hp, { read: Object.assign({}, hp.read, { steps: on }) }), on)),
            toggleRow('hkWorkoutsFld', 'Read existing workouts (skip duplicates)', hp.read.workouts, on => saveHk(Object.assign({}, hp, { read: Object.assign({}, hp.read, { workouts: on }) }), on)),
            toggleRow('hkWriteFld', 'Save finished nights as Bowling workouts', hp.write, on => saveHk(Object.assign({}, hp, { write: on }), on)),
            h('button', { class:'btn ghost block', id:'hkReqBtn', type:'button', onclick: async () => { await WK.requestHealthPermissions(hp); toast('Apple Health permissions updated.'); } }, 'Update Apple Health permissions'),
            h('p', { class:'small muted', text:'If a type was declined earlier, you can enable it anytime in iOS Settings › Health › PinWraith.' })) : null);
      })() : null,
      h('div', { class:'card' }, h('div', { class:'card-h' }, h('h2', { class:'card-title', text:'Sync & backup' }), stat),
        h('p', { class:'small', id:'codeNote', text: account.active() ? 'Chosen target: your account. Signing out pauses sync; it never switches to a backup code.' : hub.db?.meta.accountBinding ? 'Account sync paused. This private history stays local until you sign in to its original account. Backup-code copying and another account are blocked.' : rawGet('ap_backup_sync') === 'true' ? 'Chosen target: backup code. Anyone with that private code can access its copy. Download a file too.' : 'Local only. Backup-code sync is optional and is OFF until you enable it. Anyone with a code can access its copy.' }),
        h('button', { class:'btn ghost block', id:'dlBackup', onclick:downloadBackup }, 'Download backup'),
        !account.session() && !hub.db?.meta.accountBinding && (!hub.db?.meta.localRecovery || ['undone','closed'].includes(hub.db.meta.localRecovery.phase)) ? h('details', { class:'tn-more', id:'backupCodeTools' }, h('summary', { text:'Optional private backup-code sync' }),
          h('p', { class:'small', text:'Enabling this copies this phone’s history to the chosen code and brings its remote history here. Use only a private code you are authorized to use. It is not account sign-in.' }),
          h('div', { class:'row gap wrap' }, code, h('button', { class:'btn sm ghost', id:'copyCode', onclick:async () => { try { await navigator.clipboard.writeText(deviceId()); toast('Private code copied'); } catch (_) { toast('Copy failed', { kind:'bad' }); } } }, 'Copy code')),
          h('button', { class:'btn ghost block', id:'enableCodeSync', onclick:() => { if (useCode(deviceId())) { draw(); paintData(); toast('Backup-code sync enabled. Check server acknowledgement.'); } } }, 'Enable backup-code sync'),
          h('form', { class:'stack', onsubmit:e => { e.preventDefault(); if (useCode(codeIn.value)) { code.textContent = deviceId(); codeIn.value = ''; draw(); paintData(); toast('Chosen code set. Waiting for server acknowledgement.'); } else toast('Code not accepted. Account history cannot move to a backup code.', { kind:'bad' }); } },
            h('label', { class:'fld' }, h('span', { text:'Merge / restore with an authorized backup code' }), codeIn), h('button', { class:'btn primary', type:'submit' }, 'Use code and sync'))) : null),
      installCard(),   // v133: quiet optional Install app row
      h('div', { class:'card', id:'meAbout' }, h('h2', { class:'card-title', text:'About' }),
        h('p', { class:'small muted', id:'aboutSubtitle', text: `${APP_NAME}: ${SHORT_LINE}` }),
        SLOGAN ? h('p', { class:'small muted', id:'aboutSlogan', text: SLOGAN }) : null,
        h('p', { id:'aboutValue', text: VALUE_LINE }),
        h('ul', { class:'plain small wel-moat-list', id:'aboutMoat' }, h('li', {}, h('b', { text:'709 sourced oil patterns.' }), ' The pattern library, each with its length, volume and ratio where published.'), h('li', {}, h('b', { text:'Bag reasoning that explains why.' }), ' Tonight\u2019s bag comes with a reason for each ball, and \u201cWhy not the others?\u201d says why the rest stay home.'), h('li', {}, h('b', { text:'An honest lane model.' }), ' Strike line is a model, not a measurement. It compares with your imported sensor shots and marks specs that are estimated.')),   // v132
        h('p', { class:'small', text: `${APP_NAME} models how each ball in your arsenal reads the lane, and coaches your next move. Ball specs come from manufacturer data (marked est. where estimated). Pattern library: Kegel Pattern Library via CarryDown.` }),
        h('p', { class:'small', id:'aboutPrivacy', text:`Free. No ads, no tracking, no third-party scripts. ${SYNC_LOCAL} A server copy is made only if you turn on backup-code sync, an account or My Team. An account is optional, and you can export or delete it here.` }),
        h('div', { class:'row gap wrap' }, h('a', { class:'btn ghost', href:'https://github.com/majalen3/arsenal-pro-bowling/blob/main/CHANGELOG.md', target:'_blank', rel:'noopener', id:'aboutChanges' }, 'What\u2019s new'),
          h('a', { class:'btn ghost', href:'https://github.com/majalen3/arsenal-pro-bowling', target:'_blank', rel:'noopener', id:'aboutSource' }, 'Source code'),
          h('a', { class:'btn ghost', href:'#/me/usage', id:'aboutUsage' }, 'Tests and usage'),
          h('button', { class:'btn ghost', type:'button', id:'aboutFeedback', 'aria-haspopup':'dialog', onclick:() => fbMod().then(m => m.openFeedback()) }, 'Send feedback'),
          h('a', { class:'btn ghost', href:'privacy.html', id:'aboutPrivacyPage' }, 'Privacy'),
          h('a', { class:'btn ghost', href:'terms.html', id:'aboutTermsPage' }, 'Terms')),   // Now item 5: counts on this phone only
        build));
    // v111 A-6: no "offline build" suffix from the service-worker cache name; About shows BUILD only (one version string).
    paintStat();
  }
  draw();
  // After the first paint (and #acctPitch LCP), fill community, Ruby, Log a game, and feedback.
  const fillExtras = () => loadMeExtras().then(() => { if (body.isConnected) draw(); }).catch(() => {});
  // v101: after PERF.painted (900 ms past the first paint), not one frame after it: the fetches and the redraw landed just before Lighthouse's LCP and were counted in it.
  PERF.painted.then(fillExtras);
  const offA = on('account', () => draw());
  const off = on('status', paintStat), offD = on('data', paintData), offS = on('sync', paintData);
  const el = h('section', { class:'screen list-screen' }, h('header', { class:'appbar' }, h('h1', { class:'title' }, 'Me', helpDot('bm-matchup', 'Speed / rev match'))), body);
  return { el, title:'Me', destroy:() => { offA(); off(); offD(); offS(); const ic = el.querySelector('#meInstall'); if (ic && ic._cleanup) ic._cleanup(); } };
}

// Look picker: each option previews its own tokens.
const LOOKS = { wraith:[APP_NAME, 'Mist and mint'], pine:['Pine & Brass', 'Green and gold'], maple:['Maple & Copper', 'Warm wood'], night:['Night Pocket', 'Navy and ice'], heritage:['Heritage', 'Cream, olive, navy'] };
function lookPicker() {
  const cur = () => BRANDS.includes(prefs().brand) ? prefs().brand : DEFAULT_BRAND, mode = () => document.documentElement.dataset.theme || 'dark';
  return h('div', { class:'fld', id:'lookFld' }, h('span', { text:'Look' }),
    h('div', { class:'theme-pick', role:'radiogroup', 'aria-label':'Look', id:'lookPick' }, BRANDS.map(b => h('button', { type:'button', role:'radio', class:'theme-opt', id:'look-' + b, 'data-look':b, 'data-brand':b, 'data-theme':mode(), 'aria-checked':String(b === cur()),
      onclick:() => { setPrefs({ brand:b }); applyTheme(); markLook(); } },
      h('span', { class:'theme-dots', 'aria-hidden':'true' }, h('i'), h('i'), h('i')), h('span', { text:LOOKS[b][0] }), h('small', { text:LOOKS[b][1] })))));
}
function markLook() {   // after a pick or a mode change: tick the chosen option and re-scope each preview to the current mode
  const cur = BRANDS.includes(prefs().brand) ? prefs().brand : DEFAULT_BRAND;
  document.querySelectorAll('#lookPick .theme-opt').forEach(b => { b.setAttribute('aria-checked', String(b.dataset.look === cur)); b.dataset.theme = document.documentElement.dataset.theme; });
}

// v83: share the app's public link through the phone's own share sheet (or copy it). Only the URL: no ids, no referral codes.
const APP_URL = 'https://majalen3.github.io/arsenal-pro-bowling/';
async function shareApp() {
  try { if (navigator.share) { await navigator.share({ title: APP_NAME, text: (SLOGAN ? SLOGAN + ' ' : '') + 'Free bowling app: build tonight\u2019s bag, find your line, score your games. Works offline.', url: APP_URL }); import('../cc/ux.js').then(m => m.count('app.shared')).catch(() => {}); return; } }
  catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(APP_URL); import('../cc/ux.js').then(m => m.count('app.shared')).catch(() => {}); toast('Link copied. Paste it anywhere.'); } catch (e) { toast(APP_URL, { ms: 8000 }); }
}

// Me > Privacy (owner t163u): the two opt-ins for first-party feedback data, both OFF until the bowler turns them on.

function privacyCard() {
  const st = FB ? FB.settings() : { usage:false, crash:false, queued:0, receipts:false };
  const queued = h('p', { class:'small muted', id:'fbQueued', text: st.queued ? `${st.queued} waiting on this phone to send.` : '' });
  const del = h('button', { class:'btn ghost block', id:'fbDelete', hidden: !st.receipts, onclick:async () => {
    del.disabled = true; const r = await (await fbMod()).deleteMine(); del.disabled = false;
    if (r.ok) { del.hidden = true; toast(r.deleted ? `Deleted ${r.deleted} from the server.` : 'Nothing of yours was left on the server.'); } else toast('Could not reach the server. Try again when online.', { kind:'bad' });
  } }, 'Delete feedback I sent');
  return h('div', { class:'card', id:'mePrivacy' }, h('h2', { class:'card-title', text:'Privacy' }),
    h('div', { class:'fld', id:'usageFld' }, h('span', { text:'Share anonymous usage counts' }),
      segmented('Share anonymous usage counts', [['off', 'Off'], ['on', 'On']], st.usage ? 'on' : 'off', v => { fbMod().then(m => { m.setUsage(v === 'on'); toast(v === 'on' ? 'Usage counts on. Only counts are sent, from now on.' : 'Usage counts off.'); }); }, 'wide'),
      h('p', { class:'small muted', text:'Totals only, like how many bags were built, Optimize taps and games logged. No ids, names, balls or scores. Counting starts when you turn it on.' })),
    h('div', { class:'fld', id:'crashFld' }, h('span', { text:'Send crash reports' }),
      segmented('Send crash reports', [['off', 'Off'], ['on', 'On']], st.crash ? 'on' : 'off', v => { fbMod().then(m => { m.setCrash(v === 'on'); toast(v === 'on' ? 'Crash reports on.' : 'Crash reports off.'); }); }, 'wide'),
      h('p', { class:'small muted', text:'When the app hits an error: the error text and where in the code, with links and anything in quotes removed. App version, screen and device kind. At most 5 per visit.' })),
    queued, del, h('a', { class:'small fb-link', href:'privacy.html#feedback', id:'mePrivacyLink' }, 'What is collected'));
}

// v133 (Part B Phase 7): quiet, optional Install app row on Me (never a popup; reuses protect.js beforeinstallprompt capture).
function installCard() {
  const card = h('div', { class: 'card me-install', id: 'meInstall' }); let ok = false;
  const paint = () => { card.innerHTML = '';
    card.append(h('h2', { class: 'card-title', text: 'Install app' }), ok || PR.isStandalone() ? h('p', { class: 'small muted', id: 'meInstallState', text: 'Installed on this device.' })
      : PR.canPrompt() ? h('button', { class: 'btn ghost block me-install-btn', id: 'meInstallBtn', type: 'button', onclick: async () => { ok = await PR.promptInstall(); if (ok) toast('PinWraith installed.'); paint(); } }, 'Install PinWraith')
      : h('p', { class: 'small muted', id: 'meInstallHow', text: PR.installHow() })); };
  const ev = ['beforeinstallprompt', 'appinstalled'];
  paint(); ev.forEach(e => window.addEventListener(e, paint));
  card._cleanup = () => ev.forEach(e => window.removeEventListener(e, paint));
  return card;
}

// ---- v145: Tile-based Home Screen (#/home) & dedicated Activity & Health view (#/activity) ----
let _cardMod = null;
const cardMod = () => _cardMod ? Promise.resolve(_cardMod) : import('../cc/card.js').then(m => (_cardMod = m));

function isDarkNow() {
  const t = prefs().theme || 'dark';
  return t === 'system' ? matchMedia('(prefers-color-scheme: dark)').matches : t !== 'light';
}

function realOwnedCount(P) {
  return Object.values((P && P.owned) || {}).filter(o => o && !o.removed && o.status !== 'retired' && !isExampleOwned(o)).length;
}

function activeBagInfo(P) {
  const bags = Object.values((P && P.bags) || {}).filter(b => b && !b.removed);
  const active = (prefs().bagId && P && P.bags && P.bags[prefs().bagId] && !P.bags[prefs().bagId].removed) ? P.bags[prefs().bagId] : bags[0];
  if (!active) return { packed: 0, name: null };
  const ids = (active.ballIds || []).filter(id => {
    const o = P && P.owned && P.owned[id];
    return o && !o.removed && o.status !== 'retired' && !isExampleOwned(o);
  });
  return { packed: ids.length, name: active.name || null };
}

function openRealSession(P) {
  const sess = Object.values((P && P.sessions) || {}).filter(s => s && !s.removed && !s.endedTs && !s.closed && !isExampleSession(P, s.id));
  if (!sess.length) return null;
  sess.sort((a, b) => (b.ts || 0) - (a.ts || 0));
  const s = sess[0];
  const hasShots = ((P && P.shots) || []).some(x => x && x.sessionId === s.id && !isExampleProv(x));
  return hasShots ? s : null;
}

function homeTile({ id, href, ic, title, sub, badge, primary }) {
  const icWrap = h('span', { class: 'home-tile-ic', 'aria-hidden': 'true' });
  icWrap.innerHTML = icon(ic);
  return h('a', { class: 'home-tile' + (primary ? ' home-tile--primary' : ''), id, href },
    h('div', { class: 'home-tile-top' },
      icWrap,
      badge ? h('span', { class: 'pill home-tile-badge', text: badge }) : h('span', { class: 'home-tile-chev', 'aria-hidden': 'true', text: '\u203a' })),
    h('span', { class: 'home-tile-title', text: title }),
    h('span', { class: 'home-tile-sub', text: sub }));
}

export function renderHome() {
  const el = h('section', { class: 'screen home-screen', id: 'homeScreen' });
  const body = h('div', { class: 'stack home-body' });
  const themeBtn = h('button', { class: 'btn ghost sm home-theme-btn', id: 'homeThemeBtn', type: 'button', onclick: () => {
    const nextDark = !isDarkNow();
    setPrefs({ theme: nextDark ? 'dark' : 'light', brand: nextDark ? 'wraith' : 'heritage' });
    applyTheme();
    paintThemeBtn();
    toast(nextDark ? 'Wraith dark mode on.' : 'Heritage light mode on.');
  } });
  function paintThemeBtn() {
    const dark = isDarkNow();
    themeBtn.innerHTML = icon(dark ? 'sun' : 'moon') + '<span>' + (dark ? 'Light' : 'Wraith') + '</span>';
    themeBtn.setAttribute('aria-label', dark ? 'Switch to Heritage light mode' : 'Switch to Wraith dark mode');
  }
  paintThemeBtn();
  const bar = h('header', { class: 'appbar' },
    h('h1', { class: 'title', text: APP_NAME }),
    h('div', { class: 'appbar-actions' }, themeBtn));
  el.append(bar, body);

  function draw() {
    body.innerHTML = '';
    const P = hub.db ? hub.db.projection() : null;
    const C = _cardMod;
    const owned = realOwnedCount(P);
    const bag = activeBagInfo(P);
    const live = openRealSession(P);
    const realS = (C && P) ? C.sessionsOf(P) : [];
    const realScores = realS.flatMap(s => (s.scores || []).map(x => typeof x === 'number' ? x : Number(x && (x.score ?? x.total)))).filter(Number.isFinite);
    const realGames = realScores.length;
    const realAvg = realGames ? Math.round(realScores.reduce((a, b) => a + b, 0) / realGames) : null;
    const hkAvail = WK.isHealthBridgeAvailable(prefs());
    const hkOn = hkAvail && WK.healthPrefsOf(prefs()).enabled;
    const fit = (C && P && WK.isFitnessOn(prefs())) ? C.bowlerFitnessSummary(P) : null;

    // Contextual status strip (real data only — sample games never count)
    const heroStats = [];
    if (owned) heroStats.push(PL(owned, 'ball'));
    if (realGames) heroStats.push(PL(realGames, 'game'));
    if (realAvg != null) heroStats.push(realAvg + ' avg');
    const hero = h('div', { class: 'card home-hero', id: 'homeHero' },
      h('div', { class: 'home-hero-row' },
        h('div', { class: 'home-hero-copy' },
          h('p', { class: 'home-hero-eyebrow', text: live ? 'SESSION IN PROGRESS' : 'COMMAND CENTER' }),
          h('p', { class: 'home-hero-lead', text: live
            ? 'Game ' + (live.game || 1) + ' is open on the lanes'
            : (heroStats.length ? heroStats.join(' · ') : 'Pack tonight’s bag or jump right into a session') })),
        live
          ? h('a', { class: 'btn primary sm', id: 'homeResumeBtn', href: '#/bowl' }, 'Resume ›')
          : h('a', { class: 'btn primary sm', id: 'homeStartBtn', href: '#/bag' }, 'Pack bag')));

    const bowlSub = live
      ? 'Game ' + (live.game || 1) + ' live — resume scoring'
      : (bag.packed ? PL(bag.packed, 'ball') + ' packed · score a game' : 'Pack tonight’s bag & score');
    const arsSub = owned ? PL(owned, 'owned ball') : 'Add your bowling balls';
    const logSub = realGames
      ? PL(realGames, 'game') + ' · ' + PL(realS.length, 'night')
      : 'Past sessions & series';
    const actSub = hkOn
      ? 'Apple Health connected'
      : hkAvail
        ? 'Connect Apple Health & Watch'
        : (fit && fit.sessionsCount
            ? '~' + Math.round(fit.totalEstKcal / fit.sessionsCount) + ' kcal/night est. · warm-up'
            : 'Calories, Watch HR & warm-up');
    const cardSub = realAvg != null
      ? realAvg + ' avg · leaves & trophies'
      : 'Average, leaves & trophy case';

    const grid = h('div', { class: 'home-grid', id: 'homeGrid', role: 'navigation', 'aria-label': 'PinWraith sections' },
      // v146: zero-ball on-ramp. #/bowl scores with a house ball even when no ball is owned (no add-a-ball gate).
      homeTile({ id: 'homeTileScore', href: '#/bowl', ic: 'pin', title: 'Score a game', sub: live ? 'Game ' + (live.game || 1) + ' live, keep scoring' : 'Just score: house ball is fine', badge: live ? 'Live' : null, primary: true }),
      homeTile({ id: 'homeTileBowl', href: live ? '#/bowl' : '#/bag', ic: 'bag', title: 'Bowl / Bag', sub: bowlSub, badge: live ? 'Live' : null }),
      homeTile({ id: 'homeTileArsenal', href: '#/arsenal', ic: 'arsenal', title: 'Arsenal', sub: arsSub }),
      homeTile({ id: 'homeTileLane', href: '#/tonight', ic: 'target', title: 'Strike Line', sub: 'Lane model & adjustments' }),
      homeTile({ id: 'homeTileLog', href: '#/results', ic: 'results', title: 'Log Book', sub: logSub }),
      homeTile({ id: 'homeTileActivity', href: '#/activity', ic: 'activity', title: 'Activity & Health', sub: actSub, badge: hkOn ? 'Health' : null }),
      homeTile({ id: 'homeTileCard', href: '#/card', ic: 'star', title: 'Bowler Card', sub: cardSub }),
      homeTile({ id: 'homeTileGuide', href: '#/guide', ic: 'learn', title: 'Encyclopedia', sub: 'Bowling Guide: plain answers to bowling words' }));

    const quick = h('div', { class: 'home-quick', id: 'homeQuick' },
      h('a', { class: 'btn ghost grow', id: 'homeMeLink', href: '#/me' }, 'Profile & Settings'),
      h('a', { class: 'btn ghost grow', id: 'homeLearnLink', href: '#/learn' }, 'Lane Guide'));
    // v147: 1-tap Family & Friends night on one phone. A slim action row under the tiles, so the 8-tile grid stays as it is.
    const family = h('a', { class: 'btn ghost block home-family', id: 'homeFamilyLink', href: '#/family' }, 'Family & Friends night · pass one phone ›');

    body.append(hero, grid, family, quick);
  }

  draw();
  Promise.all([ready(), cardMod()]).then(() => draw()).catch(() => {});
  const offData = on('data', draw);
  const offPrefs = on('prefs', () => { paintThemeBtn(); draw(); });
  return { el, title: 'Home', destroy() { offData(); offPrefs(); } };
}

const SESSION_TRACKS = [
  ['Duration', 'Start-to-finish lane time from your scored frames.'],
  ['Deliveries', 'Total shots thrown, counted automatically as you score.'],
  ['Active calories', 'Apple Watch kcal when connected, or a labelled estimate.'],
  ['Heart rate', 'Watch average & peak BPM during your session window.'],
  ['Steps', 'Auto Apple Health steps (manual fallback if disconnected).'],
  ['Workout sync', 'Saves finished nights as a Bowling workout; skips duplicates.'],
];

export function renderActivity() {
  const el = h('section', { class: 'screen act-screen', id: 'activityScreen' });
  const body = h('div', { class: 'stack' });
  const tracksBtn = h('button', { type: 'button', class: 'help-dot act-tracks-dot', id: 'actTracksHelp', 'aria-label': 'Help: What a session tracks', 'aria-haspopup': 'dialog', onclick: () => {
    sheet({ title: 'What a session tracks', id: 'actTracksSheet', body: h('div', { class: 'stack' },
      h('p', { class: 'small muted', text: 'Everything below runs automatically as you score — no timers or manual logging required.' }),
      h('ul', { class: 'act-tracks' }, ...SESSION_TRACKS.map(([k, desc]) => h('li', { class: 'act-track-row' }, h('b', { class: 'act-track-k', text: k }), h('span', { class: 'small muted', text: desc }))))) });
  } }, h('span', { class: 'help-i', 'aria-hidden': 'true', text: '?' }));
  const bar = h('header', { class: 'appbar' },
    h('a', { class: 'btn ghost sm', id: 'actHomeBack', href: '#/home', 'aria-label': 'Back to Home' }, '← Home'),
    h('h1', { class: 'title', text: 'Activity & Health' }, tracksBtn));
  el.append(bar, body);
  let trendMetric = 'deliveries';
  let settingsOpen = false;
  const hkCache = new Map();   // sid -> health window result (on-device only)

  function openWarmupSheet(P, C) {
    const live = openRealSession(P);
    const sid = (live && live.id) || ('warmup-' + Date.now().toString(36));
    const steps = C.warmupStepsFor(P, live ? live.id : null);
    let idx = 0;
    const content = h('div', { class: 'stack' });
    const sh = sheet({ title: '2-Min Lane-Ready Warm-Up', id: 'actWarmupSheet', body: content });
    function paintStep() {
      content.innerHTML = '';
      const st = steps[idx], last = idx === steps.length - 1;
      content.append(
        h('div', { class: 'row between' },
          h('span', { class: 'pill', text: 'Step ' + (idx + 1) + ' of ' + steps.length }),
          h('span', { class: 'small muted', text: st.secs ? st.secs + ' sec' : '~20 sec' })),
        h('p', { class: 'fit-step-title', text: st.title }),
        h('p', { class: 'small', text: st.cue }),
        st.focusNote ? h('p', { class: 'small fit-focus', text: st.focusNote }) : null,
        h('div', { class: 'row gap fit-actions' },
          idx > 0 ? h('button', { class: 'btn ghost', type: 'button', onclick: () => { idx--; paintStep(); } }, 'Back') : null,
          h('button', { class: 'btn primary grow', id: 'actWarmupNext', type: 'button', onclick: async () => {
            if (!last) { idx++; paintStep(); return; }
            await hub.add('fitness.warmupCompleted', sid, { steps: steps.length, durationSec: 120 });
            sh.close();
            toast('Warm-up complete — lane ready.');
            draw();
          } }, last ? 'Done' : 'Next step')));
    }
    paintStep();
  }

  const tile = (v, k, id) => h('div', { class: 'act-metric', id: id || null }, h('span', { class: 'act-metric-v', text: v }), h('span', { class: 'act-metric-k', text: k }));
  const sessHref = id => '#/session/' + encodeURIComponent(id);

  function heroCard(P, C, latest) {
    const act = C.sessionActivitySummary(P, latest.id);
    const lb = C.poundsLifted(P, latest.id);
    const hk = hkCache.get(latest.id) || null;
    const watchKcal = hk && hk.calories != null && hk.calories > 0;
    const kcalV = watchKcal ? Math.round(hk.calories).toLocaleString() : act ? '~' + act.estKcal : null;
    const chips = [];
    if (hk && hk.steps != null && hk.steps > 0) chips.push(h('span', { class: 'pill', id: 'actHeroSteps', text: Math.round(hk.steps).toLocaleString() + ' steps · Apple Watch' }));
    else if (act && act.manualSteps) chips.push(h('span', { class: 'pill', id: 'actHeroSteps', text: act.manualSteps.toLocaleString() + ' steps · logged by you' }));
    if (hk && hk.heartRateAvg != null) chips.push(h('span', { class: 'pill', id: 'actHeroHr', text: Math.round(hk.heartRateAvg) + ' bpm avg' + (hk.heartRatePeak != null ? ' · ' + Math.round(hk.heartRatePeak) + ' peak' : '') }));
    return h('a', { class: 'card act-hero', id: 'actHero', href: sessHref(latest.id), 'aria-label': 'Last night, ' + C.friendlyDate(latest.date) + '. Open full session stats' },
      h('div', { class: 'card-h' }, h('h2', { class: 'card-title', text: 'Last night' }), h('span', { class: 'small muted', id: 'actHeroDate', text: C.friendlyDate(latest.date) })),
      h('div', { class: 'act-metrics act-metrics-4', id: 'actHeroMetrics' },
        tile(act ? String(act.deliveries) : '0', 'Deliveries'),
        tile(act ? act.minutes + ' min' : '–', 'Active time'),
        kcalV ? h('div', { class: 'act-metric' }, h('span', { class: 'act-metric-v', text: kcalV }), h('span', { class: 'act-metric-k', text: 'Calories' }),
          h('span', { class: 'pill act-tag', id: 'actHeroKcalTag', text: watchKcal ? 'Apple Watch' : 'Estimate' })) : null,
        tile(lb.pounds != null ? lb.pounds.toLocaleString() : 'Not counted', 'Lb lifted', 'actHeroLb')),
      lb.note ? h('p', { class: 'small muted', id: 'actHeroLbNote', text: lb.note }) : null,
      chips.length ? h('div', { class: 'fit-chips', id: 'actHeroChips' }, ...chips) : null,
      h('span', { class: 'small act-hero-more', text: 'Full session stats ›' }));
  }

  function seasonStrip(C, P) {
    const f = C.seasonActivity(P);
    const tiles = [
      tile(String(f.nights), f.nights === 1 ? 'Night' : 'Nights'),
      tile(f.deliveries.toLocaleString(), 'Deliveries'),
      tile(f.pounds != null ? f.pounds.toLocaleString() : 'Not counted', 'Lb lifted'),
      f.manualSteps != null ? tile(f.manualSteps.toLocaleString(), 'Steps') : tile(String(f.minutes), 'Active min'),
    ];
    if (f.manualSteps != null) tiles.push(tile(String(f.minutes), 'Active min'));
    return h('div', { class: 'card', id: 'actSeason' },
      h('div', { class: 'card-h' }, h('h2', { class: 'card-title', text: 'Season' }),
        f.first ? h('span', { class: 'small muted', id: 'actSeasonRange', text: f.first === f.last ? C.friendlyDate(f.first) : C.friendlyDate(f.first) + ' – ' + C.friendlyDate(f.last) }) : null),
      h('div', { class: 'act-metrics act-metrics-4', id: 'actSeasonTiles' }, ...tiles),
      f.pounds == null && f.poundsSkipped ? h('p', { class: 'small muted', text: 'Lb lifted needs a known ball weight on your owned balls.' }) : null);
  }

  function trendCard(C, P) {
    const t = C.trendBars(P, trendMetric);
    if (!t.show) return null;
    const unit = { deliveries: 'deliveries', minutes: 'min', pounds: 'lb' }[t.metric];
    return h('div', { class: 'card', id: 'actTrend' },
      h('h2', { class: 'card-title', text: 'Last ' + t.bars.length + ' nights' }),
      segmented('Trend metric', C.TREND_METRICS, trendMetric, v => { trendMetric = v; draw(); }, 'wide'),
      h('div', { class: 'trend-bars', id: 'actTrendBars', role: 'list' }, ...t.bars.map(b =>
        h('a', { class: 'trend-col', role: 'listitem', href: sessHref(b.id), 'data-sid': b.id, 'data-level': String(b.level), 'aria-label': b.label + ': ' + b.value.toLocaleString() + ' ' + unit + '. Open full session stats' },
          h('span', { class: 'trend-v', text: b.value ? b.value.toLocaleString() : '0' }),
          h('span', { class: 'trend-track' }, h('span', { class: 'trend-bar' })),
          h('span', { class: 'trend-d', text: b.label.replace(/^\w+, /, '') })))),
      t.metric === 'pounds' && !t.max ? h('p', { class: 'small muted', text: 'Lb lifted shows once your balls have a known weight.' }) : null);
  }

  function staminaCard(C, P) {
    const st = C.staminaByGame(P);
    if (!st.show) return null;
    return h('div', { class: 'card', id: 'actStamina' },
      h('h2', { class: 'card-title', text: 'Stamina · ' + st.positions.map(p => p.label).join(' → ') }),
      h('div', { class: 'act-metrics', id: 'actStaminaTiles' }, ...st.positions.map(p => tile(String(p.avg), p.label + ' avg'))),
      st.sentence ? h('p', { class: 'small', id: 'actStaminaLine', text: st.sentence }) : null,
      st.warmup ? h('p', { class: 'small muted', id: 'actStaminaWarm', text: st.warmup.text }) : null,
      h('p', { class: 'small muted', text: 'Across ' + st.nights + ' nights with 2+ games.' }));
  }

  function readinessCard(P, C, latest) {
    const r = C.readinessSummary(P);
    const lastSore = C.lastSoreSpot(P);
    const curSpot = lastSore ? lastSore.spot : null;
    const targetSid = (openRealSession(P) && openRealSession(P).id) || (latest && latest.id) || ('check-' + Date.now().toString(36));
    return h('div', { class: 'card fit-card', id: 'actReadinessCard' },
      h('h2', { class: 'card-title', text: 'Readiness' }),
      r.dots.length ? h('div', { class: 'ready-dots', id: 'actReadyDots', role: 'img', 'aria-label': r.text }, ...r.dots.map(d => h('span', { class: 'ready-dot' + (d.warmed ? ' on' : ''), title: d.label }))) : null,
      r.text ? h('p', { class: 'small', id: 'actReadyText', text: r.text }) : null,
      r.soreText ? h('p', { class: 'small', id: 'actSoreCounts', text: 'Sore spots: ' + r.soreText }) : null,
      h('button', { class: 'btn primary block', id: 'actWarmupBtn', type: 'button', onclick: () => openWarmupSheet(P, C) }, 'Start 2-min Lane-Ready Warm-Up'),
      h('details', { class: 'fit-sub', id: 'actCheckin' }, h('summary', { text: 'Check in: any sore spots?' }),
        h('div', { class: 'fit-chips' }, ...C.SORE_SPOTS.map(sp =>
          h('button', { class: 'btn ghost sm fit-chip', type: 'button', 'data-sore': sp.id, 'aria-pressed': String(curSpot === sp.id), onclick: async () => {
            await hub.add('fitness.soreSpotLogged', targetSid, { spot: sp.id, label: sp.label });
            toast(sp.id === 'none' ? 'Logged: felt great.' : 'Logged: ' + sp.label + '. Next warm-up will include a gentle cue.');
            draw();
          } }, sp.label))),
        h('p', { class: 'small muted', text: C.SORE_SPOT_NOTE })));
  }

  function healthSettings(p) {
    if (!WK.isHealthBridgeAvailable(p)) return null;
    const hp = WK.healthPrefsOf(p);
    const saveHk = async (next, ask = false) => {
      setPrefs({ appleHealth: next });
      if (ask && next.enabled) await WK.requestHealthPermissions(next);
      draw();
    };
    const toggleRow = (id, label, onVal, onChange) => h('div', { class: 'fld', id },
      h('span', { text: label }),
      segmented(label, [['off', 'Off'], ['on', 'On']], onVal ? 'on' : 'off', v => onChange(v === 'on'), 'wide'));
    return h('details', { class: 'card', id: 'actHealthSettings', open: settingsOpen ? '' : null, ontoggle: e => { settingsOpen = e.target.open; } },
      h('summary', { class: 'row between', id: 'actHealthSummary' }, h('span', { text: 'Health settings' }),
        h('span', { class: 'pill ' + (hp.enabled ? 'gold' : ''), id: 'actHkStatus', text: hp.enabled ? 'Connected' : 'Not connected' })),
      h('div', { class: 'stack', id: 'actHealthCard' },
        h('p', { class: 'small muted', text: 'Optional on-device sync on iPhone. Health data stays on this device and is never sent to PinWraith servers.' }),
        toggleRow('actHkEnabledFld', 'Apple Health sync', hp.enabled, onVal => saveHk(Object.assign({}, hp, { enabled: onVal }), onVal)),
        hp.enabled ? h('div', { class: 'stack', id: 'actHkToggles' },
          toggleRow('actHkCalFld', 'Read active calories', hp.read.activeCalories, onVal => saveHk(Object.assign({}, hp, { read: Object.assign({}, hp.read, { activeCalories: onVal }) }), false)),
          toggleRow('actHkHrFld', 'Read heart rate', hp.read.heartRate, onVal => saveHk(Object.assign({}, hp, { read: Object.assign({}, hp.read, { heartRate: onVal }) }), false)),
          toggleRow('actHkStepsFld', 'Read steps', hp.read.steps, onVal => saveHk(Object.assign({}, hp, { read: Object.assign({}, hp.read, { steps: onVal }) }), false)),
          toggleRow('actHkWorkoutsFld', 'Skip duplicate workouts', hp.read.workouts, onVal => saveHk(Object.assign({}, hp, { read: Object.assign({}, hp.read, { workouts: onVal }) }), false)),
          toggleRow('actHkWriteFld', 'Save finished nights as Bowling workouts', hp.write, onVal => saveHk(Object.assign({}, hp, { write: onVal }), false)),
          h('button', { class: 'btn primary block', id: 'actHkReqBtn', type: 'button', onclick: async () => { await WK.requestHealthPermissions(hp); toast('Apple Health permissions updated.'); } }, 'Update Apple Health permissions'),
          h('p', { class: 'small muted', text: 'If a permission was declined earlier, enable it anytime in iOS Settings › Health › PinWraith.' })) : null));
  }

  function connectBanner(p) {
    if (!WK.isHealthBridgeAvailable(p) || WK.healthPrefsOf(p).enabled) return null;
    return h('div', { class: 'row between act-connect', id: 'actConnectBanner' },
      h('span', { class: 'small', text: 'Connect Apple Health for Watch steps, heart rate and calories.' }),
      h('button', { class: 'btn', id: 'actConnectBtn', type: 'button', onclick: async () => {
        const next = Object.assign({}, WK.healthPrefsOf(prefs()), { enabled: true });
        setPrefs({ appleHealth: next }); await WK.requestHealthPermissions(next); draw();
      } }, 'Connect'));
  }

  async function loadHealth(P, C, nights) {
    const p = prefs();
    if (!WK.liveStripEligible(p)) return;
    let changed = false;
    for (const s of nights.slice(-10)) {
      if (hkCache.has(s.id)) continue;
      const a = C.sessionActivitySummary(P, s.id);
      const tw = WK.sessionTimeWindow(P, s.id, a ? a.minutes : 45);
      if (!tw) { hkCache.set(s.id, null); continue; }
      hkCache.set(s.id, await WK.readHealthWindow(tw.startIso, tw.endIso, p));
      changed = true;
    }
    if (changed && el.isConnected) draw();
  }

  function draw() {
    body.innerHTML = '';
    const P = hub.db ? hub.db.projection() : null;
    const C = _cardMod;
    const p = prefs();
    const banner = connectBanner(p);
    if (banner) body.append(banner);

    if (!WK.FITNESS_ENABLED || !WK.isFitnessOn(p)) {
      body.append(h('div', { class: 'card', id: 'actFitOffCard' },
        h('h2', { class: 'card-title', text: 'Lane-ready fitness is off' }),
        h('p', { class: 'small muted', text: 'Scoring and stats are unaffected. Turn Lane-ready fitness on to see session activity totals, the 2-minute warm-up, and sore-spot cues.' }),
        h('button', { class: 'btn primary block', id: 'actEnableFitBtn', type: 'button', onclick: () => { setPrefs({ fitness: true }); toast('Lane-ready fitness on.'); draw(); } }, 'Turn on Lane-ready fitness')));
      const hs0 = healthSettings(p); if (hs0) body.append(hs0);
      return;
    }
    if (!C || !P) return;
    const nights = C.activityNights(P);
    const latest = nights.length ? nights[nights.length - 1] : null;
    if (!latest) {
      body.append(h('div', { class: 'card act-empty', id: 'actEmptyCard' },
        h('p', { class: 'act-empty-t', id: 'actEmptyText', text: 'Score a night and your activity shows up here.' }),
        h('a', { class: 'btn primary block', id: 'actScoreBtn', href: '#/bowl' }, 'Score a game'),
        h('button', { class: 'btn ghost block', id: 'actWarmupBtn', type: 'button', onclick: () => openWarmupSheet(P, C) }, 'Start 2-min Lane-Ready Warm-Up')));
    } else {
      body.append(heroCard(P, C, latest), seasonStrip(C, P));
      const tr = trendCard(C, P); if (tr) body.append(tr);
      const st = staminaCard(C, P); if (st) body.append(st);
      body.append(readinessCard(P, C, latest));
      loadHealth(P, C, nights).catch(() => {});
    }
    const hs = healthSettings(p); if (hs) body.append(hs);
  }

  draw();
  Promise.all([ready(), cardMod()]).then(() => draw()).catch(() => {});
  const offData = on('data', draw);
  const offPrefs = on('prefs', draw);
  return { el, title: 'Activity & Health', destroy() { offData(); offPrefs(); } };
}
