// The site's guest mode (plan-gate.js), without the account and the prices, and the links back to the app.
const FREE_SESSIONS = 3;
const GUEST_DONE = 'qbsense_guest_done', GUEST_REPS = 'qbsense_guest_reps', GUEST_STARTED = 'qbsense_guest_started';
const GUEST_LIMIT = 5, GUEST_NUDGE_AT = 3;
function track() {}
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
.qb-lock-card p.qb-parent-note{text-wrap:balance;margin:4px 0 10px;font-size:13px}
.qb-plan-banner{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:2147482000;max-width:92vw;padding:10px 16px;border-radius:999px;background:#0A1628;color:#fff;font:700 13px system-ui,Arial,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3)}
.qb-plan-banner a{color:#FACC15;margin-left:6px}
.qb-lock-card p.qb-offer{padding:10px 12px;border-radius:8px;background:#FACC15;color:#0A1628;font-weight:700}
`;
  document.head.appendChild(style);
}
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
  window.addEventListener('keydown', (event) => event.stopImmediatePropagation(), true);
}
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

// The series starts with a click on the drill's own button, which answers only once the drill's script has run to
// its end (it waits for the player models first). Started too early, there is no series and every snap is the same play.
if (new URLSearchParams(qbSearch).has('guest')) {
  if (window.qb) guestMode();
  else addEventListener('qbready', guestMode, { once: true });
}
