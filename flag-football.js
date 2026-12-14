/* QB Sense VR: 5v5 flag football, shared by Read & Throw, Red-Zone Decisions, Two-Minute Drill and Game
   Situations. Load it before the drill's own script. It holds the game style (11v11 or 5v5), the flag rules
   the drills use, and the 5v5 plays and defenses, in yards, for both the 2D diagrams and the 3D view.

   Rules used here (common to the NFL FLAG, USA Football and IFAF-style 5v5 rulebooks unless noted):
   - field 50 yards long and 25 wide, plus two 10-yard end zones; no kicking, so no punts and no field goals;
   - a drive starts on your own 5. Four downs to cross midfield, then four downs to score;
   - the last 5 yards before the goal line are a no-run zone: pass plays only. The ball is always spotted in
     the middle of the field;
   - everybody is eligible, the center included. The quarterback may not run past the line;
   - a 7-second pass clock: if it runs out, the play is dead, the down is lost and the ball comes back to the
     same spot;
   - a rusher starts at least 7 yards off the line. Anybody closer may not rush;
   - no blocking and no tackling: a pulled flag ends the run;
   - touchdown 6, try 1 point from the 5 or 2 points from the 10 (12 in some leagues), safety 2. */
(function () {
  'use strict';

  // ---------------------------------------------------------------- Style
  var KEY = 'qbsense_style', params = new URLSearchParams(location.search);
  function chosenStyle() {
    var asked = params.get('style');
    if (asked === '5v5' || asked === '11v11') return asked;
    // A 3D view inside a drill, a saved replay and a play asked for by name are 11v11 unless the address says so.
    if (params.has('drive') || params.has('replay') || params.has('concept') || params.has('coverage')) return '11v11';
    try { return localStorage.getItem(KEY) === '5v5' ? '5v5' : '11v11'; } catch (e) { return '11v11'; }
  }
  var style = chosenStyle(), on = style === '5v5';
  function urlFor(next) {
    var p = new URLSearchParams(location.search);
    p.set('style', next);
    // The play menus differ between the styles.
    p.delete('concept'); p.delete('coverage'); p.delete('from');
    return location.pathname + '?' + p.toString() + location.hash;
  }
  // The style is fixed while a page is open, so changing it loads the page again.
  function setStyle(next) {
    if (next !== '5v5' && next !== '11v11') return;
    try { localStorage.setItem(KEY, next); } catch (e) { /* private window: the address still carries it */ }
    if (next === style) return;
    // The free-session counter (plan-gate.js) sees this as the same visit.
    try { sessionStorage.setItem('qbsense_style_switch', location.pathname); } catch (e) { /* counts as a new visit */ }
    location.replace(urlFor(next));
  }
  function bindSelect(select) {
    if (!select) return;
    select.value = style;
    select.addEventListener('change', function () { setStyle(select.value); });
    // A page brought back by the browser's Back button can show the other choice: put it right.
    window.addEventListener('pageshow', function () { select.value = style; });
  }

  // ---------------------------------------------------------------- Rules
  var RULES = { length: 50, width: 25, endZone: 10, start: 45, midfield: 25, noRun: 5, passClock: 7, rushFrom: 7,
    touchdown: 6, safety: 2, sackLoss: 5, timeouts: 2, spikeInside: 120 };
  // "d" is yards to the goal line the offense attacks.
  function spot(d) { return d >= 50 ? 'own goal line' : d > 25 ? 'own ' + (50 - d) : d === 25 ? 'midfield' : d > 0 ? 'opp ' + d : 'goal'; }
  // Yards to the next first down: midfield, and past it the goal line.
  function toGo(ball) { return ball > 25 ? ball - 25 : ball; }
  function toGoText(ball, left) { return left >= ball ? 'Goal' : String(left); }

  // ---------------------------------------------------------------- Plays
  // Route shapes: [in, depth] in yards from the receiver's spot, "in" toward the middle of the field.
  var SHAPES = {
    slant: [[0, 2], [11, 13]],
    flat: [[-1.5, 0.8], [-4.5, 2], [-8, 2.5]],
    hitch: [[0, 5], [0, 5.6], [0.4, 4.8]],
    stick: [[0, 4.5], [-0.9, 4.6], [-1.4, 4.3]],
    out: [[0, 6], [-7, 5.8]],
    'in': [[0, 5], [10, 5.2]],
    dig: [[0, 9], [14, 9.4]],
    curl: [[0, 9], [1, 7.6]],
    post: [[0, 8], [4, 14], [8, 26]],
    corner: [[0, 7], [-4, 12], [-6, 16.5]],
    go: [[-0.3, 6], [-0.6, 30]],
    seam: [[0.2, 6], [0.4, 28]],
    drag: [[1, 1.6], [6, 2.6], [17, 3.2]],
    cross: [[0, 3], [6, 7], [15, 10]],
    snag: [[0, 3.2], [1.8, 5], [1.8, 4.6]],
    whip: [[1.5, 2.6], [2.4, 3.4], [-3, 3.8]],
    comeback: [[0, 10], [-1.8, 8]]
  };
  // The center snaps the ball and then runs a route. His shapes are [weak, depth]: "weak" is away from the
  // side with more receivers.
  var CENTER = {
    sit: [[0.3, 5], [0.4, 4.5]],
    curl: [[0, 8], [0.4, 6.8]],
    seam: [[0.3, 6], [0.8, 28]],
    flat: [[1.5, 0.8], [5, 2.2], [9, 2.8]],
    out: [[0.2, 5.5], [7.5, 5.4]],
    corner: [[0.6, 6.5], [5, 11.5], [8, 16]],
    drag: [[1.5, 1.8], [6, 2.8], [11, 3.4]],
    checkdown: [[0, 2], [0.3, 2.6], [0.4, 2.2]]
  };
  // A receiver who lines up beside the quarterback: [toward his side, depth from the line].
  var BACK = {
    angle: [[2.2, -2.6], [2.6, -0.5], [0, 3.5], [-4, 7]],
    swing: [[2, -5], [5.5, -3.6], [8.5, -1], [9.5, 1]],
    wheel: [[3, -4.4], [7, -2], [8.8, 2], [9.2, 28]]
  };
  // Formations, with the strong side on the left: X widest, Y inside him, Z on the other side (or the third
  // man in trips and bunch), C the center.
  var FORMATIONS = {
    spread: { name: 'Spread', align: { X: [-10, -0.5], Y: [-5.5, -1], Z: [9.5, -0.5] } },
    trips: { name: 'Trips', align: { X: [-10.5, -0.5], Y: [-7, -1], Z: [-3.6, -1] } },
    bunch: { name: 'Bunch', align: { X: [-7.6, -1.6], Y: [-6, -0.5], Z: [-4.4, -1.6] } },
    stack: { name: 'Stack', align: { X: [-7.5, -0.5], Y: [-7.5, -2.2], Z: [8.5, -0.5] } },
    back: { name: 'Single Back', align: { X: [-9.5, -0.5], Y: [-1.8, -5], Z: [9.5, -0.5] } }
  };
  // Each concept: its formation, every route, the order the quarterback reads it in, and what to look for.
  var CONCEPTS = {
    Slants: { look: 'spread', routes: { X: 'slant', Y: 'flat', Z: 'slant', C: 'sit' }, order: ['X', 'Y', 'Z', 'C'],
      note: 'Slant behind the flat: if the underneath defender chases Y to the sideline, X is open behind him.' },
    Smash: { look: 'spread', routes: { X: 'hitch', Y: 'corner', Z: 'slant', C: 'sit' }, order: ['Y', 'X', 'Z', 'C'],
      note: 'High and low on the corner: if he sits on the hitch, throw the corner behind him.' },
    Flood: { look: 'trips', routes: { X: 'go', Y: 'out', Z: 'flat', C: 'drag' }, order: ['Y', 'Z', 'X', 'C'],
      note: 'Three levels to one sideline: deep, medium and flat. The defense rarely has three men there.' },
    Snag: { look: 'trips', routes: { X: 'snag', Y: 'corner', Z: 'flat', C: 'drag' }, order: ['Y', 'X', 'Z', 'C'],
      note: 'A triangle: corner behind, snag in the window, flat in front. Throw off the flat defender.' },
    Stick: { look: 'trips', routes: { X: 'go', Y: 'stick', Z: 'flat', C: 'sit' }, order: ['Y', 'Z', 'C', 'X'],
      note: 'Quick game: Y settles at 5, Z goes to the flat, the center sits in the middle.' },
    Mesh: { look: 'spread', routes: { X: 'drag', Y: 'corner', Z: 'drag', C: 'sit' }, order: ['Y', 'X', 'Z', 'C'],
      note: 'Two drags cross in front of the center. In man coverage the traffic frees one of them.' },
    Levels: { look: 'spread', routes: { X: 'dig', Y: 'in', Z: 'go', C: 'flat' }, order: ['Y', 'X', 'C', 'Z'],
      note: 'Two routes break in on top of each other, at 5 and at 9. Throw the one the middle defender leaves.' },
    'Four Verticals': { look: 'spread', routes: { X: 'go', Y: 'seam', Z: 'go', C: 'seam' }, order: ['Y', 'C', 'X', 'Z'],
      note: 'Everybody goes deep. Find the safety, then throw the seam he does not take.' },
    'Curl-Flat': { look: 'spread', routes: { X: 'curl', Y: 'flat', Z: 'curl', C: 'sit' }, order: ['X', 'Y', 'Z', 'C'],
      note: 'High and low on the underneath defender: if he widens with the flat, throw the curl.' },
    Drive: { look: 'spread', routes: { X: 'drag', Y: 'dig', Z: 'post', C: 'flat' }, order: ['X', 'Y', 'Z', 'C'],
      note: 'The drag runs under the dig. If the middle defender jumps the drag, the dig is behind him.' },
    'Post-Out': { look: 'spread', routes: { X: 'post', Y: 'drag', Z: 'comeback', C: 'out' }, order: ['X', 'C', 'Z', 'Y'],
      note: 'The post pulls the deep defender, and the center breaks out into the space underneath.' },
    'Center Corner': { look: 'spread', routes: { X: 'dig', Y: 'hitch', Z: 'slant', C: 'corner' }, order: ['C', 'Z', 'Y', 'X'],
      note: 'The slant pulls the corner inside, and the center runs the corner route behind him.' },
    'Bunch Rub': { look: 'bunch', routes: { X: 'whip', Y: 'corner', Z: 'flat', C: 'drag' }, order: ['Z', 'Y', 'X', 'C'],
      note: 'The releases cross, so man defenders run into traffic. No blocking: the routes have to be real.' },
    'Stack Switch': { look: 'stack', routes: { X: 'post', Y: 'out', Z: 'slant', C: 'checkdown' }, order: ['Y', 'X', 'Z', 'C'],
      note: 'X and Y start from the same spot and split, so the defense has to sort them out late.' },
    Angle: { look: 'back', routes: { X: 'go', Y: 'angle', Z: 'curl', C: 'out' }, order: ['Y', 'C', 'Z', 'X'],
      note: 'Y starts beside you, shows the flat, then breaks back across the middle.' }
  };

  // ---------------------------------------------------------------- Defenses
  function man(target, delay, inside) { return { type: 'man', target: target, delay: delay === undefined ? 0.36 : delay, speed: 7.05, inside: inside === undefined ? 1 : inside }; }
  function deep(x, d, half) { return { type: 'zone', x: x, d: d, speed: 6.6, delay: 0.12, deep: true, half: half || 5, reach: 7 }; }
  function under(x, d, half) { return { type: 'zone', x: x, d: d, speed: 5.8, delay: 0.15, deep: false, half: half || 4.5, reach: 4.5 }; }
  function rush(x) { return { type: 'rush', via: [x * 0.5, 1.2] }; }
  // Five defenders: corners CB1 (left) and CB2, safeties S1 and S2, and LB, who is usually the rusher.
  // "spots" lines them up against a formation; "jobs" is what each one does after the snap. The strong side
  // is on the left, as in the formations.
  var COVERAGES = {
    'Cover 0': { rushers: 1, note: 'Cover 0: one rusher and everybody else in man, with nobody deep. Win quickly with a rub or a crosser, or throw over the top.',
      spots: function (a) { return { CB1: over(a, 'X', 3), CB2: over(a, 'Z', 3), S1: over(a, 'Y', 3.5), S2: [1.2, 4.5], LB: [2.6, 7.2] }; },
      jobs: function () { return { CB1: man('X'), CB2: man('Z'), S1: man('Y'), S2: man('C', 0.36, 0.6), LB: rush(2.6) }; } },
    'Cover 1': { rushers: 1, free: ['C'], note: 'Cover 1: man on the three receivers, one safety deep and one rusher. Nobody has the center, so he is the outlet.',
      spots: function (a) { return { CB1: over(a, 'X', 4), CB2: over(a, 'Z', 4), S1: over(a, 'Y', 4), S2: [0, 11], LB: [2.4, 7.2] }; },
      jobs: function () { return { CB1: man('X'), CB2: man('Z'), S1: man('Y'), S2: deep(0, 12, 8), LB: rush(2.4) }; } },
    'Cover 2': { rushers: 1, note: 'Cover 2: one rusher, two men in the flats and two deep. The short middle and the hole behind the corners are soft.',
      spots: function () { return { CB1: [-8.2, 5], CB2: [8.2, 5], S1: [-5.5, 10.5], S2: [5.5, 10.5], LB: [0.6, 7.4] }; },
      jobs: function () { return { CB1: under(-7.8, 5, 5), CB2: under(7.8, 5, 5), S1: deep(-6, 12, 6.5), S2: deep(6, 12, 6.5), LB: rush(0.6) }; } },
    'Cover 3': { rushers: 0, note: 'Cover 3: nobody rushes, so you have the full 7 seconds. Three deep and two underneath. Take the flats and the short middle.',
      spots: function () { return { CB1: [-8.6, 8], CB2: [8.6, 8], S2: [0, 11.5], S1: [-4, 5], LB: [4, 5] }; },
      jobs: function () { return { CB1: deep(-8.4, 11, 4.5), CB2: deep(8.4, 11, 4.5), S2: deep(0, 12.5, 5), S1: under(-4.6, 5, 5), LB: under(4.6, 5, 5) }; } },
    'Cover 4': { rushers: 1, note: 'Cover 4: one rusher and four across, about 10 yards deep. Everything short is open. Do not force the deep ball.',
      spots: function () { return { CB1: [-9.4, 9], S1: [-3.3, 10], S2: [3.3, 10], CB2: [9.4, 9], LB: [1.6, 7.3] }; },
      jobs: function () { return { CB1: deep(-9, 11, 3.8), S1: deep(-3.2, 11, 3.8), S2: deep(3.2, 11, 3.8), CB2: deep(9, 11, 3.8), LB: rush(1.6) }; } },
    'Double Rush': { rushers: 2, free: ['C', 'Y'], note: 'Double rush: two rushers and only three men in coverage. Get it out fast: somebody is open short.',
      spots: function (a) { return { CB1: over(a, 'X', 4.5), CB2: over(a, 'Z', 4.5), S2: [0, 9.5], S1: [-3, 7.2], LB: [3, 7.2] }; },
      jobs: function () { return { CB1: man('X'), CB2: man('Z'), S2: deep(0, 10, 8), S1: rush(-3), LB: rush(3) }; } }
  };
  // Over a receiver, a step inside him.
  function over(align, id, depth) { var x = align[id][0]; return [x - (x < 0 ? -1 : 1) * 0.8, depth]; }
  // The space each 2D route class has against each defense (Q quick, M medium, D deep).
  var PROB = { 'Cover 0': { Q: 0.4, M: 0.4, D: 0.4 }, 'Cover 1': { Q: 0.32, M: 0.32, D: 0.2 }, 'Cover 2': { Q: 0.42, M: 0.45, D: 0.3 },
    'Cover 3': { Q: 0.55, M: 0.38, D: 0.18 }, 'Cover 4': { Q: 0.6, M: 0.38, D: 0.12 }, 'Double Rush': { Q: 0.5, M: 0.42, D: 0.3 } };
  var KIND = { slant: 'Q', flat: 'Q', hitch: 'Q', stick: 'Q', out: 'Q', 'in': 'Q', drag: 'Q', snag: 'Q', whip: 'Q', sit: 'Q', checkdown: 'Q', swing: 'Q', angle: 'Q',
    dig: 'M', curl: 'M', cross: 'M', comeback: 'M', corner: 'D', post: 'D', go: 'D', seam: 'D', wheel: 'D' };
  function openChance(coverage, id, route) {
    var c = COVERAGES[coverage] || COVERAGES['Cover 2'], p = (PROB[coverage] || PROB['Cover 2'])[KIND[route] || 'Q'];
    if (c.free && c.free.indexOf(id) >= 0) p = Math.max(p, 0.7);
    return Math.max(0.05, Math.min(0.85, p));
  }

  // One play against one defense, in yards from the ball: the same numbers feed the 2D diagram and the 3D
  // view. options: side ('left' or 'right', where the strong side is; random without it) and ball (yards to
  // the goal line: near it, routes stop inside the end zone and the defense plays tighter).
  var EDGE = RULES.width / 2 - 1.1;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function build(conceptName, coverageName, options) {
    options = options || {};
    var concept = CONCEPTS[conceptName] || CONCEPTS[conceptName = 'Slants'];
    var cover = COVERAGES[coverageName] || COVERAGES[coverageName = 'Cover 2'];
    var side = options.side === 'left' || options.side === 'right' ? options.side : Math.random() < 0.5 ? 'left' : 'right';
    var s = side === 'right' ? -1 : 1, ball = Number(options.ball) || RULES.start, deepest = ball + 8.5;
    var align = {}, routes = {}, base = FORMATIONS[concept.look].align;
    Object.keys(base).forEach(function (id) { align[id] = base[id].slice(); });
    align.C = [0, -0.3];
    // Near the goal line there is less grass, so the deep break of a route comes earlier.
    var squeeze = function (d) { return d <= 5 ? d : Math.min(d, Math.max(5, deepest)); };
    Object.keys(concept.routes).forEach(function (id) {
      var name = concept.routes[id], x0 = align[id][0], inward = x0 < 0 ? 1 : -1;
      var shape = id === 'C' ? CENTER[name].map(function (p) { return [p[0], p[1]]; })
        : align[id][1] <= -3 ? BACK[name].map(function (p) { return [x0 - inward * p[0], p[1]]; })
          : SHAPES[name].map(function (p) { return [x0 + inward * p[0], p[1]]; });
      routes[id] = shape.map(function (p) { return [clamp(p[0], -EDGE, EDGE) * s, squeeze(p[1])]; });
    });
    // The defense: lined up to the formation, no deeper than the end zone allows.
    var floor = ball + 8, back = cover.spots(align), jobs = cover.jobs(), tight = ball <= 12 ? clamp(0.45 + ball * 0.045, 0.55, 1) : 1;
    Object.keys(back).forEach(function (id) {
      var job = jobs[id], d = back[id][1];
      // Rushers keep their 7 yards, whatever the spot on the field.
      if (job.type !== 'rush') d = Math.min(job.type === 'zone' && job.deep ? Math.max(5.5, d * tight) : d, floor);
      back[id] = [back[id][0] * s, d];
      if (job.type === 'zone') {
        job.x *= s;
        if (job.deep) job.d = Math.min(Math.max(6.5, job.d * tight), floor);
        // With three receivers to one side the defense leans that way.
        if (concept.look === 'trips' || concept.look === 'bunch') { var lean = -(job.deep ? 1.2 : 2) * s; job.x = clamp(job.x + lean, -9.6, 9.6); back[id][0] = clamp(back[id][0] + lean, -10, 10); }
      } else if (job.type === 'rush') job.via = [job.via[0] * s, job.via[1]];
    });
    // Nobody lines up on top of a teammate.
    var ids = Object.keys(back);
    for (var pass = 0; pass < 3; pass++) ids.forEach(function (a, i) {
      ids.slice(i + 1).forEach(function (b) {
        if (Math.hypot(back[a][0] - back[b][0], back[a][1] - back[b][1]) >= 1.4) return;
        var moved = jobs[b].type === 'rush' ? a : b;
        back[moved][1] += jobs[moved].type === 'man' ? 1.3 : 1.6;
      });
    });
    Object.keys(align).forEach(function (id) { align[id] = [align[id][0] * s, align[id][1]]; });
    return { concept: conceptName, coverage: coverageName, formation: concept.look, formationName: FORMATIONS[concept.look].name, side: side, align: align, routes: routes,
      routeNames: Object.assign({}, concept.routes), order: concept.order.slice(), back: back, jobs: jobs, rushers: cover.rushers,
      note: cover.note, read: concept.note, ball: ball };
  }

  // ---------------------------------------------------------------- Play calls by situation
  var QUICK = { Slants: 3, Stick: 3, 'Bunch Rub': 3, Snag: 2.5, Mesh: 2.5, Smash: 2, 'Stack Switch': 2, Angle: 1.5, 'Center Corner': 1.5, other: 0.15 };
  var PLAYS = {
    noRun: QUICK,
    redZone: { Smash: 3, Snag: 3, 'Center Corner': 2.5, Mesh: 2.5, 'Bunch Rub': 2, 'Stack Switch': 2, Slants: 2, Flood: 2, Stick: 1.5, other: 0.6 },
    short: { Stick: 3, Slants: 3, Mesh: 2, 'Curl-Flat': 2, Snag: 2, 'Bunch Rub': 2, Angle: 1.5, other: 0.5 },
    long: { Levels: 2.5, 'Post-Out': 2.5, 'Four Verticals': 2.5, Flood: 2, Drive: 2, 'Center Corner': 2, 'Curl-Flat': 1.5, other: 0.5 },
    hurry: { Flood: 2.5, Smash: 2, 'Four Verticals': 2, 'Post-Out': 2, 'Stack Switch': 1.5, 'Curl-Flat': 1.5, other: 0.6 },
    lastPlay: { 'Four Verticals': 6, 'Post-Out': 2, Flood: 1.5, other: 0.1 }
  };
  var CALLS = {
    noRun: { 'Cover 0': 4, 'Cover 1': 1.5, 'Cover 3': 1.5, 'Cover 2': 1, 'Double Rush': 0.8, other: 0.2 },
    redZone: { 'Cover 0': 2, 'Cover 1': 2, 'Cover 2': 2, 'Cover 3': 1.5, 'Double Rush': 1, other: 0.7 },
    short: { 'Cover 0': 2.5, 'Cover 1': 2, 'Cover 2': 1.5, 'Double Rush': 1.2, other: 0.7 },
    long: { 'Cover 2': 2, 'Cover 3': 2.5, 'Cover 4': 2, 'Cover 1': 1.2, 'Double Rush': 0.8, other: 0.5 },
    hurry: { 'Cover 2': 2, 'Cover 3': 2.5, 'Cover 4': 2, 'Cover 1': 1, other: 0.5 },
    lastPlay: { 'Cover 4': 4, 'Cover 3': 3, other: 0.2 }
  };
  function weighted(names, table) {
    var w = names.map(function (n) { return table[n] === undefined ? (table.other === undefined ? 1 : table.other) : table[n]; });
    var r = Math.random() * w.reduce(function (a, b) { return a + b; }, 0);
    for (var i = 0; i < names.length; i++) if ((r -= w[i]) < 0) return names[i];
    return names[names.length - 1];
  }
  // sit: { ball, down, toGo, clock, deficit (negative = trailing) }, as in play-calls.js.
  function pick(sit) {
    sit = sit || {};
    var ball = Number(sit.ball) || RULES.start, left = Number(sit.toGo) || toGo(ball), clock = sit.clock === undefined ? 600 : Number(sit.clock);
    var late = clock <= 120 && (sit.deficit || 0) <= 0;
    var kind = ball <= RULES.noRun ? 'noRun' : clock <= 8 && ball > 15 ? 'lastPlay' : ball <= 15 ? 'redZone'
      : sit.down >= 3 && left >= 9 ? 'long' : left <= 5 ? 'short' : late ? 'hurry' : null;
    var coverage = weighted(Object.keys(COVERAGES), kind ? CALLS[kind] : { 'Double Rush': 0.5 });
    return { concept: weighted(Object.keys(CONCEPTS), kind ? PLAYS[kind] : {}), coverage: coverage, blitz: Math.max(0, COVERAGES[coverage].rushers - 1) };
  }

  // ---------------------------------------------------------------- 2D diagrams
  // "view" places yards on the canvas: { x0 (the ball, in pixels), sx (pixels a yard across), py (pixels a
  // yard deep) }. "los" is the line of scrimmage on the canvas.
  function play2d(built, view) {
    return { name: built.concept + ' — ' + built.formationName, flag: built, r: built.order.map(function (id) {
      var a = built.align[id], x = view.x0 + a[0] * view.sx, y = -a[1] * view.py, route = built.routeNames[id];
      return { id: id, n: route.charAt(0).toUpperCase() + route.slice(1), x: x, y: y, c: KIND[route] || 'Q', oob: route === 'out' || route === 'comeback',
        p: built.routes[id].map(function (p) { return [view.x0 + p[0] * view.sx - x, -p[1] * view.py - y]; }) };
    }) };
  }
  function dot(g, x, y, fill, text, r) {
    g.fillStyle = fill; g.beginPath(); g.arc(x, y, r || 11, 0, 7); g.fill();
    if (text) { g.fillStyle = '#fff'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText(text, x, y + 4); }
  }
  // The 50-yard field around the ball: side lines, a line every 5 yards, midfield, the no-run zones and the goal.
  function field2d(g, o) {
    var left = o.x0 - RULES.width / 2 * o.sx, right = o.x0 + RULES.width / 2 * o.sx, goal = o.los - o.ball * o.py;
    g.clearRect(0, 0, o.W, o.H);
    g.fillStyle = '#12351f'; g.fillRect(0, 0, o.W, o.H);
    g.fillStyle = '#1a5c2e'; g.fillRect(left, 0, right - left, o.H);
    var band = function (from, to, colour, text) {
      var a = Math.max(0, Math.min(from, to)), b = Math.min(o.H, Math.max(from, to));
      if (b <= a) return;
      g.fillStyle = colour; g.fillRect(left, a, right - left, b - a);
      if (text && b - a >= 16) { g.fillStyle = 'rgba(255,255,255,.42)'; g.font = 'bold 12px sans-serif'; g.textAlign = 'center'; g.fillText(text, o.x0, (a + b) / 2 + 4); }
    };
    band(goal - RULES.endZone * o.py, goal, '#14432a', 'END ZONE');
    band(goal + 50 * o.py, goal + 60 * o.py, '#14432a', 'YOUR END ZONE');
    band(goal, goal + RULES.noRun * o.py, 'rgba(250,204,21,.16)');
    // Behind the end zones there is no field.
    band(-1, goal - RULES.endZone * o.py, '#12351f');
    band(goal + 60 * o.py, o.H + 1, '#12351f');
    for (var n = 0; n <= 50; n += 5) {
      var y = goal + n * o.py;
      if (y < 0 || y > o.H) continue;
      var big = n === 0 || n === 50;
      g.strokeStyle = big ? '#fff' : n === 25 ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.22)'; g.lineWidth = big ? 4 : n === 25 ? 2 : 1;
      g.beginPath(); g.moveTo(left, y); g.lineTo(right, y); g.stroke();
      if (n === 25 || n === 5 || (n % 10 === 0 && !big)) {
        g.fillStyle = 'rgba(255,255,255,.6)'; g.font = 'bold 12px sans-serif'; g.textAlign = 'right';
        g.fillText(n === 25 ? 'Midfield' : n === 5 ? 'No-run zone' : n > 25 ? 'Own ' + (50 - n) : String(n), left - 8, y + 4);
      }
    }
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(left, 0); g.lineTo(left, o.H); g.moveTo(right, 0); g.lineTo(right, o.H); g.stroke();
    if (o.toGo < o.ball) { var f = o.los - o.toGo * o.py; g.strokeStyle = '#FACC15'; g.lineWidth = 3; g.beginPath(); g.moveTo(left, f); g.lineTo(right, f); g.stroke(); }
    g.strokeStyle = '#60A5FA'; g.lineWidth = 3; g.beginPath(); g.moveTo(left, o.los); g.lineTo(right, o.los); g.stroke();
    // Where a rusher has to start.
    g.strokeStyle = 'rgba(248,113,113,.5)'; g.lineWidth = 1; g.setLineDash([3, 5]);
    g.beginPath(); g.moveTo(left, o.los - RULES.rushFrom * o.py); g.lineTo(right, o.los - RULES.rushFrom * o.py); g.stroke(); g.setLineDash([]);
  }
  // Where the five defenders line up, on the canvas.
  function lineup2d(built, view, los) {
    return Object.keys(built.back).map(function (id) { return { id: id, x: view.x0 + built.back[id][0] * view.sx, y: los - built.back[id][1] * view.py }; });
  }
  // The defense after the snap. state (made here, kept by the drill) remembers where everybody is. o:
  // { built, view, los, el (ms since the snap), press (ms until the rush or the pass clock), p (0-1 along the
  // routes), recv (receivers in read order: {id, x, y} on the canvas), covered (one true/false each), qb }.
  // The drill's covered/open draw decides the result, so the picture always matches it.
  function defense2d(state, o) {
    var b = o.built, v = o.view, yx = function (x) { return (x - v.x0) / v.sx; }, yd = function (y) { return (o.los - y) / v.py; };
    if (!state || state.built !== b || o.el < state.last) {
      state = { built: b, last: 0, at: {} };
      Object.keys(b.back).forEach(function (id) { state.at[id] = b.back[id].slice(); });
    }
    var dt = Math.min(0.2, Math.max(0, (o.el - state.last) / 1000)), t = o.el / 1000;
    state.last = o.el;
    var recv = o.recv.map(function (r) { return { id: r.id, x: yx(r.x), d: yd(r.y) }; }), qb = [yx(o.qb.x), yd(o.qb.y)];
    var out = Object.keys(b.back).map(function (id) {
      var job = b.jobs[id], at = state.at[id], aim, speed = 7;
      if (job.type === 'rush') {
        var q = Math.pow(clamp(o.el / o.press, 0, 1), 1.2), from = b.back[id];
        state.at[id] = [from[0] + (qb[0] + (from[0] < 0 ? -0.8 : 0.8) - from[0]) * q, from[1] + (qb[1] + 0.9 - from[1]) * q];
        return { id: id, rush: true, x: state.at[id][0], d: state.at[id][1] };
      }
      if (job.type === 'man') {
        var m = recv.filter(function (r) { return r.id === job.target; })[0];
        aim = m ? [m.x + (m.x < 0 ? 0.8 : -0.8), m.d + (t < 0.6 ? 2 : 0.6)] : at;
      } else {
        var threat = null;
        recv.forEach(function (r) {
          if (Math.abs(r.x - job.x) > job.half || (job.deep ? r.d < job.d - job.reach : Math.abs(r.d - job.d) > job.reach)) return;
          var score = job.deep ? r.d : -Math.hypot(r.x - job.x, r.d - job.d);
          if (!threat || score > threat.score) threat = { r: r, score: score };
        });
        aim = threat ? [threat.r.x + (threat.r.x < 0 ? 0.6 : -0.6), job.deep ? Math.max(threat.r.d + 1.5, Math.min(job.d, threat.r.d + 5)) : threat.r.d - 0.6] : [job.x, job.d];
        speed = job.speed;
      }
      if (t > 0.15) {
        var dx = aim[0] - at[0], dd = aim[1] - at[1], far = Math.hypot(dx, dd), step = speed * dt;
        state.at[id] = far <= step ? aim : [at[0] + dx / far * step, at[1] + dd / far * step];
      }
      return { id: id, x: state.at[id][0], d: state.at[id][1] };
    });
    var cover = out.filter(function (d) { return !d.rush; });
    // A covered receiver has his nearest defender on him; an open one has at least three yards.
    if (!state.close && o.p >= 0.35) {
      state.close = {};
      var used = {};
      recv.forEach(function (r, i) {
        if (!o.covered[i]) return;
        var best = null;
        cover.forEach(function (d) { if (used[d.id]) return; var far = Math.hypot(d.x - r.x, d.d - r.d); if (!best || far < best.far) best = { id: d.id, far: far }; });
        if (best) { state.close[r.id] = best.id; used[best.id] = 1; }
      });
    }
    if (state.close) {
      var w = clamp((o.p - 0.35) / 0.35, 0, 1);
      recv.forEach(function (r) {
        var s = cover.filter(function (d) { return d.id === state.close[r.id]; })[0];
        if (s) { s.x += (r.x + (r.x < 0 ? 0.6 : -0.6) - s.x) * w; s.d += (r.d + 0.5 - s.d) * w; }
      });
    }
    if (o.p >= 0.4) recv.forEach(function (r, i) {
      if (o.covered[i]) return;
      cover.forEach(function (s) {
        var ux = s.x - r.x, ud = s.d - r.d, len = Math.hypot(ux, ud) || 1;
        if (len < 3) { s.x = r.x + (ux || 0.1) / len * 3; s.d = r.d + ud / len * 3; }
      });
    });
    state.shown = out.map(function (d) { return { id: d.id, rush: !!d.rush, x: v.x0 + d.x * v.sx, y: o.los - d.d * v.py }; });
    return state;
  }
  function drawDefense2d(g, state) { state.shown.forEach(function (d) { dot(g, d.x, d.y, d.rush ? '#7F1D1D' : '#DC2626', d.rush ? 'R' : 'D', d.rush ? 12 : 11); }); }

  window.QBFlag = { style: style, on: on, setStyle: setStyle, bindSelect: bindSelect, RULES: RULES, spot: spot, toGo: toGo, toGoText: toGoText,
    CONCEPTS: CONCEPTS, COVERAGES: COVERAGES, FORMATIONS: FORMATIONS, build: build, pick: pick, openChance: openChance,
    play2d: play2d, field2d: field2d, lineup2d: lineup2d, defense2d: defense2d, drawDefense2d: drawDefense2d, dot: dot };
})();
