// Tournament prep card (v90). Pure core only; no DOM. Uses the sample arsenal fixture (never owner data).
import test from 'node:test';
import assert from 'node:assert/strict';
import { seedEvents } from './fixtures/sample_arsenal.mjs';
import { project } from '../../js/data/project.js';
import { mkEvent } from '../../js/data/events.js';
import * as P from '../../js/cc/prep.js';
import * as A from '../../js/cc/advisor.js';

const base = () => seedEvents({ now: 1000 });
const P0 = project(base());

test('blank and normalize: empty fields stay empty; junk footage is dropped, not invented', () => {
  const b = P.blankPrep('prep-test');
  assert.equal(b.name, ''); assert.equal(b.date, ''); assert.equal(b.centerId, null); assert.equal(b.centerName, '');
  assert.equal(b.patternSlug, null); assert.equal(b.patternName, ''); assert.equal(b.patternFt, null);
  assert.equal(b.checklist.length, P.DEFAULT_CHECKS.length);
  assert.equal(P.normalize(null), null);
  assert.equal(P.loadList(undefined).length, 0);
  assert.equal(P.loadList({}).length, 0);
  const n = P.normalize({ id: 'prep-x', name: '  States  ', date: 'not-a-date', patternName: 'Mystery', patternFt: 99, centerName: '  ' });
  assert.equal(n.name, 'States'); assert.equal(n.date, ''); assert.equal(n.patternName, 'Mystery');
  assert.equal(n.patternFt, null); assert.equal(n.centerName, '');
  const d = P.normalize({ id: 'prep-d', date: '2026-12-12', patternFt: 42 });
  assert.equal(d.date, '2026-12-12'); assert.equal(d.patternFt, 42);
});

test('checklist persists custom items and does not resurrect dropped defaults', () => {
  const ev = P.blankPrep('prep-c');
  ev.checklist = ev.checklist.filter(x => x.id !== 'rosin');
  ev.checklist.push({ id: 'item-custom', label: 'Ball cup', done: true });
  const again = P.normalize(ev);
  assert.ok(!again.checklist.some(x => x.id === 'rosin'));
  assert.equal(again.checklist.find(x => x.id === 'item-custom').done, true);
});

test('centers and patterns come only from known data; a name without length is not fed to advise', () => {
  const evs = base().concat(mkEvent('center.created', 'ctr-test', { fields: { name: 'Test Lanes' } }, { ts: 1100 }));
  const Pr = project(evs);
  const cs = P.centersOf(Pr);
  assert.ok(cs.some(c => c.name === 'Test Lanes' && c.id === 'ctr-test'));
  assert.ok(!cs.some(c => /invent|unknown|assumed/i.test(c.name)));
  const pats = P.patternsOf([{ slug: 'kegel-example', name: 'Example Pattern', ft: 41, ratio: 4 }], Pr);
  assert.equal(pats.find(p => p.slug === 'kegel-example').ft, 41);
  const named = P.blankPrep('prep-p'); named.patternName = 'Something I heard';
  const resolved = P.resolvePattern(named, pats);
  assert.equal(resolved.name, 'Something I heard'); assert.equal(resolved.ft, null);
  assert.equal(P.advisePattern(resolved), null);
  const known = P.resolvePattern({ patternSlug: 'kegel-example', patternName: '', patternFt: null }, pats);
  assert.equal(known.ft, 41); assert.equal(known.name, 'Example Pattern');
  assert.deepEqual(P.advisePattern(known), { name: 'Example Pattern', ft: 41, ml: null, ratio: 4 });
});

test('suggested tournament bag uses advisor fill: 5 strike + spare from owned Ready balls', () => {
  const ev = P.blankPrep('prep-bag');
  const sug = P.suggestBag(P0, ev, []);
  assert.equal(sug.none, false);
  assert.equal(sug.slots.length, 5);
  assert.ok(sug.spare);
  assert.equal(sug.rows.length, 6);
  assert.equal(sug.rows.at(-1).role, 'spare');
  const a = A.advise(P0, { event: 'tournament', bring: 6 });
  assert.deepEqual(sug.slots.slice().sort(), a.slots.slice().sort());
  assert.equal(sug.spare, a.spare);
  const saved = P.applySuggestion(ev, sug);
  assert.deepEqual(saved.slots, sug.slots);
  assert.equal(saved.spare, sug.spare);
  const bag = P.displayBag(P0, saved, sug);
  assert.equal(bag.fromSaved, true);
  assert.ok(bag.rows.some(r => r.role === 'Spare'));
});

test('no Ready balls (all in Maintenance): a reason, not an invented bag', () => {
  const evs = base().concat(Object.keys(P0.owned).map((id, i) => mkEvent('ownedBall.edited', id, { fields: { status: 'proShop' } }, { ts: 9000 + i })));
  const sug = P.suggestBag(project(evs), P.blankPrep('prep-none'), []);
  assert.equal(sug.none, true);
  assert.match(sug.reason, /Ready/);
  assert.equal(sug.slots.length, 0);
});

test('recent form uses lastGames; empty log stays empty; scores are not invented', () => {
  const empty = P.formOf(P0);
  assert.equal(empty.none, true);
  assert.match(empty.text, /No finished games/);
  const sid = 'test-prep-sess', evs = base();
  evs.push(mkEvent('session.created', sid, { date: '2026-11-01' }, { ts: 2000 }));
  evs.push(mkEvent('game.logged', sid, { sessionId: sid, game: 1, score: 189, date: '2026-11-01' }, { ts: 2100 }));
  evs.push(mkEvent('game.logged', sid, { sessionId: sid, game: 2, score: 211, date: '2026-11-01' }, { ts: 2200 }));
  const form = P.formOf(project(evs));
  assert.equal(form.none, false);
  assert.equal(form.n, 2);
  assert.equal(form.avg, 200);
  assert.equal(form.high, 211);
  assert.equal(form.low, 189);
  assert.match(form.text, /200 average/);
});

test('pickActive prefers the next dated event; Rule 18 wording is the bag wording', () => {
  const a = P.normalize({ id: 'a', date: '2026-12-01', name: 'Past' });
  const b = P.normalize({ id: 'b', date: '2026-12-20', name: 'Soon' });
  const c = P.normalize({ id: 'c', date: '2026-12-30', name: 'Later' });
  assert.equal(P.pickActive([a, b, c], null, '2026-12-15').id, 'b');
  assert.equal(P.pickActive([a, b, c], 'c', '2026-12-15').id, 'c');
  assert.match(P.RULE18, /USBC Rule 18|dry towel is fine/);
  assert.ok(P.RULE18.startsWith('Sand, polish or clean'));
});

// v125 BA-26: picking a named Sport pattern from the library sets tonight's pattern for the advisor and the Strike line preset.
import { sportFields, matchPatterns, CLEAR_PATTERN } from '../../js/patdata.js';
import { presetFor } from '../../js/cc/model.js';
import { demandOf } from '../../js/cc/rank.js';
test('v125 Sport search: a named library pattern maps to session fields, the nearest Strike line preset and the advisor demand', async () => {
  const { readFileSync } = await import('node:fs');
  const idx = JSON.parse(readFileSync(new URL('../../data/patterns-index.json', import.meta.url), 'utf8'));
  const rows = idx.rows.map(([slug, name, series, ft, ratio, ml, src, len]) => ({ slug, name, series, ft, ratio, ml, src, len }));
  assert.equal(rows.length, 709);
  const hits = matchPatterns(rows, 'shark'); assert.ok(hits.length >= 2 && hits.every(p => /shark/i.test(p.name + ' ' + p.series)));
  assert.equal(matchPatterns(rows, 'shark', 2).length, 2);
  const shark = rows.find(p => p.slug === '2026-pba-shark'), f = sportFields(shark);
  assert.deepEqual(f, { pickId: null, patternOwn: false, patternSlug: '2026-pba-shark', patternName: '2026 PBA Shark', ft: 48, ml: 32.44, ratio: 2.5 });
  assert.equal(presetFor(f.ft), 'shark');   // Strike line: nearest preset by length
  // the session stores it; Tonight and the advisor read the same fields
  const P = project(seedEvents({ now: 1000 }).concat([mkEvent('session.created', 'night-sport', Object.assign({ kind: 'tonight', date: '2026-12-18' }, f), { ts: 2000 })]));
  const s = P.sessions['night-sport'], pat = { slug: s.patternSlug, name: s.patternName, ft: s.ft, ml: s.ml, ratio: s.ratio };
  assert.equal(pat.name, '2026 PBA Shark'); assert.equal(pat.ft, 48);
  const d = demandOf({ pattern: pat }); assert.equal(d.band, 'long'); assert.equal(d.assumed, false);
  const a = A.advise(P, { event: 'sport', pattern: pat }); assert.ok(!a.none && a.rows.length > 0);
  assert.ok(!/assumed/.test(a.change || ''), a.change);
  assert.equal(CLEAR_PATTERN.patternSlug, null); assert.equal(CLEAR_PATTERN.ft, null);
});
