// IA P2 Learn tab (IA_PLAN §5): search on top, the Bowling Guide first, then Glossary, Oil patterns, How the lane model works,
// the Help "?" switch and Replay the welcome tour. v146: Help bubbles and the Bowling Guide are ON by default; the bowler can switch Help off here or with the top-bar "?".
import { h, segmented } from '../ui.js';
import { prefs, setPrefs } from '../store.js';
import { go } from '../router.js';
import * as HP from '../cc/help.js';
export function render() {
  const search = h('input', { type: 'search', class: 'search', id: 'lnSearch', placeholder: 'Search bowling words', 'aria-label': 'Search the Bowling Guide and Glossary', autocomplete: 'off', enterkeyhint: 'search' });
  const form = h('form', { class: 'list-tools', id: 'lnForm', role: 'search', onsubmit: e => { e.preventDefault(); const q = search.value.trim(); go('#/glossary' + (q ? '?q=' + encodeURIComponent(q) : '')); } }, search);
  const link = (id, href, title, note) => h('a', { class: 'btn ghost block ln-link', id, href }, title, note ? h('small', { class: 'muted', text: ' \u00b7 ' + note }) : null);
  const body = h('div', { class: 'stack' },
    h('div', { class: 'card', id: 'helpCard' }, h('h2', { class: 'card-title', id: 'learnTitle', text: 'Learn' }),
      h('div', { class: 'btn-grid' }, h('a', { class: 'btn primary', id: 'goGuide', href: '#/guide' }, 'Bowling Guide'), h('a', { class: 'btn ghost', id: 'goGlossary', href: '#/glossary' }, 'Glossary')),
      h('div', { class: 'fld', id: 'helpFld' }, h('span', { text: 'Help bubbles \u201c?\u201d' }), segmented('Help bubbles', [['off', 'Off'], ['on', 'On']], HP.helpOn(prefs()) ? 'on' : 'off', v => { setPrefs({ help: v === 'on' }); go(location.hash, { replace: true }); }, 'wide'),
        h('p', { class: 'small muted', text: 'Puts a \u201c?\u201d next to bowling words on every screen; tap it for a plain answer. Same switch as the \u201c?\u201d at the top. Never on the scoring pad.' }))),
    h('div', { class: 'card stack', id: 'lnMore' },
      link('lnPatterns', '#/learn/patterns', 'Oil patterns', 'the pattern library'),
      link('lnLane', '#/learn/lane-model', 'How the lane model works', 'what Strike line knows and doesn\u2019t'),
      link('replayTour', '#/welcome', 'Replay the welcome tour')));
  const el = h('section', { class: 'screen list-screen', id: 'learn' }, h('header', { class: 'appbar' }, h('h1', { class: 'title', text: 'Learn' })), form, body);
  return { el, title: 'Learn' };
}


// v119 (roadmap P2-4): the explanation page the Learn link promised (it used to open Strike line, #/lane). Claims are read
// from js/engine.js (simulatePath, OIL_LEN, analyze), js/cc/model.js (presetFor), js/cc/strikeline.js (pocket % sampling).
const SECTIONS = [
  ['What it uses', [
    'Ball specs: cover type (solid, pearl, hybrid, urethane), RG (how early it hooks), differential and an asymmetric core (how much it hooks). A ball with unverified specs, or a plastic cover, gets no model path.',
    'You: ball speed, rev rate, laydown and aim. Until you set them, speed is 16 mph and revs 250 rpm.',
    'Lane: one of six presets, the surface finish and an Oil \u00d7 multiplier (0.6\u20131.5).']],
  ['The six presets', [
    'Dry / burn 32 ft \u00b7 Cheetah 35 ft \u00b7 House 38 ft \u00b7 Sport 42 ft \u00b7 Scorpion 42 ft \u00b7 Shark 45 ft.',
    'A library pattern maps to the preset with the closest oil length. 2026 PBA Badger is 50 ft, so it maps to Shark (45 ft): a closest match, not the same pattern.']],
  ['What it assumes', [
    'The ball skids straight, then starts to hook partway down the lane, earlier for lower-RG balls, solid covers and duller finishes. Near the pins its sideways motion is damped a little, standing in for rolling out.',
    'Simple friction. House is dry outside (boards 1\u20137 and 32\u201339) and oily in the middle (16\u201323). Each other preset uses one friction level across the lane (Sport and Scorpion share one). The path does not follow a real oil graph, and the oil does not end at the preset\u2019s length.',
    'A strike is entry within 0.7 board of 17.5 at a 4\u20136\u00b0 angle, measured on the drawn lane, which is stretched sideways. Left-handers see the lane mirrored.',
    'The model can launch at most about 0.9 board off your laydown; past that it shifts the start and says so in Details.']],
  ['What it can\u2019t know', [
    'Lane topography: crowns, dips and slopes.',
    'Transition: oil carried down and pushed around during the night.',
    'Surface wear on your ball since it was last sanded or polished.',
    'Your axis: tilt, rotation and PAP are saved as notes, but the model does not read them.']],
  ['How confident to be', [
    'Use it to compare balls and lines, not to predict your next shot.',
    'Pocket % runs many shots with small random misses: assumed \u00b11.5 boards at the arrows (or your LaneTrax miss), \u00b11 at the laydown, \u00b10.5 mph and \u00b120 rpm. It counts how often the ball still reaches the pocket window.']],
  ['Where the numbers come from', [
    'Ball specs: manufacturer pages and spec sheets; estimates are marked \u201cest.\u201d',
    'Pattern library lengths: the Kegel Pattern Library via CarryDown. The six preset lengths are fixed in the app.',
    'Arrows miss: your imported LaneTrax report, otherwise the assumed value above.']],
];
export function renderModel() {
  const el = h('section', { class: 'screen list-screen', id: 'laneModel' },
    h('header', { class: 'appbar' }, h('h1', { class: 'title', text: 'How the lane model works' })),
    h('div', { class: 'stack' },
      h('p', { class: 'muted', text: 'Strike line draws a ball path with a simple physics model. Here is what goes in, what it assumes and where to be careful.' }),
      ...SECTIONS.map(([t, ps], i) => h('section', { class: 'card stack', id: 'lm' + i }, h('h2', { class: 'card-title', text: t }), ...ps.map(x => h('p', { text: x })))),
      h('div', { class: 'btn-grid' }, h('a', { class: 'btn primary', id: 'lmLane', href: '#/lane' }, 'Open Strike line'), h('a', { class: 'btn ghost', id: 'lmBack', href: '#/learn' }, 'Back to Learn'))));
  return { el, title: 'How the lane model works' };
}
