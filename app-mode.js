// The site inside the QB Sense iPhone app. The app is a small shell that shows these pages; it adds
// "QBSenseApp/<version>" to the browser name, and everything here only runs when that is there, so the
// website itself does not change. The pages only load this file inside the app (one line in each <head>).
//
// Inside the app:
//  - window.qbApp is true: home-screen.js and fullscreen.js then leave out "add QB Sense to your home screen".
//  - Google sign-in is taken out: Google does not allow it inside an app's own web view. Email works, and
//    account-password.js lets players who joined with Google set a password on the website.
//  - Parts that have not launched (VR, haptic vest, Live Training, Coach Mode, Players, All-Pro and the
//    group quote that includes it) are taken out of the page, not only hidden: Apple does not accept
//    unfinished or hidden parts in an app. index.html calls qbAppClean() for that before its own scripts run.
//  - Words about a computer, a browser or the website are left out or changed: WORDS below, and
//    "window.qbApp ?" in the scripts that write such words themselves.
//  - Google Analytics never loads and there is no cookie question: analytics.js stops at once in the app.
//  - navigator.vibrate exists: it asks the app for a tap on the hand, which iPhones do not offer web pages.
//  - Checkout, "Manage subscription", parents.html and social links are opened in Safari by the app itself.
//    When the player comes back, plan-gate.js looks for the new package.
(function () {
  'use strict';
  if (!/\bQBSenseApp\//.test(navigator.userAgent)) return;
  window.qbApp = true;
  document.documentElement.classList.add('qb-app');

  // Taken out of the page by qbAppClean(). The style only keeps them from showing for the moment before that: one rule
  // each, so that a mistake in one cannot bring the others back. "section": two 3D drills have a button called #coach.
  // #teamBadge: the player's team, which only looks like the vest.
  var out = ['#googleSignIn', '#authOr', 'header .vest:not(#teamBadge)', 'section#live', 'section#coach', 'section#players',
    '#mainNav [data-page="live"]', '#mainNav [data-page="coach"]', '#mainNav [data-page="players"]',
    'a[href$="#live"]', 'a[href$="#coach"]', 'a[href$="#players"]', '[data-goto="live"]', '[data-goto="coach"]',
    '#pricing .pr-notice', '#pricing .pr-compare', '#quoteCard', '.footer-social', '[data-qb-install]'];
  var style = document.createElement('style');
  style.textContent = out.map(function (part) { return '.qb-app ' + part + '{display:none!important}'; }).join('') +
    '.qb-app-foot a{color:inherit;font-weight:800;margin:0 8px}.qb-app-note a{color:#14532D;font-weight:800}' +
    '.qb-app-note{margin:14px 0 0;padding:10px 12px;border-radius:10px;background:#0F1930;color:#D5DEEA;font-size:13px;line-height:1.45;text-align:center}';
  document.head.appendChild(style);

  // Words for a computer or a website, and what the app says. A new sentence also needs its pairs in lang/.
  var WORDS = [
    [' Best with a keyboard.', ''],
    [' Use W/A/S/D or the arrow keys.', ' Drag the joystick to move.'],
    ['Replays are kept in this browser on this device.', 'Replays are kept on this device.'],
    [/ ?If players have been added to the Players tab,[^.]*\./, ''],
    ['Automatic website plays', 'Automatic plays'],
    ['It stays in this browser after you refresh.', 'It stays on this device.'],
    ['Click to pick a file', 'Tap to pick a file'],
    [/Click the 3D view, then:[^.]*\. ?/, ''], // the keyboard help under the 3D view; what else it says stays
    [/M(, P)? and [PK] call a timeout[^.]*\. ?/, ''],
    ['QB Sense VR helps', 'QB Sense helps']
  ];

  if (!navigator.vibrate) {
    navigator.vibrate = function (pattern) {
      try {
        window.webkit.messageHandlers.qbHaptic.postMessage([].concat(pattern).map(Number));
        return true;
      } catch (error) { return false; }
    };
  }

  function all(selector, change) { [].forEach.call(document.querySelectorAll(selector), change); }
  function remove(element) { element.remove(); }
  function text(selector, words) { var element = document.querySelector(selector); if (element) element.textContent = words; }

  function login() {
    var button = document.getElementById('googleSignIn');
    if (!button) return;
    var note = document.createElement('p');
    note.className = 'qb-app-note';
    note.innerHTML = 'Joined with Google? <a href="index.html?set-password">Set a password</a> in Safari first, then log in here with your email.'; // the app opens this link in Safari
    button.after(note);
    all('.auth-features span', function (chip) { if (/coach mode/i.test(chip.textContent)) chip.remove(); });
  }

  // The package cards, before pricing-checkout.js reads them. Rookie, Varsity, their prices and the payment stay as they are.
  function pricing() {
    var intro = document.querySelector('#pricing .pr-hero p');
    if (intro) [].slice.call(intro.childNodes).forEach(function (node) {
      if (node.nodeType === 3) node.nodeValue = node.nodeValue.replace(' All-Pro adds VR headset training and Players (coming soon). Coaches and teams can request a quote.', '').replace(' All-Pro opens with VR training.', '');
    });
    all('#pricing .price-card', function (card) {
      var tier = card.querySelector('.price-tier');
      if (tier && tier.textContent.trim() === 'All-Pro') card.remove();
    });
    all('#pricing .price-features li', function (line) { if (/headset|vest/i.test(line.textContent)) line.remove(); });
    // "No headset needed", the last line of the price box.
    all('#pricing .price-total', function (box) {
      [].slice.call(box.childNodes).forEach(function (node) {
        if (node.nodeType !== 3 || !/headset|vest/i.test(node.nodeValue)) return;
        if (node.previousSibling && node.previousSibling.nodeName === 'BR') node.previousSibling.remove();
        node.remove();
      });
    });
  }

  // "Cookie settings" links: with the brackets around the one on the sign-up card.
  function cookies() {
    all('.qb-cookie-settings', function (link) {
      var before = link.previousSibling, after = link.nextSibling;
      if (before && after && before.nodeType === 3 && after.nodeType === 3 && /\($/.test(before.nodeValue) && /^\)/.test(after.nodeValue)) {
        before.nodeValue = before.nodeValue.replace(/ ?\($/, '');
        after.nodeValue = after.nodeValue.slice(1);
      }
      if (!link.closest('main p')) link.remove(); // the Privacy Policy's own sentence about them stays whole
    });
  }

  function words() {
    var texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), node, old, now;
    while ((node = texts.nextNode())) {
      if (/^(SCRIPT|STYLE)$/.test(node.parentNode.nodeName)) continue;
      old = now = node.nodeValue;
      WORDS.forEach(function (pair) { now = now.replace(pair[0], pair[1]); });
      if (now !== old) node.nodeValue = now;
    }
  }

  // index.html calls this right after its last part and before its scripts, so they start with the page as it stays.
  window.qbAppClean = function () {
    login();
    pricing();
    out.forEach(function (part) { all(part, remove); });
    cookies();
    words();
  };

  function start() {
    // Every page, and what the page's own scripts have added since (the tabs on top of the Playbook page).
    window.qbAppClean();
    all('[aria-label*="QB Sense VR"]', function (element) { element.setAttribute('aria-label', element.getAttribute('aria-label').replace('QB Sense VR', 'QB Sense')); });
    // The landing page sells the website: inside the app every link to it goes to the app's own start page.
    all('a[href^="landing.html"],a[href^="/landing.html"]', function (link) {
      link.setAttribute('href', 'index.html');
      if (/back to the site/i.test(link.textContent)) link.textContent = '← Back';
    });
    text('#checkoutCard > p', 'Choose your plan. The payment page opens in Safari; then come back to the app.');
    var about = document.querySelector('main > h2#cookies');
    if (about) {
      var note = document.createElement('p');
      note.innerHTML = '<strong>In the iPhone app, Google Analytics is off.</strong> What this page says about Google Analytics and its cookies is about the website only.';
      about.after(note);
    }
    var foot = document.getElementById('home') && document.querySelector('body > footer');
    if (foot) {
      foot.className = 'qb-app-foot';
      foot.innerHTML = '<a href="terms.html">Terms of Use</a><a href="privacy.html">Privacy Policy</a><a href="mailto:hello@qbsense.com">Contact</a>';
    }
  }
  // After the page's own scripts have built their parts (pricing-checkout.js adds the payment card then).
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 0); }); else start();
})();
