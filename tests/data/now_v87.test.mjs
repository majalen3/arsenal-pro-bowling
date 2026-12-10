// v87 Now-phase fixes plus v88 catalog colourway grouping and v89 predicted-vs-measured (docs/DECISIONS.md 2026-11-29). No network. Engine, scoring and event-log zones are not imported for mutation.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs';
import { selectionEvents } from '../../js/cc/ownership.js';
import { title } from '../../js/cc/armory.js';
import { sessionsOf } from '../../js/cc/card.js';
import { protectLabel } from '../../js/cc/protect.js';
import { optInBlockedByHand, optInDue, optInAsked, optInClearAsked, blank, BUILD } from '../../js/cc/feedback.js';
import { TAP_GUARD_MS, tapIgnoredMessage } from '../../js/cc/scoreui.js';
import { project } from '../../js/data/project.js';

const root = new URL('../../', import.meta.url);
const read = f => fs.readFileSync(new URL(f, root), 'utf8');

test('SW cache and build id are v105; Echo Stitch is precached; merge-after notes name #27 and #26', () => {
  const sw = read('sw.js');
  assert.match(sw, /const CACHE = 'arsenal-pro-v105'/);
  assert.match(sw, /icons\/echo-stitch\.svg/);
  assert.match(sw, /PR #27/);
  assert.match(sw, /PR #26/);
  assert.match(sw, /v86/);
  assert.equal(BUILD, 'v105');
  assert.equal(`arsenal-pro-${BUILD}`, /CACHE = '([^']+)'/.exec(sw)[1]);
});

test('manifest start_url and shortcuts match Bag / Arsenal / Strike line / Log book', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.start_url, './#/bag');
  const names = m.shortcuts.map(s => s.name);
  assert.deepEqual(names, ['Bag', 'Arsenal', 'Strike line', 'Log book']);
  assert.deepEqual(m.shortcuts.map(s => s.url), ['./#/bag', './#/arsenal', './#/lane', './#/results']);
});

test('onboarding saves a chosen weight and leaves unknown as null (labelled, not assumed 15)', () => {
  const entry = { id: 'ice-storm', brand: 'Storm', name: 'Ice Storm', fields: {}, source: null };
  const known = selectionEvents([{ id: 'own-a', entry, name: 'My Ice', weight: 14 }], 'onboard-test');
  assert.equal(known.length, 1); assert.equal(known[0].data.weight, 14);
  const P = project(known); assert.equal(P.owned['own-a'].weight, 14);
  const unk = selectionEvents([{ id: 'own-b', entry, name: 'Spare', weight: null }], 'onboard-test');
  assert.equal(unk[0].data.weight, null);
  const P2 = project(unk); assert.equal(P2.owned['own-b'].weight, null);
});

test('welcome review asks for weight and shows the Ball Key Echo mark; ball page can edit weight', () => {
  const wel = read('js/screens/welcome.js');
  assert.match(wel, /Ball weight/);
  assert.match(wel, /Weight unknown until you set it/);
  assert.match(wel, /brandMark/);
  const ball = read('js/screens/ball.js');
  assert.match(ball, /ownWeightFld/);
  assert.match(ball, /Weight unknown/);
  assert.match(ball, /fields:\{[^}]*weight:/);
});

test('Suggest a bag previews; Shake it up applies now', () => {
  const bag = read('js/screens/bag.js');
  assert.match(bag, /Suggest a bag/);
  assert.match(bag, /Preview first/);
  assert.match(bag, /Shake it up/);
  assert.match(bag, /Applies now/);
});

test('account, restore and import copy is plain language (no engineer-speak leftovers)', () => {
  const files = ['js/screens/account.js', 'js/screens/import.js', 'js/data/backup.js', 'js/cc/protect.js'];
  const txt = files.map(read).join('\n');
  for (const bad of ['event-only recovery', 'Nonempty legacy', 'Local storage only', 'Account export is a private archive', 'settings/nonempty mirrors']) {
    assert.equal(txt.includes(bad), false, bad);
  }
  assert.match(read('js/screens/import.js'), /not a full phone recovery/);
  assert.match(read('js/data/backup.js'), /not a full phone recovery/);
});

test('400 ms scoring tap guard still holds; ignored taps get a status message, nothing added to the pad', () => {
  assert.equal(TAP_GUARD_MS, 400);
  assert.equal(tapIgnoredMessage({}), 'Tap ignored. Wait a moment.');
  assert.match(tapIgnoredMessage({ busy: true }), /Still saving/);
  assert.match(tapIgnoredMessage({ done: true }), /already finished/);
  const src = read('js/screens/tonight.js');
  assert.match(src, /qlSaved/);
  assert.doesNotMatch(src, /id: 'qlTapGuard'/); // no new pad control
});

test('a 300 celebration is after the game only, dismissible, and locked to the quiet card', () => {
  const src = read('js/screens/tonight.js');
  assert.match(src, /Number\(st\.total\) === 300/);
  assert.match(src, /live\.done && !edit/);
  assert.match(src, /ql300Dismiss/);
  assert.match(src, /id: 'ql300'/);
  assert.doesNotMatch(src, /perfect=|perfectVariant|ql300Overlay|has-perfect-overlay/);
  // The pad branch must not reference the celebration.
  const pad = src.slice(src.indexOf("id: 'qlPad'"), src.indexOf("id: 'qlPad'") + 800);
  assert.doesNotMatch(pad, /ql300|perfectGame/);
  assert.doesNotMatch(read('js/screens/welcome.js'), /emblem=|wel-hero|wel-end/);
  assert.match(read('js/screens/welcome.js'), /id:'welIdent'/);
  // The brand filter keeps #welBrand; the wordmark must not reuse that id (foundation_smoke select_option).
  assert.equal([...read('js/screens/welcome.js').matchAll(/id:'welBrand'/g)].length, 1);
});

test('Tonight / Armory leftovers are gone from user-facing copy, shortcuts and headers', () => {
  assert.equal(title({ bowler: {} }).title, 'Arsenal');
  assert.equal(title({ bowler: { name: { v: 'Sam' } } }).title, 'Sam\u2019s Arsenal');
  assert.match(read('js/screens/addball.js'), /Against tonight\u2019s bag/);
  assert.doesNotMatch(read('js/screens/addball.js'), /Against \$\{bag\.name/);
  assert.match(read('js/screens/community.js'), /Oil & lanes/);
  assert.doesNotMatch(read('js/screens/tonight.js'), /}, 'Armory'/);
  assert.match(read('js/cc/ux.js'), /Arsenal: one/);
});

test('log-book source for scored games is Scored in PinWraith, and older Tonight labels still show as Scored', () => {
  const P = { sessions: { s1: { id: 's1', date: '2026-11-29', ended: true } }, games: [{ sessionId: 's1', game: 1, score: 180, complete: true, n: 12, balls: [] }], scores: [], aggregates: [], shots: [{ sessionId: 's1', game: 1, frame: 1, roll: 1, down: 10, ts: 1 }] };
  const s = sessionsOf(P)[0];
  assert.equal(s.source, 'Scored in PinWraith');
  assert.match(read('js/screens/sessions.js'), /Scored in PinWraith' \|\| x\.source === 'Scored on Tonight'/);
});

test('opt-in offer is blocked while the Which-hand card is up or still due on Strike line', () => {
  assert.equal(optInBlockedByHand({}), false);
  assert.equal(optInBlockedByHand({ hasAsk: true, hash: '#/bag' }), true);
  assert.equal(optInBlockedByHand({ needsAsk: true, hash: '#/lane' }), true);
  assert.equal(optInBlockedByHand({ needsAsk: true, hash: '#/bag' }), false);
  const s = blank();
  assert.equal(optInDue(s), true);
  optInAsked(s, 5); assert.equal(optInDue(s), false);
  optInClearAsked(s); assert.equal(optInDue(s), true);
  assert.match(read('js/feedback.js'), /optInBlockedByHand/);
  assert.match(read('js/screens/hand.js'), /flushOptIn/);
});

test('protect chip is plain language; signed-in is not Local storage only', () => {
  assert.equal(protectLabel({}), 'Saved on this phone only');
  assert.equal(protectLabel({ signedIn: true }), 'On this phone and in your account');
  assert.doesNotMatch(protectLabel({ signedIn: true }), /Local storage only/);
});

test('in-app chrome uses Echo Stitch at 28px; welcome uses the hero mark at 48px or larger', () => {
  assert.match(read('js/main.js'), /brandMark\(\{ size: 28, stitch: true/);
  assert.match(read('js/screens/welcome.js'), /brandMark\(\{ size: 48, decorative: true \}/);
  assert.match(read('js/ui.js'), /icons\/echo-stitch\.svg/);
  assert.ok(fs.existsSync(new URL('icons/echo-stitch.svg', root)));
});

test('J08 harness ignores aborted script requests during navigation', () => {
  const lib = read('tests/journeys/lib.py');
  assert.match(lib, /resource_type in \('media', 'image', 'script', 'stylesheet'\)/);
});
