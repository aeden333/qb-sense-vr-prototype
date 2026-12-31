// Every drill that saves results, for the Results and Progress tabs (results-feed.js, progress-feed.js,
// progress-metrics.js). Load this before them. results-sync.js keeps its own list of the same keys.
window.QB_RESULT_KEYS = [
  ['qbsense_readthrow_results', 'Read & Throw'],
  ['qbsense_progression_results', 'Progression Reads'],
  ['qbsense_blitz_results', 'Blitz Recognition'],
  ['qbsense_redzone_results', 'Red-Zone Decisions'],
  ['qbsense_twominute_results', 'Two-Minute Drill'],
  ['qbsense_game_results', 'Game Situations'],
  ['qbsense_pocket_results', '3D Pocket Pressure'],
  ['qbsense_blitz3d_results', 'Blitz Recognition (3D)'],
  ['qbsense_rpo_results', 'RPO (3D)'],
];

// Drills with both a 2D diagram and a 3D view are labelled with the view the session used.
// Older records have no "view": a 3D Two-Minute or Red-Zone session said so in its concept, and
// Game Situations had no 3D view before the field existed.
var QB_BOTH_VIEWS = ['Red-Zone Decisions', 'Two-Minute Drill', 'Game Situations'];
// Every session names its mode (one saved without a style is 11v11), then the view: "Two-Minute Drill (11v11, 3D)".
window.drillLabel = function (name, record) {
  if (record.challenge) return 'Weekly Challenge';
  var style = record.style === '5v5' || record.style === '7v7' ? record.style : '11v11', plain = name.replace(/ \(3D\)$/, ''), view = '';
  if (plain !== name) view = '3D';
  else if (QB_BOTH_VIEWS.indexOf(name) >= 0) view = record.view || (/\(3D\)/.test(record.concept || '') ? '3D' : '2D');
  return plain + ' (' + style + (view ? ', ' + view : '') + ')';
};

// Which sessions the Home numbers, the Drills cards, Results and Progress count: all of them, or one mode
// (11v11, 7v7 or 5v5). A row of buttons chooses it, shown once a player has a session. All three modes are always there, so a
// player can see that a mode they have not played yet counts too.
(function () {
  var KEY = 'qbsense_stats_mode', NAMES = { all: 'All modes', '11v11': '11v11', '7v7': '7v7', '5v5': '5v5 flag' };
  function of(r) { return r && (r.style === '5v5' || r.style === '7v7') ? r.style : '11v11'; }
  function played() {
    var me, has = {};
    try {
      me = localStorage.getItem('qbsense_user') || 'guest';
      window.QB_RESULT_KEYS.forEach(function (k) {
        try { JSON.parse(localStorage.getItem(k[0]) || '[]').forEach(function (r) { if ((r.email || 'guest') === me) has[of(r)] = true; }); } catch (e) { /* unreadable: skip */ }
      });
    } catch (e) { /* no storage */ }
    return ['11v11', '7v7', '5v5'].filter(function (m) { return has[m]; });
  }
  function mode() {
    var kept = 'all';
    try { kept = localStorage.getItem(KEY) || 'all'; } catch (e) { /* no storage */ }
    return NAMES[kept] && played().length ? kept : 'all';
  }
  function bar() {
    if (!played().length) return null;
    var now = mode(), box = document.createElement('div');
    box.className = 'qb-modes';
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Sessions to count');
    box.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px;margin:0 0 14px';
    Object.keys(NAMES).forEach(function (m) {
      var b = document.createElement('button'), on = m === now;
      b.type = 'button'; b.textContent = NAMES[m]; b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.style.cssText = 'min-height:38px;padding:8px 14px;border-radius:999px;font:inherit;font-size:13px;font-weight:800;cursor:pointer;border:1px solid ' + (on ? '#2EC4E6' : '#3A4D72') + ';background:' + (on ? 'rgba(46,196,230,.16)' : 'transparent') + ';color:' + (on ? '#7FE3F7' : '#C4D0E2');
      b.addEventListener('click', function () {
        try { localStorage.setItem(KEY, m); } catch (e) { /* no storage: nothing to keep */ }
        // Every tab redraws itself when the stored results change.
        window.dispatchEvent(new Event('storage'));
      });
      box.appendChild(b);
    });
    return box;
  }
  function place() {
    [['#drills .dr-grid'], ['#resultsTop'], ['#progress .pg-hero']].forEach(function (spot) {
      var at = document.querySelector(spot[0]);
      if (!at) return;
      var old = at.previousElementSibling;
      if (old && old.classList.contains('qb-modes')) old.remove();
      var row = bar();
      if (row) at.before(row);
    });
  }
  // The chosen mode's name, or '' when every mode counts.
  function chosen() { var m = mode(); return m === 'all' ? '' : NAMES[m]; }
  window.QBMode = { of: of, now: mode, chosen: chosen, keep: function (r) { var m = mode(); return m === 'all' || of(r) === m; } };
  function soon() { setTimeout(place, 0); }
  window.addEventListener('storage', soon);
  window.addEventListener('pageshow', soon);
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-page],[data-goto]')) setTimeout(place, 10); });
})();
