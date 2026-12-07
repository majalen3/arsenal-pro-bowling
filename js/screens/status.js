// Status UI (P1.3): one control, the same four words everywhere, and the shared "Why not this ball?" line.
import { h, sheet, toast } from '../ui.js';
import { go } from '../router.js';
import { add } from '../hub.js';
import * as ST from '../cc/status.js';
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
