// Team stats on the Players tab (index.html): a coach picks one of their team's players from a menu and
// sees that player's drill stats. Only one player is shown at a time, so the tab stays uncluttered.
// The results come from /api/team (action "playerStats"), which only answers the team's coach or an
// admin. Load it as a module after the page's other Firebase scripts and result-keys.js.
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

function sparkline(values) {
  if (values.length < 2) return el('span');
  const w = 160, h = 34, min = Math.min(...values, 0), max = Math.max(...values, 100), span = max - min || 1;
  const points = values.map((v, i) => `${(i / (values.length - 1)) * w},${h - ((v - min) / span) * (h - 4) - 2}`).join(' ');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', w); svg.setAttribute('height', h);
  svg.setAttribute('aria-label', 'Accuracy over the last sessions');
  const line = document.createElementNS('http://www.w3.org/2000/svg', 'polyline');
  line.setAttribute('points', points); line.setAttribute('fill', 'none'); line.setAttribute('stroke', '#14532D'); line.setAttribute('stroke-width', '2');
  svg.append(line);
  return svg;
}

function tile(label, value, note) {
  return el('div', { className: 'ts-tile' }, el('div', { className: 'ts-label' }, label), el('div', { className: 'ts-value' }, value), note ? el('div', { className: 'ts-note' }, note) : '');
}

function statsView(results) {
  if (!results.length) return el('p', {}, 'No drills recorded yet for this player.');
  const weekAgo = Date.now() - 7 * 86400000;
  const acc = results.map((r) => num(r.accuracy)).filter((v) => v !== null);
  const times = results.map((r) => num(r.avgTime)).filter((v) => v !== null && v > 0);
  const recent = results.slice(0, 10).map((r) => num(r.accuracy)).filter((v) => v !== null);
  const before = results.slice(10, 20).map((r) => num(r.accuracy)).filter((v) => v !== null);
  const change = recent.length && before.length ? Math.round(mean(recent) - mean(before)) : null;
  const tiles = el('div', { className: 'ts-tiles' },
    tile('Sessions', results.length, `${results.filter((r) => new Date(r.date) >= weekAgo).length} this week`),
    tile('Reps', results.reduce((s, r) => s + reps(r), 0)),
    tile('Accuracy', recent.length ? `${Math.round(mean(recent))}%` : '–', change === null ? 'last 10 sessions' : `${change >= 0 ? '+' : ''}${change} pts vs the 10 before`),
    tile('Decision time', times.length ? `${mean(times.slice(0, 10)).toFixed(2)} s` : '–', 'average, last 10'),
    tile('Last trained', ago(results[0].date), fmtDate(results[0].date)));
  const trend = el('div', { className: 'ts-trend' }, el('span', {}, 'Accuracy, oldest to newest: '), sparkline(results.slice(0, 15).map((r) => num(r.accuracy)).filter((v) => v !== null).reverse()));

  // By drill: one line each.
  const byDrill = {};
  results.forEach((r) => { const k = drillName(r); (byDrill[k] = byDrill[k] || []).push(r); });
  const table = el('table', { className: 'ts-table' },
    el('thead', {}, el('tr', {}, ...['Drill', 'Sessions', 'Avg accuracy', 'Best', 'Avg time', 'Last'].map((h) => el('th', {}, h)))),
    el('tbody', {}, ...Object.entries(byDrill).sort((a, b) => b[1].length - a[1].length).map(([name, list]) => {
      const a = list.map((r) => num(r.accuracy)).filter((v) => v !== null), t = list.map((r) => num(r.avgTime)).filter((v) => v !== null && v > 0);
      return el('tr', {}, el('td', {}, name), el('td', {}, list.length), el('td', {}, a.length ? `${Math.round(mean(a))}%` : '–'),
        el('td', {}, a.length ? `${Math.max(...a)}%` : '–'), el('td', {}, t.length ? `${mean(t).toFixed(2)} s` : '–'), el('td', {}, fmtDate(list[0].date)));
    })));
  const recentList = el('ul', { className: 'ts-recent' }, ...results.slice(0, 8).map((r) => el('li', {},
    `${fmtDate(r.date)} · ${drillName(r)} · ${num(r.accuracy) === null ? '–' : `${num(r.accuracy)}%`} · ${reps(r)} reps`
    + (r.coverage && r.coverage !== 'Random' ? ` · ${r.coverage}` : '') + (num(r.avgTime) ? ` · ${num(r.avgTime).toFixed(2)} s` : ''))));
  return el('div', {}, tiles, trend,
    el('details', { className: 'ts-more' }, el('summary', {}, 'By drill'), table),
    el('details', { className: 'ts-more' }, el('summary', {}, 'Recent sessions'), recentList));
}

const card = el('div', { id: 'teamStatsCard', className: 'card' });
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
    catch (error) { view.replaceChildren(el('p', { style: 'color:#B91C1C' }, error.message)); }
  });
  card.replaceChildren(el('h2', {}, 'Team stats'),
    el('div', { className: 'field' }, el('label', { htmlFor: 'teamStatsPlayer' }, 'Player'), select), view);
  card.hidden = false;
}

function start() {
  const players = document.getElementById('players');
  if (!players) return;
  document.head.append(el('style', { textContent: `
#teamStatsCard .ts-tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px;margin:14px 0}
#teamStatsCard .ts-tile{border:1px solid var(--border,#E5E7EB);border-radius:8px;padding:10px 12px;background:#F8FAFC}
#teamStatsCard .ts-label{font-size:11px;font-weight:800;text-transform:uppercase;letter-spacing:.05em;color:#64748B}
#teamStatsCard .ts-value{font-size:24px;font-weight:900;color:var(--navy,#0A1628);margin-top:2px}
#teamStatsCard .ts-note{font-size:12px;color:#64748B;margin-top:2px}
#teamStatsCard .ts-trend{display:flex;align-items:center;gap:10px;font-size:13px;color:#475569;margin-bottom:8px}
#teamStatsCard .ts-more{margin-top:8px}#teamStatsCard summary{cursor:pointer;font-weight:800}
#teamStatsCard .ts-table{width:100%;border-collapse:collapse;margin-top:8px;font-size:13px}
#teamStatsCard .ts-table th,#teamStatsCard .ts-table td{text-align:left;padding:6px 8px;border-bottom:1px solid #F1F5F9}
#teamStatsCard .ts-recent{padding-left:18px;font-size:13px}#teamStatsCard .ts-hint{color:#64748B}` }));
  card.hidden = true;
  players.prepend(card);
  onAuthStateChanged(auth, () => render());
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
else start();
