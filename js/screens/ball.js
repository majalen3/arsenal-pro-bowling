import { balls, rgTxt, diffTxt, coverKind, modelOK, specNote } from '../data.js';
import { readInfo, analyze, S } from '../engine.js';
import { app, linesForBall, lsGet, LS, applyLine, logFinish, esc, profile } from '../store.js';
import { h, icon, toast, emptyState, sheet, segmented } from '../ui.js';
import { setBall, modelIn } from '../ctl.js';
import { seedLine } from '../laneseed.js';
import { go, back } from '../router.js';
import { readMed } from './pickers.js';
import { PATTERN_LABEL, FINISH_LABEL, CALL_LABEL, CALL_TONE, f1, fmtBoard } from '../labels.js';
import { arrowsBoard } from '../cc/geom.js';
import { helpDot, withHelp } from './help.js';
import { ballFor, ballKey, isManualOwned } from '../cc/cats.js';
import { uuid } from '../data/schema.js';
import { ready, proj, add } from '../hub.js';
import { isExampleOwned } from '../data/seed.js';
import { statusField, whyNotLine } from './status.js';
import { demandOf } from '../cc/rank.js';
import { aboutAngle, specSource, specProvenance } from '../cc/provenance.js';
import { drillSummary } from './drillscan.js';
import * as KP from '../cc/keep.js';
import * as ARM from '../cc/armory.js';
import * as ST from '../cc/status.js';
import { loadNotes } from '../cc/nightsheet.js';
const hasText = v => v != null && String(v).trim() !== '';   // v139 Brief C
export function backBar(title, fallback) {
  return h('header', { class:'appbar' }, h('button', { class:'icon-btn', 'aria-label':'Back', html:icon('back'), onclick:() => back(fallback) }), h('h1', { class:'title', text:title }));
}
export async function render({ params }) {
  await ready(); const { comparePredMeas, predMeasPanel } = await import('../cc/predmeas.js');
  const P = proj(), copies = Object.values(P.owned).filter(o => o.catalogId === params[0]);
  const resolved = ballFor(params[0]);
  const own = P.owned[params[0]] || (copies.length === 1 && !location.hash.includes('catalog=1') ? copies[0] : null);
  const b = own ? ballFor(own.id) : resolved;
  if (!b) return { el:h('section', { class:'screen' }, backBar('Ball', '#/arsenal'), emptyState('Ball not found', 'That ball is not in this arsenal.', { label:'Back to Bag', run:() => go('#/bag?view=all') })), title:'Ball' };
  await ready(); seedLine();   // clutter audit #4: the Lane line for this ball before Lane is opened
  const supported = modelOK(b), r = supported ? readInfo(b, readMed()) : null, mi = modelIn(), a = supported ? analyze(b, { release: mi.release, aim: mi.aim }) : { call:'GUTTER', entryBoard:null, bpBoard:null, bpFeet:null, angle:null }, onLane = ballKey(b) === ballKey(app.ball);
  const spec = (k, v, hid) => h('div', { class:'spec' }, h('div', { class:'spec-k' }, k, hid ? helpDot(hid, k) : null), h('div', { class:'spec-v', html:v }));
  await ready();
  // P1.3: an owned ball shows where it is (one Status) and, when it isn't in tonight's bag, the shared "why not".
  const key = own ? own.id : b.id;
  const lines = linesForBall(key), surf = lsGet(LS.surface).filter(x => x.ballId === key).slice(-5).reverse();
  const sessIds = own ? Object.values(P.sessions || {}).filter(s => s.ballId === own.id).map(s => s.id) : [];
  const adjNotes = own ? loadNotes().filter(n => sessIds.includes(n.sessionId)) : [];
  const oilFit = (b.oil && b.oil.length) ? b.oil.map(o => o[0].toUpperCase() + o.slice(1) + ' oil').join(', ') : null;
  const heroColor = (own && own.color) || b.color;
  // v96: compact hero, use-when + Strike line, reaction, own data, predicted vs measured, Where is it? at the bottom.
  const el = h('section', { class:'screen detail' }, backBar(b.name, '#/arsenal'),
    h('div', { class:'hero', id:'ballHero', style:{ '--ball': heroColor } }, h('span', { class:'ball-orb xl', style:{ '--c':heroColor }, 'aria-hidden':'true' }),
      h('div', {}, h('h2', { class:'hero-name', id:'ballHeroName', text:b.name }, isExampleOwned(own) ? h('span', { class:'pill ex-badge', 'data-example':'', text:'Example' }) : null),
        h('p', { class:'muted small', id:'ballHeroBrand', text:`${b.brand}${b.year ? ' · ' + b.year : ''}` }),
        isManualOwned(own) ? h('p', { class:'small', id:'ballUnverified' }, h('span', { class:'pill', 'data-unverified':'', text:'Unverified' }), h('span', { class:'muted', text:' Added by name; specs not on file.' })) : null,
        own ? null : (b.role ? h('p', { class:'hero-role', text:b.role }) : null))),
    h('div', { class:'card', id:'ballUse' },
      oilFit ? h('p', { class:'oil-fit', text:'Fits ' + oilFit }) : null,
      hasText(b.when) ? h('div', { class:'use-when tone-good' }, withHelp(h('h3', { text:'Use when' }), 'ap-use-when', 'Use when'), h('p', { text:b.when })) : null,   // v139 Brief C: no heading without a body
      hasText(b.whenNot) ? h('div', { class:'leave-bag tone-warn' }, withHelp(h('h3', { text:'Leave in the bag' }), 'ap-use-when', 'Leave in the bag'), h('p', { text:b.whenNot })) : null,
      h('div', { class:'stack', id:'ballGoLine' },
        onLane ? h('span', { class:'pill gold', text:'Strike line' }) : h('button', { class:'btn primary block', id:'putOnLane', onclick:() => { setBall(b); go('#/lane?ball=' + encodeURIComponent(b.ownedId || b.id)); } }, 'Strike line'),
        onLane ? null : h('a', { class:'btn ghost block', id:'cmpOnLane', href:`#/compare?ids=${app.ball.id},${b.id}` }, h('span', { html:icon('compare') }), `Compare with ${app.ball.name}`),
        onLane ? null : helpDot('ap-compare', 'Compare'))),
    specNote(b) ? h('p', { class:'small muted spec-note', id:'ballSpecNote', text:specNote(b) }) : null,
    recordCard(P, own, b),
    h('details', { class:'card tn-more', id:'ballSpecs', open:!!own }, h('summary', { text:'More specs: RG, differential, core, cover' }),
      h('div', { class:'spec-grid' }, spec('RG', String(rgTxt(b)) + '<small class="prov">' + specSource(b, 'rg')[1] + '</small>', 'eq-rg'), spec('Differential', String(diffTxt(b)) + '<small class="prov">' + specSource(b, 'diff')[1] + '</small>', 'eq-diff'), spec('Core', esc(b.core) + (b.coreName ? '<small>' + esc(b.coreName) + '</small>' : '') + (b.est ? ' <i class="est">est.</i>' : ''), 'eq-core'),
      spec('Cover', esc(b.cover) + (b.coverName ? '<small>' + esc(b.coverName) + '</small>' : ''), 'eq-cover-types'), spec('Factory finish', esc(b.finish || '\u2014'), 'eq-surface'), spec('Reads · model', r ? `${r.tag}<small>skids ~${Math.round(r.f)} ft</small>` : '\u2014', 'bm-shr'))),
    own ? h('div', { class:'card', id:'ballOwnData' },
      h('h2', { class:'card-title', text:'Your data' }),
      keepToggle(P, own, b),
      (function () { const rec = ARM.records(P)[own.id]; return h('p', { class:'small', id:'ballFactGames', text: rec ? `${rec.games} game${rec.games === 1 ? '' : 's'} logged${rec.best != null ? ` \u00b7 best ${rec.best}` : ''}` : 'No games logged yet' }); })(),
      adjNotes.length ? h('div', { class:'adj-notes' }, h('h3', { class:'card-title', text:'Adjustment notes' }), ...adjNotes.slice(-6).map(n => h('p', { class:'small', text:n.text }))) : null,
      instanceEditor(own),
      h('div', { class:'row between gap', id:'ballDrill' }, h('span', { class:'small' + (own.drill ? '' : ' muted'), id:'ballDrillSum', text: own.drill ? 'Drill card: ' + drillSummary(own.drill) : 'No drill card saved.' }),
        h('a', { class:'btn sm ghost', id:'ballDrillScan', href:'#/drill-card?own=' + encodeURIComponent(own.id) }, own.drill ? 'View or edit' : 'Scan a drill card')),
      copies.length > 1 ? h('div', { class:'copies', id:'ballCopies' }, h('h2', { class:'card-title', text:'Your physical copies' }), ...copies.map(o => h('a', { class:'btn ghost block', href:'#/ball/' + o.id }, o.name || b.name))) : null,
      own && (linesForBall(b.id).length || lsGet(LS.surface).some(x => x.ballId === b.id)) ? h('a', { class:'btn ghost block', id:'ballOlderLines', href:'#/ball/' + b.id + '?catalog=1' }, 'Older catalog lines (physical copy not recorded)') : null
    ) : null,
    own ? predMeasPanel(comparePredMeas({ P, profile: profile(), ballId: own.id, cat: b }), { scope: 'this ball' }) : null,
    h('div', { class:'card' }, h('div', { class:'card-h' }, withHelp(h('h2', { class:'card-title', text:'Saved lines' }), 'tg-arrows', 'Stand and aim')),
      lines.length ? h('div', { class:'stack' }, ...lines.map(l => h('button', { class:'line-row', onclick:() => { applyLine(l); go('#/lane'); toast(`Loaded \u201c${l.name}\u201d`); } }, h('span', { class:'line-name', text:l.name }), h('span', { class:'line-meta', text:`Laydown ${l.release} · Target ${fmtBoard(l.eyes != null ? +l.eyes : +arrowsBoard(+l.release, +l.aim).toFixed(1))} · ${l.speed} mph · ${PATTERN_LABEL[l.pattern] || l.pattern}` }))))
        : h('p', { class:'muted', text:'No saved lines yet. Open Strike line and tap the bookmark.' })),
    h('div', { class:'card' }, h('div', { class:'card-h' }, withHelp(h('h2', { class:'card-title', text:'Surface log' }), 'eq-surface', 'Surface'), h('button', { class:'btn sm ghost', id:'logSurf', onclick:() => { logFinish(key, S.finish); toast(`Logged ${FINISH_LABEL[S.finish]} for ${b.name}`); go(location.hash, { replace:true }); } }, `Log ${FINISH_LABEL[S.finish]} today`)),
      surf.length ? h('ul', { class:'plain' }, ...surf.map(x => h('li', { text:`${x.date} \u2014 ${FINISH_LABEL[x.finish] || x.finish}` }))) : h('p', { class:'muted', text:'No surface changes logged.' }),
      own ? (sc => sc ? h('p', { class:'small muted', id:'ballCareGames', text:sc.text }) : null)(ARM.gamesSinceCare(P, own)) : null),   // v131: games since last surface note
    h('div', { class:'card' }, withHelp(h('h2', { class:'card-title', text:'How it rolls' }), 'eq-cover-types', 'How it rolls'), h('p', { text:b.motion }), b.note ? h('p', { class:'muted small', text:b.note }) : null),
    h('div', { class:'card' }, withHelp(h('h2', { class:'card-title', text:'Catalog context · reference inputs, not your profile' }), 'bm-matchup', 'Speed and revs'), h('p', { text:b.rec })),
    (function () {   // v130: one consistent spec-provenance line on every ball page (real source + checked date, or plain unverified / entered-by-you copy)
      const pv = specProvenance(b, own);
      return h('p', { class:'small', id:'ballSource', 'data-prov-kind':pv.kind }, pv.url ? h('a', { href:pv.url, target:'_blank', rel:'noopener', class:'ext' }, pv.text.replace(/\.$/, '') + ' \u2197') : pv.text, b.weight ? ` · ${b.weight} lb specs` : '');
    })(),
    h('div', { class:'card' }, h('div', { class:'card-h' }, h('h2', { text:`On ${PATTERN_LABEL[S.pattern]}, your line` }), h('span', { class:'muted small', id:'ballLineFrom', text:' (the stand and aim on Lane)' })),
      h('div', { class:'mini-read', id:'ballRead', 'data-tone':CALL_TONE[a.call] }, h('b', { text:CALL_LABEL[a.call] }), helpDot('tg-hit', 'High, light and solid hits'),
        h('span', { class:'num', text:` entry ${f1(a.entryBoard)}` }), h('span', { class:'prov', 'data-prov':'model', text:'model' }), helpDot('bm-entry-angle', 'Entry'), h('span', { class:'num', text: ' · ' + aboutAngle(a.angle) }), h('span', { class:'prov', 'data-prov':'model', text:'model' }), helpDot('ap-model', 'Model estimate'),
        h('span', { class:'num', text:` · breakpoint ${f1(a.bpBoard)}${a.bpFeet != null ? ' @ ' + Math.round(a.bpFeet) + ' ft' : ''}` }), h('span', { class:'prov', 'data-prov':'model', text:'model' }), helpDot('bm-breakpoint', 'Breakpoint'))),
    own ? h('div', { class:'card', id:'ballOwned' },
      h('div', { class:'card-h' }, withHelp(h('h2', { class:'card-title', text:'Where is it?' }), 'ap-status', 'Ball status')),
      statusField(P, own.id),
      whyNotLine(P, own.id, { demand: demandOf({ pattern: null }).demand, idAttr: 'ballWhyNot' }),
      h('p', { class:'small muted', id:'ballCatalogModel', text:'Physical owned ball · catalog model: ' + (own.spec?.cat?.name || b.name) })) : null);

  if (!supported) el.querySelector('#ballRead').replaceChildren('Specs unverified or cover not supported: no model path.');
  return { el, title:b.name };
}

function instanceEditor(own) {
  const name = h('input', { id:'ownName', value:own.name || '', maxlength:100 });
  const finish = h('input', { id:'ownFinish', value:own.finish || '', maxlength:80, placeholder:'Unknown until entered' });
  const layout = h('input', { id:'ownLayout', value:typeof own.layout === 'string' ? own.layout : '', maxlength:100, placeholder:'Optional; keep the driller’s notation' });
  return h('details', { class:'tn-more', id:'ownEdit' }, h('summary', { text:'Name, weight, layout and surface for this copy' }),
    h('label', { class:'fld' }, h('span', { text:'Copy name' }), name), h('div', { class:'fld', id:'ownWeightFld' }, h('span', { text:'Ball weight' }), segmented('Ball weight', [['', 'Unknown'], ['16', '16 lb'], ['15', '15 lb'], ['14', '14 lb'], ['13', '13 lb'], ['12', '12 lb']], own.weight == null ? '' : String(own.weight), v => { own._w = v === '' ? null : +v; }, 'wide wrap'), h('p', { class:'small muted', id:'ownWeightHint', text: own.weight == null ? 'Weight unknown.' : own.weight + ' lb.' })), h('label', { class:'fld' }, h('span', { text:'Layout (as recorded, not modeled)' }), layout), h('label', { class:'fld' }, h('span', { text:'Your surface note (not factory specs)' }), finish),
    h('button', { class:'btn primary block', id:'ownSave', onclick:async () => { await add('ownedBall.edited', own.id, { fields:{ name:name.value.trim().slice(0,100) || own.name, weight: Object.prototype.hasOwnProperty.call(own, '_w') ? own._w : (own.weight == null ? null : own.weight), layout:layout.value === (typeof own.layout === 'string' ? own.layout : '') ? own.layout : layout.value.trim().slice(0,100), finish:finish.value.trim().slice(0,80) } }); toast('Saved for this physical copy.'); go(location.hash, { replace:true }); } }, 'Save this copy'),
    h('button', { class:'btn ghost block', id:'ownCopy', onclick:async e => { e.currentTarget.disabled = true; const id = 'own-' + uuid(); await add('ownedBall.created', id, { catalogId:own.catalogId, name:(own.name || 'Ball') + ' (another copy)', status:'inBag', weight:null, spec:own.spec || null }); toast('Another physical copy added; layout and weight are unknown.'); go('#/ball/' + id); } }, 'I own another copy of this model'),
    h('button', { class:'btn danger ghost block', id:'ownDelete', onclick:() => deleteBall(own) }, 'Delete this ball'));
}
// Alpha fix 3 (v85): delete a ball (sold, cracked, added by mistake). Confirm, then Undo on the toast. It is a tombstone field
// (ownedBall.edited { deleted:true }) so it syncs; it leaves the arsenal and every bag. Games, lines and history are kept.
export async function setDeleted(id, on) { await add('ownedBall.edited', id, { fields:{ deleted:!!on } }); }
function deleteBall(own) {
  const nm = own.name || 'this ball';
  const s = sheet({ title:'Delete ball', id:'delBallSheet', body:h('div', { class:'stack' },
    h('p', { text:`Delete ${nm}? It leaves your arsenal and every bag. Games, lines and history stay. You can undo right after.` }),
    h('button', { class:'btn danger block', id:'delBallConfirm', onclick:async () => { s.close(); await setDeleted(own.id, true); go('#/arsenal');
      toast(`Deleted ${nm}.`, { action:{ label:'Undo', run:async () => { await setDeleted(own.id, false); toast(`${nm} is back.`); go('#/ball/' + own.id); } } }); } }, 'Delete ball'),
    h('button', { class:'btn ghost block', id:'delBallCancel', onclick:() => s.close() }, 'Keep it')) });
}

// v74 (owner t129u): "click ball, boom, data". From the Arsenal grid a tap lands here, so an owned ball shows Keep in bag first,
// then its own record (layout, surface, games) and the specs open. Status (incl. Retired) and edit are in the card below.
function keepToggle(P, own, b) {
  const can = KP.canKeep(own); let on = KP.isKept(P, own.id);
  const btn = h('button', { type:'button', class:'btn ghost keep-btn', id:'ballKeep', 'data-keep':own.id }), set = () => {
    btn.setAttribute('aria-pressed', String(on)); btn.setAttribute('aria-label', `${ST.ALWAYS}: ${on ? 'on' : 'off'}, ${b.name}`);
    btn.replaceChildren(h('span', { html:icon('pin', on ? 'pin-on' : 'pin-off') }), `${ST.ALWAYS}: ${on ? 'on' : 'off'}`); };
  set(); btn.disabled = !can && !on;
  btn.onclick = async () => { const r = await KP.setKeep(own.id, !on); if (!r.ok) { toast(r.msg); return; } on = r.on; set(); toast(on ? `${b.name}: kept in tonight\u2019s bag.` : `${b.name}: no longer kept.`); };
  return h('div', { class:'stack', id:'ballKeepRow' }, btn, !can && !on ? h('p', { class:'small muted', text:`${ST.label(own)}: set it back to Ready to keep it in a bag.` }) : null);
}
function recordCard(P, own, b) {
  const row = (k, v, id) => [h('dt', { text:k }), h('dd', { id, text:v })];
  const layout = own && typeof own.layout === 'string' && own.layout ? own.layout : '—';
  const surface = (own && own.finish) || b.finish || '—';
  const weight = own && own.weight != null ? own.weight + ' lb' : (b.weight ? b.weight + ' lb specs' : 'Weight unknown');
  return h('div', { class:'card', id:'ballRecord' }, h('h2', { class:'card-title', text:'Reaction' }),
    h('dl', { class:'ball-facts' },
      ...row('Surface', surface, 'ballFactSurface'),
      ...row('Cover', [b.cover, b.coverName].filter(Boolean).join(' · ') || '—', 'ballFactCover'),
      ...row('Core', [b.core, b.coreName].filter(Boolean).join(' · ') || '—', 'ballFactCore'),
      ...row('Layout', layout, 'ballFactLayout'),
      ...row('Weight', weight, 'ballFactWeight')),
    own ? h('a', { class:'btn sm ghost', id:'ballLog', href:'#/results' }, 'Open Log book') : null);
}

