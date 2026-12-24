// v139 Owner Brief C polish pass: golden checks for the six items.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = rel => fs.readFileSync(new URL('../../' + rel, import.meta.url), 'utf8');
const D = await import('../../js/cc/drillcard.js');

test('C1 PAP: glued mixed numbers render as fractions ("5 1/2", never "51/2")', () => {
  assert.equal(D.formatPapText('51/2 over'), '5 1/2 over');
  assert.equal(D.formatPapText('43/4 x 1/2 up'), '4 3/4 x 1/2 up');
  assert.equal(D.formatPapText('51/4 \u00d7 3/8 down'), '5 1/4 \u00d7 3/8 down');
  assert.equal(D.formatPapText('51/8 over 1/4 down'), '5 1/8 over 1/4 down');
  assert.equal(D.formatPapText('4 3/4 x 1/2 up'), '4 3/4 x 1/2 up');
  assert.equal(D.formatPapText('41/64'), '41/64');   // a proper fraction stays as written
  assert.equal(D.formatPapText(''), '');
  assert.deepEqual([D.parseFrac('51/2').v, D.parseFrac('51/2').txt], [5.5, '5 1/2']);
  assert.equal(D.parseFrac('51/8').v, 5.125);
  assert.equal(D.papFromText('51/2 x 1/2 up').over, 5.5);
  for (const f of ['js/screens/more.js', 'js/screens/card.js', 'js/screens/drillscan.js', 'js/cc/export.js', 'js/screens/welcome.js']) assert.match(read(f), /formatPapText/, f);
});

test('C2 grammar: a count of 1 never takes a plural noun', () => {
  const lb = read('js/screens/sessions.js');
  assert.match(lb, /one \? 'game' : 'games'/);
  assert.match(lb, /\$\{g\} tonight/);
  assert.doesNotMatch(read('js/screens/more.js'), /length\} balls, \$\{P\.games\.length\} games/);
  assert.match(read('js/screens/more.js'), /PL\((?:P\.games\.length|realGames), 'game'\)/);
  assert.match(read('js/screens/ball.js'), /rec\.games === 1 \? '' : 's'\} logged/);
  assert.match(read('js/screens/bag.js'), /hl\.games === 1 \? '' : 's'\} logged/);
  assert.match(read('js/screens/tonight.js'), /pl\.rows\.length === 1 \? '' : 's'/);
  assert.match(read('js/screens/team.js'), /data\.nights === 1 \? '' : 's'\} in 90 days/);
  assert.match(read('js/screens/export.js'), /r\.games === 1 \? ' game' : ' games'/);
  assert.match(read('js/cc/advisor.js'), /ev\.games === 1 \? '' : 's'\}\)/);
});

test('C3 handedness: asked once in Welcome setup, never preselected, never silently stored as right', () => {
  const w = read('js/screens/welcome.js');
  assert.match(w, /id:'welHand'/);
  assert.match(w, /segmented\('Bowling hand', \[\['right', 'Right-handed'\], \['left', 'Left-handed'\]\], handNow/);
  assert.match(w, /handAsked:true/);
  assert.doesNotMatch(w, /hand:\s*'right'/);
  const H = read('js/cc/hand.js');
  assert.match(H, /needsAsk = \(p = profile\(\), pr = prefs\(\)\) => !handOfProfile\(p\) && !pr\.handAsked/);
});

test('C4 strike line: Targeting explains when the saved line differs from the model recommendation', () => {
  const t = read('js/screens/target.js');
  assert.match(t, /id: 'tgFindLine', text: `Your strike line: stand \$\{w\.feet\}, aim \$\{fmtHalf\(w\.eye\)\}`/);   // headline format unchanged
  assert.match(t, /id: 'tgKeptNote'/);
  assert.match(t, /Your saved line is stand \$\{ks\}, aim \$\{ka\}/);
  assert.match(t, /if \(!st0 \|\| !st0\.kept\) return null;/);
});

test('C5 empty headings: "Use when" / "Leave in the bag" are not drawn without a body', () => {
  const b = read('js/screens/ball.js');
  assert.match(b, /hasText\(b\.when\) \? h\('div', \{ class:'use-when/);
  assert.match(b, /hasText\(b\.whenNot\) \? h\('div', \{ class:'leave-bag/);
  assert.match(read('js/screens/compare.js'), /\['Use when', 'Leave in bag'\]\.includes\(k\) && vals\.every/);
});

test('C6 phone layout: toasts dock at the top with reserved room; Welcome footer does not stick over content', () => {
  const css = read('css/app.css');
  assert.match(css, /body\.toast-open\{padding-top:var\(--toast-h, ?64px\)\}/);
  assert.match(css, /@media \(max-width:899px\)\{#welcomeSearch \.wel-foot\{position:static\}\}/);
  assert.match(read('js/ui.js'), /reserveToastRoom\(host\)/);
});
