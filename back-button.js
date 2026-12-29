(function(){
if(document.querySelector('.qb-back'))return;
var css='.qb-back{position:sticky;top:10px;z-index:50;display:flex;width:fit-content;align-items:center;gap:10px;margin:0 0 14px;padding:6px 18px 6px 6px;background:var(--panel);color:var(--chalk);border:1px solid var(--border);border-radius:999px;box-shadow:0 2px 8px rgba(0,0,0,.35);font:800 13px/1 system-ui,Arial,sans-serif;letter-spacing:.06em;text-transform:uppercase;text-decoration:none;transition:background .15s,color .15s,border-color .15s,transform .15s}'+
'.qb-back:hover{background:var(--ball);color:#0A1628;border-color:var(--route);transform:translateX(-2px)}'+
'.qb-back:focus-visible{outline:3px solid #F59E0B;outline-offset:2px}'+
'.qb-back-ic{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--ball);color:#0A1628;transition:background .15s,color .15s}'+
'.qb-back:hover .qb-back-ic{background:var(--panel);color:#86efac}'+
'.qb-defense{display:inline-flex;align-items:center;gap:8px;margin-right:12px;font-size:13px;font-weight:700;color:var(--muted)}'+
'.qb-defense select{width:auto;min-width:170px;padding:8px;border:1px solid var(--border);border-radius:6px;font-size:14px;background:var(--panel);color:var(--chalk)}';
var s=document.createElement('style');s.textContent=css;document.head.appendChild(s);
document.querySelectorAll('header a[href*="index.html"]').forEach(function(x){x.style.display='none'});
var a=document.createElement('a');
a.className='qb-back';
a.href='index.html#drills';
a.setAttribute('aria-label','Back to the drill menu');
a.innerHTML='<span class="qb-back-ic"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 12H5M12 19l-7-7 7-7"/></svg></span><span>Back to drills</span>';
var m=document.querySelector('main');
if(m)m.insertBefore(a,m.firstChild);else document.body.insertBefore(a,document.body.firstChild);
// Drill pages without a header of their own get a slim navy bar with the QB Sense logo (styles in brand.css).
if(!document.querySelector('.qb-brand')){
if(!document.querySelector('link[href$="brand.css"]')){var l=document.createElement('link');l.rel='stylesheet';l.href='/brand.css';document.head.appendChild(l)}
var bar=document.createElement('div');bar.className='qb-brand-bar';
bar.innerHTML='<a class="qb-brand" href="index.html" aria-label="QB Sense VR home"><img src="/images/logo-mark.png" alt="" width="77" height="32"><span class="w" aria-hidden="true"><span class="qb">QB</span> <span class="sense">Sense</span></span></a>';
document.body.insertBefore(bar,document.body.firstChild);
}
})();
// Today's 5 minutes (home-today.js) starts on Home, so the ways out of the drill lead back there.
if(/[?&]daily=/.test(location.search)){
document.querySelectorAll('a[href="index.html#drills"]').forEach(function(x){
x.href='index.html';
if(x.className==='qb-back'){x.setAttribute('aria-label','Back to Home');x.querySelector('span:last-child').textContent='Back to Home'}
else if(x.classList.contains('btn'))x.textContent='Back to Home';
});
}
// Two-Minute and Game Situations own their defense controls in offensive-line.js.
// Do not reinstall the obsolete align() override or a competing selector here.
(function(){
if(!/redzone-sim\.html$/.test(location.pathname)||typeof startRep!=='function'||typeof cfg==='undefined')return;
// 5v5 flag football has its own defenses (flag-football.js); only the pre-snap look and the Snap button are shared.
var flag=!!(window.QBFlag&&QBFlag.on);
var names=['Man','Cover 0','Cover 1','Cover 2','Tampa 2','Cover 3','Cover 3 Cloud','Cover 4','Cover 2 Man','Cover 3 Match','Cover 6','Cover 4 Palms','Fire Zone','Simulated Blitz','Cover 1 Robber'];
if(!flag){
ALLCOV=names;
Object.assign(COVNOTE,{
'Tampa 2':'Tampa 2: two safeties deep, and a linebacker deep in the middle. Throw in front of him, or behind the corners.',
'Cover 3 Cloud':'Cover 3 Cloud: one corner sits in the flat, and the safety behind him takes the deep third. Throw behind that corner.',
'Cover 6':'Cover 6: Cover 4 to the side with more receivers, Cover 2 to the other. Throw short to the Cover 4 side.',
'Simulated Blitz':'Simulated Blitz: it looks like a blitz, but only four rush. Find the man who dropped.'
});
var coverageSelect=document.getElementById('cov');
ALLCOV.forEach(function(name){
if(!Array.from(coverageSelect.options).some(function(o){return o.value===name})){
var option=document.createElement('option');option.value=name;option.textContent=name;coverageSelect.appendChild(option);
}
});
}
var originalStart=startRep,originalDraw=draw;
startRep=function(){
originalStart();
// The 3D view runs its own pre-snap look and snap in the 3D frame.
if(typeof threeD!=='undefined'&&threeD){st.redPre=false;return}
st.on=false;st.done=false;st.fz=0;st.redPre=true;
$('ta').disabled=true;$('sc').disabled=true;$('go').disabled=false;$('go').textContent='Snap';
$('sit').textContent=$('sit').textContent.split(' | ')[0]+' | '+cfg.name+' | Read the defense.';
$('msg').textContent=flag?QBFlag.seven?'Find the safeties. Who follows your receivers? Then press Snap.':'Find the safeties. Who might rush (7 yards off the line)? Then press Snap.':'Find the safeties. Who might blitz? Then press Snap.';
$('pressureTime').textContent=(st.press/1000).toFixed(1)+'s';$('clk').style.width='100%';
};
$('go').addEventListener('click',function(e){
if(!st.redPre)return;
e.preventDefault();e.stopImmediatePropagation();
st.redPre=false;st.t0=performance.now();st.fz=0;st.on=true;st.done=false;
$('ta').disabled=false;$('sc').disabled=false;$('go').disabled=true;
$('msg').textContent=flag?cfg.name+'. Read '+cfg.sx.map(function(_,i){return i+1}).join(' → ')+'. First open receiver, or throw it away if nobody is open.':cfg.name+'. Read '+cfg.sx.map(function(_,i){return i+1}).join(' → ')+'. First open receiver, or scramble or throw away if nobody is open.';
},true);
draw=function(){
originalDraw();
if(!st.redPre||$('game').classList.contains('hidden'))return;
g.save();g.strokeStyle='rgba(255,255,255,.5)';g.lineWidth=2;g.setLineDash([6,6]);
for(var i=0;i<cfg.sx.length;i++){var path=pts(i);g.beginPath();g.moveTo(path[0][0],path[0][1]);for(var k=1;k<path.length;k++)g.lineTo(path[k][0],path[k][1]);g.stroke()}
g.setLineDash([]);
if(flag)QBFlag.lineup2d(cfg.flag,VIEW,st.los).forEach(function(p){QBFlag.dot(g,p.x,p.y,'#DC2626',QBFlag.position(p.id))});
g.restore();
};
})();
/* Match the dashboard tabs on the standalone Playbook page only. */
(function(){
if(!/playbook\.html$/.test(location.pathname)||document.getElementById('playbookNav'))return;
var main=document.querySelector('main');if(!main)return;
var style=document.createElement('style');
style.textContent='.qb-tabs-wrap{max-width:100%;overflow-x:auto;padding:4px 2px 8px;margin:0 0 16px;-webkit-overflow-scrolling:touch}.qb-tabs{display:flex;gap:8px;width:max-content}.qb-tabs a{display:inline-flex;align-items:center;min-height:44px;box-sizing:border-box;border:1px solid var(--border);background:var(--panel);color:var(--chalk);padding:10px 16px;border-radius:6px;font:800 12px system-ui,Arial,sans-serif;letter-spacing:.05em;text-transform:uppercase;text-decoration:none;white-space:nowrap}.qb-tabs a:hover{border-color:var(--route);color:#86efac}.qb-tabs a[aria-current="page"]{background:var(--ball);color:#0A1628;border-color:var(--route)}.qb-tabs a:focus-visible{outline:3px solid #F59E0B;outline-offset:2px}';
document.head.appendChild(style);
var wrap=document.createElement('div');wrap.className='qb-tabs-wrap';
var nav=document.createElement('nav');nav.id='playbookNav';nav.className='qb-tabs';nav.setAttribute('aria-label','Main navigation');
[['home','Home'],['drills','Drills'],['live','Live Training'],['coach','Coach Mode'],['players','Players'],['playbook','Playbook'],['results','Results'],['progress','Progress'],['pricing','Pricing']].forEach(function(tab){
var link=document.createElement('a');link.textContent=tab[1];link.dataset.page=tab[0];link.href=tab[0]==='playbook'?'playbook.html':'index.html#'+tab[0];
if(tab[0]==='playbook'){link.setAttribute('aria-current','page');link.addEventListener('click',function(e){e.preventDefault()})}
nav.appendChild(link);
});
wrap.appendChild(nav);main.insertBefore(wrap,main.firstChild);
})();
