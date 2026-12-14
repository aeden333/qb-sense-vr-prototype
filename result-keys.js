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
];

// Drills with both a 2D diagram and a 3D view are labelled with the view the session used.
// Older records have no "view": a 3D Two-Minute or Red-Zone session said so in its concept, and
// Game Situations had no 3D view before the field existed.
var QB_BOTH_VIEWS = ['Red-Zone Decisions', 'Two-Minute Drill', 'Game Situations'];
// A session of 5v5 flag football or 7v7 says so; anything else is 11v11.
window.drillLabel = function (name, record) {
  var flag = record.style === '5v5' || record.style === '7v7' ? record.style : '';
  if (QB_BOTH_VIEWS.indexOf(name) < 0) return flag ? name + ' (' + flag + ')' : name;
  var view = record.view || (/\(3D\)/.test(record.concept || '') ? '3D' : '2D');
  return name + ' (' + (flag ? flag + ', ' : '') + view + ')';
};
