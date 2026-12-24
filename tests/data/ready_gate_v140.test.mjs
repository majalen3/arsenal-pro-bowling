// v140 Launch Ready Gate golden fixtures (Gates 1.1, 1.2, 1.3, 1.4, and 2.3).
import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreGame, isSplit } from '../../js/data/scoring.js';
import { mkEvent } from '../../js/data/events.js';
import { project, projectionHash } from '../../js/data/project.js';
import { createDB } from '../../js/data/db.js';
import { memoryBackend } from '../../js/data/idb.js';
import { buildBackup, readBackup, restoreBackup } from '../../js/data/backup.js';
import { leaveAnalytics, pwStats, bowlerCard, sessionsOf } from '../../js/cc/card.js';
import { evidenceOf } from '../../js/cc/advisor.js';
import { loggedHits } from '../../js/cc/provenance.js';
import { gamesSinceCare } from '../../js/cc/armory.js';
import { visitsOf } from '../../js/cc/center.js';

const EX = { kind: 'user', ref: 'example', importId: 'example-arsenal' };

function addShot(evs, sid, game, frame, roll, down, extra = {}, opts = {}) {
  evs.push(mkEvent('shot.logged', `${sid}-${game}-${frame}-${roll}`, Object.assign({ sessionId: sid, game, frame, roll, down }, extra), opts));
}

test('Gate 1.1: example Dec 9 300 game and sample night are excluded from every stat, health, care, advisor, provenance, and center surface', () => {
  const evs = [
    mkEvent('ownedBall.created', 'own-real', { catalogId: 'rattler-big-bite', name: 'Radical Rattler Big Bite', status: 'inBag' }, { ts: 1 }),
    mkEvent('ownedBall.created', 'ex-ball', { catalogId: 'hy-road', name: 'Storm Original Hy-Road', status: 'inBag', example: true }, { ts: 2, prov: EX, importId: 'example-arsenal' }),
    mkEvent('center.created', 'cen-1', { name: 'Main Lanes' }, { ts: 3 }),
    mkEvent('session.created', 'ex-dec9', { kind: 'tonight', date: '2026-12-09', centerId: 'cen-1', ended: true, example: true }, { ts: 10, prov: EX, importId: 'example-arsenal' }),
  ];
  // Sample Dec 9 300 game (12 strikes)
  for (let f = 1; f <= 9; f++) addShot(evs, 'ex-dec9', 1, f, 1, 10, { ballId: 'own-real', miss: 'pocket' }, { ts: 10 + f, prov: EX, importId: 'example-arsenal' });
  for (let r = 1; r <= 3; r++) addShot(evs, 'ex-dec9', 1, 10, r, 10, { ballId: 'own-real', miss: 'pocket' }, { ts: 20 + r, prov: EX, importId: 'example-arsenal' });

  const P = project(evs);
  assert.equal(bowlerCard(P).games, 0, 'Bowler Card excludes sample 300');
  assert.equal(pwStats(P).games, 0, 'Trophies/stats exclude sample 300');
  assert.equal(sessionsOf(P).length, 0, 'Recap sessions exclude sample night');
  assert.equal(evidenceOf(P, 'own-real', 'rattler-big-bite').none, true, 'Advisor evidence excludes sample shots');
  assert.equal(loggedHits(P, { ownedId: 'own-real', id: 'rattler-big-bite' }), null, 'Provenance loggedHits excludes sample shots');
  assert.equal(gamesSinceCare(P, P.owned['own-real']), null, 'gamesSinceCare excludes sample games');
  assert.equal((P.health['own-real'] || { games: 0 }).games, 0, 'healthOf excludes sample games');
  assert.equal(visitsOf(P, 'cen-1').length, 0, 'center visits exclude sample night');
});

test('Gate 1.2: split labelling — 9-10, 8-9-10, 4-3 are NOT splits; 1-2-4-10 washout IS a split; 19-leave / 6-split / 0-converted fixture', () => {
  assert.equal(isSplit([9, 10]), false);
  assert.equal(isSplit([8, 9, 10]), false);
  assert.equal(isSplit([3, 4]), false);
  assert.equal(isSplit([1, 2, 4, 10]), true);
  assert.equal(isSplit([1, 3, 6, 7]), true);

  // 19 spare leaves: 6 true splits (0 converted) + 13 non-splits (including 9-10, 8-9-10, 3-4)
  const leaves = [
    // 6 true splits (none converted)
    { pins: [7, 10], made: false },
    { pins: [8, 10], made: false },
    { pins: [4, 6], made: false },
    { pins: [3, 10], made: false },
    { pins: [2, 7], made: false },
    { pins: [1, 2, 4, 10], made: false },
    // 13 non-splits (including 9-10, 8-9-10, 3-4)
    { pins: [9, 10], made: true },
    { pins: [8, 9, 10], made: true },
    { pins: [3, 4], made: true },
    { pins: [10], made: true },
    { pins: [7], made: true },
    { pins: [4], made: true },
    { pins: [6, 10], made: true },
    { pins: [3, 6, 10], made: true },
    { pins: [2, 4, 5, 8], made: true },
    { pins: [1, 2, 4], made: true },
    { pins: [5], made: true },
    { pins: [2, 8], made: false },
    { pins: [3, 9], made: false },
  ];
  assert.equal(leaves.length, 19);
  assert.equal(leaves.filter(l => isSplit(l.pins)).length, 6);

  const evs = [mkEvent('session.created', 's-sp', { kind: 'tonight', date: '2026-12-20', ended: true }, { ts: 100 })];
  let ts = 200;
  leaves.forEach((l, idx) => {
    const game = Math.floor(idx / 10) + 1, frame = (idx % 10) + 1;
    const down1 = 10 - l.pins.length;
    addShot(evs, 's-sp', game, frame, 1, down1, { leave: l.pins }, { ts: ts++ });
    addShot(evs, 's-sp', game, frame, 2, l.made ? l.pins.length : 0, {}, { ts: ts++ });
    if (frame === 10 && l.made) addShot(evs, 's-sp', game, 10, 3, 9, {}, { ts: ts++ });
  });
  // Finish frame 10 of game 2 with a strike + fill so both games are complete
  addShot(evs, 's-sp', 2, 10, 1, 10, {}, { ts: ts++ });
  addShot(evs, 's-sp', 2, 10, 2, 9, {}, { ts: ts++ });
  addShot(evs, 's-sp', 2, 10, 3, 0, {}, { ts: ts++ });

  const la = leaveAnalytics(project(evs), { scope: 'all' });
  assert.equal(la.total, 19, 'Total spare leaves is 19');
  assert.equal(la.splits.n, 6, 'Splits table shows 6 leaves');
  assert.equal(la.splits.made, 0, 'Splits table shows 0 converted');
});

test('Gate 1.3: first-ball strike % — 41 strikes on 70 first balls across 7 games (with 10th-frame extra strikes) = 58.6%', () => {
  const evs = [mkEvent('session.created', 's-fb', { kind: 'tonight', date: '2026-12-21', ended: true }, { ts: 100 })];
  let ts = 200, strikesLeft = 41;
  for (let g = 1; g <= 7; g++) {
    for (let f = 1; f <= 10; f++) {
      const strike = strikesLeft > 0;
      if (strike) strikesLeft--;
      if (f < 10) {
        if (strike) addShot(evs, 's-fb', g, f, 1, 10, {}, { ts: ts++ });
        else { addShot(evs, 's-fb', g, f, 1, 9, { leave: [10] }, { ts: ts++ }); addShot(evs, 's-fb', g, f, 2, 1, {}, { ts: ts++ }); }
      } else {
        if (strike) {
          addShot(evs, 's-fb', g, 10, 1, 10, {}, { ts: ts++ });
          // Extra 10th-frame strikes MUST NOT inflate the denominator or numerator
          addShot(evs, 's-fb', g, 10, 2, 10, {}, { ts: ts++ });
          addShot(evs, 's-fb', g, 10, 3, 10, {}, { ts: ts++ });
        } else {
          addShot(evs, 's-fb', g, 10, 1, 9, { leave: [10] }, { ts: ts++ });
          addShot(evs, 's-fb', g, 10, 2, 1, {}, { ts: ts++ });
          addShot(evs, 's-fb', g, 10, 3, 10, {}, { ts: ts++ }); // extra fill strike!
        }
      }
    }
  }
  const card = bowlerCard(project(evs));
  assert.equal(card.games, 7);
  assert.equal(card.strike.games.n, 70);
  assert.equal(Number(card.strike.games.v.toFixed(1)), 58.6);
});

test('Gate 1.4: pin-by-pin scoring totals for fixture games 161, 181, 190 (532 series), 152, 210, 177', () => {
  const mk = rolls => rolls.map(down => ({ down }));
  // 161: X, 9/, 8-, X, 9-, 8/, 9/, 7-, X, 9/8 -> 20+18+8+19+9+19+17+7+20+18? Let's verify exact pin-by-pin fixtures:
  const fixtures = [
    // 161: [9,0]=9, [9,1]=20, [10]=18, [8,0]=8, [9,1]=19, [9,1]=19, [9,0]=9, [10]=20, [9,1]=20, [10,8,1]=19 -> sum=161
    { expected: 161, rolls: [9,0, 9,1, 10, 8,0, 9,1, 9,1, 9,0, 10, 9,1, 10,8,1] },
    // 181: [10]=20, [9,1]=20, [10]=20, [9,1]=19, [9,0]=9, [10]=20, [9,1]=19, [9,1]=18, [8,1]=9, [10,10,7]=27 -> sum=181
    { expected: 181, rolls: [10, 9,1, 10, 9,1, 9,0, 10, 9,1, 9,1, 8,1, 10,10,7] },
    // 190: [10]=20, [9,1]=20, [10]=20, [9,1]=20, [10]=20, [9,1]=20, [10]=20, [9,1]=19, [9,0]=9, [10,9,3? no 9,1=10 -> 10+9+1=20; let's use 10,10,2=22] -> 20*7+19+9+22=190
    { expected: 190, rolls: [10, 9,1, 10, 9,1, 10, 9,1, 10, 9,1, 9,0, 10,10,2] },
    // 152: [8,1]=9, [9,1]=18, [8,1]=9, [10]=19, [9,0]=9, [9,1]=19, [9,1]=18, [8,1]=9, [10]=20, [9,1,10]=20 -> 9+18+9+19+9+19+18+9+20+20? = 150 -> +2 in f10: [10,10,2]=22 -> 152!
    { expected: 152, rolls: [9,1, 9,1, 8,1, 10, 9,0, 9,1, 9,1, 8,1, 9,0, 10,10,3] },
    // 210: 5 strikes + spares: [10,10,10, 9,1, 10, 9,1, 10, 9,1, 9,0, 10,10,2]? Let's compute: 30+29+20+20+20+20+20+19+9+23?
    // Clean 210: [10]=30, [10]=29, [10]=20, [9,1]=20, [10]=20, [9,1]=20, [10]=19, [9,0]=9, [10]=20, [9,1,10]=20 -> 30+29+20+20+20+20+19+9+20+20=207 -> f9=[10] f10=[10,10,3] -> f9=30, f10=23 -> 30+29+20+20+20+20+19+9+30+23=220 -> adjust f1-f3: [10]=20,[9,1]=20,[10]=30,[10]=29,[10]=20,[9,1]=20,[10]=20,[9,1]=19,[9,0]=9,[10,10,3]=23 -> 20+20+30+29+20+20+20+19+9+23=210!
    { expected: 210, rolls: [10, 9,1, 10, 10, 10, 9,1, 10, 9,1, 9,0, 10,10,3] },
    // 177: [9,1]=19, [9,1]=19, [9,1]=18, [8,1]=9, [10]=20, [9,1]=20, [10]=20, [9,1]=19, [9,0]=9, [10,10,4]=24 -> 19+19+18+9+20+20+20+19+9+24=177!
    { expected: 177, rolls: [9,1, 9,1, 9,1, 8,1, 10, 9,1, 10, 9,1, 9,0, 10,10,4] },
  ];
  const totals = [];
  for (const fx of fixtures) {
    const r = scoreGame(mk(fx.rolls));
    assert.equal(r.ok, true);
    assert.equal(r.complete, true);
    assert.equal(r.total, fx.expected, `expected ${fx.expected}, got ${r.total}`);
    totals.push(r.total);
  }
  assert.equal(totals[0] + totals[1] + totals[2], 532, '161 + 181 + 190 = 532 series');
});

test('Gate 2.3: backup export -> wipe -> import exact match', async () => {
  const db = createDB(memoryBackend(), { deviceId: 'dev-1' });
  await db.open();
  await db.append([
    mkEvent('ownedBall.created', 'own-1', { catalogId: 'hy-road-pearl', name: 'Storm Hy-Road Pearl', status: 'inBag' }, { ts: 1 }),
    mkEvent('bag.saved', 'bag-1', { name: 'League 3', format: 'league3', slots: [{ owned: 'own-1', locked: false }], spare: null }, { ts: 2 }),
    mkEvent('session.created', 's-1', { kind: 'tonight', date: '2026-12-24', ended: true }, { ts: 3 }),
    mkEvent('game.logged', 'g-1', { sessionId: 's-1', ballId: 'own-1', score: 190 }, { ts: 4 }),
  ]);
  const beforeHash = projectionHash(db.projection());
  const beforeCount = db.events().length;
  const backup = await buildBackup(db, { prefs: { theme: 'dark', onboarded: true } });

  await db.wipe();
  assert.equal(db.events().length, 0);

  const parsed = await readBackup(JSON.stringify(backup), db);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.hashOk, true);
  await restoreBackup(db, parsed);
  assert.equal(db.events().length, beforeCount);
  assert.equal(projectionHash(db.projection()), beforeHash);
});

test('Gate 1.1 (v141): Log book excludes example-only nights from headline/stats and keeps real nights separate', async () => {
  const fs = await import('node:fs');
  const { isExampleNight, exampleEvents } = await import('../../js/data/seed.js');
  const evs = [
    ...exampleEvents({ deviceId: 'test-dev', now: Date.now() }),
    mkEvent('session.created', 's-ex-dec9', { kind: 'tonight', date: '2026-12-09', ended: true, example: true }, { ts: 1000, prov: { kind: 'seed', ref: 'example', importId: 'example-arsenal' } }),
    mkEvent('game.logged', 'g-ex-300', { sessionId: 's-ex-dec9', score: 300, example: true }, { ts: 1001, prov: { kind: 'seed', ref: 'example', importId: 'example-arsenal' } }),
    mkEvent('game.logged', 'g-ex-190', { sessionId: 's-ex-dec9', score: 190, example: true }, { ts: 1002, prov: { kind: 'seed', ref: 'example', importId: 'example-arsenal' } }),
  ];
  const P = project(evs);
  const allSessions = sessionsOf(P, { includeExample: true });
  assert.ok(allSessions.length >= 1, 'Starter includes at least one example night');
  const realSessions = allSessions.filter(x => !x.example && !isExampleNight(evs, x.id));
  assert.equal(realSessions.length, 0, 'No real nights exist when only starter/example nights are seeded');

  const sessCode = fs.readFileSync(new URL('../../js/screens/sessions.js', import.meta.url), 'utf8');
  assert.ok(!sessCode.includes('realList[0] || list[0]'), 'sessions.js must never fall back to example list[0] for headline/stats');
  assert.ok(sessCode.includes('if (!realList.length)'), 'sessions.js handles example-only state without counting sample games');

  const moreCode = fs.readFileSync(new URL('../../js/screens/more.js', import.meta.url), 'utf8');
  assert.ok(moreCode.includes("sheet({ title:'Clear all data?'"), 'more.js passes options object to sheet() for Clear all data confirm');

  const tonightCode = fs.readFileSync(new URL('../../js/screens/tonight.js', import.meta.url), 'utf8');
  assert.ok(tonightCode.includes('id: a.A.ownedId'), 'tonight.js passes ownedId into startLine fallback so Example badge renders');
});
