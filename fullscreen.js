// Full screen for the 3D drills on phones and tablets (window.qbFullscreen).
//   qbFullscreen.enter(element, anyDevice)  true full screen (no browser bars), from a tap, on phones and
//                               tablets (or any device with anyDevice). Uses the standard call or
//                               Safari's older one (iPad). Does nothing where it is not available.
//   qbFullscreen.exit()          leaves full screen.
//   qbFullscreen.touch           a phone or tablet (touch screen or small window).
// iPhone Safari has no full screen for pages, only for videos: there the site runs full screen when it
// is opened from the home screen (site.webmanifest, display "standalone"). home-screen.js asks players
// to add it.
(function () {
  'use strict';
  var root = document.documentElement;
  var touch = window.matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 560;
  var standalone = Boolean(window.qbApp) || window.navigator.standalone === true || window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  var supported = Boolean(root.requestFullscreen || root.webkitRequestFullscreen);
  function current() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  // anyDevice: also on computers (the drills' own full-screen 3D mode asks for it everywhere).
  function enter(element, anyDevice) {
    var el = element || root;
    if ((!touch && !anyDevice) || standalone || current()) return;
    try {
      var done = el.requestFullscreen ? el.requestFullscreen({ navigationUI: 'hide' }) : el.webkitRequestFullscreen ? el.webkitRequestFullscreen() : null;
      if (done && done.catch) done.catch(function () {});
    } catch (error) { /* not allowed here */ }
  }
  function exit() {
    if (!current()) return;
    try {
      var done = document.exitFullscreen ? document.exitFullscreen() : document.webkitExitFullscreen ? document.webkitExitFullscreen() : null;
      if (done && done.catch) done.catch(function () {});
    } catch (error) { /* already out */ }
  }
  // Turning the phone sideways goes full screen; turning it back upright leaves it. Browsers only allow
  // full screen right after a tap, so after the turn it starts at once if the player touched the screen
  // a moment ago, and otherwise on their next touch (a small note says so). A page can say what goes
  // full screen, or that nothing should right now, with qbFullscreen.autoTarget = function () {...}
  // returning an element or null (default: the whole page). keepOnUpright: true leaves full screen on
  // when the phone is turned back upright (for drills whose 3D view closes when full screen ends).
  var api = { enter: enter, exit: exit, active: function () { return Boolean(current()) || standalone; }, touch: touch, supported: supported,
    autoTarget: function () { return root; } };
  var landscape = window.matchMedia('(orientation: landscape)');
  var pending = false, note = null, enteredByTurn = false;
  function showNote() {
    if (note) return;
    note = document.createElement('div');
    note.setAttribute('role', 'status');
    note.textContent = 'Tap for full screen';
    note.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:2147483000;padding:10px 18px;border-radius:999px;background:rgba(10,22,40,.88);color:#fff;font:700 15px system-ui,Arial,sans-serif;pointer-events:none;box-shadow:0 8px 24px rgba(0,0,0,.35)';
    document.body.appendChild(note);
  }
  function hideNote() { if (note) { note.remove(); note = null; } }
  function goFull() {
    var target = api.autoTarget();
    if (!target) return false;
    enter(target, true);
    enteredByTurn = true;
    return true;
  }
  function onTouch() {
    if (!pending) return;
    pending = false;
    hideNote();
    if (landscape.matches) goFull();
  }
  function onTurn() {
    if (!touch || !supported || standalone) return;
    if (landscape.matches) {
      if (current() || !api.autoTarget()) return;
      goFull();
      // If the browser refused (no recent tap), wait for the next touch.
      setTimeout(function () {
        if (!current() && landscape.matches && api.autoTarget()) { pending = true; showNote(); }
      }, 350);
    } else {
      pending = false;
      hideNote();
      if (enteredByTurn && current() && !api.keepOnUpright) exit();
      enteredByTurn = false;
    }
  }
  if (landscape.addEventListener) landscape.addEventListener('change', onTurn); else if (landscape.addListener) landscape.addListener(onTurn);
  // The end of a touch is what lets a page go full screen (the start of one does not). Capture phase,
  // so the touch counts even when the drill stops it from going further.
  ['pointerup', 'touchend'].forEach(function (ev) { document.addEventListener(ev, onTouch, true); });
  window.qbFullscreen = api;

  // iPhone Safari has no full screen for pages, so turning sideways there shows a small tip instead:
  // Share, then Add to Home Screen (the home screen icon opens without browser bars). It hides when the
  // phone is turned upright again, and × closes it for good in this browser. Not inside Instagram's or
  // another app's browser (no Add to Home Screen there; rotate-hint.js handles those), not in a frame.
  var ua = navigator.userAgent;
  var iphone = /iPhone|iPod/.test(ua) && !/Instagram|FBAN|FBAV|FB_IAB|musical_ly|TikTok|Bytedance|Snapchat|Line\/|CriOS|FxiOS|EdgiOS/i.test(ua);
  var TIP_KEY = 'qbsense_iphone_fs_tip_closed';
  var tip = null;
  function tipClosed() { try { return localStorage.getItem(TIP_KEY) === '1'; } catch (error) { return false; } }
  function hideTip() { if (tip) { tip.remove(); tip = null; } }
  function showTip() {
    if (tip || tipClosed()) return;
    tip = document.createElement('div');
    tip.className = 'qb-fs-tip';
    tip.setAttribute('role', 'status');
    tip.style.cssText = 'position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);z-index:2147482990;' +
      'display:flex;align-items:center;gap:10px;max-width:calc(100vw - 24px);box-sizing:border-box;padding:8px 8px 8px 16px;border-radius:999px;' +
      'background:rgba(10,22,40,.92);border:1px solid #FACC15;color:#fff;font:600 14px/1.3 system-ui,-apple-system,Arial,sans-serif;' +
      'box-shadow:0 8px 24px rgba(0,0,0,.35)';
    var share = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#FACC15" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-3px"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
    tip.innerHTML = '<span><b style="color:#FACC15">Full screen:</b> tap Share ' + share + ', then <b>Add to Home Screen</b>, and open QB Sense from there.</span>' +
      '<button type="button" aria-label="Close tip" style="flex:none;width:30px;height:30px;border:0;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;font:700 18px/1 system-ui,Arial,sans-serif;cursor:pointer">×</button>';
    tip.querySelector('button').addEventListener('click', function (event) {
      event.stopPropagation();
      try { localStorage.setItem(TIP_KEY, '1'); } catch (error) { /* closed for this page only */ }
      if (window.qbTrack) window.qbTrack('iphone_fs_tip_close', {});
      hideTip();
    });
    // Taps on the tip must not reach the drill behind.
    ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'click'].forEach(function (ev) {
      tip.addEventListener(ev, function (event) { event.stopPropagation(); });
    });
    document.body.appendChild(tip);
    if (window.qbTrack) window.qbTrack('iphone_fs_tip', {});
  }
  function checkTip() { if (landscape.matches) showTip(); else hideTip(); }
  if (iphone && !standalone && window === window.top) {
    if (landscape.addEventListener) landscape.addEventListener('change', checkTip); else if (landscape.addListener) landscape.addListener(checkTip);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', checkTip); else checkTip();
  }
})();
