// Help bubbles + glossary (docs/HELP_BUBBLES_V1.md, data/glossary.json; content is read-only, wired here).
// Pure helpers: load once, search, group by tree. v146: Help is ON by default (unset prefs.help); an explicit prefs.help === false (the bowler turned it off) keeps it off.
export const LABELS = { F: 'read at the source', S: 'search excerpt, not fetched', A: 'assumption', repo: 'from a repo doc' };
let cache = null;
export async function loadGlossary(fetchFn = globalThis.fetch) {
  if (cache) return cache;
  const r = await fetchFn('data/glossary.json'); if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = await r.json(); cache = { terms: d.terms || [], trees: (d._meta && d._meta.trees) || [] }; return cache;
}
export const _reset = () => { cache = null; };
export const helpOn = p => !(p && p.help === false);
const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
// Match term, id and glossary words (HELP_BUBBLES_V1 UI notes). Every word of the query must appear.
export function search(terms, q) {
  const ws = norm(q).split(/\s+/).filter(Boolean);
  if (!ws.length) return terms.slice();
  return terms.filter(t => { const hay = norm(t.term + ' ' + t.id + ' ' + t.glossary); return ws.every(w => hay.includes(w)); });
}
export function byTree(list, trees = []) {
  const g = new Map(trees.map(t => [t, []]));
  for (const t of list) { if (!g.has(t.tree)) g.set(t.tree, []); g.get(t.tree).push(t); }
  return [...g].filter(([, xs]) => xs.length).map(([tree, xs]) => [tree, xs.slice().sort((a, b) => a.term.localeCompare(b.term))]);
}
// Bubble = 1-2 plain sentences: the term's bubble text, else the first two sentences of its glossary text.
export function bubbleText(t) { if (t.bubble) return t.bubble; const ss = String(t.glossary || '').match(/[^.!?]+[.!?]+(\s|$)/g) || [t.glossary || '']; return ss.slice(0, 2).join('').trim(); }
export const find = (terms, id) => terms.find(t => t.id === id) || null;
