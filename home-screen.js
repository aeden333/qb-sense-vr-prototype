// Getting QB Sense as an app: from the home screen (or the desktop) it opens full screen without the
// browser's bars (site.webmanifest, display "standalone").
//
// 1. The message: asks phone and tablet players once to add QB Sense. It covers the page and stays until
//    the player taps a button: there is no X and no timer. The answer is kept in this browser. Never shown
//    on computers, when the site is already opened as an app, or in a drill shown inside another page,
//    nor to guests or on the sign-in screen.
// 2. The "Get the app" buttons: any element with data-qb-install (hidden in the page) is shown where the
//    app can be added, and opens the browser's own install window or the same message.
//    <script src="home-screen.js" data-buttons-only> gives a page the buttons without the message
//    (landing.html). landing.html?get-app opens the message straight away, for links from other apps.
// 3. Registers sw.js, which shows offline.html when there is no internet.
(function () {
  'use strict';
  if (window !== window.top || window.qbApp) return; // qbApp: already inside the iPhone app (app-mode.js)
  var KEY = 'qbsense_home_screen_ok';       // the message was answered in this browser
  var APP_KEY = 'qbsense_app_installed';    // the app was added from this browser (Android and computers)
  var script = document.currentScript;
  var buttonsOnly = Boolean(script && script.hasAttribute('data-buttons-only'));
  var ua = navigator.userAgent;
  // iPads say they are Macs, but Macs have no touch screen.
  var apple = /iPhone|iPod|iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var android = /Android/.test(ua);
  // Instagram's, Facebook's, TikTok's and Snapchat's own browsers cannot add an app (same list as rotate-hint.js).
  var inApp = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|TikTok|Bytedance|Snapchat|Line\//i.test(ua);
  // On iPhones Instagram and Facebook block every link that opens Safari (see rotate-hint.js): only their ••• menu works.
  var menuOnly = apple && /Instagram|FBAN|FBAV|FB_IAB/i.test(ua);
  var installed = navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;

  function read(key) { try { return localStorage.getItem(key); } catch (error) { return null; } }
  function write(key, value) { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch (error) { /* storage is off */ } }
  function track(name, params) { if (window.qbTrack) window.qbTrack(name, params || {}); }

  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () { /* no offline screen */ }); });
  }
  if (installed) { write(APP_KEY, '1'); return; }

  // ------------------------------------------------------------ The browser's own install window
  // Chrome, Edge and Samsung Internet hand it over when they are ready, often only after a tap and half a
  // minute. iPhones and Firefox never do: there the message explains the steps.
  var installEvent = null, card = null;
  window.addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    installEvent = event;
    write(APP_KEY, null);
    updateButtons();
    if (card) card.draw();
  });
  window.addEventListener('appinstalled', function () {
    installEvent = null;
    write(APP_KEY, '1');
    write(KEY, new Date().toISOString());
    track('app_installed');
    if (card) card.close();
    updateButtons();
  });
  // Resolves to true when the player agreed. The browser allows each event to be used once.
  function install(from) {
    var event = installEvent;
    installEvent = null;
    event.prompt();
    return event.userChoice.then(function (choice) {
      var yes = choice.outcome === 'accepted';
      track('app_install_choice', { from: from, choice: choice.outcome });
      if (yes) write(KEY, new Date().toISOString());
      updateButtons();
      return yes;
    }, function () { updateButtons(); return false; });
  }

  // ------------------------------------------------------------ The "Get the app" buttons
  function updateButtons() {
    var show = Boolean(installEvent) || ((apple || android) && !read(APP_KEY));
    document.querySelectorAll('[data-qb-install]').forEach(function (element) { element.hidden = !show; });
  }
  document.addEventListener('click', function (event) {
    var button = event.target.closest && event.target.closest('[data-qb-install] button, button[data-qb-install]');
    if (!button) return;
    event.preventDefault();
    track('app_button', { page: location.pathname });
    if (installEvent) install('button'); else show(false);
  });

  // ------------------------------------------------------------ The message
  var SHARE = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:-5px"><path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/></svg>';
  var steps = apple
    ? ['Tap <b>Share</b> ' + SHARE + '<small>Can’t see it? Tap <b>•••</b> first.</small>',
      'Choose <b>Add to Home Screen</b>, then <b>Add</b>.<small>Leave <b>Open as Web App</b> on if you see it.</small>',
      'Open <b>QB Sense</b> from your home screen.<small>You may need to log in again there.</small>']
    : ['Open your browser’s menu <b>⋮</b><small>It is in a corner of the screen.</small>',
      'Choose <b>Add to Home screen</b> or <b>Install app</b>.',
      'Open <b>QB Sense</b> from your home screen.'];
  var browser = android ? 'Chrome' : 'Safari';

  function openOutside() {
    var url = location.origin + '/landing.html?get-app';
    track('app_open_browser');
    location.href = android
      ? 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' + encodeURIComponent(url) + ';end'
      : url.replace(/^https?:\/\//, 'x-safari-https://');
  }

  // asked: shown by itself (true), or opened by the player from a button (false).
  function show(asked) {
    if (card) return;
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
      '.qb-home .qb-home-menu{margin:20px 0 10px;padding:16px 18px;border:2px solid #FACC15;border-radius:14px;background:rgba(250,204,21,.08)}' +
      '.qb-home-menu b{color:#FACC15}' +
      '.qb-home button{display:block;width:100%;min-height:60px;margin:0;padding:12px 16px;border:0;border-radius:14px;background:#FACC15;color:#0A1628;font:800 19px/1.25 system-ui,Arial,sans-serif;letter-spacing:0;text-transform:none;cursor:pointer}' +
      '.qb-home .qb-home-main{margin:20px 0 10px}' +
      '.qb-home .qb-home-quiet{min-height:48px;background:transparent;color:#CBD5E1;font-size:17px;font-weight:600}' +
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
    var before = document.activeElement, scroll = document.documentElement.style.overflow;

    function close(answered) {
      if (answered) write(KEY, new Date().toISOString());
      document.documentElement.style.overflow = scroll;
      cover.remove();
      css.remove();
      card = null;
      if (before && before.focus && before.isConnected) before.focus({ preventScroll: true });
    }
    // Three versions: open a real browser first, the browser's own install window, or the steps by hand.
    // Drawn again if the install window becomes available while the steps are showing.
    function draw() {
      var html;
      if (inApp) {
        html = '<h2 id="qbHomeTitle">Get the QB Sense app</h2>' +
          '<p>This browser can’t add apps. Open QB Sense in ' + browser + ' first, then add it to your home screen.</p>' +
          (menuOnly
            ? '<p class="qb-home-menu">Tap <b>•••</b> at the top right, then <b>Open in external browser</b>.</p>'
            : '<button type="button" class="qb-home-main" data-do="outside">Open in ' + browser + '</button>' +
              '<p><small>Nothing happens? Tap <b>' + (android ? '⋮' : '•••') + '</b> at the top right, then <b>' + (android ? 'Open in Chrome' : 'Open in external browser') + '</b>.</small></p>') +
          '<button type="button" class="qb-home-quiet" data-do="close">Keep playing here</button>';
      } else if (installEvent) {
        html = '<h2 id="qbHomeTitle">Get the QB Sense app</h2>' +
          '<p>It opens full screen from your home screen, without the browser’s bars. Free, and it takes almost no space.</p>' +
          '<button type="button" class="qb-home-main" data-do="install">Install the app</button>' +
          '<button type="button" class="qb-home-quiet" data-do="close">Not now</button>';
      } else {
        html = '<h2 id="qbHomeTitle">Add QB Sense to your home screen</h2>' +
          '<p>' + (/iPhone|iPod/.test(ua) ? 'You need to do this to play full screen on your iPhone.' : 'It then opens like an app, full screen, without the browser’s bars.') + '</p>' +
          '<ol>' + steps.map(function (step, i) { return '<li><i aria-hidden="true">' + (i + 1) + '</i><span>' + step + '</span></li>'; }).join('') + '</ol>' +
          '<button type="button" data-do="close">' + (asked ? 'I understand, I’ll add it to my home screen' : 'Got it') + '</button>';
      }
      cover.innerHTML = '<div>' + html + '</div>';
      if (cover.isConnected) cover.querySelector('button').focus({ preventScroll: true });
    }
    cover.addEventListener('click', function (event) {
      var button = event.target.closest('button');
      if (!button) return;
      if (button.dataset.do === 'outside') openOutside();
      else if (button.dataset.do === 'install' && installEvent) install('message').then(function () { if (card) card.close(); });   // yes or no, the player has answered
      else close(true);
    });
    // Touches and keys here must not reach the drill behind.
    ['pointerdown', 'pointermove', 'pointerup', 'touchstart', 'touchmove', 'touchend', 'mousedown', 'mouseup', 'click', 'keydown', 'keyup'].forEach(function (name) {
      cover.addEventListener(name, function (event) {
        event.stopPropagation();
        // Tab stays on the buttons of the message.
        if (name === 'keydown' && event.key === 'Tab') {
          event.preventDefault();
          var all = Array.prototype.slice.call(cover.querySelectorAll('button'));
          all[(all.indexOf(document.activeElement) + (event.shiftKey ? all.length - 1 : 1)) % all.length].focus();
        }
        if (name === 'keydown' && event.key === 'Escape' && !asked) close(true);
      });
    });
    card = { draw: draw, close: function () { close(true); } };
    draw();
    document.documentElement.style.overflow = 'hidden';
    document.body.appendChild(cover);
    cover.querySelector('button').focus({ preventScroll: true });
    track('app_message', { how: asked ? 'asked' : 'button', kind: inApp ? 'open_browser' : installEvent ? 'install' : 'steps' });
  }

  // ------------------------------------------------------------ When the message shows by itself
  // On the main page, wait until the player is signed in: while the sign-in screen (#authOverlay) is
  // showing, the message would cover the sign-up form a guest has just been sent to.
  function signInShowing() {
    var overlay = document.getElementById('authOverlay');
    return !!overlay && getComputedStyle(overlay).display !== 'none';
  }
  function start() {
    updateButtons();
    if (buttonsOnly) {
      if (/[?&]get-app/.test(location.search) && (apple || android)) show(false);
      return;
    }
    // Not for guests trying the free drill (read-throw.html?guest=1): the home screen icon opens the
    // sign-in page, and an iPhone home screen app keeps its own storage (the guest's reps would be lost).
    // They are asked once they have an account.
    if ((!apple && !android) || /guest=|set-password/.test(location.search) || read(KEY)) return;
    if (!signInShowing()) { show(true); return; }
    var timer = setInterval(function () {
      if (!signInShowing()) { clearInterval(timer); if (!read(KEY)) show(true); }
    }, 700);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
