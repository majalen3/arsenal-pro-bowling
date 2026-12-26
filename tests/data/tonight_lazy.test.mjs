// v101 (speed): Tonight's heavy modules load after the empty-state check (screens/tonight.js heavy()). A first visit must not fetch them,
// a returning visit must still warm every one of them (main.js lazyPreloads), and the lists must not drift from the real imports.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const read = f => readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const re = /(?:from\s*|import\s+)['"](\.{1,2}\/[^'"]+\.js)['"]/g, dyn = /import\(\s*['"](\.{1,2}\/[^'"]+\.js)['"]\s*\)/g;
const norm = p => { const o = []; for (const s of p.split('/')) { if (s === '..') o.pop(); else if (s !== '.') o.push(s); } return o.join('/'); };
const dir = f => f.split('/').slice(0, -1).join('/');
const closure = starts => { const seen = new Set(), q = [...starts]; while (q.length) { const f = q.pop(); if (seen.has(f)) continue; let s; try { s = read(f); } catch (e) { continue; } seen.add(f); for (const m of s.matchAll(re)) q.push(norm(dir(f) + '/' + m[1])); } return seen; };
const tonight = read('js/screens/tonight.js'), main = read('js/main.js');
const heavyBlock = tonight.slice(tonight.indexOf('const heavy = '), tonight.indexOf('heavyDone = true'));
const lazy = [...heavyBlock.matchAll(dyn)].map(m => norm('js/screens/' + m[1]));
const lazyPre = vm.runInNewContext('(' + main.match(/const lazyPreloads = Object\.assign\(Object\.create\(null\), (\{[\s\S]*?\})\);/)[1] + ')')['/tonight'];

test('tonight.js: the heavy modules are dynamic imports, not static ones', () => {
  const stat = closure(['js/screens/tonight.js']);
  const heavyOnly = ['js/cc/advisor.js', 'js/cc/card.js', 'js/cc/bagedit.js', 'js/cc/league.js', 'js/cc/center.js', 'js/cc/drill.js', 'js/screens/status.js', 'js/screens/gametotal.js', 'js/screens/hand.js', 'js/cc/fix.js', 'js/cc/ownpat.js', 'js/cc/nightdone.js', 'js/cc/bag.js', 'js/cc/status.js'];
  for (const f of heavyOnly) { assert.ok(lazy.includes(f), f + ' is imported by heavy()'); assert.ok(!stat.has(f), f + ' is not in the static closure of the Tonight screen'); }
});

test('main.js: every module heavy() loads, and what they import, is warmed for a returning visit (lazyPreloads or routePreloads)', () => {
  const routes = vm.runInNewContext('(' + main.match(/const routePreloads = (\{[\s\S]*?\n\});/)[1] + ')');
  const boot = vm.runInNewContext(main.match(/const BOOT_REST = (\[[^\]]*\])/)[1]);
  const have = new Set([...closure(['js/main.js']), ...closure(boot.map(b => 'js/' + b + '.js'))]);
  const need = [...closure(lazy)].filter(f => !have.has(f)).map(f => f.replace(/^js\//, '').replace(/\.js$/, ''));
  const warmed = new Set([...routes['/tonight'], ...lazyPre]);
  assert.deepEqual(need.filter(n => !warmed.has(n)), [], 'modules heavy() pulls in that no preload list names');
  assert.deepEqual([...lazyPre].filter(n => routes['/tonight'].includes(n)), [], 'lazyPreloads lists nothing the route already preloads');
});

test('tonight.js: draw() waits for heavy() when an arsenal appears on the empty page, and render() awaits it before the first full draw', () => {
  assert.match(tonight, /if \(!heavyDone\) \{ heavy\(\)\.then\(draw\); return; \}/);
  assert.match(tonight, /if \(Object\.keys\(proj\(\)\.owned\)\.length \|\| BOWL\) await heavy\(\);/);
  assert.ok(tonight.indexOf("id: 'noBag'") < tonight.indexOf('if (!heavyDone)'), 'the empty-state branch comes first and never needs the heavy modules');
});
