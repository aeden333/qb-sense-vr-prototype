// Package access. Reads the signed-in player's package, which api/stripe-webhook.js saves on the
// account when they subscribe, and locks what the package does not include:
//   Rookie   (starter) - the 2D drills, playbook uploads, results and progress
//   Varsity  (pro)     - everything in Rookie plus the 3D drills (no VR)
//   All-Pro  (team)    - everything in Varsity plus VR (Live Training, Coach Mode) and Players
// Coach & Team is quote-only (quote-request.js); a quoted group is given the team package.
// Signed in with no package: results and progress, plus a free sample of 3 drills: first a 5-rep Read &
// Throw series, then 2 drills of their choice, 2D or 3D.
// These locks stop normal use in the browser. Anything that costs money (AI playbook conversion) is
// also checked on the server, since a page's files can always be opened directly.
//
// Load it as a module after the page's other Firebase scripts (auth-guard.js, or the sign-in script
// on index.html), so it shares their Firebase app.
import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, getIdTokenResult, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

// The pause switch. false = packages are paused: nothing is locked, there are no badges or free-sample
// counts, and everyone can use every drill and feature. true = packages are on and locked as above.
// When turning packages back on, also set PAYMENTS_ON in pricing-checkout.js and PACKAGES_ON in
// api/convert-play.js, and reactivate the Stripe payment links.
const PACKAGES_ON = true;

// Admin accounts: full access (the All-Pro package) without paying. These are Firebase user IDs (Firebase
// console > Authentication > Users > User UID), not emails. Keep the same list in api/convert-play.js.
const ADMIN_UIDS = new Set([
  'cWFX3I95tQWpMtypBirblOtLSBg1', // Aeden
  'NFqR0Qul43bOG2xFbk57ZIBiBrg2', // Rron
]);

const LEVEL = { none: 0, starter: 1, pro: 2, team: 3 };
// The account keeps the original codes (starter, pro, team); these are the names players see.
const NAMES = { none: 'No package', starter: 'Rookie', pro: 'Varsity', team: 'All-Pro' };
// What each drill page needs.
const PAGES = {
  'blitz-sim.html': 'starter',
  'redzone-sim.html': 'starter',
  'progression-sim.html': 'starter',
  'game-scenarios.html': 'starter',
  'twominute-sim.html': 'starter',
  'playbook.html': 'starter',
  'read-throw.html': 'pro',
  'pocket-pressure-3d.html': 'pro',
  'blitz-3d.html': 'pro',
};
// The free sample: this many sessions of any drill, 2D or 3D, before a package is needed. During a
// sample session everything in the drill is open, including the 3D quarterback view.
const SAMPLE_PAGES = new Set(['blitz-sim.html', 'redzone-sim.html', 'progression-sim.html', 'game-scenarios.html', 'twominute-sim.html',
  'read-throw.html', 'pocket-pressure-3d.html', 'blitz-3d.html']);
const FREE_SESSIONS = 3;
// What each part of the home page needs, and what to call it on the lock.
const SECTIONS = {
  live: ['team', 'Live Training (VR headset)'],
  coach: ['team', 'Coach Mode (VR headset)'],
  players: ['team', 'Players'],
  playbook: ['starter', 'Playbook uploads'],
};
const DRILL_NEEDS = { 'read-throw.html': 'pro', 'pocket-pressure-3d.html': 'pro', 'blitz-3d.html': 'pro' };

const page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
// Choosing 11v11 or 5v5 loads the same drill again (flag-football.js): that is still the same visit, so it uses
// no other free session.
const STYLE_SWITCH = (() => {
  try {
    const from = sessionStorage.getItem('qbsense_style_switch');
    sessionStorage.removeItem('qbsense_style_switch');
    return from === location.pathname;
  } catch (error) { return false; }
})();
const isHome = page === 'index.html' || page === '';
// The 3D view inside Red-Zone, Two-Minute and Game Situations is read-throw.html?drive=1 in a frame on the
// drill's page. That page has already counted the free session, or shown the lock, for the whole drill.
const EMBEDDED_3D = window.self !== window.top && page === 'read-throw.html' && new URLSearchParams(location.search).has('drive');

const app = getApps().length ? getApp() : initializeApp({
  apiKey: 'AIzaSyDuvuM5uTaAY7tV3nazl7hZdCgC3GdxeC0',
  authDomain: 'qb-sense.firebaseapp.com',
  projectId: 'qb-sense',
  appId: '1:304842558509:web:0732a12a9ad5cd9e60bca4',
});
const auth = getAuth(app);

// For checking the locks on this computer only: on localhost, localStorage "qbsense_test_plan"
// (none, starter, pro or team) stands in for the account's package.
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const testPlan = LOCAL ? localStorage.getItem('qbsense_test_plan') : null;

function css() {
  if (document.getElementById('qbPlanStyle')) return;
  const style = document.createElement('style');
  style.id = 'qbPlanStyle';
  style.textContent = `
.qb-lock{position:fixed;inset:0;z-index:2147483000;display:grid;place-items:center;padding:20px;background:rgba(10,22,40,.92);font-family:system-ui,Arial,sans-serif}
.qb-lock-card{max-width:440px;background:#16213A;color:#F4F1EA;border:1px solid #2A3A58;border-radius:14px;padding:26px 24px;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.35)}
.qb-lock-card h2{margin:6px 0 8px;font-size:22px;text-transform:none}
.qb-lock-card p{margin:0 0 16px;color:#B9C6D9;line-height:1.45}
.qb-lock-card .qb-icon{font-size:34px}
.qb-lock-card a{display:inline-block;margin:4px;padding:11px 16px;border-radius:7px;font-weight:800;text-decoration:none;background:#F2A33A;color:#0A1628}
.qb-lock-card a.qb-ghost{background:transparent;color:#F4F1EA;border:1px solid #4A5F88}
.qb-parent{display:block;box-sizing:border-box;width:100%;max-width:300px;margin:10px auto 4px;padding:11px 14px;border-radius:8px;border:2px solid #2EC4E6;background:#12304A;color:#D6F4FB;font:800 15px/1.3 system-ui,Arial,sans-serif;cursor:pointer;text-transform:none;letter-spacing:0}
.qb-lock-card p.qb-parent-note{text-wrap:balance;margin:4px 0 10px;font-size:13px}
.qb-two{display:flex;flex-wrap:wrap;gap:10px;max-width:420px;margin:12px auto 4px}
.qb-two .qb-parent,.qb-two a.qb-buy{display:flex;flex:1 1 112px;align-items:center;justify-content:center;box-sizing:border-box;width:auto;max-width:none;min-height:56px;margin:0;padding:8px;border:2px solid #2EC4E6;border-radius:10px;font:800 15px/1.2 Barlow,system-ui,Arial,sans-serif;text-align:center;text-decoration:none}
.qb-two a.qb-buy{border-color:#F2A33A;background:#F2A33A!important;color:#0A1628!important}
.qb-mini{display:flex;gap:8px;margin:0 0 14px}
.qb-mini div{flex:1;background:#0F1930;border-radius:10px;padding:9px 4px;text-align:center}
.qb-mini b{display:block;font-size:22px;color:#F4F1EA}.qb-mini b.qb-g{color:#6EE7A0}
.qb-mini span{font-size:12px;color:#A9B8CE}
.qb-parent-box{margin:0 0 18px;padding:16px;border-radius:12px;background:#16213A;border:1px solid #2A3A58;color:#F4F1EA;text-align:center}
.qb-parent-box p{margin:0;color:#D5DEEA}.qb-parent-box p:first-child{font-weight:800;color:#F4F1EA}
.qb-parent-link{display:block;box-sizing:border-box;width:100%;margin:6px 0;padding:9px;border:1px solid #4A5F88;border-radius:7px;font:14px system-ui,Arial,sans-serif;color:#F4F1EA;background:#0F1930}
section.qb-locked>:not(.qb-lock-card){display:none!important}
section.qb-locked>.qb-lock-card{margin:24px auto}
.qb-plan-note{margin:0 0 14px;padding:12px 14px;border-radius:8px;background:#1A3440;border:1px solid #2B7A8F;color:#A7F3D0;font-weight:700}
.qb-plan-note.warn{background:#40372B;border-color:#F59E0B;color:#FDE68A}
.qb-plan-banner{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:2147482000;max-width:92vw;padding:10px 16px;border-radius:999px;background:#0A1628;color:#fff;font:700 13px system-ui,Arial,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)}
.qb-plan-banner a{color:#FACC15;margin-left:6px}
.qb-badge{display:inline-block;margin-left:8px;padding:2px 8px;border-radius:999px;background:#0A1628;color:#FACC15;font-size:11px;font-weight:800;letter-spacing:.03em;vertical-align:middle}
.qb-lock-card p.qb-offer{padding:10px 12px;border-radius:8px;background:#FACC15;color:#0A1628;font-weight:700}
.price-card .qb-current{display:inline-block;margin-bottom:8px;padding:3px 10px;border-radius:999px;background:#2EC4E6;color:#0A1628;font-size:12px;font-weight:800}
.qb-teaser{margin:14px 0 4px;padding:14px 14px 10px;border-radius:12px;background:#0A1628;color:#fff;text-align:center;position:relative}
.qb-teaser b.qb-teaser-head{display:block;font-size:17px;color:#FACC15;margin-bottom:4px}
.qb-teaser p{margin:0 0 10px!important;color:#CBD5E1!important;font-size:14px;line-height:1.4}
.qb-teaser p.qb-parent-note{text-wrap:balance;color:#94A3B8!important;font-size:12px}
.qb-teaser a.qb-next{display:flex;flex-direction:column;align-items:center;justify-content:center;box-sizing:border-box;min-height:64px;margin:10px 0 12px;padding:8px 16px;border-radius:12px;background:#F2A33A;color:#0A1628;font:800 20px/1.2 Barlow,system-ui,Arial,sans-serif;text-decoration:none}
.qb-teaser a.qb-next small{font-size:14px;font-weight:700}
.qb-quiet{padding-top:10px;border-top:1px solid #2A3A58}
.qb-quiet b{display:block;font-size:14px;color:#F4F1EA}
.qb-teaser .qb-quiet p{margin:2px 0 0!important;font-size:13px}
.qb-quiet .qb-two{margin-top:8px}
.qb-quiet .qb-two .qb-parent,.qb-quiet .qb-two a.qb-buy{min-height:44px;padding:6px;border:1px solid #4A5F88;background:none!important;color:#D6F4FB!important;font-size:14px}
.qb-teaser-close{position:absolute;top:6px;right:8px;border:0;background:none;color:#94A3B8;font-size:20px;line-height:1;cursor:pointer;padding:4px}
.ht-offer>.qb-teaser{margin:0 0 22px}
.qb-packs{display:grid;grid-template-columns:1fr 1fr;gap:10px;max-width:640px;margin:0 auto 12px}
.qb-pack{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-width:0;padding:12px;border:1px solid #3A4E75;border-radius:12px;background:#16213A;color:#F4F1EA;font:600 13.5px/1.3 Barlow,"Segoe UI",Arial,sans-serif;text-align:left;cursor:pointer;transition:border-color .15s,background .15s}
.qb-pack.qb-top{border-color:#FACC15}
.qb-pack:hover{background:#1D2B4A}.qb-pack:focus-visible,.qb-note-go:focus-visible{outline:3px solid #fff;outline-offset:2px}
.qb-pack>span{max-width:100%;overflow-wrap:anywhere}
.qb-pack .qb-pack-name{font-size:18px;font-weight:800;line-height:1.15}
.qb-pack .qb-pack-price{display:flex;flex-wrap:wrap;align-items:baseline;gap:0 6px;font:800 28px/1.1 "Barlow Condensed","Arial Narrow",Arial,sans-serif;color:#fff}
.qb-pack .qb-pack-price span{font:600 13px/1.2 Barlow,"Segoe UI",Arial,sans-serif;color:#B9C6D9;margin-left:0;white-space:normal}
.qb-pack .qb-pack-then{color:#B9C6D9;font-size:13px}
.qb-pack::after{content:"";position:absolute;top:18px;right:16px;width:8px;height:8px;border:solid #7FE3F7;border-width:2px 2px 0 0;transform:rotate(45deg)}
.qb-pack .qb-usd:lang(en){display:none}
#home .qb-teaser p.qb-packs-note{display:flex;flex-wrap:wrap;justify-content:center;gap:0 14px;margin:0 0 10px!important}
#home .qb-packs-note b{color:#6EE7A0;font-weight:700}
#home .qb-teaser-head{padding:0 18px;text-wrap:balance}
.qb-teaser.qb-own{padding:16px 16px 6px;border:1px solid #2A3A58;border-radius:18px;background:#0F1930}
.qb-plan-note.qb-has-go{display:flex;align-items:center;justify-content:space-between;gap:10px 16px}
.qb-note-go{flex:none;min-height:44px;padding:9px 16px;border:2px solid #FACC15;border-radius:10px;background:transparent;color:#FACC15;font:700 15px/1.2 Barlow,"Segoe UI",Arial,sans-serif;cursor:pointer}
.qb-plan-note[data-used] .qb-note-go{background:#FACC15;color:#0A1628}
.qb-teaser a.qb-card-go{display:inline-flex;align-items:center;min-height:44px;margin:2px 0 6px;padding:6px 22px;border-radius:10px;background:#F2A33A;color:#0A1628;font-weight:800;text-decoration:none}
html[data-plan="none"] #mainNav [data-page="pricing"]:not(.active){color:#FACC15;border-color:rgba(250,204,21,.6)}
@media(max-width:640px){.qb-plan-note.qb-has-go{flex-direction:column;align-items:stretch}#mainNav [data-sale]{position:relative}#mainNav [data-sale]::after{position:absolute;top:-10px;right:3px;margin:0;padding:1px 6px;font-size:11px}
/* A player with no package reads less on a phone. */
/* Drills: the cards say it themselves, and "See packages" names the sale in place of the bar. */
html[data-plan="none"] #drillHero .rs-main>p,html[data-plan="none"] .dr-legend>span:last-child,body:has(#drills.active>#qbSampleNote) #qbSaleBar{display:none}}
/* The packages on Home name the sale themselves. */
body:has(#home.active .ht-offer>.qb-teaser) #qbSaleBar{display:none}`;
  document.head.appendChild(style);
}

function lockCard(feature, need, plan, inSection) {
  const card = document.createElement('div');
  card.className = 'qb-lock-card';
  const icon = document.createElement('div');
  icon.className = 'qb-icon';
  icon.textContent = '🔒';
  const title = document.createElement('h2');
  title.textContent = `${feature} is part of ${NAMES[need]}`;
  const text = document.createElement('p');
  text.textContent = plan === 'none'
    ? `Choose the ${NAMES[need]} package or higher to unlock it.`
    : `Your package is ${NAMES[plan]}. Upgrade to ${NAMES[need]} to unlock it.`;
  // A drill locks for a player with no package only once the free drills are used: say that, and what is next.
  // Two equal choices: buy it themselves, or show a parent (parents.html), as many players are too young to buy.
  const freeUsed = !inSection && plan === 'none' && SAMPLE_PAGES.has(page);
  if (freeUsed) {
    icon.textContent = '🏈';
    title.textContent = `You’ve used your ${FREE_SESSIONS} free drills`;
    text.textContent = 'Want to keep going? It starts with a free trial.';
  }
  const upgrade = document.createElement('a');
  upgrade.href = 'index.html#pricing';
  upgrade.textContent = 'See packages';
  upgrade.target = '_top'; // the whole page, also when this card is inside a drill's 3D frame
  // Analytics: "See packages" on a locked drill, or on a locked part of the home page.
  upgrade.addEventListener('click', () => trackClick(inSection ? 'packages_click_section' : 'packages_click_lock', { needs_plan: need, current_plan: plan }));
  if (inSection) upgrade.addEventListener('click', (event) => { event.preventDefault(); openPackages(); });
  if (freeUsed) {
    const mini = miniStats();
    card.append(icon, title);
    if (mini) card.append(mini);
    card.append(text, ...buyOrParent('lock', need, () => trackClick('packages_click_lock', { needs_plan: need, current_plan: plan, from: 'buy' })));
  } else card.append(icon, title, text, upgrade);
  if (!inSection) {
    if (plan === 'none' && !freeUsed) card.append(...parentButton('lock'));
    const back = document.createElement('a');
    back.href = 'index.html#drills';
    back.className = 'qb-ghost';
    back.target = '_top';
    back.textContent = 'Back to drills';
    card.append(back);
  }
  return card;
}

// "Show my parent": only an adult may buy (terms.html), so a player under 18 can send a parent a link to
// parents.html. The link carries the player's account id after the "#", which puts the package a parent buys
// on the right account. The phone's own share menu picks the person; QB Sense never sees who it is.
const ASKED_PARENT = 'qbsense_asked_parent'; // when a link was last shared (see readPlan)
// The player's own results saved in this browser (the drills keep them under qbsense_<drill>_results; the
// same ones results-sync.js copies to the account, which the parent page reads). Null before any result.
const RESULT_KEYS = ['readthrow', 'progression', 'blitz', 'redzone', 'twominute', 'game', 'pocket', 'blitz3d', 'rpo'].map((k) => `qbsense_${k}_results`);
function myStats() {
  const email = window.qbAccount && window.qbAccount.email;
  if (!email) return null;
  let plays = 0, good = 0;
  for (const key of RESULT_KEYS) {
    let list = [];
    try { list = JSON.parse(localStorage.getItem(key) || '[]'); } catch (error) {}
    if (!Array.isArray(list)) continue;
    for (const r of list) {
      const total = Math.max(0, Math.floor(Number(r && r.total) || 0));
      if (!total || r.email !== email) continue;
      let correct = Number(r.correct);
      if (!Number.isFinite(correct)) correct = Math.round((Number(r.accuracy) || 0) * total / 100);
      plays += total; good += Math.min(total, Math.max(0, Math.round(correct)));
    }
  }
  return plays ? { plays, good: Math.round(good / plays * 100) } : null;
}
// Two boxes with those results, for the lock card.
function miniStats() {
  const s = myStats();
  if (!s) return null;
  const box = document.createElement('div');
  box.className = 'qb-mini';
  [[String(s.plays), s.plays === 1 ? 'play read' : 'plays read', ''], [`${s.good}%`, 'right reads', 'qb-g']].forEach(([value, label, cls]) => {
    const cell = document.createElement('div');
    const b = document.createElement('b');
    b.textContent = value;
    if (cls) b.className = cls;
    const span = document.createElement('span');
    span.textContent = label;
    cell.append(b, span);
    box.append(cell);
  });
  return box;
}

// The last payment for the package failed (no money on the card, or it has expired). Stripe tries again; until that works the
// package is off, and the account only knows the number of its subscription, so the server is asked (api/parent-page.js).
// window.qbAccount.failing: a promise, true when it failed. getOffer and pricing-checkout.js wait for it, so that nobody is
// offered, or starts, a second subscription next to the first. Without an answer everything goes on as for any other player.
const CARD_PAGE = 'https://billing.stripe.com/p/login/00wcMYf6m0of0Vidijdwc00'; // the same as PORTAL_LINK in pricing-checkout.js
let boughtBefore = false; // set by readPlan
async function lastPayment(account) {
  const stop = typeof AbortController === 'function' ? new AbortController() : null, timer = setTimeout(() => { if (stop) stop.abort(); }, 5000);
  let result = {};
  try {
    const answer = await fetch('/api/parent-page', { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ player: account.uid }), signal: stop ? stop.signal : undefined });
    if (answer.ok) result = await answer.json();
  } catch (error) { /* no internet, or too slow */ }
  clearTimeout(timer);
  account.failed = Boolean(result.failed);
  if (window.qbAccount !== account) return account.failed; // someone else by now
  if (account.failed) showFailed(account);
  else if (isHome) homeTeaser(account.plan, account.uid);
  // It has worked in the meantime, and only the login kept on this device is older.
  if (result.plan && result.plan !== 'none') { account.back = true; lookForUpgrade(); }
  return account.failed;
}
function failedNote(from, head) {
  const title = document.createElement(head), text = document.createElement('p'), go = document.createElement('a');
  title.textContent = 'Your last payment did not work';
  text.textContent = 'Change your card. Your package comes back when the payment works. Did a parent pay? Use their email.';
  const url = new URL(CARD_PAGE);
  if (window.qbAccount.email) url.searchParams.set('prefilled_email', window.qbAccount.email);
  go.href = url.href;
  go.target = '_top';
  go.textContent = 'Change card';
  go.addEventListener('click', () => trackClick('manage_click', { from: `failed_${from}` }));
  return [title, text, go];
}
function showFailed(account) {
  css();
  const home = document.getElementById('home');
  if (isHome && home) {
    const box = document.createElement('div'), [title, text, go] = failedNote('home', 'b');
    box.id = 'qbFailed';
    box.className = 'qb-teaser qb-own';
    title.className = 'qb-teaser-head';
    go.className = 'qb-card-go';
    box.append(title, text, go);
    home.prepend(box);
    pricingParent(false);
    const packages = document.querySelector('#qbSampleNote .qb-note-go');
    if (packages) packages.remove();
  }
  // Locked drills, and locked parts of the home page.
  document.querySelectorAll('.qb-lock-card').forEach((card) => {
    const back = [...card.querySelectorAll('a')].filter((a) => a.textContent === 'Back to drills');
    card.replaceChildren(...failedNote('lock', 'h2'), ...back);
  });
  track('payment_failed_view', { from: isHome ? 'home' : 'drill' });
  window.dispatchEvent(new CustomEvent('qbfailed', { detail: account })); // pricing-checkout.js
}

// "Buy it myself" and "Show my parent" next to each other. need: the package to start with in the checkout step of the
// Pricing tab, or nothing; pressed: what else a press on "Buy it myself" does.
function buyOrParent(from, need, pressed) {
  const row = document.createElement('div'), buy = document.createElement('a'), [button, note] = parentButton(from, true);
  row.className = 'qb-two';
  buy.className = 'qb-buy';
  buy.href = `index.html?buy${need ? `=${need}` : ''}#pricing`;
  buy.target = '_top'; // the whole page, also when the card is inside a drill's 3D frame
  buy.textContent = 'Buy it myself';
  buy.addEventListener('click', pressed);
  row.append(buy, button);
  return [row, note];
}
// main: next to "Buy it myself" (free drills used, or a package on offer).
function parentButton(from, main) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'qb-parent';
  button.textContent = '👋 Show my parent';
  const note = document.createElement('p');
  note.className = 'qb-parent-note';
  note.setAttribute('role', 'status');
  note.textContent = !main ? 'Under 18? Only an adult can buy. Send them a link.'
    : myStats() ? 'Only an adult can buy. Your results go with the link.' : 'Only an adult can buy.';
  button.addEventListener('click', async () => {
    const uid = window.qbAccount && window.qbAccount.uid;
    if (!uid) { note.textContent = 'Sign in first, then send the link.'; return; }
    const url = `${location.origin}/parents.html#p=${encodeURIComponent(uid)}`;
    const s = myStats();
    let usedUp = false;
    try { usedUp = sampleUsed(uid) >= FREE_SESSIONS; } catch (error) {}
    const text = s
      ? `Can you look at this? I’ve read ${s.plays} ${s.plays === 1 ? 'play' : 'plays'} on QB Sense and got ${s.good}% right.${usedUp ? ' My free drills are used up.' : ''} You can start a free day for me here:`
      : 'Can you look at this? It’s the quarterback training I’ve been using. You can start a free day for me here:';
    track('parent_button', { from, main: Boolean(main), with_results: Boolean(s) });
    try { localStorage.setItem(ASKED_PARENT, String(Date.now())); } catch (error) {}
    if (navigator.share) {
      try {
        await navigator.share({ title: 'QB Sense: for parents', text, url });
        note.textContent = 'Sent! Once they’ve paid, open QB Sense again.';
        track('parent_link_sent', { from, how: 'share' });
        return;
      } catch (error) {
        if (error && error.name === 'AbortError') return; // closed the share menu
      }
    }
    // No share menu (most computers): copy the message, and show the link in case copying is blocked.
    let copied = false;
    try { await navigator.clipboard.writeText(`${text} ${url}`); copied = true; } catch (error) {}
    note.textContent = copied ? 'Copied! Paste it in a message to your parent.' : 'Copy this link and send it to your parent:';
    if (!note.parentNode.querySelector('.qb-parent-link')) {
      const link = document.createElement('input');
      link.className = 'qb-parent-link';
      link.readOnly = true;
      link.value = url;
      link.setAttribute('aria-label', 'Link for your parent');
      link.addEventListener('focus', () => link.select());
      note.after(link);
    }
    track('parent_link_sent', { from, how: copied ? 'copy' : 'shown' });
  });
  return [button, note];
}
// The same two buttons on the Pricing tab, above the packages, for signed-in players with no package.
function pricingParent(show) {
  const old = document.getElementById('qbParentBox');
  if (!show) { if (old) old.remove(); return; }
  const grid = document.querySelector('#pricing .pricing-grid');
  if (old || !grid) return;
  css();
  const box = document.createElement('div');
  box.id = 'qbParentBox';
  box.className = 'qb-parent-box';
  const title = document.createElement('p');
  title.textContent = 'Who is paying?';
  box.append(title, ...buyOrParent('pricing', '', (event) => {
    event.preventDefault();
    trackClick('packages_click_pricing', { from: 'box_buy' });
    if (window.qbBuy) window.qbBuy('', false);
  }));
  grid.before(box);
}

function openPricing() {
  const button = document.querySelector('#mainNav [data-page="pricing"]');
  if (button) button.click();
  else location.href = 'index.html#pricing';
}

// The Varsity teaser: what the 3D package costs, shown once the first free drill is played, so a free
// player sees a price before the free drills run out. On the card after the first free drill
// (Read & Throw) and at the top of the Home tab, where it can be closed. "from" is trial or home.
const TEASER_CLOSED = (uid) => `qbsense_teaser_closed_${uid || 'guest'}`;
const teaserSeen = new Set(); // teaser_view once per page, though Home redraws it
function varsityTeaser(from, uid) {
  css();
  const box = document.createElement('div');
  box.className = 'qb-teaser';
  const head = document.createElement('b');
  head.className = 'qb-teaser-head';
  head.textContent = 'Varsity: 1 day free';
  const text = document.createElement('p');
  text.textContent = 'Every drill, 2D and 3D, with no free-drill limit. Then $30/month, cancel anytime.';
  box.append(head, text, ...buyOrParent(`teaser_${from}`, from === 'home' ? '' : 'pro', (event) => {
    if (from !== 'home') { trackClick('packages_click_teaser', { from }); return; }
    event.preventDefault();
    trackClick('packages_click_home', { from: 'box_buy' });
    openPricing();
    if (window.qbBuy) window.qbBuy('', true);
  }));
  if (from === 'home') {
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'qb-teaser-close';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '×';
    close.addEventListener('click', () => {
      try { localStorage.setItem(TEASER_CLOSED(uid), String(Date.now())); } catch (error) {}
      track('teaser_close', { from });
      box.remove();
    });
    box.append(close);
  }
  getOffer().then((offer) => {
    if (!offer) return;
    text.textContent = `${offer.percent}% off your first month: $${firstMonth('pro', offer)}, then $30/month. Every drill, 2D and 3D. Cancel anytime.`;
  });
  if (!teaserSeen.has(from)) track('teaser_view', { from });
  teaserSeen.add(from);
  return box;
}
// On Home, for a signed-in player with no package: both packages by name, with what is in them and the price. After the
// first free drill the box also has "Buy it myself" and "Show my parent". Before that, and once it has been closed, they are a
// card of their own. Both stand under the days in a row (#homeOffer), so that they are always somewhere on Home.
function homeTeaser(plan, uid) {
  ['qbTeaser', 'qbHomePackages', 'qbFailed'].forEach((id) => { const old = document.getElementById(id); if (old) old.remove(); });
  const place = document.getElementById('homeOffer');
  let closed = null;
  try { closed = localStorage.getItem(TEASER_CLOSED(uid)); } catch (error) {}
  if (!place || plan !== 'none' || !uid) return;
  if (window.qbAccount && window.qbAccount.failing && window.qbAccount.failed !== false) return; // lastPayment comes back here
  if (closed || sampleUsed(uid) < 1 || inFirst(uid)) { ownPackages(place, uid); return; }
  const box = varsityTeaser('home', uid);
  box.id = 'qbTeaser';
  box.querySelector('.qb-teaser-head').remove();
  box.querySelector('p').replaceWith(...packagesIntro(uid), packageTiles('box'));
  box.querySelector('.qb-teaser-close').addEventListener('click', () => ownPackages(place, uid));
  place.prepend(box);
}
function ownPackages(place, uid) {
  const box = document.createElement('div');
  box.id = 'qbHomePackages';
  box.className = 'qb-teaser qb-own';
  box.append(...packagesIntro(uid), packageTiles('card'));
  place.prepend(box);
}
function packagesIntro(uid) {
  const head = document.createElement('b'), used = document.createElement('p'), note = document.createElement('p'), days = freeDays();
  head.className = 'qb-teaser-head';
  head.textContent = 'Two packages: Rookie and Varsity';
  getOffer().then((offer) => { if (offer) head.textContent = `Two packages, first month ${offer.percent}% off`; });
  used.textContent = 'Your free drills are used up.';
  // What a parent asks first, said once for both.
  note.className = 'qb-packs-note';
  const add = (tag, words) => { const part = document.createElement(tag); part.textContent = words; note.append(part); };
  if (days) add('b', days === 1 ? 'First day free' : `First ${days} days free`);
  add('span', 'Cancel anytime');
  return sampleUsed(uid) < FREE_SESSIONS ? [head, note] : [head, used, note];
}
// The free days before the first payment, as the package cards on the Pricing tab say it: no number of its own.
function freeDays() {
  const words = document.querySelector('#pricing .price-card .price-sub b');
  return Number((/\d+/.exec(words ? words.textContent : '') || [0])[0]);
}
// Rookie and Varsity next to each other; each opens Pricing at its own card. The price is the normal one until the
// server has said that the first-month offer is on. "from" is box or card.
function packageTiles(from) {
  const row = document.createElement('div');
  row.className = 'qb-packs';
  [['starter', '2D drills'], ['pro', '2D + 3D drills']].forEach(([key, inside], i) => {
    const tile = document.createElement('button');
    tile.type = 'button';
    tile.className = i ? 'qb-pack qb-top' : 'qb-pack';
    const part = (name, words) => { const e = document.createElement('span'); e.className = `qb-pack-${name}`; e.textContent = words; tile.append(e); return e; };
    part('name', NAMES[key]);
    part('in', inside);
    const price = part('price', '');
    price.innerHTML = `$${MONTHLY[key]}<span>/mo</span>`;
    tile.addEventListener('click', () => {
      trackClick('packages_click_home', { from: `${from}_${NAMES[key].toLowerCase()}` });
      openPackages(document.querySelectorAll('#pricing .pricing-grid > .price-card')[i]);
    });
    getOffer().then(async (offer) => {
      const look = offer && await sale();
      if (!look) return;
      look.price(price, key, offer);
      const unit = price.querySelector('.qbs-unit'); // the heading says "first month"; other languages get the currency
      if (unit) { unit.textContent = ' USD'; unit.classList.add('qb-usd'); }
      const then = document.createElement('span');
      then.className = 'qb-pack-then';
      then.textContent = `then $${MONTHLY[key]}/month`;
      tile.append(then);
    });
    row.append(tile);
  });
  return row;
}

// The first-month discount (api/offer.js), for players with no package: null when there is none, it is used up, or the
// server cannot say. The server decides which one a signed-in player gets: 25% for someone who signed up with an
// ambassador's code, otherwise the limited launch offer (only that one has "limit" and "left"). For a visitor without an
// account it is asked with the code they came with, if any. Asked once per page and player.
const MONTHLY = { starter: 20, pro: 30 };
let offerAsked = null, offerFor = '', offerLate = false;
function getOffer() {
  if (!PACKAGES_ON) return Promise.resolve(null);
  const good = askOffer().then((data) => {
    const offer = data && data.offer;
    return offer && offer.percent > 0 && (!offer.limit || offer.left > 0) ? offer : null;
  });
  const failing = window.qbAccount && window.qbAccount.failing; // lastPayment: no offer next to a payment that failed
  return failing ? failing.then((failed) => (failed ? null : good)) : good;
}
// What the server answered, or null. "fresh": ask again (the checkout button).
function askOffer(fresh) {
  const user = auth.currentUser, code = user ? '' : keptCode(), who = user ? user.uid : `ref:${code}`;
  if (!offerAsked || offerFor !== who || fresh) {
    offerFor = who;
    offerAsked = (user ? codeSent(user.uid).then(() => user.getIdToken()) : Promise.resolve('')).then((token) => fetchOffer(code, token)).catch(() => null);
  }
  return offerAsked;
}
async function fetchOffer(code, token) {
  const stop = typeof AbortController === 'function' ? new AbortController() : null, timer = setTimeout(() => { if (stop) stop.abort(); }, 8000);
  try {
    const answer = await fetch(`/api/offer${code ? `?ref=${encodeURIComponent(code)}` : ''}`, { cache: 'no-store', signal: stop ? stop.signal : undefined, ...(token ? { method: 'POST', headers: { Authorization: `Bearer ${token}` } } : {}) });
    return answer.ok ? await answer.json() : null;
  } finally { clearTimeout(timer); }
}
window.qbOffer = (fresh) => (PACKAGES_ON ? askOffer(fresh) : Promise.resolve(null)); // pricing-checkout.js
// The ambassador's or friend's code from a link or the sign-up form, until referral.js has sent it to the server.
function keptCode() {
  try {
    const saved = JSON.parse(localStorage.getItem('qbsense_ref') || 'null');
    return saved && Date.now() - (saved.at || 0) < 30 * 24 * 3600 * 1000 ? String(saved.code || '').toUpperCase().replace(/[^A-Z0-9]/g, '') : '';
  } catch (error) { return ''; }
}
// A new account: the server only knows which discount it gets once referral.js has sent the code.
function codeSent(uid) {
  if (!isHome || !keptCode() || window.qbCodeSent === uid) return Promise.resolve();
  return new Promise((done) => {
    const finish = () => { clearTimeout(timer); window.removeEventListener('qbref', finish); done(); };
    const timer = setTimeout(() => { offerLate = true; finish(); }, 6000);
    window.addEventListener('qbref', finish);
  });
}
// The code was typed, changed or taken away on the sign-up form, or it reached the server only now.
window.addEventListener('qbref', () => {
  const user = auth.currentUser;
  if (homePlan !== 'none' || (user ? !offerLate : offerFor === `ref:${keptCode()}`)) return;
  offerLate = false;
  offerAsked = null;
  homeOffer(homePlan, user && user.uid);
  if (user && document.querySelector('#qbHomePackages,#qbTeaser')) homeTeaser(homePlan, user.uid); // the price on the package cards
  noteOffer(document.querySelector('.qb-note-go'));
  window.dispatchEvent(new CustomEvent('qboffer')); // pricing-checkout.js
});
// The button on the note above the drills.
function noteOffer(go) {
  if (go) getOffer().then((offer) => { go.textContent = offer ? `See packages, ${offer.percent}% off` : 'See packages'; });
}
const spotsLeft = (offer) => `${offer.left} ${offer.left === 1 ? 'spot' : 'spots'} left`;
// The first month with the discount, as the pages write it: 15 or 22.50.
const firstMonth = (plan, offer) => { const price = MONTHLY[plan] * (100 - offer.percent) / 100; return price % 1 ? price.toFixed(2) : String(price); };

// How the offer looks (sale.js). index.html loads it itself; a drill page only when there is an offer to show.
let saleAsked = null;
function sale() {
  if (window.qbSale) return Promise.resolve(window.qbSale);
  saleAsked = saleAsked || import('./sale.js').then(() => window.qbSale).catch(() => null);
  return saleAsked;
}

// A bar at the top of every tab and a tag on the Pricing tab.
let homePlan = null, homeTurn = 0;
async function homeOffer(plan, uid) {
  homePlan = plan;
  const turn = ++homeTurn;
  const offer = plan === 'none' ? await getOffer() : null;
  const look = offer ? await sale() : null;
  if (turn !== homeTurn) return; // someone logged in, or typed a code, while the server was answering
  const old = document.getElementById('qbSaleBar');
  if (old) old.remove();
  const tab = document.querySelector('#mainNav [data-page="pricing"]');
  if (tab) tab.removeAttribute('data-sale');
  const signup = document.getElementById('qbSignupSale');
  if (signup) signup.remove();
  // The package may have loaded while the server was answering.
  if (!offer || homePlan !== 'none') return;
  const tabs = document.querySelector('.nav-wrap');
  if (look && tabs) {
    const bar = look.bar(offer, { click: () => {
      const open = document.querySelector('.page.active');
      trackClick('packages_click_home', { from: `bar_${open ? open.id : 'home'}` });
      openPackages();
    } });
    bar.id = 'qbSaleBar';
    bar.classList.add('qbs-round');
    tabs.after(bar);
    if (tab) tab.dataset.sale = `-${offer.percent}%`;
    signupOffer(offer, look);
    salePopup(offer, look, uid);
  }
}

// The Pricing tab, at the packages themselves (qbPackages in index.html): on a phone they are a long way below its
// introduction. A link to index.html#pricing lands there too.
function openPackages(card) {
  const open = Boolean(document.querySelector('#pricing.active'));
  if (!open) openPricing();
  if (window.qbPackages) window.qbPackages(!open, card);
}

if (isHome) window.qbSeePackages = (from) => { trackClick('packages_click_home', { from }); openPackages(); }; // home-today.js

// On the sign-up form of index.html (not on "Log in", where most have a package already).
function signupOffer(offer, look) {
  const form = document.getElementById('signupNameWrap');
  if (!form) return;
  look.style();
  const line = document.createElement('p');
  line.id = 'qbSignupSale';
  line.style.cssText = 'margin:0 0 16px;padding:10px 12px;border-radius:12px;background:linear-gradient(100deg,#FFDF5E,#FACC15 45%,#F7A92B);color:#0A1628;font-size:15px;font-weight:700;line-height:1.35;text-align:center';
  line.textContent = `Packages: ${offer.percent}% off your first month.${offer.limit ? ` ${offer.left} of ${offer.limit} spots left.` : ''}`;
  form.prepend(line);
}

// The pop-up on the Home tab: for a signed-in player with no package who has played a free drill, at most once
// every 3 days, and never on top of another card.
const POPUP_SEEN = (uid) => `qbsense_sale_popup_${uid}`;
const POPUP_DAYS = 3;
let popupAsked = false;
function salePopup(offer, look, uid) {
  // offerLate: the code is still on its way, and the discount may change.
  if (popupAsked || offerLate || !uid || sampleUsed(uid) < 1 || inFirst(uid) || new URLSearchParams(location.search).has('checkout')) return;
  popupAsked = true;
  setTimeout(() => {
    let seen = 0;
    try { seen = Number(localStorage.getItem(POPUP_SEEN(uid)) || 0); } catch (error) { return; }
    if (Date.now() - seen < POPUP_DAYS * 24 * 3600 * 1000 || homePlan !== 'none' || !document.querySelector('#home.active')) return;
    const overlay = document.getElementById('authOverlay');
    const covered = (overlay && getComputedStyle(overlay).display !== 'none') || document.querySelector('.qb-home, .qb-lock')
      || [...document.querySelectorAll('[role="dialog"],dialog[open]')].some((box) => box.id !== 'qbCookie' && box.getClientRects().length);
    if (covered) return;
    try { localStorage.setItem(POPUP_SEEN(uid), String(Date.now())); } catch (error) {}
    look.popup(offer, {
      go: () => { trackClick('packages_click_home', { from: 'popup' }); openPackages(); },
      extra: parentButton('sale_popup'),
      closed: (by) => { if (by !== 'go') track('sale_popup_close', { by }); },
    });
    track('sale_popup_view', { spots_left: offer.left });
  }, 1800);
}

// The yellow box with the offer on a card, before "next" (at the end of the card without it).
async function cardOffer(card, next) {
  const offer = await getOffer();
  const look = offer && await sale();
  if (!look || !card.isConnected) return;
  const line = look.line(offer);
  if (next) next.before(line); else card.append(line);
}

// On the card that covers a drill once the free sessions are used up.
async function lockOffer(card, need) {
  const offer = await getOffer();
  if (!offer || !MONTHLY[need]) return;
  const line = document.createElement('p');
  line.className = 'qb-offer';
  line.textContent = `${offer.percent}% off your first month: ${NAMES[need]} is $${firstMonth(need, offer)}, then $${MONTHLY[need]}/month.${offer.limit ? ` Only ${spotsLeft(offer)}.` : ''}`;
  (card.querySelector('.qb-two') || card.querySelector('a')).before(line);
}

function lockPage(feature, need, plan) {
  css();
  if (document.querySelector('.qb-lock')) return;
  const cover = document.createElement('div');
  cover.className = 'qb-lock';
  cover.setAttribute('role', 'dialog');
  cover.setAttribute('aria-modal', 'true');
  const card = lockCard(feature, need, plan, false);
  cover.append(card);
  if (plan === 'none') lockOffer(card, need);
  document.body.append(cover);
  track('lock_view', { needs_plan: need, current_plan: plan });
  // Stop the drill underneath from taking keys.
  window.addEventListener('keydown', (event) => event.stopImmediatePropagation(), true);
}

function banner(text, link) {
  css();
  const old = document.querySelector('.qb-plan-banner');
  if (old) old.remove();
  const bar = document.createElement('div');
  bar.className = 'qb-plan-banner';
  bar.textContent = text;
  if (link) {
    const a = document.createElement('a');
    a.href = 'index.html#pricing';
    a.target = '_top';
    a.textContent = link;
    a.addEventListener('click', () => trackClick('packages_click_bubble'));
    bar.append(a);
  }
  document.body.append(bar);
}

// Free-sample sessions used by this account on this device. "_v2": until 2026-12-13 a 3D drill counted twice,
// so everyone started again with the full sample; the old count (qbsense_free_sessions_<uid>) is ignored.
const sampleKey = (uid) => `qbsense_free_sessions_v2_${uid || 'guest'}`;
const sampleUsed = (uid) => Number(localStorage.getItem(sampleKey(uid)) || 0);

// The first free drill is Read & Throw, 5 reps. Players who already used free sessions before this rule
// (2026-12-13) were told they could pick any drill, so it does not apply to them.
const FIRST_REPS = 5;
const firstKey = (uid) => `qbsense_first_trial_${uid || 'guest'}`; // reps played so far
const startsWithFirst = (uid) => !sampleUsed(uid) && localStorage.getItem(`qbsense_free_sessions_${uid || 'guest'}`) === null;
const inFirst = (uid) => { const reps = localStorage.getItem(firstKey(uid)); return reps !== null && Number(reps) < FIRST_REPS; };

// A player who finished the 5 guest reps in this browser before signing up has already played the first
// free drill: it counts as done, so they go straight to 2 drills of their choice.
function countGuestSeries(uid) {
  try {
    // The same for the reminder email that suggests another drill: it goes to players who have already played one, often in
    // another browser, where the free drills count from zero. Without this they would get "Start with Read & Throw".
    const query = new URLSearchParams(location.search);
    const again = query.get('utm_source') === 'reminder_email' && !['read_throw', null].includes(query.get('utm_content'));
    if (!(localStorage.getItem(GUEST_DONE) || again) || !(startsWithFirst(uid) || inFirst(uid))) return;
    if (!sampleUsed(uid)) localStorage.setItem(sampleKey(uid), '1');
    localStorage.setItem(firstKey(uid), String(FIRST_REPS));
  } catch (error) {}
}

// A card over the page with a main button and a quiet one; each is [text, href, analytics event].
function trialCard(icon, heading, message, main, quiet) {
  css();
  const cover = document.createElement('div');
  cover.className = 'qb-lock';
  cover.setAttribute('role', 'dialog');
  cover.setAttribute('aria-modal', 'true');
  const card = document.createElement('div');
  card.className = 'qb-lock-card';
  const top = document.createElement('div');
  top.className = 'qb-icon';
  top.textContent = icon;
  const title = document.createElement('h2');
  title.textContent = heading;
  const text = document.createElement('p');
  text.textContent = message;
  card.append(top, title, text);
  [main, quiet].filter(Boolean).forEach(([label, href, event], i) => {
    const a = document.createElement('a');
    a.href = href;
    a.textContent = label;
    if (i) a.className = 'qb-ghost';
    if (event) a.addEventListener('click', () => trackClick(event));
    card.append(a);
  });
  cover.append(card);
  document.body.append(cover);
  // Stop the drill underneath from taking keys.
  window.addEventListener('keydown', (event) => event.stopImmediatePropagation(), true);
  return cover;
}

// Read & Throw as the first free drill: one 5-rep series, then a card with what is next. The reps are
// remembered, so a reload carries on with the reps that are left and uses no other free session.
function firstTrial(uid) {
  window.qbAccount.firstTrial = true; // read-throw.html makes the series 5 reps long
  let reps = Number(localStorage.getItem(firstKey(uid)) || 0), inSeries = 0, good = 0, ended = false;
  const played = FIRST_REPS - reps;
  const end = () => {
    if (ended) return;
    ended = true;
    track('first_trial_done', { good_reads: good });
    const left = Math.max(0, FREE_SESSIONS - sampleUsed(uid));
    const cover = trialCard('🏈', `${good} of ${played} good reps`,
      left ? `That was your first free drill. You have ${left} more: pick any drill, 2D or 3D.` : 'That was your last free drill. Choose a package to keep training.',
      left ? ['Pick your next drill', 'index.html#drills'] : ['See packages', 'index.html#pricing', 'packages_click_trial'],
      left ? null : ['Back to drills', 'index.html#drills']);
    if (left) cover.querySelector('.qb-lock-card').append(varsityTeaser('trial', uid));
    else {
      // Last free drill done: the two choices take the place of the card's own button.
      const card = cover.querySelector('.qb-lock-card'), first = card.querySelector('a');
      const [row, note] = buyOrParent('trial_last', '', () => trackClick('packages_click_trial'));
      if (first) first.replaceWith(row, note); else card.append(row, note);
      cardOffer(card, row);
    }
    // The cover stops play at once; the card shows a moment later, so the result can be seen.
    cover.style.opacity = '0';
    setTimeout(() => { cover.style.opacity = ''; }, 1500);
  };
  const series = document.getElementById('series');
  if (series) series.click();
  // As for guests, the controls that leave the series are hidden.
  ['random', 'conceptPick', 'coveragePick'].forEach((id) => {
    const control = document.getElementById(id);
    if (!control) return;
    const item = control.closest('label') || control;
    item.hidden = true;
    item.style.display = 'none';
    control.disabled = true;
  });
  window.addEventListener('keydown', (event) => {
    if (event.key && event.key.toLowerCase() === 'r') event.stopImmediatePropagation();
  }, true);
  window.addEventListener('qbrepdone', (event) => {
    const detail = event.detail || {};
    reps += 1;
    if (detail.good) good += 1;
    if (detail.inSeries) inSeries += 1;
    localStorage.setItem(firstKey(uid), String(reps));
    // A whole series ends with its summary, which saves the result; otherwise stop here.
    if (reps >= FIRST_REPS && !(reps === FIRST_REPS && inSeries === FIRST_REPS)) end();
  });
  window.addEventListener('qbseriesdone', end);
  const left = FREE_SESSIONS - sampleUsed(uid);
  sampleBubble(`First free drill: ${played} rep${played === 1 ? '' : 's'}. ${left} more drill${left === 1 ? '' : 's'} after this. `);
}

// End of a free drill: once a free player's result is saved (every drill saves it to localStorage under
// qbsense_<drill>_results), a small card at the bottom with the Varsity price and "Show my parent". Once per
// visit to the page; it can be closed. Not inside a drill's 3D frame (the drill's own page shows it).
// These two save every play on its own: there the card comes after five plays, not after the first.
const PLAY_BY_PLAY = /^qbsense_(pocket|blitz3d)_results$/;
function newPlays(value, since) {
  try { return JSON.parse(value).filter((r) => r && new Date(r.date) >= since).length; } catch (error) { return 0; }
}
function endOfDrillCard(uid) {
  if (EMBEDDED_3D || window.self !== window.top || !uid) return;
  const since = new Date();
  const setItem = Storage.prototype.setItem;
  let shown = false;
  Storage.prototype.setItem = function (key, value) {
    setItem.call(this, key, value);
    if (shown || this !== window.localStorage || !/^qbsense_[a-z0-9]+_results$/.test(key)) return;
    if (PLAY_BY_PLAY.test(key) && newPlays(value, since) < 5) return;
    if (performance.now() < 5000) return; // a fix-up of old results while the page loads is not the end of a drill
    if (document.querySelector('.qb-lock')) return; // a card already covers the page (first free drill, lock)
    shown = true;
    setTimeout(() => showEndCard(uid), 1500);
  };
}
// The next free drill, in the order of the Drills tab: one this player has not started on this device. All of these are in every
// style of play. The first free drill is Read & Throw, so it is only the last choice.
const NEXT_DRILLS = [['game-scenarios.html', 'Game Situations'], ['twominute-sim.html', 'Two-Minute Drill'], ['read-throw.html', 'Read & Throw']];
function nextDrill(uid) {
  const started = openedMap(uid);
  return NEXT_DRILLS.find(([file]) => file !== page && !started[file]) || NEXT_DRILLS.find(([file]) => file !== page);
}
// While free drills are left, playing on is the main button and the offer stands small under it.
function playNext(box, uid) {
  const [file, name] = nextDrill(uid), go = document.createElement('a'), label = document.createElement('small'), title = document.createElement('span');
  go.className = 'qb-next';
  go.href = file;
  label.textContent = 'Play next';
  title.textContent = name;
  go.append(label, title);
  go.addEventListener('click', () => trackClick('next_drill_click', { from: 'drill_end', drill_name: file.replace(/\.html$/, '') }));
  const quiet = document.createElement('div'), what = document.createElement('b'), price = box.querySelector('p');
  quiet.className = 'qb-quiet';
  what.textContent = 'Varsity: 1 day free';
  price.textContent = `Then $${MONTHLY.pro}/month, cancel anytime.`;
  quiet.append(what, price, box.querySelector('.qb-two'), box.querySelector('.qb-parent-note'));
  box.append(go, quiet);
  getOffer().then((offer) => {
    if (offer) price.textContent = `${offer.percent}% off your first month: $${firstMonth('pro', offer)}, then $${MONTHLY.pro}/month. Cancel anytime.`;
  });
}
function showEndCard(uid) {
  if (document.querySelector('.qb-lock') || document.getElementById('qbEndCard')) return;
  css();
  const left = Math.max(0, FREE_SESSIONS - sampleUsed(uid));
  const box = varsityTeaser('drill_end', uid);
  box.id = 'qbEndCard';
  box.style.cssText = 'position:fixed;left:50%;bottom:12px;transform:translateX(-50%);z-index:2147482500;width:min(420px,calc(100vw - 24px));box-sizing:border-box;margin:0;box-shadow:0 12px 32px rgba(0,0,0,.45);font-family:system-ui,Arial,sans-serif';
  const head = box.querySelector('.qb-teaser-head');
  head.textContent = left ? `Nice work. ${left === 1 ? '1 free drill' : `${left} free drills`} left` : 'That was your last free drill';
  const price = document.createElement('p');
  price.textContent = 'Try Varsity free for 1 day: every drill, 2D and 3D. Then $30/month, cancel anytime.';
  box.querySelector('p').replaceWith(price);
  if (left) playNext(box, uid);
  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'qb-teaser-close';
  close.setAttribute('aria-label', 'Close');
  close.textContent = '×';
  close.addEventListener('click', () => { track('teaser_close', { from: 'drill_end' }); box.remove(); });
  box.append(close);
  document.body.append(box);
  box.style.maxHeight = 'calc(100% - 24px)'; // a phone held sideways
  box.style.overflow = 'auto';
  if (!left) cardOffer(box, price.nextSibling);
}

// A drill's how-to box (#info, top left in Read & Throw) must stay readable on the first rep: a banner at
// the top goes just under it, lined up with it, instead of over it.
function clearOfTips(bar) {
  const info = document.getElementById('info');
  if (!info || !bar) return;
  const box = info.getBoundingClientRect();
  if (!box.height || getComputedStyle(info).visibility === 'hidden') return;
  bar.style.top = `${Math.round(box.bottom + 8)}px`;
  bar.style.left = `${Math.round(box.left)}px`;
  bar.style.transform = 'none';
  bar.style.maxWidth = `${Math.round(Math.max(box.width, 240))}px`;
  bar.style.borderRadius = '14px';
}
function sampleBubble(text) {
  banner(text, 'Choose a package');
  // At the top and for a few seconds only, as for guests: on a phone it covered the Snap button.
  const bar = document.querySelector('.qb-plan-banner');
  bar.style.top = '14px';
  bar.style.bottom = 'auto';
  clearOfTips(bar);
  setTimeout(() => bar.remove(), 8000);
}

function drillPageGate(plan, uid) {
  const need = PAGES[page];
  if (!need) return;
  // Watching one of your own saved reps (Replays tab) needs no package and uses no free session: the
  // page can only play the rep back. If that rep is not saved here, the drill's normal lock applies.
  if (['read-throw.html', 'pocket-pressure-3d.html', 'blitz-3d.html'].includes(page) && new URLSearchParams(location.search).has('replay') && window.qbReplayReady) {
    window.qbReplayReady.then((loaded) => { if (!loaded) drillLock(plan, uid, need); }, () => drillLock(plan, uid, need));
    return;
  }
  drillLock(plan, uid, need);
}
// Free drills are counted when the player starts one: the first tap or key on the drill (not on a link, so
// "← Drills" costs nothing, and not on one of these cards), or a snap in the drill's 3D view, which is a
// frame and sends 'snapped'. Opening the page, a reload, or a quick look uses nothing. A started drill is
// noted with the time in qbsense_free_open_<uid>, so the same drill stays open for 12 hours.
const OPEN_KEY = (uid) => `qbsense_free_open_${uid || 'guest'}`;
const OPEN_FOR = 12 * 3600 * 1000;
function openedMap(uid) {
  try { const map = JSON.parse(localStorage.getItem(OPEN_KEY(uid)) || '{}'); return map && typeof map === 'object' ? map : {}; } catch (error) { return {}; }
}
const openedRecently = (uid) => Date.now() - Number(openedMap(uid)[page] || 0) < OPEN_FOR;
function countOnFirstPlay(uid) {
  let counted = false;
  const count = () => {
    if (counted) return;
    counted = true;
    ['pointerdown', 'keydown'].forEach((type) => window.removeEventListener(type, onInput, true));
    window.removeEventListener('message', onFrame);
    if (openedRecently(uid)) return;
    const used = Math.min(FREE_SESSIONS, sampleUsed(uid) + 1);
    try {
      localStorage.setItem(sampleKey(uid), String(used));
      const map = openedMap(uid);
      map[page] = Date.now();
      localStorage.setItem(OPEN_KEY(uid), JSON.stringify(map));
    } catch (error) {}
    track('free_drill_start', { drill_name: page.replace(/\.html$/, ''), free_used: used });
  };
  const onInput = (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest('a, .qb-lock, .qb-home, .qb-rotate, .qb-howto, #howTo, .qb-plan-banner, .qb-teaser')) return;
    if (event.type === 'keydown' && ['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape'].includes(event.key)) return;
    count();
  };
  const onFrame = (event) => {
    if (event.origin === location.origin && event.data && event.data.source === 'qb3d' && event.data.type === 'snapped') count();
  };
  ['pointerdown', 'keydown'].forEach((type) => window.addEventListener(type, onInput, true));
  window.addEventListener('message', onFrame);
}
function drillLock(plan, uid, need) {
  // The weekly challenge is open to every signed-in player and uses no free drill: that visit of Read & Throw has only the
  // week's five plays (weekly-challenge.js, where FREE switches this off).
  if (window.QBWeekly && window.QBWeekly.FREE && window.QBWeekly.asked()) return;
  if (LEVEL[plan] >= LEVEL[need]) {
    // Varsity and up get the 3D view of Red-Zone, Two-Minute and Game Situations; Rookie gets the 2D diagram.
    if (VIEW_3D_PAGES.has(page)) limit3dView(plan);
    return;
  }
  // One drill is one free session: the drill's own page counts it, not the 3D view inside it.
  if (plan === 'none' && EMBEDDED_3D) return;
  if (plan === 'none' && SAMPLE_PAGES.has(page)) {
    // Each visit to a drill (2D or 3D) uses one free session.
    const used = sampleUsed(uid);
    // RPO is on the same page as Read & Throw, but it is a drill of its own.
    if (page === 'read-throw.html' && !new URLSearchParams(location.search).has('rpo') && (startsWithFirst(uid) || inFirst(uid))) {
      if (!inFirst(uid)) {
        localStorage.setItem(sampleKey(uid), '1');
        localStorage.setItem(firstKey(uid), '0');
      }
      firstTrial(uid);
      return;
    }
    if (startsWithFirst(uid)) {
      track('first_trial_card');
      trialCard('🏈', 'Start with Read & Throw', `Your first free drill is ${FIRST_REPS} quick reps of Read & Throw. After that, pick any ${FREE_SESSIONS - 1} drills, 2D or 3D.`,
        ['Play Read & Throw', 'read-throw.html'], ['Back to drills', 'index.html#drills']);
      return;
    }
    endOfDrillCard(uid);
    // A drill already started in the last 12 hours stays open: a reload, or coming back to it, is free.
    const open = (STYLE_SWITCH && used > 0) || openedRecently(uid);
    if ((open || used < FREE_SESSIONS) && VIEW_3D_PAGES.has(page)) start3dView();
    if (open) return;
    if (used < FREE_SESSIONS) {
      // The free drill is used when the player starts playing, not when the page opens (see countOnFirstPlay).
      countOnFirstPlay(uid);
      sampleBubble(`Free drill: starting this one leaves ${FREE_SESSIONS - used - 1} of ${FREE_SESSIONS}. `);
      return;
    }
  }
  const feature = page === 'playbook.html' ? 'Playbook uploads' : need === 'pro' ? 'This 3D drill' : 'This drill';
  lockPage(feature, need, plan);
}

// Drills with both a 2D diagram and a 3D quarterback view (the "view3d" menu).
const VIEW_3D_PAGES = new Set(['redzone-sim.html', 'twominute-sim.html', 'game-scenarios.html']);

// Without a package a drill opens in the 3D view; the 2D diagram stays in the menu. A player who picked 2D there keeps it
// for this visit, also when the drill loads again for another style.
const OWN_VIEW = 'qbsense_own_view';
if (VIEW_3D_PAGES.has(page)) document.addEventListener('change', (event) => {
  if (!event.isTrusted || event.target.id !== 'view3d') return;
  try { sessionStorage.setItem(OWN_VIEW, event.target.value); } catch (error) {}
});
function start3dView() {
  const select = document.getElementById('view3d');
  if (!select || select.value === '3d') return;
  try { if (sessionStorage.getItem(OWN_VIEW) === '2d') return; } catch (error) {}
  select.value = '3d';
  select.dispatchEvent(new Event('change', { bubbles: true })); // the drill puts the menu back if a session is already on
}

function limit3dView(plan) {
  if (LEVEL[plan] >= LEVEL.pro) return;
  const select = document.getElementById('view3d');
  if (!select) return;
  const option = select.querySelector('option[value="3d"]');
  if (option) {
    option.disabled = true;
    option.textContent = '3D quarterback view (Varsity)';
  }
  if (select.value === '3d') {
    select.value = '2d';
    select.dispatchEvent(new Event('change', { bubbles: true }));
  }
}

function homeGate(plan, uid) {
  css();
  // Lock sections of the home page the package does not include.
  for (const [id, [need, feature]] of Object.entries(SECTIONS)) {
    const section = document.getElementById(id);
    if (!section) continue;
    const old = section.querySelector(':scope > .qb-lock-card');
    if (old) old.remove();
    section.classList.toggle('qb-locked', LEVEL[plan] < LEVEL[need]);
    if (LEVEL[plan] < LEVEL[need]) section.prepend(lockCard(feature, need, plan, true));
  }
  // Players is included with All-Pro; following others and coach tracking come next.
  const players = document.getElementById('players');
  if (players && LEVEL[plan] >= LEVEL.team && !document.getElementById('qbPlayersSoon')) {
    const note = document.createElement('div');
    note.id = 'qbPlayersSoon';
    note.className = 'qb-plan-note';
    note.textContent = 'Coming soon with your All-Pro package: follow other players, and let coaches track their players’ training and results.';
    players.prepend(note);
  }
  // Drill list: mark what is locked and show the free sample. A card with a button for each view (2D
  // and 3D pages) marks the locked button itself, so the open one still reads as open.
  document.querySelectorAll('#drills .qb-badge').forEach((badge) => badge.remove());
  // Blitz Recognition has a page for each view: without a package its 3D button is the first one, which is also the
  // one drills-tab.js suggests.
  document.querySelectorAll('#drills .dr-views, #drills .dr-modes').forEach((row) => {
    const flat = row.querySelector('a[href^="blitz-sim.html"]'), deep = row.querySelector('a[href^="blitz-3d.html"]');
    if (flat && deep) { if (plan === 'none') flat.before(deep); else deep.before(flat); }
  });
  document.querySelectorAll('#drills .drill a[href]').forEach((link) => {
    // The card's own button says it for the 11v11, 7v7 and 5v5 links under it. RPO's address has a ?.
    if (link.closest('.dr-modes')) return;
    const file = link.getAttribute('href').split(/[?#]/)[0].toLowerCase();
    const need = DRILL_NEEDS[file] || PAGES[file];
    const row = link.closest('.drill');
    if (!need || LEVEL[plan] >= LEVEL[need]) return;
    if (plan === 'none' && SAMPLE_PAGES.has(file) && sampleUsed(uid) < FREE_SESSIONS) return;
    const label = document.createElement('span');
    label.className = 'qb-badge';
    label.textContent = `🔒 ${NAMES[need]}`;
    if (link.closest('.dr-views')) { link.append(label); return; }
    const name = row && row.querySelector('b');
    if (name) name.after(label);
  });
  const drills = document.getElementById('drills');
  const oldNote = document.getElementById('qbSampleNote');
  if (oldNote) oldNote.remove();
  if (drills && plan === 'none') {
    const left = Math.max(0, FREE_SESSIONS - sampleUsed(uid));
    const note = document.createElement('div');
    note.id = 'qbSampleNote';
    note.className = 'qb-plan-note warn qb-has-go';
    const words = document.createElement('span');
    words.textContent = startsWithFirst(uid)
      ? `${FREE_SESSIONS} free drills. Start with Read & Throw, then pick any ${FREE_SESSIONS - 1}.`
      : left
      ? `You have ${left} free ${left === 1 ? 'drill' : 'drills'} left.`
      : 'Your free drills are used up.';
    if (!left) note.dataset.used = '1';
    const go = document.createElement('button');
    go.type = 'button';
    go.className = 'qb-note-go';
    go.textContent = 'See packages';
    noteOffer(go);
    go.addEventListener('click', () => { trackClick('packages_click_home', { from: 'drills_note' }); openPackages(); });
    note.append(words, go);
    drills.prepend(note);
    // Free-trial players see the drills in the same order as paying players (the order in index.html).
  }
  // The Pricing tab is next to Invite, at the end for players who have a package. Remembered for the next visit, so that
  // no tab moves under a finger (index.html).
  const nav = document.getElementById('mainNav'), pricingTab = nav && nav.querySelector('[data-page="pricing"]'), invite = document.getElementById('inviteTab');
  if (pricingTab && uid) {
    if (plan !== 'none') { if (nav.lastElementChild !== pricingTab) nav.append(pricingTab); }
    else if (invite && invite.nextElementSibling !== pricingTab) invite.after(pricingTab);
    try { if (plan !== 'none') localStorage.setItem('qbsense_has_package', '1'); else localStorage.removeItem('qbsense_has_package'); } catch (error) {}
  }
  homeTeaser(plan, uid);
  homeOffer(plan, uid);
  pricingParent(plan === 'none' && Boolean(uid));
  // Pricing: show the current package.
  document.querySelectorAll('.price-card').forEach((card) => {
    const old = card.querySelector('.qb-current');
    if (old) old.remove();
    const tier = (card.querySelector('.price-tier') || {}).textContent || '';
    if (tier.trim().toLowerCase() === NAMES[plan].toLowerCase()) {
      const mark = document.createElement('div');
      mark.className = 'qb-current';
      mark.textContent = 'Your current package';
      card.prepend(mark);
    }
  });
}

// Guest mode: a signed-out visitor who came from the landing page's "Play a drill now" button
// (read-throw.html?guest=1, allowed by auth-guard.js) plays one 5-rep Read & Throw series. A card they can
// close asks them to sign up after rep 3 and when they head back; after the series, or on a later guest
// visit, a card they cannot close asks again. Guest results stay in this browser.
const GUEST_DONE = 'qbsense_guest_done';
const GUEST_REPS = 'qbsense_guest_reps';
const GUEST_STARTED = 'qbsense_guest_started';
const GUEST_LIMIT = 5, GUEST_NUDGE_AT = 3;
const isGuestPage = () => page === 'read-throw.html' && new URLSearchParams(location.search).has('guest');

function guestCard(heading) {
  css();
  if (document.querySelector('.qb-lock')) return;
  const cover = document.createElement('div');
  cover.className = 'qb-lock';
  cover.setAttribute('role', 'dialog');
  cover.setAttribute('aria-modal', 'true');
  const card = document.createElement('div');
  card.className = 'qb-lock-card';
  const icon = document.createElement('div');
  icon.className = 'qb-icon';
  icon.textContent = '🏈';
  const title = document.createElement('h2');
  title.textContent = heading;
  const text = document.createElement('p');
  text.textContent = `Create a free account to save your results and play ${FREE_SESSIONS - 1} more free drills of your choice, 3D included. No card needed.`;
  const join = document.createElement('a');
  join.href = 'index.html#signup';
  join.textContent = 'Create a free account';
  join.addEventListener('click', () => track('guest_signup_click', { from: 'end' }));
  const back = document.createElement('a');
  back.href = 'landing.html';
  back.className = 'qb-ghost';
  back.textContent = 'Back to QB Sense';
  card.append(icon, title, text, join, back);
  cover.append(card);
  document.body.append(cover);
  cardOffer(card, join); // what comes after the free drills
  window.addEventListener('keydown', (event) => event.stopImmediatePropagation(), true);
}

// A card the guest can close, part-way through the series or when they head back: sign up, or keep playing.
function nudgeCard(heading, from, leaveHref) {
  css();
  if (document.querySelector('.qb-lock')) return;
  track('guest_prompt', { from });
  const cover = document.createElement('div');
  cover.className = 'qb-lock';
  cover.setAttribute('role', 'dialog');
  cover.setAttribute('aria-modal', 'true');
  const card = document.createElement('div');
  card.className = 'qb-lock-card';
  const icon = document.createElement('div');
  icon.className = 'qb-icon';
  icon.textContent = '🏈';
  const title = document.createElement('h2');
  title.textContent = heading;
  const text = document.createElement('p');
  text.textContent = 'Save your progress with a free account and get 3 free drills, 3D included. No card needed.';
  const join = document.createElement('a');
  join.href = 'index.html#signup';
  join.textContent = 'Create a free account';
  join.addEventListener('click', () => track('guest_signup_click', { from }));
  const stay = document.createElement('a');
  stay.href = '#';
  stay.className = 'qb-ghost';
  stay.textContent = 'Keep playing';
  stay.addEventListener('click', (event) => { event.preventDefault(); cover.remove(); });
  card.append(icon, title, text, join, stay);
  if (leaveHref) {
    const leave = document.createElement('a');
    leave.href = leaveHref;
    leave.className = 'qb-ghost';
    leave.textContent = 'Leave';
    card.append(leave);
  }
  cover.append(card);
  document.body.append(cover);
}

function track(name, params) {
  if (window.qbTrack) window.qbTrack(name, params);
}
// For a click that opens another page: "beacon" lets the event go out while this page closes.
function trackClick(name, params) { track(name, { ...params, transport_type: 'beacon' }); }

function guestMode() {
  window.qbAccount = { uid: null, email: '', plan: 'none', guest: true };
  document.documentElement.dataset.plan = 'guest';
  // Once the guest's reps are used, every try to play (tap, click or key) is stopped and brings the card
  // back, so nothing can be played even if the card were hidden or closed.
  let blocked = false;
  const block = (heading) => {
    if (blocked) return;
    blocked = true;
    const stop = (event) => {
      if (event.target instanceof Element && event.target.closest('.qb-lock-card')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      guestCard(heading);
    };
    ['pointerdown', 'mousedown', 'touchstart', 'click', 'keydown'].forEach((type) => window.addEventListener(type, stop, { capture: true, passive: false }));
    guestCard(heading);
  };
  const stored = (key) => { try { return localStorage.getItem(key); } catch (error) { return null; } };
  const store = (key, value) => { try { localStorage.setItem(key, value); } catch (error) { /* private mode: kept in memory below */ } };
  if (stored(GUEST_DONE)) {
    block('You’ve played your free guest series');
    return;
  }
  css();
  const bar = document.createElement('div');
  bar.className = 'qb-plan-banner';
  // At the top, so it does not cover the drill's buttons along the bottom.
  bar.style.top = '14px';
  bar.style.bottom = 'auto';
  bar.textContent = 'Guest mode: one free 5-rep series. ';
  const join = document.createElement('a');
  join.href = 'index.html#signup';
  join.textContent = 'Create a free account';
  join.addEventListener('click', () => track('guest_signup_click', { from: 'banner' }));
  bar.append(join);
  document.body.append(bar);
  clearOfTips(bar);
  // On a phone it covers the drill's instructions, so it goes away after a few seconds.
  setTimeout(() => bar.remove(), 8000);
  // Counted once per browser, so a reload is not a second start.
  if (!stored(GUEST_STARTED)) { store(GUEST_STARTED, '1'); track('guest_start', { drill_name: 'read-throw' }); }
  // Start the guest in a 5-rep series, so the drill ends with a summary.
  const seriesButton = document.getElementById('series');
  if (seriesButton) seriesButton.click();
  // Guests stay in that series: the controls that leave it (a random situation, picking the play or
  // the defense, and the R key) are hidden, and "← Drills" goes back to the landing page.
  ['random', 'conceptPick', 'coveragePick'].forEach((id) => {
    const control = document.getElementById(id);
    if (!control) return;
    const item = control.closest('label') || control;
    item.hidden = true;
    item.style.display = 'none';
    control.disabled = true;
  });
  window.addEventListener('keydown', (event) => {
    if (event.key && event.key.toLowerCase() === 'r') event.stopImmediatePropagation();
  }, true);
  const back = document.getElementById('back');
  if (back) {
    back.href = 'landing.html';
    // Heading back before the series is done: one last, closable ask.
    let asked = false;
    back.addEventListener('click', (event) => {
      if (asked || blocked) return;
      asked = true;
      event.preventDefault();
      nudgeCard('Leaving already?', 'leave', 'landing.html');
    });
  }
  // Every rep a guest plays counts, in the series or not, and the count survives a reload, so leaving
  // the series (picking a play, a defense or a random situation) or reloading the page does not give
  // more reps. The card comes after the 10th rep's result.
  // The count is also kept in memory, for browsers that refuse localStorage (some private modes).
  let memory = null;
  const counted = () => {
    if (memory) return memory;
    try { memory = JSON.parse(stored(GUEST_REPS) || 'null'); } catch (error) { memory = null; }
    if (!memory || typeof memory.reps !== 'number') memory = { reps: 0, good: 0 };
    return memory;
  };
  const end = () => {
    if (blocked) return;
    const { reps, good } = counted();
    store(GUEST_DONE, '1');
    track('guest_series_done', { drill_name: 'read-throw', good_reads: good });
    bar.remove();
    // Stop play now; the card follows a moment later, so the 10th rep's result can be seen.
    // The heading fits the score: a first-timer with 0 or 1 good reads is not told "Nice work".
    const score = `${good} of ${reps} good reps`;
    const heading = good >= 4 ? `Great work: ${score}` : good >= 2 ? `Nice work: ${score}` : `Good start: ${score}`;
    block(heading);
    const card = document.querySelector('.qb-lock');
    if (card) { card.style.visibility = 'hidden'; setTimeout(() => { card.style.visibility = ''; }, 1000); }
  };
  if (counted().reps >= GUEST_LIMIT) { end(); return; }
  window.addEventListener('qbrepdone', (event) => {
    const count = counted();
    count.reps += 1;
    if (event.detail && event.detail.good) count.good += 1;
    store(GUEST_REPS, JSON.stringify(count));
    track('guest_rep', { rep: count.reps, good: Boolean(event.detail && event.detail.good) });
    if (count.reps >= GUEST_LIMIT) end();
    // Part-way through, after the rep's result has been seen: a closable ask.
    else if (count.reps === GUEST_NUDGE_AT) setTimeout(() => { if (!blocked) nudgeCard(count.good ? `Nice: ${count.good} of ${count.reps} good reps` : `${count.reps} reps in`, 'mid'); }, 1500);
  });
}

// "team" is true when the package only comes from a coach's team: then there is no subscription of their own to manage.
function apply(plan, user, team = false) {
  if (!user && isGuestPage()) { guestMode(); return; }
  window.qbAccount = user ? { uid: user.uid, email: user.email || '', plan, team, admin: ADMIN_UIDS.has(user.uid) } : { uid: null, email: '', plan };
  document.documentElement.dataset.plan = plan;
  if (plan === 'none' && user && boughtBefore && window === window.top) window.qbAccount.failing = lastPayment(window.qbAccount);
  if (plan === 'none' && user) countGuestSeries(user.uid);
  // For Home (home-today.js): the free drills that are left, and whether the next one has to be Read & Throw.
  if (plan === 'none' && user) Object.assign(window.qbAccount, { freeLeft: Math.max(0, FREE_SESSIONS - sampleUsed(user.uid)), freeFirst: startsWithFirst(user.uid) || inFirst(user.uid) });
  if (isHome) homeGate(plan, user && user.uid);
  else drillPageGate(plan, user && user.uid);
  window.dispatchEvent(new CustomEvent('qbplan', { detail: window.qbAccount }));
}

async function readPlan(force) {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) return { plan: 'none', user: null };
  if (ADMIN_UIDS.has(user.uid)) return { plan: 'team', user };
  let token = await getIdTokenResult(user, force);
  // A package a parent bought on their own phone is only in a new token, and the one kept here can be up to
  // an hour old: for 14 days after the player shared the link, ask for a new one.
  if (!force && !LEVEL[token.claims.plan] && Date.now() - Number(localStorage.getItem(ASKED_PARENT) || 0) < 14 * 24 * 3600 * 1000) {
    token = await getIdTokenResult(user, true).catch(() => token);
  }
  const plan = LEVEL[token.claims.plan] ? token.claims.plan : 'none';
  // The same rule as ownPlanOf in api/_firebase.js.
  const { ownPlan, team, subscription } = token.claims;
  boughtBefore = Boolean(subscription);
  return { plan, user, team: Boolean(team) && !LEVEL[ownPlan] };
}

// Sends the Google Analytics purchase event (analytics.js) after a confirmed checkout. The price and
// billing period come from what pricing-checkout.js remembered when the player clicked checkout; it
// is used once and cleared, so a reload does not count the purchase twice.
function trackPurchase(plan, user) {
  let picked = null;
  try {
    picked = JSON.parse(localStorage.getItem('qbsense_checkout') || 'null');
    localStorage.removeItem('qbsense_checkout');
  } catch (error) {}
  if (!picked || picked.plan !== plan || Date.now() - picked.at > 24 * 3600 * 1000) picked = null;
  if (!window.qbTrack) return;
  // A Varsity checkout starts a free trial (since 2026-12-18): nothing is paid yet, so it is trial_start,
  // not a purchase. The payment after the trial shows in Stripe.
  if (picked && picked.trial) {
    window.qbTrack('trial_start', { plan_name: plan, billing_period: picked.period, trial_days: picked.trial });
    return;
  }
  const value = picked ? Number(picked.price) : undefined;
  window.qbTrack('purchase', {
    transaction_id: `${user.uid}-${picked ? picked.at : Date.now()}`,
    currency: 'USD',
    value,
    billing_period: picked ? picked.period : 'unknown',
    items: [{ item_id: plan, item_name: NAMES[plan], price: value, quantity: 1 }],
  });
}

// A player who lands on the Pricing tab from a link (index.html#pricing) did not click the tab, which is
// what analytics.js counts, so that view is sent here: once, and only while that tab is open (the address
// keeps its #pricing when the player goes to another tab).
let arrivalTracked = false;
function trackPricingArrival(user, fromCheckout) {
  if (arrivalTracked || !isHome || !user || fromCheckout || location.hash !== '#pricing' || !document.querySelector('#pricing.active')) return;
  arrivalTracked = true;
  track('tab_view', { tab_name: 'pricing' });
}

// Reads the package of whoever is signed in now and shows the page for them. "current" is false once showPlayer
// (below) has started again for someone else: then this stops.
async function start(current) {
  if (!PACKAGES_ON) {
    // Paused: lock nothing. The account is still reported, for the quote form and checkout.
    await auth.authStateReady();
    const user = auth.currentUser;
    window.qbAccount = { uid: user ? user.uid : null, email: user ? user.email || '' : '', plan: 'none', paused: true, admin: Boolean(user && ADMIN_UIDS.has(user.uid)) };
    document.documentElement.dataset.plan = 'paused';
    window.dispatchEvent(new CustomEvent('qbplan', { detail: window.qbAccount }));
    return;
  }
  if (testPlan && testPlan in LEVEL) {
    apply(testPlan, { uid: 'local-test', email: 'test@localhost' });
    trackPricingArrival(true, false);
    return;
  }
  // Coming back from checkout: the payment is confirmed by Stripe a few seconds later, so check
  // the account again for up to about 30 seconds.
  const params = new URLSearchParams(location.search);
  const fromCheckout = params.get('checkout') === 'success';
  let { plan, user, team } = await readPlan(fromCheckout);
  if (!current()) return;
  // A parent who paid from parents.html has no account: their thank-you is on that page.
  if (fromCheckout && !user && localStorage.getItem('qbsense_parent_checkout')) { location.replace('parents.html?paid=1'); return; }
  apply(plan, user, team);
  // Paid from the iPhone app: the checkout ran in Safari, where the player is not signed in.
  if (fromCheckout && !user) banner('Thank you! Did you start in the QB Sense app? Go back to it now: your package is there.');
  trackPricingArrival(user, fromCheckout);
  if (fromCheckout && user) {
    banner('Confirming your payment…');
    for (let i = 0; i < 10 && plan === 'none'; i++) {
      await new Promise((resolve) => setTimeout(resolve, 3000));
      ({ plan, user, team } = await readPlan(true));
      if (!current()) return;
    }
    apply(plan, user, team);
    if (plan !== 'none') trackPurchase(plan, user);
    banner(plan === 'none'
      ? 'Your payment is still being confirmed. Reload this page in a minute.'
      : `You're on ${NAMES[plan]}. Enjoy your training!`);
    history.replaceState(null, '', location.pathname + location.hash);
  }
}

// Inside the iPhone app (app-mode.js) the checkout opens in Safari, so the payment finishes outside this page.
// Each time the player comes back to the app, look for the new package: a few times after a checkout they
// started here, once after they sent the link to a parent. Nothing is shown while looking.
let lookingForPackage = false;
async function lookForPackage() {
  const account = window.qbAccount;
  if (lookingForPackage || !account || !account.uid || account.admin || account.plan !== 'none') return;
  const recent = (time, days) => Date.now() - Number(time || 0) < days * 24 * 3600 * 1000;
  let started = 0;
  try { started = JSON.parse(localStorage.getItem('qbsense_checkout') || '{}').at; } catch (error) {}
  const tries = recent(started, 1) ? 5 : recent(localStorage.getItem(ASKED_PARENT), 14) ? 1 : 0;
  lookingForPackage = true;
  try {
    for (let i = 0; i < tries; i++) {
      if (i) await new Promise((resolve) => setTimeout(resolve, 3000));
      const { plan, user, team } = await readPlan(true);
      if (!user || user.uid !== account.uid) break; // logged out, or someone else logged in
      if (plan === 'none') continue;
      trackPurchase(plan, user);
      if (!isHome) { location.reload(); break; } // a drill page: open it again without its lock
      apply(plan, user, team);
      banner(`You're on ${NAMES[plan]}. Enjoy your training!`);
      break;
    }
  } catch (error) { /* no internet: the next time the app is opened */ }
  lookingForPackage = false;
}

// Moving up from Rookie to Varsity happens on Stripe's page, often on a parent's phone, and the package kept here can be
// up to an hour old. So a Rookie player's newest one is asked for in the background; only a better one changes anything.
let askedForUpgrade = 0;
let touched = false; // a tap or a key: on a drill page the player may be in the middle of a play
['pointerdown', 'keydown'].forEach((type) => window.addEventListener(type, () => { touched = true; }, { capture: true, once: true }));
async function lookForUpgrade() {
  const account = window.qbAccount;
  if (window !== window.top || !account || !account.uid || account.admin || account.team || !(account.plan === 'starter' || account.failed || account.back)) return;
  if (Date.now() - askedForUpgrade < 20000) return;
  askedForUpgrade = Date.now();
  try {
    const { plan, user, team } = await readPlan(true);
    if (window.qbAccount !== account || !user || user.uid !== account.uid || LEVEL[plan] <= LEVEL[account.plan]) return;
    if (!isHome) { // a drill page: open it again without its lock, or leave a started drill alone (the next page is right)
      if (!touched || document.querySelector('.qb-lock')) location.reload();
      return;
    }
    apply(plan, user, team);
    banner(`You're on ${NAMES[plan]}. Enjoy your training!`);
  } catch (error) { /* no internet: asked again on the next page */ }
}

// Logging in, signing up and logging out on index.html do not load the page again, so there the page is shown anew
// each time the signed-in player changes. Without this it kept treating a new player as signed out (checkout refused,
// free version for paying players), and someone who logged in after another player as that other player.
// Only the newest run counts: an older one may still be waiting for Stripe or for a slow connection.
let runs = 0;
function showPlayer() {
  const run = ++runs, current = () => run === runs;
  // Until the package is read nobody is known, so nothing can be bought or shared in the previous player's name.
  window.qbAccount = null;
  document.querySelectorAll('.qb-plan-banner').forEach((bar) => bar.remove());
  // The numbers on Home and Drills, Results and Progress are this player's too: they redraw on this event.
  if (run > 1) setTimeout(() => window.dispatchEvent(new Event('storage')), 0);
  return start(current).catch((error) => {
    console.warn('Package check failed:', error.message);
    // If the package cannot be read, treat it as no package; a reload tries again.
    if (current()) apply('none', auth.currentUser);
  }).then(() => {
    if (inApp) lookForPackage(); // iOS may have closed the app or its page while the player was paying
    lookForUpgrade();
  });
}

const inApp = window.qbApp && window === window.top;
if (inApp) window.addEventListener('qbappactive', lookForPackage);
// Back from Stripe's page: look on the home page, or where a lock is in the way. Never in the middle of a drill.
function backAgain() { if (document.visibilityState === 'visible' && (isHome || document.querySelector('.qb-lock'))) lookForUpgrade(); }
document.addEventListener('visibilitychange', backAgain);
window.addEventListener('pageshow', (event) => { if (event.persisted) backAgain(); });
if (inApp) window.addEventListener('qbappactive', backAgain);

window.qbPlanReady = new Promise((ready) => {
  // Firebase calls this once when the page opens, then each time another player, or nobody, is signed in.
  if (isHome) onAuthStateChanged(auth, () => ready(showPlayer()));
  // Drill pages show one player only: auth-guard.js sends them to index.html once signed out.
  else ready(showPlayer());
});
