// v95: iOS must not pinch-lock or double-tap-zoom, and must not auto-zoom on focus.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');

test('viewport allows pinch-zoom: no user-scalable=no or maximum-scale=1', () => {
  const html = read('index.html');
  const m = /<meta\s+name="viewport"\s+content="([^"]+)"/i.exec(html);
  assert.ok(m, 'viewport meta is present');
  const c = m[1].toLowerCase().replace(/\s+/g, '');
  assert.equal(/user-scalable=no|user-scalable=0/.test(c), false, `viewport must not disable pinch-zoom (${m[1]})`);
  assert.equal(/maximum-scale=1(?:\.0+)?(?:[,"]|$)/.test(c), false, `viewport must not set maximum-scale=1 (${m[1]})`);
  assert.match(c, /width=device-width/);
  assert.match(c, /initial-scale=1/);
});

test('touch-action: manipulation is set on html, body, buttons, chips, the pin pad and steppers', () => {
  const css = read('css/app.css').replace(/\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\//g, ' ');
  const has = (sel, prop = 'touch-action:manipulation') => {
    // A rule whose selector list includes sel (as a whole compound) and whose body has the prop.
    const re = /([^{}]+)\{([^{}]+)\}/g;
    for (const m of css.matchAll(re)) {
      const sels = m[1].split(',').map(s => s.trim()).filter(Boolean);
      if (sels.includes(sel) && m[2].replace(/\s+/g, '').includes(prop.replace(/\s+/g, ''))) return true;
    }
    return false;
  };
  for (const sel of ['html', 'body', 'button', '.btn', '.chip', '.seg-opt', '.tg-btn', '.ql-pad button', '.miss-btn']) {
    assert.ok(has(sel), `${sel} must set touch-action: manipulation`);
  }
  // Drag on the lane model stays none (more restrictive than manipulation; still no double-tap zoom).
  assert.ok(has('.lane-canvas', 'touch-action:none'), 'lane canvas keeps touch-action: none');
});

test('input, select and textarea are at least 16px so iOS Safari does not zoom on focus', () => {
  const css = read('css/app.css');
  const re = /(?:^|,)\s*(?:input|select|textarea)\s*(?:,\s*(?:input|select|textarea)\s*)*\{([^{}]+)\}/gm;
  const blocks = [...css.matchAll(re)].map(m => m[1].replace(/\s+/g, ''));
  assert.ok(blocks.length, 'input/select/textarea rules exist');
  const ok = blocks.some(b => /font-size:max\((?:1rem,16px|16px,1rem)\)/.test(b) || /font-size:16px/.test(b) || /font-size:max\(var\(--fs-md\),16px\)/.test(b));
  assert.ok(ok, 'a shared input/select/textarea rule must set font-size to at least 16px (max(1rem, 16px) or 16px)');
});
