// PRODUCT_SPINE: the "Night saved" card shown after End night. End night now lands in the Log book (#/results?night=<id>); the old
// return page (#/tonight?night=<id>) still draws it. v70 rule kept: the share offer is made once per night (showing it records it,
// so reopening never brings it back); while the screen stays open it can be used or dismissed with Not now. Native share sheet only.
import { h } from '../ui.js';
import { prefs, setPrefs } from '../store.js';
import { nightRecap, sessionsOf } from './card.js';
import { isExampleSession } from '../data/seed.js';
import { openSharePage } from '../screens/cards.js';
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
export function nightDoneCard(P, id, seen, redraw) {
  const ses = id && P && P.sessions[id]; if (!ses || !ses.ended) return null;
  const games = (P.games || []).filter(gm => gm.sessionId === id && gm.complete).sort((x, y) => x.game - y.game), tot = games.map(gm => gm.score).filter(x => x != null);
  const series = tot.reduce((a, x) => a + x, 0), line = tot.length ? `${tot.length} ${tot.length === 1 ? 'game' : 'games'} \u00b7 ${tot.join(', ')}${tot.length > 1 ? ` \u00b7 series ${series}` : ''}` : 'No complete games logged.';
  const markOffered = () => setPrefs({ shareOffered: Object.assign({}, prefs().shareOffered, { [id]: Date.now() }) });
  // v147: the offer no longer needs navigator.share: the PNG card downloads on any browser. Sample (example) nights are never offered.
  const real = !isExampleSession(P, id);
  if (tot.length && real && !(prefs().shareOffered || {})[id] && !seen.here.has(id)) { seen.here.add(id); markOffered(); }
  const canShare = tot.length && real && seen.here.has(id) && !seen.done.has(id);
  const shareRow = canShare ? h('div', { class: 'btn-grid share-row', id: 'tnShareOffer' },
    h('button', { class: 'btn ghost', id: 'tnShareNight', onclick: () => { seen.done.add(id); openSharePage(P, id); } }, 'Share it'),
    h('button', { class: 'btn ghost', id: 'tnShareSkip', onclick: () => { seen.done.add(id); redraw(); } }, 'Not now')) : null;
  const R = nightRecap(P, id);
  return h('div', { class: 'card rc', id: 'tnNightDone', role: 'status' }, h('h2', { class: 'card-title', text: 'Night saved' }),
    R ? recapBlock(R) : h('p', { id: 'tnNightLine', text: line }),
    h('a', { class: 'btn block', id: 'tnNightResults', href: '#/session/' + encodeURIComponent(id) }, 'Open the night \u203a'),
    h('div', { class: 'btn-grid' }, h('a', { class: 'btn ghost', id: 'tnNightNote', href: '#/session/' + encodeURIComponent(id) + '?note=1' }, 'Add an adjustment note'), h('a', { class: 'btn ghost', id: 'tnNightExport', href: '#/session/' + encodeURIComponent(id) + '?export=1' }, 'Export series')),
    shareRow);
}

function recapBlock(R) {
  return h('div', { class: 'rc-body', id: 'rcRecap' },
    h('p', { class: 'rc-hero', id: 'rcHero' }, h('span', { class: 'rc-num', text: String(R.hero) }), h('span', { class: 'rc-hero-l', text: R.heroLabel })),
    h('p', { class: 'small muted rc-line', id: 'tnNightLine', text: R.line }),
    h('p', { class: 'rc-pb' + (R.pb.record ? ' rc-record' : ''), id: 'rcPB', text: R.pb.text }),
    R.vsAvg != null ? h('p', { class: 'small rc-avg', id: 'rcAvg', text: `${R.isSeries ? 'Series' : 'Total'} ${R.total}: ${R.vsAvg === 0 ? 'right on' : plural(Math.abs(R.vsAvg), 'pin') + (R.vsAvg > 0 ? ' over' : ' under')} ${R.avg * R.games} (${R.games} × your ${R.avg} average from earlier nights).` }) : null,
    R.highlights.length ? h('p', { class: 'small rc-hi', id: 'rcHi', text: R.highlights.join(' \u00b7 ') }) : null,
    R.leaveLine ? h('p', { class: 'small rc-leave', id: 'rcLeave', text: R.leaveLine }) : null,
    R.earnedTonight.length ? h('p', { class: 'small rc-badge', id: 'rcEarned', text: (() => { const E = R.earnedTonight, shown = E.slice(0, 3).join(', ') + (E.length > 3 ? ` and ${E.length - 3} more` : ''); return R.earlierNights ? `Badge${E.length > 1 ? 's' : ''} earned tonight: ${shown}. In your private Trophy case on My Bowler Card.` : `From your logged games: ${shown}${E.length > 1 ? ' badges' : ' badge'}. In your private Trophy case on My Bowler Card.`; })() }) : null,
    R.target ? h('p', { class: 'small rc-next', id: 'rcNext', text: R.target.text }) : null);
}

// v147: builds the night recap PNG from real (non-sample) games only and shares / downloads it.
export function nightRecapData(P, id) {
  if (!P || !id || isExampleSession(P, id)) return null;
  const ses = P.sessions[id] || {};
  const me = sessionsOf(P).find(x => x.id === id);
  const R = nightRecap(P, id);
  const scores = R ? R.scores : me ? me.games.filter(g => g.complete && g.score != null).map(g => g.score) : [];
  if (!scores.length) return null;
  const center = ses.centerId && P.centers && P.centers[ses.centerId] ? P.centers[ses.centerId].name : null;
  return { kind: 'solo', date: ses.date || (me && me.date) || null, center, scores, hero: R ? R.hero : null, heroLabel: R ? R.heroLabel : null, highlights: R ? R.highlights : [] };
}
export async function shareNightPng(P, id) {
  const d = nightRecapData(P, id); if (!d) return 'empty';
  const K = await import('../screens/cards.js');
  const canvas = K.drawNightRecap(d);
  const total = d.scores.reduce((a, x) => a + x, 0);
  const text = 'My bowling night: ' + plural(d.scores.length, 'game') + ' \u00b7 ' + d.scores.join(', ') + (d.scores.length > 1 ? ' \u00b7 total ' + total : '') + '. pinwraith.com';
  return K.sharePng(canvas, 'pinwraith-night-recap.png', 'My bowling night', 'Night recap card saved as an image.', text);
}
