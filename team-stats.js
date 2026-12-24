// Team stats on the Players tab (index.html): a coach picks one of their team's players from a menu and
// sees that player's drill stats. Only one player is shown at a time, so the tab stays uncluttered.
// Above the menu, "Played today" lists everyone who trained today (action "today").
// The results come from /api/team (action "playerStats"), which only answers the team's coach or an
// admin. Load it as a module after the page's other Firebase scripts, result-keys.js and grades.js.
import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js';
import { getAuth, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/13.4.0/firebase-auth.js';

const app = getApps().length ? getApp() : initializeApp({
  apiKey: 'AIzaSyDuvuM5uTaAY7tV3nazl7hZdCgC3GdxeC0',
  authDomain: 'qb-sense.firebaseapp.com',
  projectId: 'qb-sense',
  appId: '1:304842558509:web:0732a12a9ad5cd9e60bca4',
});
const auth = getAuth(app);

function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  children.flat().forEach((c) => node.append(c instanceof Node ? c : document.createTextNode(String(c))));
  return node;
}
async function call(body) {
  const response = await fetch('/api/team', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await auth.currentUser.getIdToken()}` },
    body: JSON.stringify(body),
  });
  let data = {};
  try { data = await response.json(); } catch (error) { /* not JSON */ }
  if (!response.ok) throw new Error(data.error || `The team service did not answer (${response.status}).`);
  return data;
}

const DRILLS = Object.fromEntries((window.QB_RESULT_KEYS || []).map(([key, name]) => [key, name]));
const drillName = (r) => {
  const name = DRILLS[r.key] || r.key || 'Drill';
  return typeof window.drillLabel === 'function' ? window.drillLabel(name, r) : name;
};
const reps = (r) => Number(r.total || r.plays || r.att || 0);
const num = (v) => (v === null || v === undefined || v === '' || Number.isNaN(Number(v)) ? null : Number(v));
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
function ago(d) {
  const days = Math.floor((Date.now() - new Date(d)) / 86400000);
  return days <= 0 ? 'today' : days === 1 ? 'yesterday' : `${days} days ago`;
}

// Sessions with a score (3D throws, out of 100, grades.js) and sessions with an accuracy only are never averaged
// together: a player, or a drill, with a score is shown by those sessions, everybody else by the accuracy.
const { hasScore, letter } = window.QBGrades;
const accuracies = (list) => list.map((r) => num(r.accuracy)).filter((v) => v !== null);
function measure(list) {
  const scored = list.filter(hasScore);
  return scored.length ? { scored: true, values: scored.map((r) => r.score) } : { scored: false, values: accuracies(list) };
}
const shown = (value, scored) => (scored ? `${value} / 100 (${letter(value)[0]})` : `${value}%`);

function sparkline(values, name) {
  const w = 320, h = 64, min = Math.min(...values, 0), max = Math.max(...values, 100), span = max - min || 1;
  const xy = values.map((v, i) => [4 + (i / (values.length - 1)) * (w - 8), h - 4 - ((v - min) / span) * (h - 8)]);
  const line = xy.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const last = xy[xy.length - 1];
  const wrap = document.createElement('div');
  wrap.className = 'ts-spark';
  wrap.innerHTML = `<svg viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img" aria-label="${name}"><defs><linearGradient id="ts${name.split(' ')[0]}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#16A34A" stop-opacity=".3"/><stop offset="1" stop-color="#16A34A" stop-opacity="0"/></linearGradient></defs>`
    + `<path d="${line} L${last[0]} ${h} L${xy[0][0]} ${h} Z" fill="url(#ts${name.split(' ')[0]})"/><path d="${line}" fill="none" stroke="#2EC4E6" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke"/></svg>`
    + `<span class="ts-dot" style="left:${(last[0] / w * 100).toFixed(1)}%;top:${(last[1] / h * 100).toFixed(1)}%"></span>`;
  return wrap;
}

function tile(label, value, note) {
  return el('div', { className: 'ts-tile' }, el('div', { className: 'ts-label' }, label), el('div', { className: 'ts-value' }, value), note ? el('div', { className: 'ts-note' }, note) : '');
}

function statsView(results) {
  if (!results.length) return el('p', {}, 'No drills recorded yet for this player.');
  const weekAgo = Date.now() - 7 * 86400000;
  const { scored, values } = measure(results);
  const times = results.map((r) => num(r.avgTime)).filter((v) => v !== null && v > 0);
  const recent = values.slice(0, 10), before = values.slice(10, 20), average = recent.length ? Math.round(mean(recent)) : null;
  const change = recent.length && before.length ? Math.round(mean(recent) - mean(before)) : null;
  const tiles = el('div', { className: 'ts-tiles' },
    tile('Sessions', results.length, `${results.filter((r) => new Date(r.date) >= weekAgo).length} this week`),
    tile('Reps', results.reduce((s, r) => s + reps(r), 0)),
    tile(scored ? 'Average score' : 'Accuracy', average === null ? '–' : scored ? `${average} · ${letter(average)[0]}` : `${average}%`,
      change !== null ? `${change >= 0 ? '+' : ''}${change} pts vs the 10 before` : !scored ? 'last 10 sessions' : recent.length === 1 ? 'out of 100, 1 session' : `out of 100, last ${recent.length} sessions`),
    tile('Decision time', times.length ? `${mean(times.slice(0, 10)).toFixed(2)} s` : '–', 'average, last 10'),
    tile('Last trained', ago(results[0].date), fmtDate(results[0].date)));
  // One line for the scores and one for the sessions without a score, each once it has two sessions.
  const trend = [[scored ? values : [], 'Score, oldest to newest'], [accuracies(results.filter((r) => !hasScore(r))), scored ? 'Accuracy of the sessions without a score, oldest to newest' : 'Accuracy, oldest to newest']]
    .filter(([list]) => list.length > 1).map(([list, name]) => el('div', { className: 'ts-trend' }, el('span', {}, name), sparkline(list.slice(0, 15).reverse(), name)));

  // By drill: one line each.
  const byDrill = {};
  results.forEach((r) => { const k = drillName(r); (byDrill[k] = byDrill[k] || []).push(r); });
  const table = el('table', { className: 'ts-table' },
    el('thead', {}, el('tr', {}, ...['Drill', 'Sessions', 'Average', 'Best', 'Avg time', 'Last'].map((h) => el('th', {}, h)))),
    el('tbody', {}, ...Object.entries(byDrill).sort((a, b) => b[1].length - a[1].length).map(([name, list]) => {
      const { scored: s, values: a } = measure(list), t = list.map((r) => num(r.avgTime)).filter((v) => v !== null && v > 0);
      const avg = a.length ? Math.round(mean(a)) : null;
      const accCell = avg === null ? '–' : el('span', { className: 'ts-acc' },
        el('i', {}, el('b', { className: avg >= (s ? 75 : 80) ? 'good' : avg >= 60 ? 'ok' : 'low', style: `width:${Math.max(0, Math.min(100, avg))}%` })), shown(avg, s));
      return el('tr', {}, el('td', {}, name), el('td', {}, list.length), el('td', {}, accCell),
        el('td', {}, a.length ? shown(Math.max(...a), s) : '–'), el('td', {}, t.length ? `${mean(t).toFixed(2)} s` : '–'), el('td', {}, fmtDate(list[0].date)));
    })));
  const recentList = el('ul', { className: 'ts-recent' }, ...results.slice(0, 8).map((r) => el('li', {},
    `${fmtDate(r.date)} · ${drillName(r)} · ${hasScore(r) ? shown(r.score, true) : num(r.accuracy) === null ? '–' : `${num(r.accuracy)}%`} · ${reps(r)} reps`
    + (r.coverage && r.coverage !== 'Random' ? ` · ${r.coverage}` : '') + (num(r.avgTime) ? ` · ${num(r.avgTime).toFixed(2)} s` : ''))));
  return el('div', {}, tiles, trend,
    el('details', { className: 'ts-more', open: true }, el('summary', {}, 'By drill'), el('div', { className: 'ts-scroll' }, table)),
    el('details', { className: 'ts-more' }, el('summary', {}, 'Recent sessions'), recentList));
}

// Everyone on these teams who trained today, the latest first: one row per player with their drills.
// Pressing a row opens that player's stats. It loads when the card is first on screen.
function todayBox(teams, open) {
  const active = teams.filter((t) => t.members.length), body = el('div', { className: 'ts-today-body' });
  const again = el('button', { type: 'button', className: 'btn', textContent: 'Refresh' });
  const title = el('h3', {}, 'Played today');
  const box = el('div', { className: 'ts-today' }, el('div', { className: 'ts-today-top' }, title, again), body);
  async function load() {
    again.disabled = true;
    if (!body.childElementCount) body.replaceChildren(el('p', { className: 'ts-hint' }, 'Loading…'));
    const since = new Date();
    since.setHours(0, 0, 0, 0);
    try {
      const found = [];
      for (const t of active) {
        for (let from = 0; from !== null;) {
          const r = await call({ action: 'today', code: t.code, since: since.toISOString(), from });
          (r.players || []).forEach((p) => found.push({ ...p, team: t }));
          from = r.next ?? null;
        }
      }
      found.sort((a, b) => new Date(b.results[0].date) - new Date(a.results[0].date));
      title.textContent = found.length ? `Played today (${found.length})` : 'Played today';
      body.replaceChildren(found.length ? el('ul', {}, ...found.map(row)) : el('p', { className: 'ts-hint' }, 'Nobody has trained yet today.'));
    } catch (error) { body.replaceChildren(el('p', { style: 'color:#FCA5A5' }, error.message)); }
    again.disabled = false;
  }
  function row(p) {
    const byDrill = {};
    p.results.forEach((r) => { const k = drillName(r); (byDrill[k] = byDrill[k] || []).push(r); });
    const drills = Object.entries(byDrill).map(([name, list]) => {
      const n = list.reduce((s, r) => s + reps(r), 0), byScore = list.some(hasScore);
      const scored = list.filter((r) => (byScore ? hasScore(r) : num(r.accuracy) !== null)), value = (r) => (byScore ? r.score : num(r.accuracy));
      // A longer session counts for more in the average.
      const weight = scored.reduce((s, r) => s + (reps(r) || 1), 0);
      const avg = weight ? Math.round(scored.reduce((s, r) => s + value(r) * (reps(r) || 1), 0) / weight) : null;
      return el('span', { className: 'ts-today-drill' }, el('b', {}, name), n ? ` ${n} rep${n === 1 ? '' : 's'}` : '', avg === null ? '' : ` · ${shown(avg, byScore)}`);
    });
    const time = new Date(p.results[0].date).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
    const press = el('button', { type: 'button', title: 'Show this player’s stats' },
      el('span', { className: 'ts-today-who' }, el('b', {}, p.email || p.uid), el('small', {}, `${active.length > 1 ? `${p.team.name} · ` : ''}last at ${time}`)), ...drills);
    press.addEventListener('click', () => open(p.team.code, p.uid));
    return el('li', {}, press);
  }
  again.addEventListener('click', load);
  const seen = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { seen.disconnect(); load(); } });
  seen.observe(box);
  return box;
}

// The invitation, written for the coach's own email app (QB Sense does not send email itself).
function inviteMail(team, email) {
  const link = `https://qbsense.com/index.html?team=${encodeURIComponent(team.code)}#pricing`;
  const subject = `Join ${team.name} on QB Sense`;
  const body = `Hi,\n\nI've added you to ${team.name} on QB Sense, the quarterback training app.\n\n`
    + `1. Open ${link}\n2. Create an account (or sign in) with this email address: ${email}\n`
    + `3. Under Coach & Team, click Join team. (Or enter the team code ${team.code}.)\n\n`
    + `Your account gets the team's package on any device, and I'll be able to see your drill stats.\n\nSee you on the field`;
  return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

// Add a player by email: the invite is saved on the team (the player sees it when they sign in with that
// email and joins with one click) and the coach's email app opens with the invitation ready to send.
function inviteBox(teams, onChange) {
  const active = teams.filter((t) => t.active);
  const box = el('div', { className: 'ts-invite' }, el('h3', {}, 'Add a player'));
  if (!active.length) { box.append(el('p', { className: 'ts-hint' }, 'Your team is not active right now.')); return box; }
  const teamPick = el('select', { id: 'tsInviteTeam' }, ...active.map((t) => el('option', { value: t.code }, t.name)));
  const email = el('input', { id: 'tsInviteEmail', type: 'email', placeholder: 'player@email.com', autocomplete: 'off' });
  const status = el('p', { role: 'status', className: 'ts-hint' });
  const say = (text, ok) => { status.textContent = text; status.style.color = ok ? '#86EFAC' : '#FCA5A5'; };
  const teamOf = () => active.find((t) => t.code === teamPick.value) || active[0];
  const add = el('button', { type: 'button', className: 'btn primary', textContent: 'Add player' });
  add.addEventListener('click', async () => {
    const team = teamOf(), address = email.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) { say('Enter the player’s email address.'); return; }
    add.disabled = true; say('Adding…', true);
    try {
      const r = await call({ action: 'invite', code: team.code, email: address });
      email.value = '';
      if (r.emailed) say(`Invitation emailed to ${address}.`, true);
      else { say(`Invite saved. Your email app opens with the invitation to ${address}; press Send there.`, true); location.href = inviteMail(team, address); }
      setTimeout(onChange, 1500);
    } catch (error) { say(error.message); }
    add.disabled = false;
  });
  box.append(el('p', { className: 'ts-hint' }, 'The player gets an invitation by email and joins your team as soon as they sign in with that email. They can also join with your team code.'));
  if (active.length > 1) box.append(el('div', { className: 'field' }, el('label', { htmlFor: 'tsInviteTeam' }, 'Team'), teamPick));
  box.append(el('div', { className: 'field' }, el('label', { htmlFor: 'tsInviteEmail' }, 'Player email'), email), add, status);
  const pending = active.filter((t) => (t.invited || []).length);
  if (pending.length) {
    const list = el('ul', { className: 'ts-recent' });
    pending.forEach((t) => t.invited.forEach((address) => {
      const again = el('button', { type: 'button', className: 'btn', textContent: 'Email again' });
      again.addEventListener('click', async () => {
        again.disabled = true;
        try {
          const r = await call({ action: 'invite', code: t.code, email: address });
          if (r.emailed) say(`Invitation emailed again to ${address}.`, true); else location.href = inviteMail(t, address);
        } catch (error) { say(error.message); }
        again.disabled = false;
      });
      const remove = el('button', { type: 'button', className: 'btn', textContent: 'Remove' });
      remove.addEventListener('click', async () => {
        try { await call({ action: 'uninvite', code: t.code, email: address }); onChange(); } catch (error) { say(error.message); }
      });
      list.append(el('li', {}, `${address}${active.length > 1 ? ` (${t.name})` : ''} · waiting to join `, again, ' ', remove));
    }));
    box.append(el('details', { className: 'ts-more' }, el('summary', {}, `Invited, not joined yet (${pending.reduce((n, t) => n + t.invited.length, 0)})`), list));
  }
  return box;
}

const card = el('div', { id: 'teamStatsCard', className: 'rs-card' });
async function render() {
  const user = auth.currentUser;
  card.hidden = true;
  if (!user) return;
  let data;
  try { data = await call({ action: 'status' }); } catch (error) { return; }
  // Coaches see their own teams; admins see every team.
  const teams = data.admin ? data.all || [] : data.coached || [];
  if (!teams.length) return;
  const select = el('select', { id: 'teamStatsPlayer' }, el('option', { value: '' }, 'Choose a player…'));
  teams.forEach((t) => {
    const group = el('optgroup', { label: `${t.name} (${t.members.length} player${t.members.length === 1 ? '' : 's'})` });
    t.members.forEach((m) => group.append(el('option', { value: `${t.code}|${m.uid}` }, m.email || m.uid)));
    if (!t.members.length) group.append(el('option', { disabled: true }, 'No players yet'));
    select.append(group);
  });
  const view = el('div', { id: 'teamStatsView' }, el('p', { className: 'ts-hint' }, 'Pick a player to see their stats.'));
  select.addEventListener('change', async () => {
    if (!select.value) { view.replaceChildren(el('p', { className: 'ts-hint' }, 'Pick a player to see their stats.')); return; }
    const [code, uid] = select.value.split('|');
    view.replaceChildren(el('p', {}, 'Loading stats…'));
    try { const r = await call({ action: 'playerStats', code, uid }); if (select.value === `${code}|${uid}`) view.replaceChildren(statsView(r.results || [])); }
    catch (error) { view.replaceChildren(el('p', { style: 'color:#FCA5A5' }, error.message)); }
  });
  const total = teams.reduce((n, t) => n + t.members.length, 0);
  card.replaceChildren(el('h3', {}, 'Team stats ', el('span', { className: 'rs-count' }, `${total} player${total === 1 ? '' : 's'}`)),
    el('p', { className: 'rs-sub' }, 'See who trained today, or pick a player for their drill results: sessions, score or accuracy, decision time and how they are trending.'),
    total ? todayBox(teams, (code, uid) => { select.value = `${code}|${uid}`; select.dispatchEvent(new Event('change')); select.scrollIntoView({ behavior: 'smooth', block: 'center' }); }) : '',
    el('div', { className: 'field ts-pick' }, el('label', { htmlFor: 'teamStatsPlayer' }, 'Player'), select), view,
    inviteBox(teams, () => render()));
  card.hidden = false;
}

function start() {
  const players = document.getElementById('players');
  if (!players) return;
  document.head.append(el('style', { textContent: `
#teamStatsCard h3{display:flex;align-items:center;gap:8px;margin:0 0 4px}
#teamStatsCard .ts-pick{max-width:420px;margin-bottom:6px}
#teamStatsCard .ts-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:10px;margin:14px 0}
#teamStatsCard .ts-tile{background:var(--panel);border:1px solid var(--border);border-top:4px solid var(--route);border-radius:14px;padding:12px 14px;box-shadow:0 1px 3px rgba(0,0,0,.05)}
#teamStatsCard .ts-tile:nth-child(2){border-top-color:#0EA5E9}#teamStatsCard .ts-tile:nth-child(3){border-top-color:#F59E0B}
#teamStatsCard .ts-tile:nth-child(4){border-top-color:#8B5CF6}#teamStatsCard .ts-tile:nth-child(5){border-top-color:#4A5F88}
#teamStatsCard .ts-label{font-size:10.5px;font-weight:800;text-transform:uppercase;letter-spacing:.1em;color:var(--muted)}
#teamStatsCard .ts-value{font-size:26px;font-weight:900;color:var(--chalk);margin-top:4px;line-height:1.1}
#teamStatsCard .ts-note{font-size:12px;color:var(--muted);margin-top:4px;font-weight:600}
#teamStatsCard .ts-trend{background:#111B2F;border:1px solid var(--border);border-radius:14px;padding:12px 14px;margin-bottom:12px}
#teamStatsCard .ts-trend>span{display:block;font-size:10.5px;font-weight:800;letter-spacing:.1em;text-transform:uppercase;color:var(--muted);margin-bottom:6px}
#teamStatsCard .ts-spark{position:relative;height:64px}
#teamStatsCard .ts-spark svg{display:block;width:100%;height:64px}
#teamStatsCard .ts-dot{position:absolute;width:11px;height:11px;margin:-5.5px 0 0 -5.5px;border-radius:50%;background:#F59E0B;border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,.3)}
#teamStatsCard .ts-more{margin-top:10px;border:1px solid var(--border);border-radius:14px;padding:12px 14px;background:var(--panel)}
#teamStatsCard summary{cursor:pointer;font-weight:800;color:var(--chalk)}
#teamStatsCard .ts-scroll{overflow-x:auto}
#teamStatsCard .ts-table{width:100%;border-collapse:collapse;margin-top:10px;font-size:13px}
#teamStatsCard .ts-table th{font-size:10.5px;font-weight:800;letter-spacing:.08em;text-transform:uppercase;color:var(--muted);background:#111B2F}
#teamStatsCard .ts-table th,#teamStatsCard .ts-table td{text-align:left;padding:8px 10px;border-bottom:1px solid var(--border);white-space:nowrap}
#teamStatsCard .ts-table td:first-child{font-weight:800;color:var(--chalk)}
#teamStatsCard .ts-table tbody tr:hover{background:#111B2F}
#teamStatsCard .ts-acc{display:inline-flex;align-items:center;gap:8px;font-weight:800}
#teamStatsCard .ts-acc i{display:inline-block;width:70px;height:6px;border-radius:99px;background:#2A3A58;overflow:hidden}
#teamStatsCard .ts-acc b{display:block;height:100%;border-radius:99px}
#teamStatsCard .ts-acc .good{background:#16A34A}#teamStatsCard .ts-acc .ok{background:#F59E0B}#teamStatsCard .ts-acc .low{background:#DC2626}
#teamStatsCard .ts-recent{list-style:none;padding:0;margin:10px 0 0;font-size:13px}
#teamStatsCard .ts-recent li{margin:0;padding:8px 0;border-bottom:1px solid var(--border);color:#d5deea}
#teamStatsCard .ts-recent li:last-child{border-bottom:0}
#teamStatsCard .ts-hint{color:var(--muted)}
#teamStatsCard .ts-today{margin:12px 0 16px;padding:14px;border-radius:14px;background:#111B2F;border:1px solid var(--border)}
#teamStatsCard .ts-today-top{display:flex;align-items:center;justify-content:space-between;gap:10px}
#teamStatsCard .ts-today h3{font-size:15px;margin:0}
#teamStatsCard .ts-today-top .btn{padding:4px 12px;font-size:12px;color:var(--chalk);border:1px solid var(--border);background:var(--panel)}
#teamStatsCard .ts-today-body p{margin:8px 0 0}
#teamStatsCard .ts-today ul{list-style:none;margin:10px 0 0;padding:0;display:grid;gap:8px;max-height:420px;overflow-y:auto}
#teamStatsCard .ts-today li{margin:0}
#teamStatsCard .ts-today li button{display:flex;flex-wrap:wrap;align-items:center;gap:8px;width:100%;padding:10px 12px;border:1px solid var(--border);border-radius:12px;background:var(--panel);color:#d5deea;font:inherit;font-size:13px;text-align:left;cursor:pointer}
#teamStatsCard .ts-today li button:hover{border-color:var(--route)}
#teamStatsCard .ts-today li button:focus-visible{outline:3px solid #F59E0B;outline-offset:2px}
#teamStatsCard .ts-today-who{flex:1 1 200px;min-width:0}
#teamStatsCard .ts-today-who b{display:block;color:var(--chalk);overflow-wrap:anywhere}
#teamStatsCard .ts-today-who small{color:var(--muted)}
#teamStatsCard .ts-today-drill{padding:4px 10px;border-radius:14px;background:#17303B;border:1px solid #2C5F5A;color:#86efac}
#teamStatsCard .ts-invite{margin-top:16px;padding:16px;border-radius:14px;background:#17303B;border:1px solid #2C5F5A}
#teamStatsCard .ts-invite h3{font-size:15px}
#teamStatsCard .ts-invite .field{max-width:420px}
#teamStatsCard .ts-invite .ts-more{background:var(--panel)}
#teamStatsCard .ts-recent .btn{padding:4px 10px;font-size:12px;color:var(--chalk);border:1px solid var(--border);background:var(--panel)}` }));
  card.hidden = true;
  // Under the Players banner when there is one.
  const hero = document.getElementById('playersHero');
  if (hero) hero.after(card); else players.prepend(card);
  onAuthStateChanged(auth, () => render());
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
