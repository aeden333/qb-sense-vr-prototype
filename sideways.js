// The 2D drills on a phone held sideways: while a session runs, the field fills the height of the screen on the
// left, and the numbers, the buttons and the words about the last rep sit in a column on the right. Without this the
// page's header and texts pushed the field off a sideways phone (rotate-hint.js asks players to turn it).
// Upright phones have upright.js. Not on tablets and computers, and not while a drill shows its 3D view.
(function () {
  'use strict';
  var PHONE = '(orientation:landscape) and (max-height:500px)';
  var LIVE = '#game:not(.hidden):not(.fs) > canvas:not(.hidden)', ON = 'main:has(> ' + LIVE + ')', GAME = ON + ' > #game';
  // The field: as high as the screen, but the column keeps at least 230 px. 640 x 440 (Blitz Recognition: 700 x 420).
  // svh = the height with the browser's address bar showing, so the bottom of the field is never under it (vh for older phones).
  function field(ratio) {
    return ['vh', 'svh'].map(function (unit) {
      return 'width:min(calc((100' + unit + ' - 12px)*' + ratio + '),calc(100vw - 254px - env(safe-area-inset-left) - env(safe-area-inset-right)))';
    }).join(';');
  }
  var css = document.createElement('style');
  css.textContent = '@media ' + PHONE + '{' + [
    'body:has(' + LIVE + ') > header,body:has(' + LIVE + ') > .qb-brand-bar,' + ON + ' > .card:not(#game),' + ON + ' > .qb-tabs-wrap{display:none}',
    ON + '{position:relative;max-width:none;margin:0;padding:6px max(10px,env(safe-area-inset-right)) 6px max(8px,env(safe-area-inset-left))}',
    ON + ' > .qb-back{position:absolute;z-index:5;top:6px;right:max(10px,env(safe-area-inset-right));margin:0;padding:3px 12px 3px 3px;gap:7px;font-size:11px;box-shadow:none}',
    ON + ' > .qb-back .qb-back-ic{width:26px;height:26px}',
    // The column starts under the Back to drills button.
    GAME + '{display:grid;grid-template-columns:auto minmax(0,1fr);grid-auto-rows:min-content;column-gap:12px;align-content:start;min-height:calc(100vh - 12px);min-height:calc(100svh - 12px);margin:0;padding:0;border:0;border-radius:0;background:none;box-shadow:none}',
    GAME + ' > *{grid-column:2;order:9;min-width:0}',
    // The field stays in view when the words about a rep are longer than the screen.
    GAME + ' > canvas{grid-column:1;grid-row:1/span 30;align-self:start;position:sticky;top:6px;' + field(1.4545) + ';height:auto;max-width:none;margin:0}',
    GAME + ' > canvas#cv{' + field(1.6667) + '}',
    GAME + '::before{content:"";grid-column:2;order:0;height:40px}',
    GAME + ' > .fsbar{display:none}',
    GAME + ' > #clkS,' + GAME + ' > #situation,' + GAME + ' > #sit{order:1;margin:0 0 4px!important;font-size:13px!important;line-height:1.3}',
    GAME + ' > .stats{order:2;gap:1px 10px;margin:0 0 4px;font-size:11px}' + GAME + ' > .stats b{font-size:14px}' + GAME + ' > #statsRow > span:nth-child(n+5){display:none}',
    GAME + ' > .clock,' + GAME + ' > .bar{order:3;margin:4px 0 8px}',
    // The big button first, then the others; only those that can be used now are shown.
    GAME + ' > #go{order:4;min-height:46px;margin:0 0 8px}',
    GAME + ' > .acts,' + GAME + ' > .row{order:5;gap:6px;margin:0 0 8px}',
    GAME + ' > .acts .btn,' + GAME + ' > .row .btn{flex:1 1 40%;min-width:0;min-height:42px;padding:6px 8px;font-size:12px;text-align:center}' + GAME + ' > .acts .btn:disabled:not(#go){display:none}',
    GAME + ' > .acts #go{flex:1 1 100%;min-height:46px;font-size:15px}',
    // The audible cards: names only, two in a row.
    GAME + ' > .qb-aud{order:6;flex-wrap:wrap;gap:5px;width:auto;max-width:none;margin:0 0 8px;padding:6px 28px 6px 8px}',
    GAME + ' > .qb-aud .qb-aud-head{flex:1 1 100%;flex-direction:row;justify-content:flex-start;align-items:center}',
    GAME + ' > .qb-aud .qb-aud-card{flex:1 1 40%;width:auto;min-height:36px;padding:5px 6px;justify-content:center}' + GAME + ' > .qb-aud .qb-aud-card svg,' + GAME + ' > .qb-aud .qb-aud-card small{display:none}',
    GAME + ' > #msg{order:7;min-height:0;margin:0 0 6px;font-size:13px;line-height:1.4}' + GAME + ' > #covNote{order:8;font-size:12px}'
  ].join('') + '}' +
  // Low screens (small phones, or the address bar showing): everything in the column a little lower.
  '@media (orientation:landscape) and (max-height:350px){' + [
    GAME + '::before{height:34px}',
    GAME + ' > #clkS,' + GAME + ' > #situation,' + GAME + ' > #sit{margin:0 0 2px!important;font-size:12px!important;line-height:1.2}',
    GAME + ' > .stats{gap:0 8px;margin:0 0 2px}' + GAME + ' > .stats b{font-size:13px}',
    GAME + ' > .clock,' + GAME + ' > .bar{margin:2px 0 5px}',
    GAME + ' > #go,' + GAME + ' > .acts #go{min-height:40px;padding:4px 8px}' + GAME + ' > #go{margin:0 0 5px}',
    GAME + ' > .acts,' + GAME + ' > .row{gap:5px;margin:0 0 5px}' + GAME + ' > .acts .btn:not(#go),' + GAME + ' > .row .btn{min-height:36px;padding:3px 6px}',
    GAME + ' > .qb-aud{gap:4px;margin:0 0 5px;padding:4px 26px 5px 6px}' + GAME + ' > .qb-aud .qb-aud-head{font-size:12px;line-height:1.1}' + GAME + ' > .qb-aud .qb-aud-card{min-height:32px;padding:2px 5px;font-size:12px}'
  ].join('') + '}';
  document.head.appendChild(css);

  // The page gets shorter when a session starts and longer when it ends: each time the part that matters is brought up.
  var phone = matchMedia(PHONE);
  function start() {
    var game = document.getElementById('game'), done = document.getElementById('done');
    if (!game) return;
    function playing() { return !game.classList.contains('hidden'); }
    var was = playing();
    new MutationObserver(function () {
      var now = playing();
      if (now === was) return;
      was = now;
      if (!phone.matches) return;
      if (now) scrollTo(0, 0);
      else if (done && !done.classList.contains('hidden')) scrollTo(0, Math.max(0, done.getBoundingClientRect().top + scrollY - 70));
    }).observe(game, { attributes: true, attributeFilter: ['class'] });
    function turned() { if (phone.matches && playing()) scrollTo(0, 0); }
    if (phone.addEventListener) phone.addEventListener('change', turned); else phone.addListener(turned);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
