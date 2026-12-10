// v113: Compare difference summary.
import test from 'node:test';
import assert from 'node:assert/strict';
import { balls, specOK, modelOK, coverKind } from '../../js/data.js';
import { analyze } from '../../js/engine.js';
import { CALL_LABEL } from '../../js/labels.js';
import { compareDiff } from '../../js/cc/pocketfit.js';
const deps = { specOK, modelOK, coverKind, callLabel: c => CALL_LABEL[c] };
const pick = (...ids) => ids.map(id => balls.find(b => b.id === id));
const resOf = ps => ps.map(b => modelOK(b) ? analyze(b) : null);

test('two different balls: summary lists RG, differential, cover, breakpoint, same-line entry and conditions', () => {
  const ps = pick('rattler-big-bite', 'super-nova'), d = compareDiff(ps, resOf(ps), deps);
  const labels = d.items.map(x => x.label);
  for (const l of ['RG', 'Differential', 'Cover', 'Same-line entry', 'Use when']) assert.ok(labels.includes(l), l);
  const rg = d.items.find(x => x.label === 'RG'); assert.deepEqual(rg.vals, ['2.48', '2.49']);
  const en = d.items.find(x => x.label === 'Same-line entry'); assert.match(en.vals[0], /^17\.5/); assert.match(en.vals[1], /^19\.1/);
  assert.deepEqual(d.notes, []); assert.equal(d.sameModel, null);
});
test('a ball with no verified specs is named plainly; its values stay empty', () => {
  const ps = pick('super-nova', 'hy-road-pearl'), d = compareDiff(ps, resOf(ps), deps);
  assert.deepEqual(d.notes, ["Hy-Road Pearl has no verified specs, so its line can't be drawn."]);
  for (const it of d.items) if (['RG', 'Differential', 'Breakpoint', 'Same-line entry'].includes(it.label)) assert.equal(it.vals[1], null, it.label);
});
test('two balls that model the same: says so', () => {
  const ps = pick('astrophysix', 'innovator'), d = compareDiff(ps, resOf(ps), deps);
  assert.match(d.sameModel || '', /AstroPhysiX and Innovator model the same on this line/);
});
