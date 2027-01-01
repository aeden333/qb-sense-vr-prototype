// "Delete my account" at the end of Settings on the home page. Apple requires it inside the iPhone app.
// The player confirms with their password (or with Google, on the website). api/delete-account.js then ends the
// subscription and deletes the account with everything saved on it; this page clears what this device keeps.
import { getApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged, signOut, EmailAuthProvider, GoogleAuthProvider, reauthenticateWithCredential, reauthenticateWithPopup } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const auth = getAuth(getApp());
const foot = document.querySelector('.qb-set-box .qb-set-foot');
let section = null, finished = false;

const WRONG = 'That password is not right. Try again, or use "Forgot password?" on the login screen.';
const ERRORS = {
  'auth/wrong-password': WRONG, 'auth/invalid-credential': WRONG, 'auth/invalid-login-credentials': WRONG,
  'auth/user-mismatch': 'That was a different Google account. Choose the one you use for QB Sense.',
  'auth/popup-closed-by-user': 'The Google window was closed. Nothing was deleted.',
  'auth/cancelled-popup-request': 'The Google window was closed. Nothing was deleted.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups, then try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/too-many-requests': 'Too many tries. Wait a few minutes, then try again.',
};

// --- What this device keeps. Other players may use the same device, so theirs stays. ---
const RESULTS = /^qbsense_\w+_results$/;
// Not marked with a player's name: only cleared if nobody else has results here (or, for plays, if they are saved to this account).
const SHARED = ['qbsense_rep_log', 'qbsense_clips', 'qbsense_latest_result', 'qbsense_challenge_beat',
  ...['qbsense_pocket_best_score', 'qbsense_blitz3d_best_streak'].flatMap((key) => [key, `${key}_5v5`])];
const PLAYS = ['qbsense_plays_sync', ...['team', 'seven', 'flag'].flatMap((mode) => [`qbsense_${mode}_playbook`, `qbsense_${mode}_playbook_active`])];
const OWN = ['qbsense_user', 'qbsense_signup', 'qbsense_remember_email', 'qbsense_checkout', 'qbsense_asked_parent', 'qbsense_quote_sent', 'qbsense_ref', 'qbsense_has_package'];

// Deletes the records marked with this player from a browser database, if this device has it.
const eraseFrom = (name, index, value) => new Promise((resolve) => {
  const request = indexedDB.open(name);
  request.onupgradeneeded = () => request.transaction.abort(); // not on this device: do not make it
  request.onerror = request.onblocked = () => resolve();
  request.onsuccess = () => {
    const database = request.result, stores = [...database.objectStoreNames];
    const end = () => { database.close(); resolve(); };
    if (!stores.length) { end(); return; }
    const work = database.transaction(stores, 'readwrite');
    work.oncomplete = work.onabort = end;
    for (const store of stores.map((s) => work.objectStore(s))) {
      if (!index) { store.clear(); continue; }
      if (!store.indexNames.contains(index)) continue;
      store.index(index).openKeyCursor(IDBKeyRange.only(value)).onsuccess = (event) => {
        const cursor = event.target.result;
        if (cursor) { store.delete(cursor.primaryKey); cursor.continue(); }
      };
    }
  };
});

async function clearDevice({ uid, email }) {
  let others = false, myPlays = false;
  try { myPlays = JSON.parse(localStorage.getItem('qbsense_plays_sync')).owner === uid; } catch (error) { /* plays not saved to an account */ }
  for (const key of Object.keys(localStorage)) {
    if (key.endsWith(`_${uid}`)) { localStorage.removeItem(key); continue; }
    if (!RESULTS.test(key)) continue;
    let list = [];
    try { list = JSON.parse(localStorage.getItem(key)); } catch (error) { /* unreadable: goes too */ }
    const rest = Array.isArray(list) ? list.filter((r) => r && r.email && r.email !== email) : [];
    if (rest.length) { others = true; localStorage.setItem(key, JSON.stringify(rest)); } else localStorage.removeItem(key);
  }
  // Badges are kept per player, an unfinished weekly challenge for one player.
  try {
    const badges = JSON.parse(localStorage.getItem('qbsense_badges'));
    if (badges) { delete badges[email]; localStorage.setItem('qbsense_badges', JSON.stringify(badges)); }
  } catch (error) { localStorage.removeItem('qbsense_badges'); }
  try { if (JSON.parse(localStorage.getItem('qbsense_challenge_try')).email === email) localStorage.removeItem('qbsense_challenge_try'); } catch (error) { /* none here */ }
  // The defense that beat him in his first drill (first-drill.js).
  try { if (JSON.parse(localStorage.getItem('qbsense_first_drill')).uid === uid) localStorage.removeItem('qbsense_first_drill'); } catch (error) { /* none here */ }
  [...OWN, ...(others ? [] : SHARED), ...(others && !myPlays ? [] : PLAYS)].forEach((key) => localStorage.removeItem(key));
  if (!window.indexedDB) return;
  await Promise.all([eraseFrom('qbsense_replays', 'user', email), eraseFrom('qbsense_playbooks', 'coachEmail', email),
    eraseFrom('qbsense_coach_data', 'coachEmail', email), others && !myPlays ? null : eraseFrom('qbsense_team_playbook')]);
}

window.qbClearDevice = clearDevice; // also after "under 13" (index.html)

// --- The part in Settings ---
function draw(user) {
  if (section) { section.remove(); section = null; }
  if (!foot || !user) return;
  const has = (provider) => user.providerData.some((p) => p.providerId === provider);
  const password = has('password'), google = has('google.com') && !window.qbApp; // Google does not allow its sign-in inside an app
  const own = section = document.createElement('form');
  own.className = 'qb-set-delete';
  own.innerHTML = `<style>.qb-set-delete{color:#CBD5E1;font-size:14px;line-height:1.45}.qb-set-delete p{margin:0 0 10px}.qb-set-delete b{color:#fff;overflow-wrap:anywhere}
.qb-set-delete ul{margin:0 0 12px;padding-left:18px}.qb-set-delete li{margin:0 0 6px}.qb-set-delete a{color:#93C5FD}
.qb-set-delete input{box-sizing:border-box;width:100%;padding:11px 12px;border:1px solid rgba(148,163,184,.35);border-radius:8px;background:#13233D;color:#fff;font:600 16px system-ui,Arial,sans-serif}
.qb-set-delete button{min-height:44px;margin:10px 8px 0 0;padding:11px 16px;border:1px solid transparent;border-radius:8px;background:#DC2626;color:#fff;font:800 14px system-ui,Arial,sans-serif;cursor:pointer}
.qb-set-delete button.quiet{background:transparent;border-color:rgba(148,163,184,.35);color:#CBD5E1}.qb-set-delete button.open{margin-top:2px;border-color:rgba(248,113,113,.5);color:#FCA5A5;background:transparent}
.qb-set-delete button:disabled{opacity:.55}.qb-set-delete [hidden]{display:none}.qb-set-delete [role=status]{margin:10px 0 0;font-weight:700}</style>
<h3>Delete account</h3><button type="button" class="open">Delete my account</button>
<div data-ask hidden><p>This deletes <b data-email></b> right away. It cannot be undone.</p><ul>
<li>Your results, badges, saved plays and invite rewards go too.</li>
<li data-paid hidden>If you have a package, it ends now. No more bills, but no refund for the days left. First payment less than 14 days ago? Email hello@qbsense.com to get it back.</li>
<li data-team hidden>You leave your team. If you coach it, your players keep their package, but nobody can manage the team.</li>
<li>We keep payment records and quote requests as our <a href="privacy.html">Privacy Policy</a> says.</li></ul>
<input type="email" autocomplete="username" readonly hidden><input type="password" autocomplete="current-password" placeholder="Your password" aria-label="Your password, to confirm">
<button type="submit">Delete forever</button><button type="button" data-google>Confirm with Google and delete</button><button type="button" class="quiet" data-keep>Keep my account</button></div><p role="status"></p>`;
  const find = (selector) => own.querySelector(selector);
  const ask = find('[data-ask]'), open = find('.open'), input = find('input[type=password]'), status = find('[role=status]'), buttons = own.querySelectorAll('[data-ask] button');
  const say = (words, good) => { status.textContent = words; status.style.color = good ? '#86EFAC' : '#FCA5A5'; if (words) requestAnimationFrame(() => status.scrollIntoView({ block: 'nearest' })); }; // after lang.js has translated it
  find('[data-email]').textContent = find('input[type=email]').value = user.email || 'your account';
  input.hidden = find('[type=submit]').hidden = !password;
  find('[data-google]').hidden = !google;
  if (password && google) { find('[data-google]').textContent = 'Use Google instead'; find('[data-google]').className = 'quiet'; }
  const show = (on) => { ask.hidden = !on; open.hidden = on; input.value = ''; say(''); if (on) ask.scrollIntoView({ block: 'nearest' }); };
  open.addEventListener('click', async () => {
    // What only concerns some players. Asked fresh each time: in the app a player may just have paid in Safari.
    open.disabled = true;
    const claims = await user.getIdTokenResult(true).then((r) => r.claims, () => ({ subscription: true, team: true }));
    open.disabled = false;
    find('[data-paid]').hidden = !claims.subscription;
    find('[data-team]').hidden = !claims.team;
    show(true);
    if (window.qbTrack) window.qbTrack('account_delete_open', {});
  });
  find('[data-keep]').addEventListener('click', () => show(false));

  async function remove(confirm) {
    buttons.forEach((b) => { b.disabled = true; });
    say('Deleting…', true);
    try {
      await confirm();
      const result = await fetch('/api/delete-account', { method: 'POST', headers: { Authorization: `Bearer ${await user.getIdToken()}` } });
      const answer = await result.json().catch(() => ({}));
      if (!result.ok || !answer.ok) throw new Error(answer.error || 'The server did not answer. Try again in a minute.');
      finished = true;
      await clearDevice(user).catch(() => {});
      if (window.qbTrack) window.qbTrack('account_deleted', {});
      ask.remove();
      say('Your account is deleted. Thanks for training with QB Sense.', true);
      await signOut(auth).catch(() => {});
      return;
    } catch (error) {
      say(ERRORS[error.code] || (error.code ? `That did not work (${error.code}). Nothing was deleted.` : error.message === 'Failed to fetch' || error.message === 'Load failed' ? ERRORS['auth/network-request-failed'] : error.message));
    }
    buttons.forEach((b) => { b.disabled = false; });
  }
  own.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!password || find('[type=submit]').disabled) return;
    if (!input.value) { say('Enter your password to confirm.'); return; }
    remove(() => reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, input.value)));
  });
  find('[data-google]').addEventListener('click', () => {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ login_hint: user.email });
    remove(() => reauthenticateWithPopup(user, provider));
  });
  foot.before(own);
}

// After a deletion the message stays until somebody logs in again.
onAuthStateChanged(auth, (user) => { if (user) finished = false; if (!finished) draw(user); });
