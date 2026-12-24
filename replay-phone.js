// Replays on a phone held sideways, in Read & Throw (also inside the drives), 3D Pocket Pressure and 3D
// Blitz Recognition. The screen is short, so the replay controls (#player) are one slim row there, and they
// fade out while the replay runs: a tap on the field brings them back (or puts them away). While the replay
// is paused they stay until the player taps the field. Everywhere else nothing changes, also not on a
// computer in a small window or in a drive's 3D view (it has the .touch layout too, but also says .computer).
//
//   const phone = qbReplayPhone(canvas);
//     phone.sync(on, playing): the state of the replay, after every change (cheap, may be called every picture);
//                              returns true while the field should be kept clear (sideways phone, replay on)
//     phone.still(e): true while a finger on the field has not moved enough to be a drag (so a tap does not
//                     turn the head)
(function () {
  'use strict';
  var SIDEWAYS = '(orientation: landscape) and (max-height: 520px)';
  var AWAY_AFTER = 2500, DRAG = 8;
  var icon = function (path) { return 'url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' viewBox=\'0 0 24 24\' fill=\'%23fff\'%3E%3Cpath d=\'' + path + '\'/%3E%3C/svg%3E")'; };
  var ON = '.touch.reviewing:not(.computer)', AT = ON + ' #player';
  var CSS = '@media ' + SIDEWAYS + '{' +
    AT + '{width:min(700px,calc(100vw - 16px));box-sizing:border-box;flex-wrap:nowrap;align-items:center;gap:6px;padding:4px 6px;bottom:max(8px,env(safe-area-inset-bottom));background:rgba(10,22,40,.74);transition:opacity .2s}' +
    // Inside a drive the page around this one knows the safe area; this keeps the row off the iPhone's home bar.
    ON + '.hud #player{bottom:max(16px,env(safe-area-inset-bottom))}' +
    AT + '.quiet{opacity:0;pointer-events:none}' +
    AT + ' button{order:3;flex:none;min-width:44px;min-height:42px;padding:4px 9px;font-size:13px}' +
    // The words stay in the page (screen readers, translations); the eye gets the usual signs.
    AT + ' #stepBack,' + AT + ' #pause,' + AT + ' #stepOn{order:1;width:46px;min-width:46px;padding:0;font-size:0;background-position:center;background-repeat:no-repeat;background-size:22px}' +
    AT + ' #stepBack{background-image:' + icon('M12 5v14L2 12zM22 5v14L12 12z') + '}' +
    AT + ' #stepOn{background-image:' + icon('M2 5v14l10-7zM12 5v14l10-7z') + '}' +
    AT + ' #pause{background-image:' + icon('M6 4h4v16H6zM14 4h4v16h-4z') + '}' +
    AT + '.paused #pause{background-image:' + icon('M7 4v16l13-8z') + '}' +
    AT + ' #seekRow{order:2;flex:1 1 0;min-width:0;gap:8px}' +
    AT + ' #seekTime{font-size:12px}' +
    AT + ' #lookHint{display:none}' +
    AT + ' #myEyes{position:absolute;left:0;bottom:calc(100% + 6px);flex:none;min-height:36px;padding:4px 12px}' +
    '}' +
    '@media ' + SIDEWAYS + ' and (max-width:640px){' + AT + '{gap:4px}' + AT + ' button{padding:4px 6px;font-size:12px}' + AT + ' #seekTime{font-size:11px}}';

  window.qbReplayPhone = function (canvas) {
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    var box = document.getElementById('player'), sideways = window.matchMedia(SIDEWAYS);
    var on = false, playing = false, timer = 0, down = null;
    var phone = function () { return sideways.matches && Boolean(box.closest('.touch')) && !box.closest('.computer'); };
    function show(yes) {
      clearTimeout(timer);
      box.classList.toggle('quiet', !yes);
      if (yes && on && playing) timer = setTimeout(function () { if (on && playing) show(false); }, AWAY_AFTER);
    }
    function wake() { if (on) show(true); }
    ['pointerdown', 'click', 'input', 'change', 'focusin'].forEach(function (name) { box.addEventListener(name, wake); });
    window.addEventListener('keydown', wake, true);
    function moved(e) {
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) >= DRAG) down.moved = true;
      return !down || down.moved;
    }
    canvas.addEventListener('pointerdown', function (e) { down = { x: e.clientX, y: e.clientY, moved: false }; });
    canvas.addEventListener('pointermove', moved);
    // On the click, not when the finger lifts: the click that follows a lift could press a button that just came back.
    canvas.addEventListener('click', function (e) {
      var tap = !moved(e);
      down = null;
      if (on && tap && phone()) show(box.classList.contains('quiet'));
    });
    return {
      sync: function (nowOn, nowPlaying) {
        if (nowOn !== on || nowPlaying !== playing) {
          on = nowOn;
          playing = nowPlaying;
          box.classList.toggle('paused', on && !playing);
          show(true);
        }
        return on && phone();
      },
      still: function (e) { return !moved(e) && e.pointerType !== 'mouse'; },
    };
  };
})();
