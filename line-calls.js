// The quarterback's slide protection in the drives (Two-Minute Drill, Game Situations), 3D view, 11v11.
// The 3D view (read-throw.html?drive=1&calls=1) does the blocking and says when a call can be made ("line");
// this draws the buttons next to Snap and sends the call ("slide"). On Auto there is just one button.
(function () {
  var row = document.getElementById('actsRow');
  if (!row) return;
  var state = { show: false, call: 'auto' }, box = document.createElement('span');
  box.id = 'lineCalls';
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Pass protection');
  box.hidden = true;
  var style = document.createElement('style');
  style.textContent = '#hudActs{width:max-content}#lineCalls{display:flex;gap:6px;flex-wrap:nowrap}#lineCalls[hidden]{display:none}#lineCalls .btn{white-space:nowrap}'
    + '#lineCalls .btn.on,#hudActs #lineCalls .btn.on{background:#facc15;border-color:#facc15;color:#0a1628}'
    + '@media(max-width:1100px),(pointer:coarse){#lineCalls i{display:none}#hudActs #lineCalls .btn{padding:9px 10px}}'
    + '@media(max-width:520px){#lineCalls{flex:1 1 100%;justify-content:center}#hudActs #lineCalls .btn{padding:11px 9px;font-size:11px}}';
  document.head.append(style);
  [['left', '◀ Slide', 'Q', 'Slide the line left'], ['none', 'No slide', 'X', 'Every lineman stays on his own man'], ['right', 'Slide ▶', 'E', 'Slide the line right'], ['auto', 'Auto', '', 'The line sorts out the blitz by itself']].forEach(function (c) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn ghost';
    b.dataset.call = c[0];
    b.title = c[3];
    b.setAttribute('aria-label', c[3]);
    b.innerHTML = c[1] + (c[2] ? '<i style="font-style:normal"> (' + c[2] + ')</i>' : '');
    b.addEventListener('click', function () { send(c[0]); });
    box.append(b);
  });
  var start = document.createElement('button');
  start.type = 'button';
  start.className = 'btn ghost';
  start.textContent = 'Slide protection';
  start.title = 'Call the protection yourself: slide the line toward the blitz';
  start.addEventListener('click', function () { send('none'); });
  box.append(start);
  row.append(box);
  function send(call) {
    if (!state.show || typeof window.to3d !== 'function') return;
    window.to3d({ type: 'slide', call: call });
    if (typeof window.focus3d === 'function') window.focus3d();
  }
  function draw() {
    box.hidden = !state.show;
    var auto = state.call === 'auto';
    start.hidden = !auto;
    start.style.display = auto ? '' : 'none';
    box.querySelectorAll('[data-call]').forEach(function (b) {
      var on = b.dataset.call === state.call;
      b.style.display = auto ? 'none' : '';
      b.classList.toggle('on', on);
      b.setAttribute('aria-pressed', on);
    });
  }
  addEventListener('message', function (e) {
    var frame = document.getElementById('frame3d');
    if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin || !e.data || e.data.source !== 'qb3d') return;
    if (e.data.type === 'line') { state = { show: !!e.data.show, call: e.data.call }; draw(); }
  });
  // The same keys as in the 3D view, for when this page has the focus instead of it.
  document.addEventListener('keydown', function (e) {
    var c = { q: 'left', e: 'right', x: 'none' }[String(e.key).toLowerCase()];
    if (!c || !state.show || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName)) return;
    send(state.call === c ? 'none' : c);
  });
  draw();
})();
