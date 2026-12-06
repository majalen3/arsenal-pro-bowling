// League-night series export and adjustment notes (v92). Pure core; no DOM. Synthetic sessions are TEST DATA.
import test from 'node:test';
import assert from 'node:assert/strict';
import { seedEvents } from './fixtures/sample_arsenal.mjs';
import { project } from '../../js/data/project.js';
import { mkEvent } from '../../js/data/events.js';
import { toCSV } from '../../js/data/csv.js';
import * as NS from '../../js/cc/nightsheet.js';

const base = () => seedEvents({ now: 1000 });
function strikes(sid, game, k = 10, { ts = 5000, ball = 'own-rattler-big-bite' } = {}) {
  const out = []; let t = ts;
  for (let f = 1; f <= 10; f++) {
    out.push(mkEvent('shot.logged', sid, { sessionId: sid, game, frame: f, roll: 1, down: 10, leave: [], ballId: ball }, { ts: t++ }));
    if (f === 10) {
      out.push(mkEvent('shot.logged', sid, { sessionId: sid, game, frame: 10, roll: 2, down: 10, leave: [], ballId: ball }, { ts: t++ }));
      out.push(mkEvent('shot.logged', sid, { sessionId: sid, game, frame: 10, roll: 3, down: 10, leave: [], ballId: ball }, { ts: t++ }));
    }
  }
  void k; return out;
}

test('seriesOf: date, center if known, scores, frames, balls, series and average; blanks stay blank', () => {
  const sid = 'test-series-a';
  const ev = base();
  ev.push(mkEvent('center.created', 'ctr-test', { fields: { name: 'Test Lanes' } }, { ts: 1100 }));
  ev.push(mkEvent('session.created', sid, { kind: 'tonight', date: '2026-12-05', event: 'league', centerId: 'ctr-test' }, { ts: 2000 }));
  ev.push(...strikes(sid, 1, 10, { ts: 5000 }));
  ev.push(mkEvent('game.logged', sid, { sessionId: sid, game: 2, score: 189, date: '2026-12-05' }, { ts: 8000 }));
  const P = project(ev);
  const sh = NS.seriesOf(P, sid, { nameOf: () => 'Rattler Big Bite' });
  assert.equal(sh.date, '2026-12-05');
  assert.equal(sh.center, 'Test Lanes');
  assert.equal(sh.event, 'league');
  assert.equal(sh.games[0].score, 300);
  assert.equal(sh.games[0].complete, true);
  assert.match(sh.games[0].frames, /X/);
  assert.deepEqual(sh.games[0].balls, ['Rattler Big Bite']);
  assert.equal(sh.games[1].score, 189);
  assert.equal(sh.games[1].frames, ''); // logged score has no frames
  assert.equal(sh.series, 489);
  assert.equal(sh.average, 245);
  assert.equal(sh.handicap, null); // no league average set
  assert.equal(NS.seriesOf(project(base().concat(mkEvent('session.created', 'test-missing', { kind: 'tonight' }, { ts: 2000 }))), 'test-missing'), null);
  const ev2 = base();
  ev2.push(mkEvent('session.created', 'test-series-b', { kind: 'tonight' }, { ts: 2000 }));
  ev2.push(mkEvent('game.logged', 'test-series-b', { sessionId: 'test-series-b', game: 1, score: 150 }, { ts: 2100 }));
  const blank = NS.seriesOf(project(ev2), 'test-series-b');
  assert.equal(blank.date, '');
  assert.equal(blank.center, '');
  assert.equal(blank.series, 150);
  assert.equal(blank.average, 150);
  assert.equal(blank.handicap, null);
});

test('handicap is included only on a league night when an average is set; never invented', () => {
  const sid = 'test-series-h';
  const ev = base();
  ev.push(mkEvent('session.created', sid, { kind: 'tonight', date: '2026-12-05', event: 'league' }, { ts: 2000 }));
  ev.push(mkEvent('game.logged', sid, { sessionId: sid, game: 1, score: 189 }, { ts: 2100 }));
  ev.push(mkEvent('game.logged', sid, { sessionId: sid, game: 2, score: 211 }, { ts: 2200 }));
  const P = project(ev);
  const sh = NS.seriesOf(P, sid, { leagueCfg: { myAvg: 200, basis: 220, pct: 90 } });
  assert.equal(sh.series, 400);
  assert.equal(sh.average, 200);
  assert.equal(sh.handicap, 18); // trunc((220-200)*90/100)
  assert.equal(sh.handicapSeries, 436);
  const none = NS.seriesOf(P, sid, { leagueCfg: {} });
  assert.equal(none.handicap, null);
  assert.equal(none.handicapSeries, null);
});

test('CSV reuses toCSV (formula guard) and includes notes; missing fields stay empty', () => {
  NS.saveNotes([]);
  const sid = 'test-series-c';
  const ev = base();
  ev.push(mkEvent('session.created', sid, { kind: 'tonight', date: '2026-12-05' }, { ts: 2000 }));
  ev.push(mkEvent('game.logged', sid, { sessionId: sid, game: 1, score: 200 }, { ts: 2100 }));
  const P = project(ev);
  NS.upsertNote([], { id: 'adj-test', sessionId: sid, game: 1, frame: 3, text: '=2 left with feet', ts: 1 });
  const sh = NS.seriesOf(P, sid);
  const rows = NS.seriesRows(sh);
  assert.deepEqual(rows[0], NS.SERIES_CSV_HEAD);
  assert.equal(rows[1][0], '2026-12-05');
  assert.equal(rows[1][1], ''); // no center
  assert.equal(rows[1][2], 1);
  assert.equal(rows[1][3], 200);
  assert.equal(rows[1][7], 200); // series on last game row
  assert.equal(rows[1][8], 200);
  const csv = NS.seriesCSV(sh);
  assert.equal(csv, toCSV(rows));
  assert.match(csv, /'=2 left with feet/); // formula guard
  assert.match(csv, /Game 1, frame 3/);
  const html = NS.printHTML(sh, { title: 'PinWraith' });
  assert.match(html, /2026-12-05/);
  assert.match(html, /Series 200/);
  assert.match(html, /2 left with feet/);
  assert.doesNotMatch(html, /<script/);
});

test('adjustment notes: normalize, persist under ap_adjnotes, optional game/frame, empty text dropped', () => {
  NS.saveNotes([]);
  assert.equal(NS.loadNotes().length, 0);
  assert.equal(NS.normalizeNote({ sessionId: 's', text: '   ' }), null);
  assert.equal(NS.normalizeNote({ text: 'hi' }), null);
  const list = NS.upsertNote([], { sessionId: 's1', text: '  2 left with feet  ', game: 2, frame: 4, ts: 9 });
  assert.equal(list.length, 1);
  assert.equal(list[0].text, '2 left with feet');
  assert.equal(list[0].game, 2);
  assert.equal(list[0].frame, 4);
  assert.equal(NS.noteLabel(list[0]), 'Game 2, frame 4');
  assert.equal(NS.notesFor('s1').length, 1);
  assert.equal(NS.notesFor('other').length, 0);
  NS.dropNote(NS.loadNotes(), list[0].id);
  assert.equal(NS.loadNotes().length, 0);
  const long = 'x'.repeat(400);
  const n = NS.normalizeNote({ sessionId: 's', text: long });
  assert.equal(n.text.length, NS.TEXT_MAX);
});
