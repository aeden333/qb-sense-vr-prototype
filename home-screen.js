// Asks phone and tablet players to add QB Sense to their home screen, where it opens full screen without
// the browser's bars (site.webmanifest, display "standalone").
// The message covers the page and stays until the player taps the button: there is no X and no timer.
// The answer is kept in this browser, so it is asked once. Never shown on computers, when the site is
// already opened from the home screen, or in a drill shown inside another page, nor to guests or on the sign-in screen.
(function () {
  'use strict';
  var KEY = 'qbsense_home_screen_ok';
  var ua = navigator.userAgent;
  // iPads say they are Macs, but Macs have no touch screen.
  var apple = /iPhone|iPod|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var android = /Android/.test(ua);
  var installed = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
  if ((!apple && !android) || installed || window !== window.top) return;
  // Not for guests trying the free drill (read-throw.html?guest=1): the home screen icon opens the
  // sign-in page, an iPhone home screen app keeps its own storage (the guest's reps would be lost), and
  // Instagram's browser has no "Add to Home Screen". They are asked once they have an account.
  if (/guest=/.test(location.search)) return;
  try { if (localStorage.getItem(KEY)) return; } catch (error) { /* storage is off: ask again each time */ }

  var SHARE = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-5px"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
  var steps = apple
    ? ['Tap <b>Share</b> ' + SHARE + '<small>Can’t see it? Tap <b>•••</b> first.</small>',
      'Choose <b>Add to Home Screen</b>, then <b>Add</b>.',
      'Open <b>QB Sense</b> from your home screen.<small>You may need to log in again there.</small>']
    : ['Open your browser’s menu <b>⋮</b><small>It is in a corner of the screen.</small>',
      'Choose <b>Add to Home screen</b> or <b>Install app</b>.',
      'Open <b>QB Sense</b> from your home screen.'];

  function show() {
    var css = document.createElement('style');
    css.textContent =
      '.qb-home{position:fixed;inset:0;z-index:2147483100;display:flex;overflow:auto;overscroll-behavior:contain;box-sizing:border-box;' +
      'padding:max(16px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(16px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));' +
      'background:rgba(5,11,22,.94);color:#fff;font:500 19px/1.4 system-ui,Arial,sans-serif;text-align:left;touch-action:pan-y}' +
      '.qb-home *{box-sizing:border-box}' +
      '.qb-home>div{margin:auto;width:100%;max-width:480px;padding:26px 22px;border-radius:20px;background:#0A1628;border:2px solid #FACC15}' +
      '.qb-home h2{margin:0 0 8px;color:#FACC15;font:800 28px/1.2 system-ui,Arial,sans-serif;letter-spacing:0;text-transform:none}' +
      '.qb-home p{margin:0;color:#fff;font:inherit}' +
      '.qb-home ol{list-style:none;margin:20px 0;padding:0;display:grid;gap:16px}' +
      '.qb-home li{display:flex;gap:14px;margin:0;color:#fff;font:inherit}' +
      '.qb-home li>i{flex:none;width:36px;height:36px;border-radius:50%;background:#FACC15;color:#0A1628;font:800 19px/36px system-ui,Arial,sans-serif;text-align:center}' +
      '.qb-home li>span{padding-top:4px}' +
      '.qb-home small{display:block;margin-top:2px;color:#CBD5E1;font-size:16px}' +
      '.qb-home button{display:block;width:100%;min-height:60px;margin:0;padding:12px 16px;border:0;border-radius:14px;background:#FACC15;color:#0A1628;font:800 19px/1.25 system-ui,Arial,sans-serif;cursor:pointer}' +
      '.qb-home button:focus-visible{outline:3px solid #fff;outline-offset:3px}' +
      // A phone held sideways: the steps sit side by side, so the button stays in view.
      '@media (max-height:480px) and (orientation:landscape){.qb-home{font-size:16px;padding-top:8px;padding-bottom:8px}.qb-home>div{max-width:820px;padding:14px 18px}' +
      '.qb-home h2{font-size:22px;margin-bottom:4px}.qb-home ol{grid-template-columns:repeat(3,1fr);margin:12px 0}.qb-home li{gap:10px}' +
      '.qb-home li>i{width:30px;height:30px;font-size:16px;line-height:30px}.qb-home small{font-size:14px}.qb-home button{min-height:48px;font-size:17px}}';
    document.head.appendChild(css);

    var cover = document.createElement('div');
    cover.className = 'qb-home';
    cover.setAttribute('role', 'dialog');
    cover.setAttribute('aria-modal', 'true');
    cover.setAttribute('aria-labelledby', 'qbHomeTitle');
    cover.innerHTML = '<div><h2 id="qbHomeTitle">Add QB Sense to your home screen</h2>' +
      '<p>' + (/iPhone|iPod/.test(ua) ? 'You need to do this to play full screen on your iPhone.' : 'It then opens like an app, full screen, without the browser’s bars.') + '</p>' +
      '<ol>' + steps.map(function (step, i) { return '<li><i aria-hidden="true">' + (i + 1) + '</i><span>' + step + '</span></li>'; }).join('') + '</ol>' +
      '<button type="button">I understand, I’ll add it to my home screen</button></div>';
    var button = cover.querySelector('button'), scroll = document.documentElement.style.overflow;
    button.addEventListener('click', function () {
      try { localStorage.setItem(KEY, new Date().toISOString()); } catch (error) { /* asked again next time */ }
      document.documentElement.style.overflow = scroll;
      cover.remove();
      css.remove();
    });
    // Touches and keys here must not reach the drill behind.
    ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'click', 'keydown', 'keyup'].forEach(function (name) {
      cover.addEventListener(name, function (event) {
        event.stopPropagation();
        // The button is the only control, so Tab stays on it.
        if (name === 'keydown' && event.key === 'Tab') event.preventDefault();
      });
    });
    document.documentElement.style.overflow = 'hidden';
    document.body.appendChild(cover);
    button.focus({ preventScroll: true });
  }
  // On the main page, wait until the player is signed in: while the sign-in screen (#authOverlay) is
  // showing, the message would cover the sign-up form a guest has just been sent to.
  function signInShowing() {
    var overlay = document.getElementById('authOverlay');
    return !!overlay && getComputedStyle(overlay).display !== 'none';
  }
  function start() {
    if (!signInShowing()) { show(); return; }
    var timer = setInterval(function () {
      if (!signInShowing()) { clearInterval(timer); show(); }
    }, 700);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
