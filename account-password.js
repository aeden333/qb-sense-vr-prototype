// A password for players who joined with Google, set in Settings on the home page. The iPhone app needs it: Google
// does not allow its sign-in inside an app (see app-mode.js, which links here with index.html?set-password).
// "Forgot password" is not enough for them: the site cannot tell whether that email was really sent.
import { getApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged, GoogleAuthProvider, updatePassword, signInWithEmailAndPassword, reauthenticateWithPopup } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const auth = getAuth(getApp());
const box = document.querySelector('.qb-set-box'), foot = box && box.querySelector('.qb-set-foot');
let asked = new URLSearchParams(location.search).has('set-password'); // came here to set one
let section = null;

const ERRORS = {
  'auth/weak-password': 'Choose a password with at least 6 characters.',
  'auth/password-does-not-meet-requirements': 'Choose a longer password with letters and numbers.',
  'auth/user-mismatch': 'That was a different Google account. Choose the one you use for QB Sense.',
  'auth/popup-closed-by-user': 'The Google window was closed. Try again.',
  'auth/cancelled-popup-request': 'The Google window was closed. Try again.',
  'auth/popup-blocked': 'Your browser blocked the Google window. Allow pop-ups, then try again.',
  'auth/network-request-failed': 'No connection. Check your internet and try again.',
  'auth/too-many-requests': 'Too many tries. Wait a minute, then try again.',
};
const has = (user, provider) => user.providerData.some((p) => p.providerId === provider);

function draw(user) {
  if (section) { section.remove(); section = null; }
  const password = has(user, 'password');
  if (!foot || !user.email || (password && !asked) || !(password || has(user, 'google.com'))) return;
  section = document.createElement('form');
  section.className = 'qb-set-account';
  section.innerHTML = `<style>.qb-set-account p{margin:0 0 10px;color:#CBD5E1;font-size:14px;line-height:1.45}.qb-set-account b{overflow-wrap:anywhere}
.qb-set-account input{box-sizing:border-box;width:100%;padding:11px 12px;border:1px solid rgba(148,163,184,.35);border-radius:8px;background:#13233D;color:#fff;font:600 16px system-ui,Arial,sans-serif}
.qb-set-account button{margin:10px 8px 0 0;padding:11px 16px;border:0;border-radius:8px;background:#FACC15;color:#0A1628;font:800 14px system-ui,Arial,sans-serif;cursor:pointer}
.qb-set-account button:disabled{opacity:.55}.qb-set-account [role=status]{min-height:20px;margin:10px 0 0;font-weight:700}</style>
<h3>Account</h3><p data-text></p><div data-fields><input type="email" autocomplete="username" readonly hidden><input type="password" autocomplete="new-password" minlength="6" required placeholder="New password" aria-label="New password">
<button type="submit">Save password</button><button type="button" data-confirm hidden>Confirm with Google</button></div><p role="status"></p>`;
  const find = (selector) => section.querySelector(selector);
  const text = find('[data-text]'), status = find('[role=status]'), input = find('input[type=password]'), save = find('[type=submit]'), confirm = find('[data-confirm]');
  const say = (words, good) => { status.textContent = words; status.style.color = good ? '#86EFAC' : '#FCA5A5'; };
  const email = document.createElement('b');
  email.textContent = user.email;
  find('input[type=email]').value = user.email;
  const done = (words) => { find('[data-fields]').remove(); text.replaceChildren(words, email, ' and your password.' + (has(user, 'google.com') ? ' Google keeps working too.' : '')); };
  if (password) done('Your account already has a password. Log in with ');
  else text.replaceChildren('You log in with Google (', email, '). Set a password to also log in with your email, for example in the QB Sense app.');

  async function link() {
    if (input.value.length < 6) { say(ERRORS['auth/weak-password']); return; }
    save.disabled = confirm.disabled = true;
    say('Saving…', true);
    try {
      // Not linkWithCredential: Firebase treats that as a new sign-up and refuses the email the account already has.
      await updatePassword(user, input.value);
      // Only say it is saved once logging in with it has really worked. It is the same account, so nothing else changes.
      await signInWithEmailAndPassword(auth, user.email, input.value);
      if (window.qbTrack) window.qbTrack('password_added', {});
      done('Password saved. You can now log in with ');
      say('', true);
      return;
    } catch (error) {
      // Firebase wants a fresh sign-in before it changes how someone logs in.
      if (error.code === 'auth/requires-recent-login') { save.hidden = true; confirm.hidden = false; say('One more step: confirm with Google that it’s you.', true); }
      else say(ERRORS[error.code] || `That did not work (${error.code || error.message}). Try again, or email hello@qbsense.com.`);
    }
    save.disabled = confirm.disabled = false;
  }
  section.addEventListener('submit', (event) => { event.preventDefault(); if (!save.hidden) link(); });
  confirm.addEventListener('click', async () => {
    const google = new GoogleAuthProvider();
    google.setCustomParameters({ login_hint: user.email });
    try { await reauthenticateWithPopup(user, google); } catch (error) { say(ERRORS[error.code] || 'Google could not confirm it. Try again.'); return; }
    save.hidden = false; confirm.hidden = true;
    link();
  });
  foot.before(section);
}

onAuthStateChanged(auth, (user) => {
  if (!user) {
    if (section) { section.remove(); section = null; }
    const message = document.getElementById('authMessage');
    if (asked && message) { if (window.qbAuthTab) window.qbAuthTab('login'); message.textContent = 'Tap Continue with Google first. Then you can set your password.'; message.style.color = '#14532D'; document.getElementById('googleSignIn').scrollIntoView({ block: 'center' }); }
    return;
  }
  draw(user);
  if (!asked || !section) return;
  document.getElementById('settingsButton').click();
  section.scrollIntoView({ block: 'center' });
  const input = section.querySelector('input[type=password]');
  if (input) input.focus();
  asked = false;
  history.replaceState(null, '', location.pathname + location.hash);
});
