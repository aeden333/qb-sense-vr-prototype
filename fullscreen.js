// Full screen for the 3D drills on phones and tablets (window.qbFullscreen).
//   qbFullscreen.enter(element, anyDevice)  true full screen (no browser bars), from a tap, on phones and
//                               tablets (or any device with anyDevice). Uses the standard call or
//                               Safari's older one (iPad). Does nothing where it is not available.
//   qbFullscreen.exit()          leaves full screen.
//   qbFullscreen.touch           a phone or tablet (touch screen or small window).
// iPhone Safari has no full screen for pages, only for videos: there the site runs full screen when it
// is opened from the home screen (site.webmanifest, display "standalone"), so iPhone players get a
// one-time tip showing how to add it.
(function () {
  'use strict';
  var root = document.documentElement;
  var touch = window.matchMedia('(pointer: coarse)').matches || Math.min(window.innerWidth, window.innerHeight) < 560;
  var standalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  var supported = Boolean(root.requestFullscreen || root.webkitRequestFullscreen);
  var isIPhone = /iPhone|iPod/.test(navigator.userAgent);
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
  // The iPhone tip, once per device, on the 3D drills only (they load this script).
  function iphoneTip() {
    if (!isIPhone || standalone || supported) return;
    try { if (localStorage.getItem('qbsense_fs_tip')) return; localStorage.setItem('qbsense_fs_tip', '1'); } catch (error) { return; }
    var tip = document.createElement('div');
    tip.setAttribute('role', 'status');
    tip.style.cssText = 'position:fixed;left:50%;top:max(10px,env(safe-area-inset-top));transform:translateX(-50%);z-index:2147483000;width:min(92vw,420px);box-sizing:border-box;padding:12px 40px 12px 14px;border-radius:12px;background:#0A1628;color:#fff;font:600 14px/1.4 system-ui,Arial,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.4)';
    tip.innerHTML = '<b style="color:#FACC15">Play full screen on iPhone:</b> tap <b>Share</b> <span aria-hidden="true">⬆︎</span>, then <b>Add to Home Screen</b>, and open QB Sense from your home screen.';
    var close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    close.textContent = '×';
    close.style.cssText = 'position:absolute;right:6px;top:4px;border:0;background:none;color:#fff;font:700 24px/1 system-ui;padding:4px 8px;cursor:pointer';
    close.onclick = function () { tip.remove(); };
    tip.appendChild(close);
    document.body.appendChild(tip);
    setTimeout(function () { if (tip.isConnected) tip.remove(); }, 12000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iphoneTip); else iphoneTip();
  window.qbFullscreen = { enter: enter, exit: exit, active: function () { return Boolean(current()) || standalone; }, touch: touch, supported: supported };
})();
