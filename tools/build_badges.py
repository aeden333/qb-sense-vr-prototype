"""The site's 26 badges and their medals, for the app mock-up.
Usage: python3 -I build_badges.py <site repo> <mock-up folder>   writes medals.js
From the site: badges.js, whole. Left out: what it does by itself (saving, watching results, the notice after a drill), because
the app shows its own. Opened up: the confetti, the tiers' light and the list, which the app draws with."""
import re,sys,os
R,O=sys.argv[1:3]
b=open(os.path.join(R,'badges.js'),encoding='utf-8').read()
def one(s,a,c):
    assert s.count(a)==1,(s.count(a),a[:90]); return s.replace(a,c)
b=one(b,"if (window.qbBadges || window.self !== window.top) return;","if (window.qbBadges) return;")
b=one(b,"  function quietly() { try { refresh(false); } catch (e) { /* no storage */ } }\n  quietly();\n  window.addEventListener('storage', quietly);\n","")
b=one(b,"    list: list, medal: medal, tiers: TIERS,","    list: list, medal: medal, tiers: TIERS, confetti: confetti, glow: function (t) { return METAL[t][3]; },")
b,n=re.subn(r"  // The player left the drill before.*?\n  \}\);\n","",b,flags=re.S)
assert n==1
open(os.path.join(O,'medals.js'),'w',encoding='utf-8').write("// Made by build_badges.py from the site's badges.js: do not edit by hand.\n"+b)
