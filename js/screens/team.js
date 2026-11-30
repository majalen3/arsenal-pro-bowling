// My Team (owner 2026-10-31, docs/TEAM_PROMPT_COMMUNITY_DIRECTOR.md tactic 1). Lives under Bag (no new tab; DECISIONS 2026-10-31).
// A league team's hub: "Tonight I'm bringing" cards, opt-in plain counts, identity tags, the regular badge and lane-pair notes.
// Needs an account (the rest of the app does not). Every share is opt-in per team and per item; the secretary invites, removes,
// sets the league night and handles reports. Offline: the last synced view with an "Offline" chip. Never shown during scoring.
import { h, icon, toast, sheet, confirmSheet, segmented, emptyState, APP_NAME } from '../ui.js';
import { back } from '../router.js';
import { ready, proj } from '../hub.js';
import { profile, prefs, setPrefs, on, wakeApi } from '../store.js';
import { account, team } from '../account.js';
import { accountCard } from './account.js';
import { helpDot } from './help.js';
import { catOf } from '../cc/cats.js';
import * as X from '../cc/export.js';
import * as C from '../cc/community.js';
import { NIGHTS, CODE_RE, normCode, joinLink, bagShare, tagsShare, regularShare, canHide, blockedIds, setBlocked, visibleNotes, REPORT_ITEMS } from '../data/team.js';

const NIGHT_LABEL = { Mon: 'Mondays', Tue: 'Tuesdays', Wed: 'Wednesdays', Thu: 'Thursdays', Fri: 'Fridays', Sat: 'Saturdays', Sun: 'Sundays' };
const KIND_LABEL = { bag: 'Tonight I\u2019m bringing', stats: 'My counts this season', tags: 'My tags', regular: 'My home center badge' };
const time12 = t => { if (!/^\d\d:\d\d$/.test(t || '')) return ''; let [hh, mm] = t.split(':').map(Number); const ap = hh >= 12 ? 'PM' : 'AM'; hh = hh % 12 || 12; return `${hh}:${String(mm).padStart(2, '0')} ${ap}`; };
export const nightText = t => t && t.night ? `${NIGHT_LABEL[t.night]}${t.time ? ' at ' + time12(t.time) : ''}` : 'League night not set';
const ago = ts => { const m = Math.round((Date.now() - ts) / 60000); return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
const shareOn = (tid, k) => !!(((prefs().teamShare || {})[tid] || {})[k]);
const setShareOn = (tid, k, v) => { const all = { ...(prefs().teamShare || {}) }; all[tid] = { ...(all[tid] || {}), [k]: !!v }; setPrefs({ teamShare: all }); };

// What each item would send, built on this phone from your own data. Shown before anything is shared.
export function myShares(P, pr = profile(), pf = prefs()) {
  const m = P ? X.sheetModel(P, pr, { catOf }) : { bag: [] };
  const reg = pf.homeCenter ? C.regularOf(P, pf.homeCenter) : null;
  return {
    bag: m.bag.length ? bagShare(m.bag, pf.teamWhy || {}) : null,
    stats: (x => x && x.items.length ? x : null)(P ? C.statsShare(P) : null),
    tags: (t => t.length ? tagsShare(t) : null)(C.tagsOf(pr || {}, pf.tags || {})),
    regular: reg ? regularShare(reg) : null,
    bagRows: m.bag,
  };
}
// One bowler's card (yours or a teammate's): name, tags, badge, the balls with role and one reason, plain counts.
export function memberCard(m, { me = false, actions = null } = {}) {
  const s = m.shares || {}, kids = [];
  const head = h('div', { class: 'card-h' }, h('h3', { class: 'card-title', text: m.displayName + (me ? ' (you)' : '') }),
    m.role === 'secretary' ? h('span', { class: 'pill gold', text: 'Secretary' }) : null, m.hidden ? h('span', { class: 'pill', 'data-tone': 'warn', 'data-hidden-pill': '1', text: 'Hidden from the team' }) : null);
  kids.push(head);
  if (s.tags && s.tags.data.tags.length) kids.push(h('div', { class: 'chips tm-tags', 'aria-label': 'Tags' }, ...s.tags.data.tags.map(t => h('span', { class: 'pill', text: C.TAG_LABEL[t] || t }))));
  if (s.regular) { const r = s.regular.data; kids.push(h('p', { class: 'small tm-regular' }, h('span', { class: 'pill gold', text: r.nights >= C.REGULAR_NIGHTS ? `Regular at ${r.center}` : `${r.center}` }),
    ` ${r.nights} night${r.nights === 1 ? '' : 's'} there in the last ${r.days} days`)); }
  if (s.bag) { const b = s.bag.data;
    kids.push(h('p', { class: 'eyebrow', text: b.title || 'Tonight I\u2019m bringing' }),
      b.balls.length ? h('ul', { class: 'plain tm-balls' }, ...b.balls.map(x => h('li', { class: 'tm-ball' }, h('b', { text: x.name }), x.role ? h('span', { class: 'muted', text: ' \u00b7 ' + x.role }) : null,
        x.why ? h('div', { class: 'small', text: x.why }) : null))) : h('p', { class: 'small muted', text: 'No balls listed.' })); }
  if (s.stats && s.stats.data.items.length) kids.push(h('dl', { class: 'kv tm-stats' }, ...s.stats.data.items.flatMap(i => [h('dt', { text: i.label }), h('dd', { text: i.value + (i.src ? ` (${i.src})` : '') })])));
  if (!s.tags && !s.regular && !s.bag && !s.stats) kids.push(h('p', { class: 'small muted', text: me ? 'You are not sharing anything with this team yet.' : 'Not sharing anything yet.' }));
  const upd = Object.values(s).map(x => Date.parse(x.updatedAt)).filter(Number.isFinite);
  if (upd.length) kids.push(h('p', { class: 'small muted', text: `Updated ${ago(Math.max(...upd))}` }));
  if (actions) kids.push(actions);
  return h('div', { class: 'card tm-card', 'data-member': m.memberId }, ...kids);
}

export async function render({ query }) {
  wakeApi();   // wake on intent: My Team reads the server (one request per session, see store.js)
  await ready();
  const joinQ = query && query.get('join') ? normCode(query.get('join')) : null;
  if (joinQ && CODE_RE.test(joinQ)) setPrefs({ teamJoin: joinQ });
  const body = h('div', { class: 'stack', id: 'teamBody' });
  let dst = body;   // where the painters append; draw() points it at an off-screen fragment, then swaps it in at once (no blank flash)
  const chip = h('span', { class: 'pill net-chip', id: 'teamOffline', hidden: true, text: 'Offline' });
  let tid = (query && query.get('t')) || prefs().teamLast || null, busy = false, mod2 = false;   // mod2: the live API can hide / un-hide (moderation v2)
  const err = r => toast(r.error || 'Something went wrong.', { kind: 'bad' });

  function signedOut() {
    dst.append(h('div', { class: 'card', id: 'teamPitch' }, h('h2', { class: 'card-title', text: 'My Team' }),
      h('p', { text: 'Share what you are bringing tonight with your league team, keep lane-pair notes together, and see who is a regular. It needs a free account; your balls and games work without one.' }),
      prefs().teamJoin ? h('p', { class: 'small', id: 'teamJoinHeld', text: `Invite code ${prefs().teamJoin} is saved. Sign in and you can join.` }) : null,
      h('a', { class: 'btn ghost block', href: '#/conduct', id: 'teamConductOut' }, 'Code of conduct')), accountCard());
  }
  function startOrJoin() {
    const nm = h('input', { id: 'tmName', maxlength: '40', placeholder: 'e.g. Thursday Rollers', autocomplete: 'off' });
    const me1 = h('input', { id: 'tmMe1', maxlength: '30', placeholder: 'First name or nickname', autocomplete: 'nickname' });
    let night = '', time = '';
    const tIn = h('input', { id: 'tmTime', type: 'time', 'aria-label': 'Start time', onchange: e => { time = e.target.value; } });
    const code = h('input', { id: 'tmCode', maxlength: '9', placeholder: 'XXXX-XXXX', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: prefs().teamJoin || '' });
    const me2 = h('input', { id: 'tmMe2', maxlength: '30', placeholder: 'First name or nickname', autocomplete: 'nickname' });
    const joinCard = h('form', { class: 'card stack', id: 'tmJoin', onsubmit: async e => { e.preventDefault(); if (busy) return;
      const c = normCode(code.value); if (!CODE_RE.test(c)) return toast('Invite codes look like ABCD-EFGH.', { kind: 'bad' });
      if (!me2.value.trim()) return toast('Add the name your team knows you by.', { kind: 'bad' });
      busy = true; const r = await team.join(c, me2.value.trim()); busy = false;
      if (!r.ok) return r.status === 410 ? toast('That invite has expired or was turned off. Ask the secretary for a new one.', { kind: 'bad' }) : err(r);
      setPrefs({ teamJoin: null, teamLast: r.json.team.id }); tid = r.json.team.id; toast(r.json.already ? 'You are already on this team.' : `Joined ${r.json.team.name}.`); draw(); } },
      h('h2', { class: 'card-title', text: 'Join with an invite' }), h('label', { class: 'fld' }, h('span', { text: 'Invite code' }), code),
      h('label', { class: 'fld' }, h('span', { text: 'Your name on the team' }), me2),
      h('p', { class: 'small muted' }, 'Joining means you agree to the ', h('a', { href: '#/conduct', id: 'tmConduct1' }, 'code of conduct'), '.'),
      h('button', { class: 'btn block ' + (prefs().teamJoin ? 'primary' : 'ghost'), type: 'submit', id: 'tmJoinBtn' }, 'Join team'));
    const startCard = h('form', { class: 'card stack', id: 'tmStart', onsubmit: async e => { e.preventDefault(); if (busy) return;
      if (!nm.value.trim() || !me1.value.trim()) return toast('Add a team name and your name.', { kind: 'bad' });
      busy = true; const r = await team.create(nm.value.trim(), me1.value.trim(), night, time); busy = false;
      if (!r.ok) return err(r); tid = r.json.team.id; setPrefs({ teamLast: tid }); toast('Team started. You are the secretary: invite your teammates next.'); draw(); } },
      h('h2', { class: 'card-title', text: 'Start a team' }), h('label', { class: 'fld' }, h('span', { text: 'Team name' }), nm),
      h('label', { class: 'fld' }, h('span', { text: 'Your name on the team' }), me1),
      h('div', { class: 'fld' }, h('span', { text: 'League night (optional)' }), segmented('League night', NIGHTS.map(n => [n, n]), '', v => { night = v; }, 'wrap tm-nights')),
      h('label', { class: 'fld' }, h('span', { text: 'Start time (optional)' }), tIn),
      h('button', { class: 'btn block ' + (prefs().teamJoin ? 'ghost' : 'primary'), type: 'submit', id: 'tmStartBtn' }, 'Start team'));
    dst.append(prefs().teamJoin ? joinCard : startCard, prefs().teamJoin ? startCard : joinCard);
  }

  // v81 speed (owner t160u): stale-while-revalidate. The last synced team paints at once from this phone (buttons that need the
  // server stay disabled until it answers), the team list and the team view are fetched in parallel (was one after the other), and
  // the fresh view replaces the old one in a single swap, so a Hide, a note or a report never blanks the screen while the server
  // answers (a Render cold start can take seconds). Block is private to this phone, so it repaints from the cache with no request.
  let gen = 0, shownTid = null, shownLive = false;
  function paint(fn) { const f = document.createDocumentFragment(); dst = f; try { fn(); } finally { dst = body; } body.replaceChildren(f); }
  function full(teams, v, live, note) {
    if (teams.length > 1) dst.append(h('div', { class: 'list-tools', id: 'tmPick' }, segmented('Team', teams.map(t => [t.id, t.name]), tid, x => { tid = x; setPrefs({ teamLast: x }); draw(); }, 'wide')));
    if (note === 'stale') dst.append(h('p', { class: 'small warn-box', id: 'tmStale', text: `Showing the team as of ${ago(v.at)}. Changes need a connection.` }));
    else if (note === 'updating') dst.append(h('p', { class: 'small muted', id: 'tmUpdating', role: 'status', text: `Updating\u2026 showing the team as of ${ago(v.at)}.` }));
    teamView(v.view, live); shownTid = tid; shownLive = live;
  }
  async function draw({ net = true } = {}) {
    const my = ++gen;
    if (!account.active()) { chip.hidden = true; shownTid = null; return paint(signedOut); }
    const cl = team.cached(), cTeams = (cl && cl.teams) || [];
    if (cTeams.length) {
      if (!cTeams.find(t => t.id === tid)) tid = cTeams[0].id;
      const cv = team.cached(tid);
      // Paint the cache when nothing of this team is on screen yet (first open, team switch) or for a local-only change.
      if (cv && (!net || shownTid !== tid)) paint(() => full(cTeams, cv, net ? false : shownLive, net ? 'updating' : (shownLive ? null : 'stale')));
    }
    if (!net) return;
    const pv = tid ? team.view(tid).catch(() => ({ ok: false, status: 0, offline: true, error: 'Could not reach the team.' })) : null;
    let fresh; try { fresh = await team.list(); } catch (e) { fresh = { ok: false, status: 0, offline: true, error: 'Could not reach the team.' }; }
    if (my !== gen) return;
    chip.hidden = !fresh.offline;
    const list = fresh.ok ? { teams: fresh.json.teams } : cl;
    if (!list) { shownTid = null; return paint(() => dst.append(emptyState('Could not load your teams', fresh.error))); }
    const teams = list.teams || [];
    if (!teams.length) { shownTid = null; return paint(startOrJoin); }
    const want = teams.find(t => t.id === tid) ? tid : teams[0].id;
    const r = pv && want === tid ? await pv : await team.view(want); tid = want;
    if (my !== gen) return;
    let v = team.cached(tid);
    if (r.ok) v = { at: Date.now(), view: r.json };
    else if (r.status === 404) { toast('You are no longer on that team.'); tid = null; shownTid = null; return draw(); }
    chip.hidden = r.ok;
    if (!v) { shownTid = null; return paint(() => dst.append(emptyState('Could not load the team', r.error))); }
    paint(() => full(teams, v, r.ok, r.ok ? null : 'stale'));
  }

  function teamView(V, live) {
    const T = V.team, me = V.me, sec = me.role === 'secretary', P = proj(), mine = myShares(P), blocked = blockedIds(prefs(), T.id); mod2 = canHide(V);
    if (live) autoRefresh(T.id, mine, V);
    dst.append(h('div', { class: 'card', id: 'tmHead' }, h('div', { class: 'card-h' }, h('h2', { class: 'card-title', text: T.name }), h('span', { class: 'pill', text: `${V.members.length} bowler${V.members.length === 1 ? '' : 's'}` })),
      h('p', { id: 'tmNight', text: nightText(T) })));
    // Me first, then teammates in join order (never sorted by any number).
    const meM = V.members.find(m => m.memberId === me.memberId), others = V.members.filter(m => m.memberId !== me.memberId);
    dst.append(h('h2', { class: 'section-title', text: 'Bowlers' }));
    if (me.hidden) dst.append(h('p', { class: 'small warn-box', id: 'tmHiddenNote', text: 'Your team\u2019s secretary has hidden your shared items and notes from the rest of the team. Nothing was deleted. Ask them about it, or leave the team below.' }));
    if (meM) dst.append(memberCard(meM, { me: true, actions: h('button', { class: 'btn ghost block', id: 'tmShareBtn', disabled: !live, onclick: () => shareSheet(T.id, mine) }, 'Choose what I share') }));
    for (const m of others) {
      if (blocked.has(m.memberId)) { dst.append(h('div', { class: 'card tm-card tm-blocked', 'data-member': m.memberId },
        h('p', { class: 'small', text: `You blocked ${m.displayName}. Their items and notes are hidden on this phone only.` }),
        h('button', { class: 'btn ghost', 'data-unblock': m.memberId, onclick: () => blockMember(T.id, m, false) }, 'Unblock'))); continue; }
      dst.append(memberCard(m, { actions: h('div', { class: 'row gap wrap' },
        sec && mod2 && m.role !== 'secretary' ? h('button', { class: 'btn ghost', 'data-hide': m.memberId, disabled: !live, onclick: () => hideMember(T.id, m, !m.hidden) }, m.hidden ? 'Show again' : 'Hide') : null,
        sec ? h('button', { class: 'btn ghost', 'data-remove': m.memberId, disabled: !live, onclick: () => removeMember(T.id, m) }, 'Remove') : null,
        h('button', { class: 'btn ghost', 'data-report': m.memberId, disabled: !live, onclick: () => reportSheet(T.id, { memberId: m.memberId }, m.displayName, { items: mod2 }) }, 'Report'),
        h('button', { class: 'btn ghost', 'data-block': m.memberId, onclick: () => blockMember(T.id, m, true) }, 'Block')) }));
    }
    if (!others.length) dst.append(h('p', { class: 'small muted', id: 'tmAlone', text: sec ? 'No teammates yet. Make an invite below and send it to them yourself.' : 'Your teammates will show here.' }));
    notesCard(T.id, V, live, sec);
    if (sec) secretaryCard(T, V, live);
    dst.append(h('div', { class: 'card stack', id: 'tmMine' }, h('h2', { class: 'card-title', text: 'My place on the team' }),
      h('button', { class: 'btn ghost block', id: 'tmRename', disabled: !live, onclick: () => renameSheet(T.id, me.displayName) }, `Change my name (${me.displayName})`),
      h('a', { class: 'btn ghost block', href: '#/conduct', id: 'tmConduct' }, 'Code of conduct'),
      h('button', { class: 'btn ghost block', id: 'tmLeave', disabled: !live, onclick: () => leaveTeam(T) }, 'Leave team'),
      sec ? h('button', { class: 'btn danger block', id: 'tmDelete', disabled: !live, onclick: () => deleteTeam(T) }, 'Delete team') : null,
      h('p', { class: 'small muted', text: 'Leaving removes what you shared and your notes from this team.' })));
  }
  // Items that are switched on are re-sent when the hub opens, so the team sees tonight's bag, not last week's.
  async function autoRefresh(t, mine, V) {
    const meM = V.members.find(m => m.memberId === V.me.memberId) || { shares: {} };
    for (const k of ['bag', 'stats', 'tags', 'regular']) if (shareOn(t, k) && mine[k]) {
      const was = meM.shares[k] && JSON.stringify(meM.shares[k].data);
      if (was !== JSON.stringify(mine[k])) { const r = await team.share(t, k, mine[k]); if (!r.ok) return; }
    }
  }
  function shareSheet(t, mine) {
    const rows = ['bag', 'stats', 'tags', 'regular'].map(k => {
      const data = mine[k], prev = k === 'bag' && data ? data.balls.map(b => [b.name, b.role, b.why].filter(Boolean).join(' \u00b7 ')).join('; ')
        : k === 'stats' && data ? data.items.map(i => `${i.label}: ${i.value}`).join('; ')
        : k === 'tags' && data ? data.tags.map(x => C.TAG_LABEL[x]).join(', ')
        : k === 'regular' && data ? `${data.center}: ${data.nights} nights in 90 days` : null;
      const none = { bag: 'Pack tonight\u2019s bag first (Bag tab).', stats: 'No games logged this season yet.', tags: 'Pick your tags on Me.', regular: 'Set your home center on Me.' }[k];
      return h('div', { class: 'fld', 'data-share': k }, h('span', { text: KIND_LABEL[k] }), h('p', { class: 'small muted', text: prev || none }),
        segmented(KIND_LABEL[k], [['off', 'Not shared'], ['on', 'Shared']], shareOn(t, k) && data ? 'on' : 'off', async val => {
          if (val === 'on' && !data) { toast(none); return; }
          const r = val === 'on' ? await team.share(t, k, data) : await team.unshare(t, k);
          if (!r.ok) return err(r); setShareOn(t, k, val === 'on'); toast(val === 'on' ? 'Shared with this team.' : 'Stopped sharing.'); }, 'wide'));
    });
    const s = sheet({ title: 'What I share with this team', id: 'tmShareSheet', onClose: () => draw(), body: h('div', { class: 'stack' },
      h('p', { class: 'small', text: 'Only this team sees these, and only the items you switch on. Counts are plain counts: no averages, no rankings.' }), ...rows,
      mine.bagRows.length ? h('button', { class: 'btn ghost block', id: 'tmWhyBtn', onclick: () => { s.close(); whySheet(t, mine.bagRows); } }, 'Add a reason for each ball') : null,
      h('button', { class: 'btn primary block', id: 'tmShareDone', onclick: () => s.close() }, 'Done')) });
  }
  function whySheet(t, rows) {
    const why = { ...(prefs().teamWhy || {}) };
    const s = sheet({ title: 'One reason per ball', id: 'tmWhySheet', onClose: () => draw(), body: h('div', { class: 'stack' },
      h('p', { class: 'small muted', text: 'Optional, in your words, up to 80 characters. Example: \u201cfor when the fronts dry up.\u201d' }),
      ...rows.slice(0, 8).map(r => h('label', { class: 'fld' }, h('span', { text: r.name }), h('input', { 'data-why': r.id, maxlength: '80', value: why[r.id] || '', oninput: e => { why[r.id] = e.target.value; } }))),
      h('button', { class: 'btn primary block', id: 'tmWhySave', onclick: () => { setPrefs({ teamWhy: why }); s.close(); toast(shareOn(t, 'bag') ? 'Saved. Your team sees the new reasons.' : 'Saved on this phone.'); } }, 'Save')) });
  }
  function notesCard(t, V, live, sec) {
    const lanes = h('input', { id: 'tmNoteLanes', maxlength: '9', placeholder: '5-6', inputmode: 'numeric', 'aria-label': 'Lane pair' });
    const txt = h('input', { id: 'tmNoteText', maxlength: '200', placeholder: 'What the pair did tonight', 'aria-label': 'Note' });
    const name = id => (V.members.find(m => m.memberId === id) || {}).displayName || 'A former teammate';
    const notes = visibleNotes(V, blockedIds(prefs(), t));
    dst.append(h('div', { class: 'card stack', id: 'tmNotes' }, h('h2', { class: 'card-title' }, 'Lane-pair notes', helpDot('team-notes', 'Lane-pair notes')),
      notes.length ? h('ul', { class: 'plain stack' }, ...notes.slice(0, 30).map(n => h('li', { class: 'tm-note' + (n.hidden ? ' tm-note-hidden' : ''), 'data-note': n.id },
        h('div', {}, n.lanes ? h('b', { text: 'Lanes ' + n.lanes + ': ' }) : null, h('span', { text: n.text })),
        h('div', { class: 'row between wrap' }, h('span', { class: 'small muted', text: `${name(n.memberId)}, ${ago(Date.parse(n.createdAt))}${n.hidden ? ', hidden from the team' : ''}` }),
          sec && mod2 && n.memberId !== V.me.memberId ? h('button', { class: 'btn ghost', 'data-hide-note': n.id, disabled: !live, onclick: () => hideNote(t, n, !n.hidden) }, n.hidden ? 'Show again' : 'Hide') : null,
          n.memberId === V.me.memberId || sec ? h('button', { class: 'btn ghost', 'data-del-note': n.id, disabled: !live, onclick: async () => { const r = await team.deleteNote(t, n.id); if (!r.ok) return err(r); toast('Note deleted.'); draw(); } }, 'Delete')
            : h('button', { class: 'btn ghost', 'data-report-note': n.id, disabled: !live, onclick: () => reportSheet(t, { noteId: n.id }, 'this note') }, 'Report'))))) : h('p', { class: 'small muted', text: 'No notes yet.' }),
      live ? h('form', { class: 'stack', id: 'tmNoteForm', onsubmit: async e => { e.preventDefault(); if (!txt.value.trim()) return;
        const r = await team.note(t, lanes.value.trim(), txt.value.trim()); if (!r.ok) return err(r); toast('Note added.'); draw(); } },
        h('div', { class: 'row gap' }, h('label', { class: 'fld', style: { flex: '0 0 6.5em' } }, h('span', { text: 'Lanes' }), lanes), h('label', { class: 'fld grow' }, h('span', { text: 'Note' }), txt)),
        h('button', { class: 'btn ghost block', type: 'submit', id: 'tmNoteAdd' }, 'Add note')) : null));
  }
  function secretaryCard(T, V, live) {
    const out = h('div', { class: 'stack', id: 'tmInviteOut' });
    const list = h('div', { class: 'stack', id: 'tmInvites' });
    const name = id => (V.members.find(m => m.memberId === id) || {}).displayName || 'someone who left';
    async function paintInvites() { const r = await team.invites(T.id); list.innerHTML = ''; if (!r.ok) return;
      const open = r.json.invites.filter(i => i.state === 'open');
      list.append(...open.map(i => h('div', { class: 'row between', 'data-invite': i.id }, h('span', { class: 'small', text: `Invite used ${i.uses} of ${i.maxUses}, ends ${new Date(i.expiresAt).toLocaleDateString()}` }),
        h('button', { class: 'btn ghost', 'data-revoke': i.id, onclick: async () => { const x = await team.revoke(T.id, i.id); if (!x.ok) return err(x); toast('Invite turned off.'); paintInvites(); } }, 'Turn off')))); }
    if (live) paintInvites();
    const reports = (V.reports || []).map(rp => h('div', { class: 'card tm-report', 'data-report-id': rp.id },
      h('p', { class: 'small', text: rp.noteId ? `A note was reported${rp.reason ? ': ' + rp.reason : '.'}` : `${name(rp.aboutMember)} was reported${rp.kind ? ` (${(REPORT_ITEMS.find(x => x[0] === rp.kind) || [0, rp.kind])[1]})` : ''}${rp.reason ? ': ' + rp.reason : '.'}` }),
      h('div', { class: 'row gap wrap' },
        rp.noteId ? h('button', { class: 'btn ghost', onclick: async () => { const r = await team.deleteNote(T.id, rp.noteId); if (!r.ok) return err(r); await team.dismiss(T.id, rp.id); toast('Note removed.'); draw(); } }, 'Remove the note') : null,
        rp.aboutMember && mod2 && (V.members.find(m => m.memberId === rp.aboutMember) || {}).role === 'member' && !(V.members.find(m => m.memberId === rp.aboutMember) || {}).hidden ? h('button', { class: 'btn ghost', 'data-report-hide': rp.id, onclick: () => hideMember(T.id, { memberId: rp.aboutMember, displayName: name(rp.aboutMember) }, true) }, 'Hide the bowler') : null,
        rp.aboutMember ? h('button', { class: 'btn ghost', onclick: () => removeMember(T.id, { memberId: rp.aboutMember, displayName: name(rp.aboutMember) }) }, 'Remove the bowler') : null,
        h('button', { class: 'btn ghost', 'data-dismiss': rp.id, onclick: async () => { const r = await team.dismiss(T.id, rp.id); if (!r.ok) return err(r); toast('Report dismissed.'); draw(); } }, 'Dismiss'))));
    let night = T.night || '', time = T.time || '';
    dst.append(h('div', { class: 'card stack', id: 'tmSec' }, h('div', { class: 'card-h' }, h('h2', { class: 'card-title' }, 'Secretary', helpDot('team-secretary', 'League secretary')),
      reports.length ? h('span', { class: 'pill', 'data-tone': 'warn', id: 'tmRepCount', text: `${reports.length} report${reports.length === 1 ? '' : 's'}` }) : null),
      h('button', { class: 'btn primary block', id: 'tmInvite', disabled: !live, onclick: async () => {
        const r = await team.invite(T.id); if (!r.ok) return err(r);
        const link = joinLink(r.json.code), text = `Join ${T.name} on ${APP_NAME}: ${link} (code ${r.json.code}, good for 7 days)`;
        out.innerHTML = ''; out.append(h('p', { class: 'small', text: 'Send this to your teammates yourself (text, group chat). It works for 7 days; the code is shown only now.' }),
          h('code', { class: 'code', id: 'tmCodeOut', text: r.json.code }),
          h('div', { class: 'btn-grid' }, h('button', { class: 'btn ghost', id: 'tmInvShare', onclick: async () => { if (navigator.share) { try { await navigator.share({ title: T.name, text }); return; } catch (e) { if (e && e.name === 'AbortError') return; } }
            try { await navigator.clipboard.writeText(text); toast('Invite copied.'); } catch (e) { toast('Copy failed. Select the code and copy it.', { kind: 'bad' }); } } }, 'Share invite')));
        paintInvites(); } }, 'Make an invite'), out, list,
      reports.length ? h('div', { class: 'stack', id: 'tmReports' }, h('h3', { class: 'card-title', text: 'Reports' }), ...reports) : null,
      h('details', { class: 'tn-more', id: 'tmNightMore' }, h('summary', { text: 'League night' }),
        h('div', { class: 'stack' }, segmented('League night', NIGHTS.map(n => [n, n]), night, v => { night = v; }, 'wrap tm-nights'),
          h('label', { class: 'fld' }, h('span', { text: 'Start time' }), h('input', { id: 'tmNightTime', type: 'time', value: time, onchange: e => { time = e.target.value; } })),
          h('button', { class: 'btn ghost block', id: 'tmNightSave', disabled: !live, onclick: async () => { const r = await team.settings(T.id, { night, time }); if (!r.ok) return err(r); toast('League night saved.'); draw(); } }, 'Save league night')))));
  }
  function renameSheet(t, cur) {
    const i = h('input', { id: 'tmRenameIn', maxlength: '30', value: cur });
    const s = sheet({ title: 'Your name on this team', id: 'tmRenameSheet', body: h('div', { class: 'stack' }, h('label', { class: 'fld' }, h('span', { text: 'Name' }), i),
      h('button', { class: 'btn primary block', onclick: async () => { const r = await team.rename(t, i.value.trim()); if (!r.ok) return err(r); s.close(); toast('Name changed.'); draw(); } }, 'Save')) });
  }
  function reportSheet(t, target, label, { items = false } = {}) {
    const why = h('input', { id: 'tmReportWhy', maxlength: '200', placeholder: 'What happened (optional)' });
    const item = items ? h('select', { id: 'tmReportItem', 'aria-label': 'What you are reporting' }, ...REPORT_ITEMS.map(([v, l]) => h('option', { value: v, text: l }))) : null;
    const s = sheet({ title: 'Report to the secretary', id: 'tmReportSheet', body: h('div', { class: 'stack' },
      h('p', { class: 'small', text: `Only your team\u2019s secretary sees reports. They can hide or remove ${label}, or dismiss the report. You can also block ${target.memberId ? 'them' : 'its author'} on this phone from the card.` }),
      item ? h('label', { class: 'fld' }, h('span', { text: 'What are you reporting?' }), item) : null, h('label', { class: 'fld' }, h('span', { text: 'Reason' }), why),
      h('button', { class: 'btn primary block', id: 'tmReportSend', onclick: async () => { const r = await team.report(t, { ...target, ...(item && item.value ? { kind: item.value } : {}), reason: why.value.trim() }); if (!r.ok) return err(r); s.close(); toast('Sent to the secretary.'); } }, 'Send report')) });
  }
  // Hide (secretary, reversible) and Block (this phone only, reversible): both confirm first and offer Undo in the toast.
  async function hideMember(t, m, hide) {
    if (hide && !await confirmSheet({ title: `Hide ${m.displayName}?`, text: 'Their shared items and notes disappear for everyone else on the team. Nothing is deleted, they can see it happened, and you can show them again any time.', confirm: 'Hide', danger: false })) return;
    const r = await team.hide(t, m.memberId, hide); if (!r.ok) return err(r);
    toast(hide ? `${m.displayName} is hidden from the team.` : `${m.displayName} is visible again.`, hide ? { action: { label: 'Undo', run: async () => { const u = await team.hide(t, m.memberId, false); if (!u.ok) return err(u); toast(`${m.displayName} is visible again.`); draw(); } } } : {}); draw();
  }
  async function hideNote(t, n, hide) {
    if (hide && !await confirmSheet({ title: 'Hide this note?', text: 'It disappears for everyone but you. Nothing is deleted, and you can show it again any time.', confirm: 'Hide', danger: false })) return;
    const r = await team.hideNote(t, n.id, hide); if (!r.ok) return err(r);
    toast(hide ? 'Note hidden from the team.' : 'Note is visible again.', hide ? { action: { label: 'Undo', run: async () => { const u = await team.hideNote(t, n.id, false); if (!u.ok) return err(u); toast('Note is visible again.'); draw(); } } } : {}); draw();
  }
  async function blockMember(t, m, on) {
    if (on && !await confirmSheet({ title: `Block ${m.displayName}?`, text: 'You will not see their items or notes on this phone. They are not told, nothing changes for anyone else, and you can unblock them any time. To tell the secretary, use Report.', confirm: 'Block', danger: false })) return;
    setPrefs({ teamBlocked: setBlocked(prefs(), t, m.memberId, on) });
    toast(on ? `${m.displayName} is blocked on this phone.` : `${m.displayName} is unblocked.`, on ? { action: { label: 'Undo', run: () => { setPrefs({ teamBlocked: setBlocked(prefs(), t, m.memberId, false) }); draw({ net: false }); } } } : {}); draw({ net: false });
  }
  async function removeMember(t, m) {
    if (!await confirmSheet({ title: `Remove ${m.displayName}?`, text: 'Their shared items and notes leave the team with them. This cannot be undone' + (mod2 ? ' (Hide pauses instead, and can be undone)' : '') + '. They can rejoin only with a new invite.', confirm: 'Remove' })) return;
    const r = await team.remove(t, m.memberId); if (!r.ok) return err(r); toast(`${m.displayName} removed.`); draw();
  }
  async function leaveTeam(T) {
    if (!await confirmSheet({ title: `Leave ${T.name}?`, text: 'What you shared and your notes are removed from this team. If you are the secretary, the longest-standing teammate takes over.', confirm: 'Leave' })) return;
    const r = await team.leave(T.id); if (!r.ok) return err(r); const all = { ...(prefs().teamShare || {}) }; delete all[T.id]; setPrefs({ teamShare: all, teamLast: null, teamBlocked: (b => { delete b[T.id]; return b; })({ ...(prefs().teamBlocked || {}) }) }); tid = null; toast(`You left ${T.name}.`); draw();
  }
  async function deleteTeam(T) {
    if (!await confirmSheet({ title: `Delete ${T.name}?`, text: 'This deletes the team for everyone: members, shared items, notes, invites and reports. Your own balls and games are not touched.', confirm: 'Delete team' })) return;
    const r = await team.destroy(T.id); if (!r.ok) return err(r); setPrefs({ teamLast: null }); tid = null; toast('Team deleted.'); draw();
  }
  draw();
  const offA = on('account', () => { if (body.isConnected) draw(); });
  const el = h('section', { class: 'screen list-screen tm', id: 'team' },
    h('header', { class: 'appbar' }, h('button', { class: 'icon-btn', id: 'teamBack', 'aria-label': 'Back', html: icon('back'), onclick: () => back('#/bag') }), h('h1', { class: 'title' }, 'My Team', helpDot('team', 'My Team')), chip), body);
  return { el, title: 'My Team', destroy: () => offA() };
}
