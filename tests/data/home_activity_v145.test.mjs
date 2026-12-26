import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '../..');
const rd = p => fs.readFileSync(path.join(ROOT, p), 'utf8');

test('v145 Home Screen & Activity routes and zero new JS modules (130/130 cap)', () => {
  const main = rd('js/main.js');
  const router = rd('js/router.js');
  const more = rd('js/screens/more.js');
  const tonight = rd('js/screens/tonight.js');
  const sw = rd('sw.js');
  const fb = rd('js/cc/feedback.js');

  assert.match(main, /route\(\/\^\\\/home\$\//, 'registers #/home route');
  assert.match(main, /route\(\/\^\\\/activity\$\//, 'registers #/activity route');
  assert.match(main, /id:'homeBtn', href:'#\/home'/, 'brand mark links back to #/home');
  assert.match(router, /\|\| '\/home'/, 'no-hash default opens /home');

  assert.match(more, /export function renderHome\(/, 'exports renderHome');
  assert.match(more, /export function renderActivity\(/, 'exports renderActivity');
  assert.match(more, /homeTileBowl/, 'Home has Bowl / Bag tile');
  assert.match(more, /homeTileArsenal/, 'Home has Arsenal tile');
  assert.match(more, /homeTileLane/, 'Home has Strike Line tile');
  assert.match(more, /homeTileLog/, 'Home has Log Book tile');
  assert.match(more, /homeTileActivity/, 'Home has Activity & Health tile');
  assert.match(more, /homeTileCard/, 'Home has Bowler Card tile');
  assert.match(more, /homeThemeBtn/, 'Home has 1-tap Wraith/Light toggle');

  // Sample data exclusion
  assert.match(more, /isExampleOwned/, 'excludes sample owned balls');
  assert.match(more, /isExampleSession/, 'excludes sample sessions');

  // Activity & Health contracts
  assert.match(more, /What a session tracks/, 'plain-language breakdown of what a session tracks');
  assert.match(more, /WK\.isHealthBridgeAvailable/, 'checks iOS Apple Health bridge');
  assert.match(more, /WK\.requestHealthPermissions/, 'requests Apple Health permissions');
  assert.match(more, /WK\.isFitnessOn/, 'respects FITNESS_ENABLED / fitness toggle');
  assert.match(more, /actWarmupBtn/, 'has 1-tap warm-up button');
  assert.match(more, /SORE_SPOTS/, 'has sore-spot check chips');

  // Session screen Activity button
  assert.match(tonight, /id: 'tnActivityBtn', href: '#\/activity'/, 'Bowl screen has 1-tap Activity button');

  // Zero inline styles in new renderHome / renderActivity block
  const v145Block = more.slice(more.indexOf('// ---- v145:'));
  assert.ok(!/style\s*:/.test(v145Block) && !/\.style\./.test(v145Block), 'zero inline styles in Home/Activity');

  // Version & SW cache sync
  const build = fb.match(/export const BUILD = '([^']+)'/)?.[1];
  const cache = sw.match(/const CACHE = '([^']+)'/)?.[1];
  assert.equal(cache, 'arsenal-pro-' + build, 'sw.js CACHE matches BUILD');

  // JS module count stays <= 130
  let jsCount = 0;
  const walk = dir => {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (ent.name.endsWith('.js')) jsCount++;
    }
  };
  walk(path.join(ROOT, 'js'));
  assert.ok(jsCount <= 130, `JS module count ${jsCount} must stay <= 130`);
});
