// Situational play calls and defenses for Red-Zone, Two-Minute and Game Situations (2D and 3D).
// QBCalls.pick(sit) returns { concept, coverage, blitz }, weighted by where the ball is, the down
// and distance, the clock and the score, the way offenses and defenses usually call them.
//   sit = { ball: yards to the opponent's goal line, down: 1-4, toGo: yards, clock: seconds left,
//           deficit: offense score minus defense score (negative = trailing) }
// The weights are coaching tendencies for a training drill, not league statistics.
(function () {
  'use strict';

  var CONCEPTS = ['Slant-Flat', 'Slants', 'Flood', 'Levels', 'Four Verticals', 'Mesh', 'Spacing', 'Smash',
    'Dagger', 'Curl-Flat', 'Stick', 'Y-Cross', 'China', 'Shallow Cross', 'Scissors', 'Drive', 'Post-Wheel', 'Post-Dig',
    // Red-zone concepts (only called inside the 20 and at the goal line).
    'Snag', 'Bunch Rub', 'Y-Option', 'Fade-Out'];
  var COVERAGES = ['Man', 'Cover 0', 'Cover 1', 'Cover 2', 'Tampa 2', 'Cover 3', 'Cover 3 Cloud', 'Cover 4', 'Cover 2 Man', 'Cover 3 Match',
    'Cover 6', 'Cover 4 Palms', 'Fire Zone', 'Simulated Blitz', 'Cover 3 Rotate', 'Cover 1 Robber', 'Corner Blitz', 'Prevent'];

  // Concept tendencies. A situation's table multiplies every concept's weight; concepts it leaves
  // out get its "other" weight.
  var PLAYS = {
    // Inside the 5: quick throws and rubs, no room for deep or developing routes.
    goalLine: { other: 0.15, Slants: 3, 'Slant-Flat': 3, Stick: 3, Mesh: 2.5, Spacing: 2, Smash: 2, China: 2, Flood: 1, 'Shallow Cross': 1, 'Bunch Rub': 3, 'Y-Option': 2.5, Snag: 2.5, 'Fade-Out': 2 },
    // 6 to 20: the field shrinks, so high-low and pick concepts, fades and corners.
    redZone: { other: 0.3, Smash: 3, Scissors: 2, Stick: 3, Mesh: 2.5, Slants: 2, 'Slant-Flat': 2, Spacing: 2, China: 2, Flood: 2, 'Y-Cross': 1.5, 'Shallow Cross': 1.5, 'Curl-Flat': 1, Drive: 1.5, 'Post-Wheel': 1.5, 'Post-Dig': 1, Snag: 3, 'Bunch Rub': 2.5, 'Y-Option': 2, 'Fade-Out': 2 },
    // Own 10 and in: safe, quick throws that keep the ball out of the end zone.
    backedUp: { other: 0.3, 'Slant-Flat': 3, 'Curl-Flat': 3, Spacing: 2.5, Stick: 2.5, Slants: 2, Smash: 1, Mesh: 1, 'Four Verticals': 0.1, Dagger: 0.3, 'Y-Cross': 0.3, 'Post-Wheel': 0.2, 'Post-Dig': 0.3 },
    // 1 to 3 yards to go: win quickly at the sticks.
    short: { other: 0.4, 'Corner Blitz': 1.5, 'Cover 1 Robber': 1.2, Slants: 3, Stick: 3, Mesh: 2.5, 'Slant-Flat': 2.5, Spacing: 2, China: 2, 'Shallow Cross': 1.5, 'Four Verticals': 0.2, Drive: 1.5 },
    // 3rd or 4th and 8 or more: routes that get past the sticks.
    long: { other: 0.3, Dagger: 3, Scissors: 2.5, Levels: 3, 'Y-Cross': 2.5, Flood: 2, 'Four Verticals': 2, 'Shallow Cross': 1.5, Smash: 1.5, 'Curl-Flat': 0.5, 'Slant-Flat': 0.4, Spacing: 0.4, Drive: 2, 'Post-Wheel': 1.5, 'Post-Dig': 2.5 },
    // Trailing or tied with 2:00 or less: sideline routes that stop the clock, and chunk plays.
    hurry: { other: 0.6, Smash: 2, Scissors: 1.5, Flood: 2, 'Curl-Flat': 1.5, China: 1.5, Dagger: 1.5, Levels: 1.5, 'Four Verticals': 1.5, 'Slant-Flat': 1.2, Mesh: 0.6, 'Shallow Cross': 0.6, Slants: 0.7, 'Post-Wheel': 1.5, Drive: 0.8, 'Post-Dig': 1.2 },
    // Under 0:30 and outside field-goal range: get out of bounds or get a big gain.
    lastChance: { other: 0.3, Flood: 2.5, Scissors: 1.5, Smash: 2, 'Four Verticals': 2.5, Dagger: 2, China: 1.5, Levels: 1.2, 'Post-Wheel': 2, 'Post-Dig': 1.2 },
    // Last snap from far out and a touchdown needed: everybody goes deep.
    hailMary: { other: 0.03, 'Four Verticals': 10, Flood: 0.4 },
    // Leading late: keep the clock moving with completions in bounds.
    protect: { other: 0.6, 'Curl-Flat': 2, Spacing: 2, Stick: 2, Mesh: 1.5, 'Shallow Cross': 1.5, 'Four Verticals': 0.3, Drive: 1.5, 'Post-Wheel': 0.3, 'Post-Dig': 0.4 },
  };

  // Coverage tendencies, the same way.
  var DEFENSES = {
    goalLine: { other: 0.3, 'Cover 0': 3, 'Cover 1': 3, Man: 2.5, 'Cover 2 Man': 2, 'Fire Zone': 1.5, 'Simulated Blitz': 1, 'Cover 3 Match': 1, 'Cover 4': 0.2 },
    redZone: { other: 0.6, 'Cover 3 Cloud': 1.2, 'Cover 1 Robber': 1.5, 'Corner Blitz': 1.2, 'Cover 1': 3, 'Cover 3 Match': 2, 'Cover 2 Man': 2, Man: 1.5, 'Cover 0': 1.5, 'Cover 4 Palms': 1.5, 'Fire Zone': 1.2, 'Simulated Blitz': 1.2, 'Cover 4': 0.4 },
    backedUp: { other: 0.8, 'Cover 3 Cloud': 1.5, 'Cover 1': 2, 'Cover 3': 2, 'Fire Zone': 1.5, 'Cover 0': 1.5, Man: 1.5, 'Cover 4': 0.6 },
    short: { other: 0.4, 'Corner Blitz': 1.5, 'Cover 1 Robber': 1.2, 'Cover 0': 2.5, 'Cover 1': 2.5, Man: 2, 'Cover 2 Man': 1.5, 'Fire Zone': 1.5, 'Simulated Blitz': 1.2, 'Cover 4': 0.4 },
    long: { other: 0.7, Prevent: 1, 'Tampa 2': 1.8, 'Cover 3 Cloud': 1.2, 'Cover 3 Rotate': 1.8, 'Cover 1 Robber': 1.2, 'Cover 3': 2, 'Cover 2 Man': 2, 'Fire Zone': 2, 'Simulated Blitz': 2, 'Cover 4 Palms': 1.5, 'Cover 6': 1.5, 'Cover 1': 1.5, 'Cover 0': 0.6 },
    // Defense ahead with 2:00 or less: keep everything in front, few blitzes.
    hurry: { other: 0.5, Prevent: 20, 'Tampa 2': 2.5, 'Cover 3 Cloud': 1.5, 'Cover 3 Rotate': 1.5, 'Corner Blitz': 0.4, 'Cover 2': 2.5, 'Cover 4': 2.5, 'Cover 3': 2, 'Cover 6': 2, 'Cover 4 Palms': 1.5, 'Cover 2 Man': 1.5, 'Cover 3 Match': 1.5, 'Cover 0': 0.2, 'Fire Zone': 0.5 },
    // Last play of the half or game from distance: prevent, deep and soft.
    prevent: { other: 0.05, Prevent: 700, 'Cover 4': 5, 'Cover 2': 2, 'Tampa 2': 2, 'Cover 3': 1.5, 'Cover 6': 1.5, 'Cover 4 Palms': 1 },
    // Defense trailing late: it needs the ball back, so it pressures and plays man.
    needStop: { other: 0.6, 'Corner Blitz': 1.8, 'Cover 1 Robber': 1.5, 'Cover 0': 2, 'Cover 1': 2.5, Man: 2, 'Fire Zone': 2, 'Simulated Blitz': 1.5, 'Cover 2 Man': 1.5 },
  };

  // How many extra rushers each coverage brings (for the 2D drills' blitz count).
  var BLITZ = { 'Cover 0': [2, 3], 'Fire Zone': [1, 1], 'Simulated Blitz': [0, 1], Man: [0, 1], 'Cover 1': [0, 1], 'Cover 2 Man': [0, 0],
    'Cover 3 Match': [0, 1], 'Cover 3': [0, 1], 'Cover 3 Cloud': [0, 0], 'Cover 2': [0, 0], 'Tampa 2': [0, 0], 'Cover 4': [0, 0], 'Cover 6': [0, 0], 'Cover 4 Palms': [0, 0],
    // The corner is the blitzer in a corner blitz, and the disguises send no extra rushers.
    'Cover 3 Rotate': [0, 0], 'Cover 1 Robber': [0, 0], 'Corner Blitz': [0, 0], Prevent: [0, 0] };

  function situations(s) {
    var out = [], ball = s.ball, toGo = Math.min(s.toGo, ball), late = s.clock !== undefined && s.clock <= 120;
    var fieldGoalRange = ball <= 35;
    if (ball <= 5) out.push('goalLine');
    else if (ball <= 20) out.push('redZone');
    if (ball >= 90) out.push('backedUp');
    if (toGo <= 3 && s.down >= 2) out.push('short');
    else if (toGo >= 8 && s.down >= 3) out.push('long');
    if (late && s.deficit !== undefined) {
      if (s.deficit <= 0) out.push('hurry');
      else out.push('protect');
      if (s.deficit <= 0 && s.clock <= 30 && !fieldGoalRange) out.push('lastChance');
      if (s.deficit < 0 && s.clock <= 8 && ball >= 30) out.push('hailMary');
    }
    return out;
  }

  function defenses(s) {
    var out = situations(s).filter(function (k) { return DEFENSES[k]; });
    var late = s.clock !== undefined && s.clock <= 120;
    // "hurry" above is about the offense; flip it for a defense that is behind.
    if (late && s.deficit > 0) out.push('needStop');
    if (s.prevent && s.ball > 25 && Math.random() < 0.6) return ['prevent'];
    if (s.clock !== undefined && s.clock <= 8 && s.ball >= 30 && s.deficit < 0 && s.deficit >= -8) out = ['prevent'];
    return out;
  }

  // Prevent is for the end of a half or game: on any other snap it hardly ever comes up, and never inside the 20.
  var RARE = { Prevent: 0.04 };
  function weigh(names, tables, keys) {
    return names.map(function (name) {
      var w = RARE[name] || 1;
      if (RARE[name] && (keys.indexOf('redZone') >= 0 || keys.indexOf('goalLine') >= 0)) return 0;
      keys.forEach(function (k) { var t = tables[k]; w *= t[name] !== undefined ? t[name] : t.other; });
      return w;
    });
  }

  function draw(names, weights, avoid) {
    var total = 0, i;
    var w = weights.map(function (x, j) { return names[j] === avoid && names.length > 1 ? x * 0.25 : x; });
    for (i = 0; i < w.length; i++) total += w[i];
    var r = Math.random() * total;
    for (i = 0; i < w.length; i++) { r -= w[i]; if (r <= 0) return names[i]; }
    return names[names.length - 1];
  }

  var last = { concept: null, coverage: null };

  // concepts / coverages: optional lists to choose from (defaults: every concept / coverage).
  var RED_ZONE_ONLY = { Snag: 1, 'Bunch Rub': 1, 'Y-Option': 1, 'Fade-Out': 1 };
  function pick(s, concepts, coverages) {
    var inside = situations(s).some(function (k) { return k === 'goalLine' || k === 'redZone'; });
    concepts = concepts || CONCEPTS.filter(function (c) { return inside || !RED_ZONE_ONLY[c]; });
    coverages = coverages || COVERAGES;
    var concept = draw(concepts, weigh(concepts, PLAYS, situations(s).filter(function (k) { return PLAYS[k]; })), last.concept);
    var coverage = draw(coverages, weigh(coverages, DEFENSES, defenses(s)), last.coverage);
    last = { concept: concept, coverage: coverage };
    var range = BLITZ[coverage] || [0, 1];
    var blitz = range[0] + Math.floor(Math.random() * (range[1] - range[0] + 1));
    return { concept: concept, coverage: coverage, blitz: blitz, situations: situations(s) };
  }

  window.QBCalls = { pick: pick, situations: situations, CONCEPTS: CONCEPTS, COVERAGES: COVERAGES };
})();
