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
import { applyTheme, BRANDS, CUSTOM_THEMES, DEFAULT_BRAND } from '../main.js';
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
    const s = sheet({ title:'Your profile', id:'profSheet', body:h('div', { class:'stack' }, f.name, f.hand, f.style, f.speed, f.rev, f.pap, f.tilt,
      h('button', { class:'btn primary block', id:'profSave', onclick:() => { const bad = f.invalid && f.invalid(); if (bad) { toast(bad, { kind:'bad' }); return; } if (q.hand === 'left' || q.hand === 'right') { q.entered = Object.assign({}, q.entered || {}, { hand:true }); q.handSource = 'user-reported'; } setProfile(q); adjust(Object.fromEntries(['speed','rev'].filter(k => q[k] != null && q[k] !== '').map(k => [k, +q[k]]))); s.close(); toast('Profile saved'); draw(); } }, 'Save profile')) });
  };
  const editBag = () => go('#/welcome' + (hub.db?.meta.ownershipReview?.needed ? '?review=1' : ''));
  const code = h('code', { class:'code', id:'devCode', text:deviceId() });
  const codeIn = h('input', { id:'codeIn', placeholder:'Paste a backup code', 'aria-label':'Backup code', autocomplete:'off', spellcheck:'false' });
  const stat = h('span', { class:'muted small', id:'moreStatus', 'aria-live':'polite' });
  const paintStat = () => stat.textContent = status.text || SYNC_LOCAL;
  const body = h('div', { class:'stack' });
  const meName = h('span', { id:'meName', text:'Me' });   // the bowler's own name once set in the profile; 'Me' until then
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
    meName.textContent = ((pr && pr.name) || '').trim() || 'Me';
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
      accountCard(), ...(communityMod ? [communityMod.communityCard()] : []),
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
      ...(WK.isHealthBridgeAvailable(prefs()) ? [(() => {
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
      })()] : []),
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
  const el = h('section', { class:'screen list-screen' }, h('header', { class:'appbar' }, h('h1', { class:'title' }, meName, helpDot('bm-matchup', 'Speed / rev match'))), body);
  return { el, title:((p.name || '').trim() || 'Me'), destroy:() => { offA(); off(); offD(); offS(); const ic = el.querySelector('#meInstall'); if (ic && ic._cleanup) ic._cleanup(); } };
}

// Look picker: each option previews its own tokens.
const LOOKS = { fun:['Fun','Electric blue, gold confetti'], girly:['Girly','Actual pink'], wraith:['Wraith','Spectral mist and mint'], professional:['Professional','Dark suit, teak, mahogany'], casual:['Casual','Denim, cream, olive'], retro:['Retro','Art Deco Americana'], golden:['Golden Age','60s/70s stars and stripes'], unicorn:['Unicorn Rainbow','Rainbow sparkle'], athletic:['Cool Athletic','Sunglasses, volt stripes'], space:['Space Explorer','Stars, planet, orbit'] };
function lookPicker() {
  const cur = () => CUSTOM_THEMES.includes(prefs().brand) ? prefs().brand : DEFAULT_BRAND, mode = () => document.documentElement.dataset.theme || 'dark';
  const opt = b => h('button', { type:'button', role:'radio', class:'theme-opt', id:'look-' + b, 'data-look':b, 'data-brand':b, 'data-theme':mode(), 'aria-checked':String(b === cur()),
      onclick:() => { setPrefs({ brand:b, wraithPrev:null }); applyTheme(); markLook(); } },
      h('span', { class:'theme-preview', 'aria-hidden':'true' }), h('span', { text:LOOKS[b][0] }), h('small', { text:LOOKS[b][1] }));
  return h('div', { class:'fld', id:'lookFld' }, h('span', { text:'Look' }),
    h('p', { class:'small muted', text:'Your share pages wear the look you pick. Preview shows the page, not just colors.' }),
    h('div', { class:'theme-pick', role:'radiogroup', 'aria-label':'Look', id:'lookPick' },
      h('div', { class:'theme-group', text:'Adult themes' }), ...CUSTOM_THEMES.slice(0,7).map(opt),
      h('div', { class:'theme-group', text:'Kid themes' }), ...CUSTOM_THEMES.slice(7).map(opt)));
}
function markLook() {   // after a pick or a mode change: tick the chosen option and re-scope each preview to the current mode
  const cur = CUSTOM_THEMES.includes(prefs().brand) ? prefs().brand : DEFAULT_BRAND;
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
    setPrefs({ theme: nextDark ? 'dark' : 'light', brand: nextDark ? 'wraith' : 'casual' });
    applyTheme();
    paintThemeBtn();
    toast(nextDark ? 'Wraith dark mode on.' : 'Casual light mode on.');
  } });
  function paintThemeBtn() {
    const dark = isDarkNow();
    themeBtn.innerHTML = icon(dark ? 'sun' : 'moon') + '<span>' + (dark ? 'Light' : 'Wraith') + '</span>';
    themeBtn.setAttribute('aria-label', dark ? 'Switch to Casual light mode' : 'Switch to Wraith dark mode');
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
  ['Deliveries', 'info', 'Counted frame by frame when you score that way; estimated from games on score-only nights and marked est.'],
  ['Games & average', 'accent', 'Your bowling result sits next to the workload, every night.'],
  ['Duration', 'warn', 'Estimated from your scoring, or the minutes you enter.'],
  ['Active calories', 'warn', 'A labelled estimate range, or the kcal you enter from a watch.'],
  ['Heart rate & steps', 'bad', 'Only when you enter them, or Apple Health is connected in the iOS app. Never invented.'],
  ['Warm-up & check-in', 'good', 'One tap each. They feed your next warm-up and your trends.'],
  ['Ball load', 'info', 'Ball weight × deliveries where your ball weight is known. A simple estimate for comparing your own nights, with coverage shown.'],
  ['Series shape', 'accent', 'Game 1 against game 3 from your scored series. Lanes move too, so it is shown as your log, never as fatigue.'],
];

export function renderActivity() {
  const el = h('section', { class: 'screen act-screen', id: 'activityScreen' });
  const body = h('div', { class: 'stack' });
  const bar = h('header', { class: 'appbar' },
    h('a', { class: 'btn ghost sm', id: 'actHomeBack', href: '#/home', 'aria-label': 'Back to Home' }, '← Home'),
    h('h1', { class: 'title', text: 'Activity & Health' }));
  el.append(bar, body);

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
      content.append(...[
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
          } }, last ? 'Done' : 'Next step'))].filter(Boolean));
    }
    paintStep();
  }

  const metric = (v, k, tone) => h('div', { class: 'act-metric', 'data-tone': tone || 'accent' },
    h('span', { class: 'act-metric-v', text: String(v) }), h('span', { class: 'act-metric-k', text: k }));
  // v153 charts: inline SVG from real logged nights only, value + date labels on every mark so meaning
  // never rides on color alone; role=img with a spoken summary for screen readers.
  const shortDate = d => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d || ''); return m ? (+m[2]) + '/' + (+m[3]) : 'Night'; };
  const svgBox = (label, inner, hgt) => {
    const wrap = h('div', { class: 'act-chart', role: 'img', 'aria-label': label });
    wrap.innerHTML = `<svg viewBox="0 0 320 ${hgt}" width="100%" aria-hidden="true" focusable="false">${inner}</svg>`;
    return wrap;
  };
  const legend = items => h('p', { class: 'small muted act-legend' }, ...items.flatMap(([tone, text], i) => [
    i ? ' · ' : '', h('span', { class: 'act-swatch', 'data-tone': tone, 'aria-hidden': 'true' }), ' ' + text]));
  function workloadChart(cd) {
    const pts = cd.points, W = 320, H = 126, base = 100, slot = W / pts.length, bw = Math.min(34, slot * 0.62);
    const bars = pts.map((pt, i) => {
      const bh = Math.max(4, Math.round(((pt.deliveries || 0) / cd.maxDeliveries) * 60));
      const x = Math.round(i * slot + (slot - bw) / 2), y = base - bh;
      return `<rect class="act-bar-del" x="${x}" y="${y}" width="${Math.round(bw)}" height="${bh}" rx="4"/>`
        + (pt.warmupDone ? `<circle class="act-dot-warm" cx="${Math.round(x + bw / 2)}" cy="${y - 14}" r="4"/>` : '')
        + `<text class="act-chart-v" x="${Math.round(x + bw / 2)}" y="${y - (pt.warmupDone ? 22 : 5)}" text-anchor="middle">${pt.deliveries == null ? '—' : pt.deliveries}</text>`
        + `<text class="act-chart-d" x="${Math.round(x + bw / 2)}" y="${base + 16}" text-anchor="middle">${shortDate(pt.date)}</text>`;
    }).join('');
    const summary = 'Deliveries per night, oldest to newest: ' + pts.map(pt => `${shortDate(pt.date)} ${pt.deliveries == null ? 'not counted' : pt.deliveries + ' deliveries'}${pt.warmupDone ? ', warm-up logged' : ''}`).join('; ') + '.';
    return h('div', { class: 'act-chart-block', id: 'actWorkloadChart' },
      h('h3', { class: 'act-chart-title', text: 'Deliveries per night' }),
      svgBox(summary, `<line class="act-axis" x1="0" y1="${base}" x2="${W}" y2="${base}"/>` + bars, H),
      legend([['info', 'Deliveries'], ['good', 'Warm-up logged']]));
  }
  function scatterChart(cd) {
    const pts = cd.scatterPoints, W = 320, H = 150, L = 34, R = 306, T = 14, B = 122;
    const xs = pts.map(p => p.deliveries), ys = pts.map(p => p.avg);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const xPad = Math.max(5, (x1 - x0) * 0.2), yPad = Math.max(5, (y1 - y0) * 0.18);
    const px = v => Math.round(L + ((v - (x0 - xPad)) / ((x1 + xPad) - (x0 - xPad))) * (R - L));
    const py = v => Math.round(B - ((v - (y0 - yPad)) / ((y1 + yPad) - (y0 - yPad))) * (B - T));
    // League nights often share one delivery count; dots stay truthful and labels alternate sides.
    const dots = pts.map((pt, i) => `<circle class="act-dot-avg" cx="${px(pt.deliveries)}" cy="${py(pt.avg)}" r="6"><title>${shortDate(pt.date)}: ${pt.deliveries} deliveries, ${pt.avg} average</title></circle>`
      + `<text class="act-chart-v" x="${px(pt.deliveries) + (i % 2 ? 10 : -10)}" y="${py(pt.avg) + 4}" text-anchor="${i % 2 ? 'start' : 'end'}">${pt.avg}</text>`).join('');
    const summary = 'Average by deliveries, one dot per night: ' + pts.map(pt => `${shortDate(pt.date)} ${pt.deliveries} deliveries, ${pt.avg} average`).join('; ') + '.';
    return h('div', { class: 'act-chart-block', id: 'actScatterChart' },
      h('h3', { class: 'act-chart-title', text: 'Average vs. deliveries' }),
      svgBox(summary, `<line class="act-axis" x1="${L}" y1="${T}" x2="${L}" y2="${B}"/><line class="act-axis" x1="${L}" y1="${B}" x2="${R}" y2="${B}"/>`
        + `<text class="act-chart-d" x="${px(x0)}" y="${B + 16}" text-anchor="middle">${x0} del.</text>${x1 !== x0 ? `<text class="act-chart-d" x="${px(x1)}" y="${B + 16}" text-anchor="middle">${x1} del.</text>` : ''}`
        + `<text class="act-chart-d" x="2" y="${T + 4}">${y1}</text><text class="act-chart-d" x="2" y="${B}">${y0}</text>` + dots, H),
      h('p', { class: 'small muted', text: 'Each dot is one real night, labelled with its average. More deliveries is more work; the chart just shows your nights side by side.' }));
  }
  function checkinChart(cd) {
    const pts = cd.checkPoints.slice(-8), W = 320, H = 118, base = 92, slot = W / pts.length, bw = Math.min(16, slot * 0.3);
    const bars = pts.map((pt, i) => {
      const cx = i * slot + slot / 2;
      const rh = pt.readiness ? Math.round((pt.readiness.score / 5) * 62) : 0;
      const eh = pt.effort ? Math.round((pt.effort.rpe / 9) * 62) : 0;
      return (pt.readiness ? `<rect class="act-bar-ready" x="${Math.round(cx - bw - 2)}" y="${base - rh}" width="${Math.round(bw)}" height="${rh}" rx="3"/><text class="act-chart-v" x="${Math.round(cx - bw / 2 - 2)}" y="${base - rh - 5}" text-anchor="middle">${({fresh:'Fr',steady:'St',ok:'OK',tired:'Ti',sore:'So'})[pt.readiness.id]}</text>` : '')
        + (pt.effort ? `<rect class="act-bar-effort" x="${Math.round(cx + 2)}" y="${base - eh}" width="${Math.round(bw)}" height="${eh}" rx="3"/><text class="act-chart-v" x="${Math.round(cx + bw / 2 + 2)}" y="${base - eh - 5}" text-anchor="middle">${({easy:'Ea',moderate:'Mo',hard:'Ha',veryhard:'VH'})[pt.effort.id]}</text>` : '')
        + `<text class="act-chart-d" x="${Math.round(cx)}" y="${base + 16}" text-anchor="middle">${shortDate(pt.date)}</text>`;
    }).join('');
    const summary = 'Readiness and effort by night, oldest to newest: ' + pts.map(pt => `${shortDate(pt.date)}${pt.readiness ? ' felt ' + pt.readiness.label.toLowerCase() : ''}${pt.effort ? ', effort ' + pt.effort.label.toLowerCase() : ''}`).join('; ') + '.';
    return h('div', { class: 'act-chart-block', id: 'actCheckinChart' },
      h('h3', { class: 'act-chart-title', text: 'How it felt, night by night' }),
      svgBox(summary, `<line class="act-axis" x1="0" y1="${base}" x2="${W}" y2="${base}"/>` + bars, H),
      legend([['accent', 'Readiness Fr fresh · St steady · OK · Ti tired · So sore'], ['warn', 'Effort Ea easy · Mo moderate · Ha hard · VH very hard']]));
  }
  const srcPill = t => h('span', { class: 'pill', text: t });

  function draw() {
    body.innerHTML = '';
    const P = hub.db ? hub.db.projection() : null;
    const C = _cardMod;
    const p = prefs();
    const fitOn = WK.isFitnessOn(p);
    const hkAvail = WK.isHealthBridgeAvailable(p);

    const tracksCard = () => h('div', { class: 'card', id: 'actTracksCard' },
      h('h2', { class: 'card-title', text: 'What a session tracks' }),
      h('p', { class: 'small muted', text: 'Every number carries its source: from your scored games, you entered, estimate, Apple Health, or example. Health numbers never go in a share.' }),
      h('ul', { class: 'act-tracks' }, ...SESSION_TRACKS.map(([k, tone, desc]) =>
        h('li', { class: 'act-track-row', 'data-tone': tone },
          h('b', { class: 'act-track-k', text: k }),
          h('span', { class: 'small muted', text: desc })))));
    if (!WK.FITNESS_ENABLED || !fitOn) {
      body.append(h('div', { class: 'card', id: 'actFitOffCard' },
        h('h2', { class: 'card-title', text: 'Lane-ready fitness is off' }),
        h('p', { class: 'small muted', text: 'Scoring and stats are unaffected. Turn Lane-ready fitness on for the warm-up, your bowling workload, check-ins, and watch numbers you enter.' }),
        WK.FITNESS_ENABLED ? h('button', { class: 'btn primary block', id: 'actEnableFitBtn', type: 'button', onclick: () => { setPrefs({ fitness: true }); toast('Lane-ready fitness on.'); draw(); } }, 'Turn on Lane-ready fitness') : null),
        tracksCard());
      return;
    }
    if (!C || !P) {
      body.append(h('div', { class: 'card', id: 'actLoading' }, h('p', { class: 'small muted', text: 'Loading your bowling activity…' })));
      return;
    }

    const f = C.bowlerFitnessSummary(P);
    const rows = C.healthSessions(P, 8);
    const latest = rows[0] || null;
    const live = openRealSession(P);
    const trend = C.healthTrend(P);
    const cd = C.healthChartData(P);
    const wins = C.healthWins(P);
    const support = C.healthSupport(P);
    const bp = C.bowlerPatterns(P);
    const lastSore = C.lastSoreSpot(P, live ? live.id : null);
    const today = new Date(); const todayKey = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    const targetSid = (live && live.id) || (latest && latest.id) || ('check-' + todayKey);
    const curCheck = C.checkInFor(P, targetSid);
    const saveCheck = async patch => {
      const next = {
        readiness: patch.readiness !== undefined ? patch.readiness : (curCheck && curCheck.readiness ? curCheck.readiness.id : null),
        effort: patch.effort !== undefined ? patch.effort : (curCheck && curCheck.effort ? curCheck.effort.id : null),
      };
      await hub.add('fitness.checkInLogged', targetSid, next);
      toast('Check-in saved for this night.');
      draw();
    };

    // 1. Warm-up at the top (TJ, Dec 26) + one-tap check-in that feeds the next warm-up and trends.
    body.append(h('div', { class: 'card fit-card', id: 'actWarmupCard' },
      h('div', { class: 'card-h' },
        h('h2', { class: 'card-title', text: 'Before you bowl' }),
        srcPill(live ? 'Session live' : 'Warm-up')),
      h('p', { class: 'small muted', text: 'Two minutes built for bowlers: slide leg, torso, shoulder, wrist/forearm, thumb check, then shadow deliveries. A short version of the USBC 5–10 minute routine, for readiness before practice balls.' }),
      h('button', { class: 'btn primary block', id: 'actWarmupBtn', type: 'button', onclick: () => openWarmupSheet(P, C) }, 'Start 2-min Lane-Ready Warm-Up'),
      lastSore ? h('p', { class: 'small act-support', id: 'actSoreFocus', 'data-tone': 'warn', text: `Last time you logged ${lastSore.label.toLowerCase()} soreness, so today's warm-up cues you to ${lastSore.focus || 'keep it extra easy'}. Your log only, not medical advice.` }) : null,
      h('p', { class: 'small muted', id: 'actStreakLine', text: f.streak.statusText }),
      cd.warmDots.length ? h('div', { class: 'act-warm-dots', id: 'actWarmDots', role: 'img',
          'aria-label': `Warm-up logged on ${cd.warmupNights} of your last ${cd.warmDots.length} sessions, oldest to newest.` },
        ...cd.warmDots.map(d => h('span', { class: 'act-warm-dot' + (d.warmupDone ? ' on' : ''), title: shortDate(d.date) + (d.warmupDone ? ': warm-up logged' : ': no warm-up logged') })),
        h('span', { class: 'small muted', text: `${cd.warmupNights} of last ${cd.warmDots.length} warmed up` })) : null,
      h('div', { class: 'fit-sub', id: 'actCheckIn' },
        h('span', { class: 'small', text: live ? 'How do you feel right now?' : latest ? 'Check in for your latest night — how did you feel?' : 'How do you feel today?' }),
        h('div', { class: 'fit-chips', id: 'actReadinessChips', role: 'group', 'aria-label': 'Readiness' }, ...C.READINESS.map(r =>
          h('button', { class: 'btn ghost sm fit-chip', type: 'button', 'data-readiness': r.id, 'aria-pressed': String(!!(curCheck && curCheck.readiness && curCheck.readiness.id === r.id)), onclick: () => saveCheck({ readiness: r.id }) },
            h('span', { class: 'act-chip-dot', 'data-tone': ({ fresh: 'good', steady: 'good', ok: 'accent', tired: 'warn', sore: 'warn' })[r.id], 'aria-hidden': 'true' }), r.label))),
        latest || live ? h('span', { class: 'small', text: 'How hard did that night feel?' }) : null,
        latest || live ? h('div', { class: 'fit-chips', id: 'actEffortChips', role: 'group', 'aria-label': 'Effort' }, ...C.EFFORT.map(r =>
          h('button', { class: 'btn ghost sm fit-chip', type: 'button', 'data-effort': r.id, 'aria-pressed': String(!!(curCheck && curCheck.effort && curCheck.effort.id === r.id)), onclick: () => saveCheck({ effort: r.id }) }, r.label))) : null,
        h('p', { class: 'small muted', text: 'Your own log only — not medical advice, and never in a share. Pain that persists or worsens: see a clinician.' }))));

    // 1b. Earned wins + supportive line (v153 positivity: counts or it does not get said).
    body.append(h('div', { class: 'card act-wins-card', id: 'actWinsCard' },
      h('div', { class: 'card-h' },
        h('h2', { class: 'card-title', text: 'Your wins' }),
        srcPill(wins.length ? 'Earned' : 'Just starting')),
      wins.length
        ? h('ul', { class: 'act-wins', id: 'actWins' }, ...wins.slice(0, 4).map(w =>
            h('li', { class: 'act-win', 'data-tone': w.tone }, h('span', { class: 'act-swatch', 'data-tone': w.tone, 'aria-hidden': 'true' }), h('span', { text: w.text }))))
        : h('p', { class: 'small', id: 'actWinsEmpty', text: latest ? 'Wins land here as your log grows: warm-up streaks, check-ins, a best night. Nothing is praised before it happens.' : C.HEALTH_STARTER }),
      support ? h('p', { class: 'small act-support', id: 'actSupport', 'data-tone': support.tone, text: support.text }) : null));

    // 2. Latest bowling workout: result + workload together. Example preview only when there is no real night.
    if (!latest) {
      const ex = C.EXAMPLE_HEALTH;
      body.append(h('div', { class: 'card', id: 'actLatestCard' },
        h('div', { class: 'card-h' },
          h('h2', { class: 'card-title', text: 'Your bowling workout' }),
          srcPill('Example')),
        h('p', { class: 'small muted', id: 'actEmptySummary', text: 'No real night yet. This is an example of what one league night looks like here — sample games never count toward your totals.' }),
        h('div', { class: 'act-metrics', id: 'actExampleMetrics' },
          metric(ex.deliveries, 'Deliveries', 'info'), metric(ex.avg, 'Average · ' + ex.games + ' games', 'accent'), metric('~' + ex.minutes + ' min', 'Duration est.', 'warn')),
        h('p', { class: 'small', id: 'actExampleLine', text: `Example: ${ex.kcalText} · ${ex.manual.steps.toLocaleString()} steps and ${ex.manual.hrAvg} bpm avg in this example · felt ${ex.readiness.toLowerCase()}, effort ${ex.effort.toLowerCase()} · warm-up done.` }),
        h('p', { class: 'small muted', id: 'actExampleChartNote', text: 'Charts start with your first real night. The example is never charted as if it were yours.' }),
        h('a', { class: 'btn primary block', id: 'actScoreCta', href: '#/bowl' }, 'Score a game to start yours')));
    } else {
      const m = latest.manual;
      const lines = [];
      lines.push(['warn', m && m.kcal ? `${m.kcal} active kcal (you entered)` : latest.kcal ? latest.kcal.text : null]);
      if (m && m.steps) lines.push(['good', `${m.steps.toLocaleString()} steps (you entered)`]);
      if (m && (m.hrAvg || m.hrPeak)) lines.push(['bad', `Heart rate ${[m.hrAvg ? m.hrAvg + ' bpm avg' : null, m.hrPeak ? m.hrPeak + ' bpm peak' : null].filter(Boolean).join(' · ')} (you entered)`]);
      if (latest.warmupDone) lines.push(['good', 'Warm-up done']);
      if (latest.checkIn && latest.checkIn.readiness) lines.push(['accent', 'Felt ' + latest.checkIn.readiness.label.toLowerCase()]);
      if (latest.checkIn && latest.checkIn.effort) lines.push(['warn', 'Effort ' + latest.checkIn.effort.label.toLowerCase() + (latest.effortLoad ? ` · bowling load ${latest.effortLoad}` : '')]);
      const numField = (id, label, val, ph) => h('label', { class: 'fld act-num' },
        h('span', { text: label }),
        h('input', { id, type: 'number', inputmode: 'numeric', min: '0', placeholder: ph, value: val != null ? String(val) : '', 'aria-label': label }));
      const inSteps = numField('actInSteps', 'Steps', m && m.steps, 'e.g. 2840');
      const inKcal = numField('actInKcal', 'Active kcal', m && m.kcal, 'e.g. 246');
      const inHrAvg = numField('actInHrAvg', 'Heart rate avg (bpm)', m && m.hrAvg, 'e.g. 104');
      const inHrPeak = numField('actInHrPeak', 'Heart rate peak (bpm)', m && m.hrPeak, 'e.g. 128');
      const inMins = numField('actInMins', 'Duration (min)', m && m.minutes, 'e.g. 74');
      const err = h('p', { class: 'small fld-err', id: 'actManualErr', 'aria-live': 'polite' });
      const curSpot = latest.soreSpot ? latest.soreSpot.spot : null;
      body.append(h('div', { class: 'card', id: 'actLatestCard' },
        h('div', { class: 'card-h' },
          h('h2', { class: 'card-title', text: 'Latest bowling workout' }),
          srcPill(m ? 'You entered + log' : 'From your log')),
        h('p', { class: 'small muted', text: (latest.date || 'Recent night') + ' · ' + PL(latest.games, 'game') + (latest.series ? ' · series ' + latest.series : '') }),
        h('div', { class: 'act-metrics', id: 'actMetrics' },
          metric(latest.deliveries != null ? latest.deliveries + (latest.deliveriesEstimated ? ' est.' : '') : '—', 'Deliveries', 'info'),
          metric(latest.avg != null ? latest.avg : '—', 'Average', 'accent'),
          metric(latest.minutes ? (latest.minutesSource === 'entered' ? latest.minutes : '~' + latest.minutes) + ' min' : '—', latest.minutesSource === 'entered' ? 'Duration · entered' : 'Duration est.', 'warn')),
        h('div', { class: 'act-metrics act-metrics-2', id: 'actBowlerMetrics' },
          metric(latest.ballLoad && latest.ballLoad.lbDeliveries != null ? latest.ballLoad.lbDeliveries.toLocaleString() : '—',
            latest.ballLoad && latest.ballLoad.lbDeliveries != null ? `Ball load lb·del. est. · ${latest.ballLoad.coverage}% of logged shots` : 'Ball load · set ball weight in your bag', 'info'),
          metric(latest.firstGame != null && latest.thirdGame != null ? latest.firstGame + ' → ' + latest.thirdGame : latest.gameScores && latest.gameScores.length ? latest.gameScores.join(' · ') : '—',
            latest.firstGame != null && latest.thirdGame != null ? 'Game 1 → game 3' : 'Game scores', 'accent'),
          metric(latest.cleanGames != null ? latest.cleanGames + ' of ' + latest.cleanKnownGames : latest.pacePerHour ? latest.pacePerHour + '/hr' : '—',
            latest.cleanGames != null ? 'Clean games' : latest.pacePerHour ? 'Pace, deliveries/hr from timestamps' : 'Clean games · score frame by frame', 'good')),
        latest.pacePerHour && latest.cleanGames != null ? h('p', { class: 'small muted', id: 'actPaceLine', text: `Pace that night: about ${latest.pacePerHour} deliveries an hour, from your shot timestamps.` }) : null,
        h('p', { class: 'small act-latest-line', id: 'actLatestLine' }, ...lines.filter(([, t]) => t).flatMap(([tone, t], i) => [
          i ? ' · ' : '', h('span', { class: 'act-chip-dot', 'data-tone': tone, 'aria-hidden': 'true' }), ' ' + t])),
        (() => {
          const hkLine = h('p', { class: 'small', id: 'actHkLine', hidden: true });
          if (hkAvail && WK.healthPrefsOf(p).enabled) {
            const tw = WK.sessionTimeWindow(P, latest.id, latest.minutes || 60);
            if (tw) WK.readHealthWindow(tw.startIso, tw.endIso, p).then(hk => {
              if (!hkLine.isConnected) return;
              const fmt = WK.formatHealthLines(hk, null);
              hkLine.hidden = false;
              hkLine.textContent = fmt.empty ? 'No Apple Health data for this session window.'
                : [fmt.caloriesSource === 'apple_health' ? fmt.caloriesText : null, fmt.stepsText, fmt.heartRateText].filter(Boolean).join(' · ');
            }).catch(() => { if (hkLine.isConnected) { hkLine.hidden = false; hkLine.textContent = 'No Apple Health data for this session window.'; } });
          }
          return hkLine;
        })(),
        h('a', { class: 'btn ghost block', id: 'actLatestLink', href: '#/session/' + encodeURIComponent(latest.id) }, 'Open this night ›'),
        h('div', { class: 'fit-sub', id: 'actManualBox' },
          h('span', { class: 'small', text: 'Add your watch numbers for this night' }),
          h('p', { class: 'small muted', text: 'A website cannot read Apple Health or Health Connect, so on the web these are typed in from your watch. Saved in your PinWraith log; never in a share. Leave blank what you do not have.' }),
          h('div', { class: 'act-num-grid' }, inSteps, inKcal, inHrAvg, inHrPeak, inMins),
          err,
          h('button', { class: 'btn primary block', id: 'actManualSave', type: 'button', onclick: async () => {
            const v = C.validateManualHealth({ steps: inSteps.querySelector('input').value, kcal: inKcal.querySelector('input').value, hrAvg: inHrAvg.querySelector('input').value, hrPeak: inHrPeak.querySelector('input').value, minutes: inMins.querySelector('input').value });
            if (!v.ok) { err.textContent = v.errors.join(' '); return; }
            await hub.add('fitness.manualLogged', latest.id, { manual: v.value, source: 'entered' });
            toast('Watch numbers saved for this night.');
            draw();
          } }, 'Save watch numbers')),
        h('div', { class: 'fit-sub', id: 'actSoreBox' },
          h('span', { class: 'small', text: 'Bowler body map: anything sore after that night? (tailors your next warm-up)' }),
          h('div', { class: 'fit-chips' }, ...C.SORE_SPOTS.filter(sp => sp.id !== 'forearm').map(sp =>
            h('button', { class: 'btn ghost sm fit-chip', type: 'button', 'data-sore': sp.id, 'aria-pressed': String(curSpot === sp.id), onclick: async () => {
              await hub.add('fitness.soreSpotLogged', latest.id, { spot: sp.id, label: sp.label });
              toast(sp.id === 'none' ? 'Logged: felt great.' : 'Logged: ' + sp.label + '. Next warm-up will cue you to ' + (sp.focus || 'keep it easy') + '.');
              draw();
            } }, h('span', { class: 'act-chip-dot', 'data-tone': sp.id === 'none' ? 'good' : 'warn', 'aria-hidden': 'true' }), sp.label))),
          h('p', { class: 'small muted', text: C.SORE_SPOT_NOTE }))));
    }

    // 3. Workload trend + honest comparisons (minimum nights, n shown, descriptive only).
    if (rows.length) {
      const maxDel = Math.max(...rows.map(r => r.deliveries || 0), 1);
      const cmpLine = (c, aLabel, bLabel) => c.ready
        ? `${aLabel} averaged ${c.aAvg} (${PL(c.aN, 'night')}); ${bLabel} averaged ${c.bAvg} (${PL(c.bN, 'night')}). Your log, not proof of cause.`
        : null;
      const warmLine = cmpLine(trend.warmupVsNot, 'Nights with a warm-up logged', 'nights with none logged');
      const freshLine = cmpLine(trend.freshVsLow, 'Nights you felt fresh or steady', 'nights you felt tired or sore');
      body.append(h('div', { class: 'card', id: 'actTrendCard' },
        h('div', { class: 'card-h' },
          h('h2', { class: 'card-title', text: 'Your workload' }),
          srcPill('From your log')),
        h('p', { class: 'small', id: 'actWeekLine', text: trend.week.nights
          ? `Last 7 days: ${PL(trend.week.nights, 'night')} · ${trend.week.deliveries} deliveries · ~${trend.week.minutes} min${trend.week.effortLoad ? ' · bowling load ' + trend.week.effortLoad : ''}.`
          : 'No nights in the last 7 days. Your recent nights are below.' }),
        cd.ready.workload ? workloadChart(cd) : null,
        cd.ready.scatter ? scatterChart(cd)
          : h('p', { class: 'small muted', id: 'actScatterNeed', text: `Average vs. deliveries chart appears after 3 scored nights (${cd.scatterPoints.length} so far).` }),
        cd.ready.checkin ? checkinChart(cd)
          : h('p', { class: 'small muted', id: 'actCheckinNeed', text: `How-it-felt chart appears after check-ins on 2 nights (${cd.checkPoints.length} so far). One tap above is all it takes.` }),
        h('ul', { class: 'act-nights', id: 'actNights' }, ...rows.map(r => {
          const filled = Math.max(1, Math.round(((r.deliveries || 0) / maxDel) * 10));
          return h('li', { class: 'act-night' },
            h('a', { class: 'act-night-link', href: '#/session/' + encodeURIComponent(r.id), 'aria-label': `${r.date || 'Night'}: ${r.deliveries || 0} deliveries, average ${r.avg == null ? 'not scored' : r.avg}` },
              h('span', { class: 'act-night-date', text: r.date || 'Night' }),
              h('span', { class: 'act-segs', 'aria-hidden': 'true' }, ...Array.from({ length: 10 }, (_, i) =>
                h('span', { class: 'act-seg' + (i < filled ? ' on' : '') }))),
              h('span', { class: 'act-night-meta', text: `${r.deliveries == null ? '—' : r.deliveries} del.${r.deliveriesEstimated ? ' est.' : ''} · ${r.avg == null ? '—' : r.avg + ' avg'}${r.warmupDone ? ' · warm-up' : ''}${r.manual && r.manual.hrAvg ? ' · ' + r.manual.hrAvg + ' bpm' : ''}` })));
        })),
        warmLine ? h('p', { class: 'small', id: 'actWarmTrend', text: warmLine }) : null,
        freshLine ? h('p', { class: 'small', id: 'actFreshTrend', text: freshLine }) : null,
        !warmLine && !freshLine ? h('p', { class: 'small muted', id: 'actTrendNeed', text: `Comparisons like warm-up nights vs. the rest appear after at least 4 nights each way (${trend.nights} scored ${trend.nights === 1 ? 'night' : 'nights'} so far, ${trend.checkIns} with a check-in). No pattern is shown before the log can support one.` }) : null,
        h('p', { class: 'small muted', id: 'actSeasonLine', text: `Season so far: ${PL(f.sessionsCount, 'real session')} · ${f.totalDeliveries.toLocaleString()} deliveries${rows.some(r => r.deliveriesEstimated) ? ' (some estimated)' : ''} · ~${f.totalMinutes.toLocaleString()} min est. · ${(C.kcalRange(f.totalEstKcal) || {}).text || 'kcal estimate unavailable'}. Sample games never count.` })));
    }

// 3b. Bowler patterns (v155): health joined to bowling. Descriptive, counts cited, minimum-n
    // states say what log is needed. Lanes move, so nothing here claims cause or fatigue.
    if (rows.length) {
      const pairBars = (id, title, aLabel, aVal, bLabel, bVal, unit) => {
        const max = Math.max(aVal, bVal, 1), W = 320, base = 92;
        const bar = (x, v, cls, lab) => {
          const bh = Math.max(6, Math.round((v / max) * 62)), y = base - bh;
          return `<rect class="${cls}" x="${x}" y="${y}" width="72" height="${bh}" rx="5"/>`
            + `<text class="act-chart-v" x="${x + 36}" y="${y - 6}" text-anchor="middle">${v}${unit}</text>`
            + `<text class="act-chart-d" x="${x + 36}" y="${base + 16}" text-anchor="middle">${lab}</text>`;
        };
        const summary = `${title}: ${aLabel} ${aVal}${unit}, ${bLabel} ${bVal}${unit}.`;
        return h('div', { class: 'act-chart-block', id },
          h('h3', { class: 'act-chart-title', text: title }),
          svgBox(summary, `<line class="act-axis" x1="0" y1="${base}" x2="${W}" y2="${base}"/>`
            + bar(52, aVal, 'act-bar-del', aLabel) + bar(196, bVal, 'act-bar-ready', bLabel), 118));
      };
      const need = (id, text) => h('p', { class: 'small muted', id, text });
      const soreTop = bp.sorePattern[0] || null;
      body.append(h('div', { class: 'card', id: 'actBowlerCard' },
        h('div', { class: 'card-h' },
          h('h2', { class: 'card-title', text: 'Bowler patterns' }),
          srcPill('Your log, not proof')),
        h('p', { class: 'small muted', text: 'Your body and your bowling, side by side. Lane transition, center and ball changes move these too, so read them as your log, never as cause.' }),
        bp.fade.ready
          ? pairBars('actFadeChart', `Series shape, game 1 vs game 3 (${PL(bp.fade.n, 'night')})`, 'Game 1', bp.fade.g1, 'Game 3', bp.fade.g3, '')
          : need('actFadeNeed', `Series shape (game 1 vs game 3) appears after ${bp.fade.min} nights with 3 scored games (${bp.fade.n} so far).`),
        bp.fade.ready ? h('p', { class: 'small', id: 'actFadeLine', text: bp.fade.diff >= 5
          ? `In your logged series you finish stronger: game 3 averages ${bp.fade.g3}, up ${bp.fade.diff} from game 1 (${bp.fade.g1}), across ${PL(bp.fade.n, 'night')}.`
          : bp.fade.diff <= -5
            ? `In your logged series game 3 averages ${bp.fade.g3}, down ${Math.abs(bp.fade.diff)} from game 1 (${bp.fade.g1}), across ${PL(bp.fade.n, 'night')}. Oil moves and legs tire; this just shows the shape.`
            : `Your series shape is steady: game 1 ${bp.fade.g1}, game 3 ${bp.fade.g3}, across ${PL(bp.fade.n, 'night')}. Holding your line as the lanes move is a skill.` }) : null,
        bp.warmFirst.ready
          ? pairBars('actWarmFirstChart', `First game, warm-up vs none (${bp.warmFirst.aN} vs ${bp.warmFirst.bN} nights)`, 'Warmed up', bp.warmFirst.aAvg, 'No warm-up', bp.warmFirst.bAvg, '')
          : need('actWarmFirstNeed', `Warm-up vs first game appears after ${bp.warmFirst.min} first games each way (${bp.warmFirst.aN} warmed up, ${bp.warmFirst.bN} not, so far).`),
        bp.readinessSpare.ready
          ? h('p', { class: 'small', id: 'actSpareLine', text: `Spare shooting by how you felt: fresh/steady nights ${bp.readinessSpare.aPct}% (${bp.readinessSpare.a.made} of ${bp.readinessSpare.a.chances}, ${PL(bp.readinessSpare.a.nights, 'night')}); tired/sore nights ${bp.readinessSpare.bPct}% (${bp.readinessSpare.b.made} of ${bp.readinessSpare.b.chances}, ${PL(bp.readinessSpare.b.nights, 'night')}). In your logged nights only.` })
          : need('actSpareNeed', `Readiness vs spare shooting appears after ${bp.readinessSpare.minChances} spare chances each way (fresh/steady ${bp.readinessSpare.a.chances}, tired/sore ${bp.readinessSpare.b.chances} so far). Check in and score frame by frame to build it.`),
        bp.effortAvg.ready
          ? h('p', { class: 'small', id: 'actEffortLine', text: `Effort vs average: nights that felt easy/moderate averaged ${bp.effortAvg.aAvg} (${PL(bp.effortAvg.aN, 'night')}); hard/very hard nights averaged ${bp.effortAvg.bAvg} (${PL(bp.effortAvg.bN, 'night')}).` })
          : need('actEffortNeed', `Effort vs average appears after ${bp.effortAvg.min} nights each way (${bp.effortAvg.aN} easy/moderate, ${bp.effortAvg.bN} hard, so far).`),
        soreTop
          ? h('p', { class: 'small', id: 'actSorePattern', text: `Your body map so far: ${bp.sorePattern.map(x => `${x.label.toLowerCase()} ${x.n}×`).join(' · ')}${bp.feltGreat ? ` · felt great ${bp.feltGreat}×` : ''}. Most logged is ${soreTop.label.toLowerCase()}, so your warm-up cues you to ${soreTop.focus || 'keep it easy'}. A pattern to notice, not medical advice.` })
          : h('p', { class: 'small muted', id: 'actSorePattern', text: bp.feltGreat
              ? `Body map: felt great on ${PL(bp.feltGreat, 'night')} so far, no sore spots logged. Keep telling it the truth.`
              : 'Body map is blank so far. One tap after a night (thumb, slide knee, wrist/forearm…) tailors your next warm-up.' }),
        bp.ballLoad.lbDeliveries != null
          ? h('p', { class: 'small', id: 'actBallLoadLine', text: `Ball load in your log: ${bp.ballLoad.lbDeliveries.toLocaleString()} lb·deliveries across ${PL(bp.ballLoad.nights, 'night')}, based on ${bp.ballLoad.coverage}% of logged shots with a known ball weight. A simple estimate for comparing your own nights, not a limit.` })
          : h('p', { class: 'small muted', id: 'actBallLoadLine', text: 'Ball load appears when your shots name a ball with a weight set in your bag. Weight unknown stays unknown; nothing is assumed.' }),
        bp.cleanKnown && bp.cleanGames > 0
          ? h('p', { class: 'small', id: 'actCleanLine', text: `${PL(bp.cleanGames, 'clean game')} in your log so far, of ${PL(bp.cleanKnownGames, 'frame-by-frame game')} scored that way. No open frames is bowler gold.` })
          : null));
    }

    // 4. Apple Health / Health Connect: honest integration state, below the useful work.
    if (hkAvail) {
      const hp = WK.healthPrefsOf(p);
      const saveHk = async (next, ask = false) => {
        setPrefs({ appleHealth: next });
        if (ask && next.enabled) await WK.requestHealthPermissions(next);
        draw();
      };
      const toggleRow = (id, label, onVal, onChange) => h('div', { class: 'fld', id },
        h('span', { text: label }),
        segmented(label, [['off', 'Off'], ['on', 'On']], onVal ? 'on' : 'off', v => onChange(v === 'on'), 'wide'));
      body.append(h('div', { class: 'card', id: 'actHealthCard' },
        h('div', { class: 'card-h' },
          h('h2', { class: 'card-title', text: 'Apple Health' }),
          h('span', { class: 'pill ' + (hp.enabled ? 'gold' : ''), id: 'actHkStatus', text: hp.enabled ? 'Connected' : 'Not connected' })),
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
    } else {
      body.append(h('div', { class: 'card', id: 'actHealthCard' },
        h('div', { class: 'card-h' },
          h('h2', { class: 'card-title', text: 'Apple Health & Health Connect' }),
          h('span', { class: 'pill', id: 'actHkStatus', text: 'Manual on web' })),
        h('p', { class: 'small', text: 'No website can read Apple Health or Android Health Connect — that access is native-app only. On the web, type your watch numbers in above; everything else on this screen works from your scored games.' }),
        h('p', { class: 'small muted', text: 'Automatic sync (heart rate, steps, active calories, Bowling workout writeback) is built for the PinWraith iOS app and turns on only with your permission there. Android Health Connect needs the same kind of native app.' })));
    }

    // 5. Source legend: what each number is, in plain language.
    body.append(tracksCard());
  }

  draw();
  Promise.all([ready(), cardMod()]).then(() => draw()).catch(() => {});
  const offData = on('data', draw);
  const offPrefs = on('prefs', draw);
  return { el, title: 'Activity & Health', destroy() { offData(); offPrefs(); } };
}
