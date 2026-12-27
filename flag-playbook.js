/* QB Sense VR: the 5v5 and 7v7 side of the Playbook page. Draws, saves and lists the user's own 5v5 flag plays
   and 7v7 plays, each kept apart. One builder serves both: "flag" is the style that is open.
   The plays themselves are kept and turned into drill reps by flag-football.js, which loads before this file. The field,
   the small pictures, drawing with a finger and Undo come from play-draw.js.
   11v11 plays and their editor (playbook.js) are not touched. */
(function () {
  'use strict';
  var flag = window.QBFlag, Draw = window.QBDraw, root = document.getElementById('flagBuild');
  if (!flag || !Draw || !root) return;
  flag = flag.of('5v5');
  var $ = function (id) { return document.getElementById(id); };
  var canvas = $('flagField');
  // 24 pixels a yard across and 20 deep; the line of scrimmage is 25 yards from the top. The 7v7 field is twice as
  // wide, and deeper: 11.5 pixels a yard across and 16 deep, 31 yards to the top.
  var SX, PY, X0 = 320, LOS = 500, HIGH = 630, EDGE, TOP, RECV;
  function measure() {
    SX = flag.seven ? 11.5 : 24; PY = flag.seven ? 16 : 20; TOP = flag.seven ? 30 : 24.5; EDGE = flag.RULES.width / 2 - 1.1;
    RECV = flag.IDS.filter(function (id) { return id !== 'C'; });
  }
  measure();
  var NAMES = { slant: 'Slant', flat: 'Flat', hitch: 'Hitch', stick: 'Stick', out: 'Out', 'in': 'In', dig: 'Dig', curl: 'Curl', post: 'Post', corner: 'Corner', go: 'Go', seam: 'Seam',
    drag: 'Drag', cross: 'Cross', snag: 'Snag', whip: 'Whip', comeback: 'Comeback', sit: 'Sit', checkdown: 'Checkdown', angle: 'Angle', swing: 'Swing', wheel: 'Wheel', bender: 'Bender', 'deep cross': 'Deep Cross' };
  var COLOUR = Draw.COLOUR;
  // The players: in 5v5 index 0 to 2 are the receivers and 3 is the center; in 7v7 all five are receivers. "read" is his place in the progression.
  // A route is one of the menu's, or 'drawn' (with an empty path: he has none yet).
  var men = [], chosen = 0, editing = -1, opened = '', mode = 'draw', stroke = null, held = null, moved = false, tapped = [], tap = 0, told = '', undo;
  // The built-in play it was started from ('' for none), and whether the side with more receivers is the right one.
  var begun = '', right = false;

  function routesFor(m) { return Object.keys(m.center ? flag.CENTER : m.d <= -3 ? flag.BACK : flag.SHAPES); }
  function refit(m) {
    // A route from the menu follows the player; one drawn by hand moves along with him.
    if (m.route === 'drawn') return;
    var ok = routesFor(m);
    if (ok.indexOf(m.route) < 0) { m.route = ok[0]; m.flip = false; }
    m.path = flag.preset(m.route, [m.x, m.d], m.center, m.flip);
  }
  function man(center, x, d, route, read) { var m = { center: center, x: x, d: d, route: route, label: '', flip: false, path: [], read: read }; refit(m); return m; }
  function onField(x) { return Math.max(-EDGE, Math.min(EDGE, x)); }
  // Puts a player somewhere else with his route. On the other side of the ball a drawn route is turned around.
  function goTo(m, x, d) {
    if (m.route === 'drawn') { var way = (m.x < 0) !== (x < 0) ? -1 : 1, from = m.x; m.path = m.path.map(function (p) { return [Math.round(onField(x + (p[0] - from) * way) * 10) / 10, p[1]]; }); }
    m.x = x; m.d = d; refit(m);
  }
  // "Trips Right" is the same formation the other way round. Everybody keeps his route.
  // A built-in play that has its own routes for three receivers on one side (Four Verticals) changes to them, and back
  // again; a route the player has already changed stays.
  function lineUp(look, way) {
    var a = flag.FORMATIONS[look].align, s = way ? -1 : 1, c = flag.CONCEPTS[begun], turned = right !== Boolean(way);
    right = Boolean(way);
    if (c && c.trips) {
      var three = /^(trips|bunch|empty)$/.test(look), from = three ? c.routes : c.trips, to = three ? c.trips : c.routes;
      flag.IDS.forEach(function (id, i) { if (men[i].route === from[id]) { men[i].route = to[id]; refit(men[i]); } });
    }
    var who = men.filter(function (m) { return !m.center; }), slots = RECV.map(function (id) { return [a[id][0] * s, a[id][1]]; });
    if (!c) {
      // A play of his own: from left to right, and the back stays the back (or the man nearest to the ball becomes it).
      var deep = slots.filter(function (q) { return q[1] <= -3; })[0], back = deep && (who.filter(function (m) { return m.d <= -3; })[0] || who.slice().sort(function (m, n) { return Math.abs(m.x) - Math.abs(n.x); })[0]);
      who.sort(function (m, n) { return (m === back) - (n === back) || m.x - n.x; });
      slots.sort(function (p, q) { return (p === deep) - (q === deep) || p[0] - q[0]; });
    }
    who.forEach(function (m, i) { goTo(m, slots[i][0], slots[i][1]); });
    // The center's route goes to the other side with the rest of a built-in play.
    if (c && turned) men.forEach(function (m) { if (m.center) turnRoute(m); });
  }
  function turnRoute(m) {
    if (m.route === 'drawn') { m.path = m.path.map(function (p) { return [Math.round(onField(2 * m.x - p[0]) * 10) / 10, p[1]]; }); if (known(m.label)) m.label = which(m); } else { m.flip = !m.flip; refit(m); }
  }
  // Everybody lined up, nobody with a route yet. A name that is typed in belongs to the play that is being made; the name
  // of a saved play stays with that one.
  function anew() { if (editing >= 0) $('flagName').value = ''; setOpen(''); mode = 'draw'; told = ''; }
  function blank(look) {
    var v = (look || (flag.seven ? 'doubles' : 'spread')).split('-'), a = flag.FORMATIONS[v[0]].align;
    anew(); right = v[1] === 'right'; begun = '';
    men = flag.IDS.map(function (id, i) { return id === 'C' ? man(true, 0, -0.3, 'drawn', i) : man(false, a[id][0] * (right ? -1 : 1), a[id][1], 'drawn', i); });
    $('flagFormation').value = v.join('-'); chosen = 0;
  }
  // A built-in play as the starting point.
  function builtIn(name) {
    var c = flag.CONCEPTS[name], a = flag.FORMATIONS[c.look].align;
    return flag.IDS.map(function (id) {
      var m = man(id === 'C', id === 'C' ? 0 : a[id][0] * (right ? -1 : 1), id === 'C' ? -0.3 : a[id][1], c.routes[id], c.order.indexOf(id));
      if (m.center && right) { m.flip = true; refit(m); }
      return m;
    });
  }
  function fromBuiltIn(name) {
    anew(); men = builtIn(name); begun = name;
    $('flagFormation').value = flag.CONCEPTS[name].look + (right ? '-right' : ''); chosen = first();
  }
  function inOrder() { return men.map(function (m, i) { return i; }).sort(function (a, b) { return men[a].read - men[b].read; }); }
  function first() { return inOrder()[0]; }
  function flipPlay() {
    men.forEach(function (m) {
      if (m.route === 'drawn') m.path = m.path.map(function (p) { return [-p[0], p[1]]; });
      else if (m.center || !m.x) m.flip = !m.flip;
      m.x = m.center ? 0 : -m.x; refit(m);
    });
    right = !right;
    var v = $('flagFormation').value; if (v) $('flagFormation').value = /-right$/.test(v) ? v.slice(0, -6) : v + '-right';
    told = ''; changed();
  }

  // ---------------------------------------------------------------- The field
  function px(x) { return X0 + x * SX; }
  function py(d) { return LOS - d * PY; }
  function spot(m) { return [px(m.x), py(m.d)]; }
  function onScreen(m) { return [spot(m)].concat(m.path.map(function (p) { return [px(onField(p[0])), py(p[1])]; })); }
  function yards(p) { return [onField((p[0] - X0) / SX), Math.max(-6, Math.min(TOP, (LOS - p[1]) / PY))]; }
  function draw() {
    var t = Draw.pen(canvas, HIGH), g = t.g, u = t.u, left = px(-flag.RULES.width / 2), side = px(flag.RULES.width / 2), reading = mode === 'read';
    Draw.grass(g, u, { high: HIGH, line: LOS, deep: PY, left: left, right: side, hashes: flag.seven ? [px(-3), px(3)] : [], goal: 99 });
    if (flag.seven) Draw.other(g, u, [px(0), py(-0.3)], 10, '#64748B', 'C');
    else { g.strokeStyle = 'rgba(248,113,113,.7)'; g.lineWidth = 1.2 * u; g.setLineDash([4 * u, 6 * u]); g.beginPath(); g.moveTo(left, py(7)); g.lineTo(side, py(7)); g.stroke(); g.setLineDash([]); }
    Draw.other(g, u, [px(0), py(-5)], 11, '#F59E0B', 'QB', '#0A1628');
    var order = men.map(function (m, i) { return i; }).filter(function (i) { return i !== chosen; }).concat([chosen]);
    order.forEach(function (i) { if (!stroke || stroke.i !== i) Draw.route(g, u, onScreen(men[i]), COLOUR[i], i === chosen && !reading, i === chosen && mode === 'draw'); });
    if (stroke) Draw.live(g, u, stroke.line, COLOUR[stroke.i], Math.max(0, Math.round((LOS - stroke.line[stroke.line.length - 1][1]) / PY)));
    else if (empty()) { var s = spot(men[chosen]), way = men[chosen].x < 0 ? 1 : -1; Draw.hint(g, u, [s, [s[0], py(9)], [s[0] + way * 7 * SX, py(9)]], pulse); }
    order.forEach(function (i) { g.globalAlpha = reading && tapped.indexOf(i) < 0 ? 0.55 : 1; Draw.man(g, u, spot(men[i]), COLOUR[i], String(men[i].read + 1), reading ? tapped.indexOf(i) >= 0 : i === chosen); g.globalAlpha = 1; });
  }
  // An empty play shows how it works: a fingertip pulls a route out of the first player, until somebody draws.
  var pulse = 1, beat = 0;
  function empty() { return mode === 'draw' && !stroke && !men.some(function (m) { return m.path.length; }); }
  function teach() {
    clearInterval(beat); pulse = 1;
    if (!empty() || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var from = Date.now();
    beat = setInterval(function () { if (!canvas.offsetParent) { from = Date.now(); return; } if (!empty() || Date.now() - from > 16000) { clearInterval(beat); pulse = 1; draw(); return; } pulse = ((Date.now() - from) % 2700) / 2700; draw(); }, 40);
  }

  // ---------------------------------------------------------------- The pictures: built-in plays, the players in read order, routes
  function nameOf(m) { return !m.path.length ? '' : m.route === 'drawn' ? m.label || 'Route' : NAMES[m.route]; }
  function concepts() {
    var box = $('flagConcepts'), key = flag.kind + right;
    if (box.dataset.key !== key) {
      var at = (box.dataset.key || '').indexOf(flag.kind) ? 0 : box.scrollLeft;
      box.dataset.key = key;
      box.innerHTML = Draw.BLANK
        + Object.keys(flag.CONCEPTS).map(function (n) { return '<button type="button" class="tile play" data-start="' + n + '">' + Draw.card(builtIn(n).map(function (m, i) { return { at: [m.x, m.d], path: m.path.map(function (p) { return [onField(p[0]), p[1]]; }), colour: COLOUR[i] }; }), flag.RULES.width) + '<span>' + n + '</span></button>'; }).join('');
      box.scrollLeft = at;
    }
    box.querySelectorAll('.tile').forEach(function (b) { var on = Boolean(begun) && b.dataset.start === begun; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  }
  function routes() {
    var m = men[chosen], box = $('flagRoutes'), list = routesFor(m), key = flag.kind + (m.center ? 'center' : (m.d <= -3 ? 'back' : 'wide') + (m.x < 0));
    if (box.dataset.key !== key) {
      box.dataset.key = key;
      box.innerHTML = list.map(function (r) { return '<button type="button" class="tile" data-route="' + r + '">' + Draw.icon(flag.preset(r, [m.x, m.d], m.center, false).map(function (p) { return [p[0] - m.x, p[1] - m.d]; })) + '<span>' + NAMES[r] + '</span></button>'; }).join('');
    }
    var now = nameOf(m);
    box.querySelectorAll('.tile').forEach(function (b) { var on = NAMES[b.dataset.route] === now; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
    box.style.setProperty('--c', COLOUR[chosen]);
  }
  function tip() { $('flagTip').textContent = mode === 'move' ? 'Drag a player to move him. Behind the line works too: a bunch, a stack or two backs.' : mode === 'read' ? 'Tap the players in the order you read them.' : told || 'Start on a player and draw his route. Or tap him, then tap a route.'; }
  function people() { Draw.people($('flagMen'), inOrder().map(function (i) { return { man: i, on: i === chosen, colour: COLOUR[i], number: men[i].read + 1, name: nameOf(men[i]) }; })); }
  function refresh() {
    ['draw', 'move', 'read'].forEach(function (k) { var b = $('flagMode-' + k); b.classList.toggle('on', mode === k); b.setAttribute('aria-pressed', mode === k); });
    tip(); people();
    var m = men[chosen], own = m.route === 'drawn' && m.path.length > 0;
    $('flagTurn').disabled = !m.path.length; $('flagRouteName').classList.toggle('hidden', !own);
    if (document.activeElement !== $('flagRouteName')) $('flagRouteName').value = own ? m.label : '';
    $('flagSave').textContent = editing >= 0 ? 'Save changes' : 'Save ' + flag.kind + ' play';
    $('flagName').placeholder = freeName();
    concepts(); routes(); draw();
  }
  function note() { if (undo && undo.note(tap)) quiet(); tap = 0; }
  function changed() { held = null; refresh(); note(); teach(); }
  function freeName() { return Draw.freeName(begun, flag.myPlays()); }
  function setMode(m) { mode = m; tapped = []; told = ''; refresh(); teach(); }

  // ---------------------------------------------------------------- What the player can do
  // A drawn route gets the name of the route it is, or none. Its old name would be wrong now: the drills stop a
  // receiver on a hitch or a curl, and let him run on every other route.
  function which(m) { return Draw.name(m.path, { x: m.x, d: m.d, center: m.center, back: !m.center && m.d <= -3, style: flag.kind, wide: !men.some(function (o) { return o !== m && !o.center && o.d > -3 && o.x * m.x > 0 && Math.abs(o.x) > Math.abs(m.x) + 0.1; }) }).replace(/ (Left|Right)$/, ''); }
  // A name somebody typed stays.
  function known(label) { return !label || Object.keys(NAMES).some(function (k) { return NAMES[k] === label; }) || /^(Fade|Sail|Sluggo|Out and Up|Post-Corner|Corner-Post)$/.test(label); }
  function own(m) { if (m.route !== 'drawn') { m.label = NAMES[m.route] || ''; m.route = 'drawn'; m.flip = false; m.path = m.path.map(function (p) { return p.slice(); }); } }
  function drawn(i, line, size) {
    var path = Draw.clean(line, size, yards, flag.seven ? 1 : 0.5), m = men[i];
    if (path) { m.route = 'drawn'; m.flip = false; m.path = path.map(function (p) { return [onField(p[0]), p[1]]; }); m.label = which(m); told = Draw.says(nameOf(m), m.path); }
    changed();
  }
  function pull(k, p) {
    // Always from the route as it was when the finger came down, so nothing adds up on the way.
    if (!held) held = JSON.stringify(men[chosen]);
    var m = men[chosen] = JSON.parse(held), q = yards(p); own(m); if (!m.path[k]) return;
    m.path[k] = [onField(m.x + half(q[0] - m.x)), half(q[1])];
    // When it is no clear route any more, the old name stays, unless the drills would stop him because of it.
    if (known(m.label)) { var name = which(m); if (name || /hitch|curl|sit|stick|whip|snag|comeback|check/i.test(m.label)) m.label = name; }
    told = Draw.says(nameOf(m), m.path); draw();
  }
  function half(v) { return Math.round(v * 2) / 2; }
  function move(i, p) {
    if (men[i].center) return;
    if (!held) held = JSON.stringify(men[i]);
    // Close to straight behind a teammate he stands exactly behind him.
    var x = onField(half((p[0] - X0) / SX)), same = men.filter(function (m, j) { return j !== i && !m.center && Math.abs(m.x - x) < 0.6; }).sort(function (a, b) { return Math.abs(a.x - x) - Math.abs(b.x - x); })[0];
    moved = true; put(i, same ? same.x : x, Math.max(-6, Math.min(-0.5, half((LOS - p[1]) / PY)))); draw();
  }
  // Always from where he stood when the finger came down: a route that is pushed against the sideline comes back whole.
  function put(i, x, d) {
    var m = men[i] = JSON.parse(held), dx = x - m.x, dd = d - m.d;
    m.x = x; m.d = d; $('flagFormation').value = '';
    if (m.route === 'drawn') m.path = m.path.map(function (q) { return [Math.round(onField(q[0] + dx) * 10) / 10, Math.round((q[1] + dd) * 10) / 10]; }); else refit(m);
  }
  // Let go on top of a teammate, the center or the quarterback, he takes the nearest free spot.
  function settle(i) {
    var others = men.filter(function (m, j) { return j !== i; }).map(function (m) { return [m.x, m.d]; }).concat([[0, -5]], flag.seven ? [[0, -0.3]] : []);
    var q = Draw.free([men[i].x, men[i].d], others, flag.seven ? 2 : 1.5, function (q) { return Math.abs(q[0]) <= EDGE && q[1] >= -6 && q[1] <= -0.5 && Math.abs(q[0]) >= 1; });
    put(i, q[0], q[1]);
  }
  function choose(i) {
    if (mode === 'read') {
      if (tapped.indexOf(i) >= 0) return;
      tap = tapped.push(i); tapped.concat(inOrder().filter(function (j) { return tapped.indexOf(j) < 0; })).forEach(function (j, k) { men[j].read = k; });
      if (tapped.length >= men.length) { mode = 'draw'; tapped = []; told = 'The read order is set.'; }
    } else { if (i !== chosen) told = ''; chosen = i; }
    refresh();
  }
  // Undo: the whole play before every change.
  function snap() { return { men: men, look: $('flagFormation').value, begun: begun, right: right, open: opened, name: $('flagName').value }; }
  function back(s) {
    // The name stays as it is typed, unless this goes back to another play.
    if (s.open !== opened) $('flagName').value = s.name;
    men = s.men; begun = s.begun; right = s.right; setOpen(s.open); $('flagFormation').value = s.look; stroke = held = null; tapped = []; told = ''; quiet();
    if (chosen >= men.length) chosen = 0;
    refresh(); teach();
  }
  undo = Draw.history($('flagUndo'), snap, back);
  Draw.gestures(canvas, { high: HIGH, mode: function () { return mode; }, chosen: function () { return chosen; },
    men: function () { return men.map(spot); }, dots: function () { return onScreen(men[chosen]).slice(1); }, pick: choose,
    stroke: function (i, line) { clearInterval(beat); stroke = { i: i, line: line.map(function (p) { return [Math.max(px(-EDGE), Math.min(px(EDGE), p[0])), Math.max(3, Math.min(HIGH - 10, p[1]))]; }) }; draw(); },
    drawn: function (i, line, size) { stroke = null; drawn(i, line, size); }, pull: pull, move: move,
    done: function () { if (moved) settle(chosen); moved = false; changed(); }, cancel: function () { moved = false; back(undo.last()); } });
  ['draw', 'move', 'read'].forEach(function (m) { $('flagMode-' + m).addEventListener('click', function () { setMode(mode === m && m !== 'draw' ? 'draw' : m); }); });
  $('flagMen').addEventListener('click', function (e) { var b = e.target.closest('[data-man]'); if (b) { choose(Number(b.dataset.man)); note(); } });
  $('flagRoutes').addEventListener('click', function (e) { var b = e.target.closest('[data-route]'); if (!b) return; var m = men[chosen]; m.route = b.dataset.route; m.flip = false; m.label = ''; refit(m); told = ''; changed(); });
  $('flagConcepts').addEventListener('click', function (e) {
    var b = e.target.closest('[data-start]'); if (!b) return;
    if (b.dataset.start) fromBuiltIn(b.dataset.start); else blank($('flagFormation').value);
    say('', true); changed();
    Draw.into(canvas, this);
  });
  // His route the other way.
  $('flagTurn').addEventListener('click', function () { turnRoute(men[chosen]); told = ''; changed(); });
  $('flagName').addEventListener('input', function () { undo.same(); });
  $('flagFlip').addEventListener('click', flipPlay);
  $('flagRouteName').addEventListener('input', function () { var m = men[chosen]; m.label = this.value; told = Draw.says(nameOf(m), m.path); tip(); people(); });
  $('flagRouteName').addEventListener('change', function () { var m = men[chosen]; m.label = this.value.trim(); told = Draw.says(nameOf(m), m.path); changed(); });
  $('flagFormation').addEventListener('change', function () { if (this.value) { var v = this.value.split('-'); lineUp(v[0], v[1] === 'right'); } told = ''; changed(); });
  if (window.ResizeObserver) new ResizeObserver(function () { if (canvas.offsetParent) draw(); }).observe(canvas);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (canvas.offsetParent) draw(); });

  // ---------------------------------------------------------------- Saving
  // The play being changed: as it is stored in My plays ('' for a new one) and its place there (-1). The list can change while
  // a play is open, when plays come in from the account or from another tab, so the play is looked up by what is stored of it.
  // Its old place could be another play by now.
  function stored() { return flag.myPlays().map(function (p) { return JSON.stringify(p); }); }
  function setOpen(text) { editing = text ? stored().indexOf(text) : -1; opened = editing < 0 ? '' : text; }
  function say(text, good) { $('flagStatus').textContent = text; $('flagStatus').style.color = good ? '#86EFAC' : '#FCA5A5'; }
  // What was said about saving is over as soon as the play changes. What the AI said stays: it is a list to work through.
  var said = '';
  function tell(text, good) { say(text, good); said = text; }
  function quiet() { if (said && $('flagStatus').textContent === said) say('', true); said = ''; }
  function stopAt(m, text) { chosen = men.indexOf(m); setMode('draw'); tell(text, false); }
  $('flagSave').addEventListener('click', function () {
    var name = $('flagName').value.trim() || freeName(), i, j;
    var none = inOrder().map(function (k) { return men[k]; }).filter(function (m) { return !m.path.length; })[0];
    if (none) { stopAt(none, (none.center ? 'The center' : 'Receiver ' + (none.read + 1)) + ' has no route yet. Nobody may block in ' + flag.kind + ', so everybody runs one.'); return; }
    for (i = 0; i < men.length - 1; i++) for (j = i + 1; j < men.length; j++) if (Math.hypot(men[i].x - men[j].x, men[i].d - men[j].d) < 0.9) { stopAt(men[i], 'Two players stand on the same spot. Move one of them.'); return; }
    var off = men.filter(function (m) { return !m.center && Math.abs(m.x) < 1 && m.d < -4 && m.d > -6; })[0];
    if (off) { stopAt(off, 'A receiver stands where the quarterback is. Move him to one side.'); return; }
    var over = flag.seven && men.filter(function (m) { return Math.abs(m.x) < 1 && m.d > -2; })[0];
    if (over) { stopAt(over, 'A receiver stands where the center is. Move him to one side.'); return; }
    var play = { name: name, players: men.slice().sort(function (a, b) { return a.read - b.read; }).map(function (m) { return { center: m.center, x: m.x, d: m.d, route: m.route, label: m.label, flip: m.flip, path: m.path }; }) };
    setOpen(opened);
    var plays = flag.myPlays(), at = editing < 0 ? plays.length : editing;
    plays[at] = play;
    try { flag.saveMyPlays(plays); flag.setMineActive(true); } catch (error) { tell(window.qbApp?'Could not save the play. The storage on this device may be full.':'Could not save the play. Browser storage may be full or blocked.', false); return; }
    // It stays open: another change and "Save changes" goes to the same play.
    setOpen(stored()[at]); $('flagName').value = name; refresh(); undo.start(); list();
    tell('Saved ' + name + '. Choose the ' + flag.kind + ' style in a drill to run it.', true);
  });
  $('flagNew').addEventListener('click', function () { right = false; $('flagName').value = ''; blank(); say('', true); changed(); });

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
      setOpen(stored()[Number(b.dataset.edit)]); begun = ''; mode = 'draw'; told = '';
      men = p.players.map(function (m, i) { return { center: m.center, x: m.x, d: m.d, route: m.route, label: m.label, flip: m.flip, path: m.path, read: i }; }).sort(function (a, c) { return a.center - c.center || a.x - c.x; });
      chosen = first(); $('flagName').value = p.name; $('flagFormation').value = ''; say('', true);
      window.showTab('build'); refresh(); undo.start(); teach(); return;
    }
    var i = Number(b.dataset.remove);
    if (!plays[i] || !confirm('Delete "' + plays[i].name + '"?')) return;
    plays.splice(i, 1); flag.saveMyPlays(plays); if (!plays.length) flag.setMineActive(false);
    // If it is the one in the builder, that starts afresh. Any other one that is open there stays.
    var gone = editing === i; if (gone) { $('flagName').value = ''; right = false; blank(); }
    setOpen(opened); refresh(); if (gone) undo.start(); teach(); list();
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
    recv.forEach(function (m) { if (m.extra) added.push('receiver ' + (m.read + 1)); });
    var empty = men.filter(function (m) { return !m.path.length; }), drawn = men.filter(function (m) { return m.route === 'drawn' && m.path.length; });
    // By the numbers on the field: the read order.
    var who = function (m) { return m.center ? 'the center' : 'receiver ' + (m.read + 1); };
    if (added.length) notes.push('No route was found for ' + added.join(', ').replace(/, ([^,]*)$/, ' and $1') +', so a short one was added.');
    if (empty.length) notes.push('Draw a route for ' + empty.map(who).join(' and ') + ': it could not be read.');
    if (drawn.length) notes.push('Drawn from the page: ' + drawn.map(who).join(', ') + '.');
    if (!men.some(function (m) { return m.asked; })) notes.push('The page shows no read order, so set it yourself.');
    setOpen(''); begun = ''; mode = 'draw'; told = ''; chosen = first();
    $('flagName').value = String(play.name || '').slice(0, 40); $('flagFormation').value = '';
    $('flagPicker').classList.toggle('hidden', aiPlays.length < 2);
    $('flagPickerTitle').textContent = 'AI found ' + aiPlays.length + ' plays on page ' + aiPage + '. Pick one to load:';
    $('flagPickerList').innerHTML = aiPlays.map(function (p, i) { return '<button type="button" class="chip' + (i === k ? ' on' : '') + '" data-flagai="' + i + '">' + escapeText(p.name || 'Play ' + (i + 1)) + '</button>'; }).join('');
    refresh(); undo.start(); teach();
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
      kept[flag.kind] = { men: men, chosen: chosen, open: opened, name: $('flagName').value, look: $('flagFormation').value, begun: begun, right: right };
      flag = flag.of(kind); measure(); menus(); say('', true);
      $('flagPicker').classList.add('hidden');
      var was = kept[kind];
      mode = 'draw'; told = ''; tapped = [];
      if (was) { men = was.men; chosen = was.chosen; setOpen(was.open); begun = was.begun; right = was.right; $('flagName').value = was.name; $('flagFormation').value = was.look; } else { setOpen(''); $('flagName').value = ''; right = false; blank(); }
      undo.start();
    }
    document.querySelectorAll('[data-kind]').forEach(function (el) { el.textContent = kind; });
    $('flagHint').textContent = flag.seven ? 'Five receivers. One of them can stand beside the quarterback as the running back. The center only snaps the ball, and nobody may block.' : 'The center snaps the ball, then runs a route too. Nobody may block.';
    $('flagGroup').setAttribute('aria-label', 'Which ' + kind + ' plays the drills use');
  }
  function counts() { if (small) $('teamCount').textContent = flag.myPlays().length; }
  function show(next) {
    small = next !== '11v11';
    if (small) use(next);
    document.querySelectorAll('[data-pbstyle]').forEach(function (b) { b.classList.toggle('on', b.dataset.pbstyle === next); b.setAttribute('aria-pressed', b.dataset.pbstyle === next ? 'true' : 'false'); });
    document.querySelectorAll('[data-for]').forEach(function (el) { el.classList.toggle('hidden', el.dataset.for.split(' ').indexOf(next) < 0); });
    if (small) { setOpen(opened); refresh(); teach(); list(); } else { window.update(); window.drawPreview(); }
  }
  document.querySelectorAll('[data-pbstyle]').forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.pbstyle); }); });
  // The 11v11 code refreshes the number on the My plays tab; in 5v5 and 7v7 it counts the plays of that style.
  var baseUpdate = window.update;
  window.update = function () { baseUpdate.apply(this, arguments); counts(); };
  // AI convert (playbook.html) reads the page as the style that is open, and opens the plays in its builder.
  window.pbStyle = function () { return small ? flag.kind : '11v11'; };
  window.pbShowStyle = show;

  function menus() {
  $('flagFormation').innerHTML = (flag.seven ? [['', 'My own spots'], ['doubles', 'Doubles, back left'], ['doubles-right', 'Doubles, back right'], ['trips', 'Trips Left'], ['trips-right', 'Trips Right'], ['bunch', 'Bunch Left'], ['bunch-right', 'Bunch Right'], ['stack', 'Stack Left'], ['stack-right', 'Stack Right'], ['empty', 'Empty Left'], ['empty-right', 'Empty Right']] : [['', 'My own spots'], ['spread', 'Spread'], ['spread-right', 'Spread, two right'], ['trips', 'Trips Left'], ['trips-right', 'Trips Right'], ['bunch', 'Bunch Left'], ['bunch-right', 'Bunch Right'], ['stack', 'Stack Left'], ['stack-right', 'Stack Right'], ['back', 'Single Back Left'], ['back-right', 'Single Back Right']]).map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join('');
  }
  menus(); blank(); undo.start();
  // Start with the style the drills use.
  show(flag.style);
})();
