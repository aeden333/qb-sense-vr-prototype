// Every drill on a phone held upright (first only Read & Throw, all of them since the user asked for it): upright, a 3D
// view shows only the middle of the field, so outside receivers are off screen, and a 2D field is small (sideways.js
// lets it fill a sideways screen). A screen asks the player to turn the phone sideways and goes away by itself
// once they do. "Play upright" closes it for this visit (some phones have rotation lock on); upright, the
// player then turns the view to find his receivers.
// For a few hours on 2026-12-22 this was a small note instead; the user asked for the full screen back.
// The events carry style 'screen' (the note's were 'tip').
// Not on computers or tablets, inside another drill (?drive), or for a replay.
// Sits above the Call the play boxes (z-index 2147482900) and below plan-gate.js's cards (2147483000).
(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  if (window !== window.top || params.has('drive') || params.has('replay')) return;
  // A visitor's first drill is made for a phone held upright (first-drill.js, the same rule as its "page"). A player who is signed
  // in gets the whole drill there, so he is asked.
  function visitor() { return Boolean(window.QBFirst ? window.QBFirst.page : params.has('guest') && !params.has('rpo')) && !(window.qbAccount && !window.qbAccount.guest); }
  var computer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var phone = !computer && (matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 560) &&
    Math.min(screen.width, screen.height) < 600;
  if (!phone) return;
  var KEY = 'qbsense_rotate_skip';
  // Instagram's, Facebook's, TikTok's and Snapchat's own browsers never turn sideways (the apps are locked
  // upright), so there the screen offers to open the drill in Safari or Chrome instead.
  var ua = navigator.userAgent;
  var inApp = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|TikTok|Bytedance|Snapchat|Line\//i.test(ua);
  var appName = /Instagram/i.test(ua) ? 'Instagram' : /FBAN|FBAV|FB_IAB/i.test(ua) ? 'Facebook' :
    /musical_ly|TikTok|Bytedance/i.test(ua) ? 'TikTok' : /Snapchat/i.test(ua) ? 'Snapchat' : 'This app';
  var android = /Android/i.test(ua);
  // On iPhones Instagram and Facebook block every link that opens Safari (since spring 2026; on 2026-12-24 the
  // button did nothing on a real iPhone). Only the app's own ••• menu works, so there the steps show right away.
  var menuOnly = !android && /Instagram|FBAN|FBAV|FB_IAB/i.test(ua);
  function openOutside() {
    var url = location.href;
    track('rotate_open_browser', { app: appName });
    if (android) {
      location.href = 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=' +
        encodeURIComponent(url) + ';end';
    } else {
      location.href = url.replace(/^https?:\/\//, 'x-safari-https://');
    }
    // Some apps (and older iPhones) block the jump. If the page is still showing a moment later, the
    // screen switches to step-by-step help with an arrow at the app's menu and a Copy link button.
    setTimeout(function () { if (!document.hidden) showSteps(); }, 1200);
  }
  function showSteps() {
    if (!cover || cover.querySelector('.qb-rotate-steps')) return;
    track('rotate_open_blocked', { app: appName });
    var open = cover.querySelector('.qb-rotate-open'), small = cover.querySelector('small');
    if (small) small.remove();
    open.replaceWith(menuSteps(true));
  }
  // afterButton: the button was tapped and nothing opened.
  function menuSteps(afterButton) {
    var steps = document.createElement('div');
    steps.className = 'qb-rotate-steps';
    steps.innerHTML =
      '<div class="qb-rotate-arrow" aria-hidden="true">↗</div>' +
      (afterButton ? '<b>' + appName + ' blocked the button. Do this instead:</b>' : '') +
      '<ol><li>Tap <span class="qb-key">' + (android ? '⋮' : '•••') + '</span> at the top right</li>' +
      '<li>Tap <span class="qb-key">' + (android ? 'Open in Chrome' : 'Open in external browser') + '</span></li></ol>' +
      '<span class="qb-rotate-or">or copy the link and paste it into ' + (android ? 'Chrome' : 'Safari') + '</span>' +
      '<button type="button" class="qb-rotate-copy">Copy link</button>';
    var copy = steps.querySelector('.qb-rotate-copy');
    copy.addEventListener('click', function () {
      var url = location.href;
      function done() { copy.textContent = 'Link copied ✓'; track('rotate_copy_link'); }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(done, fallback);
      else fallback();
      function fallback() {
        var box = document.createElement('textarea');
        box.value = url; box.setAttribute('readonly', ''); box.style.cssText = 'position:fixed;opacity:0';
        document.body.appendChild(box); box.select();
        try { document.execCommand('copy'); done(); } catch (error) { copy.textContent = url; }
        box.remove();
      }
    });
    return steps;
  }
  // What the player gets for turning the phone, by drill.
  var page = (location.pathname.split('/').pop() || '').replace(/\.html$/, '');
  var why = page === 'read-throw' ? 'You see the whole field and every receiver.' :
    page === 'blitz-3d' || page === 'pocket-pressure-3d' ? 'You see the whole line and every rusher.' : 'The field is bigger and easier to read.';
  var whyInApp = page === 'read-throw' ? 'Sideways shows the whole field and every receiver.' :
    page === 'blitz-3d' || page === 'pocket-pressure-3d' ? 'Sideways shows the whole line and every rusher.' : 'Sideways, the field is bigger and easier to read.';
  var upright = matchMedia('(orientation: portrait)');
  var cover = null, shown = false;
  function skipped() { try { return sessionStorage.getItem(KEY) === '1'; } catch (error) { return false; } }
  function track(name, p) { p = p || {}; p.style = 'screen'; p.drill_name = page; if (window.qbTrack) window.qbTrack(name, p); }

  function build() {
    var css = document.createElement('style');
    css.textContent =
      '.qb-rotate{position:fixed;inset:0;z-index:2147482950;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;' +
      'padding:24px;box-sizing:border-box;text-align:center;color:#fff;font:500 18px/1.4 system-ui,-apple-system,Arial,sans-serif;' +
      'background:radial-gradient(circle at 50% 35%,rgba(250,204,21,.16),transparent 55%),#050B16}' +
      // Gone the moment the phone is turned, also while a busy 3D view is slow to report it to check().
      '@media (orientation:landscape){.qb-rotate{display:none}}' +
      '.qb-rotate svg{width:96px;height:96px;animation:qbTurn 2.4s ease-in-out infinite}' +
      '@keyframes qbTurn{0%,20%{transform:rotate(0)}50%,80%{transform:rotate(-90deg)}100%{transform:rotate(0)}}' +
      '@media (prefers-reduced-motion:reduce){.qb-rotate svg{animation:none;transform:rotate(-90deg)}}' +
      '.qb-rotate h2{margin:0;color:#FACC15;letter-spacing:0;text-transform:none;font:800 28px/1.2 system-ui,-apple-system,Arial,sans-serif}' +
      '.qb-rotate p{margin:0;max-width:320px;color:#E2E8F0}' +
      '.qb-rotate small{display:block;max-width:320px;color:#94A3B8;font-size:14px}' +
      '.qb-rotate button{margin-top:6px;padding:10px 18px;border:1px solid #334155;border-radius:12px;background:transparent;color:#CBD5E1;font:600 15px system-ui,Arial,sans-serif}' +
      '.qb-rotate .qb-rotate-open{padding:14px 26px;border:0;border-radius:14px;background:#FACC15;color:#0A1628;font:800 17px system-ui,Arial,sans-serif}' +
      '.qb-rotate-steps{max-width:330px;padding:16px 18px;border:2px solid #FACC15;border-radius:16px;background:rgba(250,204,21,.08);font-size:16px;text-align:left}' +
      '.qb-rotate-steps b{display:block;color:#FACC15;margin-bottom:6px}' +
      '.qb-rotate-steps ol{margin:0 0 10px;padding-left:22px}.qb-rotate-steps li{margin:4px 0}' +
      '.qb-rotate .qb-key{display:inline-block;padding:1px 8px;border-radius:6px;background:#fff;color:#0A1628;font-weight:800}' +
      '.qb-rotate-or{display:block;color:#94A3B8;font-size:14px}' +
      '.qb-rotate .qb-rotate-copy{width:100%;margin-top:8px;background:#FACC15;color:#0A1628;border:0;font-weight:800}' +
      '.qb-rotate-arrow{position:fixed;top:6px;right:14px;color:#FACC15;font:900 44px/1 system-ui,Arial,sans-serif;animation:qbPoint 1s ease-in-out infinite}' +
      '@keyframes qbPoint{50%{transform:translate(5px,-5px)}}' +
      // The steps are the main thing there: larger, and the picture makes room on a small phone.
      '.qb-rotate-menu{gap:14px}.qb-rotate-menu svg{width:72px;height:72px}.qb-rotate-menu .qb-rotate-steps{padding:14px;font-size:17px}' +
      '.qb-rotate-menu .qb-rotate-steps li{margin:8px 0}.qb-rotate-menu .qb-rotate-steps ol{padding-left:20px}' +
      '@media (max-height:600px){.qb-rotate-menu svg{display:none}}@media (max-height:500px){.qb-rotate-menu p{display:none}}';
    document.head.appendChild(css);
    cover = document.createElement('div');
    cover.className = 'qb-rotate';
    cover.setAttribute('role', 'dialog');
    cover.setAttribute('aria-modal', 'true');
    cover.setAttribute('aria-labelledby', 'qbRotateTitle');
    var phoneIcon = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="20" y="6" width="24" height="52" rx="5" fill="none" stroke="#FACC15" stroke-width="4"/>' +
      '<circle cx="32" cy="51" r="2.5" fill="#FACC15"/></svg>';
    if (menuOnly) {
      cover.classList.add('qb-rotate-menu');
      cover.innerHTML = phoneIcon +
        '<h2 id="qbRotateTitle">Open in Safari to play sideways</h2>' +
        '<p>' + appName + '’s browser can’t turn sideways. ' + whyInApp + '</p>' +
        '<button type="button" class="qb-rotate-skip">Play upright</button>';
      cover.insertBefore(menuSteps(false), cover.querySelector('.qb-rotate-skip'));
    } else if (inApp) {
      cover.innerHTML = phoneIcon +
        '<h2 id="qbRotateTitle">Open in ' + (android ? 'Chrome' : 'Safari') + ' to play sideways</h2>' +
        '<p>' + appName + '’s browser can’t turn sideways. ' + whyInApp + '</p>' +
        '<button type="button" class="qb-rotate-open">Open in ' + (android ? 'Chrome' : 'Safari') + '</button>' +
        '<small>Nothing happens? Tap ••• at the top, then Open in browser. You sign in once more there.</small>' +
        '<button type="button" class="qb-rotate-skip">Play upright</button>';
      cover.querySelector('.qb-rotate-open').addEventListener('click', openOutside);
    } else {
      cover.innerHTML = phoneIcon +
        '<h2 id="qbRotateTitle">Turn your phone sideways</h2>' +
        '<p>' + why + '</p>' +
        '<small>Nothing happens? Switch off rotation lock in your phone’s control center.</small>' +
        '<button type="button" class="qb-rotate-skip">Play upright</button>';
    }
    cover.querySelector('.qb-rotate-skip').addEventListener('click', function () {
      try { sessionStorage.setItem(KEY, '1'); } catch (error) { /* closed for this page only */ }
      track('rotate_skip');
      hide();
    });
    // Taps here must not reach the drill behind.
    ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(function (name) {
      cover.addEventListener(name, function (event) { event.stopPropagation(); });
    });
  }
  // In full screen only that element is drawn, so there the screen goes inside it.
  function place() {
    var full = document.fullscreenElement || document.webkitFullscreenElement;
    var host = full && full !== document.documentElement && full.tagName !== 'IFRAME' ? full : document.body;
    if (cover.parentNode !== host) host.appendChild(cover);
  }
  ['fullscreenchange', 'webkitfullscreenchange'].forEach(function (name) {
    document.addEventListener(name, function () { if (cover && cover.isConnected) place(); });
  });
  function show() {
    if (!cover) build();
    place();
    if (!shown) { shown = true; track('rotate_prompt'); }
  }
  function hide() { if (cover && cover.isConnected) cover.remove(); }
  function check() {
    if (upright.matches && !skipped() && !visitor()) show();
    else {
      if (cover && cover.isConnected && !upright.matches) track('rotate_done');
      hide();
    }
  }
  if (upright.addEventListener) upright.addEventListener('change', check); else upright.addListener(check);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check); else check();
  if (params.has('guest')) window.addEventListener('qbplan', check);
})();
