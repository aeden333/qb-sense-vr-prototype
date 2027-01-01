// Invite links (see api/referral.js and api/_referral.js).
// On every page that loads it (landing, login, home): a visit with ?ref=CODE remembers the code on this
// device; signup-code.js shows it on the sign-up form, where a code can also be typed. On the home page (index.html), once the visitor is signed in, the remembered code is sent to
// the server once, and the player's own invite link is shown: a button at the top, a card on Home and a pop-up
// (invite.js), and on the Pricing page a card with the rules and how their invites are going.
// Load it as a module after the page's other Firebase scripts.
const KEY = 'qbsense_ref';
const DAYS = 30;
const clean = (code) => {
  const raw = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return raw.length >= 3 && raw.length <= 20 ? raw : null; // a player's code has 8, an ambassador's any number
};
try {
  const code = clean(new URLSearchParams(location.search).get('ref'));
  if (code) localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
} catch (error) { /* storage blocked: the invite is not remembered */ }

const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
// Without its script or the sign-in service the tab "Invite" could not do anything.
function noTab() { const tab = document.getElementById('inviteTab'); if (tab) tab.style.display = 'none'; }
if (page === 'index.html' || page === '') start().catch((error) => { console.warn('Invites:', error.message); noTab(); });

async function start() {
  const look = import('./invite.js');
  look.catch(() => {}); // reported where it is used
  const { initializeApp, getApps, getApp } = await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js');
  const { getAuth, onAuthStateChanged } = await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js');
  const app = getApps().length ? getApp() : initializeApp({
    apiKey: 'AIzaSyDuvuM5uTaAY7tV3nazl7hZdCgC3GdxeC0',
    authDomain: 'qb-sense.firebaseapp.com',
    projectId: 'qb-sense',
    appId: '1:304842558509:web:0732a12a9ad5cd9e60bca4',
  });
  const auth = getAuth(app);
  // When the page opens, and after each log-in or sign-up on it (they do not load the page again). A new player can go
  // straight on to the checkout, and the server takes no invite from someone who already has a package.
  onAuthStateChanged(auth, (user) => {
    const old = document.getElementById('inviteCard');
    if (old) old.remove(); // the previous player's link
    look.then((invite) => invite.remove()).catch(() => {});
    if (!user) return;
    const signedIn = () => Boolean(auth.currentUser) && auth.currentUser.uid === user.uid;
    invites(user, signedIn, look).catch((error) => {
      console.warn('Invites:', error.message);
      look.then((invite) => { if (signedIn()) invite.unavailable(); }).catch(noTab);
    });
  });
}

async function invites(user, signedIn, look) {
  const call = async (body) => {
    const response = await fetch('/api/referral', {
      method: 'POST',
      keepalive: body.action === 'claim', // it arrives even if the player leaves for the checkout at once
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
      body: JSON.stringify(body),
    });
    let data = {};
    try { data = await response.json(); } catch (error) { /* not JSON */ }
    return { ok: response.ok, status: response.status, data };
  };
  // plan-gate.js asks for the first-month discount only now: an ambassador's code changes it (api/offer.js).
  try { await claim(call); } finally { window.qbCodeSent = user.uid; window.dispatchEvent(new Event('qbref')); }
  const answer = await call({ action: 'status' }), invite = await look;
  if (!signedIn()) return; // someone else logged in meanwhile
  if (!answer.ok || !answer.data.code) { invite.unavailable(); return; }
  const link = `https://qbsense.com/landing.html?ref=${encodeURIComponent(answer.data.code)}`;
  card(answer.data, link, user.uid, invite);
  invite.show(answer.data, link, user.uid);
}

// Sends the invite this player arrived with, once. A clear answer (accepted or refused) forgets it;
// a server or network problem keeps it for the next visit.
async function claim(call) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (error) { saved = null; }
  if (!saved || !clean(saved.code)) return;
  if (Date.now() - (saved.at || 0) > DAYS * 24 * 60 * 60 * 1000) { localStorage.removeItem(KEY); return; }
  const answer = await call({ action: 'claim', code: saved.code });
  if (answer.ok || (answer.status >= 400 && answer.status < 500 && answer.status !== 401)) localStorage.removeItem(KEY);
}

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  children.flat().forEach((c) => node.append(c instanceof Node ? c : document.createTextNode(String(c))));
  return node;
}
const dollars = (cents) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;

// The card on the Pricing page.
function card(s, link, uid, invite) {
  const pricing = document.getElementById('pricing');
  if (!pricing || document.getElementById('inviteCard')) return;

  const style = el('style', { textContent: `
#inviteCard{margin:0 0 18px;padding:18px 20px;border-radius:12px;background:linear-gradient(135deg,#0A1628,#0C4660);color:#fff}
#inviteCard h2{margin:0 0 6px;color:#FACC15;font-size:22px}
#inviteCard p{margin:0 0 12px;color:#E5E7EB;line-height:1.45}
#inviteCard .invite-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
#inviteCard input{flex:1 1 260px;min-width:0;padding:10px 12px;border-radius:8px;border:1px solid #334155;background:#0F172A;color:#fff;font-size:14px}
#inviteCard button{padding:10px 16px;border:0;border-radius:8px;font-weight:800;cursor:pointer;background:#FACC15;color:#0A1628}
#inviteCard button.ghost{background:transparent;color:#fff;border:1px solid #4A5F88}
#inviteCard .invite-stats{display:flex;gap:18px;flex-wrap:wrap;margin-top:12px;font-size:14px;color:#D1D5DB}
#inviteCard .invite-stats b{color:#fff;font-size:18px;margin-right:4px}
#inviteCard .invite-note{margin:10px 0 0;font-size:13px;color:#CBD5E1}` });

  const input = el('input', { type: 'text', value: link, readOnly: true, ariaLabel: 'Your invite link' });
  input.addEventListener('focus', () => input.select());
  const status = el('span', { role: 'status', style: 'font-size:13px;color:#BBF7D0' });
  const copy = el('button', { type: 'button', textContent: 'Copy link' });
  copy.addEventListener('click', () => invite.copyLink(link, input, uid, 'pricing', (text) => {
    status.textContent = text;
    setTimeout(() => { status.textContent = ''; }, 2500);
  }));
  const row = el('div', { className: 'invite-row' }, input, copy);
  if (navigator.share) {
    const share = el('button', { type: 'button', className: 'ghost', textContent: 'Share' });
    share.addEventListener('click', () => invite.shareLink(link, uid, 'pricing'));
    row.append(share);
  }
  row.append(status);

  // A quarter of the player's own package: Rookie $20 -> $15, Varsity $30 -> $22.50, All-Pro $75 -> $56.25.
  // Yearly players: the rewards add up and come off the next yearly bill (Varsity, 3 friends: $300 - $22.50 = $277.50).
  const yearlyBill = s.yearly && s.rewardCents && s.billPriceCents;
  const reward = yearlyBill
    ? `: ${dollars(s.rewardCents)} off your next yearly bill for each friend. Rewards add up: 3 friends who buy take ${dollars(s.rewardCents * 3)} off, so you pay ${dollars(Math.max(0, s.billPriceCents - s.rewardCents * 3))} instead of ${dollars(s.billPriceCents)}`
    : s.rewardCents
      ? `: your next month is ${dollars(s.rewardCents * 3)} instead of ${dollars(s.rewardCents * 4)}`
      : ' (Rookie $15 instead of $20, Varsity $22.50 instead of $30, All-Pro $56.25 instead of $75)';
  const stat = (n, label) => el('span', {}, el('b', { textContent: String(n) }), label);
  const notes = [];
  if (s.waiting) notes.push(s.rewardCents
    ? `${s.waiting} reward${s.waiting > 1 ? 's are' : ' is'} being added to your account.`
    : `${s.waiting} reward${s.waiting > 1 ? 's are' : ' is'} saved for you: ${s.waiting > 1 ? 'they go' : 'it goes'} on as soon as you choose a package.`);
  if (s.credited) notes.push(`${dollars(s.creditCents)} in credit has gone on your account so far. It comes off your next bills.`);

  const box = el('div', { id: 'inviteCard' },
    style,
    el('h2', { textContent: 'Invite a friend, get 25% off a month' }),
    el('p', { textContent: `Share your link. When a friend signs up with it and buys a package, you get 25% off a month of your package${reward}.${yearlyBill ? '' : ' Every friend who buys takes another 25% off a month.'}` }),
    row,
    el('div', { className: 'invite-stats' }, stat(s.joined, 'signed up'), stat(s.bought, 'bought a package')),
    ...notes.map((text) => el('p', { className: 'invite-note', textContent: text })),
    el('p', { className: 'invite-note', textContent: 'The friend needs a new account made with your link. The reward is a credit on your QB Sense subscription, not cash.' }),
  );
  const grid = pricing.querySelector('.pricing-grid');
  if (grid) grid.before(box); else pricing.prepend(box);
}
