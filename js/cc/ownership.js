// Catalog model -> physical copy. Stable draft IDs make a failed/retried save idempotent.
import { balls } from '../data.js';
import { ownedEvent, toCat } from './addball.js';
import { mkEvent } from '../data/events.js';
import { uuid } from '../data/schema.js';
import { h, segmented } from '../ui.js';
export function selectionEvents(draft, importId) {
  return draft.map(d => {
    const e = d.entry; let cat = balls.find(b => b.id === e.id) || toCat(e.fields || {}, e);
    if (e.markUnverified) cat = Object.assign({}, cat, { specStatus:'unverified', src:'manual' });   // v102: Welcome "Add by name" reads unverified too
    const w = d.weight == null || d.weight === '' ? null : +d.weight;
    const data = ownedEvent(cat, e.fields || {}, { weight: Number.isFinite(w) ? w : null, src:e.source || null, entryId:e.id });
    data.name = d.name.trim() || e.name;
    if (e.markUnverified) data.manual = true;
    return mkEvent('ownedBall.created', d.id, data, { id:'create-' + d.id, importId, prov:{ kind:'user', ref:'onboarding-confirmed' } });
  });
}

// v102 (roadmap P0-2): the manual "Add by name" entry from the Welcome tour, shared with #/add-ball. Name only is required.
// Brand and weight are optional. No spec is filled in: the stored catalogue record is marked specStatus "unverified".
export function manualEntry(name, brand = '') {
  return { id:'custom-' + uuid(), brand:String(brand || '').trim().slice(0, 60), name:String(name || '').trim().replace(/\s+/g, ' ').slice(0, 100), fields:{}, src:'manual' };
}
// Same owned-ball payload the Welcome review saves (selectionEvents), plus the unverified mark on its own catalogue record.
export function manualOwnedData(entry, { weight = null } = {}) {
  const cat = Object.assign({}, toCat(entry.fields || {}, entry), { specStatus:'unverified', src:'manual' });
  const w = weight == null || weight === '' ? null : +weight;
  const data = ownedEvent(cat, entry.fields || {}, { weight:Number.isFinite(w) ? w : null, src:'manual', entryId:entry.id });
  data.manual = true;
  return data;
}
// The "Ball not found? Add by name" form. ids keep each screen's existing element ids (Welcome: welManualName / welManualAdd).
// extras: show optional Brand and Weight. onSubmit({ name, brand, weight }) -> truthy clears the form.
export function manualNameForm({ ids, extras = false, submitLabel = 'Select this name', onSubmit }) {
  const name = h('input', { id:ids.name, maxlength:100, required:'', autocomplete:'off' });
  const brand = extras ? h('input', { id:ids.brand, maxlength:60, autocomplete:'off', placeholder:'Optional' }) : null;
  let weight = '';
  const wBox = extras ? h('div', { class:'fld', id:ids.weight }, h('span', { class:'label', text:'Ball weight (optional)' }),
    segmented('Ball weight', [['', 'Unknown'], ['16', '16 lb'], ['15', '15 lb'], ['14', '14 lb'], ['13', '13 lb'], ['12', '12 lb']], '', v => { weight = v; }, 'wide wrap')) : null;
  return h('form', { class:'stack', id:ids.form || null, onsubmit:async e => {
    e.preventDefault(); const v = name.value.trim(); if (!v) { name.focus(); return; }
    const ok = await onSubmit({ name:v, brand:brand ? brand.value.trim() : '', weight:weight === '' ? null : +weight });
    if (ok !== false) { name.value = ''; if (brand) brand.value = ''; weight = ''; const u = wBox && wBox.querySelector('[data-v=""]'); if (u) u.click(); }
  } },
    h('label', { class:'fld' }, h('span', { text:'Ball name (specs optional)' }), name),
    brand ? h('label', { class:'fld' }, h('span', { text:'Brand (optional)' }), brand) : null,
    wBox,
    extras ? h('p', { class:'small muted', text:'Saved with your name only. Blank specs stay blank and are marked unverified; nothing is guessed. Works offline.' }) : null,
    h('button', { class:'btn ghost block', id:ids.submit, type:'submit' }, submitLabel));
}
