// v108 P1-3: brand-aware Arsenal search (brand + model + core, every word must match) and Strongest sort with plastic spares last.
import test from 'node:test';
import assert from 'node:assert/strict';
import { shelves, sortBalls, matchesQuery } from '../../js/cc/armory.js';
import { catOf } from '../../js/cc/cats.js';
import { levelOf } from '../../js/cc/rank.js';
import { balls } from '../../js/data.js';

// The owner's sample arsenal (tests/data/fixtures/sample_arsenal.mjs), stored with the brand in the owned name.
const rows = [['own-rbb', 'rattler-big-bite', 'Radical Rattler Big Bite'], ['own-sn', 'super-nova', 'Storm Super Nova'], ['own-c4', 'ordnance-c4', '900 Global Ordnance C4'],
  ['own-hrp', 'hy-road-pearl', 'Storm Hy-Road Pearl'], ['own-dr', 'deadly-rattler', 'Radical Deadly Rattler'], ['own-ice', 'ice-storm', 'Storm Ice Storm'],
  ['own-gs', 'guru-supreme', 'Radical Guru Supreme'], ['own-man', 'custom-x', 'House ball']];
const P = { owned: Object.fromEntries(rows.map(([id, c, n]) => [id, { id, catalogId: c, name: n, status: 'inBag' }])) };
const sh = shelves(P, catOf), list = sh.bag.concat(sh.bench);
const find = q => list.filter(it => matchesQuery(it, q)).map(it => it.name).sort();

test('the tile name drops the brand, which is why the old name-only search missed Storm balls', () => {
  assert.equal(list.find(it => it.id === 'own-sn').name, 'Super Nova');
});
test('brand query: every Storm ball in the arsenal appears', () => assert.deepEqual(find('storm'), ['Hy-Road Pearl', 'Ice Storm', 'Super Nova']));
test('brand query is case-insensitive and partial', () => { assert.deepEqual(find('STORM'), find('storm')); assert.deepEqual(find('radi'), ['Deadly Rattler', 'Guru Supreme', 'Rattler Big Bite']); });
test('model-only query still matches', () => { assert.deepEqual(find('nova'), ['Super Nova']); assert.deepEqual(find('ice'), ['Ice Storm']); });
test('brand + model query matches across brand and model', () => {
  assert.deepEqual(find('storm nova'), ['Super Nova']); assert.deepEqual(find('radical rattler'), ['Deadly Rattler', 'Rattler Big Bite']);
});
test('punctuation-insensitive: "hy road" matches Hy-Road', () => assert.deepEqual(find('hy road'), ['Hy-Road Pearl']));
test('core name is searched too', () => assert.ok(find('ignition').includes('Super Nova')));
test('empty query keeps every ball; a nonsense query matches none', () => { assert.equal(find('').length, list.length); assert.equal(find('zzzz').length, 0); });
test('reference catalogue rows: brand and brand + model', () => {
  const storm = balls.filter(b => matchesQuery(b, 'storm')).map(b => b.brand);
  assert.ok(storm.length >= 3 && storm.every(x => x === 'Storm'));
  assert.deepEqual(balls.filter(b => matchesQuery(b, 'storm nova')).map(b => b.name), ['Super Nova']);
});

const opt = { level: it => levelOf(it.cat) };
test('Strongest to weakest: oil-tag level 5 down to 1, no data after, plastic spare last', () => {
  const order = sortBalls(list, 'strength', opt).map(it => it.name);
  assert.deepEqual(order, ['Guru Supreme', 'Super Nova', 'Rattler Big Bite', 'Ordnance C4', 'Deadly Rattler', 'House ball', 'Hy-Road Pearl', 'Ice Storm']);
  assert.equal(order[0] === 'Ice Storm', false);
});
test('Strongest: a plastic ball tagged for heavy oil still goes last', () => {
  const items = [{ name: 'Plastic heavy', cat: { cover: 'Polyester', oil: ['heavy'] } }, { name: 'Light pearl', cat: { cover: 'Pearl Reactive', oil: ['light'] } },
    { name: 'No data', cat: { cover: 'Solid Reactive', oil: [] } }];
  assert.deepEqual(sortBalls(items, 'strength', opt).map(x => x.name), ['Light pearl', 'No data', 'Plastic heavy']);
});
test('Strongest: a non-numeric level counts as no data (never NaN order)', () => {
  const items = [{ name: 'B', lvl: 'x' }, { name: 'A', lvl: 2 }, { name: 'C', lvl: NaN }, { name: 'D', lvl: 4 }];
  assert.deepEqual(sortBalls(items, 'strength', { level: x => x.lvl }).map(x => x.name).slice(0, 2), ['D', 'A']);
});
