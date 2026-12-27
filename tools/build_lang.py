"""The languages of the app mock-up, taken from the site's own files.
Usage: python3 -I build_lang.py <site repo> <mock-up folder>   writes lang.js and lang/
From the site: lang.js, the words (lang/<code>.js for every page, -app for its signed-in tabs, -drills for the drills) and
lang/look.css. The words that only the app has are in lang/<code>-mock.js: written by hand, never touched here."""
import re,sys,os
R,O=sys.argv[1:3]
rd=lambda f:open(os.path.join(R,f),encoding='utf-8').read()
def one(s,a,b,n=1):
    assert s.count(a)==n,(s.count(a),a[:90]); return s.replace(a,b)
os.makedirs(os.path.join(O,'lang'),exist_ok=True)
CODES=['es','fr','de']
s=rd('lang.js')
assert re.findall(r"\b([a-z]{2}): '",re.search(r'var LANGS = \{([^}]*)\}',s)[1])==['en']+CODES
for f in ['look.css']+[c+p+'.js' for c in CODES for p in ['','-app','-drills']]: open(os.path.join(O,'lang',f),'w',encoding='utf-8',newline='\n').write(rd('lang/'+f))

# On the site a new language loads the page again. The app holds everything in memory, so here the words change while it is open:
# qbLang.use(code, then) loads the words, writes every text of the page once more and calls "then".
s="// Made by build_lang.py from the site's lang.js: do not edit by hand. The app changes its language while it is open (qbLang.use).\n"+s
s=one(s,"  var code = choose();\n","  var code = 'en'; // the app says which one\n")
s=one(s,"  if (code === 'en') return;\n",r"""  var ready = false, busy = false, next = '', restart, again;
  api.use = function (wanted, then) {
    wanted = known(wanted) || 'en';
    if (busy) { next = wanted; return; }
    if (wanted === code) { if (then) then(); return; }
    code = api.code = wanted;
    api.tag = code === 'en' ? '' : TAG[code] || code;
    api.stripe = code === 'en' ? '' : STRIPE[code] || api.tag;
    if (!ready) { ready = true; install(); }
    restart();
    busy = true;
    var files = code === 'en' ? [] : ['', '-app', '-mock'], left = files.length;
    function loaded() {
      if (left-- > 0) return;
      busy = false;
      again();
      if (then) then();
      if (next) { wanted = next; next = ''; api.use(wanted, then); }
    }
    files.forEach(function (part) {
      var script = document.createElement('script');
      script.async = false; script.src = 'lang/' + code + part + '.js'; script.onload = script.onerror = loaded;
      document.head.appendChild(script);
    });
    loaded();
  };
  function install() {
""")
s=one(s,"  document.documentElement.lang = api.tag;\n","")
# The dictionary starts empty at every change.
s=one(s,"    kept[name] = t;\n","    kept[name] = t; kept['en ' + name] = now;\n")
m=re.search(r"  var region = (.*);\n",s); s=one(s,m[0],"  var region;\n")
ways=re.search(r"  var ways = (\{.*?\}), plural = (.*);\n",s)
a=s.index("  // ---------------------------------------------------------------- Load the dictionary, before the rest of the page\n"); assert s.rstrip().endswith('})();')
s=s[:a]+"""  // ---------------------------------------------------------------- Another language while the page is open
  restart = function () {
    document.documentElement.lang = api.tag || 'en';
    pairs = new Map(); small = new Map(); templates = []; plans = new Map(); places = {};
    ways = """+ways[1]+"""; plural = """+one(ways[2],'(api.tag)',"(api.tag || 'en')")+""";
    region = """+m[1]+""";
  };
  again = function () {
    [].forEach.call(document.querySelectorAll(WITH_ATTR), function (el) {
      var kept = source.get(el);
      if (!kept) return;
      source.delete(el);
      ATTRS.forEach(function (name) { if (kept[name] && kept[name] === el.getAttribute(name)) el.setAttribute(name, kept['en ' + name]); });
    });
    var units = new Set();
    gather(document.body, units);
    work(units);
  };
  }
})();
"""
open(os.path.join(O,'lang.js'),'w',encoding='utf-8',newline='\n').write(s)
print(len(s))
