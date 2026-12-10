// v102 (roadmap P0-2): manual "Add by name" shared by the Welcome tour and #/add-ball. Name only is required; nothing is invented.
import test from 'node:test';
import assert from 'node:assert/strict';
import { manualEntry, manualOwnedData, selectionEvents } from '../../js/cc/ownership.js';
import { isManualOwned } from '../../js/cc/cats.js';

test('manualEntry: name required-ish (trimmed, collapsed spaces), brand optional, custom- id, no fields', () => {
  const e = manualEntry('  Mystery   ball  ');
  assert.match(e.id, /^custom-/); assert.equal(e.name, 'Mystery ball'); assert.equal(e.brand, ''); assert.deepEqual(e.fields, {}); assert.equal(e.src, 'manual');
  assert.equal(manualEntry('X', '  Acme ').brand, 'Acme');
});
test('manualOwnedData: same shape as the Welcome save, specs blank, marked unverified, weight only when given', () => {
  const e = manualEntry('Mystery ball'), d = manualOwnedData(e);
  assert.equal(d.catalogId, e.id); assert.equal(d.name, 'Mystery ball'); assert.equal(d.status, 'inBag'); assert.equal(d.weight, null);
  assert.equal(d.weightAssumed, undefined, 'no assumed weight');
  assert.deepEqual(d.spec.fields, {}); assert.equal(d.spec.cat.rg, null); assert.equal(d.spec.cat.diff, null);
  assert.equal(d.spec.cat.specStatus, 'unverified'); assert.equal(d.manual, true); assert.ok(isManualOwned(d));
  const w = manualOwnedData(manualEntry('Heavy', 'Acme'), { weight: 16 });
  assert.equal(w.weight, 16); assert.equal(w.name, 'Acme Heavy');
});
test('Welcome "Add by name" draft saves the same unverified mark; catalogue drafts are untouched', () => {
  const en = manualEntry('Fictional mystery ball'); en.markUnverified = true;
  const [ev] = selectionEvents([{ id: 'own-1', entry: en, name: 'Fictional mystery ball', weight: null }], 'b1');
  assert.equal(ev.data.spec.cat.specStatus, 'unverified'); assert.equal(ev.data.manual, true); assert.ok(isManualOwned(ev.data));
  const [cat] = selectionEvents([{ id: 'own-2', entry: { id: 'hy-road', brand: 'Storm', name: 'Hy-Road', fields: {} }, name: 'Storm Hy-Road', weight: null }], 'b1');
  assert.equal(cat.data.manual, undefined); assert.notEqual(cat.data.spec.cat.specStatus, 'unverified'); assert.equal(isManualOwned(cat.data), false);
});
