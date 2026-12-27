// Keeps the 3D drills smooth on slower phones and computers (three.js r128 and newer).
//
//   const smooth = window.qbSmooth(renderer);
//   smooth.frame(ms);          // once per picture while the drill moves, before drawing it
//
// When pictures come too slowly, the view is drawn with fewer pixels (on a large screen a little under one per
// point of the screen at most, on a phone never fewer than one). If that does not help, because the processor is the limit or the phone is saving its
// battery, the full sharpness comes back and stays.
(function () {
  'use strict';
  var KEY = 'qbsense_sharpness';
  window.qbSmooth = function (renderer) {
    var full = renderer.getPixelRatio(), levels = [full];
    if (full > 1.3) levels.push(1 + (full - 1) / 2);
    if (full > 1) levels.push(1);
    if (Math.min(window.innerWidth, window.innerHeight) >= 600) levels.push(0.8);
    var level = 0, settled = levels.length < 2, before = 0, count = 0, total = 0, skip = 10;
    function go(next) { level = next; renderer.setPixelRatio(levels[level]); count = total = 0; skip = 5; }
    // What worked earlier in this visit is used from the start.
    try { var known = Number(sessionStorage.getItem(KEY)); if (known > 0 && known < levels.length) go(known); } catch (error) {}
    return {
      frame: function (ms) {
        // Browsers slow down pages in the background: those pictures do not count.
        if (settled || !(ms > 0 && ms < 250) || !document.hasFocus()) return;
        if (skip > 0) { skip--; return; }
        count++;
        total += ms;
        if (count < 45) return;
        var average = total / count;
        count = total = 0;
        if (before && average < before * 0.85) {
          try { sessionStorage.setItem(KEY, String(level)); } catch (error) {}
          before = 0;
        }
        if (average < 21) return;
        if (level < levels.length - 1) { if (!before) before = average; go(level + 1); return; }
        settled = true;
        if (before) go(0);
      },
    };
  };
})();
