/* QB Sense VR: the 5v5 and 7v7 side of the Playbook page. Draws, saves and lists the user's own 5v5 flag plays
   and 7v7 plays, each kept apart. One builder serves both: "flag" is the style that is open.
   The plays themselves are kept and turned into drill reps by flag-football.js, which loads before this file.
   11v11 plays and their editor (playbook.js) are not touched. */
(function () {
  'use strict';
  var flag = window.QBFlag, root = document.getElementById('flagBuild');
  if (!flag || !root) return;
  flag = flag.of('5v5');
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('flagField'), g = canvas.getContext('2d');
  // 24 pixels a yard across and 20 deep; the line of scrimmage is 25 yards from the top. The 7v7 field is twice as
  // wide, and deeper: 11.5 pixels a yard across and 16 deep, 31 yards to the top.
  var SX, PY, X0 = 320, LOS = 500, EDGE, TOP, RECV;
  function measure() {
    SX = flag.seven ? 11.5 : 24; PY = flag.seven ? 16 : 20; TOP = flag.seven ? 30 : 24.5; EDGE = flag.RULES.width / 2 - 1.1;
    RECV = flag.IDS.filter(function (id) { return id !== 'C'; });
  }
  measure();
  var NAMES = { slant: 'Slant', flat: 'Flat', hitch: 'Hitch', stick: 'Stick', out: 'Out', 'in': 'In', dig: 'Dig', curl: 'Curl', post: 'Post', corner: 'Corner', go: 'Go', seam: 'Seam',
    drag: 'Drag', cross: 'Cross', snag: 'Snag', whip: 'Whip', comeback: 'Comeback', sit: 'Sit', checkdown: 'Checkdown', angle: 'Angle', swing: 'Swing', wheel: 'Wheel', bender: 'Bender', 'deep cross': 'Deep Cross' };
  var COLOUR = ['#38BDF8', '#FACC15', '#FB923C', '#A3E635', '#F472B6'];
  // The players: in 5v5 index 0 to 2 are the receivers and 3 is the center; in 7v7 all five are receivers. "read" is his place in the progression.
  var men = [], chosen = 0, drag = null, editing = -1;

  function routesFor(m) { return Object.keys(m.center ? flag.CENTER : m.d <= -3 ? flag.BACK : flag.SHAPES); }
  function refit(m) {
    // A route from the menu follows the player; one drawn by hand moves along with him.
    if (m.route === 'drawn') return;
    var ok = routesFor(m);
    if (ok.indexOf(m.route) < 0) m.route = ok[0];
    m.path = flag.preset(m.route, [m.x, m.d], m.center, m.flip);
  }
  function man(center, x, d, route, read) { var m = { center: center, x: x, d: d, route: route, label: '', flip: false, path: [], read: read }; refit(m); return m; }
  // "Trips Right" is the same formation the other way round.
  // A built-in play that has its own routes for three receivers on one side (Four Verticals) changes to them, and back
  // again; a route the player has already changed stays.
  function lineUp(look, right) {
    var a = flag.FORMATIONS[look].align, s = right ? -1 : 1, c = flag.CONCEPTS[$('flagStart').value];
    if (c && c.trips) {
      var three = /^(trips|bunch|empty)$/.test(look), from = three ? c.routes : c.trips, to = three ? c.trips : c.routes;
      flag.IDS.forEach(function (id, i) { if (men[i].route === from[id]) { men[i].route = to[id]; refit(men[i]); } });
    }
    RECV.forEach(function (id, i) { men[i].x = a[id][0] * s; men[i].d = a[id][1]; if (men[i].route === 'drawn') men[i].route = 'slant'; men[i].flip = false; refit(men[i]); });
  }
  function fresh() {
    editing = -1; chosen = 0;
    men = [man(false, -10, -0.5, 'slant', 0), man(false, -5.5, -1, 'flat', 1), man(false, 9.5, -0.5, 'slant', 2), man(true, 0, -0.3, 'sit', 3)];
    if (flag.seven) fromBuiltIn(Object.keys(flag.CONCEPTS)[0]);
    $('flagName').value = ''; $('flagFormation').value = flag.seven ? 'doubles' : 'spread'; $('flagStart').value = ''; mode('move');
  }
  // A built-in play as the starting point.
  function fromBuiltIn(name) {
    var c = flag.CONCEPTS[name], a = flag.FORMATIONS[c.look].align;
    men = flag.IDS.map(function (id) { return man(id === 'C', id === 'C' ? 0 : a[id][0], id === 'C' ? -0.3 : a[id][1], c.routes[id], c.order.indexOf(id)); });
    $('flagFormation').value = c.look; chosen = 0; mode('move');
  }
  function label(i) { return men[i].center ? 'C' : String(i + 1); }

  // ---------------------------------------------------------------- The field
  function px(x) { return X0 + x * SX; }
  function py(d) { return LOS - d * PY; }
  function draw() {
    var left = px(-flag.RULES.width / 2), right = px(flag.RULES.width / 2);
    g.fillStyle = '#0B2E1A'; g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = '#1a5c2e'; g.fillRect(left, 0, right - left, canvas.height);
    g.font = 'bold 13px sans-serif'; g.textAlign = 'left';
    for (var d = -5; d <= (flag.seven ? 30 : 25); d += 5) {
      g.strokeStyle = d === 0 ? '#60A5FA' : 'rgba(255,255,255,.25)'; g.lineWidth = d === 0 ? 4 : 1;
      g.beginPath(); g.moveTo(left, py(d)); g.lineTo(right, py(d)); g.stroke();
      if (d > 0 && d < (flag.seven ? 31 : 25)) { g.fillStyle = 'rgba(255,255,255,.6)'; g.fillText(d + ' yd', left + 6, py(d) - 4); }
    }
    g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeRect(left, -5, right - left, canvas.height + 10);
    if (flag.seven) { g.fillStyle = '#64748B'; g.beginPath(); g.arc(px(0), py(-0.3), 12, 0, 7); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = 'bold 12px sans-serif'; g.fillText('C', px(0), py(-0.3) + 4); }
    else { g.strokeStyle = 'rgba(248,113,113,.6)'; g.lineWidth = 1; g.setLineDash([4, 6]); g.beginPath(); g.moveTo(left, py(7)); g.lineTo(right, py(7)); g.stroke(); g.setLineDash([]); }
    men.forEach(function (m, i) { if (i !== chosen) route(m, i); });
    route(men[chosen], chosen);
    g.fillStyle = '#F59E0B'; g.beginPath(); g.arc(px(0), py(-5), 14, 0, 7); g.fill(); g.fillStyle = '#0A1628'; g.textAlign = 'center'; g.font = 'bold 12px sans-serif'; g.fillText('QB', px(0), py(-5) + 4);
    men.forEach(function (m, i) {
      g.fillStyle = COLOUR[i]; g.beginPath(); g.arc(px(m.x), py(m.d), 15, 0, 7); g.fill();
      if (i === chosen) { g.strokeStyle = '#fff'; g.lineWidth = 3; g.stroke(); }
      g.fillStyle = '#0A1628'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText(label(i), px(m.x), py(m.d) + 5);
      g.fillStyle = '#fff'; g.font = 'bold 12px sans-serif'; g.fillText('Read ' + (m.read + 1), px(m.x), py(m.d) + 31);
    });
  }
  function route(m, i) {
    var last = [px(m.x), py(m.d)], before = last;
    g.strokeStyle = COLOUR[i]; g.lineWidth = i === chosen ? 5 : 3; g.lineJoin = 'round'; g.beginPath(); g.moveTo(last[0], last[1]);
    m.path.forEach(function (p) { before = last; last = [px(Math.max(-EDGE, Math.min(EDGE, p[0]))), py(p[1])]; g.lineTo(last[0], last[1]); }); g.stroke();
    if (m.path.length) {
      var a = Math.atan2(last[1] - before[1], last[0] - before[0]);
      g.fillStyle = COLOUR[i]; g.beginPath(); g.moveTo(last[0] + 9 * Math.cos(a), last[1] + 9 * Math.sin(a)); g.lineTo(last[0] + 9 * Math.cos(a + 2.4), last[1] + 9 * Math.sin(a + 2.4)); g.lineTo(last[0] + 9 * Math.cos(a - 2.4), last[1] + 9 * Math.sin(a - 2.4)); g.fill();
    }
    if (i === chosen && drawing()) m.path.forEach(function (p) { g.fillStyle = '#fff'; g.beginPath(); g.arc(px(p[0]), py(p[1]), 6, 0, 7); g.fill(); });
  }
  function drawing() { return $('flagDraw').classList.contains('on'); }
  function mode(m) { $('flagDraw').classList.toggle('on', m === 'draw'); $('flagMove').classList.toggle('on', m === 'move'); }

  // ---------------------------------------------------------------- One row per player
  function rows() {
    $('flagRows').innerHTML = men.map(function (m, i) {
      var options = routesFor(m).map(function (r) { return '<option value="' + r + '"' + (m.route === r ? ' selected' : '') + '>' + NAMES[r] + '</option>'; }).join('') + '<option value="drawn"' + (m.route === 'drawn' ? ' selected' : '') + '>✏️ Draw my own</option>';
      var who = m.center ? 'Center' : 'Receiver ' + (i + 1);
      return '<div class="route-row flag-row' + (i === chosen ? ' on' : '') + '" data-i="' + i + '"><b style="background:' + COLOUR[i] + '">' + label(i) + '</b>'
        + '<select data-do="route" aria-label="' + who + ' route">' + options + '</select>'
        + '<select data-do="read" aria-label="' + who + ' place in the read">' + men.map(function (o, n) { return '<option value="' + n + '"' + (m.read === n ? ' selected' : '') + '>' + ['1st', '2nd', '3rd', '4th', '5th'][n] + ' read</option>'; }).join('') + '</select>'
        + (m.route === 'drawn' ? '<input data-do="label" maxlength="20" placeholder="Route name (optional)" aria-label="' + who + ' route name">' : '<button type="button" class="btn ghost" data-do="flip">⇄ Other way</button>') + '</div>';
    }).join('');
    $('flagRows').querySelectorAll('[data-do="label"]').forEach(function (input) { input.value = men[Number(input.parentNode.dataset.i)].label; });
    $('flagTip').textContent = drawing() ? 'Drawing for ' + (men[chosen].center ? 'the center' : 'receiver ' + (chosen + 1)) + ': tap the field to add points, drag a point to move it.' : 'Drag a receiver to move him. Pick Draw my own to draw a route by hand.';
    $('flagSave').textContent = editing >= 0 ? 'Save changes' : 'Save ' + flag.kind + ' play';
  }
  function refresh() { rows(); draw(); }
  // Whoever had that place in the read takes the old one.
  function setRead(m, n) { var other = men.filter(function (o) { return o.read === n; })[0]; if (other) other.read = m.read; m.read = n; }
  function drawOwn(m) { m.route = 'drawn'; m.path = []; mode('draw'); }
  $('flagRows').addEventListener('change', function (e) {
    var row = e.target.closest('[data-i]'), what = e.target.dataset.do; if (!row) return;
    var m = men[chosen = Number(row.dataset.i)];
    if (what === 'route') { if (e.target.value === 'drawn') drawOwn(m); else { m.route = e.target.value; m.flip = false; refit(m); mode('move'); } }
    if (what === 'read') setRead(m, Number(e.target.value));
    if (what === 'label') { m.label = e.target.value; return; }
    refresh();
  });
  $('flagRows').addEventListener('input', function (e) { if (e.target.dataset.do === 'label') men[Number(e.target.parentNode.dataset.i)].label = e.target.value; });
  $('flagRows').addEventListener('click', function (e) {
    var row = e.target.closest('[data-i]'); if (!row) return;
    var i = Number(row.dataset.i);
    if (e.target.dataset.do === 'flip') { chosen = i; men[i].flip = !men[i].flip; refit(men[i]); refresh(); } else if (i !== chosen && e.target.tagName === 'B') { chosen = i; refresh(); }
  });
  $('flagMove').addEventListener('click', function () { mode('move'); refresh(); });
  $('flagDraw').addEventListener('click', function () { mode('draw'); refresh(); });
  $('flagUndo').addEventListener('click', function () { var m = men[chosen]; if (m.route !== 'drawn') m.label = NAMES[m.route] || ''; m.route = 'drawn'; m.path = m.path.slice(0, -1); mode('draw'); refresh(); });
  $('flagClear').addEventListener('click', function () { drawOwn(men[chosen]); refresh(); });
  $('flagFormation').addEventListener('change', function () { if (!this.value) return; var v = this.value.split('-'); lineUp(v[0], v[1] === 'right'); refresh(); });
  $('flagStart').addEventListener('change', function () { if (this.value) { fromBuiltIn(this.value); refresh(); } });

  // ---------------------------------------------------------------- Mouse and touch
  function spot(e) { var r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * canvas.width / r.width, (e.clientY - r.top) * canvas.height / r.height]; }
  function yards(p) { return [(p[0] - X0) / SX, (LOS - p[1]) / PY]; }
  function half(v) { return Math.round(v * 2) / 2; }
  function near(p, x, d, reach) { return Math.hypot(px(x) - p[0], py(d) - p[1]) < reach; }
  function place(q) { return [Math.max(-EDGE, Math.min(EDGE, half(q[0]))), Math.max(-6, Math.min(TOP, half(q[1])))]; }
  canvas.addEventListener('pointerdown', function (e) {
    var p = spot(e), hit = -1, m;
    if (drawing()) {
      m = men[chosen];
      m.path.forEach(function (q, k) { if (near(p, q[0], q[1], 17)) hit = k; });
      // Tapping another player draws for him instead.
      if (hit < 0) for (var i = 0; i < men.length; i++) if (i !== chosen && near(p, men[i].x, men[i].d, 17)) { chosen = i; refresh(); return; }
      if (hit < 0 && near(p, m.x, m.d, 17)) return;
      if (m.route !== 'drawn') { m.label = NAMES[m.route] || ''; m.route = 'drawn'; }
      if (hit < 0) { m.path.push(place(yards(p))); hit = m.path.length - 1; }
      drag = { point: hit };
    } else {
      men.forEach(function (o, i) { if (near(p, o.x, o.d, 22)) hit = i; });
      if (hit < 0) return;
      chosen = hit; drag = { man: hit };
    }
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (error) { /* the drag still works inside the field */ }
    refresh();
  });
  canvas.addEventListener('pointermove', function (e) {
    if (!drag) return;
    e.preventDefault();
    var q = yards(spot(e)), m = men[chosen];
    if (drag.point !== undefined) m.path[drag.point] = place(q);
    else if (!m.center) {
      var x = Math.max(-EDGE, Math.min(EDGE, half(q[0]))), d = Math.max(-6, Math.min(-0.5, half(q[1]))), dx = x - m.x, dd = d - m.d;
      m.x = x; m.d = d; $('flagFormation').value = '';
      if (m.route === 'drawn') m.path = m.path.map(function (p) { return [Math.max(-EDGE, Math.min(EDGE, p[0] + dx)), p[1] + dd]; }); else refit(m);
    }
    draw();
  });
  function drop() { if (drag) { drag = null; refresh(); } }
  canvas.addEventListener('pointerup', drop); canvas.addEventListener('pointercancel', drop);

  // ---------------------------------------------------------------- Saving
  function say(text, good) { $('flagStatus').textContent = text; $('flagStatus').style.color = good ? '#86EFAC' : '#FCA5A5'; }
  $('flagSave').addEventListener('click', function () {
    var name = $('flagName').value.trim();
    if (!name) { say('Give the play a name first.', false); $('flagName').focus(); return; }
    for (var i = 0; i < men.length; i++) if (!men[i].path.length) { chosen = i; refresh(); say((men[i].center ? 'The center' : 'Receiver ' + (i + 1)) + ' has no route yet. Nobody may block in ' + flag.kind + ', so everybody runs one.', false); return; }
    for (i = 0; i < men.length - 1; i++) for (var j = i + 1; j < men.length; j++) if (Math.hypot(men[i].x - men[j].x, men[i].d - men[j].d) < 0.9) { chosen = i; refresh(); say('Two players stand on the same spot. Move one of them.', false); return; }
    var off = men.filter(function (m) { return !m.center && Math.abs(m.x) < 1 && m.d < -4 && m.d > -6; })[0];
    if (off) { chosen = men.indexOf(off); refresh(); say('A receiver stands where the quarterback is. Move him to one side.', false); return; }
    var over = flag.seven && men.filter(function (m) { return Math.abs(m.x) < 1 && m.d > -2; })[0];
    if (over) { chosen = men.indexOf(over); refresh(); say('A receiver stands where the center is. Move him to one side.', false); return; }
    var play = { name: name, players: men.slice().sort(function (a, b) { return a.read - b.read; }).map(function (m) { return { center: m.center, x: m.x, d: m.d, route: m.route, label: m.label, flip: m.flip, path: m.path }; }) };
    var plays = flag.myPlays(), was = editing;
    if (was >= 0 && plays[was]) plays[was] = play; else plays.push(play);
    try { flag.saveMyPlays(plays); flag.setMineActive(true); } catch (error) { say('Could not save the play. Browser storage may be full or blocked.', false); return; }
    fresh(); refresh(); list();
    say('Saved ' + name + '. Choose the ' + flag.kind + ' style in a drill to run it.', true);
  });
  $('flagNew').addEventListener('click', function () { fresh(); refresh(); say('', true); });

  // ---------------------------------------------------------------- My plays
  function escapeText(s) { return String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function thumb(c, play) {
    var t = c.getContext('2d'), w = c.width, h = c.height, sx = w / (flag.seven ? 55 : 26), sy = h / (flag.seven ? 34 : 27), x = function (v) { return w / 2 + v * sx; }, y = function (d) { return h - (d + 6.5) * sy; };
    t.fillStyle = '#14532D'; t.fillRect(0, 0, w, h);
    t.strokeStyle = 'rgba(255,255,255,.18)'; for (var d = 5; d <= 20; d += 5) { t.beginPath(); t.moveTo(0, y(d)); t.lineTo(w, y(d)); t.stroke(); }
    t.strokeStyle = '#fff'; t.lineWidth = 2; t.beginPath(); t.moveTo(0, y(0)); t.lineTo(w, y(0)); t.stroke();
    t.fillStyle = '#F59E0B'; t.beginPath(); t.arc(x(0), y(-5), 6, 0, 7); t.fill();
    play.players.forEach(function (p, i) {
      t.strokeStyle = t.fillStyle = COLOUR[i]; t.lineWidth = 3; t.beginPath(); t.moveTo(x(p.x), y(p.d)); p.path.forEach(function (q) { t.lineTo(x(q[0]), y(q[1])); }); t.stroke();
      t.beginPath(); t.arc(x(p.x), y(p.d), 9, 0, 7); t.fill(); t.fillStyle = '#0A1628'; t.font = 'bold 12px sans-serif'; t.textAlign = 'center'; t.fillText(String(i + 1), x(p.x), y(p.d) + 4);
    });
  }
  function list() {
    var plays = flag.myPlays(), on = flag.mineActive();
    $('flagUsing').textContent = on ? 'My plays' : 'Built-in plays';
    $('flagUse').classList.toggle('on', on); $('flagDefault').classList.toggle('on', !on); $('flagUse').disabled = !plays.length;
    $('flagGrid').innerHTML = plays.length ? plays.map(function (p, i) {
      return '<div class="play-tile"><canvas width="440" height="300" data-t="' + i + '"></canvas><div class="meta"><b>' + escapeText(p.name) + '</b><small>' + flag.kind + ' · numbers show the read order</small></div><div class="acts"><button class="btn ghost" type="button" data-edit="' + i + '">Edit</button> <button class="btn danger" type="button" data-remove="' + i + '">Delete</button></div></div>';
    }).join('') : '<div class="empty" style="grid-column:1/-1"><b>No ' + flag.kind + ' plays yet.</b><br>Draw one: ' + (flag.seven ? 'five receivers, one of them can be the back' : 'three receivers and the center') + '.<br><button class="btn" type="button" data-tobuild>✏️ Build a ' + flag.kind + ' play</button></div>';
    $('flagGrid').querySelectorAll('canvas').forEach(function (c) { thumb(c, plays[Number(c.dataset.t)]); });
    counts();
  }
  $('flagGrid').addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    var plays = flag.myPlays();
    if (b.hasAttribute('data-tobuild')) { window.showTab('build'); return; }
    if (b.dataset.edit) {
      var p = plays[Number(b.dataset.edit)]; if (!p) return;
      editing = Number(b.dataset.edit); chosen = 0;
      men = p.players.map(function (m, i) { return { center: m.center, x: m.x, d: m.d, route: m.route, label: m.label, flip: m.flip, path: m.path, read: i }; }).sort(function (a, c) { return a.center - c.center || a.x - c.x; });
      $('flagName').value = p.name; $('flagFormation').value = ''; $('flagStart').value = ''; mode('move'); say('', true);
      window.showTab('build'); refresh(); return;
    }
    var i = Number(b.dataset.remove);
    if (!plays[i] || !confirm('Delete "' + plays[i].name + '"?')) return;
    plays.splice(i, 1); flag.saveMyPlays(plays); if (!plays.length) flag.setMineActive(false);
    // An edit that was open belongs to the old list.
    if (editing >= 0) fresh();
    refresh(); list();
  });
  $('flagUse').addEventListener('click', function () { flag.setMineActive(true); list(); });
  $('flagDefault').addEventListener('click', function () { flag.setMineActive(false); list(); });

  // ---------------------------------------------------------------- Plays the AI read from a PDF page
  var aiPlays = [], aiPage = 0;
  function rounded(v) { return Math.round(v * 10) / 10; }
  // One player from the AI: { center, x, depth, route, path, read, label }, in yards, the path from his own spot.
  // A route the menu has is taken from the menu, turned the way it is drawn on the page. Any other is drawn.
  function fromAi(r) {
    var center = Boolean(r.center) && !flag.seven, depth = Number(r.depth) || 0, m = { center: center, x: center ? 0 : Math.max(-EDGE, Math.min(EDGE, half(Number(r.x) || 0))), d: center ? -0.3 : -Math.max(0.5, Math.min(6, depth)),
      route: r.route, label: String(r.label || ''), flip: false, path: [], read: -1, asked: Number(r.read) || 0 };
    var path = Array.isArray(r.path) ? r.path : [], end = path[path.length - 1], known = routesFor(m).indexOf(m.route) >= 0;
    if (known) {
      refit(m);
      var mine = m.path[m.path.length - 1][0] - m.x;
      // Only a route that clearly goes sideways has a side to get wrong.
      if (end && Math.abs(end[0]) >= 1.5 && Math.abs(mine) >= 1 && end[0] * mine < 0) { m.flip = true; refit(m); }
      return m;
    }
    m.label = m.label || (r.route && r.route !== 'custom' ? NAMES[r.route] || '' : '');
    m.route = 'drawn';
    m.path = path.map(function (p) { return [rounded(Math.max(-EDGE, Math.min(EDGE, m.x + p[0]))), rounded(Math.max(-6, Math.min(TOP, p[1])))]; });
    return m;
  }
  function loadAi(k) {
    var play = aiPlays[k]; if (!play) return;
    var listed = play.receivers;
    // The 7v7 center and quarterback never run a route. If the AI listed one of them anyway, he is left out.
    if (flag.seven) {
      listed = listed.filter(function (o) { return !o.center; });
      [function (o) { return Math.abs(o.x) <= 1 && o.depth < 2; }, function (o) { return Math.abs(o.x) <= 1 && o.depth >= 3 && o.depth <= 6; }].forEach(function (extra) {
        if (listed.length > 5 && listed.some(extra)) listed = listed.filter(function (o) { return o !== listed.filter(extra)[0]; });
      });
    }
    var notes = [], all = listed.map(fromAi), center = all.filter(function (m) { return m.center; })[0], recv = all.filter(function (m) { return !m.center; });
    // Four receivers and no center: the one over the ball is the center.
    if (!flag.seven && !center && recv.length > 3) {
      var mid = recv.filter(function (m) { return Math.abs(m.x) <= 1 && m.d > -2; })[0];
      if (mid) { var raw = play.receivers[all.indexOf(mid)]; recv.splice(recv.indexOf(mid), 1); center = fromAi(Object.assign({}, raw, { center: true })); }
    }
    var full = RECV.length;
    if (recv.length > full) { notes.push('The page shows more than ' + (flag.seven ? 'five receivers, so only five' : 'three receivers, so only three') + ' were loaded. Is it a ' + flag.kind + ' play?'); recv = recv.slice(0, full); }
    var added = [];
    if (!center && !flag.seven) { center = man(true, 0, -0.3, 'sit', -1); center.asked = 0; added.push('the center'); }
    (flag.seven ? [-19, 19, -11, 11, -6, 6, -15, 15] : [-10, 10, -5.5, 5.5]).forEach(function (x) {
      if (recv.length < full && !recv.some(function (m) { return Math.abs(m.x - x) < 3; })) { var m = man(false, x, -0.5, 'hitch', -1); m.asked = 0; m.extra = true; recv.push(m); }
    });
    recv.sort(function (a, b) { return a.x - b.x; });
    // Nobody stands on another player or on the quarterback.
    recv.forEach(function (m) { var room = flag.seven && m.d <= -3 ? 2.5 : 1.5; if (Math.abs(m.x) < room) shift(m, m.x < 0 ? -room : room); });
    for (var pass = 0; pass < 6; pass++) for (var i = 0; i < full - 1; i++) {
      var a = recv[i], b = recv[i + 1];
      if (Math.hypot(a.x - b.x, a.d - b.d) < 1.2) { if (b.x + 1.5 <= EDGE && b.x >= 0) shift(b, b.x + 1.5); else shift(a, a.x - 1.5); }
    }
    men = center ? recv.concat([center]) : recv;
    // The read order on the page, then the others from left to right, the center last.
    men.map(function (m, i) { return { m: m, i: i }; }).sort(function (a, b) { return (a.m.asked || 9) - (b.m.asked || 9) || a.i - b.i; }).forEach(function (o, n) { o.m.read = n; });
    recv.forEach(function (m, i) { if (m.extra) added.push('receiver ' + (i + 1)); });
    var empty = men.filter(function (m) { return !m.path.length; }), drawn = men.filter(function (m) { return m.route === 'drawn' && m.path.length; });
    var who = function (m) { return m.center ? 'the center' : 'receiver ' + (men.indexOf(m) + 1); };
    if (added.length) notes.push('No route was found for ' + added.join(', ').replace(/, ([^,]*)$/, ' and $1') +', so a short one was added.');
    if (empty.length) notes.push('Draw a route for ' + empty.map(who).join(' and ') + ': it could not be read.');
    if (drawn.length) notes.push('Drawn from the page: ' + drawn.map(who).join(', ') + '.');
    if (!men.some(function (m) { return m.asked; })) notes.push('The page shows no read order, so set it yourself.');
    editing = -1; chosen = 0; mode('move');
    $('flagName').value = String(play.name || '').slice(0, 40); $('flagFormation').value = ''; $('flagStart').value = '';
    $('flagPicker').classList.toggle('hidden', aiPlays.length < 2);
    $('flagPickerTitle').textContent = 'AI found ' + aiPlays.length + ' plays on page ' + aiPage + '. Pick one to load:';
    $('flagPickerList').innerHTML = aiPlays.map(function (p, i) { return '<button type="button" class="chip' + (i === k ? ' on' : '') + '" data-flagai="' + i + '">' + escapeText(p.name || 'Play ' + (i + 1)) + '</button>'; }).join('');
    refresh();
    say('Loaded ' + (play.name || 'the play') + ' from page ' + aiPage + '. Check the spots and routes, then save it. ' + notes.join(' '), true);
  }
  // Moves a player to another spot with his route.
  function shift(m, x) {
    var to = Math.max(-EDGE, Math.min(EDGE, x)), dx = to - m.x; m.x = to;
    if (m.route === 'drawn') m.path = m.path.map(function (p) { return [rounded(Math.max(-EDGE, Math.min(EDGE, p[0] + dx))), p[1]]; }); else refit(m);
  }
  $('flagPickerList').addEventListener('click', function (e) { var b = e.target.closest('[data-flagai]'); if (b) loadAi(Number(b.dataset.flagai)); });
  window.pbLoadFlagAi = function (plays, page) { aiPlays = plays; aiPage = page; loadAi(0); };

  // ---------------------------------------------------------------- 11v11, 7v7 or 5v5
  var small = false, kept = {};
  // Opens the builder for 5v5 or 7v7. A play that is half drawn in the other style waits there.
  function use(kind) {
    if (flag.kind !== kind) {
      kept[flag.kind] = { men: men, chosen: chosen, editing: editing, name: $('flagName').value, look: $('flagFormation').value, start: $('flagStart').value, draw: drawing() };
      flag = flag.of(kind); measure(); menus(); say('', true);
      $('flagPicker').classList.add('hidden');
      var was = kept[kind];
      if (was) { men = was.men; chosen = was.chosen; editing = was.editing; $('flagName').value = was.name; $('flagFormation').value = was.look; $('flagStart').value = was.start; mode(was.draw ? 'draw' : 'move'); } else fresh();
    }
    document.querySelectorAll('[data-kind]').forEach(function (el) { el.textContent = kind; });
    $('flagHint').textContent = flag.seven ? 'Five receivers. One of them can stand beside the quarterback as the running back. The center only snaps the ball, and nobody may block.' : 'The center snaps the ball, then runs a route too. Nobody may block.';
    $('flagName').placeholder = flag.seven ? 'Example: Trips Dagger' : 'Example: Trips Center Post';
    $('flagGroup').setAttribute('aria-label', 'Which ' + kind + ' plays the drills use');
  }
  function counts() { if (small) $('teamCount').textContent = flag.myPlays().length; }
  function show(next) {
    small = next !== '11v11';
    if (small) use(next);
    document.querySelectorAll('[data-pbstyle]').forEach(function (b) { b.classList.toggle('on', b.dataset.pbstyle === next); b.setAttribute('aria-pressed', b.dataset.pbstyle === next ? 'true' : 'false'); });
    document.querySelectorAll('[data-for]').forEach(function (el) { el.classList.toggle('hidden', el.dataset.for.split(' ').indexOf(next) < 0); });
    if (small) { refresh(); list(); } else { window.update(); if (window.drawPreview) window.drawPreview(); }
  }
  document.querySelectorAll('[data-pbstyle]').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.pbstyle); }); });
  // The 11v11 code refreshes the number on the My plays tab; in 5v5 and 7v7 it counts the plays of that style.
  var baseUpdate = window.update;
  window.update = function () { baseUpdate.apply(this, arguments); counts(); };
  // AI convert (playbook.html) reads the page as the style that is open, and opens the plays in its builder.
  window.pbStyle = function () { return small ? flag.kind : '11v11'; };
  window.pbShowStyle = show;

  function menus() {
  $('flagStart').innerHTML = '<option value="">Blank play</option>' + Object.keys(flag.CONCEPTS).map(function (n) { return '<option>' + n + '</option>'; }).join('');
  $('flagFormation').innerHTML = (flag.seven ? [['', 'My own spots'], ['doubles', 'Doubles, back left'], ['doubles-right', 'Doubles, back right'], ['trips', 'Trips Left'], ['trips-right', 'Trips Right'], ['bunch', 'Bunch Left'], ['bunch-right', 'Bunch Right'], ['stack', 'Stack Left'], ['stack-right', 'Stack Right'], ['empty', 'Empty Left'], ['empty-right', 'Empty Right']] : [['', 'My own spots'], ['spread', 'Spread'], ['spread-right', 'Spread, two right'], ['trips', 'Trips Left'], ['trips-right', 'Trips Right'], ['bunch', 'Bunch Left'], ['bunch-right', 'Bunch Right'], ['stack', 'Stack Left'], ['stack-right', 'Stack Right'], ['back', 'Single Back Left'], ['back-right', 'Single Back Right']]).map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('');
  }
  menus(); fresh();
  // Start with the style the drills use.
  show(flag.style);
})();
