// Coach & Team on the Pricing page (index.html): players join a team with their coach's code, coaches
// see their code, seats and players, and admins create and end teams. Everything goes through
// /api/team, which checks the signed-in account; the page cannot change a team itself.
// Load it as a module after the page's other Firebase scripts.
import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const app = getApps().length ? getApp() : initializeApp({
  apiKey: 'AIzaSyDuvuM5uTaAY7tV3nazl7hZdCgC3GdxeC0',
  authDomain: 'qb-sense.firebaseapp.com',
  projectId: 'qb-sense',
  appId: '1:304842558509:web:0732a12a9ad5cd9e60bca4',
});
const auth = getAuth(app);
const NAMES = { starter: 'Rookie', pro: 'Varsity', team: 'All-Pro' };

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  children.flat().forEach((c) => node.append(c instanceof Node ? c : document.createTextNode(String(c))));
  return node;
}
async function call(body) {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in first.');
  const response = await fetch('/api/team', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await user.getIdToken()}` },
    body: JSON.stringify(body),
  });
  let data = {};
  try { data = await response.json(); } catch (error) { /* not JSON */ }
  if (!response.ok) throw new Error(data.error || `The team service did not answer (${response.status}).`);
  return data;
}
// After a change to the account's package, get a fresh sign-in token and reload so every lock updates.
async function refreshAccount() {
  await auth.currentUser.getIdToken(true);
  location.reload();
}

const card = el('div', { id: 'teamCard', className: 'card' });
card.style.scrollMarginTop = '120px';
const status = el('p', { role: 'status' });
const say = (text, ok) => { status.textContent = text; status.style.color = ok ? '#14532D' : '#B91C1C'; };
const button = (text, onClick, primary) => { const b = el('button', { type: 'button', className: primary ? 'btn primary' : 'btn', textContent: text }); b.addEventListener('click', onClick); return b; };

// A team code from an invitation link (?team=CODE), kept for this visit so it survives signing up.
const linkCode = (() => {
  const code = new URLSearchParams(location.search).get('team');
  if (code && /^[A-Za-z0-9-]{8,9}$/.test(code)) sessionStorage.setItem('qbsense_team_code', code.toUpperCase());
  return sessionStorage.getItem('qbsense_team_code') || '';
})();

// Invitations from coaches who added this account's email: join with one click.
function inviteBoxes(invites) {
  return invites.map((invite) => {
    const join = button(`Join ${invite.name}`, async () => {
      join.disabled = true; say('Joining…', true);
      try { await call({ action: 'join', code: invite.code }); sessionStorage.removeItem('qbsense_team_code'); say(`You joined ${invite.name}. Unlocking your package…`, true); await refreshAccount(); }
      catch (error) { say(error.message); join.disabled = false; }
    }, true);
    return el('div', { className: 'team-invite' }, el('h3', {}, 'You’re invited'),
      el('p', {}, invite.coachEmail ? `${invite.coachEmail} added you to ` : 'You were added to ', el('b', {}, invite.name),
        '. Join to get the team’s package on your account; your coach will be able to see your drill stats.'), join);
  });
}

function joinBox() {
  const input = el('input', { id: 'teamCode', placeholder: 'Example: K7QF-2MXD', maxLength: 12, autocomplete: 'off', value: linkCode });
  input.style.textTransform = 'uppercase';
  const join = button('Join team', async () => {
    join.disabled = true; say('Joining…', true);
    try { const r = await call({ action: 'join', code: input.value }); sessionStorage.removeItem('qbsense_team_code'); say(`You joined ${r.team.name}. Unlocking your package…`, true); await refreshAccount(); }
    catch (error) { say(error.message); join.disabled = false; }
  }, true);
  return [el('h3', {}, 'Join your team'),
    el('p', {}, 'Is your coach or school paying for QB Sense? Enter the team code they gave you. Your own account gets the team’s package, at home or anywhere, and your results stay yours.'),
    el('div', { className: 'field' }, el('label', { htmlFor: 'teamCode' }, 'Team code'), input), join];
}

function memberBox(team) {
  const leave = button('Leave team', async () => {
    if (!confirm(`Leave ${team.name}? You will lose the team's package (your own package, if you have one, stays).`)) return;
    leave.disabled = true;
    try { await call({ action: 'leave' }); say('You left the team.', true); await refreshAccount(); }
    catch (error) { say(error.message); leave.disabled = false; }
  });
  return [el('h3', {}, 'Your team'),
    el('p', {}, `You are on `, el('b', {}, team.name), ` with the ${NAMES[team.plan] || team.plan} package${team.active ? '' : ' (the team is not active right now)'}. It works on any device you sign in on.`),
    team.coachEmail ? el('p', {}, 'Your coach: ', el('b', {}, team.coachEmail), '. Your coach can see your drill stats.') : '',
    leave];
}

function rosterTable(team, canRemove) {
  if (!team.members.length) return el('p', {}, 'No players have joined yet. Share the code with your players.');
  const list = el('ul', { className: 'team-roster' });
  team.members.forEach((m) => {
    const row = el('li', {}, m.email || m.uid, ' ');
    if (canRemove) row.append(button('Remove', async () => {
      if (!confirm(`Remove ${m.email || 'this player'}? Their seat is freed and they lose the team's package.`)) return;
      try { await call({ action: 'remove', code: team.code, uid: m.uid }); say('Player removed.', true); render(); }
      catch (error) { say(error.message); }
    }));
    list.append(row);
  });
  return list;
}

function coachBox(team) {
  const copy = button('Copy code', async () => { try { await navigator.clipboard.writeText(team.code); say('Code copied.', true); } catch (error) { say(`The code is ${team.code}.`, true); } });
  return [el('h3', {}, `Coach: ${team.name}`),
    el('p', {}, 'Team code: ', el('b', { className: 'team-code' }, team.code), ' ', copy),
    el('p', {}, `${team.used} of ${team.seats} seats used · ${NAMES[team.plan] || team.plan} package${team.active ? '' : ' · not active'}`),
    el('p', {}, 'Each player signs up with their own account, then enters this code under "Join your team" on the Pricing page.'),
    rosterTable(team, true)];
}

function adminBox(all) {
  const email = el('input', { id: 'teamCoachEmail', type: 'email', placeholder: 'coach@school.org' });
  const name = el('input', { id: 'teamName', placeholder: 'Example: Geneva Seahawks' });
  const seats = el('input', { id: 'teamSeats', type: 'number', min: 1, max: 500, value: 10 });
  const plan = el('select', { id: 'teamPlan' }, ...['team', 'pro', 'starter'].map((p) => el('option', { value: p }, NAMES[p])));
  const create = button('Create team', async () => {
    create.disabled = true; say('Creating…', true);
    try { const r = await call({ action: 'create', coachEmail: email.value, name: name.value, seats: Number(seats.value), plan: plan.value }); say(`Team created. Code: ${r.code}. Send it to the coach.`, true); render(); }
    catch (error) { say(error.message); create.disabled = false; }
  }, true);
  const field = (label, input) => el('div', { className: 'field' }, el('label', { htmlFor: input.id }, label), input);
  const rows = all.length ? all.map((t) => {
    const actions = el('span');
    actions.append(button(t.active ? 'End team' : 'Reopen', async () => {
      if (!confirm(t.active ? `End ${t.name}? Every player on it loses the team's package.` : `Reopen ${t.name}?`)) return;
      try { await call({ action: t.active ? 'end' : 'reopen', code: t.code }); say(t.active ? 'Team ended.' : 'Team reopened.', true); render(); }
      catch (error) { say(error.message); }
    }), ' ', button('Change seats', async () => {
      const n = prompt(`Seats for ${t.name} (now ${t.seats}, ${t.used} used):`, String(t.seats));
      if (!n) return;
      try { await call({ action: 'seats', code: t.code, seats: Number(n) }); say('Seats changed.', true); render(); }
      catch (error) { say(error.message); }
    }));
    if (!t.active && !t.used) actions.append(' ', button('Delete', async () => {
      if (!confirm(`Delete ${t.name} for good? This cannot be undone.`)) return;
      try { await call({ action: 'delete', code: t.code }); say('Team deleted.', true); render(); }
      catch (error) { say(error.message); }
    }));
    return el('details', {}, el('summary', {}, `${t.name} — ${t.code} — ${t.used}/${t.seats} — ${NAMES[t.plan] || t.plan}${t.active ? '' : ' (ended)'} — coach ${t.coachEmail}`), actions, rosterTable(t, true));
  }) : [el('p', {}, 'No teams yet.')];
  return [el('h3', {}, 'Admin: teams'),
    el('p', {}, 'After a coach pays for a quote, create their team here. The coach needs an account on the site first; they get the package too, without using a seat.'),
    field('Coach’s account email', email), field('Team name', name), field('Seats (players)', seats), field('Package', plan), create,
    el('h4', {}, 'All teams'), ...rows];
}

// In the page header, on every tab: the player's team and coach (or, for a coach, the team they coach).
function showBadge(data) {
  let badge = document.getElementById('teamBadge');
  const coached = (data.coached || []).filter((t) => t.active);
  const member = data.member && !(data.coached || []).some((t) => t.code === data.member.code) ? data.member : null;
  if (!member && !coached.length) { if (badge) badge.remove(); return; }
  if (!badge) {
    badge = el('div', { id: 'teamBadge', className: 'vest' });
    badge.style.cursor = 'pointer';
    badge.title = 'Open Coach & Team';
    badge.addEventListener('click', () => { const b = document.querySelector('button[data-page="pricing"]'); if (b) b.click(); setTimeout(() => card.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100); });
    const vest = document.querySelector('header .vest');
    if (vest) vest.before(badge); else (document.querySelector('header') || document.body).append(badge);
  }
  badge.replaceChildren(
    el('div', { className: 'label' }, member ? 'Your team' : 'You coach'),
    el('strong', {}, member ? member.name : coached.map((t) => t.name).join(', ')),
    member && member.coachEmail ? el('div', { className: 'label', style: 'text-transform:none;letter-spacing:0' }, `Coach: ${member.coachEmail}`) : '');
}

async function render() {
  const user = auth.currentUser;
  card.replaceChildren(el('h2', {}, 'Coach & Team'));
  if (!user) { card.append(el('p', {}, linkCode ? `You were invited to a team (code ${linkCode}). Create an account or log in with the email your coach used, then come back here to join.` : 'Sign in to join your team with the code from your coach.')); return; }
  card.append(el('p', {}, 'Loading your team…'));
  let data;
  try { data = await call({ action: 'status' }); }
  catch (error) { card.replaceChildren(el('h2', {}, 'Coach & Team'), ...joinBox(), status); say(error.message); return; }
  // The coach added this player by email, so the server just put them on that team: refresh the
  // account so the team's package unlocks, and say so once the page is back.
  if (data.joined) { sessionStorage.setItem('qbsense_joined', data.joined); await refreshAccount(); return; }
  card.replaceChildren(el('h2', {}, 'Coach & Team'));
  const joinedName = sessionStorage.getItem('qbsense_joined');
  if (joinedName) { sessionStorage.removeItem('qbsense_joined'); say(`Your coach added you to ${joinedName}. You have the team's package now, and your coach can see your drill stats.`, true); }
  showBadge(data);
  // A coach is shown as the coach of the team, not as one of its players.
  if (data.member &&!data.coached.some((t) => t.code === data.member.code)) card.append(...memberBox(data.member));
  data.coached.forEach((t) => card.append(...coachBox(t)));
  if (!data.member && !data.coached.length) card.append(...inviteBoxes(data.invites || []), ...joinBox());
  if (data.admin) card.append(...adminBox(data.all || []));
  card.append(status);
}

function start() {
  const pricing = document.getElementById('pricing');
  if (!pricing) return;
  const style = el('style', { textContent: '.team-code{font-family:ui-monospace,Consolas,monospace;font-size:1.15em;letter-spacing:.08em}.team-roster{padding-left:18px}.team-roster li{margin:4px 0}#teamCard details{margin:8px 0}#teamCard summary{cursor:pointer;font-weight:700}#teamCard h3{margin-top:18px}' });
  document.head.append(style);
  const anchor = document.getElementById('quoteCard');
  if (anchor) anchor.before(card); else pricing.append(card);
  onAuthStateChanged(auth, () => render());
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
