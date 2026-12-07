// v95: one user-facing name, "Strike line". Old door names must not return in UI strings.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const FORBIDDEN = [
  { re: /Find my strike line/i, name: 'Find my strike line' },
  { re: /See my strike line/i, name: 'See my strike line' },
  { re: /Put on (the )?(line|lane)\b/i, name: 'Put on line / Put on lane' },
  { re: /\bTargeting\b/, name: 'Targeting' },
];

const walk = (d, out = []) => {
  if (!fs.existsSync(d)) return out;
  for (const f of fs.readdirSync(d, { withFileTypes: true })) {
    const p = path.join(d, f.name);
    if (f.isDirectory()) walk(p, out);
    else if (f.name.endsWith('.js')) out.push(p);
  }
  return out;
};

// Linear scan for ' " ` strings. Skips // and /* comments and import/URL-like values.
function stringLiterals(src) {
  const out = [];
  let i = 0, n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '/' && src[i + 1] === '/') { i = src.indexOf('\n', i); if (i < 0) break; i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2); if (i < 0) break; i += 2; continue; }
    if (c === "'" || c === '"' || c === '`') {
      const q = c; i++;
      let s = '';
      while (i < n) {
        const d = src[i];
        if (d === '\\') { s += src[i + 1] === 'u' && /[0-9a-fA-F]{4}/.test(src.slice(i + 2, i + 6)) ? String.fromCharCode(parseInt(src.slice(i + 2, i + 6), 16)) : src[i + 1]; i += (src[i + 1] === 'u' && /[0-9a-fA-F]{4}/.test(src.slice(i + 2, i + 6)) ? 6 : 2); continue; }
        if (d === q) { i++; break; }
        s += d; i++;
      }
      if (!/^https?:|^#\/|^\.{0,2}\//.test(s) && !/\.(js|md|mjs|json)$/.test(s) && !s.includes('TEAM_PROMPT_TARGETING')) out.push(s);
      continue;
    }
    i++;
  }
  return out;
}

test('UI strings do not use Find my strike line, Put on line/lane, See my strike line, or Targeting', () => {
  const files = [
    ...walk(path.join(ROOT, 'js/screens')),
    path.join(ROOT, 'js/ui.js'),
    path.join(ROOT, 'js/labels.js'),
    path.join(ROOT, 'js/cc/aimbox.js'),
    path.join(ROOT, 'js/cc/advisor.js'),
    path.join(ROOT, 'js/cc/status.js'),
  ].filter(f => fs.existsSync(f));
  const hits = [];
  for (const f of files) {
    for (const s of stringLiterals(fs.readFileSync(f, 'utf8'))) {
      for (const { re, name } of FORBIDDEN) {
        if (re.test(s)) hits.push(`${path.relative(ROOT, f)}: "${name}" in ${JSON.stringify(s).slice(0, 140)}`);
      }
    }
  }
  const gloss = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/glossary.json'), 'utf8'));
  const trees = (gloss._meta && gloss._meta.trees) || [];
  const fields = trees.concat((gloss.terms || []).flatMap(t => [t.term, t.tree, t.glossary, t.bubble, t.short]));
  for (const s of fields) {
    if (!s) continue;
    const check = String(s).replace(/https?:\/\/\S+/g, '').replace(/docs\/TEAM_PROMPT_TARGETING\.md/g, '');
    for (const { re, name } of FORBIDDEN) {
      if (re.test(check)) hits.push(`data/glossary.json: "${name}" in ${JSON.stringify(s).slice(0, 140)}`);
    }
  }
  assert.deepEqual(hits, [], hits.join('\n'));
});

test('the found-line headline uses the required "Your strike line: stand …, aim …" form', () => {
  const src = fs.readFileSync(path.join(ROOT, 'js/screens/target.js'), 'utf8');
  assert.match(src, /Your strike line: stand \$\{w\.feet\}, aim \$\{fmtHalf\(w\.eye\)\}/);
  assert.match(src, /textContent = 'Re-check'/);
});
