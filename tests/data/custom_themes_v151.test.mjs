import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const read = p => fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8');
const TEN = ['fun','girly','wraith','professional','casual','retro','golden','unicorn','athletic','space'];
test('v151 custom ten themes: picker, tokens, specific share-page motifs', () => {
  const main = read('js/main.js'), more = read('js/screens/more.js'), css = read('css/app.css'), cards = read('js/screens/cards.js');
  assert.match(main, /CUSTOM_THEMES = \['fun', 'girly', 'wraith', 'professional', 'casual', 'retro', 'golden', 'unicorn', 'athletic', 'space'\]/);
  for (const id of TEN) {
    assert.match(css, new RegExp(`\\[data-brand=${id}\\]\\[data-theme=dark\\]`), id + ' dark tokens');
    assert.match(css, new RegExp(`\\[data-brand=${id}\\]\\[data-theme=light\\]`), id + ' light tokens');
    assert.match(cards, new RegExp(`theme==='${id}'`), id + ' distinct motif');
    assert.match(more, new RegExp(`${id}:\\[`), id + ' picker label');
  }
  assert.match(more, /Adult themes/); assert.match(more, /Kid themes/);
  assert.match(more, /theme-preview/); assert.match(css, /\.theme-preview/);
  assert.match(more, /Girly','Actual pink/); assert.match(more, /Professional','Dark suit, teak, mahogany/);
  assert.match(more, /Retro','Art Deco Americana/); assert.match(more, /Golden Age','60s\/70s stars and stripes/);
  assert.match(cards, /drawThemeMotif\(c, theme\)/);
  assert.doesNotMatch(cards, /heartRate|activeCalories|steps/i, 'no health data in share cards');
  const session = read('js/screens/session.js'), nightdone = read('js/cc/nightdone.js');
  assert.match(session, /sessShareIt/); assert.match(session, /openSharePage\(P, id\)/);
  assert.match(nightdone, /Share it/);
  assert.match(cards, /Last Game/); assert.match(cards, /Lifetime/);
  assert.match(cards, /real logged games only/); assert.match(cards, /sharePreview/);
  assert.match(cards, /Share image/); assert.match(cards, /Share by text/);
});
