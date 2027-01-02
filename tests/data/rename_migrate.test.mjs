// v84 rename: the product name is PinWraith, but existing installs must keep their data.
// Cache prefix, IndexedDB name, localStorage keys and the backup format id stay arsenal-pro / ap_*.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { buildBackup, readBackup, LEGACY_BACKUP_NAME, backupName } from '../../js/data/backup.js';
import { BUILD } from '../../js/cc/feedback.js';

const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');
const sw = read('sw.js');
const idb = read('js/data/idb.js');
const backupSrc = read('js/data/backup.js');
const boot = read('js/theme-boot.js');
const rec = read('js/data/local_recovery.js');

test('SW cache is arsenal-pro- + BUILD and activate still cleans the arsenal-pro- prefix', () => {
  assert.equal(/const CACHE = '([^']+)'/.exec(sw)[1], 'arsenal-pro-' + BUILD);
  assert.match(sw, /k\.startsWith\('arsenal-pro-'\) && k !== CACHE/);
  assert.doesNotMatch(sw, /pinwraith-v\d+/);
});

test('IndexedDB name, localStorage prefixes and backup app id are unchanged; v87 backup filename is pinwraith-backup-<local date>', () => {
  assert.match(idb, /export async function idbBackend\(name = 'arsenal-pro'/);
  assert.match(idb, /prefix = 'ap_v1_'/);
  assert.equal(LEGACY_BACKUP_NAME, 'arsenal-pro-backup-v1.json'); assert.match(backupName(Date.UTC(2026, 10, 28, 12)), /^pinwraith-backup-2026-11-28\.json$/);
  assert.match(backupSrc, /app: 'arsenal-pro'/);
  assert.match(boot, /localStorage\.getItem\('ap_prefs'\)/);
});

const emptyDb = {
  deviceId: 'd-v83-phone',
  events: () => [],
  projection: () => ({ imports: {} }),
  meta: {},
  has: () => false,
};

test('a v83 backup (app: arsenal-pro, no brand in prefs) still reads, and new backups still write that id', async () => {
  const built = await buildBackup(emptyDb, { prefs: { theme: 'dark', onboarded: true }, now: 0 });
  assert.equal(built.app, 'arsenal-pro');
  assert.equal(built.format, 'backup');
  const v83 = { ...built, prefs: { theme: 'dark', onboarded: true } }; // shape an existing phone would export
  const got = await readBackup(JSON.stringify(v83), emptyDb);
  assert.equal(got.ok, true);
  assert.equal(got.backup.app, 'arsenal-pro');
  assert.equal(got.hashOk, true);
  const rejected = await readBackup(JSON.stringify({ ...built, app: 'not-this-app' }), emptyDb);
  assert.equal(rejected.ok, false);
  assert.match(rejected.error, /PinWraith/);
});

test('theme-boot and recovery: missing brand -> wraith; explicit pine still allowed', () => {
  assert.match(boot, /DEFAULT_BRAND = 'wraith'/);
  assert.match(boot, /'fun', 'girly', 'wraith', 'professional', 'casual', 'retro', 'golden', 'unicorn', 'athletic', 'space', 'pine', 'maple', 'night', 'heritage'/);
  assert.match(rec, /brand:x=>\['fun','girly','wraith','professional','casual','retro','golden','unicorn','athletic','space','pine','maple','night','heritage'\]\.includes\(x\)/);
});

const ui = read('js/ui.js');
test('product name, tagline and short line are constants; the emblem is one SVG plus a small-size cut', () => {
  assert.match(ui, /export const APP_NAME = 'PinWraith'/);
  assert.match(ui, /export const SLOGAN = 'Predicted approaches\. Known breakpoints\.'/);
  assert.match(ui, /export const SHORT_LINE = 'No Frames Unfinished\.'/);
  assert.match(read('tools/brand/make_icons.py'), /export const APP_NAME/);
  assert.match(read('tools/brand/make_icons.py'), /tools\/brand\/mark\.svg/);
  assert.match(read('tools/brand/make_icons.py'), /mark-small\.svg/);
  assert.match(read('tools/brand/mark.svg'), /LOCKED EMBLEM: Ball Key Echo/);
  assert.match(read('tools/brand/mark-small.svg'), /Echo Stitch/);
  assert.match(read('js/screens/more.js'), /SLOGAN \? h\('/);
});
