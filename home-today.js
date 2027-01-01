// The Home tab, the same as in the app: Today's 5 minutes, the days in a row, the scores and, on a computer, more training
// (index.html #home, home-today.css). The weekly challenge is weekly-challenge.js, the packages plan-gate.js.
//
//   - Everything here comes from the player's saved results, so it is the same on the phone and on the computer.
//   - Today's drill is one of the short ones (SHORT), drawn once a day: never the one played last, and more often one with a
//     low score, one that has not been played for a while or one never tried. It is done after 5 plays, or one saved series.
//   - It comes with every package. Without one a player can use the free drills for it (window.qbAccount from plan-gate.js:
//     plan, freeLeft, freeFirst). Rookie gets the drills it has, in 2D.
//   - A day counts, and a timeout covers a missed one, as badges.js says (qbBadges.run).
//   - daily=1 in a drill's address: the plays change by themselves (read-throw.html, play-pick.js), and the way out of the drill
//     leads back to Home (back-button.js, read-throw.html, pocket-pressure-3d.html).
// New texts need a pair in lang/es-app.js, fr-app.js and de-app.js.
// Load it after grades.js, result-keys.js, badges.js and progress-feed.js.
(function () {
  'use strict';
  const home = document.getElementById('home'), $ = (id) => document.getElementById(id);
  if (!home || !$('homeToday')) return;

  // url: the page. deep: only with the 3D package. snaps: every play is saved on its own. no7: there is no 7v7.
  const DRILLS = {
    read: { name: 'Read & Throw', url: 'read-throw.html?daily=1', keys: ['readthrow'], deep: true, five: true },
    blitz: { name: 'Blitz Recognition', url: 'blitz-sim.html?daily=1', keys: ['blitz', 'blitz3d'], no7: true },
    pocket: { name: '3D Pocket Pressure', url: 'pocket-pressure-3d.html?daily=1', keys: ['pocket'], deep: true, snaps: true, five: true, no7: true },
    red: { name: 'Red-Zone Decisions', url: 'redzone-sim.html?daily=1', keys: ['redzone'] },
    order: { name: 'Progression Reads', url: 'progression-sim.html?daily=1', keys: ['progression'] },
    game: { name: 'Game Situations', url: 'game-scenarios.html', keys: ['game'], view: true },
    // Not one of the daily five minutes (SHORT below); here so that its results count for the streak and the numbers.
    rpo: { name: 'RPO', url: 'read-throw.html?rpo', keys: ['rpo'], deep: true, no7: true, no5: true },
    two: { name: 'Two-Minute Drill', url: 'twominute-sim.html', keys: ['twominute'], view: true },
  };
  const SHORT = ['read', 'blitz', 'pocket', 'red', 'order'], ONE_BY_ONE = ['pocket', 'blitz3d'], NEED = 5, STEPS = [3, 7, 14, 30];
  const OF = {}; // 'readthrow' -> 'read'
  Object.keys(DRILLS).forEach((k) => DRILLS[k].keys.forEach((key) => { OF[key] = k; }));

  // ---------------------------------------------------------------- The player
  const me = () => { try { return localStorage.getItem('qbsense_user') || 'guest'; } catch (e) { return 'guest'; } };
  // Every saved result, oldest first: { drill, one (a single play), r }
  function results() {
    const who = me(), all = [];
    window.QB_RESULT_KEYS.forEach(([key]) => {
      const short = key.slice(8, -8);
      let list = [];
      try { list = JSON.parse(localStorage.getItem(key) || '[]'); } catch (e) { /* unreadable: none */ }
      if (Array.isArray(list)) list.forEach((r) => { if (r && r.date && (r.email || 'guest') === who) all.push({ drill: OF[short], one: ONE_BY_ONE.includes(short), when: new Date(r.date), r }); });
    });
    return all.filter((x) => !isNaN(x.when)).sort((a, b) => a.when - b.when);
  }
  const plan = () => (window.qbAccount && window.qbAccount.plan) || '';
  // The mode the drills open in: the one chosen for the numbers, or the one played last.
  function mode() {
    let m = window.QBMode ? window.QBMode.now() : 'all';
    if (m === 'all') try { m = localStorage.getItem('qbsense_style'); } catch (e) { /* no storage */ }
    return m === '7v7' || m === '5v5' ? m : '11v11';
  }
  const open = (k) => !(DRILLS[k].deep && plan() === 'starter') && !(DRILLS[k].no7 && mode() === '7v7') && !(DRILLS[k].no5 && mode() === '5v5');
  // The best of each drill, { n, unit }: the 3D score out of 100, or the accuracy (unit '%') while there is no score. Drills
  // that save every play on its own count by the day, from 5 plays on.
  function bests(all) {
    const out = {};
    Object.keys(DRILLS).forEach((k) => {
      const mine = all.filter((x) => x.drill === k && !x.r.challenge && (!window.QBMode || window.QBMode.keep(x.r))), days = {}, list = [];
      mine.forEach((x) => { if (x.one) (days[x.when.toDateString()] = days[x.when.toDateString()] || []).push(x.r); else list.push(x.r); });
      const mean = (l, f) => l.reduce((s, r) => s + (Number(f(r)) || 0), 0) / l.length, scored = list.filter(window.QBGrades.hasScore).map((r) => r.score);
      const right = list.map((r) => Number(r.accuracy) || 0);
      Object.values(days).filter((l) => l.length >= NEED).forEach((l) => right.push(mean(l, (r) => r.accuracy)));
      if (scored.length) out[k] = { n: Math.round(Math.max(...scored)), unit: '' };
      else if (right.length) out[k] = { n: Math.round(Math.max(...right)), unit: '%' };
    });
    return out;
  }
  const lowest = (best, k) => { const same = Object.values(best).filter((b) => b.unit === best[k].unit); return same.length > 1 && best[k].n <= Math.min(...same.map((b) => b.n)); };

  // ---------------------------------------------------------------- Today's drill
  // A number from 0 to 1 for this player and this day: the same on every device.
  function draw(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13;
    return (h >>> 0) / 4294967296;
  }
  function daily(all) {
    const today = new Date().toDateString(), midnight = new Date(today), before = all.filter((x) => x.when < midnight && !x.r.challenge), best = bests(before);
    const played = []; // the short drills played before today, the latest at the end
    before.forEach((x) => { const i = played.indexOf(x.drill); if (i >= 0) played.splice(i, 1); if (SHORT.includes(x.drill)) played.push(x.drill); });
    const miss = beaten(all);
    if (miss && open('read')) return { k: 'read', best, played, miss };
    if (open('read') && (plan() === 'none' && window.qbAccount.freeFirst || !before.length)) return { k: 'read', best, played };
    const last = before.length ? before[before.length - 1].drill : '';
    const list = SHORT.filter((k) => open(k) && k !== last), weight = list.map((k) => (105 - (best[k] ? best[k].n : played.includes(k) ? 70 : 55)) * (played.includes(k) ? played.length - played.indexOf(k) : 3));
    let r = draw(me() + today) * weight.reduce((a, b) => a + b, 0);
    return { k: list.find((_, i) => (r -= weight[i]) < 0) || list[0], best, played };
  }
  // The defense that beat him in his first drill, before he had an account (first-drill.js; plan-gate.js keeps it for the account that
  // got the score): his next free drill is against it, until he has played Read & Throw once more.
  function beaten(all) {
    if (plan() !== 'none' || !window.qbAccount.freeLeft) return null;
    try {
      const k = JSON.parse(localStorage.getItem('qbsense_first_drill') || 'null');
      if (!k || !k.miss || !k.miss.coverage || k.uid !== window.qbAccount.uid || all.some((x) => x.drill === 'read' && !x.r.first && x.when > new Date(k.date))) return null;
      // In the style he played, whatever style the page shows.
      return { coverage: String(k.miss.coverage), style: ['7v7', '5v5'].includes(k.style) ? k.style : '11v11' };
    } catch (e) { return null; }
  }
  // What was played today: one saved series is enough, single plays count up to five.
  function work(all) {
    const today = new Date().toDateString(), list = all.filter((x) => x.when.toDateString() === today && !x.r.first);
    const plays = list.filter((x) => x.one).reduce((s, x) => s + (Number(x.r.total) || 1), 0);
    return { got: Math.min(plays, NEED), done: plays >= NEED || list.some((x) => !x.one) };
  }
  const link = (k, more) => { const d = DRILLS[k], q = [more && d.view && plan() !== 'starter' ? 'view=3d' : '', `style=${mode()}`].filter(Boolean).join('&'), url = more ? d.url.split('?')[0] : d.url; return url + (url.includes('?') ? '&' : '?') + q; };
  function why({ k, best, played, miss }) {
    if (miss) return `${miss.coverage.replace(/[<>&"]/g, '')} beat you in your first drill. Beat it now.`;
    const b = best[k];
    if (b && lowest(best, k)) return `Picked for you: ${b.n}${b.unit} is your lowest score right now.`;
    if (b) return `A different drill every day. Your best here is ${b.n}${b.unit}.`;
    if (played.includes(k)) return 'A different drill every day.';
    return k === 'read' && !played.length ? 'Read the defense, then throw. A good first drill.' : 'Picked for you: you have not tried this one yet.';
  }

  // ---------------------------------------------------------------- Pictures
  const T = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M12 7v12" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round"/></svg>';
  const LOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4.500" y="10.500" width="15" height="10.500" rx="2.500" fill="currentColor"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" stroke-width="2.400"/></svg>';
  const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" fill="none" stroke="currentColor" stroke-width="3.200" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const CHEVRON = '<svg class="ht-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.500" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const BALL = '<path d="M1 11C7 1 27 1 33 11C27 21 7 21 1 11Z" fill="#B5673A"/><path d="M4 9.500C10 3 24 3 30 9.500" fill="none" stroke="#fff" stroke-opacity=".25" stroke-width="1.500"/><path d="M10 11h14M13 8.500v5M17 8.500v5M21 8.500v5" stroke="#F4F1EA" stroke-width="1.700" stroke-linecap="round"/>';
  const METAL = [0, ['#C77B3B', '#7A451C'], ['#AEBFD6', '#64779A'], ['#F5AE2B', '#A85F08'], ['#38C9EA', '#5B4BE0']];
  const pips = (n) => `<span class="ht-pips" role="img" aria-label="${n} of 5 snaps">${[0, 1, 2, 3, 4].map((i) => `<svg viewBox="0 0 34 22" class="${i < n ? 'on' : ''}">${i < n ? BALL : '<path d="M1.500 11C7 2 27 2 32.500 11C27 20 7 20 1.500 11Z"/>'}</svg>`).join('')}</span>`;
  const days = (n) => `${n} day${n === 1 ? '' : 's'}`, inRow = (n) => `${days(n)} in a row`;
  const badge = (m) => window.qbBadges.list().find((b) => b.id === `streak${m}`);
  let drawn = 0;
  // The days in a row as a drive down the field: every day moves the ball one line, and the next badge stands in the end zone.
  // m: days to the badge b. n: days done. open: today is still to play, so its line is drawn, as the first-down line on TV.
  function drive(b, m, n, open) {
    const id = `ht${++drawn}`, L = 20, R = 276, X = (d) => L + (R - L) * d / m, [light, dark] = METAL[b.tier], step = m > 20 ? 5 : m > 9 ? 2 : 1, won = n >= m, next = n + 1;
    const medal = (locked) => window.qbBadges.medal(b, locked).replace('<svg ', `<svg x="${R - 11.5}" y="4" width="87" height="90" `);
    let turf = '', nums = '';
    for (let d = 0; d < m; d++) turf += `<rect x="${d ? X(d) : 0}" y="22" width="${X(d + 1) - (d ? X(d) : 0) + 0.5}" height="70" fill="${d % 2 ? '#1A6A3D' : '#155A33'}"/>`;
    for (let d = 1; d < m; d++) {
      const big = d % step === 0, now = open && d === next;
      turf += `<path d="M${X(d)} 22V${big ? 64 : 92}M${X(d)} ${big ? 85 : 92}V92" stroke="#fff" stroke-opacity="${big ? 0.6 : 0.2}" stroke-width="${big ? 1.6 : 1}"/>`;
      // Beside today's number, a number too close to it is left out.
      if (now || big && !(open && Math.abs(d - next) < step && step > 1)) nums += `<text x="${X(d)}" y="81" text-anchor="middle" font-size="19" fill="${now ? '#FFE14A' : '#fff'}" fill-opacity="${d <= n + (open ? 1 : 0) ? 1 : 0.62}">${d}</text>`;
    }
    const ran = (inner) => `<g style="transform:scaleX(${X(n) / 340})">${inner}</g>`;
    return `<svg class="ht-drive" viewBox="0 0 340 98" role="img" aria-label="${n} of ${m} days to the ${b.name} badge"><defs><clipPath id="${id}c"><rect x="0" y="22" width="340" height="70" rx="13"/></clipPath><linearGradient id="${id}g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${light}"/><stop offset="1" stop-color="${dark}"/></linearGradient>`
      + `<clipPath id="${id}f"><rect x="0" y="${4 + 90 * (1 - n / m)}" width="400" height="120"/></clipPath><clipPath id="${id}k"><circle cx="${R + 32}" cy="43.500" r="25.500"/></clipPath></defs>`
      + `<g clip-path="url(#${id}c)">${turf}${ran('<rect x="0" y="22" width="340" height="70" fill="#7BE08A" fill-opacity=".3"/>')}${nums}${ran('<rect x="0" y="40.500" width="340" height="5" fill="#F2A33A"/>')}<rect x="${R}" y="22" width="64" height="70" fill="url(#${id}g)" opacity="${won ? 1 : 0.5}"/><path d="M${R} 22v70" stroke="#fff" stroke-width="3.500"/></g>`
      + `${medal(true)}<g clip-path="url(#${id}f)">${medal(false)}</g><g clip-path="url(#${id}k)">${medal(false)}</g>`
      + (open && !won ? `<g class="ht-aim"><path d="M${X(next)} 16V${next < m ? `64M${X(next)} 85V92` : '92'}" stroke="#FFE14A" stroke-width="3.200"/><text x="${Math.max(18, X(next))}" y="11" text-anchor="middle" font-size="14.500" fill="#FFE14A">Today</text></g>` : '')
      + `<g class="ht-ball" style="transform:translate(${X(n) - 17}px,32px)">${BALL}</g></svg>`;
  }

  // ---------------------------------------------------------------- The page
  // Everything the parts below need, worked out once.
  function look() {
    const all = results(), run = window.qbBadges.run(), goal = STEPS.find((m) => !badge(m).earned) || 0, now = work(all), pick = daily(all);
    return { all, run, goal, now, pick, shut: plan() === 'none' && !now.done && window.qbAccount.freeLeft === 0 };
  }
  const field = ({ run, goal, now, shut }) => drive(badge(goal || 30), goal || 30, goal ? Math.min(run.n, goal) : 30, !run.today && !now.done && !shut);
  const toGo = (goal, n) => `${days(Math.max(1, goal - n))} to go for the ${badge(goal).name} badge.`;

  function today({ now, pick, shut }) {
    const d = DRILLS[pick.k], got = d.snaps ? now.got : 0, free = plan() === 'none' && !now.done && !shut ? window.qbAccount.freeLeft : 0, box = $('homeToday');
    box.className = `ht-hero${now.done ? ' done' : shut ? ' shut' : ''}`;
    box.innerHTML = `<img src="images/home-${now.done ? 'order' : pick.k}.jpg" alt="" class="${now.done ? 'order' : pick.k}" fetchpriority="high"><div class="ht-say">${
      now.done ? `<h2>${CHECK}<span>Done for today</span></h2><p><span>Your next 5 minutes are ready tomorrow.</span></p><button type="button" class="ht-quiet" data-ht="drills">Keep training</button>`
        : shut ? `<h2>Today’s 5 minutes</h2><p><b>${LOCK}<span>Comes with every package</span></b>${window.qbAccount.failed ? '</p>' : '<span>You used your 3 free drills. With a package, a new 5 minutes is ready every day.</span></p><button type="button" class="ht-go" data-ht="packages">See packages</button>'}`
          : `<h2>Today’s 5 minutes</h2><p><b>${d.name.replace('&', '&amp;')}</b><span>${why(pick)}</span></p>${got ? pips(got) : ''}<a class="ht-go" href="${pick.miss ? `read-throw.html?daily=1&amp;style=${pick.miss.style}&amp;coverage=${encodeURIComponent(pick.miss.coverage)}` : link(pick.k)}">${got ? `Continue: ${NEED - got} to go` : d.five ? 'Play 5 snaps' : 'Play the series'}</a>`
            + (free ? `<small class="ht-free">${free === 3 ? 'Your first 3 drills are free.' : `You have ${free} free ${free === 1 ? 'drill' : 'drills'} left.`}</small>` : '')}</div>`;
  }
  function row(at) {
    const { run, goal, shut } = at, n = run.n, yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const line = shut ? 'The badges you earned stay yours.' : !run.today && run.days[yesterday.toDateString()] === 't' && n ? `${T}<span>A timeout covered the day you missed.</span>`
      : !goal ? 'You have all four streak badges.' : n ? toGo(goal, n) : run.best ? `Your best run: ${days(run.best)}. Today is a new day 1.` : `${days(goal)} in a row wins the ${badge(goal).name} badge.`;
    const box = $('homeRun');
    box.setAttribute('aria-label', `${n ? inRow(n) : 'Your streak'}. See all days`);
    box.innerHTML = `<span class="ht-top"><b>${n ? inRow(n) : 'Start your streak'}</b><i class="ht-outs" aria-hidden="true">${T}${run.timeouts}</i></span>${field(at)}<span class="ht-line">${line}</span>`;
  }
  // The scores: the grade first and what the next one takes, then three numbers. Nothing at all before the first result.
  function scores() {
    const N = window.qbNumbers(), box = $('homeScores'), grade = (s) => window.QBGrades.letter(s)[0], s = N.score, up = s === null ? 0 : [40, 60, 75, 90].find((x) => x > s);
    const three = [[N.time, 1, '<u> s</u>', 'to decide'], [N.rating, 1, '', 'QB rating'], [N.press, 0, '<u>%</u>', 'under pressure']].filter((x) => x[0] !== null), chosen = window.QBMode ? window.QBMode.chosen() : '';
    box.hidden = s === null && N.accuracy === null && !three.length;
    if (box.hidden) return;
    box.innerHTML = `<span class="ht-top"><b>Your scores</b>${chosen ? `<i class="ht-mode">${chosen}</i>` : ''}${CHEVRON}</span>`
      + (s !== null ? `<span class="ht-grade"><b>${grade(s)}</b><span><b>${s} on average</b><span>${up ? `${up - s} more for ${grade(up) === 'A' ? 'an' : 'a'} ${grade(up)}` : 'The top grade.'}</span></span></span>`
        : N.accuracy !== null ? `<span class="ht-grade"><b>${N.accuracy}<u>%</u></b><span><b>Average accuracy</b></span></span>` : '')
      + (three.length ? `<span class="ht-three">${three.map(([v, d, u, l]) => `<span><b>${v.toFixed(d)}${u}</b>${l}</span>`).join('')}</span>` : '');
  }

  // Only on a computer (home-today.css).
  function more({ all }) {
    const best = bests(all);
    $('homeMore').innerHTML = `<h2>More training</h2>${(plan() === 'starter' ? ['blitz', 'game', 'two'] : ['read', 'game', 'two']).filter(open).map((k) => `<a href="${link(k, true)}"><img src="images/home-${k}.jpg" alt="" class="${k}" loading="lazy"><span><b>${DRILLS[k].name.replace('&', '&amp;')}</b>${best[k] ? `<small>Best score ${best[k].n}${best[k].unit}</small>` : ''}</span>${CHEVRON}</a>`).join('')}`;
  }

  // ---------------------------------------------------------------- All the days: the last five weeks, the timeouts and the badges
  function calendar({ run }) {
    const now = new Date(), col = (now.getDay() + 6) % 7, at = (i) => { const d = new Date(now); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return d; }, state = (i) => (i > 0 ? '' : run.days[at(i).toDateString()] || '');
    let html = [0, 1, 2, 3, 4, 5, 6].map((i) => `<small translate="no">${at(i - col).toLocaleDateString(document.documentElement.lang || undefined, { weekday: 'narrow' })}</small>`).join('');
    for (let i = -28 - col; i < 7 - col; i++) {
      const s = state(i), c = (i + 28 + col) % 7, n = at(i).getDate();
      html += `<span class="${s}${i === 0 ? ' now' : i > 0 ? ' next' : ''}${s && c && state(i - 1) ? ' l' : ''}${s && c < 6 && state(i + 1) ? ' r' : ''}"${s ? ` role="img" aria-label="${n}, ${s === 'd' ? 'trained' : 'timeout used'}"` : ''}><i>${s === 't' ? T : n}</i></span>`;
    }
    return `<div class="ht-cal">${html}</div>`;
  }
  function allDays() {
    const at = look(), { run, goal } = at, box = document.createElement('dialog');
    box.className = 'ht-days';
    box.setAttribute('aria-label', 'Your streak');
    box.innerHTML = `<div><button type="button" class="ht-x" aria-label="Close"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 3l14 14M17 3L3 17"/></svg></button>
      <h2>${run.n ? inRow(run.n) : 'Your streak'}</h2><p class="ht-soft">Best run: ${days(run.best)}</p>${field(at)}<p class="ht-line">${goal ? toGo(goal, run.n) : 'You have all four streak badges.'}</p>
      <h3>The last five weeks</h3>${calendar(at)}
      <h3>Timeouts</h3><div class="ht-rule"><span aria-hidden="true">${Array.from({ length: run.most }, (_, i) => `<i class="${i < run.timeouts ? 'on' : ''}">${T}</i>`).join('')}</span><p>Miss a day and a timeout keeps your streak alive. You earn one every ${run.every} days in a row.</p></div>
      <h3>Streak badges</h3><div class="ht-medals">${STEPS.map((m) => { const b = badge(m); return `<div class="${b.earned ? '' : 'no'}">${window.qbBadges.medal(b, !b.earned)}<b>${b.name}</b></div>`; }).join('')}</div></div>`;
    const back = document.activeElement, close = () => { box.remove(); if (back && back.isConnected) back.focus({ preventScroll: true }); };
    box.addEventListener('close', close);
    box.addEventListener('click', (e) => { if (e.target === box || e.target.closest('.ht-x')) box.close(); });
    document.body.append(box);
    box.showModal();
    if (window.qbTrack) window.qbTrack('streak_open', { days: run.n });
  }

  // ---------------------------------------------------------------- When to draw it
  function render() {
    const at = look();
    today(at); row(at); scores(); more(at);
  }
  home.addEventListener('click', (e) => {
    const b = e.target.closest('[data-ht],#homeRun,.ht-hero a');
    if (!b) return;
    if (b.id === 'homeRun') allDays();
    else if (b.dataset.ht === 'packages') { if (window.qbSeePackages) window.qbSeePackages('today'); } else if (b.dataset.ht === 'drills') document.querySelector('#mainNav [data-page="drills"]').click();
    else if (window.qbTrack) window.qbTrack('today_open', { drill_name: b.getAttribute('href').split(/[.?]/)[0], transport_type: 'beacon' });
  });
  document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-page="home"]')) setTimeout(render, 0); });
  // Results from the account, another tab, another mode; and plan-gate.js reports the account after sign-in, and a payment that
  // did not work (its box on top has the button then, so nobody is sent to buy a second package).
  ['storage', 'qbplan', 'qbfailed', 'pageshow'].forEach((type) => window.addEventListener(type, render));
  document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); }); // maybe a new day
  render();
})();
