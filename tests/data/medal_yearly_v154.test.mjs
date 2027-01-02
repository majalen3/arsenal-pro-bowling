// v154: medal share cards, Wrapped timeframe (Last game / This season / Last season / This year), stray null fix.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as C from '../../js/cc/community.js';
const read = p => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

test('yearOf is the calendar year; wrappedOf counts only that year', () => {
  assert.deepEqual(C.yearOf(Date.parse('2027-01-02T12:00:00')), { from: '2027-01-01', to: '2027-12-31', label: '2027 year' });
  const P = { sessions: { a: { id: 'a', date: '2027-01-01' }, b: { id: 'b', date: '2026-12-31' } },
    scores: [{ sessionId: 'a', score: 180, ts: 1 }, { sessionId: 'b', score: 200, ts: 2 }], shots: [], aggregates: [] };
  const w = C.wrappedOf(P, { season: C.yearOf(Date.parse('2027-01-02T12:00:00')) });
  assert.equal(w.nights, 1); assert.equal(w.games, 1);
});

test('lastGameRange is the most recent logged night, null when nothing logged', () => {
  assert.equal(C.lastGameRange({}), null);
  const P = { sessions: { a: { id: 'a', date: '2026-12-20' }, b: { id: 'b', date: '2027-01-01' } },
    scores: [{ sessionId: 'a', score: 150, ts: 1 }, { sessionId: 'b', score: 190, ts: 2 }, { sessionId: 'b', score: 170, ts: 3 }], shots: [], aggregates: [] };
  const r = C.lastGameRange(P);
  assert.equal(r.from, '2027-01-01'); assert.equal(r.to, '2027-01-01');
  const w = C.wrappedOf(P, { season: r });
  assert.equal(w.nights, 1); assert.equal(w.games, 2, 'both games that night, none earlier');
});

test('medal share: earned only, themed, no health or notes; timeframe segmented; no stray null appends', () => {
  const card = read('js/screens/card.js'), wrapped = read('js/screens/wrapped.js'), more = read('js/screens/more.js');
  assert.match(card, /data-share-medal/); assert.match(card, /Share medal/); assert.match(card, /shareMedal\(b, wt\)/);
  assert.match(card, /drawThemeMotif\(g, themeOf\(\), H\)/);
  assert.doesNotMatch(card.slice(card.indexOf('async function shareMedal'), card.indexOf('export async function render')), /heartRate|calories|steps|notes/i);
  assert.match(wrapped, /'Last game'/); assert.match(wrapped, /'This season'/); assert.match(wrapped, /'Last season'/); assert.match(wrapped, /'This year'/);
  assert.doesNotMatch(more, /communityMod \? communityMod\.communityCard\(\) : null/);
  assert.doesNotMatch(more, /\}\)\(\) : null,/);
});
