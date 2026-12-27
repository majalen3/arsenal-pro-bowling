import * as HAND from '../cc/hand.js';
import { formatPapText } from '../cc/drillcard.js';   // v139 Brief C
import { balls } from '../data.js';
import { S, RANGES } from '../engine.js';
import { profile, setOwnedMirror, setPrefs } from '../store.js';
import { h, segmented, stepper, toast, APP_NAME, SLOGAN, SHORT_LINE, VALUE_LINE, brandMark } from '../ui.js';
import { adjust } from '../ctl.js';
import { go } from '../router.js';
import { ready, proj, addMany } from '../hub.js';
import * as A from '../cc/addball.js';
import { selectionEvents, manualEntry, manualNameForm } from '../cc/ownership.js';
import { uuid } from '../data/schema.js';
export const STYLES = [['stroker', 'Stroker'], ['tweener', 'Tweener'], ['cranker', 'Cranker'], ['two', 'Two-handed']];
export function profileForm(p, onChange) {
  const bad = {};
  const set = (k, v) => { p[k] = v; if (p.entered) p.entered = Object.assign({}, p.entered, { [k]: true }); onChange && onChange(p); };   // Sim2 #11: what was touched
  return {
    name: h('label', { class:'fld' }, h('span', { class:'label', text:'Your name' }), h('input', { id:'pName', value:p.name || '', placeholder:'e.g. Sam Reyes', autocomplete:'name', oninput:e => set('name', e.target.value.slice(0, 40)) }),
      h('span', { class:'small muted', id:'pNameHint', text:'Shown at the top of your Me screen. Stays on this device.' })),
    hand: h('div', { class:'fld' }, h('span', { class:'label', text:'Bowling hand' }), segmented('Bowling hand', [['right', 'Right'], ['left', 'Left']], HAND.handOfProfile(p), v => set('hand', v), 'wide')),
    style: h('div', { class:'fld' }, h('span', { class:'label', text:'Style' }), segmented('Style', STYLES, p.style, v => set('style', v), 'wide')),
    speed: unknownStepper('speed', p, set, { id:'pSpeed', label:'Ball speed', unit:'mph', min:RANGES.speed[0], max:RANGES.speed[1], step:RANGES.speed[2], value:p.speed, fmt:v => (+v).toFixed(1), onChange:v => set('speed', v), hint:'Typical league bowler: 15\u201317 mph' }),
    rev: revField(p, set, bad),
    pap: h('label', { class:'fld' }, h('span', { class:'label', text:'PAP (optional note)' }), h('input', { id:'pPap', value:p.pap ? formatPapText(p.pap) : '', placeholder:'e.g. 4 3/4 \u00d7 1/2 up', autocomplete:'off', oninput:e => set('pap', e.target.value.slice(0, 40)), onchange:e => { const f = formatPapText(e.target.value.slice(0, 40)); if (f !== e.target.value) { e.target.value = f; set('pap', f); } } }),
      h('span', { class:'small muted', id:'pPapHint', text:'Saved as a note for you and your pro shop. The lane model does not use it.' })),
    tilt: tiltField(p, set, bad),
    invalid: () => Object.values(bad).find(Boolean) || null,
  };
}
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
export async function render({ query } = {}) {
  const CAT_N = A.catalogueCounts();   // v107 P1-2: one catalogue count and one brand count
  const db = await ready(), reviewLegacy = !!query?.has('review') && db.meta.ownershipReview?.needed;
  const draft = [], batchId = 'onboard-' + uuid(); let limit = 6, saving = false, reviewing = false, openFam = null;   // v104: was never declared (broke tests/foundation_smoke.py)
  const result = h('div', { class:'blist', id:'welResults', 'aria-live':'polite' }), chosen = h('div', { class:'stack', id:'welChosen' });
  const q = h('input', { type:'search', class:'search', id:'welSearch', placeholder:'Brand or ball name', 'aria-label':'Brand or ball name', autocomplete:'off' });
  const brand = h('select', { id:'welBrand', 'aria-label':'Filter catalog by brand' }, h('option', { value:'', text:'All brands' }), ...[...new Set(A.catalog().map(e => e.brand))].sort().map(b => h('option', { value:b, text:b })));
  // v139 (Brief C): handedness is asked once, here in first-run setup, never preselected. Leaving setup marks it asked,
  // so the later screens do not ask again; an unanswered hand stays unset ("Hand not set") and can be set in Me.
  const handNow = HAND.handOfProfile(profile());
  const handPick = h('div', { class:'fld', id:'welHand' }, h('span', { class:'label', text:'Which hand do you bowl with?' }),
    segmented('Bowling hand', [['right', 'Right-handed'], ['left', 'Left-handed']], handNow, v => HAND.setHand(v), 'wide'),
    h('span', { class:'small muted', text:'Strike line and spare moves follow it. You can change it any time in Me.' }));
  const next = h('button', { class:'btn primary block', id:'welNext', onclick:() => { if (reviewing) save(); else { reviewing = true; draw(); } } });
  const body = h('div', { class:'wel-body' }), count = h('p', { class:'small', id:'welCount', role:'status' });
  const finish = (skip = false) => { setPrefs({ onboarded:true, handAsked:true }); go('#/bag', { replace:true }); };   // PRODUCT_SPINE: land on the front door, tonight's bag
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
    count.textContent = `${draft.length} physical ${draft.length === 1 ? 'ball selected' : 'balls selected'} · saved only when you confirm`;
    next.disabled = saving || !draft.length; next.textContent = saving ? 'Saving…' : reviewing ? 'Save my balls' : `Review ${draft.length || ''} selection${draft.length === 1 ? '' : 's'}`;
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
    body.replaceChildren(...((!reviewing && !reviewLegacy) ? [h('div', { id:'welValue', class:'wel-moat' },
        h('p', { class:'wel-moat-lead', text: VALUE_LINE }),
        h('ul', { class:'plain wel-moat-list', id:'welMoat', 'aria-label':'What PinWraith does differently' },
          h('li', {}, h('b', { text:'709 sourced oil patterns.' }), ' The pattern library, each with its length, volume and ratio where published.'),
          h('li', {}, h('b', { text:'Bag reasoning that explains why.' }), ' Tonight\u2019s bag comes with a reason for each ball, and \u201cWhy not the others?\u201d says why the rest stay home.'),
          h('li', {}, h('b', { text:'An honest lane model.' }), ' Strike line is a model, not a measurement. It compares with your imported sensor shots and marks specs that are estimated.')))] : []), h('h1', { class:'title xl', text:reviewing ? 'These are mine' : reviewLegacy ? 'Review your older bag' : 'Add your balls' }), h('p', { class:'muted', text: reviewLegacy ? `The older app showed ${CAT_N.reference} catalog models by default. Choose only physical balls you own. Existing saved balls, games and lines stay unchanged.` : 'Your arsenal starts empty. Search the shared catalog, then save only the balls you own. No account needed.' }));
    if (reviewing) { drawReview(); body.append(chosen, h('button', { class:'btn ghost block', id:'welBack', onclick:() => { reviewing = false; draw(); } }, 'Keep choosing')); }
    else { body.append(h('label', { class:'fld' }, h('span', { text:'Find a ball' }), q), h('label', { class:'fld' }, h('span', { text:'Brand filter' }), brand), result,
      h('details', { class:'card', id:'welManual' }, h('summary', { text:'Ball not found? Add by name' }), manualForm()),
      h('p', { class:'small', text:`${CAT_N.models} searchable catalog models \u00b7 ${CAT_N.brands} brands, not every ball ever made. Catalog facts may describe a reference weight. Set your ball’s weight on the next screen, or leave it unknown. Missing or unsupported specs have no model path.` }),
      h('div', { class:'btn-grid' }, h('a', { class:'btn ghost', id:'welMaker', href:'#/add-ball' }, 'Maker lookup / typed specs'), h('a', { class:'btn ghost', href:'#/drill-card' }, 'Existing drill-card scan')),
      h('a', { class:'btn ghost block', id:'welImportBackup', href:'#/import' }, 'Import a backup file'),   // v129: straight to the existing file import / restore preview
      h('details', { class:'card', id:'welSample' }, h('summary', { text:'See a sample night' }),
        h('p', { class:'small', text:'Bag: bring 3 — a strong solid, a pearl, and your spare ball. Strike line: stand 18, aim 10, breakpoint 7 (a model, not a measurement). Game: strike in one tap, spare in two. Recap: 192 average, single-pin spares are the leave to work on. No Frames Unfinished.' }),
        h('a', { class:'btn ghost block', href:'about.html' }, 'About, FAQ and privacy in plain words')),
      h('p', { class:'small muted wel-legal', id:'welLegal' }, 'Your data stays on this phone unless you choose otherwise. ', h('a', { href:'privacy.html', id:'welPrivacy' }, 'Privacy'), ' \u00b7 ', h('a', { href:'terms.html', id:'welTerms' }, 'Terms')));
      drawResults(); }
    paintChosen();
  }
  function manualForm() {
    return manualNameForm({ ids:{ name:'welManualName', submit:'welManualAdd' }, onSubmit:({ name:v }) => {
      const en = manualEntry(v); en.markUnverified = true; addDraft(en); paintChosen(); toast('Name selected. Review before saving; specs are unknown.'); } });
  }
  async function save() {
    if (saving || !draft.length) return; saving = true; paintChosen();
    try {
      const evs = selectionEvents(draft, batchId);
      await addMany(evs); if (evs.some(e => !db.has(e.id))) throw new Error('Write not confirmed');
      setOwnedMirror([...new Set(Object.values(proj().owned).map(o => o.catalogId).filter(Boolean))], 1);
      if (reviewLegacy) await db.setMeta('ownershipReview', { v:1, needed:false, confirmed:true, importId:batchId, at:Date.now() });
      toast(db.backend.kind === 'memory' ? 'Only until this tab closes. Download a backup from Me.' : 'Saved on this phone. Backup is optional in Me.'); finish();
    } catch (_) { saving = false; paintChosen(); toast('Could not finish saving. Your selections remain here. Retry or download a backup in Me.', { kind:'bad' }); }
  }
  q.oninput = () => { limit = 6; drawResults(); }; brand.onchange = () => { limit = 6; drawResults(); }; draw();
  const mark = brandMark({ size: 48, decorative: true });
  const words = h('div', { class:'wel-words' }, h('span', { class:'brand', text: APP_NAME }));
  const tagRow = h('div', { class:'stack', id:'welTagRow' }, h('span', { class:'wel-slogan', id:'welSubtitle', text: SLOGAN }), h('span', { class:'wel-slogan muted small', text: SHORT_LINE }));
  const ident = h('div', { class:'wel-id', id:'welIdent' }, mark, words);
  const el = h('section', { class:'screen welcome', id:'welcomeSearch' }, h('header', { class:'wel-top' }, ident, h('button', { class:'btn ghost sm', id:'welSkip', onclick:() => finish(true) }, reviewLegacy ? 'Keep older view' : 'Skip for now')), tagRow, reviewLegacy ? null : handPick, body, h('footer', { class:'wel-foot' }, count, next));

  return { el, title:'Add your balls' };
}
