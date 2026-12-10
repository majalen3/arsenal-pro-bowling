// v107 Sprint 2 "Trust and coherence": one catalogue count and one brand count from the catalogue data (P1-2),
// and one true sync statement, defined once in js/data/privacy.js (P1-1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { catalogueCounts, catalog } from '../../js/cc/addball.js';
import { balls } from '../../js/data.js';
import { SPEC_ROWS } from '../../js/data/spec_catalog.js';
import { norm } from '../../js/data/match.js';
import { SYNC_LOCAL } from '../../js/cc/protect.js';

const root = new URL('../../', import.meta.url).pathname;
const read = p => readFileSync(join(root, p), 'utf8');
function jsFiles(dir = 'js', out = []) {
  for (const f of readdirSync(join(root, dir))) {
    const p = join(dir, f);
    if (statSync(join(root, p)).isDirectory()) { if (f !== 'vendor') jsFiles(p, out); } else if (p.endsWith('.js')) out.push(p);
  }
  return out;
}

test('catalogue counts come from the catalogue data (app rows + maker rows, deduped by brand + name)', () => {
  const seen = new Set(balls.map(b => norm(b.brand + ' ' + b.name)));
  const extra = SPEC_ROWS.filter(r => !seen.has(norm(r.brand + ' ' + r.name)));
  const c = catalogueCounts();
  assert.equal(c.models, catalog().length);
  assert.equal(c.models, balls.length + extra.length);
  assert.equal(c.brands, new Set(balls.map(b => b.brand).concat(extra.map(r => r.brand))).size);
  assert.equal(c.reference, balls.length);
  assert.ok(c.reference <= c.models, 'the reference set is a subset of the catalogue');
});

test('screens show catalogue counts only through catalogueCounts(); no hardcoded ball or brand counts', () => {
  const screens = ['js/screens/addball.js', 'js/screens/welcome.js', 'js/screens/arsenal.js'];
  for (const f of screens) assert.match(read(f), /catalogueCounts\(\)/, `${f} uses the shared count helper`);
  const hard = /\b\d+\s+(?:catalog(?:ue)?\s+(?:models|reference)|reference models|searchable catalog models|brands)\b|\bAll \d+\b(?! pins)/;
  const bad = [];
  for (const f of jsFiles().concat(['index.html'])) {
    read(f).split('\n').forEach((l, i) => { if (!/^\s*\/\//.test(l) && hard.test(l)) bad.push(`${f}:${i + 1}: ${l.trim().slice(0, 120)}`); });
  }
  assert.deepEqual(bad, [], 'hardcoded catalogue / brand counts');
  assert.doesNotMatch(read('js/screens/arsenal.js'), /'All \d+'/, 'Arsenal chip has no hardcoded count');
});

test('one sync statement: the false Log Book promise is gone and the shared phrase is used', () => {
  assert.equal(SYNC_LOCAL, 'Saved on this phone only. Server sync is paused.');
  const bad = [];
  for (const f of jsFiles()) {
    if (/other devices/i.test(read(f))) bad.push(f);
    if (/'Not synced yet'/.test(read(f))) bad.push(f + ' (Not synced yet)');
  }
  assert.deepEqual(bad, []);
  for (const f of ['js/screens/sessions.js', 'js/screens/more.js', 'js/screens/lane.js']) assert.match(read(f), /import \{ SYNC_LOCAL \} from '\.\.\/cc\/protect\.js'/, `${f} imports the shared sync statement`);
});
