// Invite a friend, on index.html: where a signed-in player sees it, and how the link is sent. referral.js loads this
// file and hands over what the server answered (api/referral.js, action "status").
//
//   A button at the top of every tab ("Invite a friend, 25% off"; on phones and tablets the tab "Invite", which is in
//   index.html), and a card on Home. Both open the pop-up with the player's link. The card with every rule stays on the Pricing tab.
//   The pop-up also opens by itself on Home, for players who have not sent their link yet: with a package of their own
//   at most once every 30 days; without one a single time, after their first free drill. Never on the day the offer
//   pop-up (plan-gate.js) was shown, and never on top of another card.
//   index.html#invite opens it too (a link for a post or a story).
//
// Keep it true: the reward needs a friend who signs up with the link AND buys a package. New texts need a pair in
// lang/es-app.js, fr-app.js and de-app.js. Events: invite_open, invite_copy, invite_share {from}, invite_popup_view,
// invite_popup_close {by}. from: top, tab, home, link, popup, pricing.
const REMIND_DAYS = 30;
// Just back from the payment page: the address the page was opened with (plan-gate.js tidies it at once).
const PAID = /[?&]checkout=/.test((performance.getEntriesByType('navigation')[0] || location).name || location.href);
const read = (key) => { try { return localStorage.getItem(key); } catch (error) { return null; } };
const write = (key, value) => { try { localStorage.setItem(key, value); } catch (error) { /* storage blocked */ } };
const track = (name, params) => { if (window.qbTrack) window.qbTrack(name, params); };
const dollars = (cents) => `$${(cents / 100).toFixed(cents % 100 ? 2 : 0)}`;
const GIFT = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12v8.2h16V12M2.8 7.6h18.4V12H2.8zM12 7.6v12.6M12 7.6S10.8 3 8 3a2.3 2.3 0 0 0 0 4.6zm0 0S13.2 3 16 3a2.3 2.3 0 0 1 0 4.6z"/></svg>';

const CSS = `
#inviteTop{display:inline-flex;align-items:center;gap:7px;padding:7px 8px 7px 12px;border:0;border-radius:6px;background:#2EC4E6;color:#0A1628;font-weight:800;font-size:12.5px;line-height:1.2;white-space:nowrap;cursor:pointer}
#inviteTop:hover{background:#7FE3F7}
#inviteTop b{padding:3px 7px;border-radius:4px;background:#0A1628;color:#7FE3F7;font-size:11.5px}
#inviteTop svg{flex:none;display:block}
.qbi-card{position:relative;display:flex;align-items:center;justify-content:space-between;gap:20px;margin:0 0 14px;padding:20px 24px;border-radius:18px;border:1px solid rgba(46,196,230,.5);background:radial-gradient(circle at 92% 0%,rgba(46,196,230,.24),transparent 46%),linear-gradient(135deg,#0A1628,#123049);overflow:hidden;color:#D5DEEA}
.qbi-card:before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:#2EC4E6}
.qbi-card>div{min-width:0}
.qbi-card .rs-kicker{display:flex;align-items:center;gap:8px;margin-bottom:6px;color:#7FE3F7}
.qbi-card h3{margin:0;font-size:24px;line-height:1.15;color:#fff;text-wrap:balance}
.qbi-card p{margin:6px 0 0;font-size:14.5px;line-height:1.45}
.qbi-card small{display:block;margin-top:10px;color:#B9C7DB;font-size:12.5px;font-weight:700}
body .qbi-card .btn.primary{flex:none;min-height:48px;padding:14px 20px;background:#2EC4E6!important;border-color:#2EC4E6!important;color:#0A1628!important;box-shadow:none!important}
body .qbi-card .btn.primary:hover{background:#7FE3F7!important;border-color:#7FE3F7!important}
.qbi-veil{position:fixed;inset:0;z-index:2147482300;display:flex;overflow:auto;padding:16px;background:rgba(4,9,18,.78);animation:qbi-in .25s ease-out}
.qbi-pop,.qbi-pop *{box-sizing:border-box}
.qbi-pop{position:relative;margin:auto;width:100%;max-width:410px;overflow:hidden;padding:28px 24px 20px;border-radius:24px;border:2px solid #2EC4E6;text-align:center;color:#F4F1EA;background:radial-gradient(ellipse 100% 60% at 50% 0,rgba(46,196,230,.3),transparent 72%),linear-gradient(180deg,#16233F,#0A1628);box-shadow:0 30px 80px rgba(0,0,0,.6);font:500 16px/1.45 Barlow,"Segoe UI",Arial,sans-serif;animation:qbi-up .35s cubic-bezier(.2,.9,.3,1.2)}
.qbi-pop:focus{outline:0}
.qbi-pop h2{margin:0;padding:0 34px;color:#7FE3F7;font:800 74px/.86 "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:-.01em;text-transform:uppercase}
.qbi-pop h2+p{margin:10px 0 0;color:#fff;font:800 25px/1.08 "Barlow Condensed","Arial Narrow",Arial,sans-serif;text-transform:uppercase;text-wrap:balance}
.qbi-pop .qbi-how{margin:14px 0 16px;color:#D5DEEA;font-size:16px;line-height:1.45;text-wrap:pretty}
.qbi-pop input{display:block;width:100%;max-width:none;margin:0 0 10px;padding:12px;border-radius:10px;border:1px solid #3A4D72;background:#0F1930;color:#D5DEEA;font:500 14px/1.2 Barlow,"Segoe UI",Arial,sans-serif;text-align:center;text-overflow:ellipsis}
.qbi-pop .qbi-main,.qbi-pop .qbi-second{display:block;width:100%;min-height:54px;margin:0 0 8px;padding:8px 14px;border-radius:14px;font:700 19px/1.2 Barlow,"Segoe UI",Arial,sans-serif;cursor:pointer}
.qbi-pop .qbi-main{border:0;background:#2EC4E6;color:#0A1628}
.qbi-pop .qbi-second{min-height:46px;border:1px solid #4A5F88;background:transparent;color:#fff;font-size:16px}
.qbi-pop .qbi-said{min-height:22px;margin:0;color:#BBF7D0;font-size:15px;font-weight:600}
.qbi-pop .qbi-stats{display:flex;justify-content:center;flex-wrap:wrap;gap:4px 22px;margin:2px 0 8px;color:#D5DEEA;font-size:15px}
.qbi-pop .qbi-stats b{margin-right:5px;color:#fff;font-size:20px}
.qbi-pop .qbi-fine{margin:6px 0 0;color:#A9B8CE;font-size:13px;line-height:1.45;text-wrap:pretty}
.qbi-pop .qbi-later{margin-top:4px;padding:10px;border:0;background:none;color:#B9C6D9;font:600 15px/1.2 Barlow,"Segoe UI",Arial,sans-serif;text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.qbi-pop .qbi-x{position:absolute;top:8px;right:8px;width:44px;height:44px;border:0;border-radius:50%;background:none;color:#B9C6D9;font:400 28px/1 Arial,sans-serif;cursor:pointer}
#inviteTop:focus-visible,#inviteTab:focus-visible,.qbi-card button:focus-visible,.qbi-pop button:focus-visible{outline:3px solid #fff;outline-offset:2px}
@media (max-width:1099px){#inviteTop{display:none}}
@media (max-width:640px){.qbi-card{flex-direction:column;align-items:stretch;gap:14px;padding:18px}body .qbi-card .btn.primary{width:100%}}
@media (max-width:360px){.qbi-pop{padding:26px 16px 16px}.qbi-pop h2{padding:0 24px;font-size:64px}}
@media (max-height:480px){.qbi-pop{max-width:640px;padding:16px 20px 12px}.qbi-pop h2,.qbi-pop h2+p{display:inline;padding:0;font-size:30px;line-height:1.1}.qbi-pop h2+p{margin-left:9px;font-size:22px}.qbi-pop .qbi-how{margin:8px 0 10px}.qbi-pop .qbi-main{min-height:46px}}
@keyframes qbi-in{from{opacity:0}}@keyframes qbi-up{from{transform:translateY(26px) scale(.96);opacity:0}}
@media (prefers-reduced-motion:reduce){.qbi-veil,.qbi-pop{animation:none}}`;

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}
const usedKey = (uid) => `qbsense_invite_used_${uid}`; // the link was sent or copied
const seenKey = (uid) => `qbsense_invite_popup_${uid}`;

// The two ways to send the link, the same in the pop-up and on the Pricing tab. said(text) tells the player what happened.
export async function copyLink(link, input, uid, from, said) {
  let copied = false;
  try { await navigator.clipboard.writeText(link); copied = true; } catch (error) { input.select(); copied = document.execCommand('copy'); }
  if (!copied) return; // the link stays selected
  write(usedKey(uid), String(Date.now()));
  track('invite_copy', { from });
  said('Copied!');
}
export async function shareLink(link, uid, from) {
  try {
    await navigator.share({
      title: window.qbApp ? 'QB Sense' : 'QB Sense VR',
      text: window.qbApp ? 'I train my quarterback reads on QB Sense. Sign up with my link and try 3 free drills:' : 'I train my quarterback reads on QB Sense VR. Sign up with my link and try 3 free drills:',
      url: link,
    });
  } catch (error) { return; } // closed the share menu
  write(usedKey(uid), String(Date.now()));
  track('invite_share', { from });
}

// What one friend is worth to this player. s: the server's answer.
function deal(s) {
  const start = 'When a friend signs up with your link and buys a package, ';
  if (s.yearly && s.rewardCents) return `${start}you get ${dollars(s.rewardCents)} off your next yearly bill.`;
  if (s.rewardCents) return `${start}your next month is ${dollars(s.rewardCents * 3)} instead of ${dollars(s.rewardCents * 4)}.`;
  return `${start}you get 25% off a month of your package.`;
}
const adds = (s) => (s.rewardCents ? 'Every friend who buys takes another 25% off a month.' : 'No package of your own yet? Your rewards wait for you.');
function stats(s) {
  const one = (n, label) => el('span', {}, el('b', { textContent: String(n) }), label);
  return el('div', { className: 'qbi-stats' }, one(s.joined, 'signed up'), one(s.bought, 'bought a package'));
}

// The tab "Invite" is there before the server has answered: a tap that comes too early opens the pop-up a moment later.
const tab = document.getElementById('inviteTab');
let ready = null, waiting = false;
if (tab) tab.addEventListener('click', () => { if (ready) ready('tab'); else waiting = true; });

// Nobody is signed in, or somebody else.
export function remove() {
  ready = null;
  waiting = false;
  if (tab) tab.style.display = '';
  document.querySelectorAll('.qbi').forEach((part) => part.remove());
}
// No answer from the server: there is no link to send, so no tab either.
export function unavailable() { if (tab) tab.style.display = 'none'; }

// Everything on the page for this player. Called again for the next one; remove() clears it when nobody is signed in.
export function show(s, link, uid) {
  const early = waiting;
  remove();
  if (!document.getElementById('qbInviteStyle')) document.head.append(el('style', { id: 'qbInviteStyle', textContent: CSS }));
  const open = (from) => { track('invite_open', { from }); popup(s, link, uid, from); };
  ready = open;

  const settings = document.getElementById('settingsButton') || document.getElementById('logoutButton');
  if (settings) {
    const top = el('button', { type: 'button', id: 'inviteTop', className: 'qbi', innerHTML: GIFT }, el('span', { textContent: 'Invite a friend' }), el('b', { textContent: '25% off' }));
    top.setAttribute('aria-haspopup', 'dialog');
    top.addEventListener('click', () => open('top'));
    settings.before(top);
  }

  const weekly = document.getElementById('weeklyCard');
  if (weekly) {
    const go = el('button', { type: 'button', className: 'btn primary', textContent: 'Invite a friend' });
    go.addEventListener('click', () => open('home'));
    const kicker = el('div', { className: 'rs-kicker', innerHTML: GIFT }, el('span', { textContent: 'Invite a friend' }));
    weekly.after(el('div', { id: 'inviteHome', className: 'qbi qbi-card' },
      el('div', {}, kicker, el('h3', { textContent: 'Get 25% off a month' }), el('p', { textContent: deal(s) }), el('small', { textContent: adds(s) })), go));
  }

  if (early) open('tab');
  else if (location.hash === '#invite') open('link');
  else setTimeout(() => { if (ready === open) byItself(s, link, uid); }, 4000); // still the same player
}

function byItself(s, link, uid) {
  const seen = Number(read(seenKey(uid)) || 0), ago = (key) => Date.now() - Number(read(key) || 0), DAY = 24 * 3600 * 1000;
  if (read(usedKey(uid)) || PAID) return;
  if (s.rewardCents ? ago(seenKey(uid)) < REMIND_DAYS * DAY : seen || !Number(read(`qbsense_free_sessions_v2_${uid}`) || 0)) return;
  if (ago(`qbsense_sale_popup_${uid}`) < DAY || !document.querySelector('#home.active')) return;
  const overlay = document.getElementById('authOverlay');
  if ((overlay && getComputedStyle(overlay).display !== 'none') || document.querySelector('.qb-home, .qb-lock')
    || [...document.querySelectorAll('[role="dialog"],dialog[open]')].some((box) => box.id !== 'qbCookie' && box.getClientRects().length)) return;
  if (!popup(s, link, uid, 'popup')) return;
  write(seenKey(uid), String(Date.now()));
  track('invite_popup_view');
}

function popup(s, link, uid, from) {
  if (document.querySelector('.qbi-veil')) return null;
  const alone = from === 'popup', before = document.activeElement;
  const title = el('h2', { id: 'qbInviteTitle', textContent: '25% off' });
  const input = el('input', { type: 'text', value: link, readOnly: true, ariaLabel: 'Your invite link' });
  input.addEventListener('focus', () => input.select());
  const said = el('p', { className: 'qbi-said' });
  said.setAttribute('role', 'status');
  const copy = el('button', { type: 'button', textContent: 'Copy link' });
  copy.addEventListener('click', () => copyLink(link, input, uid, from, (text) => { said.textContent = text; setTimeout(() => { said.textContent = ''; }, 2500); }));
  const ways = [copy];
  if (navigator.share) {
    const share = el('button', { type: 'button', textContent: 'Share my link' });
    share.addEventListener('click', () => shareLink(link, uid, from));
    if (matchMedia('(pointer: coarse)').matches) ways.unshift(share); else ways.push(share); // a phone shares, a computer copies
  }
  ways.forEach((way, i) => { way.className = i ? 'qbi-second' : 'qbi-main'; });
  const x = el('button', { type: 'button', className: 'qbi-x', textContent: '×', ariaLabel: 'Close' });
  const card = el('div', { className: 'qbi-pop', tabIndex: -1 }, x, title,
    el('p', { textContent: 'a month for every friend who buys a package' }),
    el('p', { className: 'qbi-how', textContent: deal(s) }), input, ...ways, said);
  if (s.joined) card.append(stats(s));
  card.append(el('p', { className: 'qbi-fine', textContent: adds(s) }),
    el('p', { className: 'qbi-fine', textContent: 'The friend needs a new account made with your link. The reward is a credit on your QB Sense subscription, not cash.' }));
  const veil = el('div', { className: 'qbi qbi-veil' }, card);
  veil.setAttribute('role', 'dialog');
  veil.setAttribute('aria-modal', 'true');
  veil.setAttribute('aria-labelledby', title.id);

  function close(by) {
    document.removeEventListener('keydown', keys, true);
    veil.remove();
    if (before && before.focus) before.focus({ preventScroll: true });
    if (alone) track('invite_popup_close', { by });
  }
  function keys(event) {
    if (!veil.isConnected) { document.removeEventListener('keydown', keys, true); return; } // logged out meanwhile
    if (event.key === 'Escape') { event.preventDefault(); close('key'); return; }
    if (event.key !== 'Tab') return;
    // The keyboard stays on the card while it is open.
    const all = [...card.querySelectorAll('button,input')], first = all[0], last = all[all.length - 1], at = document.activeElement;
    if (event.shiftKey && (at === first || at === card)) { event.preventDefault(); last.focus(); } else if (!event.shiftKey && at === last) { event.preventDefault(); first.focus(); }
  }
  x.addEventListener('click', () => close('x'));
  if (alone) {
    const later = el('button', { type: 'button', className: 'qbi-later', textContent: 'Not now' });
    later.addEventListener('click', () => close('later'));
    card.append(later);
  }
  veil.addEventListener('click', (event) => { if (event.target === veil) close('outside'); });
  document.addEventListener('keydown', keys, true);
  document.body.append(veil);
  card.focus({ preventScroll: true });
  return veil;
}
