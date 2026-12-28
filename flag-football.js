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
  // ---------------------------------------------------------------- One rep of the 2D diagram
  // Played out before the snap, in seconds and yards: the receivers run their routes at a real speed, every defender
  // does his one job at a real speed, and who is open follows from where they are at the moment of the throw.
  // (Until 2026-12-28 every route took the same time whatever its length, so a deep man ran at 18 yards a second,
  // everybody stood still after it, and a defender needed 19 to keep up.)
  //
  // rep2d(o), o: { built, view, los, lines: [{ id, line: [[x, d], ...], name }] in read order and in yards (the
  // first point is where he stands), press (seconds until the rush or the clock ends the play), sharp (0-1, how
  // often a defender plays his job well), none (true = look for a rep where nobody gets open, false = where
  // somebody does), ball (yards to the goal line, when the end zone is in reach), ms (how long it may look) }.
  // The frames go on for two seconds after the rush: a ball thrown at the last moment still gets there.
  // Returns { built, frames, cov (true = never clearly open), ready (when each comes out of his break), at(i, t),
  // state(i, t) -> 'early' | 'open' | 'covered', first(t), scan(t) }.
  var DT = 1 / 30, OPEN = 2.8;
  var SETTLE = /^(hitch|curl|stick|sit|snag|comeback|option|checkdown|back)$/i;
  function runner(line, name, o) {
    var pts = line.map(function (p) { return p.slice(); }), back = pts[0][1] < -2, half = o.half - 2, k;
    // A repeated point is no part of a route.
    pts = pts.filter(function (p, i) { return !i || Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) > 0.05; });
    if (pts.length < 2) return { at: function () { return pts[0]; }, ready: 0.8, still: true };
    var last = pts[pts.length - 1], prev = pts[pts.length - 2], len = Math.hypot(last[0] - prev[0], last[1] - prev[1]), ux = (last[0] - prev[0]) / len, ud = (last[1] - prev[1]) / len;
    var drawn = 0;
    for (k = 1; k < pts.length; k++) drawn += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]);
    var settle = SETTLE.test(name || '') || ud < -0.25;
    if (!settle) {
      // He keeps running the way his route points, inside the field; at the sideline a man going deep turns up it.
      var room = ux > 0.02 ? (half - last[0]) / ux : ux < -0.02 ? (-half - last[0]) / ux : 99, up = ud > 0.02 ? (o.deep - last[1]) / ud : 99, go = Math.max(0, Math.min(room, up, 30));
      if (go > 0.3) pts.push([last[0] + ux * go, last[1] + ud * go]);
      if (room < up && ud > 0.5) pts.push([last[0] + ux * go, o.deep]);
    }
    // A man running straight up is judged once he is about nine yards deep (less near the goal line): before that nobody
    // knows yet who wins.
    var deepRun = !back && (/^fade$/i.test(name || '') || KIND[(name || '').toLowerCase()] === 'D');
    var top = back ? 6.8 : KIND[(name || '').toLowerCase()] === 'D' || last[1] - pts[0][1] > 15 ? 8 : 7.3;
    // How fast he may be at each point: a sharp cut costs speed, a comeback almost all of it.
    var at = [0], slow = [top], L = 0;
    for (k = 1; k < pts.length; k++) {
      L += Math.hypot(pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]); at.push(L);
      if (k === pts.length - 1) { slow.push(0); break; }
      var a = [pts[k][0] - pts[k - 1][0], pts[k][1] - pts[k - 1][1]], b = [pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]];
      var turn = Math.acos(clamp((a[0] * b[0] + a[1] * b[1]) / (Math.hypot(a[0], a[1]) * Math.hypot(b[0], b[1])), -1, 1)) * 57.3;
      slow.push(turn < 28 ? top : turn < 65 ? top * 0.72 : turn < 115 ? top * 0.5 : top * 0.15);
      if (turn >= 35 && at[k] <= drawn + 0.01) var cut = k;
    }
    var track = [], s = 0, v = 0, passed = [0], ready = null, done = null, mark = Math.max(0.45 * drawn, deepRun && cut === undefined ? Math.min(9, 0.6 * pts[pts.length - 1][1]) : 0);
    for (var t = 0; t <= 9; t += DT) {
      var limit = top;
      for (k = 1; k < pts.length; k++) if (at[k] >= s - 0.01) limit = Math.min(limit, Math.sqrt(slow[k] * slow[k] + 2 * 13 * Math.max(0, at[k] - s)));
      if (t > 0.05) { v = Math.min(limit, v + 15 * DT * (v > 5 ? 0.6 : 1)); s = Math.min(L, s + v * DT); }
      for (k = 1; k < pts.length - 1 && at[k] < s; k++);
      var u = (s - at[k - 1]) / Math.max(0.001, at[k] - at[k - 1]), q = [pts[k - 1][0] + (pts[k][0] - pts[k - 1][0]) * u, pts[k - 1][1] + (pts[k][1] - pts[k - 1][1]) * u];
      if (done === null && s >= L - 0.15) done = t;
      // His route is over and the ball is not out: he works back a little and stays on the move.
      if (done !== null) { var over = Math.max(0, t - done - 0.3); q[0] = clamp(q[0] + 1.4 * Math.sin(over * 1.2) * (q[0] > 0 ? -1 : 1), -half, half); if (q[1] > 6) q[1] -= Math.min(2.5, over * 1.1); }
      track.push(q);
      // A back behind the line is no throw yet.
      if (ready === null && (!back || q[1] > -1) && s >= mark && (cut === undefined || s >= Math.min(at[cut] + 0.6, L - 0.3)) && (!settle || s >= L - 0.4)) ready = t;
    }
    return { at: function (t) { var f = clamp(t / DT, 0, track.length - 1), i = Math.floor(f), j = Math.min(track.length - 1, i + 1), u = f - i; return [track[i][0] + (track[j][0] - track[i][0]) * u, track[i][1] + (track[j][1] - track[i][1]) * u]; },
      ready: clamp(ready === null ? 2.4 : ready, 0.6, 2.4), still: false, back: back };
  }
  // A page's routes in yards. pts(i): the corners of route i on the canvas.
  function lines2d(n, pts, names, ids, view, los) {
    var out = [];
    for (var i = 0; i < n; i++) out.push({ id: ids ? ids[i] : 'R' + i, name: names[i], line: pts(i).map(function (p) { return [(p[0] - view.x0) / view.sx, (los - p[1]) / view.py]; }) });
    return out;
  }
  // The receivers of a play, each with at(t) in yards. o: { view, los, lines, ball }.
  function run2d(o) {
    var v = o.view, wide = on ? RULES.width / 2 : 80 / 3, deep = Math.min((o.los - 14) / v.py, o.ball ? o.ball + 9 : 99);
    var men = o.lines.map(function (r) { return runner(r.line, r.name, { half: Math.min(wide, (v.x0 - 12) / v.sx + 1.2), deep: deep }); });
    // The first read comes first: a back is the outlet, and in a progression (order) so is every later read. They count once
    // the first one is out of his break. Against a blitz (quick) the fast throw is right at once.
    if (!o.quick && !men[0].still) men.forEach(function (r, i) {
      var wait = Math.min(men[0].ready, 1.8);
      if (i && !r.still && (o.order || r.back) && r.ready < wait) { r.own = r.ready; r.ready = wait; }
    });
    return men;
  }
  function track2d(run, lines, count) {
    var path = [];
    for (var f = 0; f <= count; f++) path.push(run.map(function (r, i) { var q = r.at(f * DT); return { id: lines[i].id, x: q[0], d: q[1] }; }));
    path.forEach(function (row, f) { row.forEach(function (r, i) { var was = path[Math.max(0, f - 3)][i], n = Math.min(3, f); r.vd = n ? (r.d - was.d) / (n * DT) : 0; r.vx = n ? (r.x - was.x) / (n * DT) : 0; }); });
    return path;
  }
  // Open right now: nobody within three yards, nobody over the top of a deep ball, nobody in the throwing lane.
  function openness(run, path, frames, jobs, qb) {
    var cover = Object.keys(jobs).filter(function (id) { return jobs[id].type !== 'rush'; }), taken = [];
    var open = path[0].map(function (_, i) {
      var list = [], by = [];
      for (var n = 0; n < frames.length; n++) {
        var r = path[n][i], ok = true, F = frames[n], hit = null, low = 99;
        if (run[i].still) { list.push(false); by.push(null); continue; }
        for (var k = 0; k < cover.length; k++) {
          var p = F[cover[k]], gap = Math.hypot(p[0] - r.x, p[1] - r.d), job = jobs[cover[k]];
          if (gap < OPEN) { ok = false; if (gap < low) { low = gap; hit = { id: cover[k], how: 'near', gap: gap }; } }
          // Running deep into a deep defender who waits up there: the ball would come down where he stands. (Not a slant: it is
          // caught well in front of him.)
          else if (r.vd > 4 && (r.d > 9 || Math.abs(r.vx) < r.vd * 0.8) && job.type !== 'man' && job.deep && Math.abs(p[0] - r.x) <= 3.5 && p[1] >= r.d - 0.5 && p[1] - r.d <= (r.d > 9 ? 6 : 8)) { ok = false; hit = hit || { id: cover[k], how: 'top', gap: gap }; }
          else if (gap < 6 && r.d < 16) {
            var lx = r.x - qb[0], ld = r.d - qb[1], L = Math.hypot(lx, ld), along = ((p[0] - qb[0]) * lx + (p[1] - qb[1]) * ld) / L, side = Math.abs((p[0] - qb[0]) * ld - (p[1] - qb[1]) * lx) / L;
            if (along < L && along > 0 && side < 0.9) { ok = false; hit = hit || { id: cover[k], how: 'lane', gap: gap }; }
          }
        }
        list.push(ok); by.push(hit);
      }
      taken.push(by);
      return list;
    });
    return { open: open, who: taken };
  }
  // What a page asks about a rep. b: { frames, cov, open, who }.
  function answers2d(o, run, press, b) {
    var v = o.view, ready = run.map(function (r) { return r.ready; }), looks = [0];
    // When to look at whom: at each receiver in turn as he comes out of his break, but never longer than the rhythm
    // of the drop: off the first one after 1.2 seconds at the latest, then half a second each.
    ready.forEach(function (t, i) { looks.push(Math.max(looks[i] + 0.35, Math.min(t + 0.3, 1.2 + 0.5 * i))); });
    // A throw may leave a third of a second before he is out of his break. Not to a back: he has to be across the line.
    var lead = run.map(function (r) { return r.back ? 0.1 : 0.35; });
    var out = { built: o.built, frames: b.frames, cov: b.cov, ready: ready, press: press, label: o.label,
      // Thrown to a man who is free but not his turn yet.
      skipped: function (i, t) { return run[i].own !== undefined && t >= run[i].own - lead[i] && t < ready[i] - lead[i]; },
      at: function (i, t) { var q = run[i].at(t); return { x: v.x0 + q[0] * v.sx, y: o.los - q[1] * v.py }; },
      state: function (i, t) {
        if (t < ready[i] - lead[i]) return 'early';
        var from = Math.round(Math.max(t, ready[i]) / DT), sum = 0;
        for (var n = from; n < from + 9; n++) sum += b.open[i][Math.min(b.open[i].length - 1, n)] ? 1 : 0;
        return sum >= 5 ? 'open' : 'covered';
      },
      first: function (t) { for (var i = 0; i < ready.length; i++) if (out.state(i, t) === 'open') return i; return -1; },
      why: function (i, t) {
        var from = Math.round(Math.max(t, ready[i] - 0.3) / DT), seen = null;
        for (var n = from; n < from + 9 && !seen; n++) seen = b.who[i][Math.min(b.who[i].length - 1, n)];
        return seen || { id: Object.keys(b.frames[0])[0], how: 'near', gap: 3 };
      },
      // The gold ring is a help for the first three levels.
      scan: function (t) { if (level2d() > 3) return -1; for (var i = ready.length - 1; i > 0; i--) if (!run[i].still && t >= looks[i]) return i; return 0; },
      // Yards from him to the nearest defender in coverage.
      room: function (i, t) {
        var F = b.frames[clamp(Math.round(t / DT), 0, b.frames.length - 1)], q = run[i].at(t), jobs = o.built.jobs;
        return Object.keys(F).reduce(function (low, id) { return jobs[id] && jobs[id].type === 'rush' ? low : Math.min(low, Math.hypot(F[id][0] - q[0], F[id][1] - q[1])); }, 99);
      } };
    return out;
  }
  function level2d() { return (window.G && window.G.level) || (window.S && window.S.level) || 1; }
  // A rep that another engine played out (the 11v11 drives, offensive-line.js), judged by the same rules. o: as in
  // rep2d, with built: { jobs }, run (from run2d), frames ([{ id: [x, d] }, ...] in yards, one every 1/30 s), qb ([x, d])
  // and label(id), the letters on a defender.
  function rate2d(o) {
    var path = track2d(o.run, o.lines, o.frames.length + 12), seen = openness(o.run, path, o.frames, o.built.jobs, o.qb || [0, -5]), stop = Math.round((o.press - 0.1) / DT);
    var cov = seen.open.map(function (list, i) { return share2d(list, o.run[i].ready, stop) < 0.5; });
    return answers2d(o, o.run, o.press, { frames: o.frames, cov: cov, open: seen.open, who: seen.who });
  }
  // How much of the read he is open for, from the moment he comes out of his break.
  function share2d(list, ready, stop) {
    var from = Math.min(Math.round(ready / DT), stop - 6), to = Math.min(stop, from + 40), sum = 0;
    for (var n = from; n <= to; n++) if (list[n]) sum++;
    return sum / (to - from + 1);
  }
  function rep2d(o) {
    var b = o.built, v = o.view, ids = Object.keys(b.back), wide = on ? RULES.width / 2 : 80 / 3, press = o.press || 4;
    o.quick = b.blitzers > 0;
    var deepest = Math.min((o.los - 14) / v.py, o.ball ? o.ball + 9 : 99), FRAMES = Math.ceil((press + 2) / DT), run = run2d(o), path = track2d(run, o.lines, FRAMES + 12);
    var ready = run.map(function (r) { return r.ready; }), stop = Math.min(FRAMES, Math.round(Math.max(1.2, press - 0.1) / DT));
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
    // The middle linebacker of a Tampa 2 really runs down the middle.
    var jobsOf = SEVEN && b.coverage === 'Tampa 2' ? Object.assign({}, b.jobs, { LB1: deep(0, 15, 5) }) : b.jobs;
    // Two men who cross in one deep zone (Scissors): in this rep he goes with the one breaking in, or with the one breaking out.
    var pick = Math.random() < 0.5 ? 1 : -1;
    var best = null, began = performance.now();
    // Up to 40 tries, but never so long that the page stops for it: a slow phone takes the best one so far.
    for (var tries = 0; tries < 40 && (performance.now() - began < (o.ms || 90) || (best.bad >= 9 && performance.now() - began < (o.ms || 220))); tries++) {
      var rep = once();
      // Every receiver should be clearly open or clearly covered, so the picture is a fair question.
      var bad = rep.doubt + (o.none !== undefined && (rep.cov.indexOf(false) < 0) !== o.none ? 10 : 0);
      if (!best || bad < best.bad) { best = rep; best.bad = bad; }
      if (bad < 0.12) break;
    }
    return answers2d(o, run, press, best);

    // Each group takes whoever comes to it: of all the ways to pair its defenders with its receivers, the
    // one with the shortest total distance to where the receivers will be 0.4 s later. It switches only if
    // that beats keeping the men they have by half a yard or more, so a plain vertical stem keeps its man.
    function banjo(target, n, t, pos) {
      if (t < 0.6) return false;
      var at = function (rid) { return path[n].filter(function (r) { return r.id === rid; })[0]; };
      var declared = t >= 1.3 || groups.some(function (g) { return g.some(function (id) { var s = startOf(target[id]), r = at(target[id]); return r.d - s.d >= 4.5 || Math.abs(r.x - s.x) >= 2.5; }); });
      if (!declared) return false;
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
      var good = {}, fast = {}, bite = {}, hold = {}, frames = [], pos = {}, vel = {}, target = {}, switched = !groups.length, jobs = Object.assign({}, jobsOf), palms = (b.palms || []).slice(), jumped = [];
      ids.forEach(function (id) {
        good[id] = Math.random() < (o.sharp === undefined ? 0.6 : o.sharp); fast[id] = 0.97 + Math.random() * 0.06;
        // A safety who plays it badly comes up on a dig or a crosser now and then: the post behind him is open.
        bite[id] = !good[id] && jobs[id].type === 'zone' && jobs[id].deep && Math.abs(jobs[id].x) < 13.8 && /^(FS|SS|S\d)$/.test(id) && Math.random() < 0.6;
        pos[id] = b.back[id].slice(); pos[id][1] = Math.min(pos[id][1], deepest); vel[id] = [0, 0]; target[id] = b.jobs[id].target;
      });
      frames.push(copy(pos));
      for (var n = 1; n <= FRAMES; n++) {
        var t = n * DT, stood = copy(pos);
        if (!switched) switched = banjo(target, n - 1, t, pos);
        if (t > 0.5 && t < 1.8) palms = palms.filter(function (m) {
          var two = path[n].filter(function (r) { return r.id === m.two; })[0], one = path[n].filter(function (r) { return r.id === m.one; })[0];
          if (!(two.d < 6.5 && two.vx * m.side > 3)) return true;
          jobs[m.cb] = { type: 'man', target: m.two }; target[m.cb] = m.two; jumped.push(m.two);
          jobs[m.safety] = deep(one.x, 12, 8);
          // The man underneath leaves the flat to the corner and sinks under the curl.
          ids.forEach(function (id) { if (jobs[id].type === 'zone' && !jobs[id].deep && jobs[id].x * m.side > 6) jobs[id] = under(9.5 * m.side, 9, 5); });
          return false;
        });
        ids.forEach(function (id) {
          var job = jobs[id], me = pos[id], aim = null, speed = 0, push = 24;
          if (job.type === 'rush') return;
          if (job.type === 'man') {
            // He sees the break a moment late and until then runs on the way his man was going. A beaten man
            // needs longer, and he does not make the lost step up again.
            var late = good[id] ? 5 : 13, i = path[0].findIndex(function (r) { return r.id === target[id]; }), seen = path[Math.max(0, n - late)][i], real = path[n][i];
            var ahead = late * DT, x = seen.x + seen.vx * ahead, d = seen.d + seen.vd * ahead, off = Math.max(0.2, (b.back[id][1] - Math.max(0, startOf(target[id]).d)) * (1 - t / 1.5));
            aim = [x + (x < 0 ? 0.8 : -0.8), Math.max(1, d + off)]; speed = (good[id] ? 7.8 : 7.3) * fast[id]; push = good[id] ? 26 : 17;
            if (!good[id] && t > ready[i] - 0.2 && Math.hypot(me[0] - real.x, me[1] - real.d) < 3.4) speed = Math.max(1, Math.hypot(real.vx, real.vd) * 0.8);
          } else {
            // Zone: he reads the snap, gets to his spot, and takes whoever comes through it. A deep defender who does
            // it badly gives too much cushion; one underneath reacts late.
            var wait = good[id] ? 0.2 : job.deep ? 0.3 : 0.5;
            if (t >= wait) {
              var seenNow = path[Math.max(0, n - (good[id] ? 4 : job.deep ? 6 : 12))], under8 = bite[id] && t > 1 ? seenNow.filter(function (r) { return r.d > 7 && r.d < 17 && Math.abs(r.vx) > 3.5 && Math.abs(r.vd) < 4 && Math.abs(r.x - job.x) < job.half + 2; }) : [];
              if (under8.length) seenNow = seenNow.filter(function (r) { return under8.indexOf(r) >= 0 || r.d < 7; });
              if (jumped.length && !job.deep) seenNow = seenNow.filter(function (r) { return jumped.indexOf(r.id) < 0; });
              // The man who has the flat takes the one running into it, and stays with him: the corner route comes open behind.
              if (!job.deep && Math.abs(job.x) >= (on ? RULES.width : 160 / 3) * 0.24) {
                var side = Math.sign(job.x), into = seenNow.filter(function (r) { return r.d < 5 && r.x * side > 0 && Math.abs(r.x - job.x) < job.half + 4 && (r.vx * side > 3 || hold[id] === r.id); })[0];
                hold[id] = into ? into.id : null;
                if (into) seenNow = [into].concat(seenNow.filter(function (r) { return r.d > 7; }));
              }
              if (job.deep) {
                var cross = seenNow.filter(function (r) { return r.d > 7 && Math.abs(r.vx) > 2 && r.vd > 2 && Math.abs(r.x - job.x) <= job.half + 2; });
                if (cross.length === 2 && cross[0].vx * cross[1].vx < 0 && Math.hypot(cross[0].x - cross[1].x, cross[0].d - cross[1].d) < 9) {
                  var leave = cross[0].vx * (job.x < 0 ? 1 : -1) * pick > 0 ? cross[1] : cross[0];
                  seenNow = seenNow.filter(function (r) { return r !== leave; });
                }
              }
              var z = zoneAim(id, jobs, seenNow, good[id] || under8.length ? 1.6 : 3.8);
              aim = z.at; speed = (job.deep ? 7.4 : 6.6) * fast[id]; push = good[id] ? 22 : 16;
              // A deep corner stays over the widest man on his side until somebody comes into his zone.
              if (!z.who && job.deep && /^CB/.test(id)) {
                var edge = seenNow.reduce(function (far, r) { return r.x * job.x > 0 ? Math.max(far, Math.abs(r.x)) : far; }, 0) - 1;
                if (edge > Math.abs(aim[0])) aim = [Math.min(edge, Math.abs(job.x) + job.half) * (job.x < 0 ? -1 : 1), aim[1]];
              }
              // A corner with the flat gets to where the man is going, not to where he was.
              if (z.who && !job.deep) {
                var wideOut = seenNow.filter(function (r) { return r.id === z.who; })[0], pace = wideOut ? wideOut.vx * Math.sign(job.x) : 0;
                if (hold[id] === z.who && pace > 3) aim = [aim[0] + Math.sign(job.x) * Math.min(4.5, pace * 0.6), Math.max(aim[1], wideOut.d + 0.8)];
              }
              // A half safety leans to the man running up the sideline before he gets to him.
              if (!z.who && job.deep && job.half >= 13 && Math.abs(job.x) > 8) {
                var ups = seenNow.filter(function (r) { return r.x * job.x > 0 && r.d > 3 && r.vd > 4.5; }).map(function (r) { return r.x; });
                if (ups.length) aim = [(Math.min.apply(null, ups) + Math.max.apply(null, ups)) / 2 * 0.85, aim[1]];
              }
              if (!good[id] && z.who && !job.deep) { var w = path[n].filter(function (q) { return q.id === z.who; })[0]; if (Math.hypot(me[0] - w.x, me[1] - w.d) < 3.4) speed = 2.2; }
            }
          }
          var want = [0, 0];
          if (aim) {
            var dx = aim[0] - me[0], dd = aim[1] - me[1], far = Math.hypot(dx, dd), go = Math.min(speed, far * 5);
            if (far > 0.05) want = [dx / far * go, dd / far * go];
          }
          var ax = want[0] - vel[id][0], ad = want[1] - vel[id][1], jump = Math.hypot(ax, ad), most = push * DT;
          if (jump > most) { ax *= most / jump; ad *= most / jump; }
          vel[id] = [vel[id][0] + ax, vel[id][1] + ad];
          me[0] = clamp(me[0] + vel[id][0] * DT, -wide + 0.6, wide - 0.6); me[1] = Math.min(deepest, me[1] + vel[id][1] * DT);
        });
        // Two defenders never stand on one spot.
        ids.forEach(function (a, i) { ids.slice(i + 1).forEach(function (c) {
          if (b.jobs[a].type === 'rush' || b.jobs[c].type === 'rush') return;
          var dx = pos[c][0] - pos[a][0], dd = pos[c][1] - pos[a][1], gap = Math.hypot(dx, dd);
          if (gap >= 1.7) return;
          if (gap < 0.05) { dx = b.back[c][0] >= b.back[a][0] ? 1 : -1; dd = 0; gap = 1; }
          var by = Math.min(0.04, (1.7 - Math.min(gap, 1.7)) / 2 + 0.02), sa = b.jobs[a].type === 'man' ? 0 : 1, sc = b.jobs[c].type === 'man' ? 0 : 1;
          if (!sa && !sc) return;
          pos[a][0] -= dx / gap * by * sa * (sc ? 1 : 2); pos[a][1] -= dd / gap * by * sa * (sc ? 1 : 2);
          pos[c][0] += dx / gap * by * sc * (sa ? 1 : 2); pos[c][1] += dd / gap * by * sc * (sa ? 1 : 2);
        }); });
        // Making room for a teammate does not make anybody faster.
        ids.forEach(function (id) { var dx = pos[id][0] - stood[id][0], dd = pos[id][1] - stood[id][1], far = Math.hypot(dx, dd); if (far > 8 * DT) pos[id] = [stood[id][0] + dx * 8 * DT / far, stood[id][1] + dd * 8 * DT / far]; });
        frames.push(copy(pos));
      }
      var doubt = 0, seen = openness(run, path, frames, jobs, [0, -5]);
      var cov = seen.open.map(function (list, i) {
        var share = share2d(list, ready[i], stop);
        doubt += share < 0.5 ? share : 1 - share;
        // Reps where nobody should be open: he may not come open later either.
        if (o.none) for (var n = Math.min(stop, Math.round(ready[i] / DT) + 40); n <= stop; n++) if (list[n]) doubt += 0.02;
        return share < 0.5;
      });
      return { frames: frames, cov: cov, open: seen.open, who: seen.who, doubt: doubt };
    }
    function copy(p) { var c = {}; ids.forEach(function (id) { c[id] = p[id].slice(); }); return c; }
  }
  // Where the defenders are now. o: { rep (from rep2d), view, los, el (ms since the snap), press (ms until the
  // rush gets there), qb }.
  function defense2d(o) {
    var b = o.rep.built, v = o.view, qb = [(o.qb.x - v.x0) / v.sx, (o.los - o.qb.y) / v.py], last = o.rep.frames.length - 1, k = clamp(o.el / 1000 / DT, 0, last), i = Math.floor(k), u = k - i;
    var a = o.rep.frames[i], c = o.rep.frames[Math.min(last, i + 1)];
    return { shown: Object.keys(b.back).map(function (id) {
      var x, d, rusher = b.jobs[id].type === 'rush';
      if (rusher) {
        // He goes at the snap at a steady speed, slower on the easy levels, and gets there when the clock runs out.
        var from = b.back[id], far = Math.hypot(qb[0] - from[0], qb[1] - from[1]), press = o.press / 1000, wait = 0.3;
        var q = clamp((o.el / 1000 - wait) / (press - wait), 0, 1); q = q < 0.15 ? q * q / 0.3 : (q - 0.075) / 0.925;
        x = from[0] + (qb[0] + (from[0] < 0 ? -0.8 : 0.8) - from[0]) * q; d = from[1] + (qb[1] + 0.9 - from[1]) * q;
      } else { x = a[id][0] + (c[id][0] - a[id][0]) * u; d = a[id][1] + (c[id][1] - a[id][1]) * u; }
      return { id: id, rush: rusher, x: v.x0 + x * v.sx, y: o.los - d * v.py };
    }) };
  }
  // ---------------------------------------------------------------- The answer to a 2D rep
  // A throw is judged by the picture at the moment it leaves, not by how the rep ends: too early (he is not out of
  // his break), covered (by whom, and how) or open. o: { rep, p (the receiver thrown to, or 'away', 'run', 'sack',
  // 'clock'), el (ms since the snap), names (route names in read order), none (the answer when nobody is open) }.
  // Returns { right (he was open), first (and first in the order), ans (the receiver to throw to, or -1), cov (for the
  // rings), by (who covered him), text }.
  function judge2d(o) {
    var rep = o.rep, t = o.el / 1000, n = rep.ready.length, name = rep.label || position, who = function (i) { return '#' + (i + 1) + ' (' + o.names[i] + ')'; }, say = function (s) { return (Math.round(s * 10) / 10).toFixed(1) + 's'; };
    var now = rep.ready.map(function (_, i) { return rep.state(i, t); }), ans = now.indexOf('open'), when = t;
    // A man further up the order who only just came open does not make the throw wrong: it takes a moment to see him.
    if (now[o.p] === 'open') for (ans = 0; ans < o.p && !(now[ans] === 'open' && rep.state(ans, t - 0.6) === 'open'); ans++);
    // Nobody is open yet: the next one who comes open. After a sack: the first one who was.
    var from = function (i, a) { for (var s = Math.max(a, rep.ready[i]); s < rep.press - 0.15; s += 0.05) if (rep.state(i, s) === 'open') return s; return null; };
    var soon = function (a) { var best = -1, at = 99; for (var i = 0; i < n; i++) if (!rep.cov[i]) { var s = from(i, a); if (s !== null && s < at - 0.25) { best = i; at = s; } } return best < 0 ? null : { i: best, t: at }; };
    var out = { right: false, open: false, by: null, cov: now.map(function (s) { return s !== 'open'; }) };
    var wide = o.p === 'sack' || o.p === 'clock', next = null;
    // Nobody any more: who was open before, long enough to see him and throw (1 s for a man who was only open for a moment).
    var before = function () {
      var best = null;
      for (var i = 0; i < n; i++) for (var s = rep.ready[i], since = null; s < t; s += 0.05) {
        since = rep.state(i, s) === 'open' ? since === null ? s : since : null;
        if (since !== null && s - since >= (rep.cov[i] ? 1 : 0.6)) { if (!best || since < best.t) best = { i: i, t: since }; break; }
      }
      return best;
    };
    var past = false;
    if (wide || ans < 0) { next = soon(wide ? 0 : t); if (!next && !wide) past = !!(next = before()); if (next) { ans = next.i; when = next.t; } else ans = -1; }
    if (wide) out.cov = rep.cov.map(function (c, i) { return i !== ans; });
    out.ans = ans; out.when = when;
    var tail = ans < 0 ? (o.none || ' Nobody was open.') : next ? ' ' + who(ans) + (past ? ' was open at ' : ' came open at ') + say(when) + '.' : ' ' + who(ans) + ' was open.';
    if (wide) out.text = tail.trim();
    else if (o.p === 'away' || o.p === 'run') { out.right = ans < 0; out.text = ans < 0 ? '' : tail.trim(); }
    else if (now[o.p] === 'open') {
      out.open = true; out.right = true; out.first = o.p === ans;
      out.text = o.p === ans ? 'Correct! ' + who(ans) + ' was open first. The nearest defender was ' + Math.round(rep.room(ans, t)) + ' yards away.' : 'Complete to ' + who(o.p) + '. ' + who(ans) + ' was open first.';
    } else if (now[o.p] === 'early') { out.early = true; out.text = rep.skipped(o.p, t) ? 'Too early. Look at #1 first.' + (ans === o.p ? '' : tail) : 'Too early. ' + who(o.p) + ' was still in his route.' + (ans === o.p ? (past ? ' He was open at ' : ' He came open at ') + say(when) + '.' : tail); }
    else {
      var w = rep.why(o.p, t); out.by = w.id; out.how = w.how; out.gap = w.gap;
      out.text = (w.how === 'lane' ? 'Covered. The ' + name(w.id) + ' stood in the throwing lane to ' + who(o.p) + '.' : w.how === 'top' ? 'Covered. The ' + name(w.id) + ' was over the top of ' + who(o.p) + '.' : 'Covered. The ' + name(w.id) + ' was on ' + who(o.p) + '.') + (ans === o.p ? ' He came open at ' + say(when) + '.' : tail);
    }
    return out;
  }
  // After the throw the rep runs on for a moment: the ball flies, or the man who comes open later gets there. Then the
  // picture goes back to the moment that decided it, and stays: the throw, or when somebody came open.
  function after2d(o) {
    var rep = o.rep, flight = null, last = o.el;
    if (typeof o.p === 'number') { var a = rep.at(o.p, o.el / 1000), yards = Math.hypot((a.x - o.qb.x) / o.view.sx, (a.y - o.qb.y) / o.view.py); flight = { p: o.p, from: o.el, ms: 180 + yards / 22 * 1000 }; last = o.el + flight.ms + 60; }
    if (o.ver && o.ver.ans >= 0) last = Math.max(last, Math.min(o.ver.when * 1000 + 250, o.el + 1600));
    last = Math.min(last, (rep.frames.length - 1) * DT * 1000);
    var later = o.ver && o.ver.ans >= 0 && Math.abs(o.ver.when * 1000 - o.el) > 60;
    return { t0: performance.now(), el: o.el, last: last, rest: later ? Math.min(last, o.ver.when * 1000 + 120) : Math.min(last, o.el), flight: flight };
  }
  function later2d(a) {
    var t = a.el + performance.now() - a.t0;
    if (t <= a.last + 450) return Math.min(a.last, t);
    var u = clamp((t - a.last - 450) / 350, 0, 1);
    return a.last + (a.rest - a.last) * u * u * (3 - 2 * u);
  }
  function ball2d(g, o) {
    var f = o.after && o.after.flight;
    if (!f) return;
    var u = clamp((o.el - f.from) / f.ms, 0, 1), to = o.rep.at(f.p, (f.from + f.ms) / 1000), x = o.qb.x + (to.x - o.qb.x) * u, y = o.qb.y + (to.y - o.qb.y) * u;
    g.save(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5; g.setLineDash([2, 5]); g.beginPath(); g.moveTo(o.qb.x, o.qb.y); g.lineTo(x, y); g.stroke(); g.setLineDash([]);
    g.translate(x, y); g.rotate(Math.atan2(to.y - o.qb.y, to.x - o.qb.x)); g.scale(1, 0.62); g.fillStyle = '#8B4A1F'; g.strokeStyle = '#fff'; g.beginPath(); g.arc(0, 0, 5.8, 0, 7); g.fill(); g.stroke(); g.restore();
  }
  function ring2d(g, x, y, colour, r) { g.strokeStyle = colour; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r || 22, 0, 7); g.stroke(); }
  // Under the 2D field a coverage gets two sentences: what it was, and where to throw. The 3D card has room for the rest.
  // The diagram numbers the receivers, so a note says "#3" and not "Z". ids: the receivers in read order.
  function brief(note, ids, right) {
    var s = brief2(note), of = function (id) { return ids && ids.indexOf(id) >= 0 ? '#' + (ids.indexOf(id) + 1) : ''; };
    s = s.replace(/\bLB1\b/g, 'a linebacker').replace(/\bthen SS comes down to the flat and FS takes the middle/, 'then one comes down to the flat and the other takes the middle');
    s = s.replace(/\bthe center\b/g, function (t) { return of('C') ? of('C') + ' (the center)' : t; }).replace(/\b([XYZ])\b/g, function (t, id) { return of(id) || t; });
    // After a right throw only what it was: where to throw is what he just did.
    return right ? (s.match(/^.*?\.(?=\s|$)/) || [s])[0] : s;
  }
  function brief2(note) { var s = note.match(/[^.]+(?:\.(?!\s|$)[^.]*)*\.(?:\s|$)/g) || [note]; return s.length < 3 ? note : (s[0] + s[s.length - 1]).trim(); }
  // CB1 is shown as CB, S2 as S.
  function position(id) { return id === 'Nickel' ? 'N' : id.replace(/\d+$/, ''); }
  // "by": the defender who took the receiver away, ringed in red after the throw.
  function drawDefense2d(g, state, by) { state.shown.forEach(function (d) { dot(g, d.x, d.y, d.rush ? '#7F1D1D' : '#DC2626', d.rush ? 'R' : position(d.id), d.rush ? 12 : 11); if (by && d.id === by) ring2d(g, d.x, d.y, '#F87171', 17); }); }

  return { style: style, on: on, kind: kind, seven: SEVEN, IDS: IDS, of: of, setStyle: setStyle, bindSelect: bindSelect, RULES: RULES, spot: spot, toGo: toGo, toGoText: toGoText,
    CONCEPTS: CONCEPTS, COVERAGES: COVERAGES, FORMATIONS: FORMATIONS, SHAPES: SHAPES, CENTER: CENTER, BACK: BACK, build: build, preset: preset,
    myPlays: myPlays, saveMyPlays: saveMyPlays, myKeys: myKeys, isMine: isMine, randomMine: randomMine, mineActive: mineActive, setMineActive: setMineActive, pick: pick, zoneAim: zoneAim, owns: owns, inZone: inZone, rep2d: rep2d, run2d: run2d, rate2d: rate2d, lines2d: lines2d, judge2d: judge2d, brief: brief, after2d: after2d, later2d: later2d, ball2d: ball2d, ring2d: ring2d,
    play2d: play2d, field2d: field2d, endZone2d: endZone2d, lineup2d: lineup2d, defense2d: defense2d, drawDefense2d: drawDefense2d, position: position, dot: dot };
  }

  // QBFlag is the small-sided style of this page. While the page runs 11v11 it is 5v5, and "on" is false.
  var games = {};
  function of(kind) { return games[kind] || (games[kind] = game(kind)); }
  window.QBFlag = of(on ? style : '5v5');
})();
