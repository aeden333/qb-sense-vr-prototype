# Copies the drills of the site into the mockup, unchanged except for what a page inside a frame needs.
# python3 -I build_game.py <site repo> <output folder> <three.module.min.js 0.170>
import re,sys,os,shutil,json,base64
src,out,three=sys.argv[1:4]
rd=lambda n:open(os.path.join(src,n),encoding='utf-8').read()
os.makedirs(out+'/models',exist_ok=True)
def one(s,a,b,n=1):
    assert s.count(a)==n,(s.count(a),a); return s.replace(a,b)
PAGES=['twominute-sim','game-scenarios','read-throw','blitz-sim','blitz-3d','pocket-pressure-3d','redzone-sim','progression-sim']
# Accounts, payments, statistics and the browser's own full screen belong to the site around the drills.
DROP=['analytics.js','home-screen.js','rotate-hint.js','badges.js','auth-guard.js','plan-gate.js','results-sync.js']
def common(s):
    # A drill opened by the app counts as a page of its own; the 3D view inside a drill (?drive) is still a page in a page.
    s=re.sub(r'window(\.self)? !== window\.top','!qbTop',s); s=re.sub(r'window(\.self)? === window\.top','qbTop',s)
    s=s.replace(' + location.hash','').replace('location.search','qbSearch')
    s=re.sub(r'(?<!parent\.)location\.pathname','qbPath',s)
    s=re.sub(r'(?<![\w.])location\.replace\(','qbGo(',s)
    s=re.sub(r'(?<![\w.])location\.href\s*=\s*([^=;][^;]*);',r'qbGo(\1);',s)
    s=re.sub(r',\s*location\.origin\)',", '*')",s)
    s=s.replace('read-throw.html?drive=1','read-throw.html#drive=1')
    return s
shared=set()
def page(name):
    h=common(rd(name+'.html'))
    for f in DROP: h=re.sub(r'<script[^>]*src="'+re.escape(f)+r'(\?[^"]*)?"[^>]*></script>\n?','',h)
    h,n=re.subn(r"<script>if\(/QBSenseApp[^\n]*\n",'',h); assert n==1,(name,n)
    h=re.sub(r'<link rel="(icon|apple-touch-icon|manifest|canonical)"[^>]*>\n?','',h)
    h=re.sub(r'((?:src|href)="[a-z0-9-]+\.(?:js|css))\?v=\d+"',r'\1"',h)
    h=h.replace('href="/brand.css"','href="brand.css"').replace('/images/logo-mark.png','../img/logo-mark.png')
    if name.startswith('read-throw'): h=one(h,'REPLAY_ID || askedConcept || guestFirstRep()',"REPLAY_ID || askedConcept || new URLSearchParams(qbSearch).has('mine') || guestFirstRep()") # an own play is already called
    h=h.replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js','./three.module.min.js')
    if name=='pocket-pressure-3d': # analytics.js brings the joystick on the site; it needs the drill's own script to be there first
        h=one(h,"document.body.append(drill);\n","document.body.append(drill);\nconst stick=document.createElement('script');\nstick.src='pocket-joystick.js';\ndocument.body.append(stick);\n"); shared.add('pocket-joystick.js')
    shared.update(re.findall(r'<script[^>]*src="([a-z0-9-]+\.js)"',h))
    i=h.index('<head>')+6
    return h[:i]+"\n<script>var qbPage='"+name+"';</script><script src=\"boot.js\"></script>"+h[i:]
made={p:page(p) for p in PAGES}
h=made['read-throw']
# Asked for the mockup (the site does not do this): in the guest series no two snaps share a concept or a first read.
h=one(h,"    if (!callThePlay(concepts, guest.make, guestRun)) guestRun(guest.make(randomOf(concepts)));\n",'''    // Every snap of the series is a concept not played yet, whose first read runs a route not used yet. The same
    // holds between the three boxes, so each one offers a different first read.
    const firstRoute = (p) => p.routeNames[p.order[0]];
    const played = drillReps.map((rep) => rep.sit);
    const used = new Set(played.map((p) => p.concept)), firsts = new Set(played.map(firstRoute)), offer = {};
    const left = concepts.filter((name) => !used.has(name));
    while (left.length && Object.keys(offer).length < 3) {
      const name = left.splice(Math.floor(Math.random() * left.length), 1)[0], p = guest.make(name);
      if (firsts.has(firstRoute(p))) continue;
      firsts.add(firstRoute(p));
      offer[name] = p;
    }
    const names = Object.keys(offer);
    if (!callThePlay(names, (name) => offer[name], guestRun)) guestRun(offer[names[0]]);
''')
# Today's 5 minutes, asked for the mockup too: the play changes by itself. No boxes to pick from, and after a rep the next play
# comes instead of the same one: a concept not played yet, with another first read, in a coverage drawn at random.
h=one(h,"  if (c === 'random' && callThePlay(Object.keys(CONCEPTS), (name) => playFor(name, coverage), setPlay)) return;\n",'''  if (c === 'random' && qbDaily) { setPlay(dailyPlay(coverage)); return; }
  if (c === 'random' && callThePlay(Object.keys(CONCEPTS), (name) => playFor(name, coverage), setPlay)) return;
''')
h=one(h,"function playFor(concept, coverage) {\n",'''// Today's 5 minutes (daily=1): a concept not played yet whose first read runs a route not used yet, as long as there is one.
const dailyDone = new Set(), dailyFirsts = new Set();
function dailyPlay(coverage) {
  const names = Object.keys(CONCEPTS).filter((name) => !(sit && sit.concept === name)), firstRoute = (p) => p.routeNames[p.order[0]];
  let left = names.filter((name) => !dailyDone.has(name)), found = null;
  if (!left.length) { dailyDone.clear(); left = names; }
  while (left.length) {
    const name = left.splice(Math.floor(Math.random() * left.length), 1)[0], p = playFor(name, coverage), fresh = !dailyFirsts.has(firstRoute(p));
    if (!found || fresh) found = { name, p };
    if (fresh) break;
  }
  if (dailyFirsts.has(firstRoute(found.p))) dailyFirsts.clear();
  dailyDone.add(found.name);
  dailyFirsts.add(firstRoute(found.p));
  return found.p;
}
function playFor(concept, coverage) {
''')
h=one(h,"  else if ($('resultTitle').textContent === 'Series summary') newRep();\n","  else if (qbDaily || $('resultTitle').textContent === 'Series summary') newRep();\n")
h=one(h,"series ? 'Next (Enter)' : 'Try again (Enter)'","series ? 'Next (Enter)' : qbDaily ? 'Next play (Enter)' : 'Try again (Enter)'")
h=one(h,'</body>','<script type="module" src="guest.js"></script>\n</body>')
i=h.index('</script>',h.index('window.qb = {')); h=h[:i]+"dispatchEvent(new Event('qbready'));\n"+h[i:]
made['read-throw']=h
for p,h in made.items(): open(f'{out}/{p}.html','w',encoding='utf-8').write(h)
for f in sorted(shared-{'boot.js','guest.js'}):
    s=common(rd(f))
    if f=='athlete.js': s=one(s,"(packed ? '.qbz' : '.bin') + '?v=1'","'.json'"); s=one(s,"var bytes = new Uint8Array(await answer.arrayBuffer());","var bytes = Uint8Array.from(atob((await answer.json()).gzip), function (c) { return c.charCodeAt(0); });")
    if f=='weekly-challenge.js': s=s.replace("'/images/","'../img/")
    if f=='lang.js': s=one(s,'"lang/look.css"','"../lang/look.css"'); s=one(s,"'<script src=\"lang/'","'<script src=\"../lang/'") # the words are in one place, for the app too (build_lang.py)
    if f=='play-pick.js':
        # Today's 5 minutes: Red-Zone and Progression draw the concept of each rep themselves too, without the boxes.
        s=one(s,"  function choose(o, onPick) {\n    close();\n",'''  var dailyDone = [];
  function choose(o, onPick) {
    close();
    if (qbDaily) {
      var own = (o.options || []).slice(0, 3), next = own.filter(function (n) { return dailyDone.indexOf(n) < 0; })[0] || own[0];
      dailyDone.push(next);
      onPick(next);
      if (window.threeD === true && window.QBHowTo) setTimeout(teach, 0);
      return;
    }
''')
        s=one(s,"    if (randOption) {\n      randOption.textContent = 'Call the play: pick 1 of 3 concepts each rep';\n","    if (randOption && qbDaily) {\n      mode.value = 'rand';\n      if (typeof window.setMode === 'function') { try { window.setMode('rand'); } catch (error) {} }\n    } else if (randOption) {\n      randOption.textContent = 'Call the play: pick 1 of 3 concepts each rep';\n")
    if f=='back-button.js': s=s.replace('/brand.css','brand.css').replace('/images/logo-mark.png','../img/logo-mark.png')
    if f=='replay-phone.js':
        # The four small pictures are files of their own: the artifact service cannot review them inside the script.
        s,n=re.subn(r"  var icon = function \(path\)[^\n]*\n","",s); assert n==1
        os.makedirs(out+'/icons',exist_ok=True)
        names=iter(['back','forward','pause','play'])
        def pic(m):
            k=next(names); open(f'{out}/icons/{k}.svg','w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="#fff"><path d="{m.group(1)}"/></svg>'); return f"'url(icons/{k}.svg)'"
        s,n=re.subn(r"icon\('([^']*)'\)",pic,s); assert n==4
    open(f'{out}/{f}','w',encoding='utf-8').write(s)
open(out+'/brand.css','w',encoding='utf-8').write(rd('brand.css'))
# night.css also dresses the site's own tabs, with pictures the drills do not use.
open(out+'/night.css','w',encoding='utf-8').write(re.sub(r'url\("images/[^"]*"\)','none',rd('night.css')))
for k in ['pads','shirt']:
    for l in ['2','3','4','own']: json.dump({'gzip':base64.b64encode(open(f'{src}/models/players-{k}-{l}.qbz','rb').read()).decode()},open(f'{out}/models/players-{k}-{l}.json','w'))
if os.path.abspath(three)!=os.path.abspath(out+'/three.module.min.js'): shutil.copy(three,out+'/three.module.min.js')
open(out+'/boot.js','w',encoding='utf-8').write(r"""// Added for the app mockup: what the site's pages find in the address bar and in the browser, given by the app.
// The page is one of the site's drills; its settings come after the #, and its links open screens of the app.
var qbSearch = '?' + location.hash.slice(1), qbPath = '/' + qbPage + '.html';
var qbTop = !/[?&]drive=/.test(qbSearch);
var qbGuest = /[?&]guest=/.test(qbSearch);
var qbDaily = /[?&]daily=/.test(qbSearch); // Today's 5 minutes: the plays change by themselves (read-throw.html, play-pick.js)
window.qbApp = true; // as inside the site's own app: no "add to home screen", the page already fills the screen
// Beside the notes, on a computer, the app is still a phone: in the drills with a throw the mouse is its finger (drag to look,
// click a receiver to throw to him). The weekly challenge, Blitz and Pocket Pressure stay as the site has them on a computer.
(function () {
  var media = window.matchMedia.bind(window), computer = '(hover: hover) and (pointer: fine)';
  if (!media(computer).matches || /[?&]challenge=/.test(qbSearch) || !/^(read-throw|twominute-sim|game-scenarios|redzone-sim)$/.test(qbPage)) return;
  // The 3D view knows a phone by its size; it keeps the picture quality of the computer (realism.js).
  window.matchMedia = function (query) { return media(query === computer ? 'not all' : qbPage !== 'read-throw' && /^\(pointer: ?coarse\)$/.test(query) ? 'all' : query); };
  var kind = Object.getOwnPropertyDescriptor(PointerEvent.prototype, 'pointerType').get;
  Object.defineProperty(PointerEvent.prototype, 'pointerType', { configurable: true, get: function () { var type = kind.call(this); return type === 'mouse' ? 'touch' : type; } });
  // A finger that does not press is not there.
  addEventListener('pointermove', function (event) { if (!event.buttons && kind.call(event) === 'mouse') event.stopImmediatePropagation(); }, true);
})();
// The results, settings and plays the drills share. The app holds them, so they last while it is open. A guest starts afresh.
(function () {
  var kept = null, lang;
  try { for (var w = window; w !== w.parent && !kept; w = w.parent) kept = w.parent.qbStore || null; } catch (error) { /* not reachable: this page only */ }
  lang = kept && kept.local.qbsense_lang || 'en';
  if (qbGuest || !kept) kept = { local: {}, session: {} };
  kept.local.qbsense_lang = lang; // the language of the app, not the one of the browser (lang.js)
  window.qbStore = kept;
  function store(m) {
    return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; }, setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; },
      clear: function () { Object.keys(m).forEach(function (k) { delete m[k]; }); }, key: function (i) { return Object.keys(m)[i] || null; }, get length() { return Object.keys(m).length; } };
  }
  [['localStorage', kept.local], ['sessionStorage', kept.session]].forEach(function (pair) {
    try { Object.defineProperty(window, pair[0], { value: store(pair[1]), configurable: true }); } catch (error) { /* the browser's own */ }
  });
})();
// Signed in, with every drill open. The guest mode sets its own (guest.js).
if (!qbGuest) window.qbAccount = { uid: 'mockup', email: '', plan: 'team' };
// A link to another drill opens it; any other page of the site is a screen of the app.
function qbGo(address) {
  var url = String(address).replace(/^\/+/, ''), hash = url.split('#')[1] || '', drill = /^([a-z0-9-]+)\.html(?:\?([^#]*))?/.exec(url);
  if (drill && !/^(index|landing|login|playbook)$/.test(drill[1])) parent.postMessage({ qbGame: 'open', page: drill[1], params: drill[2] || '' }, '*');
  else parent.postMessage({ qbGame: hash === 'signup' ? 'signup' : 'leave', tab: drill && drill[1] === 'playbook' ? 'playbook' : hash }, '*');
}
document.addEventListener('click', function (event) {
  var link = event.target instanceof Element && event.target.closest('a[href]');
  if (!link || event.defaultPrevented || link.hasAttribute('download')) return;
  var to = link.getAttribute('href');
  if (to.charAt(0) === '#' || /^(blob|https?|mailto|sms):/.test(to)) return;
  event.preventDefault();
  qbGo(to);
});
addEventListener('qbrepdone', function () { parent.postMessage({ qbGame: 'rep' }, '*'); });
// A drill is started with the first tap or key in it, or with the first snap of its 3D view: then it is one of the free drills.
// The same rule as on the site (plan-gate.js, countOnFirstPlay). Looking at a drill costs nothing.
(function () {
  if (!qbTop || qbGuest) return;
  var told = false;
  function tell() { if (!told) { told = true; parent.postMessage({ qbGame: 'start' }, '*'); } }
  function input(event) {
    if (event.target instanceof Element && event.target.closest('a, .qb-howto, #howTo')) return;
    if (event.type === 'keydown' && ['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape'].indexOf(event.key) >= 0) return;
    tell();
  }
  addEventListener('pointerdown', input, true);
  addEventListener('keydown', input, true);
  addEventListener('message', function (event) { if (event.source !== parent && event.data && event.data.source === 'qb3d' && event.data.type === 'snapped') tell(); });
})();
// One of the player's own plays, asked for on its page of the app (mine=0 is the first).
addEventListener('qbready', function () {
  var k = new URLSearchParams(qbSearch).get('mine'), menu = document.getElementById('conceptPick');
  if (k === null || !menu) return;
  menu.value = 'mine:' + Number(k);
  menu.dispatchEvent(new Event('change'));
});
""")
# guest mode, taken from plan-gate.js
g=rd('plan-gate.js')
def fn(name):
    m=re.search(r'^function '+name+r'\(.*?^}\n',g,re.S|re.M); return m.group(0)
css=re.sub(r"(style\.textContent = `\n).*?(`;)",lambda m:m.group(1)+'\n'.join(l for l in m.group(0).split('\n') if re.match(r'\.qb-(lock|plan-banner)',l))+'\n'+m.group(2),fn('css'),flags=re.S)
gc=one(fn('guestCard'),'  cardOffer(card, join); // what comes after the free drills\n','')
guest='''// The site's guest mode (plan-gate.js), without the account and the prices, and the links back to the app.
const FREE_SESSIONS = 3;
const GUEST_DONE = 'qbsense_guest_done', GUEST_REPS = 'qbsense_guest_reps', GUEST_STARTED = 'qbsense_guest_started';
const GUEST_LIMIT = 5, GUEST_NUDGE_AT = 3;
function track() {}
'''+css+fn('clearOfTips')+gc+fn('nudgeCard')+fn('guestMode')+'''
// The series starts with a click on the drill's own button, which answers only once the drill's script has run to
// its end (it waits for the player models first). Started too early, there is no series and every snap is the same play.
if (new URLSearchParams(qbSearch).has('guest')) {
  if (window.qb) guestMode();
  else addEventListener('qbready', guestMode, { once: true });
}
'''
open(out+'/guest.js','w',encoding='utf-8').write(guest)
