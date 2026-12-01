import { balls } from '../data.js';
import { S, RANGES } from '../engine.js';
import { profile, setOwnedMirror, setPrefs, prefs } from '../store.js';
import { h, segmented, stepper, toast, APP_NAME, SLOGAN, brandMark } from '../ui.js';
import { adjust } from '../ctl.js';
import { go } from '../router.js';
import { ready, proj, addMany } from '../hub.js';
import * as A from '../cc/addball.js';
import { selectionEvents } from '../cc/ownership.js';
import { uuid } from '../data/schema.js';
import * as PR from '../cc/protect.js';
import * as H from '../cc/hand.js';
export const STYLES = [['stroker', 'Stroker'], ['tweener', 'Tweener'], ['cranker', 'Cranker'], ['two', 'Two-handed']];
export function profileForm(p, onChange) {
  const bad = {};
  const set = (k, v) => { p[k] = v; if (p.entered) p.entered = Object.assign({}, p.entered, { [k]: true }); onChange && onChange(p); };   // Sim2 #11: what was touched
  return {
    hand: h('div', { class:'fld' }, h('span', { class:'label', text:'Bowling hand' }), segmented('Bowling hand', [['right', 'Right'], ['left', 'Left']], p.hand, v => set('hand', v), 'wide')),
    style: h('div', { class:'fld' }, h('span', { class:'label', text:'Style' }), segmented('Style', STYLES, p.style, v => set('style', v), 'wide')),
    speed: unknownStepper('speed', p, set, { id:'pSpeed', label:'Ball speed', unit:'mph', min:RANGES.speed[0], max:RANGES.speed[1], step:RANGES.speed[2], value:p.speed, fmt:v => (+v).toFixed(1), onChange:v => set('speed', v), hint:'Typical league bowler: 15\u201317 mph' }),
    rev: revField(p, set, bad),
    pap: h('label', { class:'fld' }, h('span', { class:'label', text:'PAP (optional note)' }), h('input', { id:'pPap', value:p.pap || '', placeholder:'e.g. 4 3/4 \u00d7 1/2 up', autocomplete:'off', oninput:e => set('pap', e.target.value.slice(0, 40)) }),
      h('span', { class:'small muted', id:'pPapHint', text:'Saved as a note for you and your pro shop. The lane model does not use it.' })),
    tilt: tiltField(p, set, bad),
    // Alpha fix 4 (v85): the first problem with what was typed, or null. Save waits until it is fixed.
    invalid: () => Object.values(bad).find(Boolean) || null,
  };
}
// Alpha fix 4 (v85): rev rate is exact. A whole number 100-600 in the box (the slider moves in 10s), plus an optional low/high
// range for bowlers whose revs vary. The lane model's own range (engine RANGES) is unchanged; above it the model uses its top.
export const REV = { min:100, max:600 };
export const revProblem = t => { t = String(t == null ? '' : t).trim(); if (!t) return null; const v = Number(t); return Number.isInteger(v) && v >= REV.min && v <= REV.max ? null : `Rev rate is a whole number from ${REV.min} to ${REV.max} rpm.`; };
export function tiltOf(t) { t = String(t == null ? '' : t).trim().replace(/\s*(\u00b0|deg(rees)?)\s*$/i, ''); if (!t) return { v:'' }; const v = Number(t);
  return Number.isFinite(v) && v >= 0 && v <= 90 ? { v:String(Math.round(v * 10) / 10) } : { err:'Axis tilt is a number of degrees from 0 to 90 (e.g. 15).' }; }
function revField(p, set, bad) {
  const known = p.rev != null && p.rev !== '';
  const num = h('input', { id:'pRevNum', type:'number', inputmode:'numeric', min:REV.min, max:REV.max, step:1, value:known ? String(p.rev) : '', placeholder:'e.g. 262', autocomplete:'off', 'aria-label':'Rev rate, exact rpm' });
  const err = h('p', { class:'small fld-err', id:'pRevErr', role:'alert' }), note = h('p', { class:'small muted', id:'pRevNote' });
  const showNote = v => { note.textContent = v > RANGES.rev[1] ? `Your profile keeps ${v} rpm. The lane model tops out at ${RANGES.rev[1]} rpm, so it uses ${RANGES.rev[1]}.` : ''; };
  const row = unknownStepper('rev', p, set, { id:'pRev', label:'Rev rate', unit:'rpm', min:REV.min, max:REV.max, step:RANGES.rev[2], value:p.rev, onChange:v => { set('rev', v); num.value = String(v); err.textContent = ''; bad.rev = null; showNote(v); }, hint:'Not sure? 200\u2013300 is common' });
  num.oninput = () => { const t = num.value.trim(), e = revProblem(t); err.textContent = e || ''; bad.rev = e;
    if (e || !t) return; const v = +t; set('rev', v); row.setValue(v); row.querySelector('output').textContent = v + ' rpm'; row.querySelector('input').removeAttribute('aria-valuetext'); showNote(v); };
  const lo = h('input', { id:'pRevLo', type:'number', inputmode:'numeric', min:REV.min, max:REV.max, step:1, value:p.revLo != null ? String(p.revLo) : '', placeholder:'low', 'aria-label':'Rev rate range, low rpm' });
  const hi = h('input', { id:'pRevHi', type:'number', inputmode:'numeric', min:REV.min, max:REV.max, step:1, value:p.revHi != null ? String(p.revHi) : '', placeholder:'high', 'aria-label':'Rev rate range, high rpm' });
  const rerr = h('p', { class:'small fld-err', id:'pRevRangeErr', role:'alert' });
  const onRange = () => { const a = lo.value.trim(), b = hi.value.trim(), e = revProblem(a) || revProblem(b) || (!!a !== !!b ? 'Enter both ends of the range, or neither.' : a && +a > +b ? 'The low end is above the high end.' : null);
    rerr.textContent = e || ''; bad.revRange = e; if (e) return; set('revLo', a ? +a : null); set('revHi', b ? +b : null); };
  lo.oninput = onRange; hi.oninput = onRange;
  if (known) showNote(+p.rev);
  return h('div', { class:'stack', id:'pRevField' }, row,
    h('label', { class:'fld' }, h('span', { class:'label', text:'Exact rev rate (rpm)' }), num), err, note,
    h('details', { class:'tn-more', id:'pRevRange', open:p.revLo != null || null }, h('summary', { text:'My revs vary (optional range)' }),
      h('div', { class:'row' }, h('label', { class:'fld' }, h('span', { class:'label', text:'Low' }), lo), h('label', { class:'fld' }, h('span', { class:'label', text:'High' }), hi)), rerr));
}
function tiltField(p, set, bad) {
  const err = h('p', { class:'small fld-err', id:'pTiltErr', role:'alert' });
  const inp = h('input', { id:'pTilt', type:'text', inputmode:'decimal', value:p.tilt || '', placeholder:'e.g. 15', autocomplete:'off', oninput:e => { const r = tiltOf(e.target.value.slice(0, 20)); err.textContent = r.err || ''; bad.tilt = r.err || null; if (!r.err) set('tilt', r.v); } });
  return h('label', { class:'fld' }, h('span', { class:'label', text:'Axis tilt in degrees (optional)' }), inp, err);
}
function unknownStepper(k, p, set, opts) {
  const initial = p[k], known = initial != null && initial !== '';
  const row = stepper({ ...opts, onChange:v => { row.querySelector('input').removeAttribute('aria-valuetext'); opts.onChange(v); }, value: known ? +initial : +S[k], hint: 'Optional. Leave unknown if you have not measured or entered it.' });
  if (!known) { row.querySelector('output').textContent = 'Not set · model input is assumed'; row.querySelector('input').setAttribute('aria-valuetext', 'Not entered; model input ' + S[k] + ' is assumed'); }
  return row;
}

// n3 (v89): Add to Home Screen help for league-night QR visitors. Platform-correct steps (cc/protect.installHelp), the honest
// first-visit offline limit, and a live "ready offline" line once the service worker is active. One tap hides it for good.
export function installCard({ onDone } = {}) {
  const help = PR.installHelp({ ios: PR.isIOS(), standalone: PR.isStandalone(), prompt: PR.canPrompt(), dismissed: !!prefsDone() });
  if (!help) return null;
  const ready = h('p', { class:'small muted', id:'welInstallReady', role:'status', text:'Saving PinWraith for offline use\u2026' });
  PR.offlineReady().then(ok => { ready.textContent = ok ? 'Saved for offline. It opens without signal from now on.' : 'Not saved for offline yet. Keep this page open with signal for a moment.'; });
  const done = () => { setPrefs({ installHelpDone:true }); card.remove(); onDone && onDone(); };
  const install = help.platform === 'prompt' ? h('button', { class:'btn primary', id:'welInstallBtn', onclick:async () => { if (await PR.promptInstall()) { toast('Installed.'); done(); } } }, 'Install') : null;
  const card = h('div', { class:'card wel-install', id:'welInstall', role:'group', 'aria-labelledby':'welInstallT' },
    h('h2', { class:'card-title', id:'welInstallT', text:help.title }),
    h('ol', { class:'wel-steps small', id:'welInstallSteps' }, ...help.steps.map(t => h('li', { text:t }))),
    h('p', { class:'small', id:'welInstallOffline', text:help.offline }), ready,
    h('div', { class:'btn-grid' }, install, h('button', { class:'btn ghost', id:'welInstallDone', onclick:done }, install ? 'Not now' : 'Got it')));
  return card;
}
const prefsDone = () => prefs().installHelpDone === true;
// o10 (v89): onboarding picks survive a reload. Kept in sessionStorage (this tab only), cleared on save or skip.
// Catalog picks are stored by id and looked up again, so stale catalog copies never come back; typed names keep their own entry.
const DRAFT_KEY = 'ap_welcome_draft';
export function draftToStore(draft) { return draft.map(d => ({ id:d.id, name:d.name, copyOf:d.copyOf, weight:d.weight, entryId:d.entry.id, custom:d.entry.src === 'manual' ? { id:d.entry.id, brand:'', name:d.entry.name, fields:{}, src:'manual' } : null })); }
export function draftFromStore(rows, byId) {
  if (!Array.isArray(rows)) return [];
  return rows.map(r => { const entry = r && (r.custom || byId(r.entryId)); return entry ? { id:String(r.id), entry, name:String(r.name || '').slice(0, 100), copyOf:r.copyOf || null, weight:r.weight == null ? null : +r.weight } : null; }).filter(Boolean);
}
function keepDraft(draft) { try { if (draft.length) sessionStorage.setItem(DRAFT_KEY, JSON.stringify(draftToStore(draft))); else sessionStorage.removeItem(DRAFT_KEY); } catch (_) { /* private mode: picks stay in memory only */ } }
function loadDraft() { try { const ids = new Map(A.catalog().map(e => [e.id, e])); return draftFromStore(JSON.parse(sessionStorage.getItem(DRAFT_KEY) || '[]'), id => ids.get(id)); } catch (_) { return []; } }
// Kept for older importers: empty always means empty, including a deliberate all-selected array.
export async function render({ query } = {}) {
  const db = await ready(), reviewLegacy = !!query?.has('review') && db.meta.ownershipReview?.needed;
  const p0 = profile() || {}, thr = { hand: H.handOfProfile(p0), speed: p0.entered && !p0.entered.speed ? '' : p0.speed != null ? String(p0.speed) : '', rev: p0.entered && !p0.entered.rev ? '' : p0.rev != null ? String(p0.rev) : '' };
  const draft = [], batchId = 'onboard-' + uuid(); let limit = 6, saving = false, reviewing = false;
  const result = h('div', { class:'blist', id:'welResults', 'aria-live':'polite' }), chosen = h('div', { class:'stack', id:'welChosen' });
  const q = h('input', { type:'search', class:'search', id:'welSearch', placeholder:'Brand or ball name', 'aria-label':'Brand or ball name', autocomplete:'off' });
  const brand = h('select', { id:'welBrand', 'aria-label':'Filter catalog by brand' }, h('option', { value:'', text:'All brands' }), ...[...new Set(A.catalog().map(e => e.brand))].sort().map(b => h('option', { value:b, text:b })));
  const next = h('button', { class:'btn primary block', id:'welNext', onclick:() => { if (reviewing) save(); else { reviewing = true; draw(); } } });
  const body = h('div', { class:'wel-body' }), count = h('p', { class:'small', id:'welCount', role:'status' });
  const finish = (skip = false) => { keepDraft([]); setPrefs({ onboarded:true }); go('#/bag', { replace:true }); };   // PRODUCT_SPINE: land on the front door, tonight's bag
  // A second physical copy sits right under the ball it copies (live eval: it landed at the bottom, so nicknames went on the wrong row).
  const addDraft = (e, near = false) => { const id = 'own-' + uuid(), base = `${e.brand} ${e.name}`.trim(), same = draft.filter(d => d.entry.id === e.id).length;
    const row = { id, entry:e, name:same ? `${base} #${same + 1}` : base, copyOf:same ? e.id : null, weight:null };
    if (near && same) { let at = -1; draft.forEach((d, i) => { if (d.entry.id === e.id) at = i; }); draft.splice(at + 1, 0, row); } else draft.push(row); return row; };
  function select(e) { const i = draft.findIndex(d => d.entry.id === e.id); if (i < 0) addDraft(e); else { for (let j = draft.length - 1; j >= 0; j--) if (draft[j].entry.id === e.id) draft.splice(j, 1); } drawResults(); paintChosen(); }
  function drawResults() {
    const text = q.value.trim(), all = A.browse(text);   // every catalog match, not only the one exact alias (live eval: Hy-Road showed 1 of 5)
    const items = all.filter(e => !brand.value || e.brand === brand.value);
    const groups = A.groupColorways(items); result.replaceChildren();
    const ballRow = e => { const n = draft.filter(d => d.entry.id === e.id).length;
      return h('button', { class:'brow-main', 'data-select':e.id, 'aria-pressed':String(n > 0), onclick:() => select(e) }, h('span', { class:'brow-text' }, h('span', { class:'brow-name', text:`${e.brand} ${e.name}` }), h('span', { class:'brow-meta', text:n ? `Selected \u00b7 ${n} physical ${n === 1 ? 'ball' : 'balls'}` : 'Catalog model \u00b7 not owned until you save' }))); };
    for (const g of groups.slice(0, limit)) {
      if (g.type === 'ball') { result.append(ballRow(g.entry)); continue; }
      const open = openFam === g.key, nSel = g.members.reduce((n, e) => n + draft.filter(d => d.entry.id === e.id).length, 0);
      result.append(h('button', { class:'brow-main', 'data-family':g.key, 'aria-expanded':String(open), onclick:() => { openFam = open ? null : g.key; drawResults(); } },
        h('span', { class:'brow-text' }, h('span', { class:'brow-name', text:`${g.brand} ${g.model}` }),
          h('span', { class:'brow-meta', text:nSel ? `Selected \u00b7 ${nSel} physical ${nSel === 1 ? 'ball' : 'balls'}` : `${g.members.length} colorways \u00b7 pick one to save` }))));
      if (open) {
        const ways = h('div', { class:'brow-ways', role:'group', 'aria-label':`${g.brand} ${g.model} colorways` });
        for (const e of g.members) {
          const n = draft.filter(d => d.entry.id === e.id).length, label = (A.colorwayFamily(e) || {}).colorway || e.name;
          ways.append(h('button', { class:'brow-way', 'data-select':e.id, 'aria-pressed':String(n > 0), onclick:() => select(e) },
            h('span', { class:'brow-name', text:label }), h('span', { class:'brow-meta', text:n ? `Selected \u00b7 ${n}` : 'Catalog colorway \u00b7 not owned until you save' })));
        }
        result.append(ways);
      }
    }
    if (!items.length) result.append(h('p', { class:'muted', text:'No catalog match. Add by name below; specs can stay unknown.' }));
    else if (text) result.prepend(h('p', { class:'small muted', id:'welMatchCount', role:'status', text:`${items.length} catalog ${items.length === 1 ? 'match' : 'matches'} for \u201c${text}\u201d` }));
    if (groups.length > limit) result.append(h('button', { class:'btn ghost block', id:'welMore', onclick:() => { limit += 6; drawResults(); } }, 'More matches'));
  }
  function paintChosen() {
    keepDraft(draft);
    count.textContent = `${draft.length} physical ${draft.length === 1 ? 'ball selected' : 'balls selected'} · saved only when you confirm`;
    next.disabled = saving || !draft.length; next.textContent = saving ? 'Saving…' : reviewing ? 'Save my balls' : `Review ${draft.length || ''} selection${draft.length === 1 ? '' : 's'}`;
  }
  // o11 (v89): hand, speed and revs before the first Strike line, on the screen they are already on (no extra step or tap).
  function throwCard() {
    const err = h('p', { class:'small fld-err', id:'welThrowErr', role:'alert' });
    const num = (id, label, key, ph, mode) => h('label', { class:'fld' }, h('span', { class:'label', text:label }),
      h('input', { id, type:'text', inputmode:mode, value:thr[key], placeholder:ph, autocomplete:'off', oninput:e => { thr[key] = e.target.value.slice(0, 8); err.textContent = H.throwPatch({}, thr).problems[0] || ''; } }));
    return h('div', { class:'card wel-throw', id:'welThrow', role:'group', 'aria-labelledby':'welThrowT' },
      h('h2', { class:'card-title', id:'welThrowT', text:'About your throw (optional)' }),
      h('p', { class:'small muted', text:'Strike line uses these. Leave any blank if you are not sure; you can set them later in Me.' }),
      h('div', { class:'fld' }, h('span', { class:'label', text:'Bowling hand' }), segmented('Bowling hand', [['right', 'Right'], ['left', 'Left']], thr.hand || '', v => { thr.hand = v; }, 'wide')),
      h('div', { class:'row wel-throw-nums' }, num('welSpeed', 'Ball speed (mph)', 'speed', 'e.g. 15.5', 'decimal'), num('welRev', 'Rev rate (rpm)', 'rev', 'e.g. 300', 'numeric')), err);
  }
  function drawReview() {
    chosen.replaceChildren();
    for (const d of draft) chosen.append(h('div', { class:'card' + (d.copyOf ? ' wel-copy' : ''), 'data-draft':d.id, 'data-entry':d.entry.id }, h('h2', { class:'card-title', text:`${d.entry.brand} ${d.entry.name}`.trim() + (d.copyOf ? ` \u00b7 copy ${draft.filter(x => x.entry.id === d.entry.id).indexOf(d) + 1}` : '') }),
      h('label', { class:'fld' }, h('span', { text:'Name for this physical copy' }), h('input', { value:d.name, maxlength:100, 'data-nickname':d.id, oninput:e => { d.name = e.target.value.slice(0,100); } })),
      h('div', { class:'fld' }, h('span', { class:'label', text:'Ball weight' }),
        segmented('Ball weight', [['', 'Unknown'], ['16', '16 lb'], ['15', '15 lb'], ['14', '14 lb'], ['13', '13 lb'], ['12', '12 lb']], d.weight == null ? '' : String(d.weight), v => { d.weight = v === '' ? null : +v; }, 'wide wrap'),
        h('p', { class:'small muted', text: d.weight == null ? 'Weight unknown until you set it. Catalog specs may still use a reference weight.' : d.weight + ' lb for this physical ball.' })),
      h('div', { class:'btn-grid' }, h('button', { class:'btn ghost', 'data-copy':d.id, onclick:() => { const c = addDraft(d.entry, true); draw(); const f = chosen.querySelector(`[data-nickname="${c.id}"]`); if (f) f.focus(); } }, 'Add another copy'), h('button', { class:'btn ghost', 'data-remove':d.id, onclick:() => { draft.splice(draft.indexOf(d), 1); draw(); } }, 'Remove'))));
  }
  function draw() {
    const inst = !reviewing && !reviewLegacy ? installCard() : null;
    body.replaceChildren(...(inst ? [inst] : []), h('h1', { class:'title xl', text:reviewing ? 'These are mine' : reviewLegacy ? 'Review your older bag' : 'Add your balls' }), h('p', { class:'muted', text: reviewLegacy ? 'The older app showed 22 catalog models by default. Choose only physical balls you own. Existing saved balls, games and lines stay unchanged.' : 'Your arsenal starts empty. Search the shared catalog, then save only the balls you own. No account needed.' }));
    if (reviewing) { drawReview(); body.append(throwCard(), chosen, h('button', { class:'btn ghost block', id:'welBack', onclick:() => { reviewing = false; draw(); } }, 'Keep choosing')); }
    else { body.append(h('label', { class:'fld' }, h('span', { text:'Find a ball' }), q), h('label', { class:'fld' }, h('span', { text:'Brand filter' }), brand), result,
      h('details', { class:'card', id:'welManual' }, h('summary', { text:'Ball not found? Add by name' }), manualForm()),
      h('p', { class:'small', text:`${A.catalog().length} searchable catalog models, not every ball ever made. Catalog facts may describe a reference weight. Set your ball’s weight on the next screen, or leave it unknown. Missing or unsupported specs have no model path.` }),
      h('div', { class:'btn-grid' }, h('a', { class:'btn ghost', id:'welMaker', href:'#/add-ball' }, 'Maker lookup / typed specs'), h('a', { class:'btn ghost', href:'#/drill-card' }, 'Existing drill-card scan')),
      h('a', { class:'btn ghost block', id:'welRestore', href:'#/me?focus=account' }, 'Restore a file or sign in'),
      h('p', { class:'small muted wel-legal', id:'welLegal' }, 'Your data stays on this phone unless you choose otherwise. ', h('a', { href:'privacy.html', id:'welPrivacy' }, 'Privacy'), ' \u00b7 ', h('a', { href:'terms.html', id:'welTerms' }, 'Terms')));
      drawResults(); }
    paintChosen();
  }
  function manualForm() {
    const name = h('input', { id:'welManualName', maxlength:100, required:'', autocomplete:'off' });
    return h('form', { class:'stack', onsubmit:e => { e.preventDefault(); const v = name.value.trim(); if (!v) return; addDraft({ id:'custom-' + uuid(), brand:'', name:v, fields:{}, src:'manual' }); name.value = ''; paintChosen(); toast('Name selected. Review before saving; specs are unknown.'); } }, h('label', { class:'fld' }, h('span', { text:'Ball name (specs optional)' }), name), h('button', { class:'btn ghost block', id:'welManualAdd', type:'submit' }, 'Select this name'));
  }
  async function save() {
    if (saving || !draft.length) return;
    const tr = H.throwPatch(profile(), thr); if (tr.problems.length) { toast(tr.problems[0], { kind:'bad' }); const f = document.getElementById('welThrow'); if (f) f.scrollIntoView({ block:'center' }); return; }
    saving = true; paintChosen();
    try {
      const evs = selectionEvents(draft, batchId);
      await addMany(evs); if (evs.some(e => !db.has(e.id))) throw new Error('Write not confirmed');
      setOwnedMirror([...new Set(Object.values(proj().owned).map(o => o.catalogId).filter(Boolean))], 1);
      H.saveThrow(thr);
      if (reviewLegacy) await db.setMeta('ownershipReview', { v:1, needed:false, confirmed:true, importId:batchId, at:Date.now() });
      toast(db.backend.kind === 'memory' ? 'Only until this tab closes. Download a backup from Me.' : 'Saved on this phone. Backup is optional in Me.'); finish();
    } catch (_) { saving = false; paintChosen(); toast('Could not finish saving. Your selections remain here. Retry or download a backup in Me.', { kind:'bad' }); }
  }
  for (const d of loadDraft()) draft.push(d);   // o10 (v89): picks made before Review survive a reload of this tab
  q.oninput = () => { limit = 6; drawResults(); }; brand.onchange = () => { limit = 6; drawResults(); }; draw();
  const mark = brandMark({ size: 48, decorative: true });
  const words = h('div', { class:'wel-words' }, h('span', { class:'brand', text: APP_NAME }), SLOGAN ? h('span', { class:'wel-slogan muted small', text: SLOGAN }) : null);
  const ident = h('div', { class:'wel-id', id:'welIdent' }, mark, words);
  const el = h('section', { class:'screen welcome', id:'welcomeSearch' }, h('header', { class:'wel-top' }, ident, h('button', { class:'btn ghost sm', id:'welSkip', onclick:() => finish(true) }, reviewLegacy ? 'Keep older view' : 'Skip for now')), body, h('footer', { class:'wel-foot' }, count, next));

  return { el, title:'Add your balls' };
}
