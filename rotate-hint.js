// Read & Throw on a phone held upright: the 3D view shows only the middle of the field, so outside
// receivers are off screen. A screen asks the player to turn the phone sideways and goes away by itself
// once they do. "Play upright" closes it for this visit (some phones have rotation lock on).
// Not on computers or tablets, inside another drill (?drive), or for a replay.
// Sits above the Call the play boxes (z-index 2147482900) and below plan-gate.js's cards (2147483000).
(function () {
  'use strict';
  var params = new URLSearchParams(location.search);
  if (window !== window.top || params.has('drive') || params.has('replay')) return;
  var computer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var phone = !computer && (matchMedia('(pointer: coarse)').matches || Math.min(screen.width, screen.height) < 560) &&
    Math.min(screen.width, screen.height) < 600;
  if (!phone) return;
  var KEY = 'qbsense_rotate_skip';
  var upright = matchMedia('(orientation: portrait)');
  var cover = null, shown = false;
  function skipped() { try { return sessionStorage.getItem(KEY) === '1'; } catch (error) { return false; } }
  function track(name, p) { if (window.qbTrack) window.qbTrack(name, p || {}); }

  function build() {
    var css = document.createElement('style');
    css.textContent =
      '.qb-rotate{position:fixed;inset:0;z-index:2147482950;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;' +
      'padding:24px;box-sizing:border-box;text-align:center;color:#fff;font:500 18px/1.4 system-ui,-apple-system,Arial,sans-serif;' +
      'background:radial-gradient(circle at 50% 35%,rgba(250,204,21,.16),transparent 55%),#050B16}' +
      '.qb-rotate svg{width:96px;height:96px;animation:qbTurn 2.4s ease-in-out infinite}' +
      '@keyframes qbTurn{0%,20%{transform:rotate(0)}50%,80%{transform:rotate(-90deg)}100%{transform:rotate(0)}}' +
      '@media (prefers-reduced-motion:reduce){.qb-rotate svg{animation:none;transform:rotate(-90deg)}}' +
      '.qb-rotate h2{margin:0;color:#FACC15;font:800 28px/1.2 system-ui,-apple-system,Arial,sans-serif}' +
      '.qb-rotate p{margin:0;max-width:320px;color:#E2E8F0}' +
      '.qb-rotate small{display:block;max-width:320px;color:#94A3B8;font-size:14px}' +
      '.qb-rotate button{margin-top:6px;padding:10px 18px;border:1px solid #334155;border-radius:12px;background:transparent;color:#CBD5E1;font:600 15px system-ui,Arial,sans-serif}';
    document.head.appendChild(css);
    cover = document.createElement('div');
    cover.className = 'qb-rotate';
    cover.setAttribute('role', 'dialog');
    cover.setAttribute('aria-modal', 'true');
    cover.setAttribute('aria-labelledby', 'qbRotateTitle');
    cover.innerHTML =
      '<svg viewBox="0 0 64 64" aria-hidden="true"><rect x="20" y="6" width="24" height="52" rx="5" fill="none" stroke="#FACC15" stroke-width="4"/>' +
      '<circle cx="32" cy="51" r="2.5" fill="#FACC15"/></svg>' +
      '<h2 id="qbRotateTitle">Turn your phone sideways</h2>' +
      '<p>You see the whole field and every receiver.</p>' +
      '<small>Nothing happens? Switch off rotation lock in your phone’s control center.</small>' +
      '<button type="button">Play upright</button>';
    cover.querySelector('button').addEventListener('click', function () {
      try { sessionStorage.setItem(KEY, '1'); } catch (error) { /* closed for this page only */ }
      track('rotate_skip');
      hide();
    });
    // Taps here must not reach the drill behind.
    ['pointerdown', 'touchstart', 'mousedown', 'click'].forEach(function (name) {
      cover.addEventListener(name, function (event) { event.stopPropagation(); });
    });
  }
  function show() {
    if (!cover) build();
    if (!cover.isConnected) document.body.appendChild(cover);
    if (!shown) { shown = true; track('rotate_prompt'); }
  }
  function hide() { if (cover && cover.isConnected) cover.remove(); }
  function check() {
    if (upright.matches && !skipped()) show();
    else {
      if (cover && cover.isConnected && !upright.matches) track('rotate_done');
      hide();
    }
  }
  if (upright.addEventListener) upright.addEventListener('change', check); else upright.addListener(check);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', check); else check();
})();
