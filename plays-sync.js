// Playbook page: keeps the player's own plays (11v11, 7v7 and 5v5) on their account, so they are there on every
// device. It is off until the player turns it on under My plays. The drills always read the plays in this
// browser; this copies them both ways through /api/plays, which only answers for the signed-in player.
const STORE = { '11v11': 'qbsense_team_playbook', '7v7': 'qbsense_seven_playbook', '5v5': 'qbsense_flag_playbook' };
const MODES = Object.keys(STORE), STATE = 'qbsense_plays_sync';
const here = window.qbApp ? 'on this device' : 'in this browser'; // the iPhone app shows no browser

const parse = (text) => { try { return JSON.parse(text); } catch (error) { return null; } };
// A mode's plays as JSON text, '' for none: the form they are compared and sent in.
function local(mode) {
  const data = parse(localStorage.getItem(STORE[mode])), plays = data && Array.isArray(data.plays) ? data.plays : [];
  return plays.length ? JSON.stringify(plays) : '';
}
function put(mode, text) {
  if (text) localStorage.setItem(STORE[mode], JSON.stringify({ plays: parse(text) || [] })); else localStorage.removeItem(STORE[mode]);
}
const mark = (text) => { let h = 5381; for (let i = 0; i < text.length; i++) h = (h * 33 ^ text.charCodeAt(i)) >>> 0; return `${text.length}:${h}`; };
// What this browser and the account agreed on last: { owner, rev, base: { mode: mark } }.
const state = () => parse(localStorage.getItem(STATE)) || {};
const setState = (s) => (s ? localStorage.setItem(STATE, JSON.stringify(s)) : localStorage.removeItem(STATE));
// Both sides changed: every play of both, once each.
function union(a, b) {
  const seen = new Set(), out = [];
  for (const p of [...(parse(a) || []), ...(parse(b) || [])]) { const key = JSON.stringify(p); if (!seen.has(key)) { seen.add(key); out.push(p); } }
  return out.length ? JSON.stringify(out) : '';
}
function merge(mine, theirs, base) {
  if (mine === theirs) return mine;
  if (base !== undefined && mark(mine) === base) return theirs; // only the account changed
  if (base !== undefined && mark(theirs) === base) return mine; // only this browser changed
  return union(theirs, mine);
}

let uid = null, call = null, status = 'out', savedAt = null;
async function syncNow() {
  for (let tries = 0; tries < 3; tries++) {
    const remote = await call({ action: 'get' });
    if (!remote.on) { if (state().owner === uid) setState(null); status = 'off'; return; }
    let s = state();
    // Another player's plays are in this browser: theirs are set aside, not mixed with this player's.
    if (s.owner && s.owner !== uid) {
      localStorage.setItem(`${STATE}_${s.owner}`, JSON.stringify({ s, plays: Object.fromEntries(MODES.map((m) => [m, local(m)])) }));
      const kept = parse(localStorage.getItem(`${STATE}_${uid}`));
      MODES.forEach((m) => put(m, kept ? kept.plays[m] : ''));
      localStorage.removeItem(`${STATE}_${uid}`);
      s = kept ? kept.s : { owner: uid, base: Object.fromEntries(MODES.map((m) => [m, mark('')])) };
    }
    const base = s.owner === uid ? s.base || {} : {}, next = {};
    let changed = false;
    for (const m of MODES) {
      const mine = local(m);
      next[m] = merge(mine, remote.plays[m] || '', base[m]);
      if (next[m] !== mine) { put(m, next[m]); changed = true; }
    }
    if (changed) redraw();
    let saved = remote;
    if (MODES.some((m) => next[m] !== (remote.plays[m] || ''))) {
      saved = await call({ action: 'save', rev: remote.rev, plays: next });
      if (saved.conflict) { setState({ owner: uid, base: Object.fromEntries(MODES.map((m) => [m, mark(remote.plays[m] || '')])) }); continue; }
    }
    setState({ owner: uid, base: Object.fromEntries(MODES.map((m) => [m, mark(next[m])])) });
    status = 'on'; savedAt = new Date();
    return;
  }
  throw new Error('busy');
}
// One request at a time.
let running = Promise.resolve();
function run(job) {
  running = running.then(async () => {
    if (!uid) return;
    try { await job(); } catch (error) { console.warn('Plays not synced:', error.message); status = status === 'on' || state().owner === uid ? 'failed' : 'off-failed'; }
    show();
  });
  return running;
}
const turnOn = () => run(async () => {
  const first = await call({ action: 'save', plays: Object.fromEntries(MODES.map((m) => [m, local(m)])) });
  if (!first.conflict) setState({ owner: uid, base: Object.fromEntries(MODES.map((m) => [m, mark(local(m))])) });
  await syncNow();
});
const turnOff = () => run(async () => { await call({ action: 'delete' }); setState(null); status = 'off'; });
// Plays are saved a moment after they change.
const dirty = () => { const s = state(); return s.owner === uid && MODES.some((m) => mark(local(m)) !== (s.base || {})[m]); };
setInterval(() => { if (uid && status === 'on' && dirty()) { status = 'saving'; show(); run(syncNow); } }, 1500);

function redraw() {
  // The play that is open in the builder may have moved in the list: the builder looks for it (playbook.js, flag-playbook.js).
  if (window.pbDeleted) window.pbDeleted(-1);
  const style = window.pbStyle ? window.pbStyle() : '11v11';
  if (window.pbShowStyle) window.pbShowStyle(style); else if (window.update) window.update();
}
const card = document.getElementById('playsAccount');
function show() {
  if (!card) return;
  card.classList.toggle('hidden', status === 'out');
  const on = ['on', 'saving', 'failed'].includes(status);
  card.querySelector('b').textContent = on ? '☁️ On your account' : window.qbApp ? '📱 On this device only' : '💻 In this browser only';
  card.querySelector('p').textContent = status === 'saving' ? 'Saving your plays…'
    : status === 'on' ? `Your 11v11, 7v7 and 5v5 plays are saved to your account${savedAt ? ` (${savedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})` : ''}. On another device, sign in and open this page once.`
    : status === 'failed' ? 'Your account could not be reached. Your plays are safe ' + here + '.'
    : status === 'off-failed' ? 'That did not work. Your plays are safe ' + here + '. Please try again.'
    : 'Save your plays to your account to have them on every device you sign in on.';
  const main = card.querySelector('[data-do="main"]'), off = card.querySelector('[data-do="off"]');
  main.textContent = status === 'failed' ? 'Try again' : 'Save to my account';
  main.classList.toggle('hidden', status === 'on' || status === 'saving');
  off.classList.toggle('hidden', !on);
}
if (card) card.addEventListener('click', (e) => {
  const what = e.target.dataset.do;
  if (what === 'main') { if (status === 'failed') run(syncNow); else turnOn(); }
  if (what === 'off' && confirm('Delete the copy of your plays on your account? They stay ' + here + '.')) turnOff();
});
// A signed-in player. "ask" sends a request to the server and gives its answer.
async function connect(id, ask) { uid = id; call = ask; if (!id) { status = 'out'; show(); return; } await run(syncNow); }
window.qbPlays = { connect, run: () => run(syncNow), turnOn, turnOff, status: () => status };

try {
  const { initializeApp, getApps, getApp } = await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js');
  const { getAuth, onAuthStateChanged } = await import('https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js');
  const app = getApps().length ? getApp() : initializeApp({ apiKey: 'AIzaSyDuvuM5uTaAY7tV3nazl7hZdCgC3GdxeC0', authDomain: 'qb-sense.firebaseapp.com', projectId: 'qb-sense', appId: '1:304842558509:web:0732a12a9ad5cd9e60bca4' });
  onAuthStateChanged(getAuth(app), (user) => connect(user ? user.uid : null, async (body) => {
    const answer = await fetch('/api/plays', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` }, body: JSON.stringify(body) });
    if (answer.status === 409) return { conflict: true };
    if (!answer.ok) throw new Error(`server ${answer.status}`);
    return answer.json();
  }));
} catch (error) { console.warn('Plays stay in this browser:', error.message); }
