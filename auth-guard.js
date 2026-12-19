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

// Audibles (play-pick.js) are on for signed-in players. A link with ?audible=0 turns them off in this browser
// and ?audible=1 back on, remembered here before any sign-in redirect drops the link's ending.
try {
  const audible = new URLSearchParams(location.search).get('audible');
  if (audible === '1') localStorage.removeItem('qbsense_audible');
  if (audible === '0') localStorage.setItem('qbsense_audible', '0');
} catch (error) {}

onAuthStateChanged(auth, (user) => {
  if (!user && !window.qbGuestAllowed) window.location.replace('index.html');
});
