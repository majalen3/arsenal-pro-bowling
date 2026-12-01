// v89 Next-2-weeks phase (docs/DECISIONS.md 2026-12-01): install help, About your throw, P3 leftovers, i18n/units groundwork.
// No network. Engine, scoring and event-log zones are not touched.
import test from 'node:test'; import assert from 'node:assert/strict';
import fs from 'node:fs';
const mem = new Map();
globalThis.localStorage = { getItem: k => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k), clear: () => mem.clear(), key: i => [...mem.keys()][i] ?? null, get length() { return mem.size; } };
globalThis.location = globalThis.location || { hostname: 'localhost', host: 'localhost', origin: 'http://localhost', href: 'http://localhost/', search: '', hash: '', protocol: 'http:' };
globalThis.window = globalThis.window || globalThis; globalThis.addEventListener = globalThis.addEventListener || (() => {});
const PR = await import('../../js/cc/protect.js');
const H = await import('../../js/cc/hand.js');
const U = await import('../../js/cc/units.js');
const I = await import('../../js/i18n.js');
const { sentence } = await import('../../js/data/account.js');
const read = f => fs.readFileSync(new URL('../../' + f, import.meta.url), 'utf8');

test('n3 install help: platform-correct steps, the first-visit offline limit, hidden when installed or dismissed', () => {
  const ios = PR.installHelp({ ios: true });
  assert.equal(ios.platform, 'ios'); assert.match(ios.steps.join(' '), /Share/); assert.match(ios.steps.join(' '), /Add to Home Screen/);
  const and = PR.installHelp({ prompt: true }); assert.equal(and.platform, 'prompt'); assert.match(and.steps[0], /Tap Install/);
  const other = PR.installHelp({}); assert.equal(other.platform, 'menu'); assert.match(other.steps.join(' '), /browser menu/);
  for (const x of [ios, and, other]) assert.match(x.offline, /once with signal/);
  assert.equal(PR.installHelp({ ios: true, standalone: true }), null, 'already installed');
  assert.equal(PR.installHelp({ ios: true, dismissed: true }), null, 'one tap hides it for good');
});
test('n3: welcome shows the card, no third-party script, CSP unchanged', () => {
  const w = read('js/screens/welcome.js'), html = read('index.html');
  assert.match(w, /installCard\(\)/); assert.match(w, /installHelpDone:true/);
  assert.match(html, /script-src 'self';/); assert.doesNotMatch(w + read('js/cc/protect.js'), /https?:\/\/(?!localhost)/);
});
test('o11 About your throw: blank stays unknown, typed values are kept exactly, bad values are named', () => {
  const blank = H.throwPatch({ entered: {} }, { hand: null, speed: '', rev: '' });
  assert.deepEqual(blank.problems, []); assert.equal(blank.changed, false); assert.equal(blank.profile.speed, undefined);
  const r = H.throwPatch({ entered: {} }, { hand: 'left', speed: '15.5', rev: '262' });
  assert.equal(r.profile.hand, 'left'); assert.equal(r.profile.handSource, 'user-reported'); assert.equal(r.profile.speed, 15.5); assert.equal(r.profile.rev, 262);
  assert.deepEqual(r.profile.entered, { hand: true, speed: true, rev: true }); assert.equal(H.handOfProfile(r.profile), 'left');
  assert.match(H.throwPatch({}, { speed: 'fast' }).problems[0], /Ball speed is a number from 8 to 25 mph/);
  assert.match(H.throwPatch({}, { rev: '262.5' }).problems[0], /whole number from 100 to 600/);
  const old = H.throwPatch({ speed: 16, rev: 300 }, { hand: 'right' });
  assert.equal(old.profile.entered, undefined, 'a profile with no entered map is not relabelled as defaults');
});
test('o11 saveThrow writes the hand and marks the one-time hand question answered', () => {
  mem.clear(); H.saveThrow({ hand: 'right', speed: '', rev: '304' });
  const p = JSON.parse(localStorage.getItem('ap_profile')); assert.equal(p.hand, 'right'); assert.equal(p.rev, 304); assert.equal(p.speed, undefined);
  assert.equal(H.needsAsk(), false);
});
test('o10 leftovers: sentence-case server messages, plain email wording, plural, share fallback, account focus', () => {
  assert.equal(sentence('email or password is wrong'), 'Email or password is wrong.');
  assert.equal(sentence('password is wrong'), 'Password is wrong.');
  assert.equal(sentence('Too many tries. Wait a few minutes.'), 'Too many tries. Wait a few minutes.');
  assert.match(read('js/screens/account.js'), /That email address does not look right/);
  assert.match(read('js/screens/sessions.js'), /t\.strikes === 1 \? 'strike' : 'strikes'/);
  assert.match(read('js/screens/more.js'), /Copy this link to share it/);
  assert.match(read('js/screens/welcome.js'), /#\/me\?focus=account/); assert.match(read('js/screens/more.js'), /focus'\) === 'account'/);
  const html = read('index.html'); assert.doesNotMatch(html, /rel="icon" href="data:/); assert.ok(html.length < 8000, 'index.html no longer carries a ~46 KB inline favicon');
});
test('o10 no silent sign-outs: a lasting notice for a lost session and a deleted account', () => {
  const a = read('js/screens/account.js'), s = read('js/sync.js');
  assert.match(a, /NOTICE_KEY = 'ap_signout_notice'/); assert.match(a, /setNotice\('deleted'\)/); assert.match(s, /why: 'lost'/);
  assert.match(a, /alreadyInAccount\(r\.session\)/, 'no re-ask when the data is already in this account');
});
test('units: storage stays lb/ft; display converts; unknown stays unknown', () => {
  assert.equal(U.weight(15), '15 lb'); assert.equal(U.weight(15, 'metric'), '6.8 kg (15 lb)'); assert.equal(U.weight(null, 'metric'), null);
  assert.equal(U.distance(60), '60 ft'); assert.equal(U.distance(60, 'metric'), '18.3 m (60 ft)'); assert.equal(U.distance('', 'us'), null);
  assert.equal(U.systemOf('metric'), 'metric'); assert.equal(U.systemOf('anything'), 'us');
});
test('i18n: English table, placeholders, safe fallbacks', () => {
  assert.deepEqual(I.LOCALES, ['en']); assert.equal(I.setLocale('ko'), 'en', 'no Korean or Japanese yet');
  assert.equal(I.t('throw.badRev', { min: 100, max: 600 }), 'Rev rate is a whole number from 100 to 600 rpm.');
  assert.equal(I.t('no.such.key'), 'no.such.key');
  for (const [k, v] of Object.entries(I.STRINGS.en)) assert.ok(typeof v === 'string' && v.length, k);
});
