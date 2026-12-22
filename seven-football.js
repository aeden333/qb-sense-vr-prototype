/* QB Sense VR: 7v7 football, the passing game played at 7-on-7 tournaments and summer leagues. Load it before
   flag-football.js, which runs both small-sided styles. This file only holds what 7v7 has of its own: the
   rules, the formations and routes, the plays, the defenses and how often each is called. All in yards.

   Tournaments write their own rules. These are the ones the Pylon 7on7, My7on7 and TAPPS rulebooks share, or
   the most common choice where they differ:
   - half a football field at full width: a 40-yard field and a 10-yard end zone. Every drive starts on the 40;
   - first downs at the 25 and the 10, then the goal line. Three downs each time (TAPPS gives four inside the 10);
   - the ball has to be out of the quarterback's hand 4 seconds after the snap. Too late is a loss of down;
   - nobody rushes, except that the defense has one blitz a game. Not on a snap from the 40, and not in overtime
     (My7on7). On a blitz the throw clock is off, and nobody may block;
   - overtime is one snap each from the 40, and the longest completion wins by a point;
   - one running clock for the whole game, so there is no halftime. The offense may put the ball on a hash;
   - five receivers. The center only snaps the ball, and the quarterback may not run past the line;
   - no blocking and no tackling: one hand on the ball carrier ends the play;
   - the clock runs the whole time and there are no timeouts;
   - touchdown 6, then 1 point from the 5 (the 3 at My7on7) or 2 points from the 10. */
window.QBSevenData = function () {
  'use strict';
  var RULES = { length: 40, width: 160 / 3, endZone: 10, start: 40, noRun: 0, goalLine: 5, downs: 3, passClock: 4, rushFrom: 0,
    touchdown: 6, safety: 0, sackLoss: 5, timeouts: 0, spikeInside: 0 };

  // Route shapes: [in, depth] from the receiver's spot, "in" toward the middle of the field.
  var SHAPES = {
    slant: [[0, 3], [14, 17]],
    flat: [[-1.5, 1], [-5, 2.5], [-9, 3.4]],
    hitch: [[0, 6], [0, 6.6], [0.4, 5.6]],
    stick: [[0, 5.5], [-1, 5.6], [-1.6, 5.2]],
    out: [[0, 8], [-8, 7.9]],
    'in': [[0, 6], [14, 6.3]],
    dig: [[0, 12], [19, 12.5]],
    curl: [[0, 12], [1.2, 10.2]],
    post: [[0, 11], [4.5, 18], [9, 28]],
    corner: [[0, 10], [-6, 17], [-9.5, 22]],
    go: [[-0.4, 6], [-0.8, 32]],
    seam: [[0.2, 6], [0.6, 30]],
    drag: [[1.5, 1.8], [8, 3.2], [25, 4.8]],
    cross: [[0, 4], [9, 10], [24, 15]],
    snag: [[0, 4], [3.2, 6.2], [3.4, 5.7]],
    whip: [[2, 3.4], [4, 4.4], [-4, 5]],
    comeback: [[0, 14], [-2.5, 11.5]],
    wheel: [[-2, 1.4], [-5, 2.8], [-6, 6.5], [-6.3, 28]],
    // Four Verticals with three receivers to one side: a seam that bends toward the middle, and the deep cross.
    bender: [[0.3, 6], [0.8, 12], [3.5, 17], [7, 30]],
    'deep cross': [[0, 5], [3, 10], [12, 15.5], [27, 18]]
  };
  // A back beside the quarterback: [toward his side, depth from the line].
  var BACK = {
    sit: [[-0.6, -2], [-1.4, 3.6], [-1.4, 4.6], [-1.3, 4.2]],
    flat: [[3, -3.6], [8, -0.4], [13, 2]],
    swing: [[2.5, -5.2], [7, -4], [12, -1.2], [15, 1]],
    angle: [[3, -3], [4.4, -0.5], [4, 1.4], [-2.5, 7]],
    out: [[0.6, 0], [1, 5.2], [8, 5.4]],
    wheel: [[3, -4.6], [9, -2], [13, 3], [13.5, 25]]
  };
  // Formations, with the strong side on the left: X widest, H inside him, Y the third man (or the slot on the
  // other side), Z wide on the other side, RB beside the quarterback or split out.
  var FORMATIONS = {
    doubles: { name: 'Doubles', align: { X: [-19, -0.5], H: [-11, -1.2], Y: [9, -1.2], Z: [19, -0.5], RB: [-3.2, -5] } },
    trips: { name: 'Trips', align: { X: [-20, -0.5], H: [-14, -1.2], Y: [-8, -1.2], Z: [18, -0.5], RB: [3.2, -5] } },
    bunch: { name: 'Bunch', align: { X: [-13.6, -1.8], H: [-11, -0.5], Y: [-8.4, -1.8], Z: [18, -0.5], RB: [3.2, -5] } },
    stack: { name: 'Stack', align: { X: [-15, -0.5], H: [-13.6, -2.3], Y: [9, -1.2], Z: [18, -0.5], RB: [-3.2, -5] } },
    empty: { name: 'Empty', align: { X: [-20, -0.5], H: [-13.5, -1.2], Y: [-7, -1.2], Z: [19, -0.5], RB: [10, -1.2] } }
  };
  function play(look, X, H, Y, Z, RB, order, note) { return { look: look, routes: { X: X, H: H, Y: Y, Z: Z, RB: RB }, order: order.split(' '), note: note }; }
  var CONCEPTS = {
    'Slant-Flat': play('doubles', 'slant', 'flat', 'flat', 'slant', 'sit', 'X H Z Y RB', 'Watch the flat defender: if he widens with H, throw the slant behind him. If he sits, throw the flat.'),
    Smash: play('doubles', 'hitch', 'corner', 'corner', 'hitch', 'sit', 'H X Y Z RB', 'High and low on the corner: if he sits on the hitch, throw the corner route behind him.'),
    Flood: play('trips', 'go', 'out', 'flat', 'dig', 'sit', 'H Y X Z RB', 'Three levels to one sideline: deep, 8 yards and flat. The defense rarely has three men there.'),
    Stick: play('trips', 'go', 'flat', 'stick', 'slant', 'sit', 'Y H Z RB X', 'Quick game: Y settles at 5 and H runs to the flat. Throw away from the defender who has to choose.'),
    Snag: play('bunch', 'snag', 'corner', 'flat', 'dig', 'swing', 'H X Y Z RB', 'A triangle: corner behind, snag in the window, flat in front. Throw off the flat defender.'),
    Mesh: play('doubles', 'post', 'drag', 'drag', 'comeback', 'swing', 'H Y RB Z X', 'Two drags cross over the middle. In man coverage the traffic frees one; in zone they settle in the holes.'),
    'Four Verticals': play('doubles', 'go', 'seam', 'seam', 'go', 'sit', 'H Y X Z RB', 'Find the deep safeties. One in the middle: throw the seam he leaves. Two: the back is open underneath.'),
    'Y-Cross': play('doubles', 'go', 'flat', 'cross', 'dig', 'swing', 'Y Z H RB X', 'Y crosses the whole field behind the linebackers, and the dig comes in behind him.'),
    Dagger: play('trips', 'dig', 'seam', 'drag', 'comeback', 'sit', 'X Y RB Z H', 'The seam pulls the safety up the field and the dig runs into the space he leaves.'),
    Drive: play('doubles', 'drag', 'dig', 'corner', 'curl', 'flat', 'X H RB Z Y', 'The drag runs under the dig. If the linebacker jumps the drag, the dig is behind him.'),
    'Curl-Flat': play('doubles', 'curl', 'flat', 'flat', 'curl', 'sit', 'X H Z Y RB', 'High and low on the flat defender: if he widens with the flat, throw the curl.'),
    'Shallow Cross': play('doubles', 'post', 'drag', 'dig', 'go', 'swing', 'H Y RB X Z', 'The shallow route pulls the linebackers down, and the dig comes in over them from the other side.'),
    Levels: play('trips', 'in', 'dig', 'seam', 'go', 'sit', 'X H RB Y Z', 'Two routes break in on top of each other, at 6 and at 12. Throw the one the linebacker leaves.'),
    Scissors: play('stack', 'post', 'corner', 'drag', 'curl', 'sit', 'H X Y Z RB', 'The post and the corner cross at 10 yards. Two deep defenders have to sort them out on the run.'),
    'Post-Wheel': play('doubles', 'post', 'wheel', 'drag', 'dig', 'sit', 'H X Y Z RB', 'The post pulls the corner inside and H runs up the sideline he left.'),
    'Bunch Rub': play('bunch', 'in', 'corner', 'flat', 'dig', 'flat', 'Y X H Z RB', 'The releases cross, so man defenders run into traffic. No blocking: the routes have to be real.'),
    Texas: play('doubles', 'go', 'dig', 'corner', 'curl', 'angle', 'RB H Z Y X', 'The back shows the flat, then breaks back inside his man, under the dig.'),
    'Empty Spacing': play('empty', 'hitch', 'snag', 'hitch', 'hitch', 'stick', 'Y H RB X Z', 'Five receivers settle across the field at 5 or 6. Find the space between two defenders.')
  };
  // The routes when three receivers line up on one side (Playbook page): go, bender, deep cross.
  CONCEPTS['Four Verticals'].trips = { X: 'go', H: 'bender', Y: 'deep cross', Z: 'go', RB: 'sit' };

  // ---------------------------------------------------------------- Defenses
  // Seven defenders, and all seven cover: corners CB1 (left) and CB2, the Nickel on the slot, linebackers LB1
  // and LB2, safeties FS and SS. "spots" and "jobs" work as in flag-football.js.
  function man(target, inside) { return { type: 'man', target: target, delay: 0.42, speed: 7.3, inside: inside === undefined ? 1 : inside }; }
  function deep(x, d, half) { return { type: 'zone', x: x, d: d, speed: 7, delay: 0.12, deep: true, half: half, reach: 7 }; }
  function under(x, d, half, carry) { return { type: 'zone', x: x, d: d, speed: 6.3, delay: 0.15, deep: false, half: half, reach: 5, carry: !!carry }; }
  function over(a, id, depth) { var x = a[id][0]; return [x - (x < 0 ? -1 : 1) * 0.8, depth]; }
  // The five who have a man each, with the two others given.
  function men(a, depth, rest) {
    return Object.assign({ CB1: over(a, 'X', depth), Nickel: over(a, 'H', depth), CB2: over(a, 'Z', depth), SS: over(a, 'Y', depth + 1),
      LB2: [a.RB[1] <= -3 ? a.RB[0] * 0.9 : over(a, 'RB', 0)[0], 5] }, rest);
  }
  function five(rest) { return Object.assign({ CB1: man('X'), Nickel: man('H'), CB2: man('Z'), SS: man('Y'), LB2: man('RB', 0.6) }, rest); }
  var COVERAGES = {
    'Cover 0': { rushers: 0, free: [], note: 'Cover 0: five defenders have a man each, and the other two sit in the middle at 6 and 10 yards. Nobody is deep, so one step past the last man is a touchdown. Work the corners and the flats, away from the two in the middle.',
      spots: function (a) { return men(a, 3, { LB1: [-1, 6], FS: [1, 9.5] }); },
      jobs: function () { return five({ LB1: under(-2, 6, 6), FS: under(2, 10, 7) }); } },
    // The one blitz of the game: the two free defenders of Cover 0 come, one from each side (once: see pick()).
    'Cover 0 Blitz': { rushers: 2, once: true, free: [], note: 'Cover 0 Blitz: the one blitz the defense gets in a game. Two defenders rush and nobody may block them, so there is no throw clock, only the two of them. The other five have a man each and nobody helps: throw the first man who wins, right away.',
      spots: function (a) { return men(a, 3, { LB1: [-3, 5], FS: [3, 5.5] }); },
      jobs: function () { return five({ LB1: { type: 'rush', via: [-3.4, 0.5] }, FS: { type: 'rush', via: [3.4, 0.5] } }); } },
    'Cover 1': { rushers: 0, free: [], note: 'Cover 1: man to man with one safety deep in the middle and LB1 robbing the short middle. Use crossing routes, rubs and throws outside the numbers.',
      spots: function (a) { return men(a, 5, { LB1: [-1, 5.5], FS: [0, 14] }); },
      jobs: function () { return five({ LB1: under(0, 6, 6), FS: deep(0, 16, 16) }); } },
    'Cover 1 Bracket': { rushers: 0, free: [], note: 'Cover 1 Bracket: man to man, and the two free defenders double X, one under him and one over him. Forget X and work the other four: nobody helps in the middle.',
      spots: function (a) { return men(a, 5, { LB1: [a.X[0] + 4, 6.5], FS: [a.X[0] + 6, 13] }); },
      jobs: function (a) { var x = a.X[0]; return five({ LB1: under(x + 4, 6, 5), FS: deep(x + 5, 15, 9) }); } },
    'Cover 2 Man': { rushers: 0, free: [], note: 'Cover 2 Man: five defenders play man underneath and each safety has a deep half. The deep ball is gone, so throw crossing routes and breaks away from the defender.',
      spots: function (a) { return Object.assign(men(a, 4, {}), { LB1: over(a, 'Y', 4.5), FS: [-12, 14], SS: [12, 14] }); },
      jobs: function () { return { CB1: man('X'), Nickel: man('H'), CB2: man('Z'), LB1: man('Y'), LB2: man('RB', 0.6), FS: deep(-13, 16, 13.6), SS: deep(13, 16, 13.6) }; } },
    'Cover 2': { rushers: 0, free: [], note: 'Cover 2: the corners have the flats, three defenders have the middle and each safety a deep half. The holes are behind the corners and deep between the safeties.',
      spots: function () { return { CB1: [-20, 5], Nickel: [-9, 5], LB1: [0, 5.5], LB2: [9, 5], CB2: [20, 5], FS: [-12.5, 13], SS: [12.5, 13] }; },
      jobs: function () { return { CB1: under(-20, 5.5, 6), Nickel: under(-9, 6.5, 5.5), LB1: under(0, 7, 4.5), LB2: under(9, 6.5, 5.5), CB2: under(20, 5.5, 6), FS: deep(-13, 16, 13.6), SS: deep(13, 16, 13.6) }; } },
    'Tampa 2': { rushers: 0, free: [], note: 'Tampa 2: Cover 2, but LB1 runs deep down the middle. That closes the hole between the safeties and opens the one he left, at 8 to 12 yards.',
      spots: function () { return { CB1: [-20, 5], Nickel: [-8, 5], LB1: [0, 6.5], LB2: [8, 5], CB2: [20, 5], FS: [-13, 14], SS: [13, 14] }; },
      jobs: function () { return { CB1: under(-20, 5.5, 6), Nickel: under(-8.5, 6, 6.5), LB1: under(0, 10, 5, true), LB2: under(8.5, 6, 6.5), CB2: under(20, 5.5, 6), FS: deep(-14, 17, 13), SS: deep(14, 17, 13) }; } },
    'Inverted Cover 2': { rushers: 0, free: [], note: 'Inverted Cover 2: the corners run to the deep halves and the safeties come down. It looks like Cover 3 before the snap. The hole is deep in the middle.',
      spots: function () { return { CB1: [-18.5, 8], Nickel: [-13, 5.5], LB1: [-4, 5], LB2: [4, 5], CB2: [18.5, 8], FS: [0, 12], SS: [11, 8] }; },
      jobs: function () { return { CB1: deep(-13.5, 16, 13.6), Nickel: under(-18, 5.5, 7.5), LB1: under(-6, 6, 5.5), LB2: under(6, 6, 5.5), CB2: deep(13.5, 16, 13.6), FS: under(0, 10, 6, true), SS: under(18, 5.5, 7.5) }; } },
    'Cover 3': { rushers: 0, free: [], note: 'Cover 3: three defenders deep and four underneath. Take the flats, the curls between the underneath defenders, and the seams beside the middle safety.',
      spots: function () { return { CB1: [-19, 8], Nickel: [-12, 5], LB1: [-4, 5], LB2: [4, 5], CB2: [19, 8], FS: [0, 14], SS: [11, 6.5] }; },
      jobs: function () { return { CB1: deep(-18, 15, 9), FS: deep(0, 16, 9.2), CB2: deep(18, 15, 9), Nickel: under(-17, 6, 7.5), LB1: under(-5, 6.5, 5.5), LB2: under(5, 6.5, 5.5), SS: under(17, 6, 7.5) }; } },
    'Cover 3 Cloud': { rushers: 0, free: [], note: 'Cover 3 Cloud: to the side with more receivers the corner takes the flat and a safety the deep third behind him. The flat is closed there, so look behind that corner or to the other side.',
      spots: function () { return { CB1: [-19, 5], Nickel: [-10, 5], LB1: [-2, 5.5], LB2: [7, 5], CB2: [19, 8], FS: [2, 14], SS: [-11, 13] }; },
      jobs: function () { return { CB1: under(-19.5, 5.5, 6), SS: deep(-17, 16, 9.6), FS: deep(0, 16, 9.2), CB2: deep(18, 15, 9), Nickel: under(-9.5, 6.5, 5.5), LB1: under(0, 6.5, 5), LB2: under(12, 6, 9) }; } },
    'Cover 3 Rotate': { rushers: 0, free: [], note: 'Cover 3 Rotate: two safeties deep before the snap, then SS comes down to the flat and FS takes the middle. Watch the safeties on your first step: if they spin, it is Cover 3.',
      spots: function () { return { CB1: [-19, 7], Nickel: [-11, 5], LB1: [-3.5, 5], LB2: [4.5, 5], CB2: [19, 7], FS: [-8.5, 13], SS: [8.5, 12] }; },
      jobs: function () { return { CB1: deep(-18, 15, 9), FS: deep(0, 16, 9.2), CB2: deep(18, 15, 9), Nickel: under(-17, 6, 7.5), LB1: under(-5, 6.5, 5.5), LB2: under(5, 6.5, 5.5), SS: Object.assign(under(16.5, 6.5, 8), { speed: 7.6, delay: 0.05 }) }; } },  // the rotating safety sprints down at the snap
    'Cover 4': { rushers: 0, free: [], note: 'Cover 4 (quarters): four defenders deep and three underneath. Do not force the deep ball. The flats are the soft spot, and so is the back.',
      spots: function () { return { CB1: [-19, 7.5], FS: [-7, 11.5], SS: [7, 11.5], CB2: [19, 7.5], Nickel: [-11, 5], LB1: [0, 5], LB2: [9, 5] }; },
      jobs: function () { return { CB1: deep(-19.5, 14, 6.8), FS: deep(-6.7, 14, 6.8), SS: deep(6.7, 14, 6.8), CB2: deep(19.5, 14, 6.8), Nickel: under(-13, 6, 6.5), LB1: under(0, 6.5, 6.5), LB2: under(13, 6, 6.5) }; } },
    'Cover 6': { rushers: 0, free: [], note: 'Cover 6: quarters to the side with more receivers, Cover 2 to the other. Throw short to the strong side, or behind the flat corner on the other side.',
      spots: function () { return { CB1: [-19, 7.5], FS: [-7, 11.5], SS: [12, 13], CB2: [19.5, 5], Nickel: [-12, 5], LB1: [-2, 5.5], LB2: [7, 5] }; },
      jobs: function () { return { CB1: deep(-19.5, 14, 6.8), FS: deep(-6.5, 14, 7), SS: deep(13.5, 16, 13.4), CB2: under(20, 5.5, 6), Nickel: under(-15, 6, 7.5), LB1: under(-2, 6.5, 6), LB2: under(9, 6.5, 5.5) }; } },
    Prevent: { rushers: 0, free: [], note: 'Prevent: four defenders stay very deep and three play in front of them. Take the short throws they give you, unless you need all of it.',
      spots: function () { return { CB1: [-19, 14], FS: [-7, 17], SS: [7, 17], CB2: [19, 14], Nickel: [-13, 8], LB1: [0, 8], LB2: [13, 8] }; },
      jobs: function () { return { CB1: deep(-19.5, 20, 6.8), FS: deep(-6.7, 21, 6.8), SS: deep(6.7, 21, 6.8), CB2: deep(19.5, 20, 6.8), Nickel: under(-14, 9, 7), LB1: under(0, 9, 7), LB2: under(14, 9, 7) }; } }
  };

  // ---------------------------------------------------------------- Play calls by situation
  // "noRun" is the goal line here: there is no no-run zone in a passing game.
  var PLAYS = {
    noRun: { 'Slant-Flat': 3, Stick: 3, Snag: 3, 'Bunch Rub': 3, Mesh: 2.5, Smash: 2.5, 'Empty Spacing': 2, Texas: 1.5, other: 0.15 },
    redZone: { Smash: 3, Snag: 3, 'Bunch Rub': 2.5, Mesh: 2.5, Scissors: 2, Flood: 2, 'Slant-Flat': 2, 'Post-Wheel': 1.5, Stick: 1.5, other: 0.6 },
    short: { Stick: 3, 'Slant-Flat': 3, Mesh: 2.5, 'Empty Spacing': 2, Snag: 2, 'Curl-Flat': 1.5, 'Shallow Cross': 1.5, Texas: 1.5, other: 0.5 },
    long: { Dagger: 3, 'Four Verticals': 2.5, 'Y-Cross': 2.5, Levels: 2, Flood: 2, Scissors: 2, Drive: 1.5, 'Post-Wheel': 1.5, other: 0.5 },
    hurry: { 'Four Verticals': 2.5, 'Y-Cross': 2, Dagger: 2, Flood: 2, Scissors: 2, Smash: 1.5, 'Post-Wheel': 1.5, other: 0.6 },
    lastPlay: { 'Four Verticals': 6, Scissors: 2, 'Post-Wheel': 2, Flood: 1, other: 0.1 }
  };
  var CALLS = {
    base: { 'Cover 3': 1.6, 'Cover 4': 1.4, 'Cover 2': 1.3, 'Cover 1': 1.3, Prevent: 0.15, 'Cover 0': 0.6, 'Inverted Cover 2': 0.7 },
    noRun: { 'Cover 0': 4, 'Cover 1': 2.5, 'Cover 1 Bracket': 1.5, 'Cover 2': 1.5, 'Cover 4': 1.2, Prevent: 0, 'Tampa 2': 0.3, 'Inverted Cover 2': 0.3, other: 0.7 },
    redZone: { 'Cover 0': 2, 'Cover 1': 2, 'Cover 4': 2, 'Cover 2': 1.6, 'Cover 1 Bracket': 1.5, Prevent: 0, other: 1 },
    short: { 'Cover 1': 2.5, 'Cover 0': 1.5, 'Cover 2 Man': 1.5, 'Cover 2': 1.5, 'Cover 3': 1.5, Prevent: 0, other: 0.7 },
    long: { 'Cover 4': 2.2, 'Tampa 2': 2, 'Cover 3': 2, 'Cover 6': 1.6, 'Cover 2 Man': 1.6, 'Cover 0': 0.2, Prevent: 0.6, other: 0.8 },
    hurry: { 'Cover 4': 2, 'Tampa 2': 2, 'Cover 3': 2, 'Cover 2 Man': 1.5, 'Cover 0': 0.2, Prevent: 1.2, other: 0.7 },
    lastPlay: { Prevent: 5, 'Cover 4': 3, 'Cover 3': 1.5, other: 0.05 }
  };
  return { RULES: RULES, SHAPES: SHAPES, BACK: BACK, FORMATIONS: FORMATIONS, CONCEPTS: CONCEPTS, COVERAGES: COVERAGES, PLAYS: PLAYS, CALLS: CALLS };
};
