// Badges: what they are, who has them, and the pop-up when a player earns one (window.qbBadges).
//   qbBadges.saved()   a drill calls this right after it saved a result: a badge that this result earned gets a pop-up
//   qbBadges.list()    every badge with its progress, for the Results tab (progress-metrics.js)
//   qbBadges.medal(b)  the medal as SVG
//   qbBadges.view(id)  the same card for one badge, from the Results tab
//   qbBadges.run()     the days in a row, for Home (home-today.js) and the Progress tab
// A badge is worked out from the saved results, so past training counts and it is the same on every device. Once earned it
// stays (qbsense_badges in this browser). Only a result saved on this page can bring the pop-up: results that arrive from the
// account, and the badges a player had before this file existed, are marked as earned quietly.
// The pop-up only comes up on a drill's result screen, never over the field, and below every other card (plan-gate.js,
// rotate-hint.js, how-to.js). Guests get none: their sign-up card is there. Every page that saves results loads this file.
(function () {
  'use strict';
  if (window.qbBadges || window.self !== window.top) return; // the drives show Read & Throw in a frame: the drive's own page counts
  var STORE = 'qbsense_badges', GO = 'qbsense_to_badges';
  // The saved results, as in result-keys.js, which not every drill loads.
  var KEYS = ['readthrow', 'progression', 'blitz', 'redzone', 'twominute', 'game', 'pocket', 'blitz3d', 'rpo'].map(function (k) { return 'qbsense_' + k + '_results'; });
  var ENOUGH = 5; // plays a session needs before its score counts for a badge
  // Days in a row. A timeout covers a day without training: the run goes on, and that day does not add to it. Every player
  // starts with one and earns one every 7 days in a row, two at most.
  var TIMEOUTS = 2, EARN = 7;

  // tier: 1 bronze, 2 silver, 3 gold, 4 diamond. mark: the text on the medal. only3d: needs the 3D drills.
  // value(s) is compared with goal; s is what add() below collects. unit: "12 reps to go".
  var LIST = [
    { id: 'first', group: 'Training', tier: 1, icon: 'ball', name: 'First Snap', rule: 'Finish your first drill session.', goal: 1, value: function (s) { return s.sessions; } },
    { id: 'reps100', group: 'Training', tier: 1, icon: 'ball', mark: '100', name: '100 Reps', rule: 'Complete 100 recorded reps.', goal: 100, unit: 'reps', value: function (s) { return s.reps; } },
    { id: 'reps500', group: 'Training', tier: 2, icon: 'ball', mark: '500', name: '500 Reps', rule: 'Complete 500 recorded reps.', goal: 500, unit: 'reps', value: function (s) { return s.reps; } },
    { id: 'reps1000', group: 'Training', tier: 3, icon: 'ball', mark: '1K', name: '1,000 Reps', rule: 'Complete 1,000 recorded reps.', goal: 1000, unit: 'reps', value: function (s) { return s.reps; } },
    { id: 'reps2500', group: 'Training', tier: 4, icon: 'ball', mark: '2.5K', name: '2,500 Reps', rule: 'Complete 2,500 recorded reps.', goal: 2500, unit: 'reps', value: function (s) { return s.reps; } },
    { id: 'sessions10', group: 'Training', tier: 1, icon: 'check', mark: '10', name: '10 Sessions', rule: 'Complete 10 recorded sessions.', goal: 10, unit: 'sessions', value: function (s) { return s.sessions; } },
    { id: 'modes', group: 'Training', tier: 2, icon: 'three', name: 'Triple Threat', rule: 'Train in all three modes: 11v11, 7v7 and 5v5.', goal: 3, unit: 'modes', value: function (s) { return Object.keys(s.modes).length; } },
    { id: 'drills', group: 'Training', tier: 3, icon: 'route', name: 'Full Playbook', rule: 'Play all 8 drills. Blitz counts in 2D and in 3D.', goal: 8, unit: 'drills', only3d: true, value: function (s) { return Object.keys(s.drills).length; } },

    { id: 'streak3', group: 'Streaks', tier: 1, icon: 'flame', mark: '3', name: '3-Day Streak', rule: 'Train 3 days in a row.', goal: 3, unit: 'days', value: function (s) { return s.streak; } },
    { id: 'streak7', group: 'Streaks', tier: 2, icon: 'flame', mark: '7', name: '7-Day Streak', rule: 'Train 7 days in a row.', goal: 7, unit: 'days', value: function (s) { return s.streak; } },
    { id: 'streak14', group: 'Streaks', tier: 3, icon: 'flame', mark: '14', name: '14-Day Streak', rule: 'Train 14 days in a row.', goal: 14, unit: 'days', value: function (s) { return s.streak; } },
    { id: 'streak30', group: 'Streaks', tier: 4, icon: 'flame', mark: '30', name: '30-Day Streak', rule: 'Train 30 days in a row.', goal: 30, unit: 'days', value: function (s) { return s.streak; } },

    { id: 'accuracy80', group: 'Scores', tier: 1, icon: 'target', mark: '80%', name: '80%+ Accuracy', rule: 'Reach 80% accuracy in a session of 5 or more reps.', goal: 80, unit: '%', value: function (s) { return s.accuracy; } },
    { id: 'score75', group: 'Scores', tier: 2, icon: 'star', mark: 'B', name: 'Starter', rule: 'Average 75 or more (B) in a 3D session of 5 or more plays.', goal: 75, unit: 'score', only3d: true, value: function (s) { return s.score; } },
    { id: 'score90', group: 'Scores', tier: 3, icon: 'star', mark: 'A', name: 'A Game', rule: 'Average 90 or more (A) in a 3D session of 5 or more plays.', goal: 90, unit: 'score', only3d: true, value: function (s) { return s.score; } },
    { id: 'score90x5', group: 'Scores', tier: 4, icon: 'crown', mark: '5×A', name: 'Elite QB', rule: 'Average 90 or more (A) in 5 different 3D sessions.', goal: 5, unit: 'sessions', only3d: true, value: function (s) { return s.greats; } },
    { id: 'perfect', group: 'Scores', tier: 3, icon: 'target', mark: '100%', name: 'Perfect Session', rule: 'Get every rep right in a session of 5 or more reps.', goal: 1, value: function (s) { return s.perfect; } },

    { id: 'win1', group: 'Drives', tier: 1, icon: 'trophy', name: 'First Win', rule: 'Win a drive in the Two-Minute Drill or Game Situations.', goal: 1, value: function (s) { return s.wins; } },
    { id: 'win10', group: 'Drives', tier: 3, icon: 'trophy', mark: '10', name: 'Closer', rule: 'Win 10 drives in the Two-Minute Drill or Game Situations.', goal: 10, unit: 'wins', value: function (s) { return s.wins; } },
    { id: 'untouched', group: 'Drives', tier: 2, icon: 'shield', name: 'Untouched', rule: 'Win a drive of 5 or more plays without a sack.', goal: 1, value: function (s) { return s.untouched; } },
    { id: 'td25', group: 'Drives', tier: 3, icon: 'ball', mark: '25', name: 'Touchdown Machine', rule: 'Throw 25 touchdown passes in drives.', goal: 25, unit: 'touchdowns', value: function (s) { return s.touchdowns; } },

    { id: 'security', group: 'Skills', tier: 2, icon: 'lock', name: 'Ball Security', rule: 'Finish a Red-Zone or Read & Throw session without an interception, with at least 70% accuracy.', goal: 1, value: function (s) { return s.secure; } },
    { id: 'blitz50', group: 'Skills', tier: 3, icon: 'eye', mark: '50', name: 'Blitz Hunter', rule: 'Get 50 reps right in Blitz Recognition.', goal: 50, unit: 'reps', value: function (s) { return s.blitz; } },
    { id: 'pocket25', group: 'Skills', tier: 3, icon: 'pocket', mark: '25', name: 'Pocket Boss', rule: 'Get the ball out clean 25 times in 3D Pocket Pressure.', goal: 25, unit: 'reps', only3d: true, value: function (s) { return s.pocket; } },
    { id: 'quick', group: 'Skills', tier: 2, icon: 'bolt', name: 'Quick Release', rule: 'Decide in under 2 seconds on average, with at least 80% accuracy, in a session of 5 or more reps.', goal: 1, value: function (s) { return s.quick; } },
    { id: 'level10', group: 'Skills', tier: 4, icon: 'peak', name: 'Top Level', rule: 'Reach 80% accuracy or a B at level 10, in a session of 5 or more reps.', goal: 1, value: function (s) { return s.top; } }
  ];
  var TIERS = ['', 'Bronze', 'Silver', 'Gold', 'Diamond'];

  // ---------------------------------------------------------------- What the results add up to
  function me() { try { return localStorage.getItem('qbsense_user') || 'guest'; } catch (e) { return 'guest'; } }
  function read(key, empty) { try { return JSON.parse(localStorage.getItem(key)) || empty; } catch (e) { return empty; } }
  // Every result seen since the page opened. The drills keep only their last 100 results in the browser and the rest comes back
  // from the account with the next page, so the stored list alone would count less right after a save.
  var seen = {}, seenBy = null;
  function results() {
    var who = me();
    if (seenBy !== who) { seen = {}; seenBy = who; }
    KEYS.forEach(function (key) {
      var list = read(key, []);
      if (Array.isArray(list)) list.forEach(function (r) { if (r && r.date && (r.email || 'guest') === who) seen[key + r.date] = { key: key.slice(8, -8), r: r }; });
    });
    return Object.keys(seen).map(function (id) { return seen[id]; }).filter(function (x) { return !isNaN(new Date(x.r.date)); })
      .sort(function (a, b) { return new Date(a.r.date) - new Date(b.r.date); });
  }
  function noon(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); }
  // The days without training after the last one with, and before "until".
  function missed(s, until) {
    if (!s.last) return;
    for (var d = new Date(s.last); s.run;) {
      d.setDate(d.getDate() + 1);
      if (d >= until) return;
      if (s.timeouts) { s.timeouts--; s.days[d.toDateString()] = 't'; } else s.run = 0;
    }
  }
  function add(s, key, r) {
    // Blitz Recognition always has 10 reps; its older sessions were saved without the number.
    var accuracy = Number(r.accuracy) || 0, plays = key === 'blitz' ? 10 : Number(r.plays || r.att || r.total || 0), enough = plays >= ENOUGH;
    var score = typeof r.score === 'number' && isFinite(r.score) && (r.parts && r.parts.reps ? r.parts.reps : plays) >= ENOUGH ? r.score : 0;
    var time = Number(r.avgTime) || 0, when = noon(new Date(r.date));
    s.sessions++; s.reps += plays; if (key !== 'rpo') s.drills[key] = true;
    s.modes[r.style === '5v5' || r.style === '7v7' ? r.style : '11v11'] = true;
    if (when - s.last) {
      missed(s, when);
      s.run++; s.last = when; s.days[when.toDateString()] = 'd'; s.streak = Math.max(s.streak, s.run);
      if (s.run % EARN === 0 && s.timeouts < TIMEOUTS) s.timeouts++;
    }
    if (enough) s.accuracy = Math.max(s.accuracy, accuracy); // Pocket Pressure and 3D Blitz save every rep on its own
    s.score = Math.max(s.score, score);
    if (score >= 90) s.greats++;
    if (enough && accuracy >= 100) s.perfect = 1;
    if (enough && accuracy >= 80 && time >= 0.05 && time < 2) s.quick = 1; // under 0.05 s: an old saving mistake (results-sync.js)
    if (enough && Number(r.level) >= 10 && (accuracy >= 80 || score >= 75)) s.top = 1;
    if ((key === 'redzone' || key === 'readthrow') && enough && accuracy >= 70 && (key === 'redzone' ? r.turnovers : r.interceptions) === 0) s.secure = 1;
    if (key === 'twominute' || key === 'game') {
      s.touchdowns += Number(r.passTd) || 0;
      // "Touchdown", "Field goal (win)", "Overtime, 12 yards to 8 (win)". A tie is no win.
      if (/^Touchdown$|\(win\)$/.test(r.result || '')) {
        s.wins++;
        if (enough && (key === 'game' ? r.sacks === 0 : r.pressureResponse === 100)) s.untouched = 1;
      }
    }
    if (key === 'blitz') s.blitz += Math.round(accuracy / 10);
    if (key === 'blitz3d') s.blitz += Number(r.correct) || 0;
    if (key === 'pocket' && r.grade === 'good') s.pocket++;
  }
  // { s, earned: { id: the date of the result that earned it } }
  function count() {
    var s = { sessions: 0, reps: 0, drills: {}, modes: {}, last: null, run: 0, streak: 0, timeouts: 1, days: {}, accuracy: 0, score: 0, greats: 0, perfect: 0, quick: 0, top: 0, secure: 0, wins: 0, untouched: 0, touchdowns: 0, blitz: 0, pocket: 0 };
    var earned = {}, open = LIST.slice();
    results().forEach(function (x) {
      add(s, x.key, x.r);
      open = open.filter(function (b) { if (b.value(s) < b.goal) return true; earned[b.id] = x.r.date; return false; });
    });
    return { s: s, earned: earned };
  }

  // The days in a row up to today. days: 'd' for a day with training and 't' for one a timeout covered, by toDateString().
  function run() {
    var s = count().s;
    missed(s, noon(new Date()));
    return { n: s.run, best: s.streak, timeouts: s.timeouts, most: TIMEOUTS, every: EARN, days: s.days, today: s.days[new Date().toDateString()] === 'd' };
  }

  // ---------------------------------------------------------------- Who has which badge
  // { email: { got: { id: date }, wait: [ids whose pop-up has not come up yet] } }
  function mine(all) { var m = all[me()] || {}; return { got: m.got || {}, wait: Array.isArray(m.wait) ? m.wait : [] }; }
  function keep(m) { var all = read(STORE, {}); all[me()] = m; try { localStorage.setItem(STORE, JSON.stringify(all)); } catch (e) { /* full: worked out again next time */ } }
  function refresh(news) {
    var now = count(), m = mine(read(STORE, {})), changed = false;
    LIST.forEach(function (b) {
      if (!now.earned[b.id] || m.got[b.id]) return;
      m.got[b.id] = now.earned[b.id]; changed = true;
      if (news && me() !== 'guest') m.wait.push(b.id);
    });
    if (changed) keep(m);
    return { s: now.s, got: m.got };
  }
  function find(id) { return LIST.filter(function (b) { return b.id === id; })[0]; }
  function list() {
    var now = refresh(false);
    return LIST.map(function (b) {
      var value = Math.min(b.value(now.s), b.goal), left = b.goal - value, note = '';
      if (b.unit === '%') note = value ? 'Best so far: ' + Math.round(value) + '%' : '';
      else if (b.unit === 'score') note = value ? 'Best so far: ' + Math.round(value) + ' / 100' : '';
      else if (b.unit) note = left.toLocaleString('en-US') + ' ' + (left === 1 ? b.unit.slice(0, -1) : b.unit) + ' to go';
      return { id: b.id, group: b.group, tier: b.tier, icon: b.icon, mark: b.mark, name: b.name, rule: b.rule, only3d: !!b.only3d, goal: b.goal,
        earned: Boolean(now.got[b.id]), date: now.got[b.id] || '', pct: Math.floor(value / b.goal * 100), note: note };
    });
  }

  // ---------------------------------------------------------------- The medal
  var ICONS = {
    ball: '<g transform="rotate(-35 12 12)"><path d="M1.500 12c3.800-6.800 17.200-6.800 21 0c-3.800 6.800-17.200 6.800-21 0z"/><path d="M8 12h8M10 10.300v3.400M12 10.300v3.400M14 10.300v3.400"/></g>',
    check: '<rect x="3.500" y="5" width="17" height="15.500" rx="3"/><path d="M8 2.800v4M16 2.800v4M8.500 13.200l2.500 2.500 4.500-5"/>',
    three: '<circle cx="12" cy="6.500" r="3.600"/><circle cx="6" cy="16.500" r="3.600"/><circle cx="18" cy="16.500" r="3.600"/>',
    route: '<circle cx="5.500" cy="19" r="2.500"/><path d="M5.500 16.500V11c0-3.500 2-5 5-5h8.500M15.500 2.500L19 6l-3.500 3.500M14 15l5 5M19 15l-5 5"/>',
    flame: '<path d="M12.300 2c.6 3.600 5.700 5.800 5.700 11.500a6 6 0 0 1-12 0c0-2.400 1.100-4.200 2.500-5.500.2 1.700.9 2.700 1.900 3.100C10 8 10.600 4.700 12.300 2z"/>',
    target: '<circle cx="12" cy="12" r="9.500"/><circle cx="12" cy="12" r="5.500"/><circle cx="12" cy="12" r="1.500"/>',
    star: '<path d="M12 2.500l2.900 6.100 6.700.8-4.900 4.600 1.300 6.600-6-3.300-6 3.300 1.300-6.600L2.400 9.400l6.700-.8z"/>',
    crown: '<path d="M3 7.500l4.800 4L12 4.500l4.200 7 4.800-4-2 11.500H5z"/>',
    trophy: '<path d="M7 3.500h10v6a5 5 0 0 1-10 0zM7 5.500H3.500c0 3.500 1.400 5 3.900 5.400M17 5.500h3.500c0 3.500-1.400 5-3.900 5.400M12 14.500V18M8 20.500h8"/>',
    shield: '<path d="M12 2.500l8 3v5.700c0 4.900-3.200 8.400-8 10.300-4.800-1.900-8-5.400-8-10.300V5.500zM8.500 11.800l2.600 2.600 4.500-4.800"/>',
    lock: '<rect x="4.500" y="10.500" width="15" height="10.500" rx="2.500"/><path d="M8 10.500V7.500a4 4 0 0 1 8 0v3M12 14.500v2.500"/>',
    eye: '<path d="M1.500 12C4.300 7.300 7.800 5 12 5s7.700 2.300 10.500 7c-2.800 4.700-6.300 7-10.500 7S4.300 16.700 1.500 12z"/><circle cx="12" cy="12" r="3.200"/>',
    pocket: '<path d="M3 13.500C4 7.500 8 4.500 12 4.500s8 3 9 9"/><circle cx="12" cy="15.500" r="3.200"/><path d="M3 13.500l-1 4M21 13.500l1 4"/>',
    bolt: '<path d="M13.500 2L4.500 13.500H11L10 22l9.500-12H13z"/>',
    peak: '<path d="M1.500 20L9 6.500l4.500 7.500 2.500-3.500L22.500 20zM9 6.500V2l4 1.700-4 1.700"/>'
  };
  // Light, middle, dark, and the light of the glow, for each tier; the first is a badge that is not earned yet.
  var METAL = [['#4A5D84', '#2F4063', '#22304E', '90,112,152'], ['#F6C79B', '#C77B3B', '#7A451C', '214,138,72'], ['#FFFFFF', '#AEBFD6', '#64779A', '190,208,232'],
    ['#FFF1B8', '#F5AE2B', '#A85F08', '245,174,43'], ['#D9FBFF', '#38C9EA', '#5B4BE0', '72,200,240']];
  var drawn = 0;
  function medal(b, locked) {
    var m = METAL[locked ? 0 : b.tier], id = 'qbm' + (++drawn), ink = locked ? '#8193B3' : m[0], edge = '', n = 20;
    for (var i = 0; i < n * 2; i++) { var a = Math.PI * i / n, r = i % 2 ? 43.5 : 48; edge += (i ? 'L' : 'M') + (60 + r * Math.cos(a)).toFixed(1) + ' ' + (54 + r * Math.sin(a)).toFixed(1); }
    return '<svg viewBox="0 0 120 124" aria-hidden="true" focusable="false"><defs><linearGradient id="' + id + 'a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + m[0] + '"/><stop offset=".5" stop-color="' + m[1] + '"/><stop offset="1" stop-color="' + m[2] + '"/></linearGradient>'
      + '<radialGradient id="' + id + 'b" cx=".5" cy=".3" r=".8"><stop offset="0" stop-color="' + (locked ? '#1B2944' : '#21406B') + '"/><stop offset="1" stop-color="#0A1628"/></radialGradient></defs>'
      + '<path d="M38 88l-12 32 15-5 8 9 9-28zM82 88l12 32-15-5-8 9-9-28z" fill="' + m[2] + '" opacity="' + (locked ? '.55' : '1') + '"/><path d="M38 88l-5 14 17 12 8-18zM82 88l5 14-17 12-8-18z" fill="' + m[1] + '" opacity="' + (locked ? '.35' : '.55') + '"/>'
      + '<path d="' + edge + 'Z" fill="url(#' + id + 'a)" stroke="url(#' + id + 'a)" stroke-width="3" stroke-linejoin="round"/><circle cx="60" cy="54" r="38" fill="url(#' + id + 'b)" stroke="' + m[2] + '" stroke-width="2"/>'
      + '<circle cx="60" cy="54" r="34" fill="none" stroke="' + m[1] + '" stroke-width="1" stroke-dasharray="1.500 4" stroke-linecap="round" opacity=".8"/>'
      + (locked ? '' : '<path d="M28 40a35 35 0 0 1 40-20" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".28"/>')
      + '<g transform="' + (b.mark ? 'translate(48.500 24) scale(.96)' : 'translate(37.500 31.500) scale(1.875)') + '" fill="none" stroke="' + ink + '" stroke-width="' + (b.mark ? 2 : 1.7) + '" stroke-linecap="round" stroke-linejoin="round">' + ICONS[b.icon] + '</g>'
      + (b.mark ? '<text x="60" y="75" text-anchor="middle" font-family="\'Barlow Condensed\',\'Arial Narrow\',Arial,sans-serif" font-weight="800" font-size="' + (b.mark.length > 3 ? 21 : b.mark.length > 2 ? 25 : 30) + '" fill="' + ink + '">' + b.mark + '</text>' : '') + '</svg>';
  }

  // ---------------------------------------------------------------- The card
  var open = null;
  function css() {
    if (document.getElementById('qbBadgeStyle')) return;
    var style = document.createElement('style'), P = '.qb-bdg';
    style.id = 'qbBadgeStyle';
    style.textContent = [
      P + '{position:fixed;inset:0;z-index:2147481800;display:grid;grid-auto-rows:minmax(min-content,1fr);place-items:center;padding:16px;overflow:hidden auto;outline:none;color:#F4F1EA;font-family:"Barlow","Segoe UI",system-ui,Arial,sans-serif;background:rgba(4,9,18,.82);-webkit-backdrop-filter:blur(6px);backdrop-filter:blur(6px);animation:qbBdgIn .2s ease-out}',
      P + ' *{box-sizing:border-box}',
      P + '-confetti{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2}',
      P + '-card{position:relative;z-index:1;width:min(430px,100%);padding:30px 26px 24px;border-radius:24px;text-align:center;overflow:hidden;border:1px solid rgba(var(--glow),.55);background:radial-gradient(ellipse 90% 60% at 50% 22%,rgba(var(--glow),.26),transparent 70%),linear-gradient(180deg,#16233F 0%,#0A1628 100%);box-shadow:0 30px 80px rgba(0,0,0,.6),0 0 60px rgba(var(--glow),.22);animation:qbBdgCard .45s cubic-bezier(.2,1.3,.4,1)}',
      P + '-card.many{width:min(540px,100%)}',
      // Light behind the medal, turning slowly.
      P + '-rays{position:absolute;left:50%;top:128px;width:620px;height:620px;margin:-310px 0 0 -310px;pointer-events:none;background:repeating-conic-gradient(rgba(var(--glow),.17) 0 9deg,transparent 9deg 24deg);-webkit-mask-image:radial-gradient(circle,#000 0,transparent 62%);mask-image:radial-gradient(circle,#000 0,transparent 62%);animation:qbBdgTurn 40s linear infinite}',
      P + '-in{position:relative}',
      P + '-top{margin:0 0 8px;font:800 15px/1.2 "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:rgb(var(--glow));text-shadow:0 1px 8px rgba(0,0,0,.6)}',
      P + '-medals{display:flex;flex-wrap:wrap;justify-content:center;gap:14px 18px;margin:0 0 6px}',
      P + '-one svg{display:block;width:168px;height:auto;margin:0 auto;filter:drop-shadow(0 12px 22px rgba(0,0,0,.5));animation:qbBdgMedal .7s cubic-bezier(.2,1.5,.4,1) both}',
      '.many ' + P + '-one{flex:0 1 146px}.many ' + P + '-one svg{width:92px}.many ' + P + '-one:nth-child(2) svg{animation-delay:.12s}.many ' + P + '-one:nth-child(3) svg{animation-delay:.24s}.many ' + P + '-one:nth-child(n+4) svg{animation-delay:.36s}',
      P + ' h2{margin:10px 0 6px;font:800 36px/1.05 "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.01em;text-transform:none;color:#fff;text-wrap:balance}',
      '.many ' + P + '-one h2{font-size:19px;margin:6px 0 0}.many ' + P + '-one p{margin:4px 0 0;color:#C9D5E6;font-size:13px;line-height:1.35}.many ' + P + '-medals{margin-bottom:16px}',
      '.crowd ' + P + '-medals{gap:10px 8px}.crowd ' + P + '-one{flex-basis:86px}.crowd ' + P + '-one svg{width:62px}.crowd ' + P + '-one h2{font-size:15px;line-height:1.1}',
      P + '-rule{margin:0 auto 14px;max-width:340px;color:#C9D5E6;font-size:16px;line-height:1.45;text-wrap:pretty}',
      P + '-tier{display:inline-block;margin:0 0 14px;padding:5px 14px;border-radius:99px;border:1px solid rgba(var(--glow),.6);background:rgba(var(--glow),.14);color:#fff;font-size:13px;font-weight:800;letter-spacing:.06em}',
      P + '-count{margin:0 0 18px;color:#9DB0CC;font-size:14px;font-weight:600}',
      P + '-bar{height:6px;margin:0 auto 8px;max-width:240px;border-radius:99px;background:#2A3A58;overflow:hidden}' + P + '-bar i{display:block;height:100%;border-radius:99px;background:#2EC4E6}',
      P + '-row{display:flex;flex-wrap:wrap;gap:10px;justify-content:center}',
      P + '-row button{flex:1 1 150px;min-height:50px;padding:10px 18px;border:0;border-radius:12px;background:#F2A33A;color:#0A1628;font:800 18px/1.2 "Barlow Condensed","Arial Narrow",Arial,sans-serif;letter-spacing:.03em;text-transform:none;cursor:pointer}',
      P + '-row button:hover{background:#FFB95C}' + P + '-row button.more{background:transparent;color:#DCE6F4;border:1px solid #42557B}' + P + '-row button.more:hover{background:rgba(255,255,255,.07)}',
      P + '-row button:focus-visible{outline:3px solid #fff;outline-offset:2px}',
      '@keyframes qbBdgIn{from{opacity:0}}@keyframes qbBdgCard{from{opacity:0;transform:translateY(26px) scale(.92)}}@keyframes qbBdgMedal{from{opacity:0;transform:scale(.2) rotate(-25deg)}}@keyframes qbBdgTurn{to{transform:rotate(360deg)}}',
      '@media (max-width:480px){' + P + '-card.many{padding:24px 22px 20px}' + P + '-card.many:not(.crowd) ' + P + '-one{flex-basis:126px}' + P + '-card.many:not(.crowd) ' + P + '-one svg{width:80px}}',
      // A phone held sideways: the medal on the left, the words on the right.
      '@media (max-height:500px){' + P + '{padding:8px 16px}' + P + '-card,' + P + '-card.many{width:min(620px,100%);padding:16px 22px}' + P + '-card:not(.many) ' + P + '-in{display:grid;grid-template-columns:150px minmax(0,1fr);column-gap:22px;align-items:center;text-align:left}'
        + P + '-card:not(.many) ' + P + '-medals{grid-row:1/span 8;margin:0}' + P + '-card:not(.many) ' + P + '-in>:not(' + P + '-medals){grid-column:2}' + P + '-one svg{width:140px}' + P + ' h2{font-size:28px;margin:2px 0 4px}' + P + '-rule{margin:0 0 8px;font-size:14.500px;line-height:1.35}' + P + '-tier{justify-self:start;margin-bottom:8px;padding:3px 12px}'
        + P + '-count{margin-bottom:10px}' + P + '-bar{margin:0 0 6px;width:200px}' + P + '-row button{min-height:44px;font-size:16px;flex-basis:120px}' + P + '-card:not(.many) ' + P + '-rays{left:98px;top:50%}.many ' + P + '-one svg{width:66px}.many ' + P + '-one h2{font-size:16px}.many ' + P + '-medals{gap:6px 14px;margin-bottom:8px}.many ' + P + '-one{flex-basis:170px}.many ' + P + '-one p{font-size:12px;line-height:1.3}.crowd ' + P + '-one{flex-basis:104px}.crowd ' + P + '-one svg{width:46px}.crowd ' + P + '-one h2{font-size:14px}}',
      '@media (prefers-reduced-motion:reduce){' + P + ',' + P + ' *{animation:none!important}}'
    ].join('');
    document.head.appendChild(style);
  }
  function el(tag, name, text) { var e = document.createElement(tag); if (name) e.className = name; if (text) e.textContent = text; return e; }
  function calm() { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; } }
  // A short burst from both sides of the medal; it stops by itself.
  function confetti(cover, glow) {
    var c = el('canvas', 'qb-bdg-confetti'), g = c.getContext && c.getContext('2d'), start = 0, bits = [];
    if (!g || calm()) return;
    c.setAttribute('aria-hidden', 'true');
    cover.appendChild(c);
    var w = c.width = cover.clientWidth, h = c.height = cover.clientHeight, colours = ['rgb(' + glow + ')', '#F2A33A', '#2EC4E6', '#FFFFFF', '#4ADE80'], n = w < 600 ? 70 : 120;
    for (var i = 0; i < n; i++) {
      var left = i % 2, speed = (0.55 + Math.random() * 0.75) * Math.min(h, 900), angle = (left ? -1 : 1) * (0.12 + Math.random() * 0.75);
      bits.push({ x: w * (left ? 0.72 : 0.28), y: h * 0.62, vx: Math.sin(angle) * speed * 0.8 * (Math.random() < 0.25 ? -1 : 1), vy: -Math.cos(angle) * speed, s: 5 + Math.random() * 6, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 14, colour: colours[i % colours.length] });
    }
    requestAnimationFrame(function draw(now) {
      if (!c.isConnected) return;
      start = start || now;
      var t = (now - start) / 1000;
      if (t > 3.2) { c.remove(); return; }
      g.clearRect(0, 0, w, h);
      g.globalAlpha = Math.max(0, Math.min(1, (3.2 - t) / 0.9));
      bits.forEach(function (b) {
        var drag = (1 - Math.exp(-1.3 * t)) / 1.3;
        g.save(); g.translate(b.x + b.vx * drag, b.y + b.vy * drag + 190 * t * t); g.rotate(b.turn + b.spin * t); g.scale(1, Math.cos(b.spin * t + b.turn));
        g.fillStyle = b.colour; g.fillRect(-b.s / 2, -b.s / 3, b.s, b.s * 0.66); g.restore();
      });
      requestAnimationFrame(draw);
    });
  }
  function close() {
    if (!open) return;
    window.removeEventListener('keydown', open.keys, true);
    window.removeEventListener('blur', open.back);
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (type) { document.removeEventListener(type, open.place); });
    open.cover.remove();
    var from = open.from;
    open = null;
    if (from && from.isConnected && from.focus) try { from.focus({ preventScroll: true }); } catch (e) { /* gone */ }
  }
  function toResults() {
    close();
    var tab = document.querySelector('nav button[data-page="results"]');
    if (!tab) { try { sessionStorage.setItem(GO, '1'); } catch (e) { /* the tab opens at its top */ } location.href = 'index.html#results'; return; }
    tab.click();
    setTimeout(toWall, 60);
  }
  function toWall() {
    var wall = document.getElementById('badgeWall'), head = document.querySelector('header');
    if (!wall) return;
    wall.style.scrollMarginTop = (head ? head.offsetHeight : 0) + 12 + 'px'; // the header stays on top
    wall.scrollIntoView({ behavior: calm() ? 'auto' : 'smooth', block: 'start' });
  }
  // index.html, opened with "See all badges" in a drill: once the player is signed in and the badges are there.
  function arrive(tries) {
    var wall = document.getElementById('badgeWall');
    if (!visible(wall) || visible(document.getElementById('authOverlay')) || visible(document.getElementById('qbLaunch'))) { if (tries) setTimeout(function () { arrive(tries - 1); }, 200); return; }
    setTimeout(toWall, 150);
  }
  // badges: from list(). news: just earned (the pop-up); otherwise one badge looked at on the Results tab.
  function card(badges, news) {
    if (open || !badges.length) return;
    css();
    var best = badges.reduce(function (a, b) { return b.tier > a.tier ? b : a; }), many = badges.length > 1, glow = METAL[best.earned ? best.tier : 0][3];
    var cover = el('div', 'qb-bdg'), box = el('div', 'qb-bdg-card' + (many ? ' many' : '') + (badges.length > 6 ? ' crowd' : '')), inner = el('div', 'qb-bdg-in'), medals = el('div', 'qb-bdg-medals'), row = el('div', 'qb-bdg-row'), all = list();
    cover.setAttribute('role', 'dialog'); cover.setAttribute('aria-modal', 'true'); cover.setAttribute('aria-label', news ? 'New badge' : 'Badge'); cover.tabIndex = -1;
    cover.style.setProperty('--glow', glow);
    var rays = el('div', 'qb-bdg-rays'); if (best.earned) box.appendChild(rays);
    var top = news ? (many ? badges.length + ' new badges' : 'New badge') : best.earned ? 'Earned' : 'Not earned yet';
    badges.forEach(function (b) { var one = el('div', 'qb-bdg-one'); one.innerHTML = medal(b, !b.earned); if (many) one.appendChild(el('h2', '', b.name)); if (many && badges.length < 4) one.appendChild(el('p', '', b.rule)); medals.appendChild(one); });
    inner.appendChild(el('p', 'qb-bdg-top', top));
    inner.appendChild(medals);
    if (!many) {
      inner.appendChild(el('h2', '', best.name));
      inner.appendChild(el('p', 'qb-bdg-rule', best.rule));
      inner.appendChild(el('span', 'qb-bdg-tier', TIERS[best.tier]));
      if (!best.earned && best.goal > 1) { var bar = el('div', 'qb-bdg-bar'), fill = el('i'); fill.style.width = best.pct + '%'; bar.appendChild(fill); inner.appendChild(bar); }
    }
    var has = all.filter(function (b) { return b.earned; }).length;
    var line = news ? has + ' of ' + all.length + ' badges earned' : best.earned ? new Date(best.date).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : best.note;
    if (line) inner.appendChild(el('p', 'qb-bdg-count', line));
    var ok = el('button', '', news ? 'Keep going' : 'Close'); ok.type = 'button'; ok.addEventListener('click', function () { if (!early()) close(); }); row.appendChild(ok);
    if (news) { var more = el('button', 'more', 'See all badges'); more.type = 'button'; more.addEventListener('click', function () { if (!early()) toResults(); }); row.appendChild(more); }
    inner.appendChild(row); box.appendChild(inner); cover.appendChild(box);
    if (!news) cover.addEventListener('click', function (e) { if (e.target === cover) close(); });
    // Full screen, focus and keys as in how-to.js: the card goes inside what is full screen, and the drill gets no keys.
    // A key or a tap meant for the next rep must not close the card before it was seen.
    var since = Date.now(), early = function () { return news && Date.now() - since < 700; }, focus = function () { try { cover.focus({ preventScroll: true }); } catch (e) { cover.focus(); } };
    var place = function () {
      var full = document.fullscreenElement || document.webkitFullscreenElement, target = full && full.tagName !== 'IFRAME' ? full : document.body;
      if (cover.parentNode !== target) { target.appendChild(cover); focus(); }
    };
    var back = function () { setTimeout(function () { if (open && document.activeElement && document.activeElement.tagName === 'IFRAME') focus(); }, 0); };
    var keys = function (e) {
      if (covered()) return; // another card is on top and has the keys
      e.stopImmediatePropagation();
      if (e.key === 'Tab') {
        var b = row.querySelectorAll('button'), last = b[b.length - 1], at = document.activeElement;
        if (e.shiftKey ? at === b[0] || at === cover : at === last) { e.preventDefault(); (e.shiftKey ? last : b[0]).focus(); }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      e.preventDefault();
      if (e.repeat || early()) return;
      if (e.key === 'Escape') close();
      else if (e.key === ' ' || e.key === 'Enter') { if (document.activeElement && document.activeElement.className === 'more') toResults(); else close(); }
    };
    var from = document.activeElement;
    open = { cover: cover, keys: keys, back: back, place: place, from: from };
    place();
    window.addEventListener('keydown', keys, true);
    window.addEventListener('blur', back);
    ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (type) { document.addEventListener(type, place); });
    focus();
    if (news) confetti(cover, glow);
  }

  // ---------------------------------------------------------------- When the pop-up may come up
  function visible(e) { return Boolean(e && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden'); }
  // Another card, or the opening screen of the app.
  function covered() {
    return Array.prototype.some.call(document.querySelectorAll('[aria-modal="true"],.qb-lock,#qbLaunch'), function (e) { return !e.classList.contains('qb-bdg') && visible(e); });
  }
  // A drill has its result on screen: the summary, the end of a session, or the card after a 3D rep. Never the field.
  function resultShown() {
    if (document.body.classList.contains('live')) return false;
    var at = document.getElementById('done') || document.getElementById('resultPanel') || document.getElementById('result');
    return at ? visible(at) : Boolean(document.getElementById('results')); // index.html
  }
  var timer = null;
  function show() {
    clearTimeout(timer);
    if (visible(document.getElementById('authOverlay'))) { timer = setTimeout(show, 1000); return; } // index.html, until somebody is signed in
    var m = mine(read(STORE, {}));
    if (!m.wait.length || me() === 'guest') return;
    if (open || covered() || !resultShown() || document.visibilityState === 'hidden') { timer = setTimeout(show, 300); return; }
    var ids = m.wait; m.wait = []; keep(m); // seen from now on, also in another tab
    card(list().filter(function (b) { return ids.indexOf(b.id) >= 0; }), true);
  }
  window.qbBadges = {
    list: list, medal: medal, tiers: TIERS, run: run,
    view: function (id) { var b = find(id) && list().filter(function (x) { return x.id === id; }); if (b) card(b, false); },
    saved: function () { try { refresh(true); setTimeout(show, 0); } catch (e) { /* a badge never stops a drill */ } }
  };
  function quietly() { try { refresh(false); } catch (e) { /* no storage */ } }
  quietly();
  window.addEventListener('storage', quietly);
  // The player left the drill before the pop-up came up: it comes on the app's own page.
  if (/(^|\/)(index(\.html)?)?$/.test(location.pathname)) window.addEventListener('pageshow', function () {
    setTimeout(show, 600);
    try { if (sessionStorage.getItem(GO)) { sessionStorage.removeItem(GO); arrive(75); } } catch (e) { /* no storage */ }
  });
})();
