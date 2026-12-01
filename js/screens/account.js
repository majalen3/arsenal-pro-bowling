// Me → Account (optional; DECISIONS 2026-10-31). Never shown during scoring and never required: everything works signed out.
// Sign-in flow: credentials → (if this phone has data) a choice: add it to the account, or Not now (signs out again).
import { h, toast, sheet } from '../ui.js';
import { on, objGet, rawGet, rawSet } from '../store.js';
import * as hub from '../hub.js';
import { account } from '../account.js';
import { EMAIL_RE, passwordProblem } from '../data/account.js';
import { isoDay } from '../data/schema.js';

const localCounts = () => { const db = hub.db; if (!db) return { balls: 0, games: 0, events: 0, unsynced: 0 };
  const P = db.projection(), ev = db.events(); return { balls: Object.keys(P.owned).length, games: P.games.length, events: ev.length, unsynced: ev.filter(e => !e.synced).length }; };
const hasData = c => c.balls + c.games > 0;
export const alreadyInAccount = (sess, db = hub.db) => !!(sess && db && db.meta.accountBinding && db.meta.accountBinding === sess.user.id && !db.meta.privacyConflict && db.events().every(e => e.synced));
// o10 (v89): no more silent sign-outs. A sign-out the bowler did not tap (a 401 from sync after a password reset on another
// phone) and a deleted account both leave a lasting line on the signed-out card until they tap OK.
export const NOTICE_KEY = 'ap_signout_notice';
export const NOTICE_TEXT = { lost: 'You were signed out on this phone. That happens after a password reset, or when the account is signed out or deleted on another device. Everything on this phone is still here.', deleted: 'Your account and its server copy were deleted. Everything on this phone is still here.' };
export function setNotice(why) { if (why) rawSet(NOTICE_KEY, JSON.stringify({ why, at: Date.now() })); else rawSet(NOTICE_KEY, ''); }
export function signedOutNotice() { try { const n = JSON.parse(rawGet(NOTICE_KEY) || 'null'); return n && NOTICE_TEXT[n.why] || null; } catch (_) { return null; } }
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// Alpha fix 9 (v85): the key is shown once, so leaving without "I saved it" (scrim, Esc, back, closing the tab) is guarded:
// the browser asks before unloading, and closing the sheet shows it once more with a warning. The second close is final.
function showRecoveryKey(key, done, again = false) {
  let saved = false;
  const guard = e => { e.preventDefault(); e.returnValue = ''; return ''; };
  addEventListener('beforeunload', guard);
  const s = sheet({ title: again ? 'Recovery key not saved yet' : 'Save your recovery key', id: 'recKeySheet', onClose: () => {
    removeEventListener('beforeunload', guard);
    if (!saved && !again) { setTimeout(() => showRecoveryKey(key, done, true), 300); return; }
    done && done(); }, body: h('div', { class: 'stack' },
    again ? h('p', { class: 'fld-err', id: 'recWarn', role: 'alert', text: 'You closed this before tapping I saved it. Without this key a forgotten password cannot be reset. This is the last time it is shown.' }) : null,
    h('p', { text: 'If you forget your password, this key is the only way back in (there is no email reset). Keep it somewhere safe, like a password manager. It will not be shown again.' }),
    h('code', { class: 'code', id: 'recKey', text: key }),
    h('button', { class: 'btn ghost block', id: 'recCopy', onclick: async () => { try { await navigator.clipboard.writeText(key); toast('Recovery key copied'); } catch (e) { toast('Copy failed. Select the key and copy it.', { kind: 'bad' }); } } }, 'Copy key'),
    h('button', { class: 'btn primary block', id: 'recDone', onclick: () => { saved = true; s.close(); } }, 'I saved it')) });
}

// Shown right after sign-in when this phone has its own data, and again on Me if the app closed before a choice.
export function chooseMigration(after = () => {}) {
  const c = localCounts(), a = account.session(); if (!a) return;
  const s = sheet({ title: 'This phone\u2019s data', id: 'migSheet', body: h('div', { class: 'stack' },
    h('p', { text: `This phone has ${plural(c.balls, 'ball')} and ${plural(c.games, 'game')} saved. Add them to ${a.user.email}? They stay on this phone either way, and your account history will also arrive. If this phone and the account disagree, we will ask you to review before anything is merged. Some settings cannot be recovered this way.` }),
    h('button', { class: 'btn primary block', id: 'migAdd', onclick: () => { if (!account.confirm() || account.session()?.pending) { toast('Sign in to the original account for this browser. Nothing was copied.', { kind:'bad' }); return; } s.close(); toast('Signed in. Adding this phone\u2019s data to your account\u2026'); after(); } }, 'Add this phone\u2019s data to my account'),
    h('button', { class: 'btn ghost block', id: 'migNot', onclick: async () => { s.close(); await account.logout(); toast('Not signed in. Nothing was shared.'); after(); } }, 'Not now (stay signed out)')) });
}

function authSheet(mode0, after) {
  let mode = mode0;
  const err = h('p', { class: 'small fld-err', id: 'acctErr', role: 'alert' });
  const email = h('input', { id: 'acctEmail', type: 'email', inputmode: 'email', autocomplete: 'username', autocapitalize: 'off', spellcheck: 'false', required: '' });
  const pass = h('input', { id: 'acctPass', type: 'password', required: '', minlength: '8' });
  const key = h('input', { id: 'acctRecKey', autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false' });
  const form = h('form', { class: 'stack', id: 'acctForm', novalidate: '' });
  const submit = h('button', { class: 'btn primary block', type: 'submit', id: 'acctSubmit' });
  // Alpha fix 2 (v85): a cold start / 5xx / timeout says so and offers one-tap Try again (same email and password).
  const retry = h('button', { class: 'btn block', type: 'button', id: 'acctRetry', hidden: true, onclick: () => form.requestSubmit ? form.requestSubmit() : form.onsubmit(new Event('submit')) }, 'Try again');
  const title = { signin: 'Sign in', create: 'Create account', recover: 'Reset password' };
  const s = sheet({ title: 'Account', id: 'acctSheet', body: form });
  function paint() {
    form.innerHTML = ''; err.textContent = ''; retry.hidden = true;
    pass.autocomplete = mode === 'signin' ? 'current-password' : 'new-password';
    submit.textContent = title[mode];
    form.append(h('h3', { class: 'card-title', id: 'acctMode', text: title[mode] }),
      h('label', { class: 'fld' }, h('span', { text: 'Email' }), email));
    if (mode === 'recover') form.append(h('label', { class: 'fld' }, h('span', { text: 'Recovery key' }), key));
    form.append(h('label', { class: 'fld' }, h('span', { text: mode === 'signin' ? 'Password' : 'New password (8+ characters)' }), pass), err, retry, submit);
    if (mode === 'create') form.append(h('p', { class: 'small muted', text: 'Your email is only your sign-in name: no newsletters, no sharing. Your password is stored scrambled (scrypt); nobody can read it.' }));
    const sw = (m, label, id) => h('button', { class: 'btn ghost block', type: 'button', id, onclick: () => { mode = m; paint(); } }, label);
    if (mode !== 'signin') form.append(sw('signin', 'I have an account: sign in', 'acctToSignin'));
    if (mode !== 'create' && !objGet('ap_sync_guard')?.account) form.append(sw('create', 'Create an account', 'acctToCreate'));
    if (mode === 'signin') form.append(sw('recover', 'Forgot password? Use your recovery key', 'acctToRecover'));
  }
  form.onsubmit = async e => {
    e.preventDefault(); err.textContent = ''; retry.hidden = true;
    const em = email.value.trim().toLowerCase(), pw = pass.value;
    if (!EMAIL_RE.test(em)) { err.textContent = em ? 'That email address does not look right. Check it and try again.' : 'Enter your email address.'; email.focus(); return; }
    const pp = mode !== 'signin' && passwordProblem(pw); if (pp) { err.textContent = pp; pass.focus(); return; }
    if (mode === 'signin' && !pw) { err.textContent = 'Enter your password.'; pass.focus(); return; }
    if (mode === 'recover' && !key.value.trim()) { err.textContent = 'Enter your recovery key.'; key.focus(); return; }
    await hub.ready();
    const pending = localCounts().events > 0;
    submit.disabled = true; submit.textContent = 'Working\u2026';
    const r = mode === 'create' ? await account.signup(em, pw, { pending }) : mode === 'recover' ? await account.recover(em, key.value.trim(), pw, { pending }) : await account.login(em, pw, { pending });
    submit.disabled = false; submit.textContent = title[mode];
    if (!r.ok) { err.textContent = r.error; err.dataset.kind = r.waking ? 'waking' : 'auth'; retry.hidden = !r.waking; return; }
    pass.value = ''; s.close();
    // o10 (v89): signing back in to the account this phone already belongs to, with nothing waiting to upload, no longer re-asks
    // "Add this phone's data?" (it is already there). Any other case still asks first.
    const already = pending && mode !== 'create' && alreadyInAccount(r.session);
    const next = () => { if (already && account.confirm() && !account.session()?.pending) { toast('Signed in. This phone\u2019s data is already in this account.'); after(); return; }
      if (pending) chooseMigration(after); else { toast(mode === 'create' ? 'Account created. Signed in.' : 'Signed in. Getting your data\u2026'); after(); } };
    if (r.recoveryKey) showRecoveryKey(r.recoveryKey, next); else next();
  };
  paint(); setTimeout(() => email.focus(), 50);
}

function signOutSheet(after) {
  const c = localCounts();
  const s = sheet({ title: 'Sign out', id: 'soSheet', body: h('div', { class: 'stack' },
    h('p', { text: 'The account keeps only changes its server acknowledged. This phone keeps all local history; export a backup before removing browser storage.' }),
    h('button', { class: 'btn primary block', id: 'soKeep', onclick: async () => { s.close(); await account.logout(); toast('Signed out. Kept on this phone only; account sync paused.'); after(); } }, 'Sign out, keep data on this phone'),
    h('p', { class:'small muted', id:'soWait', text:'Keeping this phone’s history pauses sync. It is not copied to a backup code or another account. Download a backup in Me before clearing browser storage.' })) });
}

function deleteSheet(after) {
  const pass = h('input', { id: 'delPass', type: 'password', autocomplete: 'current-password' });
  const err = h('p', { class: 'small fld-err', id: 'delErr', role: 'alert' });
  const btn = h('button', { class: 'btn danger block', type: 'submit', id: 'delConfirm' }, 'Delete my account');
  const s = sheet({ title: 'Delete account', id: 'delSheet', body: h('form', { class: 'stack', onsubmit: async e => {
    e.preventDefault(); if (!pass.value) { err.textContent = 'Enter your password to confirm.'; return; }
    btn.disabled = true; const r = await account.remove(pass.value); btn.disabled = false;
    // Alpha fix 1 (v85): a wrong password keeps you signed in, says so, and clears the field for another try.
    if (!r.ok) { err.textContent = r.error; err.dataset.kind = r.wrongPassword ? 'password' : r.waking ? 'waking' : 'other';
      if (r.signedOut) { s.close(); toast(r.error, { kind: 'bad' }); after(); return; }
      if (r.wrongPassword) { pass.value = ''; pass.focus(); } return; }
    s.close(); setNotice('deleted'); toast('Account and its server copy deleted. This phone still has your data.'); after(); } },
    h('p', { text: 'This deletes your account, every sign-in, and the copy of your data on the server. It cannot be undone. Data on this phone stays until you remove it.' }),
    h('label', { class: 'fld' }, h('span', { text: 'Password' }), pass), err, btn) });
}

async function exportData() {
  const r = await account.exportAll(); if (!r.ok) { toast(r.error, { kind: 'bad' }); return; }
  const blob = new Blob([JSON.stringify(r.data, null, 1)], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `pinwraith-account-${isoDay(new Date())}.json` });
  a.hidden = true; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast('Account export saved.');
}

export function accountCard() {
  const card = h('div', { class: 'card', id: 'accountCard' });
  function paint() {
    const s = account.session(); card.innerHTML = '';
    if (!s) {
      const n = signedOutNotice();
      card.append(h('h2', { class: 'card-title', text: 'Account (optional)' }),
        n ? h('div', { class: 'acct-notice', id: 'acctNotice', role: 'status' }, h('p', { class: 'small', text: n }),
          h('button', { class: 'btn ghost sm', id: 'acctNoticeOk', onclick: () => { setNotice(null); paint(); } }, 'OK')) : null,
        h('p', { class: 'small', id: 'acctPitch', text: 'Optional account sync. This browser keeps one private account history; switching to another account is blocked to avoid mixing data. Everything works locally without an account.' }),
        h('div', { class: 'btn-grid' }, h('button', { class: 'btn primary', id: 'acctSignIn', onclick: () => authSheet('signin', paint) }, 'Sign in'),
          !objGet('ap_sync_guard')?.account ? h('button', { class: 'btn ghost', id: 'acctCreate', onclick: () => authSheet('create', paint) }, 'Create account') : null));
      return;
    }
    if (signedOutNotice()) setNotice(null);
    card.append(h('div', { class: 'card-h' }, h('h2', { class: 'card-title', text: 'Account' }), h('span', { class: 'pill gold', id: 'acctPill', text: s.pending ? 'Waiting' : 'Signed in' })),
      h('p', { class: 'small', id: 'acctWho', text: `Signed in as ${s.user.email}. ${s.pending ? "Sync is paused until you choose whether to add this phone’s data." : "This phone is syncing with your account. Backup and sync status are under Your data."}` }));
    if (s.pending) card.append(h('button', { class: 'btn primary block', id: 'acctFinish', onclick: () => chooseMigration(paint) }, 'Finish signing in'));
    card.append(h('div', { class: 'btn-grid' },
      h('button', { class: 'btn ghost', id: 'acctExport', onclick: exportData }, 'Export my data'),
      h('button', { class: 'btn ghost', id: 'acctSignOut', onclick: () => signOutSheet(paint) }, 'Sign out')),
      h('p', {class:'small muted',id:'acctExportScope',text:'This download is a private copy of what the server has for your account and team. It is not a backup you can restore in the app. Also download this phone’s backup below if you want a file you can restore.'}),
      h('details', { class: 'tn-more', id: 'acctMore' }, h('summary', { text: 'Delete account' }),
        h('button', { class: 'btn ghost block', id: 'acctDelete', onclick: () => deleteSheet(paint) }, 'Delete account and server data')));
  }
  paint();
  const off = on('account', () => { if (card.isConnected) paint(); else off(); });
  return card;
}
