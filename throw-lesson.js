// How to throw on a phone: tap the receiver (read-throw.html, "Tap to throw"). Two pages of the how-to card (how-to.js): first the
// rule everything hangs on, keep looking at him or there is no pass, in two large moving pictures; then the throws in six small ones,
// each with the finger, the receiver's button as it looks in the game, and the ball.
//   QBThrowLesson.on()      true where the receiver is tapped: on phones and tablets, not in the weekly challenge
//   QBThrowLesson.teach()   shows the card, only if it was never closed here
//   QBThrowLesson.show()    shows it always ("How to throw" on the Call the play screen)
(function () {
  'use strict';
  if (window.QBThrowLesson) return;

  // The same rule as TAP_THROW in read-throw.html.
  function on() {
    if (/[?&]challenge/.test(location.search) || matchMedia('(hover: hover) and (pointer: fine)').matches) return false;
    return matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 560;
  }

  function css() {
    if (document.getElementById('qbLessonStyle')) return;
    var style = document.createElement('style');
    style.id = 'qbLessonStyle';
    // It opens over the Call the play screen too (play-pick.js, z-index 2147482900), below the covers of plan-gate.js.
    // Every picture runs for 3.2 seconds, and stands still at a telling moment where motion is not wanted.
    style.textContent = 'body:has(.qb-lesson,.qb-eyes) .qb-fs-tip{display:none!important}.qb-howto:has(.qb-lesson,.qb-eyes){z-index:2147482950;padding:max(12px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left))}'
      + '.qb-howto>div:has(.qb-lesson,.qb-eyes){width:min(760px,100%)}'
      + '.qb-lesson{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;text-align:left}'
      + '.qb-lesson>div{overflow:hidden;border:1px solid rgba(148,163,184,.22);border-radius:14px;background:#13233D}'
      + '.qb-lesson p{margin:0;padding:7px 10px 9px;color:#CBD5E1;font-size:14px;line-height:1.3}'
      + '.qb-howto .qb-lesson p b{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 6px;color:#fff;font-size:16px;line-height:1.25;white-space:nowrap}.qb-howto .qb-lesson p b em{color:#FACC15;font-style:normal}'
      + '.qb-lesson-far{margin:12px 0 0;color:#CBD5E1;font-size:15px;line-height:1.4}'
      // The field, the receiver's button, the finger and the ball.
      + '.qb-lesson i{display:block;position:relative;height:84px;overflow:hidden;font-style:normal;background:repeating-linear-gradient(90deg,rgba(255,255,255,.16) 0 2px,transparent 2px 44px),linear-gradient(#14603A,#0E4429)}'
      + '.qb-lesson i *{position:absolute;box-sizing:border-box}'
      + '.qb-lesson .r{left:74%;top:50px;width:36px;height:36px;margin:-18px 0 0 -18px;display:grid;place-items:center;border:2px solid #fff;border-radius:50%;background:#FACC15;color:#0A1628;font:800 14px/1 system-ui,-apple-system,Arial,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.45)}'
      + '.qb-lesson .f{left:74%;top:56px;width:30px;height:30px;margin:-15px 0 0 -15px;border-radius:50%;background:rgba(255,255,255,.45);border:2px solid rgba(255,255,255,.95);box-shadow:0 1px 5px rgba(0,0,0,.4)}'
      + '.qb-lesson .x{left:0;top:0;width:100%;height:0;transform:translateX(42%)}'
      + '.qb-lesson .o{left:0;top:0;width:18px;height:11px;margin:-5px 0 0 -9px;border-radius:50%;background:linear-gradient(#A9592B,#7A3A17);border:1px solid #F8E7D6}'
      + '.qb-lesson .g{left:74%;top:50px;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;background:#22C55E;border:2px solid #fff;transform:translateX(30px)}'
      + '.qb-lesson .lob .o{top:17px}.qb-lesson .touch .o{top:28px}.qb-lesson .bullet .o{top:50px}'
      + '.qb-lesson .side .r,.qb-lesson .side .f,.qb-lesson .side .g{left:46%}.qb-lesson .side .f{transform:translateX(30px)}.qb-lesson .side .o{top:30px}'
      + '.qb-lesson .off .r{left:28%;background:#DC2626;color:#fff}.qb-lesson .off .f{left:28%;transform:translateX(90px)}'
      + '.qb-lesson .off s{left:calc(28% + 22px);top:55px;width:52px;height:0;border-top:2px dashed rgba(255,255,255,.7)}'
      + '.qb-lesson .turn .w{inset:0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.16) 0 2px,transparent 2px 44px),linear-gradient(#14603A,#0E4429);left:-60px;right:-60px}'
      + '.qb-lesson .turn .r{left:50%;top:27px}.qb-lesson .turn .f{left:50%;top:64px;transform:translateX(-34px)}'
      + '.qb-lesson .turn .m{left:50%;top:50px;width:12px;height:22px;margin-left:-6px;border-radius:6px 6px 3px 3px;background:#2563EB;border:1.5px solid #fff}'
      // The first page: the light in the middle is where the quarterback looks.
      + '.qb-eyes{display:grid;grid-template-columns:1fr 1fr;gap:12px;text-align:left}.qb-eyes>div{overflow:hidden;border:2px solid #22C55E;border-radius:16px;background:#13233D}.qb-eyes>.no{border-color:#EF4444}'
      + '.qb-eyes p{margin:0;padding:9px 13px 12px;color:#E2E8F0;font-size:16px;line-height:1.35}.qb-howto .qb-eyes p b{display:block;margin-bottom:2px;color:#4ADE80;font-size:20px;line-height:1.25}.qb-howto .qb-eyes .no p b{color:#F87171}'
      + '.qb-eyes i{display:block;position:relative;height:150px;overflow:hidden;font-style:normal;background:#0E4429}.qb-eyes i *{position:absolute;box-sizing:border-box}'
      + '.qb-eyes .w{inset:0 -160px;background:repeating-linear-gradient(90deg,rgba(255,255,255,.16) 0 2px,transparent 2px 52px),linear-gradient(#14603A,#0E4429)}'
      + '.qb-eyes .z{inset:0;background:radial-gradient(ellipse 74px 130px at 50% 48%,rgba(255,255,255,.13) 0 62%,rgba(4,10,22,.62) 100%)}'
      + '.qb-eyes .m{left:50%;top:78px;width:18px;height:34px;margin-left:-9px;border-radius:9px 9px 4px 4px;background:#2563EB;border:2px solid #fff}'
      + '.qb-eyes .r{left:50%;top:46px;width:44px;height:44px;margin:-22px 0 0 -22px;display:grid;place-items:center;border:2.5px solid #fff;border-radius:50%;background:#FACC15;color:#0A1628;font:800 17px/1 system-ui,-apple-system,Arial,sans-serif;box-shadow:0 2px 8px rgba(0,0,0,.45)}'
      + '.qb-eyes .f{width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(255,255,255,.45);border:2px solid rgba(255,255,255,.95);box-shadow:0 1px 5px rgba(0,0,0,.4)}'
      + '.qb-eyes .t{left:50%;top:54px}.qb-eyes .d{left:24%;top:118px}'
      + '.qb-eyes .o{left:50%;top:92px;width:24px;height:15px;margin:-7px 0 0 -12px;border-radius:50%;background:linear-gradient(#A9592B,#7A3A17);border:1.5px solid #F8E7D6;opacity:0}'
      + '.qb-eyes .c{left:50%;top:50%;width:max-content;padding:7px 14px;border-radius:999px;background:#DC2626;color:#fff;font:800 16px/1.2 system-ui,-apple-system,Arial,sans-serif;transform:translate(-50%,-50%)}'
      + '.qb-eyes .no .m{transform:translateX(112px)}.qb-eyes .no .r,.qb-eyes .no .t{opacity:0}'
      + '.qb-lesson>.eyes{border-color:#FACC15}.qb-howto .qb-lesson>.eyes b{color:#FACC15}'
      + '@media (prefers-reduced-motion:no-preference){'
      + '.qb-eyes i *{animation:4s ease-in-out infinite}'
      + '.qb-eyes .yes .w,.qb-eyes .yes .m{animation-name:qbFind}.qb-eyes .yes .r{animation-name:qbFound}.qb-eyes .yes .d{animation-name:qbFindFinger}.qb-eyes .yes .t{animation-name:qbFindTap}.qb-eyes .yes .o{animation-name:qbFindBall}'
      + '.qb-eyes .no .w,.qb-eyes .no .m{animation-name:qbLose}.qb-eyes .no .r{animation-name:qbLost}.qb-eyes .no .d{animation-name:qbLoseFinger}.qb-eyes .no .t{animation-name:qbLoseHold}.qb-eyes .no .c{animation-name:qbCalled}'
      + '.qb-lesson i *{animation:3.2s linear infinite}'
      + '.qb-lesson .lob .f,.qb-lesson .touch .f,.qb-lesson .bullet .f{opacity:0}'
      + '.qb-lesson .lob .f{animation-name:qbTap}.qb-lesson .touch .f{animation-name:qbTwice}.qb-lesson .bullet .f{animation-name:qbHold}.qb-lesson .bullet .r{animation-name:qbHeld}'
      + '.qb-lesson .lob .r{animation-name:qbHit}.qb-lesson .touch .r{animation-name:qbHitTwice}'
      + '.qb-lesson .lob .x{animation-name:qbLobX}.qb-lesson .lob .o{animation-name:qbLobY}'
      + '.qb-lesson .touch .x{animation-name:qbTouchX}.qb-lesson .touch .o{animation-name:qbTouchY}'
      + '.qb-lesson .bullet .x{animation-name:qbBulletX}.qb-lesson .bullet .o{animation-name:qbBulletY}'
      + '.qb-lesson .side .f{animation:3.2s ease-in-out infinite qbSlide}.qb-lesson .side .g{animation:3.2s ease-in-out infinite qbSpot}.qb-lesson .side .x{animation-name:qbSideX}.qb-lesson .side .o{animation-name:qbSideY}'
      + '.qb-lesson .off .f{animation:3.2s ease-in-out infinite qbFar}.qb-lesson .off .r{animation-name:qbRed}.qb-lesson .off s{animation-name:qbTrail}'
      + '.qb-lesson .turn .f,.qb-lesson .turn .w,.qb-lesson .turn .m{animation:3.2s ease-in-out infinite qbDrag}.qb-lesson .turn .f{animation-name:qbDragFinger}.qb-lesson .turn .r{animation-name:qbSeen}'
      + '}'
      // He is found, his button comes up, a tap sends the ball. And: the button is held, the view turns away, the pass is gone.
      + '@keyframes qbFind{0%,8%{transform:translateX(112px)}36%,94%{transform:none}100%{transform:translateX(112px)}}'
      + '@keyframes qbFound{0%,30%{opacity:0;transform:scale(.4)}37%{opacity:1;transform:scale(1.12)}41%,90%{opacity:1;transform:none}95%,100%{opacity:0;transform:scale(.4)}}'
      + '@keyframes qbFindFinger{0%,2%{opacity:0;transform:translateX(40px) scale(1.5)}6%,8%{opacity:1;transform:translateX(40px)}36%,42%{opacity:1;transform:translateX(-24px)}48%,100%{opacity:0;transform:translateX(-24px) scale(1.5)}}'
      + '@keyframes qbFindTap{0%,48%{opacity:0;transform:scale(1.5)}53%,57%{opacity:1;transform:none}63%,100%{opacity:0;transform:scale(1.5)}}'
      + '@keyframes qbFindBall{0%,58%{opacity:0;transform:translate(0,64px) scale(1.7)}60%{opacity:1;transform:translate(0,54px) scale(1.7)}78%,90%{opacity:1;transform:none}95%,100%{opacity:0;transform:none}}'
      + '@keyframes qbLose{0%,34%{transform:none}58%,96%{transform:translateX(112px)}100%{transform:none}}'
      + '@keyframes qbLost{0%,34%{opacity:1;transform:none}50%{opacity:1;transform:translateX(74px)}54%,96%{opacity:0;transform:translateX(84px) scale(.4)}100%{opacity:1;transform:none}}'
      + '@keyframes qbLoseFinger{0%,20%{opacity:0;transform:translateX(-24px) scale(1.5)}26%,34%{opacity:1;transform:translateX(-24px)}58%,64%{opacity:1;transform:translateX(40px)}70%,100%{opacity:0;transform:translateX(40px) scale(1.5)}}'
      + '@keyframes qbLoseHold{0%,6%{opacity:0;transform:scale(1.5)}12%,34%{opacity:1;transform:none}50%{opacity:1;transform:translateX(74px)}56%,100%{opacity:0;transform:translateX(74px) scale(1.5)}}'
      + '@keyframes qbCalled{0%,54%{opacity:0;transform:translate(-50%,-50%) scale(.6)}59%{opacity:1;transform:translate(-50%,-50%) scale(1.08)}62%,92%{opacity:1;transform:translate(-50%,-50%)}96%,100%{opacity:0;transform:translate(-50%,-50%)}}'
      // The finger: down is smaller.
      + '@keyframes qbTap{0%,6%{opacity:0;transform:scale(1.5)}12%,18%{opacity:1;transform:scale(1)}26%,100%{opacity:0;transform:scale(1.5)}}'
      + '@keyframes qbTwice{0%,4%{opacity:0;transform:scale(1.5)}9%,12%{opacity:1;transform:scale(1)}16%{opacity:.7;transform:scale(1.4)}20%,23%{opacity:1;transform:scale(1)}30%,100%{opacity:0;transform:scale(1.5)}}'
      + '@keyframes qbHold{0%,4%{opacity:0;transform:scale(1.5)}10%,48%{opacity:1;transform:scale(1)}56%,100%{opacity:0;transform:scale(1.5)}}'
      + '@keyframes qbHit{0%,12%{box-shadow:0 0 0 0 rgba(255,255,255,.9)}30%,100%{box-shadow:0 0 0 14px rgba(255,255,255,0)}}'
      + '@keyframes qbHitTwice{0%,9%{box-shadow:0 0 0 0 rgba(255,255,255,.9)}19%{box-shadow:0 0 0 12px rgba(255,255,255,0)}20%{box-shadow:0 0 0 0 rgba(255,255,255,.9)}36%,100%{box-shadow:0 0 0 14px rgba(255,255,255,0)}}'
      + '@keyframes qbHeld{0%,10%{box-shadow:0 0 0 0 rgba(255,255,255,.7)}46%{box-shadow:0 0 0 9px rgba(255,255,255,.7)}54%,100%{box-shadow:0 0 0 14px rgba(255,255,255,0)}}'
      // The ball: x runs evenly, y rises and falls.
      + '@keyframes qbLobX{0%,30%{transform:translateX(8%)}80%,100%{transform:translateX(74%)}}'
      + '@keyframes qbLobY{0%,28%{top:58px;opacity:0;animation-timing-function:step-end}30%{top:58px;opacity:1;animation-timing-function:cubic-bezier(.2,.6,.5,1)}55%{top:17px;opacity:1;animation-timing-function:cubic-bezier(.5,0,.8,.4)}80%,92%{top:50px;opacity:1}100%{top:50px;opacity:0}}'
      + '@keyframes qbTouchX{0%,34%{transform:translateX(8%)}72%,100%{transform:translateX(74%)}}'
      + '@keyframes qbTouchY{0%,32%{top:58px;opacity:0;animation-timing-function:step-end}34%{top:58px;opacity:1;animation-timing-function:cubic-bezier(.2,.6,.5,1)}53%{top:28px;opacity:1;animation-timing-function:cubic-bezier(.5,0,.8,.4)}72%,92%{top:50px;opacity:1}100%{top:50px;opacity:0}}'
      + '@keyframes qbBulletX{0%,52%{transform:translateX(8%)}68%,100%{transform:translateX(74%)}}'
      + '@keyframes qbBulletY{0%,50%{top:56px;opacity:0;animation-timing-function:step-end}52%{top:56px;opacity:1}68%,92%{top:50px;opacity:1}100%{top:50px;opacity:0}}'
      // The ball put on one side of him, and the throw called off.
      + '@keyframes qbSlide{0%,4%{opacity:0;transform:scale(1.5)}10%,18%{opacity:1;transform:none}36%,48%{opacity:1;transform:translateX(30px)}56%,100%{opacity:0;transform:translateX(30px) scale(1.5)}}'
      + '@keyframes qbSpot{0%,18%{opacity:0;transform:none}24%{opacity:1}36%,92%{opacity:1;transform:translateX(30px)}100%{opacity:0;transform:translateX(30px)}}'
      + '@keyframes qbSideX{0%,52%{transform:translateX(4%)}76%,100%{transform:translateX(calc(46% + 30px))}}'
      + '@keyframes qbSideY{0%,50%{top:62px;opacity:0;animation-timing-function:step-end}52%{top:62px;opacity:1;animation-timing-function:cubic-bezier(.2,.6,.5,1)}64%{top:30px;opacity:1;animation-timing-function:cubic-bezier(.5,0,.8,.4)}76%,92%{top:50px;opacity:1}100%{top:50px;opacity:0}}'
      + '@keyframes qbFar{0%,4%{opacity:0;transform:scale(1.5)}10%,18%{opacity:1;transform:none}46%,64%{opacity:1;transform:translateX(90px)}74%,100%{opacity:0;transform:translateX(90px) scale(1.5)}}'
      + '@keyframes qbRed{0%,36%{background:#FACC15;color:#0A1628}42%,80%{background:#DC2626;color:#fff}90%,100%{background:#FACC15;color:#0A1628}}'
      + '@keyframes qbTrail{0%,18%{width:0;opacity:1}46%,64%{width:52px;opacity:1}74%,100%{width:52px;opacity:0}}'
      + '@keyframes qbDrag{0%,14%{transform:translateX(64px)}48%,90%{transform:none}100%{transform:translateX(64px)}}'
      + '@keyframes qbDragFinger{0%,4%{opacity:0;transform:translateX(30px) scale(1.5)}10%,14%{opacity:1;transform:translateX(30px)}48%,54%{opacity:1;transform:translateX(-34px)}62%,100%{opacity:0;transform:translateX(-34px) scale(1.5)}}'
      + '@keyframes qbSeen{0%,42%{opacity:0;transform:scale(.4)}50%{opacity:1;transform:scale(1.12)}54%,88%{opacity:1;transform:none}92%,100%{opacity:0;transform:scale(.4)}}'
      + '@media (orientation:portrait) and (max-width:600px){.qb-lesson{grid-template-columns:1fr 1fr}.qb-howto>div:has(.qb-lesson) h2{margin-bottom:10px;font-size:26px}.qb-howto .qb-howto-text:has(.qb-lesson){margin-bottom:14px}}'
      + '@media (orientation:portrait) and (max-height:720px){.qb-lesson i{height:74px}.qb-lesson i *{translate:0 -5px}.qb-lesson .x,.qb-lesson .turn .w{translate:none}}'
      + '@media (orientation:portrait) and (max-width:600px){.qb-eyes{grid-template-columns:1fr}.qb-howto>div:has(.qb-eyes) h2{font-size:27px;text-wrap:balance}}'
      + '@media (orientation:portrait) and (max-width:350px){.qb-howto .qb-lesson p b{font-size:13.5px}}'
      + '@media (orientation:portrait) and (max-height:720px){.qb-eyes i{height:116px}.qb-eyes i *{translate:0 -16px}.qb-eyes .w,.qb-eyes .z,.qb-eyes .c{translate:none}}'
      + '@media (orientation:portrait) and (max-height:600px){.qb-eyes{gap:9px}.qb-eyes i{height:104px}.qb-eyes i *{translate:0 -22px}.qb-eyes p{padding:5px 12px 7px;font-size:15px}.qb-howto .qb-eyes p b{font-size:18px}.qb-howto>div:has(.qb-eyes) h2{margin-bottom:9px;font-size:23px}.qb-howto .qb-howto-text:has(.qb-eyes){margin-bottom:12px}}'
      + '@media (max-height:460px){.qb-eyes i{height:142px}.qb-eyes i *{translate:0 -4px}}@media (max-height:335px){.qb-eyes i{height:120px}.qb-eyes i *{translate:0 -14px}}'
      + '@media (max-height:600px){.qb-eyes .w,.qb-eyes .z,.qb-eyes .c{translate:none}}'
      // A phone held sideways: "Got it" stands beside the title, so that everything fits without scrolling.
      + '@media (max-height:460px){.qb-howto>div:has(.qb-lesson,.qb-eyes){display:grid;grid-template-columns:1fr auto;align-items:center;gap:0 12px}.qb-howto>div:has(.qb-lesson,.qb-eyes) h2{margin:0;text-align:left}'
      + '.qb-howto>div:has(.qb-lesson,.qb-eyes) button{grid-area:1/2;min-width:120px;min-height:44px;padding:8px 22px}.qb-howto .qb-howto-text:has(.qb-lesson,.qb-eyes){grid-area:2/1/3/3;margin:8px 0 0}'
      + '.qb-lesson{gap:8px}.qb-lesson i{height:66px}.qb-lesson i *{translate:0 -9px}.qb-lesson .x,.qb-lesson .turn .w{translate:none}.qb-lesson .x *{translate:0 -9px}.qb-lesson p{padding:4px 10px 6px;font-size:13px;line-height:1.25}.qb-howto .qb-lesson p b{font-size:15px}.qb-lesson-far{margin-top:7px;font-size:13.5px}}';
    document.head.appendChild(style);
  }

  var BALL = '<span class="x"><span class="o"></span></span>', MAN = '<span class="r">S</span>', FINGER = '<span class="f"></span>';
  var TILES = [
    ['turn', '<span class="w"></span><span class="m"></span>' + MAN + FINGER, 'Look at him', '', 'Look away: no pass.'],
    ['lob', MAN + BALL + FINGER, 'Tap his button', 'Lob', 'High, over a defender.'],
    ['touch', MAN + BALL + FINGER, 'Tap twice', 'Touch', 'Softer, between defenders.'],
    ['bullet', MAN + BALL + FINGER, 'Hold, let go', 'Bullet', 'Fast and flat.'],
    ['side', MAN + '<span class="g"></span>' + BALL + FINGER, 'Slide a little', '', 'Let go: the ball lands on that side.'],
    ['off', '<s></s>' + MAN + FINGER, 'Slide far away', '', 'Let go: no throw.']
  ];

  // The rule on a page of its own.
  function rule() {
    var all = document.createElement('div'), field = '<span class="w"></span><span class="m"></span><span class="z"></span>', touch = '<span class="f d"></span><span class="f t"></span>';
    all.setAttribute('data-title', 'Keep your eyes on your receiver');
    all.innerHTML = '<div class="qb-eyes">'
      + '<div class="yes"><i class="yes" aria-hidden="true">' + field + MAN + '<span class="o"></span>' + touch + '</i><p><b>✓ Look at him</b>His button appears. Tap it to throw.</p></div>'
      + '<div class="no"><i class="no" aria-hidden="true">' + field + MAN + touch + '<span class="c">Pass cancelled</span></i><p><b>✕ Look away</b>His button goes. The pass is cancelled.</p></div>'
      + '</div><p class="qb-lesson-far">Drag the field to turn. Keep looking at him <b>until the ball leaves your hand.</b></p>';
    return all;
  }

  function card() {
    css();
    var all = document.createElement('div');
    all.setAttribute('data-title', 'How to throw');
    all.innerHTML = '<div class="qb-lesson">' + TILES.map(function (t) {
      return '<div' + (t[0] === 'turn' ? ' class="eyes"' : '') + '><i class="' + t[0] + '" aria-hidden="true">' + t[1] + '</i><p><b>' + t[2] + (t[3] ? ' <em>' + t[3] + '</em>' : '') + '</b>' + t[4] + '</p></div>';
    }).join('') + '</div><p class="qb-lesson-far"><b>No button?</b> Turn until you look his way.</p>';
    return all;
  }

  window.QBThrowLesson = {
    on: on,
    teach: function () { if (window.QBHowTo) window.QBHowTo.once('throw-eyes', [rule(), card()]); },
    show: function () { if (window.QBHowTo) window.QBHowTo.show('throw-eyes', [rule(), card()]); }
  };
})();
