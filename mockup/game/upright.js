// The 2D drills on a phone held upright: while a session runs, the field comes first. The page's header, the
// introduction and the coaching cues step aside, the field goes from edge to edge, and the button for the next
// step (Snap, Next rep) stays on screen. Everything comes back when the session ends. Only a small Back to
// drills stays, because the app on the home screen has no back button of its own.
// Not sideways, not on tablets and computers, and not in the full-screen 3D view (#game.fs), which has its own layout.
(function () {
  'use strict';
  var ON = 'main:has(> #game:not(.hidden):not(.fs))', GAME = ON + ' > #game', rules = [
    'body:has(#game:not(.hidden):not(.fs)) > header,body:has(#game:not(.hidden):not(.fs)) > .qb-brand-bar,' + ON + ' > .card:not(#game),' + ON + ' > .qb-tabs-wrap{display:none}',
    ON + '{padding:max(6px,env(safe-area-inset-top)) 8px max(10px,env(safe-area-inset-bottom))}',
    ON + ' > .qb-back{position:static;margin:0 0 6px;padding:3px 12px 3px 3px;gap:7px;font-size:11px;box-shadow:none}',
    ON + ' > .qb-back .qb-back-ic{width:26px;height:26px}',
    GAME + '{display:flex;flex-direction:column;margin:0;padding:0;border:0;border-radius:0;background:none;box-shadow:none}',
    // In order: the numbers, the situation, the field, the clock, the buttons, then the words about the last rep.
    GAME + ' > *{order:9}',
    GAME + ' > .fsbar{order:0}' + GAME + ' > .stats{order:1;gap:2px 12px;margin-bottom:5px;font-size:12px}' + GAME + ' > .stats b{font-size:15px}',
    GAME + ' > #clkS,' + GAME + ' > #situation,' + GAME + ' > #sit{order:2;margin-bottom:4px!important;font-size:14px!important;line-height:1.3}',
    GAME + ' > canvas{order:3;width:calc(100% + 16px);max-width:none;margin:0 -8px;border-radius:0}',
    GAME + ' > #wrap3d{order:3}' + GAME + ' > .clock{order:4;margin:8px 0}' + GAME + ' > .qb-aud{order:5}',
    // The big button keeps its place while the others come and go: only those that can be used now are shown.
    GAME + ' > #go{order:6;min-height:52px;font-size:16px;margin-bottom:8px}' + GAME + ' > .acts{order:7;gap:8px;margin-bottom:8px}',
    GAME + ' > .acts .btn{flex:1 1 auto;min-height:46px;padding:8px 12px;text-align:center}' + GAME + ' > .acts .btn:disabled:not(#go){display:none}',
    GAME + ' > .acts #go{flex:1 1 100%;min-height:52px;font-size:16px}',
    GAME + ' > .acts:has(#go),' + GAME + ' > #go{position:sticky;bottom:max(6px,env(safe-area-inset-bottom));z-index:4}',
    GAME + ' > #msg{order:8;margin:4px 0}',
    // 3D without full screen: the view is a little lower, so that Snap fits under it, and nothing lies over its throw
    // buttons. It stays taller than wide, or it would count as a phone held sideways and have no field map.
    GAME + ' > #wrap3d #frame3d{height:max(62vh,102vw);height:max(62dvh,102vw)}' + GAME + ' > #wrap3d #help3d{display:none}',
    GAME + ':has(> #wrap3d:not(.hidden)) > .acts,' + GAME + ':has(> #wrap3d:not(.hidden)) > #go{position:static}',
    // Red Zone in full-screen 3D: the spot and the button share a row, the message gets a line of its own under them.
    '#game.fs #rzBar:not(.hidden){flex-wrap:wrap;gap:4px 10px;min-height:0;padding:7px 10px 7px 14px}#game.fs #rzInfo{flex:1 1 0;border-right:0;padding-right:0}',
    '#game.fs #rzMsgSlot{display:block;order:3;flex:1 0 100%}#game.fs #rzMsgSlot:empty{display:none}#game.fs #rzBar #msg{font-size:12px;line-height:1.3}'
  ];
  var css = document.createElement('style');
  // Short phones (an iPhone SE): the main numbers only, and the audible cards without their drawings.
  var SHORT = GAME + ' > #statsRow > span:nth-child(n+5),' + GAME + ' > .qb-aud .qb-aud-card svg,' + GAME + ' > .qb-aud .qb-aud-card small{display:none}';
  css.textContent = '@media (orientation:portrait) and (max-width:600px){' + rules.join('') + '}@media (orientation:portrait) and (max-width:600px) and (max-height:600px){' + SHORT + '}';
  document.head.appendChild(css);

  // The page gets shorter when a session starts and longer when it ends: each time the part that matters is brought up.
  var small = matchMedia('(orientation:portrait) and (max-width:600px)');
  function start() {
    var game = document.getElementById('game'), done = document.getElementById('done');
    if (!game) return;
    var was = !game.classList.contains('hidden');
    new MutationObserver(function () {
      var now = !game.classList.contains('hidden');
      if (now === was) return;
      was = now;
      if (!small.matches) return;
      if (now) scrollTo(0, 0);
      else if (done && !done.classList.contains('hidden')) scrollTo(0, Math.max(0, done.getBoundingClientRect().top + scrollY - 70));
    }).observe(game, { attributes: true, attributeFilter: ['class'] });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
