// What the quarterback can do at the line in the drives (Two-Minute Drill, Game Situations), 3D view.
// Slide protection (11v11): the 3D view (read-throw.html?drive=1&calls=1) does the blocking and says when a call can
// be made ("line"); this draws the buttons next to Snap and sends the call ("slide"). On Auto there is one button.
// Phones: the audible cards (play-pick.js) and the slide choices are each folded into one small button, and at most
// one of them is open, so the defense stays in view.
(function () {
  var row = document.getElementById('actsRow'), hud = document.getElementById('hudActs');
  if (!row || !hud) return;
  var PHONE = '(max-width:560px),(max-height:520px)', phone = matchMedia(PHONE);
  var state = { show: false, call: 'auto' }, box = document.createElement('span');
  box.id = 'lineCalls';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Pass protection');
  box.hidden = true;
  var style = document.createElement('style');
  style.textContent = '#hudActs{width:max-content}#lineCalls{display:inline-flex;flex-wrap:nowrap}#lineCalls[hidden],.line-chip[hidden]{display:none!important}#lineCalls .btn{white-space:nowrap}'
    // One joined control, not four loose buttons.
    + '#lineCalls .btn[data-call],#hudActs #lineCalls .btn[data-call]{margin:0;border-radius:0;border-left-width:0}'
    + '#lineCalls .btn[data-call=left],#hudActs #lineCalls .btn[data-call=left]{border-radius:8px 0 0 8px;border-left-width:1px}#lineCalls .btn[data-call=auto],#hudActs #lineCalls .btn[data-call=auto]{border-radius:0 8px 8px 0}'
    + '#lineCalls .btn.on,#hudActs #lineCalls .btn.on{background:#facc15;border-color:#facc15;color:#0a1628}'
    + '#hudActs .line-chip.open{border-color:#facc15;color:#fde68a}.line-chip,.chip-break{display:none}'
    + '@media(max-width:1100px),(pointer:coarse){#lineCalls i{display:none}#hudActs #lineCalls .btn{padding:9px 12px}}'
    + '@media ' + PHONE + '{'
    + '#hudActs .line-chip{display:inline-block}#hudActs .acts{gap:6px}#hudActs .btn{padding:10px 12px}'
    + '#hudActs:not(.open-line) #lineCalls,#hudActs:not(.open-aud) .qb-aud{display:none}'
    + '#hudActs #lineCalls{order:-1;flex:1 1 100%;justify-content:center}#hudActs #lineCalls .btn{padding:11px 13px}'
    // The cards open at once and solid, and the row under them never moves whatever the call is.
    + '#hudActs .qb-aud{animation:none;opacity:1}#hudActs .chip-line{min-width:118px;text-align:center}'
    + '#hudActs #fsHint{display:none}#hudActs #fg{font-size:0}#hudActs #fg::after{content:"Field goal";font-size:12px}}'
    + '@media(max-width:560px){#hudActs .acts{max-width:330px}#hudActs #to,#hudActs #sp,#hudActs #fg{order:2}#hudActs .chip-break{display:block;flex:1 1 100%;height:0;order:1}}';
  document.head.append(style);
  [['left', '◀ Slide', 'Q', 'Slide the line left'], ['none', 'No slide', 'X', 'Every lineman stays on his own man'], ['right', 'Slide ▶', 'E', 'Slide the line right'], ['auto', 'Auto', '', 'The line sorts out the blitz by itself']].forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn ghost';
    b.dataset.call = c[0];
    b.title = c[3];
    b.setAttribute('aria-label', c[3]);
    b.innerHTML = c[1] + (c[2] ? '<i style="font-style:normal"> (' + c[2] + ')</i>' : '');
    b.addEventListener('click', function () { open(''); send(c[0]); });
    box.append(b);
  });
  var start = document.createElement('button');
  start.type = 'button';
  start.className = 'btn ghost';
  start.textContent = 'Slide protection';
  start.title = 'Call the protection yourself: slide the line toward the blitz';
  start.addEventListener('click', function () { send('none'); });
  box.append(start);
  function chip(what) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn ghost line-chip';
    b.hidden = true;
    b.addEventListener('click', function () { open(hud.classList.contains('open-' + what) ? '' : what); focusView(); });
    return b;
  }
  var audChip = chip('aud'), lineChip = chip('line');
  audChip.textContent = 'Audible';
  lineChip.classList.add('chip-line');
  var gap = document.createElement('span');
  gap.className = 'chip-break';
  row.querySelector('#go').after(audChip, lineChip, gap);
  row.append(box);
  // The key in "Timeout (M)" means nothing on a phone.
  if (matchMedia('(pointer:coarse)').matches || phone.matches) row.querySelectorAll('#to,#sp').forEach(function (b) { b.textContent = b.textContent.replace(/ \([A-Z]\)$/, ''); });

  function focusView() { if (typeof window.focus3d === 'function') window.focus3d(); }
  function open(what) {
    hud.classList.toggle('open-aud', what === 'aud');
    hud.classList.toggle('open-line', what === 'line');
    [[audChip, 'aud'], [lineChip, 'line']].forEach(function (c) { c[0].classList.toggle('open', what === c[1]); c[0].setAttribute('aria-expanded', what === c[1]); });
  }
  function send(call) {
    if (!state.show || typeof window.to3d !== 'function') return;
    window.to3d({ type: 'slide', call: call });
    focusView();
  }
  function draw() {
    box.hidden = lineChip.hidden = !state.show;
    // On a computer Auto shows one button; on a phone the small button opens all four.
    var auto = state.call === 'auto', short = auto && !phone.matches;
    start.style.display = short ? '' : 'none';
    lineChip.textContent = 'Slide: ' + { left: '◀', right: '▶', none: 'none', auto: 'auto' }[state.call];
    box.querySelectorAll('[data-call]').forEach(function (b) {
      var on = b.dataset.call === state.call;
      b.style.display = short ? 'none' : '';
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  }
  // The audible cards come and go on their own (play-pick.js): their small button follows them.
  function audibles() {
    var there = Boolean(hud.querySelector('.qb-aud'));
    if (audChip.hidden === !there) return;
    audChip.hidden = !there;
    if (hud.classList.contains('open-aud')) open('');
  }
  new MutationObserver(audibles).observe(hud, { childList: true });
  (phone.addEventListener ? phone.addEventListener.bind(phone, 'change') : phone.addListener.bind(phone))(function () { open(''); draw(); });
  addEventListener('message', function (e) {
    var frame = document.getElementById('frame3d');
    if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin || !e.data || e.data.source !== 'qb3d') return;
    if (e.data.type === 'line') { state = { show: !!e.data.show, call: e.data.call }; if (!state.show && hud.classList.contains('open-line')) open(''); draw(); }
    else if (e.data.type === 'snapped') open('');
  });
  // The same keys as in the 3D view, for when this page has the focus instead of it.
  document.addEventListener('keydown', function (e) {
    var c = { q: 'left', e: 'right', x: 'none' }[String(e.key).toLowerCase()];
    if (!c || !state.show || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    send(state.call === c ? 'none' : c);
  });
  open('');
  audibles();
  draw();
})();
