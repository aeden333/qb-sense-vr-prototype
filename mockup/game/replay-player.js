// The replay controls of 3D Blitz Recognition and 3D Pocket Pressure, the same as in Read & Throw: pause
// (Space), half a second back or forward (← →), a slider to any moment, slow motion (S), the view (V) and
// Done. "Analyze" (A) on the result card opens the rep paused at its key moment. While a replay runs the
// controls take the place of the button bar (#bar).
//
//   const player = qbReplayPlayer({ replay, analyze, view, eyes, done });
//     replay(): the replay on screen ({ t, end }) or null; analyze(): opens the rep paused
//     view(): changes the view, returns the name of the other one; done(): ends the replay
//     eyes(): goes back to where the player looked during the rep
//   player.open(paused); player.close();
//   player.head(true): the player turned his head himself, so "My eyes" shows
//   player.frame(dt): once per picture, moves replay.t and returns by how much (negative when going back)
(function () {
  'use strict';
  var STEP = 0.5;
  var CSS = '#player{left:50%;transform:translateX(-50%);bottom:max(12px,env(safe-area-inset-bottom));width:min(640px,calc(100vw - 16px));display:flex;flex-wrap:wrap;gap:6px;justify-content:center}' +
    '#player[hidden],body.reviewing #bar,body.reviewing .setup{display:none !important}' +
    '#player button{flex:1 1 auto;white-space:nowrap;background:#1e293b;color:#fff;border:1px solid #475569;border-radius:6px;padding:8px 10px;font:inherit;font-weight:700;cursor:pointer}' +
    '#player #pause{background:#b45309;border-color:#f59e0b;min-width:112px}#player button.on{background:#166534;border-color:#22c55e}' +
    '#lookHint{flex:1 1 100%;text-align:center;font-size:12px;opacity:.85}#player #myEyes{flex:1 1 100%;background:#1d4ed8;border-color:#60a5fa;padding:4px 10px}' +
    '#lookHint[hidden],#player #myEyes[hidden]{display:none}body.reviewing canvas{cursor:grab}body.reviewing canvas:active{cursor:grabbing}' +
    '#seekRow{flex:1 1 100%;display:flex;align-items:center;gap:10px}#seek{flex:1;min-width:0;height:24px;margin:0;accent-color:#f59e0b}' +
    '#seekTime{font-variant-numeric:tabular-nums;font-weight:700;white-space:nowrap}' +
    '.touch #player{padding:8px;bottom:max(8px,env(safe-area-inset-bottom))}.touch #player button{min-height:44px;font-size:14px;padding:6px 8px}.touch #player #pause{min-width:72px}.touch #seek{height:32px}';

  window.qbReplayPlayer = function (drill) {
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    var box = document.createElement('div');
    box.id = 'player';
    box.className = 'panel';
    box.hidden = true;
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', 'Replay controls');
    box.innerHTML = '<div id="seekRow"><input id="seek" type="range" min="0" step="0.01" value="0" aria-label="Moment of the rep"><span id="seekTime"></span></div>' +
      '<span id="lookHint">Drag the field to look around</span><button id="myEyes" type="button" title="Look where you looked during the rep" hidden>My eyes<span class="desk"> (E)</span></button>' +
      '<button id="stepBack" type="button" title="Half a second back (←)">◀◀ Back</button>' +
      '<button id="pause" type="button"><span id="pauseText">Pause</span><span class="desk"> (Space)</span></button>' +
      '<button id="stepOn" type="button" title="Half a second forward (→)">Forward ▶▶</button>' +
      '<button id="playerSlow" type="button">Slow<span class="desk"> (S)</span></button>' +
      '<button id="playerView" type="button"><span id="viewText">Behind view</span><span class="desk"> (V)</span></button>' +
      '<button id="playerDone" type="button">Done</button>';
    document.body.appendChild(box);
    var $ = function (id) { return document.getElementById(id); };
    var analyzeButton = document.createElement('button');
    analyzeButton.type = 'button';
    analyzeButton.id = 'analyze';
    analyzeButton.innerHTML = 'Analyze<span class="desk"> (A)</span>';
    $('replayBtn').after(' ', analyzeButton);
    // On a phone held sideways the controls are one slim row that fades out while the replay runs.
    var phone = window.qbReplayPhone(document.getElementById('scene'));

    var paused = false, slow = false, shown = 0, resume = null;
    function paint() {
      var r = drill.replay();
      if (!r) return;
      phone.sync(true, !paused);
      $('pauseText').textContent = paused ? 'Play' : 'Pause';
      $('seek').max = r.end;
      $('seek').value = r.t;
      $('seekTime').textContent = Math.min(r.t, r.end).toFixed(1) + ' / ' + r.end.toFixed(1) + ' s';
      $('seek').setAttribute('aria-valuetext', r.t.toFixed(1) + ' seconds');
    }
    // By hand the replay stops on its last moment, instead of bringing the result card up.
    function go(t) { var r = drill.replay(); if (r) { r.t = Math.max(0, Math.min(r.end, t)); paint(); } }
    function pause(stop) {
      var r = drill.replay();
      if (!r) return;
      if (!stop && r.t >= r.end - 0.02) r.t = 0;
      paused = stop;
      paint();
    }
    function step(way) {
      var r = drill.replay();
      if (!r) return;
      if (way > 0 && r.t + STEP >= r.end) paused = true;
      go(r.t + way * STEP);
    }
    function setSlow() { slow = !slow; $('playerSlow').classList.toggle('on', slow); }
    var behind = false, turned = false;
    function head(on) { turned = on; $('lookHint').hidden = behind || turned; $('myEyes').hidden = behind || !turned; }
    function named(other) { $('viewText').textContent = other; behind = other === 'QB view'; head(turned); }
    function changeView() { named(drill.view()); }
    function myEyes() { if (turned && !behind) { drill.eyes(); head(false); } }
    function press(id, act) { $(id).addEventListener('click', function (e) { e.currentTarget.blur(); act(); }); }
    press('pause', function () { pause(!paused); });
    press('stepBack', function () { step(-1); });
    press('stepOn', function () { step(1); });
    press('playerSlow', setSlow);
    press('playerView', changeView);
    press('myEyes', myEyes);
    press('playerDone', function () { if (drill.replay()) drill.done(); });
    press('analyze', function () { drill.analyze(); });
    $('seek').addEventListener('input', function () {
      var t = Number($('seek').value);
      if (resume === null) resume = !paused;
      paused = true;
      go(t);
    });
    $('seek').addEventListener('change', function () {
      var r = drill.replay();
      if (resume && r && r.t < r.end) pause(false);
      resume = null;
      $('seek').blur();
    });
    // Before the drill's own keys: during a replay these belong to the controls.
    window.addEventListener('keydown', function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      var k = e.key.toLowerCase(), card = !$('resultPanel').classList.contains('hidden') && !analyzeButton.hidden, act = null;
      if (drill.replay()) {
        if (e.target === $('seek') && k.indexOf('arrow') === 0) return;
        act = { ' ': function () { pause(!paused); }, arrowleft: function () { step(-1); }, arrowright: function () { step(1); }, s: setSlow, v: changeView, e: myEyes }[k];
        if (act && e.repeat && k.indexOf('arrow') !== 0) act = function () {};
      } else if (card && k === 'a' && !e.repeat && !(e.target.matches && e.target.matches('input,select,textarea'))) act = function () { drill.analyze(); };
      if (!act) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      act();
    }, true);
    // Space would also press whichever button has the focus.
    window.addEventListener('keyup', function (e) { if (e.key === ' ' && drill.replay()) e.preventDefault(); }, true);

    return {
      open: function (stop, viewName) {
        paused = Boolean(stop);
        resume = null;
        shown = drill.replay().t;
        turned = false;
        named(viewName);
        box.hidden = false;
        document.body.classList.add('reviewing');
        paint();
      },
      close: function () { box.hidden = true; document.body.classList.remove('reviewing'); phone.sync(false, false); },
      head: head,
      // True while a finger on the field is only tapping it, so that a tap does not turn the head.
      still: phone.still,
      // "Analyze" is there whenever "Replay" is.
      card: function (has) { analyzeButton.hidden = !has; },
      frame: function (dt) {
        var r = drill.replay();
        if (!paused) { r.t = Math.min(r.end, r.t + dt * (slow ? 0.35 : 1)); paint(); }
        var moved = r.t - shown;
        shown = r.t;
        if (!paused && r.t >= r.end) r.over = true;
        return moved;
      },
    };
  };
})();
