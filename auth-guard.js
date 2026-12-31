// Sends signed-out visitors to the sign-in screen. This only guards the pages in the browser;
// anything that costs money or holds private data must also check the token on the server.
import { initializeApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const app = initializeApp({
  apiKey: 'AIzaSyDuvuM5uTaAY7tV3nazl7hZdCgC3GdxeC0',
  authDomain: 'qb-sense.firebaseapp.com',
  projectId: 'qb-sense',
  appId: '1:304842558509:web:0732a12a9ad5cd9e60bca4'
});
const auth = getAuth(app);

window.qbGetIdToken = async () => {
  await auth.authStateReady();
  return auth.currentUser ? auth.currentUser.getIdToken() : null;
};

// Guest mode: the landing page's "Play a drill now" button opens read-throw.html?guest=1, so a visitor
// can play one Read & Throw series before making an account. plan-gate.js shows the guest banner and,
// after the series, the sign-up card.
const page = (location.pathname.split('/').pop() || '').toLowerCase();
window.qbGuestAllowed = page === 'read-throw.html' && new URLSearchParams(location.search).has('guest');

// The day-after reminder email (api/reminder-email.js) goes to players who have an account: signed out, they get the
// log-in form, and index.html brings them back to this drill. The email's tags stay on the address.
const query = new URLSearchParams(location.search);
const loginFirst = () => { query.set('back', page); return `index.html?${query}#login`; };

onAuthStateChanged(auth, (user) => {
  if (!user && !window.qbGuestAllowed && query.get('utm_source') === 'reminder_email') { window.location.replace(loginFirst()); return; }
  // An account from before sign-up asked for the age: the start page asks once and leads back here. Sent there only once per
  // visit, so nobody goes around in circles without a connection.
  if (user && window.top === window && Date.parse(user.metadata.creationTime) < Date.UTC(2026, 11, 31)) {
    try {
      if (page !== 'accounts.html' && !localStorage.getItem(`qbsense_age_ok_${user.uid}`) && !sessionStorage.getItem('qbsense_age_sent')) {
        sessionStorage.setItem('qbsense_age_sent', '1');
        window.location.replace(loginFirst());
        return;
      }
    } catch (error) { /* storage blocked: the start page asks */ }
  }
  // Somebody who opened the weekly challenge comes back to it after signing in.
  if (!user && !window.qbGuestAllowed) window.location.replace(page === 'read-throw.html' && new URLSearchParams(location.search).has('challenge') ? 'index.html#challenge' : 'index.html');
});
