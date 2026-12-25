/* QB Sense VR: 5v5 flag football, shared by Read & Throw, Red-Zone Decisions, Two-Minute Drill and Game
   Situations. Load it before the drill's own script. It holds the game style (11v11 or 5v5), the flag rules
   the drills use, and the 5v5 plays and defenses, in yards, for both the 2D diagrams and the 3D view.

   7v7 runs on the same code: seven-football.js, loaded first, brings its rules, plays and defenses.

   5v5 rules used here (common to the NFL FLAG, USA Football and IFAF-style 5v5 rulebooks unless noted):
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
  function known(name) { return name === '11v11' || name === '5v5' || name === '7v7'; }
  function chosenStyle() {
    var asked = params.get('style');
    // The weekly challenge is the same 11v11 plays for everybody (weekly-challenge.js).
    if (window.QBWeekly && window.QBWeekly.asked()) return '11v11';
    if (known(asked)) return asked;
    // A 3D view inside a drill, a saved replay and a play asked for by name are 11v11 unless the address says so.
    if (params.has('drive') || params.has('replay') || params.has('concept') || params.has('coverage')) return '11v11';
    try { var kept = localStorage.getItem(KEY); return known(kept) ? kept : '11v11'; } catch (e) { return '11v11'; }
  }
  var style = chosenStyle(), on = style !== '11v11';
  function urlFor(next) {
    var p = new URLSearchParams(location.search);
    p.set('style', next);
    // The play menus differ between the styles.
    p.delete('concept'); p.delete('coverage'); p.delete('from');
    return location.pathname + '?' + p.toString() + location.hash;
  }
  // The style is fixed while a page is open, so changing it loads the page again.
  function setStyle(next) {
    if (!known(next)) return;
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

  // Everything below belongs to one small-sided style, '5v5' or '7v7'. The Playbook page uses both at once.
  function game(kind) {
  var SEVEN = kind === '7v7', DATA = SEVEN ? window.QBSevenData() : null;
  // The players who can catch a pass. In 5v5 the center is one of them; in 7v7 he only snaps the ball.
  var IDS = SEVEN ? ['X', 'H', 'Y', 'Z', 'RB'] : ['X', 'Y', 'Z', 'C'];

  // ---------------------------------------------------------------- Rules
  var RULES = SEVEN ? DATA.RULES : { downs: 4, goalLine: 5, length: 50, width: 25, endZone: 10, start: 45, midfield: 25, noRun: 5, passClock: 7, rushFrom: 7,
    touchdown: 6, safety: 2, sackLoss: 5, timeouts: 2, spikeInside: 120 };
  // "d" is yards to the goal line the offense attacks.
  function spot(d) { return SEVEN ? (d > 0 ? 'opp ' + d : 'goal') : d >= 50 ? 'own goal line' : d > 25 ? 'own ' + (50 - d) : d === 25 ? 'midfield' : d > 0 ? 'opp ' + d : 'goal'; }
  // Yards to the next first down: midfield, and past it the goal line. In 7v7 the 25, the 10, then the goal line.
  function toGo(ball) { return SEVEN ? (ball > 25 ? ball - 25 : ball > 10 ? ball - 10 : ball) : ball > 25 ? ball - 25 : ball; }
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
    comeback: [[0, 10], [-1.8, 8]],
    // Four Verticals with three receivers to one side: a seam that bends toward the middle, and the deep cross.
    bender: [[0.2, 6], [0.6, 9.5], [2.6, 14], [5, 28]],
    'deep cross': [[0, 4], [2, 7.5], [7, 11], [16, 13]]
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
    // "trips": the routes when all three receivers line up on one side (Playbook page): go, bender, deep cross.
    'Four Verticals': { look: 'spread', routes: { X: 'go', Y: 'seam', Z: 'go', C: 'seam' }, order: ['Y', 'C', 'X', 'Z'],
      trips: { X: 'go', Y: 'bender', Z: 'deep cross', C: 'sit' },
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
  function under(x, d, half, carry) { return { type: 'zone', x: x, d: d, speed: 5.8, delay: 0.15, deep: false, half: half || 4.5, reach: 4.5, carry: !!carry }; }
  function rush(x) { return { type: 'rush', via: [x * 0.5, 1.2] }; }
  // Five defenders: corners CB1 (left) and CB2, safeties S1 and S2, and LB. "spots" lines them up against a
  // formation; "jobs" is the one thing each of them is responsible for after the snap: a man, a zone (x, depth,
  // half its width) or the quarterback. "free" lists the receivers nobody is assigned to. The strong side is on
  // the left, as in the formations.
  var COVERAGES = {
    'Cover 0': { rushers: 1, free: [], note: 'Cover 0 (man lock): the LB rushes. The corners have X and Z, one safety has Y and the other has the center. Nobody is deep, so win quickly with a rub or a crosser, or throw over the top.',
      spots: function (a) { return { CB1: over(a, 'X', 3), CB2: over(a, 'Z', 3), S1: over(a, 'Y', 3.5), S2: [1.2, 4.5], LB: [2.6, 7.2] }; },
      jobs: function () { return { CB1: man('X'), CB2: man('Z'), S1: man('Y'), S2: man('C', 0.36, 0.6), LB: rush(2.6) }; } },
    'Cover 1': { rushers: 1, free: ['C'], note: 'Cover 1: the LB rushes, three defenders have X, Y and Z man to man, and one safety plays deep middle. Nobody has the center short, so he is the outlet.',
      spots: function (a) { return { CB1: over(a, 'X', 4), CB2: over(a, 'Z', 4), S1: over(a, 'Y', 4), S2: [0, 11], LB: [2.4, 7.2] }; },
      jobs: function () { return { CB1: man('X'), CB2: man('Z'), S1: man('Y'), S2: deep(0, 12, 12.5), LB: rush(2.4) }; } },
    'Man Free': { rushers: 0, free: [], note: 'Man Free: nobody rushes. All four receivers, the center too, are covered man to man, with one safety deep. You have 7 seconds: let a rub or a crossing route free somebody.',
      spots: function (a) { return { CB1: over(a, 'X', 4), CB2: over(a, 'Z', 4), S1: over(a, 'Y', 4), LB: [0.8, 5], S2: [0, 11] }; },
      jobs: function () { return { CB1: man('X'), CB2: man('Z'), S1: man('Y'), LB: man('C', 0.36, 0.6), S2: deep(0, 12, 12.5) }; } },
    'Cover 1 Robber': { rushers: 0, free: ['C'], note: 'Cover 1 Robber: nobody rushes. Three men on X, Y and Z, one safety deep, and the LB robs the short middle: he covers whoever runs through it and lets him go outside it. Nobody follows the center to the sideline.',
      spots: function (a) { return { CB1: over(a, 'X', 4), CB2: over(a, 'Z', 4), S1: over(a, 'Y', 4), LB: [0, 6], S2: [0, 11.5] }; },
      jobs: function () { return { CB1: man('X'), CB2: man('Z'), S1: man('Y'), LB: under(0, 5.5, 6), S2: deep(0, 12, 12.5) }; } },
    'Cover 2': { rushers: 1, free: [], note: 'Cover 2: the LB rushes, the corners have the flats and each safety has a deep half. Nobody has the short middle, and there is a hole behind each corner.',
      spots: function () { return { CB1: [-8.2, 5], CB2: [8.2, 5], S1: [-5.5, 10.5], S2: [5.5, 10.5], LB: [0.6, 7.4] }; },
      jobs: function () { return { CB1: under(-7.8, 5, 5), CB2: under(7.8, 5, 5), S1: deep(-6, 12, 6.5), S2: deep(6, 12, 6.5), LB: rush(0.6) }; } },
    '2-1-2 Zone': { rushers: 0, free: [], note: '2-1-2 Zone (Tampa 2): nobody rushes. The corners have the flats, the safeties have the deep halves, and the LB has the middle and runs with a deep route there. Look between the flat and the middle, or behind a corner.',
      spots: function () { return { CB1: [-8.4, 5], CB2: [8.4, 5], S1: [-6, 11], S2: [6, 11], LB: [0, 6] }; },
      jobs: function () { return { CB1: under(-8.2, 5, 4.3), CB2: under(8.2, 5, 4.3), S1: deep(-6, 12.5, 6.5), S2: deep(6, 12.5, 6.5), LB: under(0, 5.5, 4, true) }; } },
    'Cover 2 Man': { rushers: 0, free: ['C'], note: 'Cover 2 Man: nobody rushes. Three men play underneath X, Y and Z, and each safety has a deep half. Nobody has the center, so start with him and with crossing routes.',
      spots: function (a) { return { CB1: over(a, 'X', 3), CB2: over(a, 'Z', 3), LB: over(a, 'Y', 3.5), S1: [-6, 11.5], S2: [6, 11.5] }; },
      jobs: function () { return { CB1: man('X'), CB2: man('Z'), LB: man('Y'), S1: deep(-6, 12.5, 6.5), S2: deep(6, 12.5, 6.5) }; } },
    'Cover 3': { rushers: 0, free: [], note: 'Cover 3 (3-2 zone): nobody rushes, so you have the full 7 seconds. The corners and one safety have the deep thirds, and two defenders split the short field. Take the flats and the short middle.',
      spots: function () { return { CB1: [-8.6, 8], CB2: [8.6, 8], S2: [0, 11.5], S1: [-4, 5], LB: [4, 5] }; },
      jobs: function () { return { CB1: deep(-8.4, 11, 4.3), CB2: deep(8.4, 11, 4.3), S2: deep(0, 12.5, 4.3), S1: under(-5, 5, 6), LB: under(5, 5, 6) }; } },
    '3-1 Zone': { rushers: 1, free: [], note: '3-1 Zone: the LB rushes, three defenders bail to the deep thirds and one safety has the whole short middle. The flats are open right away.',
      spots: function () { return { CB1: [-9, 5.5], CB2: [9, 5.5], S2: [0, 11.5], S1: [-1, 5], LB: [2.4, 7.2] }; },
      jobs: function () { return { CB1: deep(-8.4, 11, 4.3), CB2: deep(8.4, 11, 4.3), S2: deep(0, 12.5, 4.3), S1: under(0, 5, 6.5), LB: rush(2.4) }; } },
    'Cover 4': { rushers: 1, free: [], note: 'Cover 4 (four across): the LB rushes and the other four each have a deep quarter. Nobody plays short, so take what is open underneath and do not force the deep ball.',
      spots: function () { return { CB1: [-9.4, 9], S1: [-3.3, 10], S2: [3.3, 10], CB2: [9.4, 9], LB: [1.6, 7.3] }; },
      jobs: function () { return { CB1: deep(-9.3, 11, 3.3), S1: deep(-3.1, 11, 3.2), S2: deep(3.1, 11, 3.2), CB2: deep(9.3, 11, 3.3), LB: rush(1.6) }; } },
    'Cover 6': { rushers: 1, free: [], note: 'Cover 6: the LB rushes. To the side with more receivers a corner and a safety have deep quarters; on the other side the corner has the flat and the safety the deep half. Throw short to the strong side, or behind the flat corner.',
      spots: function () { return { CB1: [-9.2, 8.5], S1: [-3.3, 10], S2: [5.5, 11], CB2: [8.2, 5], LB: [1.2, 7.3] }; },
      jobs: function () { return { CB1: deep(-9.3, 11, 3.3), S1: deep(-3.1, 11, 3.2), S2: deep(6.2, 12, 6.3), CB2: under(7.8, 5, 5), LB: rush(1.2) }; } },
    Prevent: { rushers: 0, free: [], note: 'Prevent: nobody rushes. Four defenders stay very deep, one quarter each, and the LB has everything short. Take the easy yards and get out of bounds.',
      spots: function () { return { CB1: [-9.4, 13], S1: [-3.3, 14], S2: [3.3, 14], CB2: [9.4, 13], LB: [0, 6.5] }; },
      jobs: function () { return { CB1: deep(-9.3, 15, 3.3), S1: deep(-3.1, 15.5, 3.2), S2: deep(3.1, 15.5, 3.2), CB2: deep(9.3, 15, 3.3), LB: under(0, 6, 8) }; } },
    'Corner Blitz': { rushers: 1, free: [], note: 'Corner Blitz: the LB looks like the rusher but takes the center. The corner away from the strong side rushes, and a safety comes down to cover Z. Nobody is deep. Throw to Z before the safety gets there.',
      spots: function (a) { return { CB1: over(a, 'X', 3.5), CB2: [a.Z[0] < 0 ? 6 : a.Z[0] - 1, 7.2], S1: over(a, 'Y', 4), S2: [a.Z[0] < 0 ? a.Z[0] + 1.5 : 4.5, 9.5], LB: [1, 7.2] }; },
      jobs: function () { return { CB1: man('X'), CB2: rush(7), S1: man('Y'), S2: man('Z'), LB: man('C', 0.36, 0.6) }; } },
    'Double Rush': { rushers: 2, free: ['C'], note: 'Double Rush: two defenders rush, one from each side, and the other three have X, Y and Z man to man. Nobody has the center and nobody is deep. Get it out fast.',
      spots: function (a) { return { CB1: over(a, 'X', 4), CB2: over(a, 'Z', 4), S2: over(a, 'Y', 6), S1: [-3, 7.2], LB: [3, 7.2] }; },
      jobs: function () { return { CB1: man('X'), CB2: man('Z'), S2: man('Y'), S1: rush(-3), LB: rush(3) }; } },
    '2-1-2 Blitz': { rushers: 2, free: [], note: '2-1-2 Blitz: both corners rush from the outside, the LB jumps quick throws over the middle and each safety has a deep half. The flats are empty.',
      spots: function () { return { CB1: [-5.5, 7.2], CB2: [5.5, 7.2], S1: [-6, 10.5], S2: [6, 10.5], LB: [0, 5] }; },
      jobs: function () { return { CB1: rush(-5.5), CB2: rush(5.5), LB: under(0, 5, 6, true), S1: deep(-6, 12, 6.5), S2: deep(6, 12, 6.5) }; } }
  };
  // Over a receiver, a step inside him.
  function over(align, id, depth) { var x = align[id][0]; return [x - (x < 0 ? -1 : 1) * 0.8, depth]; }
  var KIND = { slant: 'Q', flat: 'Q', hitch: 'Q', stick: 'Q', out: 'Q', 'in': 'Q', drag: 'Q', snag: 'Q', whip: 'Q', sit: 'Q', checkdown: 'Q', swing: 'Q', angle: 'Q',
    dig: 'M', curl: 'M', cross: 'M', comeback: 'M', corner: 'D', post: 'D', go: 'D', seam: 'D', wheel: 'D', bender: 'D', 'deep cross': 'D' };

  // ---------------------------------------------------------------- How a zone is played
  // The zone rules flag teams teach, used by both views. recv: [{ id, x, d, vx, vd }], in yards.
  // One receiver in my zone: I take him, and let him go when he leaves it. Two: I play between
  // them. Nobody: I stay home and lean toward the next man who can enter. Deep defenders never let anybody get
  // behind them. "cushion" is how far over the top a deep defender stays.
  // A crossing receiver is passed on a moment before he gets to the next zone, so nobody is late to take him.
  function going(r) { return r.x + clamp((r.vx || 0) * 0.35, -2.5, 2.5); }
  function inLane(job, r) { return Math.abs(going(r) - job.x) <= job.half; }
  function inZone(job, r) {
    if (!inLane(job, r)) return false;
    // Underneath, a receiver counts from 4 yards behind the line, so a back releasing on a swing is seen.
    return job.deep ? r.d >= job.d - job.reach : r.d > -4 && r.d <= job.d + job.reach - 0.5;
  }
  // Where two zones of the same level touch, a receiver belongs to the defender whose zone he is further inside.
  function owns(id, jobs, r) {
    var me = jobs[id];
    if (!inZone(me, r)) return false;
    return Object.keys(jobs).every(function (k) {
      var other = jobs[k];
      if (k === id || other.type !== 'zone' || !!other.deep !== !!me.deep || !inZone(other, r)) return true;
      var a = Math.abs(going(r) - me.x) / me.half, b = Math.abs(going(r) - other.x) / other.half;
      return a < b || (a === b && id < k);
    });
  }
  function zoneAim(id, jobs, recv, cushion) {
    var job = jobs[id], mine = recv.filter(function (r) { return owns(id, jobs, r); }), inside = function (x) { return x < 0 ? 1 : -1; };
    if (job.deep) {
      var over = cushion === undefined ? 2.2 : cushion;
      // A deep route coming his way next: he is already as deep as that man when he gets there.
      var depth = 0;
      recv.forEach(function (r) {
        if (r.d <= 7 || Math.abs(r.x - job.x) > job.half + 5) return;
        if (Math.abs(going(r) - job.x) < Math.abs(r.x - job.x) - 0.3 || !mine.length) depth = Math.max(depth, r.d + over);
      });
      if (!mine.length) {
        var next = null;
        recv.forEach(function (r) { if (r.d > 4 && Math.abs(r.x - job.x) < job.half + 4 && (!next || r.d > next.d)) next = r; });
        return { at: [job.x + (next ? clamp(next.x - job.x, -1.5, 1.5) : 0), Math.max(job.d, depth)], who: null };
      }
      mine.sort(function (a, b) { return b.d - a.d; });
      var top = mine[0], second = mine[1];
      var x = second && top.d - second.d < 4 && second.d > 8 ? (top.x + second.x) / 2 : top.x + inside(top.x) * 0.7;
      return { at: [x, Math.max(top.d + over, depth, Math.min(job.d, top.d + 6))], who: top.id };
    }
    // The middle man of a 2-1-2 runs with a deep route through his zone.
    if (job.carry) {
      var up = recv.filter(function (r) { return inLane(job, r) && r.d > 5.5 && r.d < 18 && r.vd > 3; }).sort(function (a, b) { return b.d - a.d; })[0];
      if (up) return { at: [up.x + inside(up.x) * 0.5, up.d + 0.6], who: up.id };
    }
    // A flat defender (underneath, out wide) walls the inside man, but a shallow receiver outside him, or one
    // releasing outward fast toward his side (a flat or a swing), comes first: the flat is his.
    if (Math.abs(job.x) >= (on ? RULES.width : 160 / 3) * 0.24) {  // 11v11 pages: the full 53.3-yard field
      // He sees a back heading his way before the back gets to his zone: where the back will be 0.8 s later counts.
      var flat = recv.filter(function (r) {
        var soon = r.x + clamp((r.vx || 0) * 0.8, -6, 6), out = (r.vx || 0) * Math.sign(job.x);
        if (!(mine.indexOf(r) >= 0 || (out > 3 && r.d < 1 && Math.abs(soon - job.x) <= job.half))) return false;
        return r.d < 5 && Math.sign(r.x || job.x) === Math.sign(job.x) && (Math.abs(r.x) >= Math.abs(job.x) - 3 || out > 3);
      }).sort(function (a, b) { return Math.abs(b.x) - Math.abs(a.x); })[0];
      if (flat) return { at: [flat.x + inside(flat.x) * 0.8, Math.max(flat.d - 0.9, 0.5)], who: flat.id };
    }
    if (!mine.length) {
      var near = null;
      recv.forEach(function (r) { if (r.d > job.d + job.reach || Math.abs(r.x - job.x) > job.half + 4) return; if (!near || Math.abs(r.x - job.x) < Math.abs(near.x - job.x)) near = r; });
      return { at: [job.x + (near ? clamp(near.x - job.x, -2, 2) : 0), job.d], who: null };
    }
    mine.sort(function (a, b) { return Math.hypot(a.x - job.x, a.d - job.d) - Math.hypot(b.x - job.x, b.d - job.d); });
    var one = mine[0], two = mine[1];
    if (two && Math.hypot(one.x - two.x, one.d - two.d) < 5) return { at: [(one.x + two.x) / 2, (one.d + two.d) / 2], who: one.id };
    return { at: [one.x + inside(one.x) * 0.8, one.d - 0.9], who: one.id };
  }

  // One play against one defense, in yards from the ball: the same numbers feed the 2D diagram and the 3D
  // view. options: side ('left' or 'right', where the strong side is; random without it) and ball (yards to
  // the goal line: near it, routes stop inside the end zone and the defense plays tighter).
  var EDGE = RULES.width / 2 - 1.1;
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // ---------------------------------------------------------------- The user's own plays
  // Drawn on the Playbook page and kept in this browser, apart from the 11v11 ones (qbsense_team_playbook).
  // A play is { name, players: [{ center, x, d, route, label, flip, path: [[x, d], ...] }] } in read order, in
  // yards as drawn: x right of the ball, d past the line. The drills know it by its key, "Name (my play)".
  var MINE = SEVEN ? 'qbsense_seven_playbook' : 'qbsense_flag_playbook', MINE_ON = MINE + '_active', EDGE_OF_FIELD = RULES.width / 2 - 1.1;
  function clean(text, max) { return String(text === undefined || text === null ? '' : text).replace(/[<>&"`]/g, '').replace(/\s+/g, ' ').trim().slice(0, max); }
  function point(p) { return Array.isArray(p) && p.length > 1 && isFinite(p[0]) && isFinite(p[1]) ? [clamp(Number(p[0]), -EDGE_OF_FIELD, EDGE_OF_FIELD), clamp(Number(p[1]), -8, 40)] : null; }
  // A usable play has the center and three receivers (7v7: five receivers), each with a route. Anything else is left out.
  function tidy(play) {
    var list = play && Array.isArray(play.players) ? play.players : [];
    var players = list.map(function (p) {
      var center = Boolean(p && p.center);
      return { center: center, x: center ? 0 : clamp(Number(p && p.x) || 0, -EDGE_OF_FIELD, EDGE_OF_FIELD), d: center ? -0.3 : clamp(Number(p && p.d) || -0.5, -7, -0.3),
        route: clean(p && p.route, 20), label: clean(p && p.label, 20), flip: Boolean(p && p.flip), path: (p && Array.isArray(p.path) ? p.path : []).map(point).filter(Boolean) };
    });
    if (players.length !== IDS.length || players.filter(function (p) { return p.center; }).length !== (SEVEN ? 0 : 1) || players.some(function (p) { return !p.path.length; })) return null;
    return { name: clean(play.name, 40) || 'My play', players: players };
  }
  function myPlays() {
    try { var data = JSON.parse(localStorage.getItem(MINE) || 'null'); return data && Array.isArray(data.plays) ? data.plays.map(tidy).filter(Boolean) : []; } catch (e) { return []; }
  }
  function saveMyPlays(plays) {
    if (plays.length) localStorage.setItem(MINE, JSON.stringify({ plays: plays.map(tidy).filter(Boolean) })); else localStorage.removeItem(MINE);
  }
  function mineActive() { try { return localStorage.getItem(MINE_ON) === 'true' && myPlays().length > 0; } catch (e) { return false; } }
  function setMineActive(yes) { localStorage.setItem(MINE_ON, yes ? 'true' : 'false'); }
  function myTable() {
    var table = {};
    myPlays().forEach(function (p) { var key = p.name + ' (my play)', n = 2; while (table[key]) key = p.name + ' (my play ' + n++ + ')'; table[key] = p; });
    return table;
  }
  function myKeys() { return Object.keys(myTable()); }
  function isMine(key) { return Object.prototype.hasOwnProperty.call(myTable(), key); }
  // One of the user's plays at random, not the same one twice in a row. Null if there are none.
  function randomMine(last) {
    var keys = myKeys(), other = keys.filter(function (k) { return k !== last; });
    keys = other.length ? other : keys;
    return keys.length ? keys[Math.floor(Math.random() * keys.length)] : null;
  }
  // The path of a named route from a spot, in yards as drawn. "flip" turns it the other way.
  function preset(name, spot, center, flip) {
    var x0 = spot[0], inward = x0 < 0 ? 1 : -1, way = flip ? -1 : 1;
    if (center) return (CENTER[name] || CENTER.sit).map(function (p) { return [p[0] * way, p[1]]; });
    if (spot[1] <= -3 && BACK[name]) return BACK[name].map(function (p) { return [x0 - inward * way * p[0], p[1]]; });
    return (SHAPES[name] || SHAPES.slant).map(function (p) { return [x0 + inward * way * p[0], p[1]]; });
  }
  // 7v7: the back is RB, the others are X, H, Y and Z across the field. With nobody in the backfield the fourth
  // man across is RB, as in the Empty formation.
  function sevenId(p, all) {
    var back = all.filter(function (o) { return o.d <= -3; })[0] || all[3];
    return p === back ? 'RB' : ['X', 'H', 'Y', 'Z'][all.filter(function (o) { return o !== back; }).indexOf(p)];
  }
  function sevenLook(recv, s) {
    var strong = recv.filter(function (p) { return p.d > -3 && p.x * s < -0.2; }).map(function (p) { return p.x; });
    var gap = Math.max.apply(null, strong) - Math.min.apply(null, strong);
    if (strong.length > 2) return gap <= 6.5 ? 'bunch' : recv.every(function (p) { return p.d > -3; }) ? 'empty' : 'trips';
    return strong.length === 2 && gap < 2 ? 'stack' : 'doubles';
  }
  // A drawn play in the form of CONCEPTS: X, Y, Z and C, with the side that has more receivers on the left.
  // It is turned back when it is built, so the drills show it exactly as drawn.
  function fromDrawing(play) {
    // A 7v7 back beside the quarterback does not make a side strong.
    var recv = play.players.filter(function (p) { return !p.center; }), count = function (way) { return recv.filter(function (p) { return p.x * way > 0.2 && !(SEVEN && p.d <= -3); }).length; };
    var s = count(1) > count(-1) ? -1 : 1, ids = new Map(), align = {}, paths = {}, names = {}, kinds = {};
    recv.slice().sort(function (a, b) { return Math.abs(a.x - b.x) < 0.05 ? b.d - a.d : (a.x - b.x) * s; }).forEach(function (p, i, all) { ids.set(p, SEVEN ? sevenId(p, all) : 'XYZ'[i]); });
    play.players.forEach(function (p) {
      var id = p.center ? 'C' : ids.get(p), from = [p.x, p.center ? -0.3 : p.d], path = p.path, name = (p.route === 'drawn' ? p.label || 'route' : p.route || 'route').toLowerCase();
      // A straight line drawn with one tap still has a direction to keep running in.
      if (path.length === 1) path = [[(from[0] + path[0][0]) / 2, (from[1] + path[0][1]) / 2], path[0]];
      var deepest = Math.max.apply(null, path.map(function (q) { return q[1]; }));
      align[id] = [from[0] * s, from[1]]; paths[id] = path.map(function (q) { return [q[0] * s, q[1]]; });
      names[id] = name; kinds[id] = KIND[name] || (deepest > 12 ? 'D' : deepest > 7 ? 'M' : 'Q');
    });
    var x = SEVEN ? null : ['X', 'Y', 'Z'].map(function (id) { return align[id][0]; }), look = 'spread';
    if (SEVEN) look = sevenLook(recv, s);
    else if (['X', 'Y', 'Z'].some(function (id) { return align[id][1] <= -3; })) look = 'back';
    else if (x[2] < -0.2) look = x[2] - x[0] <= 4.5 ? 'bunch' : 'trips';
    else if (x[1] - x[0] < 1.2) look = 'stack';
    var order = play.players.map(function (p) { return p.center ? 'C' : ids.get(p); });
    return { look: look, align: align, paths: paths, routes: names, kinds: kinds, order: order, side: s === -1 ? 'right' : 'left',
      note: 'Your own play. Read it in your order: ' + order.map(function (id) { return names[id]; }).join(', then ') + '.' };
  }
  function build(conceptName, coverageName, options) {
    options = options || {};
    var own = CONCEPTS[conceptName] ? null : myTable()[conceptName];
    var concept = own ? fromDrawing(own) : CONCEPTS[conceptName] || CONCEPTS[conceptName = Object.keys(CONCEPTS)[0]];
    var cover = COVERAGES[coverageName] || COVERAGES[coverageName = 'Cover 2'];
    // The user's own play keeps the side it was drawn on.
    var side = concept.side || (options.side === 'left' || options.side === 'right' ? options.side : Math.random() < 0.5 ? 'left' : 'right');
    var s = side === 'right' ? -1 : 1, ball = Number(options.ball) || RULES.start, deepest = ball + 8.5;
    var align = {}, routes = {}, base = concept.align || FORMATIONS[concept.look].align;
    Object.keys(base).forEach(function (id) { align[id] = base[id].slice(); });
    align.C = [0, -0.3];
    // Near the goal line there is less grass, so the deep break of a route comes earlier.
    var squeeze = function (d) { return d <= 5 ? d : Math.min(d, Math.max(5, deepest)); };
    Object.keys(concept.routes).forEach(function (id) {
      var name = concept.routes[id], x0 = align[id][0], inward = x0 < 0 ? 1 : -1;
      var shape = concept.paths ? concept.paths[id] : id === 'C' ? CENTER[name].map(function (p) { return [p[0], p[1]]; })
        : align[id][1] <= -3 ? BACK[name].map(function (p) { return [x0 - inward * p[0], p[1]]; })
          : SHAPES[name].map(function (p) { return [x0 + inward * p[0], p[1]]; });
      routes[id] = shape.map(function (p) { return [clamp(p[0], -EDGE, EDGE) * s, squeeze(p[1])]; });
    });
    // The defense: lined up to the formation, no deeper than the end zone allows.
    var floor = ball + 8, back = cover.spots(align), jobs = cover.jobs(align), tight = ball <= 12 ? clamp(0.45 + ball * 0.045, 0.55, 1) : 1;
    Object.keys(back).forEach(function (id) {
      var job = jobs[id], d = back[id][1];
      // Rushers keep their 7 yards, whatever the spot on the field.
      if (job.type !== 'rush') d = Math.min(job.type === 'zone' && job.deep ? Math.max(5.5, d * tight) : d, floor);
      back[id] = [back[id][0] * s, d];
      if (job.type === 'zone') {
        job.x *= s;
        if (job.deep) job.d = Math.min(Math.max(6.5, job.d * tight), floor);
        // With three receivers to one side the defense leans that way.
        if (concept.look === 'trips' || concept.look === 'bunch' || concept.look === 'empty') { var edge = SEVEN ? 21.5 : 9.6, past = SEVEN ? 22 : 10, lean = -(job.deep ? 1.2 : 2) * s; job.x = clamp(job.x + lean, -edge, edge); back[id][0] = clamp(back[id][0] + lean, -past, past); }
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
      routeNames: Object.assign({}, concept.routes), order: concept.order.slice(), kinds: concept.kinds || null, back: back, jobs: jobs, rushers: cover.rushers,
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
    base: { 'Double Rush': 0.5, '2-1-2 Blitz': 0.5, 'Corner Blitz': 0.6, Prevent: 0.1, 'Cover 4': 0.7, 'Cover 6': 0.7 },
    noRun: { 'Cover 0': 4, 'Man Free': 1.5, 'Cover 1': 1.5, 'Cover 1 Robber': 1.5, 'Cover 3': 1.5, 'Cover 4': 1, 'Corner Blitz': 1, 'Double Rush': 0.8, '2-1-2 Blitz': 0.6, Prevent: 0, other: 0.6 },
    redZone: { 'Cover 0': 2, 'Cover 1': 2, 'Cover 2': 2, 'Cover 3': 1.5, 'Cover 1 Robber': 1.5, 'Double Rush': 1, Prevent: 0, other: 1 },
    short: { 'Cover 0': 2.5, 'Cover 1': 2, 'Man Free': 1.5, 'Cover 1 Robber': 1.5, 'Cover 2': 1.5, 'Corner Blitz': 1, 'Double Rush': 1, Prevent: 0, other: 0.6 },
    long: { 'Cover 2': 2, '2-1-2 Zone': 2, 'Cover 3': 2, '3-1 Zone': 2, 'Cover 4': 1.5, 'Cover 2 Man': 1.5, 'Cover 6': 1.2, '2-1-2 Blitz': 0.8, 'Double Rush': 0.6, Prevent: 0.3, other: 0.6 },
    hurry: { 'Cover 2': 2, '2-1-2 Zone': 2, 'Cover 3': 2, '3-1 Zone': 1.5, 'Cover 4': 1.5, 'Cover 2 Man': 1.5, Prevent: 1, other: 0.5 },
    lastPlay: { Prevent: 5, 'Cover 4': 3, 'Cover 3': 1.5, other: 0.05 }
  };
  if (SEVEN) { SHAPES = DATA.SHAPES; BACK = DATA.BACK; FORMATIONS = DATA.FORMATIONS; CONCEPTS = DATA.CONCEPTS; COVERAGES = DATA.COVERAGES; PLAYS = DATA.PLAYS; CALLS = DATA.CALLS; }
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
    var kind = ball <= RULES.goalLine ? 'noRun' : clock <= 8 && ball > 15 ? 'lastPlay' : ball <= 15 ? 'redZone'
      : sit.down >= 3 && left >= (SEVEN ? 8 : 9) ? 'long' : left <= 5 ? 'short' : late ? 'hurry' : null;
    var coverage = weighted(Object.keys(COVERAGES).filter(function (c) { return !COVERAGES[c].once; }), CALLS[kind || 'base']);
    // 7v7: the one blitz of the game, if the defense still has it. Third down is the likeliest time.
    if (SEVEN && sit.blitzLeft && ball < RULES.start && Math.random() < (sit.down >= 3 ? 0.3 : 0.12)) coverage = 'Cover 0 Blitz';
    return { concept: weighted(Object.keys(CONCEPTS), kind ? PLAYS[kind] : {}), coverage: coverage, blitz: Math.max(0, COVERAGES[coverage].rushers - 1) };
  }

  // ---------------------------------------------------------------- 2D diagrams
  // "view" places yards on the canvas: { x0 (the ball, in pixels), sx (pixels a yard across), py (pixels a
  // yard deep) }. "los" is the line of scrimmage on the canvas.
  function play2d(built, view) {
    return { name: built.concept + ' — ' + built.formationName, flag: built, r: built.order.map(function (id) {
      var a = built.align[id], x = view.x0 + a[0] * view.sx, y = -a[1] * view.py, route = built.routeNames[id];
      return { id: id, n: route.charAt(0).toUpperCase() + route.slice(1), x: x, y: y, c: built.kinds ? built.kinds[id] : KIND[route] || 'Q', oob: route === 'out' || route === 'comeback',
        p: built.routes[id].map(function (p) { return [view.x0 + p[0] * view.sx - x, -p[1] * view.py - y]; }) };
    }) };
  }
  function dot(g, x, y, fill, text, r) {
    g.fillStyle = fill; g.beginPath(); g.arc(x, y, r || 11, 0, 7); g.fill();
    if (text) { g.fillStyle = '#fff'; g.font = 'bold 11px sans-serif'; g.textAlign = 'center'; g.fillText(text, x, y + 4); }
  }
  // An end zone in the QB Sense colours, as in the 3D field: navy, faint diagonal stripes, a gold frame and
  // QB (white) SENSE (gold). Drawn once per size on a canvas of its own and copied in as a picture, so
  // canvas-skin.js (which restyles lines and circles on the drill canvas) leaves the stripes alone.
  var zoneCache = {};
  function endZone2d(g, x, y, w, h) {
    if (w < 8 || h < 8) return;
    var key = Math.round(w) + 'x' + Math.round(h), pic = zoneCache[key];
    if (!pic) {
      var k = 2, c;
      pic = document.createElement('canvas'); pic.width = Math.round(w * k); pic.height = Math.round(h * k);
      c = pic.getContext('2d'); c.scale(k, k);
      c.fillStyle = '#0d1d3d'; c.fillRect(0, 0, w, h);
      c.strokeStyle = 'rgba(255,255,255,.06)'; c.lineWidth = h / 9;
      for (var s = -h; s < w + h; s += h / 3.2) { c.beginPath(); c.moveTo(s, h); c.lineTo(s + h, 0); c.stroke(); }
      var inset = Math.max(3, h * 0.09);
      c.strokeStyle = 'rgba(250,204,21,.85)'; c.lineWidth = Math.max(1.5, h * 0.03);
      c.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
      var size = h * 0.5, font = function (px) { return '900 ' + px + 'px Arial Black, Arial, sans-serif'; };
      c.font = font(size);
      var gap = size * 0.35, qbW = c.measureText('QB').width, senseW = c.measureText('SENSE').width;
      var fit = Math.min(1, (w - inset * 4) / (qbW + gap + senseW));
      size *= fit; gap *= fit; qbW *= fit; senseW *= fit; c.font = font(size);
      var start = (w - qbW - gap - senseW) / 2, mid = h / 2 + size * 0.04;
      c.textBaseline = 'middle'; c.textAlign = 'left'; c.lineJoin = 'round';
      c.lineWidth = size * 0.1; c.strokeStyle = 'rgba(10,22,40,.95)';
      c.strokeText('QB', start, mid); c.fillStyle = '#fff'; c.fillText('QB', start, mid);
      c.strokeText('SENSE', start + qbW + gap, mid); c.fillStyle = '#FACC15'; c.fillText('SENSE', start + qbW + gap, mid);
      zoneCache[key] = pic;
    }
    g.drawImage(pic, x, y, w, h);
  }
  // The 50-yard field around the ball: side lines, a line every 5 yards, midfield, the no-run zones and the goal.
  function field2d(g, o) {
    if (SEVEN) { field7(g, o); return; }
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
    endZone2d(g, left, goal - RULES.endZone * o.py, right - left, RULES.endZone * o.py);
    endZone2d(g, left, goal + 50 * o.py, right - left, 10 * o.py);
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
  // 7v7 is played on one half of a football field: the goal, first downs at the 10 and the 25, the start on the 40.
  function field7(g, o) {
    var left = o.x0 - RULES.width / 2 * o.sx, right = o.x0 + RULES.width / 2 * o.sx, goal = o.los - o.ball * o.py, top = Math.max(0, goal - RULES.endZone * o.py), n, y;
    var line = function (at, colour, width) { g.strokeStyle = colour; g.lineWidth = width; g.beginPath(); g.moveTo(left, at); g.lineTo(right, at); g.stroke(); };
    g.clearRect(0, 0, o.W, o.H);
    g.fillStyle = '#12351f'; g.fillRect(0, 0, o.W, o.H);
    g.fillStyle = '#1a5c2e'; g.fillRect(left, top, right - left, o.H - top);
    if (goal > 0) endZone2d(g, left, goal - RULES.endZone * o.py, right - left, RULES.endZone * o.py);
    for (n = 0; n <= 60; n += 5) {
      y = goal + n * o.py;
      if (y < 0 || y > o.H) continue;
      var first = n === 10 || n === 25;
      line(y, n === 0 ? '#fff' : first ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.22)', n === 0 ? 4 : first ? 2 : 1);
      if (first || (n && n % 10 === 0 && n <= 40)) { g.fillStyle = 'rgba(255,255,255,.6)'; g.font = 'bold 12px sans-serif'; g.textAlign = 'left'; g.fillText(n === 40 ? '40 (start)' : String(n), left + 5, y - 4); }
    }
    // Hash marks, 20 yards from each sideline.
    g.strokeStyle = 'rgba(255,255,255,.3)'; g.lineWidth = 1; g.beginPath();
    for (n = 1; n < 60; n++) { y = goal + n * o.py; if (y > 0 && y < o.H) [-1, 1].forEach(function (w) { var x = o.x0 + w * (RULES.width / 2 - 20) * o.sx; g.moveTo(x - 4, y); g.lineTo(x + 4, y); }); }
    g.stroke();
    g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.moveTo(left, top); g.lineTo(left, o.H); g.moveTo(right, top); g.lineTo(right, o.H); g.stroke();
    if (o.toGo < o.ball) line(o.los - o.toGo * o.py, '#FACC15', 3);
    line(o.los, '#60A5FA', 3);
    // The center only snaps the ball.
    dot(g, o.x0, o.los + 4, '#64748B', 'C', 9);
  }
  // Where the defenders line up, on the canvas.
  function lineup2d(built, view, los) {
    return Object.keys(built.back).map(function (id) { return { id: id, x: view.x0 + built.back[id][0] * view.sx, y: los - built.back[id][1] * view.py }; });
  }
  // One rep of the 2D diagram, played out before the snap: every defender does his own job and nothing else, and
  // who is open follows from where they end up. o: { built, view, los, recvAt(p) (receivers in read order on the
  // canvas), sharp (0-1, how often a defender plays his job well), none (true = look for a rep where nobody is
  // open) }. A defender who is beaten still does his job, a step and a half late. Returns { frames, cov }.
  var ROUTE_TIME = 3.4, FRAMES = 85, OPEN = 3;
  function rep2d(o) {
    var b = o.built, v = o.view, ids = Object.keys(b.back), dt = ROUTE_TIME / FRAMES, path = [];
    for (var f = 0; f <= FRAMES; f++) path.push(o.recvAt(f / FRAMES).map(function (r) { return { id: r.id, x: (r.x - v.x0) / v.sx, d: (o.los - r.y) / v.py }; }));
    for (f = 0; f <= FRAMES; f++) path[f].forEach(function (r, i) { var was = path[Math.max(0, f - 3)][i]; r.vd = f ? (r.d - was.d) / (Math.min(3, f) * dt) : 0; r.vx = f ? (r.x - was.x) / (Math.min(3, f) * dt) : 0; });
    // Banjo, as in the 3D drills: man defenders on receivers on the same side lined up within 3.5 yards (5 in 5v5) of
    // the next one (a stack, a bunch, a tight split; at most three) switch once the routes declare (4.5 yards
    // upfield or 2.5 across, between 0.6 and 1.3 s; see banjo below). Crossers that start apart are trailed.
    var startOf = function (rid) { return path[0].filter(function (r) { return r.id === rid; })[0]; };
    var groups = [];
    [-1, 1].forEach(function (side) {
      var men = ids.filter(function (id) { var j = b.jobs[id], s = j.type === 'man' && startOf(j.target); return s && (s.x < 0 ? -1 : 1) === side; })
        .sort(function (a, c) { return Math.abs(startOf(b.jobs[a].target).x) - Math.abs(startOf(b.jobs[c].target).x); });
      var g = [];
      men.forEach(function (id) {
        if (g.length && Math.abs(startOf(b.jobs[id].target).x - startOf(b.jobs[g[g.length - 1]].target).x) > (on && !SEVEN ? 5 : 3.5) || g.length === 3) { if (g.length > 1) groups.push(g); g = []; }
        g.push(id);
      });
      if (g.length > 1) groups.push(g);
    });
    var best = null;
    for (var tries = 0; tries < 40; tries++) {
      var rep = once();
      // Every receiver should be clearly open or clearly covered, so the picture is a fair question.
      var bad = rep.doubt + (o.none !== undefined && (rep.cov.indexOf(false) < 0) !== o.none ? 10 : 0);
      if (!best || bad < best.bad) best = { bad: bad, frames: rep.frames, cov: rep.cov };
      if (bad < 0.05) break;
    }
    return { built: b, frames: best.frames, cov: best.cov };

    // Each group takes whoever comes to it: of all the ways to pair its defenders with its receivers, the
    // one with the shortest total distance to where the receivers will be 0.4 s later. It switches only if
    // that beats keeping the men they have by half a yard or more, so a plain vertical stem keeps its man.
    function banjo(target, n, t, pos) {
      if (t < 0.6) return false;
      var at = function (rid) { return path[n].filter(function (r) { return r.id === rid; })[0]; };
      var ready = t >= 1.3 || groups.some(function (g) { return g.some(function (id) { var s = startOf(target[id]), r = at(target[id]); return r.d - s.d >= 4.5 || Math.abs(r.x - s.x) >= 2.5; }); });
      if (!ready) return false;
      var soon = function (rid) { var r = at(rid); return [r.x + r.vx * 0.4, r.d + r.vd * 0.4]; };
      var cost = function (g, recs) { return g.reduce(function (sum, id, k) { var q = soon(recs[k]); return sum + Math.hypot(pos[id][0] - q[0], pos[id][1] - q[1]); }, 0); };
      var orders = function (list) { return list.length < 2 ? [list] : list.reduce(function (all, x, i) {
        return all.concat(orders(list.slice(0, i).concat(list.slice(i + 1))).map(function (rest) { return [x].concat(rest); })); }, []); };
      groups.forEach(function (g) {
        var now = g.map(function (id) { return target[id]; }), best = now, low = cost(g, now) - 0.5;
        orders(now).forEach(function (recs) { var c = cost(g, recs); if (c < low) { low = c; best = recs; } });
        g.forEach(function (id, k) { target[id] = best[k]; });
      });
      return true;
    }
    function once() {
      var good = {}, frames = [], pos = {}, target = {}, switched = !groups.length;
      ids.forEach(function (id) { good[id] = Math.random() < (o.sharp === undefined ? 0.6 : o.sharp); pos[id] = b.back[id].slice(); target[id] = b.jobs[id].target; });
      frames.push(copy(pos));
      for (var n = 1; n <= FRAMES; n++) {
        var t = n * dt, now = path[n];
        if (!switched) switched = banjo(target, n - 1, t, pos);
        ids.forEach(function (id) {
          var job = b.jobs[id], me = pos[id], aim, speed;
          if (job.type === 'rush') return;
          if (job.type === 'man') {
            var i = now.findIndex(function (r) { return r.id === target[id]; }), r = now[i];
            if (good[id] || t < 0.7) {
              var seen = path[Math.max(0, n - 3)][i];
              aim = [seen.x + (seen.x < 0 ? 0.8 : -0.8), seen.d + Math.max(0.7, 3 - t * 1.8)]; speed = 9.2;
            } else {
              // Beaten on the break: he chases his own man, three and a half yards behind.
              var k = n; while (k > 0 && Math.hypot(path[k][i].x - r.x, path[k][i].d - r.d) < 3.6) k--;
              aim = [path[k][i].x, path[k][i].d]; speed = 8.6;
              if (Math.hypot(me[0] - r.x, me[1] - r.d) < 3.6 && t > 1.2) speed = 3;
            }
          } else {
            // A deep defender who does it badly gives too much cushion; he never lets a man behind him. One
            // underneath reacts late.
            if (t < (good[id] ? 0.15 : job.deep ? 0.25 : 0.5)) return;
            var z = zoneAim(id, b.jobs, good[id] || job.deep ? now : path[Math.max(0, n - 9)], good[id] ? 1.5 : 4.4);
            aim = z.at; speed = good[id] || job.deep ? 9.4 : 6.5;
            // Late to his man: he closes, but not all the way.
            if (!good[id] && z.who && !job.deep) { var w = now.filter(function (q) { return q.id === z.who; })[0], gap = Math.hypot(me[0] - w.x, me[1] - w.d); if (gap < 3.5) speed = 1.5; }
          }
          var dx = aim[0] - me[0], dd = aim[1] - me[1], far = Math.hypot(dx, dd), step = speed * dt;
          pos[id] = far <= step ? aim.slice() : [me[0] + dx / far * step, me[1] + dd / far * step];
        });
        frames.push(copy(pos));
      }
      var doubt = 0, from = Math.round(FRAMES * 0.6), cover = ids.filter(function (id) { return b.jobs[id].type !== 'rush'; });
      var cov = path[0].map(function (_, i) {
        var sum = 0, low = 99, count = 0;
        for (var n = from; n <= FRAMES; n++) {
          var r = path[n][i], space = Math.min.apply(null, cover.map(function (id) { return Math.hypot(frames[n][id][0] - r.x, frames[n][id][1] - r.d); }));
          sum += space; count++; low = Math.min(low, space);
        }
        var r2 = path[FRAMES][i], end = Math.min.apply(null, cover.map(function (id) { return Math.hypot(frames[FRAMES][id][0] - r2.x, frames[FRAMES][id][1] - r2.d); }));
        var open = sum / count >= OPEN - 0.5 && end >= OPEN;
        doubt += open ? Math.max(0, OPEN - 0.6 - low) : Math.max(0, end - OPEN + 0.2) + Math.max(0, sum / count - OPEN + 0.2);
        return !open;
      });
      return { frames: frames, cov: cov, doubt: doubt };
    }
    function copy(p) { var c = {}; ids.forEach(function (id) { c[id] = p[id].slice(); }); return c; }
  }
  // Where the defenders are now. o: { rep (from rep2d), view, los, el (ms since the snap), press (ms until the
  // rush gets there), p (0-1 along the routes), qb }.
  function defense2d(o) {
    var b = o.rep.built, v = o.view, qb = [(o.qb.x - v.x0) / v.sx, (o.los - o.qb.y) / v.py], k = clamp(o.p, 0, 1) * FRAMES, i = Math.floor(k), u = k - i;
    var a = o.rep.frames[i], c = o.rep.frames[Math.min(FRAMES, i + 1)];
    return { shown: Object.keys(b.back).map(function (id) {
      var x, d, rusher = b.jobs[id].type === 'rush';
      if (rusher) {
        var q = Math.pow(clamp(o.el / o.press, 0, 1), 1.2), from = b.back[id];
        x = from[0] + (qb[0] + (from[0] < 0 ? -0.8 : 0.8) - from[0]) * q; d = from[1] + (qb[1] + 0.9 - from[1]) * q;
      } else { x = a[id][0] + (c[id][0] - a[id][0]) * u; d = a[id][1] + (c[id][1] - a[id][1]) * u; }
      return { id: id, rush: rusher, x: v.x0 + x * v.sx, y: o.los - d * v.py };
    }) };
  }
  // CB1 is shown as CB, S2 as S.
  function position(id) { return id === 'Nickel' ? 'N' : id.replace(/\d+$/, ''); }
  function drawDefense2d(g, state) { state.shown.forEach(function (d) { dot(g, d.x, d.y, d.rush ? '#7F1D1D' : '#DC2626', d.rush ? 'R' : position(d.id), d.rush ? 12 : 11); }); }

  return { style: style, on: on, kind: kind, seven: SEVEN, IDS: IDS, of: of, setStyle: setStyle, bindSelect: bindSelect, RULES: RULES, spot: spot, toGo: toGo, toGoText: toGoText,
    CONCEPTS: CONCEPTS, COVERAGES: COVERAGES, FORMATIONS: FORMATIONS, SHAPES: SHAPES, CENTER: CENTER, BACK: BACK, build: build, preset: preset,
    myPlays: myPlays, saveMyPlays: saveMyPlays, myKeys: myKeys, isMine: isMine, randomMine: randomMine, mineActive: mineActive, setMineActive: setMineActive, pick: pick, zoneAim: zoneAim, owns: owns, inZone: inZone, rep2d: rep2d,
    play2d: play2d, field2d: field2d, endZone2d: endZone2d, lineup2d: lineup2d, defense2d: defense2d, drawDefense2d: drawDefense2d, position: position, dot: dot };
  }

  // QBFlag is the small-sided style of this page. While the page runs 11v11 it is 5v5, and "on" is false.
  var games = {};
  function of(kind) { return games[kind] || (games[kind] = game(kind)); }
  window.QBFlag = of(on ? style : '5v5');
})();
