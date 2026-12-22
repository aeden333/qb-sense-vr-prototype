// The site inside the QB Sense iPhone app. The app is a small shell that shows these pages; it adds
// "QBSenseApp/<version>" to the browser name, and everything here only runs when that is there, so the
// website itself does not change. The pages only load this file inside the app (one line in each <head>).
//
// Inside the app:
//  - window.qbApp is true: home-screen.js and fullscreen.js then leave out "add QB Sense to your home screen".
//  - Google sign-in is hidden: Google does not allow it inside an app's own web view. Email works, and
//    account-password.js lets players who joined with Google set a password on the website.
//  - Parts that have not launched (VR, haptic vest, Live Training, Coach Mode, Players, All-Pro and the
//    group quote that includes it) are hidden: Apple does not accept unfinished parts in an app.
//  - navigator.vibrate exists: it asks the app for a tap on the hand, which iPhones do not offer web pages.
//  - Checkout, "Manage subscription", parents.html and social links are opened in Safari by the app itself.
//    When the player comes back, plan-gate.js looks for the new package.
(function () {
  'use strict';
  if (!/\bQBSenseApp\//.test(navigator.userAgent)) return;
  window.qbApp = true;
  document.documentElement.classList.add('qb-app');

  // One rule each, so that a mistake in one cannot bring the others back.
  var hidden = ['#googleSignIn', '#authOr', 'header .vest', '#live', '#coach', '#players',
    '#mainNav [data-page="live"]', '#mainNav [data-page="coach"]', '#mainNav [data-page="players"]',
    'a[href$="#live"]', 'a[href$="#coach"]', 'a[href$="#players"]', '[data-goto="live"]', '[data-goto="coach"]',
    '#pricing .pr-notice', '#pricing .pr-compare', '#quoteCard', '.footer-social', '.qb-app-hide'];
  var style = document.createElement('style');
  style.textContent = hidden.map(function (part) { return '.qb-app ' + part + '{display:none!important}'; }).join('') +
    '.qb-app-foot a{color:inherit;font-weight:800;margin:0 8px}.qb-app-note a{color:#14532D;font-weight:800}' +
    '.qb-app-note{margin:14px 0 0;padding:10px 12px;border-radius:10px;background:#EEF2F7;color:#334155;font-size:13px;line-height:1.45;text-align:center}';
  document.head.appendChild(style);

  if (!navigator.vibrate) {
    navigator.vibrate = function (pattern) {
      try {
        window.webkit.messageHandlers.qbHaptic.postMessage([].concat(pattern).map(Number));
        return true;
      } catch (error) { return false; }
    };
  }

  function all(selector, change) { [].forEach.call(document.querySelectorAll(selector), change); }
  function hide(element) { if (element) element.classList.add('qb-app-hide'); }
  function text(selector, words) { var element = document.querySelector(selector); if (element) element.textContent = words; }

  function login() {
    var button = document.getElementById('googleSignIn');
    if (!button) return;
    var note = document.createElement('p');
    note.className = 'qb-app-note';
    note.innerHTML = 'Joined with Google? <a href="index.html?set-password">Set a password</a> in Safari first, then log in here with your email.'; // the app opens this link in Safari
    button.after(note);
    all('.auth-features span', function (chip) { if (/coach mode/i.test(chip.textContent)) hide(chip); });
  }

  function pricing() {
    if (!document.getElementById('pricing')) return;
    var intro = document.querySelector('#pricing .pr-hero p');
    if (intro) [].slice.call(intro.childNodes).forEach(function (node) {
      if (node.nodeType === 3) node.nodeValue = node.nodeValue.replace(' All-Pro adds VR headset training and Players (coming soon). Coaches and teams can request a quote.', '').replace(' All-Pro opens with VR training.', '');
    });
    all('#pricing .price-card', function (card) {
      var tier = card.querySelector('.price-tier');
      if (tier && tier.textContent.trim() === 'All-Pro') hide(card);
    });
    checkout();
    // The payment card copies lines from the package cards each time a package is picked.
    var details = document.getElementById('checkoutDetails');
    if (details) new MutationObserver(checkout).observe(details, { childList: true });
  }
  // Leaves out every line about the headset and the vest, in the package cards and in the payment card.
  function checkout() {
    all('#pricing .price-features li', function (line) { if (/headset|vest/i.test(line.textContent)) hide(line); });
    all('#pricing .price-total', function (box) {
      [].slice.call(box.childNodes).forEach(function (node) {
        if (node.nodeType !== 3 || !/headset|vest/i.test(node.nodeValue)) return;
        node.nodeValue = node.nodeValue.replace(/,? software only\. No headset or vest included\.|No headset needed/, '');
      });
    });
    all('#checkoutDetails p', function (line) { if (/hardware/i.test(line.textContent)) hide(line); });
    text('#checkoutCard > p', 'Choose your plan. The payment page opens in Safari; then come back to the app.');
    ['checkoutHeadset', 'checkoutVest'].forEach(function (id) { var menu = document.getElementById(id); if (menu) hide(menu.closest('.field')); });
    all('#checkoutPlan option[value="team"]', function (option) { option.remove(); });
  }

  function start() {
    all('[aria-label*="QB Sense VR"]', function (element) { element.setAttribute('aria-label', element.getAttribute('aria-label').replace('QB Sense VR', 'QB Sense')); });
    // The landing page sells the website: inside the app every link to it goes to the app's own start page.
    all('a[href^="landing.html"],a[href^="/landing.html"]', function (link) {
      link.setAttribute('href', 'index.html');
      if (/back to the site/i.test(link.textContent)) link.textContent = '← Back';
    });
    var line = document.getElementById('homeLine');
    if (line) line.textContent = line.textContent.replace('QB Sense VR', 'QB Sense');
    login();
    pricing();
    var foot = document.getElementById('home') && document.querySelector('body > footer');
    if (foot) {
      foot.className = 'qb-app-foot';
      foot.innerHTML = '<a href="terms.html">Terms of Use</a><a href="privacy.html">Privacy Policy</a><a href="mailto:hello@qbsense.com">Contact</a>';
    }
  }
  // After the page's own scripts have built their parts (pricing-checkout.js adds the payment card then).
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { setTimeout(start, 0); }); else start();
})();
