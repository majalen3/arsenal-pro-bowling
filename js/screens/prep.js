// #/prep Tournament or travel prep card (v90). A dated event from the bowler's own data: name, date,
// center and pattern if known (never invented), a suggested 6-ball bag from advisor.advise, a spare,
// care due, the USBC Rule 18 wording already on Bag, an editable packing checklist, and recent form
// from the log book. Reachable in two taps from Bag or Me. Off the scoring pad. Works offline.
import { h, icon, toast } from '../ui.js';
import { back } from '../router.js';
import { ready, proj } from '../hub.js';
import { prefs, setPrefs, today } from '../store.js';
import { loadIndex } from '../patdata.js';
import * as P from '../cc/prep.js';

const read = () => P.loadList(prefs().preps);
const write = list => setPrefs({ preps: list });

export async function render() {
  await ready();
  let catalog = [];
  try { catalog = await loadIndex(); } catch (e) { catalog = []; }   // offline or a missing index: known session patterns still list
  const body = h('div', { class: 'stack', id: 'prepBody' });
  let activeId = null;
  function known(Pr) { return P.patternsOf(catalog, Pr); }
  function draw() {
    const Pr = proj(), list = read(), day = today();
    let ev = P.pickActive(list, activeId, day);
    if (!ev) ev = P.blankPrep();
    activeId = ev.id;
    const centers = P.centersOf(Pr), pats = known(Pr), resolved = P.resolvePattern(ev, pats);
    const sug = P.suggestBag(Pr, ev, pats), bag = P.displayBag(Pr, ev, sug), form = P.formOf(Pr);
    const save = patch => { const next = P.normalize(Object.assign({}, ev, patch)); write(P.upsert(read(), next)); activeId = next.id; draw(); };
    body.innerHTML = '';
    const upcoming = list.filter(e => e.date && e.date >= day).sort((a, b) => a.date.localeCompare(b.date));
    const others = list.filter(e => e.id !== ev.id);
    body.append(h('div', { class: 'card', id: 'prepEvent' },
      h('h2', { class: 'card-title', text: 'Event' }),
      h('label', { class: 'fld' }, h('span', { text: 'Name' }), h('input', { type: 'text', id: 'prepName', maxlength: '80', value: ev.name, placeholder: 'Not set', 'aria-label': 'Event name', onchange: e => save({ name: e.target.value }) })),
      h('label', { class: 'fld' }, h('span', { text: 'Date' }), h('input', { type: 'date', id: 'prepDate', value: ev.date, 'aria-label': 'Event date', onchange: e => save({ date: e.target.value }) })),
      h('label', { class: 'fld' }, h('span', { text: 'Center' }), h('select', { id: 'prepCenter', 'aria-label': 'Bowling center', onchange: e => {
        const v = e.target.value;
        if (!v) { save({ centerId: null, centerName: '' }); return; }
        const c = centers.find(x => (x.id || x.name) === v || x.id === v); save({ centerId: c && c.id || null, centerName: c ? c.name : '' });
      } }, h('option', { value: '', selected: !ev.centerId && !ev.centerName ? '' : null, text: 'Not set' }),
        ...centers.map(c => h('option', { value: c.id || c.name, selected: (ev.centerId && ev.centerId === c.id) || (!ev.centerId && ev.centerName === c.name) ? '' : null, text: c.name })))),
      h('label', { class: 'fld' }, h('span', { text: 'Or type a center name' }), h('input', { type: 'text', id: 'prepCenterName', maxlength: '80', value: ev.centerId ? '' : ev.centerName, placeholder: ev.centerId ? 'Using a saved center' : 'Not set', 'aria-label': 'Center name', onchange: e => { const n = e.target.value.trim(); save({ centerId: n ? null : ev.centerId, centerName: n }); } })),
      h('p', { class: 'small muted', id: 'prepCenterNote', text: ev.centerName || ev.centerId ? '' : 'Blank until you pick a center you have already used or type a name. The app does not invent one.' }),
      h('label', { class: 'fld' }, h('span', { text: 'Pattern' }), h('input', { type: 'text', id: 'prepPattern', list: 'prepPatList', maxlength: '80', value: ev.patternName || '', placeholder: 'Not set', 'aria-label': 'Oil pattern', autocomplete: 'off', onchange: e => {
        const q = e.target.value.trim();
        if (!q) { save({ patternSlug: null, patternName: '', patternFt: null, patternMl: null, patternRatio: null, patternOwn: false }); return; }
        const label = p => p.ft != null ? p.name + ' · ' + p.ft + ' ft' : p.name;
        const hit = pats.find(x => x.slug === q || x.name === q || label(x) === q);
        if (!hit) { save({ patternSlug: null, patternName: q, patternFt: null, patternMl: null, patternRatio: null, patternOwn: false }); return; }
        save({ patternSlug: hit.slug, patternName: hit.name, patternFt: hit.ft, patternMl: hit.ml, patternRatio: hit.ratio, patternOwn: !!hit.own });
      } }), h('datalist', { id: 'prepPatList' }, ...pats.map(pt => h('option', { value: pt.ft != null ? pt.name + ' · ' + pt.ft + ' ft' : pt.name })))),
      h('p', { class: 'small muted', id: 'prepPatNote', text: resolved && resolved.name ? (resolved.ft != null ? `${resolved.name}, ${resolved.ft} ft` : `${resolved.name} (length not on file \u2014 not used to rank the bag)`) : 'Blank until you pick a pattern you know. The app does not invent a shape or length.' })),
    );

    const bagCard = h('div', { class: 'card', id: 'prepBag' }, h('h2', { class: 'card-title', text: 'Suggested 6-ball bag' }));
    if (sug.none && !bag.rows.length) bagCard.append(h('p', { class: 'muted', id: 'prepBagNone', text: sug.reason || 'No ball is marked Ready to bring yet.' }));
    else {
      bagCard.append(h('ul', { class: 'plain stack', id: 'prepBagList' }, ...bag.rows.map(r => h('li', { class: 'row between', 'data-owned': r.ownedId }, h('span', {}, h('b', { text: r.role }), ' ', r.name)))));
      if (!bag.fromSaved && sug.why) bagCard.append(h('p', { class: 'small muted', id: 'prepBagWhy', text: sug.why }));
      if (bag.fromSaved) bagCard.append(h('p', { class: 'small muted', id: 'prepBagSaved', text: 'Saved on this card. It is not tonight\u2019s bag until you pack it there.' }));
      bagCard.append(h('button', { class: 'btn primary block', id: 'prepUseBag', type: 'button', onclick: () => { if (sug.none) { toast(sug.reason || 'No bag to save.'); return; } write(P.upsert(read(), P.applySuggestion(ev, sug))); toast('6-ball bag saved on this card.'); draw(); } }, bag.fromSaved ? 'Refresh suggested bag' : 'Use this 6-ball bag'));
    }
    if (bag.service.length) bagCard.append(h('div', { class: 'warn-box', id: 'prepService' }, h('b', { text: ev.date ? `Service before ${ev.date}` : 'Service due' }),
      ...bag.service.map(s => h('div', {}, `${s.name}: ${s.type} (${s.atLeast ? '\u2265' : ''}${s.n} of ${s.every} games)`))));
    bagCard.append(h('p', { class: 'muted small', id: 'prepRule18' }, P.RULE18));
    body.append(bagCard);

    const listEl = h('ul', { class: 'plain stack', id: 'prepCheckList' }, ...ev.checklist.map(item => {
      const box = h('input', { type: 'checkbox', id: 'prepChk-' + item.id, checked: item.done ? '' : null, 'aria-label': item.label, onchange: () => {
        const next = P.normalize(ev); const it = next.checklist.find(x => x.id === item.id); if (it) it.done = !it.done; write(P.upsert(read(), next)); draw();
      } });
      return h('li', { class: 'prep-check' }, box, h('label', { for: 'prepChk-' + item.id, text: item.label }),
        h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'Remove ' + item.label, id: 'prepDel-' + item.id, html: icon('close'), onclick: () => {
          const next = P.normalize(ev); next.checklist = next.checklist.filter(x => x.id !== item.id); write(P.upsert(read(), next)); draw();
        } }));
    }));
    const addIn = h('input', { type: 'text', id: 'prepAddItem', maxlength: '60', placeholder: 'Add an item', 'aria-label': 'Add a checklist item' });
    body.append(h('div', { class: 'card', id: 'prepCheck' }, h('h2', { class: 'card-title', text: 'Packing checklist' }), listEl,
      h('div', { class: 'row gap' }, addIn, h('button', { class: 'btn ghost', id: 'prepAddGo', type: 'button', onclick: () => {
        const label = addIn.value.trim(); if (!label) return;
        const next = P.normalize(ev); next.checklist.push({ id: 'item-' + Date.now().toString(36), label, done: false }); write(P.upsert(read(), next)); draw();
      } }, 'Add'))));

    body.append(h('div', { class: 'card', id: 'prepForm' }, h('h2', { class: 'card-title', text: 'Recent form' }),
      h('p', { id: 'prepFormText', text: form.text }),
      form.none ? h('a', { class: 'btn ghost block', id: 'prepGoLog', href: '#/results' }, 'Open the log book') : h('a', { class: 'btn ghost block', id: 'prepGoLog', href: '#/results' }, 'Log book')));

    if (others.length || upcoming.length > 1) body.append(h('div', { class: 'card', id: 'prepList' }, h('h2', { class: 'card-title', text: 'Other events' }),
      h('ul', { class: 'plain stack' }, ...others.map(e => h('li', {}, h('button', { class: 'btn ghost block', type: 'button', 'data-prep': e.id, onclick: () => { activeId = e.id; draw(); } }, (e.date || 'No date') + (e.name ? ' \u00b7 ' + e.name : '')))))));
    body.append(h('div', { class: 'btn-grid', id: 'prepActions' },
      h('button', { class: 'btn ghost', id: 'prepNew', type: 'button', onclick: () => { const n = P.blankPrep(); write(P.upsert(read(), n)); activeId = n.id; toast('New event'); draw(); } }, 'New event'),
      list.some(e => e.id === ev.id) ? h('button', { class: 'btn ghost', id: 'prepDelete', type: 'button', onclick: () => { write(P.drop(read(), ev.id)); activeId = null; toast('Event removed'); draw(); } }, 'Remove this event') : null));
  }
  draw();
  const el = h('section', { class: 'screen list-screen', id: 'prep' },
    h('header', { class: 'appbar' }, h('button', { class: 'icon-btn', id: 'prepBack', 'aria-label': 'Back to bag', html: icon('back'), onclick: () => back('#/bag') }), h('h1', { class: 'title', text: 'Tournament prep' })),
    body);
  return { el, title: 'Tournament prep' };
}
