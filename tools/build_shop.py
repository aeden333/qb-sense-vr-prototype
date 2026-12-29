"""Pricing and invites of the app mock-up, taken from the site's own files.
Usage: python3 -I build_shop.py <site repo> <mock-up folder>   writes shop.js and shop.css
From the site: the Pricing section and its styles (index.html, night.css), sale.js, pricing-checkout.js, invite.js,
the invite card (referral.js) and the package boxes of Home (plan-gate.js). Nothing is sent, bought or fetched."""
import re,sys,os,json
R,O=sys.argv[1:3]
rd=lambda f:open(os.path.join(R,f),encoding='utf-8').read()
def one(s,a,b,n=1):
    assert s.count(a)==n,(s.count(a),a[:90]); return s.replace(a,b)
ix,gate,inv,ref,pay,sale=map(rd,['index.html','plan-gate.js','invite.js','referral.js','pricing-checkout.js','sale.js'])

# ---- styles
def rules(css):
    css=re.sub(r'/\*.*?\*/','',css,flags=re.S);i=0
    while True:
        j=css.find('{',i)
        if j<0:return
        sel=css[i:j].strip();d=1;k=j+1
        while d:
            d+={'{':1,'}':-1}.get(css[k],0);k+=1
        yield sel,css[j+1:k-1];i=k
WANT=re.compile(r'price-|pricing|\.pr-|\.ck-|checkout|\.btn|\.badge|\.card\b')
SKIP=re.compile(r'hm-|#home|#drills|\.dr-|nav |\.rs-|\.lv-|quoteForm|enterprise|pricing-table|pr-compare|pr-pop|pr-scroll|pr-notice')
def scope(sel):
    out=[]
    for x in re.split(r',(?![^(]*\))',sel):
        x=re.sub(r'^(html )?body ','',x.strip())
        if not WANT.search(x) or SKIP.search(x):continue
        out.append(x if '#pricing' in x else '#pricing '+x)
    return ','.join(out)
def pick(css):
    o=[]
    for sel,body in rules(css):
        m=re.match(r'@media\s*\(max-width:\s*(\d+)px\)$',sel)
        if m:                                   # the app is a phone: the phone rules always hold
            if int(m[1])>=560:o+=pick(body)
            continue
        if sel.startswith('@'):continue
        t=scope(sel)
        if t:o.append(t+'{'+re.sub(r'\s*\n\s*','',body).strip()+'}')
    return o
styles=''.join(re.findall(r'<style[^>]*>(.*?)</style>',ix,re.S))
css=pick(styles)+pick(rd('night.css'))
def phone(c):                                    # the same for the styles inside the scripts
    o='';i=0
    for m in re.finditer(r'@media ?\(max-width: ?(\d+)px\) ?\{',c):
        if m.start()<i:continue
        d=1;k=m.end()
        while d:
            d+={'{':1,'}':-1}.get(c[k],0);k+=1
        o+=c[i:m.start()]+(c[m.end():k-1] if int(m[1])>=560 else '');i=k
    return (o+c[i:]).replace('position:fixed','position:absolute').replace('100vw','100%')
gcss=re.search(r'function css\(\) \{.*?textContent = `\n(.*?)`;',gate,re.S)[1]
gcss='\n'.join(l for l in gcss.split('\n') if re.match(r'\.(qb-(parent|two|pack|teaser|plan-note|note-go|current)|price-card)|#(home|qbFreeLine)',l) and 'qb-lock' not in l and ':has(' not in l)
gcss+='\n'+re.search(r'\.qb-lock-card (p\.qb-offer\{[^}]*\})',gate)[1]
open(os.path.join(O,'shop.css'),'w').write('/* Made by build_shop.py from the styles of the site. */\n'+'\n'.join(css)+'\n'+gcss+'\n')

# ---- the Pricing tab. As the site shows it inside the app (app-mode.js): what has not launched stays out.
h=re.search(r'<section id="pricing" class="page">(.*?)</section>',ix,re.S)[1]
h=re.sub(r'<div class="pr-notice">.*?</div>\n','',h,flags=re.S)
h=re.sub(r'<div class="price-card enterprise".*','',h,flags=re.S)
i=h.index('<div class="price-card">\n<div class="price-head"><span class="price-icon" aria-hidden="true">🥽');h=h[:i]+'</div>\n'
h=one(h,' All-Pro adds VR headset training and Players (coming soon). Coaches and teams can request a quote.','');h=one(h,' All-Pro opens with VR training.','')
h=re.sub(r'<li class="no">VR headset</li>\n','',h);h=h.replace('<br>No headset needed','')
h=re.sub(r'<a href="(terms\.html)">(.*?)</a>',r'\2',h);h=re.sub(r'<a href="mailto:[^"]*">(.*?)</a>',r'\1',h)
assert h.count('price-card')==2 and h.count('<div')==h.count('</div'),(h.count('<div'),h.count('</div'))

# ---- scripts
APP="document.getElementById('app')"
sale=phone(sale);sale=one(sale,'document.body.append(veil)',APP+'.append(veil)')
pay=pay.replace('localStorage.','shopStore.');pay=one(pay,"fetch('/api/offer',{cache:'no-store',signal:stop?stop.signal:undefined}).then(function(r){return r.ok?r.json():null;})",'Promise.resolve({offer:window.qbShop.offer})')
pay=one(pay,'window.location.assign(url.href);',"status.textContent='Mock-up: in the app, Stripe’s secure payment page opens here. Nothing is charged.';")
pay=one(pay,'window.location.assign(manage.href);','')
pay=one(pay,"pricing.classList.contains('active')",'!pricing.hidden')
pay=re.sub(r'https://(buy|billing)\.stripe\.com/[A-Za-z0-9/_]+',lambda m:'https://'+m[1]+'.stripe.com/mock-up',pay)
pay=one(pay,"if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',inject);else inject();",'window.qbShop.checkout=inject;')
pay=one(pay,"Choose your plan",'Choose your plan') if 'Choose your plan' in pay else pay
inv=phone(inv).replace('export ','');inv=re.sub(r'localStorage\.','shopStore.',inv)
inv=one(inv,'document.body.append(veil)',APP+'.append(veil)')
inv=one(inv,"document.querySelector('#home.active')","document.querySelector('#home:not([hidden]) ~ #play[hidden]')")
inv=one(inv,"location.hash === '#invite'",'false')
inv=one(inv,"const weekly = document.getElementById('weeklyCard');",'const weekly = null; // Rron, 29 December 2026: no invite card on Home, the button at the top is enough')
inv=re.sub(r"  try \{\n    await navigator\.share\(\{.*?\n  \} catch \(error\) \{ return; \} // closed the share menu\n","  window.qbShop.toast('Mock-up: your phone’s share menu opens here.');\n",inv,flags=re.S);assert 'navigator.share({' not in inv
inv=inv.replace('if (navigator.share) {','if (true) {')
card=re.search(r'(function el\(tag, props.*?)(?=// The card on the Pricing page)',ref,re.S)[1]+re.search(r'// The card on the Pricing page\.\n(function card.*)',ref,re.S)[1]
card=card.replace('if (navigator.share) {','if (true) {')
def fn(name):
    m=re.search(r'^(async )?function '+name+r'\(.*?^}\n',gate,re.S|re.M);assert m,name;return m[0]
g=re.search(r'^const spotsLeft = .*\n',gate,re.M)[0]+''.join(fn(n) for n in ['lockOffer','buyOrParent','parentButton','pricingParent','varsityTeaser','homeTeaser','ownPackages','packagesIntro','freeLine','freeDays','packageTiles','salePopup','signupOffer'])
g=re.sub(r"  button\.addEventListener\('click', async \(\) => \{.*?\n  \}\);\n  return \[button, note\];","  button.addEventListener('click', () => { note.textContent = 'Mock-up: the app sends your parent a link here.'; });\n  return [button, note];",g,flags=re.S)
assert 'parents.html' not in g and 'navigator.share' not in g
g=g.replace('localStorage.','shopStore.')
g=one(g,"document.querySelector('#home.active')","document.querySelector('#home:not([hidden]) ~ #play[hidden]')")
g=one(g,"openPackages(document.querySelectorAll('#pricing .pricing-grid > .price-card')[i])","openPackages(i)")
g=one(g,"new URLSearchParams(location.search).has('checkout')",'false')
g=one(g,"document.querySelector('#pricing .price-card .price-sub b')","PAGE.content.querySelector('.price-sub b')")
g=one(g,"home.prepend(box);\n}\nfunction ownPackages","home.querySelector('.bar').after(box);\n}\nfunction ownPackages")
g=one(g,"home.querySelector('.hm-hero')","home.querySelector('.hero')")
js='''// Made by build_shop.py from the site's own files: do not edit by hand. Prices, texts and rules are the site's.
// The number of spots left and the invite code are examples: the mock-up asks no server, sends nothing and sells nothing.
(function () {
'use strict';
// What the site keeps in the browser goes where the mock-up keeps it (qbStore in index.html).
const shopStore = { getItem: (k) => (k in window.qbStore.local ? window.qbStore.local[k] : null), setItem: (k, v) => { window.qbStore.local[k] = String(v); }, removeItem: (k) => { delete window.qbStore.local[k]; } };
const shop = window.qbShop = { offer: { code: 'EXAMPLE', percent: 50, limit: 10, left: 7 }, toast: () => {}, open: () => {}, played: () => true };
window.qbAccount = { uid: 'mockup', email: '', plan: 'none' };
const PAGE = document.createElement('template');
PAGE.innerHTML = %s;
// ---------------- sale.js
%s
// ---------------- pricing-checkout.js
%s
// ---------------- invite.js
const invite = (function () {
%s
return { show, remove, copyLink, shareLink, open: (from) => { if (ready) ready(from); } };
})();
// ---------------- referral.js
const inviteCard = (function () {
%s
return card;
})();
// ---------------- plan-gate.js
const FREE_SESSIONS = 3, NAMES = { starter: 'Rookie', pro: 'Varsity' }, MONTHLY = { starter: 20, pro: 30 }, teaserSeen = new Set();
const TEASER_CLOSED = (uid) => `qbsense_teaser_closed_${uid}`, POPUP_SEEN = (uid) => `qbsense_sale_popup_${uid}`, POPUP_DAYS = 3, homePlan = 'none';
let popupAsked = false;
const css = () => {}, track = () => {}, trackClick = () => {}, myStats = () => shop.played(), inFirst = () => false;
const getOffer = () => Promise.resolve(shop.offer), sale = () => Promise.resolve(window.qbSale);
const sampleUsed = (uid) => Number(shopStore.getItem(`qbsense_free_sessions_v2_${uid}`) || 0);
const openPricing = () => shop.open(), openPackages = (i) => { shop.open(); window.qbPackages(true, document.querySelectorAll('#pricing .price-card')[i]); };
%s
// ---------------- the mock-up
const UID = 'mockup', LINK = 'https://qbsense.com/landing.html?ref=DEMO-2026';
const STATUS = { code: 'DEMO-2026', joined: 0, bought: 0, waiting: 0, credited: 0, rewardCents: null, yearly: false };
window.qbPackages = function (opening, card) {
  const page = document.getElementById('pricing'), to = card || page.querySelector('.pricing-grid');
  page.scrollTo({ top: to.getBoundingClientRect().top - page.getBoundingClientRect().top + page.scrollTop - 34, behavior: opening ? 'auto' : 'smooth' });
};
shop.left = () => Math.max(0, FREE_SESSIONS - sampleUsed(UID));
// The two choices once the free drills are used up, with the offer above them. need: the package this drill is in.
shop.lock = (card, need) => {
  card.append(...buyOrParent('lock', need, (event) => { event.preventDefault(); openPricing(); if (window.qbBuy) window.qbBuy(need, true); }));
  lockOffer(card, need);
};
shop.bar = (from) => { const bar = window.qbSale.bar(shop.offer, { click: () => openPackages() }); bar.classList.add('qbs-round'); return bar; };
shop.home = () => { homeTeaser('none', UID); invite.show(STATUS, LINK, UID); salePopup(shop.offer, window.qbSale, UID); };
shop.friend = () => invite.show(STATUS, LINK, UID); // a player with a package: the invite, without the sale
shop.pricing = (page) => {
  page.append(PAGE.content.cloneNode(true));
  shop.checkout();
  pricingParent(true);
  inviteCard(STATUS, LINK, UID, invite);
};
shop.packages = () => openPackages();
shop.invite = () => { if (document.getElementById('home').hidden) invite.show(STATUS, LINK, UID); invite.open('tab'); };
shop.signup = () => signupOffer(shop.offer, window.qbSale);
shop.close = () => document.querySelectorAll('.qbs-veil,.qbi-veil').forEach((veil) => { const x = veil.querySelector('.qbs-x,.qbi-x'); if (x) x.click(); });
shop.fresh = () => { popupAsked = false; };
window.qbSale.style();
})();
'''
js=js%(json.dumps(h.strip(),ensure_ascii=False).replace('</','<\\/'),sale,pay,inv,card,g)
assert not re.search(r"fetch\(|gstatic|AIza|stripe\.com/(?!mock)",js),re.findall(r"fetch\(.{40}|gstatic|AIza|stripe\.com/(?!mock).{20}",js)
open(os.path.join(O,'shop.js'),'w').write(js)
print(len(js),len(css),'rules')
