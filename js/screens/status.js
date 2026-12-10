// Status UI (P1.3): one control, the same four words everywhere, and the shared "Why not this ball?" line.
import { h, sheet, toast } from '../ui.js';
import { go } from '../router.js';
import { add } from '../hub.js';
import * as ST from '../cc/status.js';
import * as BE from '../cc/bagedit.js';
const rerender = () => go(location.hash, { replace: true });
export async function setStatus(id, v, name) { await add('ownedBall.edited', id, { fields: { status: v } }); toast(`${name}: ${ST.LABEL[v]}.`); }
// Row control: "At home ▾" → a sheet with the 4 choices (2 taps).
export function statusButton(P, id, { onDone = rerender, text = null, elId = null, cls = 'btn ghost sm status-btn' } = {}) {
  const x = ST.itemOfOwned(P, id); if (!x) return null;
  const label = text || ST.LABEL[x.status] + ' ▾';
  const aria = text
    ? `${String(text).replace(/\s*[›▾]\s*$/, '')}. Change where ${x.name} is`
    : `${x.name}: ${ST.LABEL[x.status]}. Change where it is`;
  return h('button', { class: cls, id: elId || undefined, 'data-status-of': id, 'aria-haspopup': 'dialog', 'aria-label': aria, onclick: () => {
    const s = sheet({ title: `Where is ${x.name}?`, id: 'statusSheet', body: h('div', { class: 'stack', role: 'group', 'aria-label': 'Status' },
      ...ST.STATUS.map(([k, l]) => h('button', { class: 'btn block ' + (k === x.status ? 'primary' : 'ghost'), 'data-set-status': k, 'aria-pressed': String(k === x.status), onclick: async () => {
        s.close(); if (k !== x.status) await setStatus(id, k, x.name); setTimeout(onDone, 80); } }, l))) });
  } }, label);
}
// v96 ball page: one 44 px button that opens the same four-choice sheet.
export function statusField(P, id) {
  const x = ST.itemOfOwned(P, id); if (!x) return null;
  return statusButton(P, id, { elId: 'ballStatus', cls: 'btn ghost block status-btn', text: 'Where is it: ' + ST.LABEL[x.status] + ' ›' });
}
// "Why not this ball?" as one quiet line (null when the ball is in tonight's bag).
export function whyNotLine(P, id, { demand = null, idAttr = null } = {}) {
  const w = ST.whyNotFor(P, id, { demand }); if (!w) return null;
  return h('p', { class: 'small muted why-not', id: idAttr, 'data-why-not': id, 'data-why': w.key }, h('b', { text: 'Why not this ball? ' }), w.text);
}

// v99: one swap sheet, shared by Bag and Tonight (js/screens/status.js is the Bag zone's public status UI). Every owned ball not in tonight's bag except retired ones; Ready to bring first, then
// At home, then At the pro shop, each row with its colour orb, name and one short fit line. The sheet header (title + close) is the
// sheet's own pinned head; the list scrolls under it.
const SWAP_GROUPS = [['mine', 'Ready to bring'], ['home', 'At home'], ['shop', 'At the pro shop']];
export const swapNeedsReady = x => !!x && (x.status === 'benched' || x.status === 'proShop');
export function openSwapSheet(P, bag, fromId, { onPick } = {}) {
  const plan = BE.swapPlan(P, bag, fromId); if (!plan) return null;
  const btn = x => {
    const tag = x.status === 'benched' ? ST.HOME_TAG : x.status === 'proShop' ? 'at the pro shop' : '';
    const e = x.effect.replace(/[^.]$/, '$&.');
    const marks = swapNeedsReady(x) ? ' Picking it marks it Ready to bring.' : '';
    const visName = x.name + (tag ? ` \u00b7 ${tag}` : '');
    return h('button', { class: 'btn ghost block swap-cand', 'data-cand': x.ownedId, 'data-swap-to': x.ownedId, 'data-status': x.status, type: 'button',
      'aria-label': `${visName} ${e}${marks} Swap in.`,   // the visible text in its own order, then "Swap in.": starts with the visible name (axe label-content-name-mismatch)
      onclick: async () => { s.close(); if (onPick) await onPick(plan.from, x); } },
      h('span', { class: 'ball-orb xs', style: { '--c': (x.cat && x.cat.color) || '#888' }, 'aria-hidden': 'true' }),
      h('span', { class: 'swap-txt' }, h('b', { text: visName + ' ' }), h('span', { class: 'small muted', text: e + marks })));
  };
  const groups = SWAP_GROUPS.filter(([k]) => (plan[k] || []).length);
  const s = sheet({ title: plan.title, id: 'bagSwap', body: h('div', { class: 'stack', id: 'bagSwapList' },
    plan.empty ? h('p', { class: 'muted', id: 'bagSwapEmpty', text: plan.emptyText }) : null,
    ...groups.flatMap(([k, label]) => [h('h3', { class: 'small swap-h', 'data-group': k, text: label }), ...plan[k].map(btn)]),
    h('button', { class: 'btn ghost block', id: 'bagSwapCancel', type: 'button', onclick: () => s.close() }, 'Cancel')) });
  return s;
}
