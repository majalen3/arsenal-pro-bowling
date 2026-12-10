// v110: A-4 pwText null guard, A-5 stale Bowler Card banner.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pwText, pwPct } from '../../js/labels.js';
import { headline } from '../../js/cc/card.js';

test('pwText: null, undefined, NaN, empty and the strings "null"/"undefined"/"NaN" become an em dash', () => {
  for (const v of [null, undefined, NaN, '', 'null', 'undefined', 'NaN', Infinity]) assert.equal(pwText(v), '\u2014', String(v));
  assert.equal(pwText(0), '0'); assert.equal(pwText(17.5), '17.5'); assert.equal(pwText('3-6'), '3-6');
  assert.equal(pwText(null, 'not set'), 'not set');
});
test('pwPct: never "null%" or "NaN%"', () => {
  assert.equal(pwPct(null), '\u2014'); assert.equal(pwPct(NaN), '\u2014'); assert.equal(pwPct(42), '42%'); assert.equal(pwPct(0), '0%');
});
test('A-5: Bowler Card headline does not ask to score a game once games are logged', () => {
  assert.equal(headline({ empty: true, games: 0 }).k, 'empty');
  const practice = headline({ empty: false, games: 1, practiceGames: 1 });
  assert.equal(practice.k, 'logged'); assert.doesNotMatch(practice.text, /Score a game/);
  const league = headline({ empty: false, games: 2, practiceGames: 0 });
  assert.equal(league.k, 'logged'); assert.doesNotMatch(league.text, /Score a game/);
  assert.equal(headline({ empty: false, games: 0 }).k, 'thin');
});
