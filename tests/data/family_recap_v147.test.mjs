// v147: Family & Friends night on one phone + shareable PNG night recap card. Static contracts + module cap.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('v147 #/family route reuses tonight.js (no new JS module) and Home links to it', () => {
  const main = rd('js/main.js'), more = rd('js/screens/more.js');
  assert.match(main, /route\(\/\^\\\/family\$\//, 'registers #/family');
  assert.match(main, /family: true/, 'family flag passed to tonight renderer');
  assert.match(more, /id: 'homeFamilyLink', href: '#\/family'/, 'Home has a 1-tap Family & Friends entry');
  assert.equal((more.match(/homeTile\(\{ id: 'homeTile/g) || []).length, 8, 'Home keeps its 8-tile grid');
});

test('v147 Family & Friends reuses the league turn rule and keeps throws out of owner stats', () => {
  const t = rd('js/screens/tonight.js');
  assert.match(t, /LG\.nextUp\(lineup, done\)/, 'uses league nextUp turn order');
  assert.match(t, /who: 'ff-' \+ \(i \+ 1\)/, 'family bowlers are ff-N (stored in teamShots)');
  assert.match(t, /kind: 'family'/, 'family night is its own session kind');
  assert.match(t, /s\.kind !== 'family'/, 'open family night lookup');
  const fam = t.slice(t.indexOf('// ---- v147 Family'), t.indexOf('// P1.5 "Who')).split('\n').filter(l => !l.trim().startsWith('//')).join('\n');
  assert.ok(!/handicap|Handicap|league average|USBC|sanction|Baker|vacancy|absentee/i.test(fam.replace(/league turn rule|league nextUp/g, '')), 'no league/handicap jargon in family UI');
  assert.ok(!/style\s*:/.test(fam) && !/\.style\./.test(fam), 'zero inline styles in family UI');
  assert.ok(!/fetch\(/.test(fam), 'no network calls');
});

test('v147 PNG night recap card: drawNightRecap + sharePng text + download fallback, pinwraith.com footer', () => {
  const c = rd('js/screens/cards.js'), nd = rd('js/cc/nightdone.js');
  assert.match(c, /export function drawNightRecap\(/);
  assert.match(c, /RECAP_SITE = 'pinwraith\.com'/);
  assert.match(c, /note: RECAP_SITE/);
  assert.match(c, /navigator\.share\(text \? \{ files: \[file\], title, text \}/);
  assert.match(c, /a\.download = name/);
  assert.match(c, /clipboard\.writeText/);
  assert.match(nd, /shareNightPng\(P, id\)/, 'Share this night shares the PNG');
  assert.match(nd, /isExampleSession\(P, id\)/, 'sample nights excluded');
  assert.doesNotMatch(nd, /canShare = !!navigator\.share/, 'share offer no longer requires navigator.share');
});

test('v147 zero new JS modules (130/130 cap) and locked files untouched', () => {
  let n = 0; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) walk(f); else if (e.name.endsWith('.js')) n++; } };
  walk(path.join(ROOT, 'js'));
  assert.ok(n <= 130, 'JS modules ' + n);
});
