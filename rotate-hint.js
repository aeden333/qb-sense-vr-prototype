// Read & Throw on a phone held upright. In Safari, Chrome and the like: a small note above the buttons says that
// sideways shows more. Nothing is blocked: upright, the field map (field-map.js) shows every receiver. The note
// goes away with the first snap, with its x (both for this visit), or once the phone is sideways.
// In the browsers inside Instagram, Facebook, TikTok and Snapchat, which cannot turn: a full screen offers to open
// the drill in Safari or Chrome (the user wants to keep that one, 2026-12-22). "Play upright" closes it for this visit.
// Until 2026-12-22 everybody got a full screen (39 of 66 players chose "Play upright" there), so the events carry
// style 'tip' or 'screen' since then.
// Not on computers or tablets, inside another drill (?drive), or for a replay.
// The full screen sits above the Call the play boxes (z-index 2147482900) and below plan-gate.js's cards (2147483000).
(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  if (window !== window.top || params.has('drive') || params.has('replay')) return;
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
    if (!tip || tip.querySelector('.qb-rotate-steps')) return;
    track('rotate_open_blocked', { app: appName });
    var steps = document.createElement('div');
    steps.className = 'qb-rotate-steps';
    steps.innerHTML =
      '<div class="qb-rotate-arrow" aria-hidden="true">↗</div>' +
      '<b>' + appName + ' blocked the button. Do this instead:</b>' +
      '<ol><li>Tap <span class="qb-key">' + (android ? '⋮' : '•••') + '</span> at the top right</li>' +
      '<li>Tap <span class="qb-key">' + (android ? 'Open in Chrome' : 'Open in external browser') + '</span></li></ol>' +
      '<span class="qb-rotate-or">or copy the link and paste it into ' + (android ? 'Chrome' : 'Safari') + '</span>' +
      '<button type="button" class="qb-rotate-copy">Copy link</button>';
    var open = tip.querySelector('.qb-rotate-open'), small = tip.querySelector('small');
    if (small) small.remove();
    open.replaceWith(steps);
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
  }
  var upright = matchMedia('(orientation: portrait)');
  var tip = null, shown = false; // tip: the note, or in those apps the full screen
  function skipped() { try { return sessionStorage.getItem(KEY) === '1'; } catch (error) { return false; } }
  function track(name, p) { p = p || {}; p.style = inApp ? 'screen' : 'tip'; if (window.qbTrack) window.qbTrack(name, p); }
  function done() { try { sessionStorage.setItem(KEY, '1'); } catch (error) { /* closed for this page only */ } hide(); }
  function skip() { track('rotate_skip'); done(); }
  // Taps here must not reach the drill behind.
  function keepTaps(box) {
    ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(function (name) { box.addEventListener(name, function (event) { event.stopPropagation(); }); });
  }

  function build() {
    var css = document.createElement('style');
    css.textContent =
      '.qb-rotate{position:fixed;inset:0;z-index:2147482950;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;' +
      'padding:24px;box-sizing:border-box;text-align:center;color:#fff;font:500 18px/1.4 system-ui,-apple-system,Arial,sans-serif;' +
      'background:radial-gradient(circle at 50% 35%,rgba(250,204,21,.16),transparent 55%),#050B16}' +
      // The note, above the drill's own buttons (place() sets how high).
      '.qb-turn{position:fixed;z-index:4;left:50%;transform:translateX(-50%);display:flex;align-items:center;gap:10px;box-sizing:border-box;width:max-content;max-width:calc(100vw - 16px);padding:6px 6px 6px 12px;border:1px solid rgba(250,204,21,.55);' +
      'border-radius:14px;background:rgba(10,22,40,.93);color:#fff;font:600 13px/1.3 system-ui,-apple-system,Arial,sans-serif;box-shadow:0 8px 22px rgba(0,0,0,.4)}' +
      '.qb-turn svg{flex:none;width:24px;height:24px;transform:rotate(-90deg)}' +
      '.qb-turn button{flex:none;border:0;cursor:pointer}' +
      '.qb-turn .qb-turn-x{width:38px;height:38px;background:transparent;color:#CBD5E1;font:700 20px/1 system-ui,Arial,sans-serif}' +
      // Only between plays, and not over a result, the Call the play boxes or a replay.
      '.live .qb-turn,.reviewing .qb-turn,body:has(#result:not([hidden])) .qb-turn{display:none}' +
      '.qb-rotate svg{width:96px;height:96px;animation:qbTurn 2.4s ease-in-out infinite}' +
      '@keyframes qbTurn{0%,20%{transform:rotate(0)}50%,80%{transform:rotate(-90deg)}100%{transform:rotate(0)}}' +
      '@media (prefers-reduced-motion:reduce){.qb-rotate svg{animation:none;transform:rotate(-90deg)}}' +
      '.qb-rotate h2{margin:0;color:#FACC15;font:800 28px/1.2 system-ui,-apple-system,Arial,sans-serif}' +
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
      '@keyframes qbPoint{50%{transform:translate(5px,-5px)}}';
    document.head.appendChild(css);
    var icon = '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="18" y="5" width="28" height="54" rx="6" fill="none" stroke="#FACC15" stroke-width="5"/><circle cx="32" cy="50" r="3" fill="#FACC15"/></svg>';
    tip = document.createElement('div');
    if (inApp) {
      tip.className = 'qb-rotate';
      tip.setAttribute('role', 'dialog');
      tip.setAttribute('aria-modal', 'true');
      tip.setAttribute('aria-labelledby', 'qbRotateTitle');
      tip.innerHTML = icon +
        '<h2 id="qbRotateTitle">Open in ' + (android ? 'Chrome' : 'Safari') + ' to play sideways</h2>' +
        '<p>' + appName + '’s browser can’t turn sideways. Sideways shows the whole field and every receiver.</p>' +
        '<button type="button" class="qb-rotate-open">Open in ' + (android ? 'Chrome' : 'Safari') + '</button>' +
        '<small>Nothing happens? Tap ••• at the top, then Open in browser. You sign in once more there.</small>' +
        '<button type="button" class="qb-rotate-skip">Play upright</button>';
      tip.querySelector('.qb-rotate-open').addEventListener('click', openOutside);
    } else {
      tip.className = 'qb-turn';
      tip.setAttribute('role', 'note');
      tip.innerHTML = icon + '<span>Turn your phone sideways to see more.</span><button type="button" class="qb-turn-x" aria-label="Close this tip">×</button>';
    }
    tip.querySelector('.qb-rotate-skip,.qb-turn-x').addEventListener('click', skip);
    keepTaps(tip);
  }
  // Right above the drill's button bar, which is higher before the snap than during it.
  function place() {
    var bar = document.getElementById('bar');
    if (!inApp && tip && tip.isConnected && bar) tip.style.bottom = Math.round(innerHeight - bar.getBoundingClientRect().top + 8) + 'px';
  }
  function show() {
    if (!tip) build();
    if (!tip.isConnected) document.body.appendChild(tip);
    place();
    if (!shown) {
      shown = true;
      track('rotate_prompt');
      if (window.ResizeObserver && document.getElementById('bar')) new ResizeObserver(place).observe(document.getElementById('bar'));
      // The first snap ends it.
      new MutationObserver(function (list, me) { if (document.documentElement.classList.contains('live')) { me.disconnect(); done(); } })
        .observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    }
  }
  function hide() { if (tip && tip.isConnected) tip.remove(); }
  function check() {
    if (upright.matches && !skipped()) show();
    else {
      if (tip && tip.isConnected && !upright.matches) track('rotate_done');
      hide();
    }
  }
  if (upright.addEventListener) upright.addEventListener('change', check); else upright.addListener(check);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check); else check();
})();
