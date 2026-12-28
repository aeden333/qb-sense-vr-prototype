(function(){
// 5v5 flag football has no line and its own defense (flag-football.js, flag-drive.js).
if(window.QBFlag&&QBFlag.on)return;
var canvas=document.getElementById('c');
if(!canvas||typeof window.draw!=='function')return;
var ctx=canvas.getContext('2d');
function drawOL(){
if(typeof phase==='undefined'||typeof st==='undefined'||typeof LOSY==='undefined'||typeof QBX==='undefined'||typeof QBY==='undefined')return;
if(phase!=='pre'&&phase!=='read')return;
var now=phase==='read'?Math.max(0,Date.now()-st.t0):0;
var duration=Number.isFinite(st.press)&&st.press>0?st.press:3150;
var progress=phase==='read'?Math.max(0,Math.min(1,now/duration)):0;
// Splits are edge-to-edge feet; a 2-foot stance width is a display assumption.
var pxPerFoot=(SR-SL)/160,stanceFeet=2;
var guardOffset=(stanceFeet+2)*pxPerFoot;
var tackleOffset=guardOffset+(stanceFeet+3)*pxPerFoot;
var offsets=[-tackleOffset,-guardOffset,0,guardOffset,tackleOffset];
var labels=['T','G','C','G','T'],radius=stanceFeet*pxPerFoot/2;
// The pocket sets about halfway back to the quarterback (shotgun depth).
var startY=LOSY+radius+2,endY=LOSY+(QBY-LOSY)*.55;
ctx.save();ctx.setLineDash([]);ctx.globalAlpha=1;
ctx.strokeStyle='rgba(37,99,235,.45)';ctx.lineWidth=2;
ctx.beginPath();ctx.arc(QBX,QBY-10,tackleOffset+12,Math.PI*1.12,Math.PI*1.88);ctx.stroke();
for(var i=0;i<5;i++){
var sign=i<2?-1:i>2?1:0;
var stagger=i===2?0:(i===0||i===4?.65:.35)*PX;
var x=QBX+offsets[i]+sign*progress*(i===0||i===4?1.5:.5)*pxPerFoot;
var y=startY+stagger+(endY-startY-stagger)*progress;
// After the snap the line follows its protection (slides, doubles, blitz pickups): see qbOLPos.
if(phase==='read'&&typeof window.qbOLPos==='function'&&st._def&&st._def.prot){var olp=window.qbOLPos(i,now);x=olp.x;y=olp.y}
ctx.fillStyle='#2563EB';ctx.beginPath();ctx.arc(x,y,7,0,Math.PI*2);ctx.fill();
ctx.font='bold 9px sans-serif';ctx.textAlign='center';ctx.textBaseline='alphabetic';
ctx.fillStyle='#fff';ctx.fillText(labels[i],x,y+3.2);
}
ctx.restore();
}
var originalDraw=window.draw;
window.draw=function(){var result=originalDraw.apply(this,arguments);drawOL();return result};
})();
(function(){
if(window.QBFlag&&QBFlag.on)return;
if(!/(?:twominute-sim|game-scenarios)\.html$/.test(location.pathname)||typeof nextPlay!=='function')return;
// Representative coaching defaults, not universal coverage tells.
var looks={
'Man':{cb:1,slot:4,s:[14,14],lb:5,man:true},
'Cover 0':{cb:1,slot:4,s:[],lb:4,man:true},
'Cover 1':{cb:2,slot:5,s:[14],lb:5,man:true},
'Cover 2':{cb:2,slot:5,s:[14,14],lb:5},
// Tampa 2: a Cover 2 shell; the middle linebacker runs down the middle after the snap.
'Tampa 2':{cb:2,slot:5,s:[14,14],lb:5,tampa:true},
'Cover 3':{cb:8,slot:5,s:[14],lb:5},
// Cover 3 Cloud: the strong-side corner squats in the flat; at the snap the safety behind him takes
// the deep third and the other safety the middle third.
'Cover 3 Cloud':{cb:7,slot:5,s:[13,13],lb:5,rotate:'cloud'},
'Cover 4':{cb:7,slot:5,s:[12,12],lb:5},
'Cover 2 Man':{cb:1,slot:4,s:[14,14],lb:5,man:true},
'Cover 3 Match':{cb:7,slot:5,s:[14],lb:5},
'Cover 6':{cb:7,slot:5,s:[12,14],lb:5,split:true},
'Cover 4 Palms':{cb:6,slot:5,s:[12,12],lb:5},
// Prevent: four across, very deep, and everybody else backed up.
'Prevent':{cb:13,slot:8,s:[19,19],lb:7},
'Fire Zone':{cb:8,slot:5,s:[14],lb:5},
'Simulated Blitz':{cb:7,slot:5,s:[12,12],lb:5},
// Disguises: all three show two deep safeties before the snap, then rotate (see the post-snap engine).
'Cover 3 Rotate':{cb:7,slot:5,s:[13,13],lb:5,rotate:'down'},
'Cover 1 Robber':{cb:2,slot:4,s:[13,13],lb:5,man:true,rotate:'robber'},
'Corner Blitz':{cb:5,slot:5,s:[13,13],lb:5,rotate:'corner'}
};
ALLCOV=Object.keys(looks);
window.qbDefenseLooks=looks;
// Coverages that sometimes rush only three and drop eight (the second tackle stands up and drops).
var DROP8={'Cover 2':1,'Tampa 2':1,'Cover 3':1,'Cover 3 Cloud':1,'Cover 4':1,'Cover 6':1,'Cover 4 Palms':1,'Cover 3 Rotate':1,'Prevent':1};
// Odds that a quick, medium or deep route is open against the new coverages (both drills).
var NEW_PROB={'Prevent':{Q:0.68,M:0.45,D:0.07,BLOCK:0},'Tampa 2':{Q:0.55,M:0.32,D:0.3,BLOCK:0},'Cover 3 Cloud':{Q:0.5,M:0.4,D:0.22,BLOCK:0},'Cover 3 Rotate':{Q:0.5,M:0.38,D:0.2,BLOCK:0},'Cover 1 Robber':{Q:0.3,M:0.22,D:0.25,BLOCK:0},'Corner Blitz':{Q:0.52,M:0.35,D:0.28,BLOCK:0}};
Object.keys(NEW_PROB).forEach(function(k){if(!PROB[k])PROB[k]=NEW_PROB[k]});
if(/twominute-sim\.html$/.test(location.pathname))Object.assign(PROB,{
'Cover 2 Man':{Q:0.30,M:0.28,D:0.18},
'Cover 3 Match':{Q:0.48,M:0.32,D:0.18},
'Cover 6':{Q:0.50,M:0.35,D:0.20},
'Cover 4 Palms':{Q:0.40,M:0.35,D:0.18},
'Fire Zone':{Q:0.58,M:0.43,D:0.25},
'Simulated Blitz':{Q:0.45,M:0.36,D:0.22}
});
Object.assign(COVNOTE,{
'Man':'Man: every receiver has his own defender. Look for the one who shakes him off.',
'Cover 0':'Cover 0: man, nobody deep, and a blitz. Get the ball out fast.',
'Cover 1':'Cover 1: man, with one safety deep in the middle. Throw outside.',
'Cover 2':'Cover 2: two safeties deep, the corners short. Throw behind the corners or between the safeties.',
'Tampa 2':'Tampa 2: two safeties deep, and a linebacker deep in the middle. Throw in front of him, or behind the corners.',
'Cover 3':'Cover 3: three deep, four under. Look for the curl and the seam between them.',
'Cover 3 Cloud':'Cover 3 Cloud: one corner sits in the flat, and the safety behind him takes the deep third. Throw behind that corner.',
'Cover 3 Match':'Cover 3 Match: zone that turns into man when a receiver runs deep. Throw quick, or to a crosser.',
'Cover 3 Rotate':'Cover 3 Rotate: two safeties deep before the snap, then one comes down. Watch the safeties after the snap.',
'Cover 4':'Cover 4: four deep. Verticals are hard to complete. Take what is underneath.',
'Cover 4 Palms':'Cover 4 Palms: four deep, but the corner jumps a quick out by the inside man. Throw inside.',
'Cover 2 Man':'Cover 2 Man: man underneath, two safeties deep. Look short, for the one who shakes his man off.',
'Cover 1 Robber':'Cover 1 Robber: man, one safety deep, and a second one waiting in the middle. Throw outside, quick.',
'Cover 6':'Cover 6: Cover 4 to the side with more receivers, Cover 2 to the other. Throw short to the Cover 4 side.',
'Prevent':'Prevent: everybody is deep. Take the easy throw and get out of bounds.',
'Fire Zone':'Fire Zone: five rush, three deep, three under. Throw quick, to where the blitz came from.',
'Simulated Blitz':'Simulated Blitz: it looks like a blitz, but only four rush. Find the man who dropped.',
'Corner Blitz':'Corner Blitz: a corner rushes and a safety takes his place deep. Throw to where he left.'
});
var coach=document.querySelector('#setup .coach');
var select=document.getElementById('coverageChoice');
if(!select&&coach){
var label=document.createElement('label');label.textContent='Defense ';
select=document.createElement('select');select.id='coverageChoice';
['Random'].concat(ALLCOV).forEach(function(name){var o=document.createElement('option');o.value=name==='Random'?'rand':name;o.textContent=name;select.appendChild(o)});
label.appendChild(select);coach.insertBefore(label,coach.firstChild);
}
// The 3D view plays the situational call unless the Defense menu names a coverage: then it plays that one.
if(typeof to3d==='function'){var originalTo3d=to3d;to3d=function(m){if(m&&m.type==='setup'&&select&&looks[select.value])m.coverage=select.value;return originalTo3d(m)}}
var originalNext=nextPlay,originalOpen=openP;
openP=function(i){
if(st._coveragePrepared!==st.play){
st._coveragePrepared=st.play;
if(select&&looks[select.value])st.cvg=select.value;
var look=looks[st.cvg],maxExtra=Math.max(0,7-st.play.r.length-look.s.length);
if(st.cvg==='Fire Zone')st.extra=Math.min(1,maxExtra);
else if(st.cvg==='Simulated Blitz'||(look.rotate&&look.rotate!=='down'))st.extra=0;
else st.extra=Math.min(st.extra,maxExtra);
}
if(st.play.r[i].c==='BLOCK')return 0;
return originalOpen(i);
};
nextPlay=function(){
st._coveragePrepared=null;originalNext();
var r=st.play.r;
if(Array.isArray(r)){
var before=r.length;
if(r.length>5)r=r.slice(0,5);
// The added receiver runs the called concept's own extra route (its 4-receiver version), so what is
// drawn matches the play call. Only when the concept has none does he run a short checkdown.
var called=typeof CONCEPTS!=='undefined'&&Array.isArray(CONCEPTS)?CONCEPTS.filter(function(c){return String(st.play.name||'').indexOf(c.name+' — ')===0})[0]:null;
var spare=called&&called.wr4&&called.wr4[3]&&typeof orient==='function'?called.wr4[3]:null;
// The user's own play keeps the receivers he drew: nobody is added.
while(!st.play.own&&r.length<5){
var x=90;
if(r.some(function(q){return Math.abs(q.x-90)<60})){x=550;if(r.some(function(q){return Math.abs(q.x-550)<60}))x=300}
if(spare){r.push({n:spare.n,x:x,y:0,p:orient(spare,x),c:spare.c,oob:spare.oob});spare=null}
else r.push({n:'Checkdown',x:x,y:0,p:[[0,-25]],c:'Q',oob:false});
}
st.play.r=r;
// The open/covered draw ran before the added checkdowns existed. Keep that draw:
// added checkdowns are covered, and a "nobody open" play still means throw it away.
st.cov=(st.cov||[]).slice(0,Math.min(before,r.length));
while(st.cov.length<r.length)st.cov.push(true);
var firstOpen=st.cov.indexOf(false);
st.ans=firstOpen<0?r.length:firstOpen;
}
// The front for this snap: sometimes three down and eight in coverage (only on DROP8 coverages without
// a blitz), which gives the quarterback more time; otherwise four down, and on about a third of
// those snaps two linemen on one side run a stunt (twist). A corner blitz gets home faster.
st.front=DROP8[st.cvg]&&!st.extra&&Math.random()<.35?'three':'four';
st.stunt=st.front==='four'&&!st.extra&&st.cvg!=='Cover 0'&&st.cvg!=='Fire Zone'&&st.cvg!=='Corner Blitz'&&Math.random()<.35?(Math.random()<.5?-1:1):0;
if(st.front==='three')st.press+=400;
if(st.cvg==='Corner Blitz')st.press=Math.max(1500,st.press-550);
};
function legacyAlign(){
var look=looks[st.cvg]||looks['Cover 3'],sf=[],lb=[];
look.s.forEach(function(d,i){sf.push({x:look.s.length===1?W/2:(i?W*.75:W*.25),y:LOSY-d*PX})});
var count=Math.max(0,7-st.extra-st.play.r.length-sf.length);
for(var i=0;i<count;i++)lb.push({x:W*(i+1)/(count+1),y:LOSY-look.lb*PX});
return{cd:[],sf:[],lb:[]};
}
align=function(inclBlitz){
// Keep the existing post-snap renderer contract; this engine models pre-snap checks.
if(!inclBlitz)return legacyAlign(false);
var c=st.cvg,look=looks[c]||looks['Cover 3'],cd=[],sf=[],lb=[],all=[];
var center=QBX,scaleX=(SR-SL)/(160/3),box=6*scaleX;
var routes=st.play.r.map(function(r,i){return{x:r.x,y:r.y||0,i:i,back:(r.y||0)>20}});
var wide=routes.filter(function(r){return !r.back});
var left=wide.filter(function(r){return r.x<center}).sort(function(a,b){return a.x-b.x});
var right=wide.filter(function(r){return r.x>=center}).sort(function(a,b){return b.x-a.x});
var strong=right.length>=left.length?1:-1;
var distance=Number.isFinite(G.ball)?Math.max(0,G.ball):75;
var longSituation=G.toGo>=12&&G.clock<=30;
function depth(d,role){
if(role==='S'){
if(distance<=10)d=Math.min(d,Math.max(6,distance*.65+3));
else if(distance<=20)d=Math.min(d,11);
else if(longSituation)d=Math.min(20,d+3);
}else if(role==='CB'&&distance<=10)d=Math.min(d,4);
else if(role==='CB'&&longSituation&&d>=6)d+=2;
return Math.max(.75,Math.min(d,distance+7));
}
// Each defender takes the free spot nearest the one he wants (dots must not overlap): a step or two
// deeper counts for less than a slide sideways, so a man defender stays over his man.
function add(group,id,x,d,role,assignment){
var originalD=depth(d,role),maxD=Math.max(originalD,distance+7),best=null;
for(var dx=-10;dx<=10;dx++)for(var dd=0;dd<=8;dd++){
var px=Math.max(SL+14,Math.min(SR-14,x+dx*12)),yd=Math.min(maxD,originalD+dd);
var cost=Math.abs(px-x)/scaleX+(yd-originalD)*.5;
if(best&&cost>=best.cost)continue;
var p={id:id,x:px,y:LOSY-yd*PX,role:role,assignment:assignment};
if(!all.some(function(q){return Math.hypot(p.x-q.x,p.y-q.y)<23}))best={p:p,cost:cost};
}
var p=best?best.p:{id:id,x:x,y:LOSY-originalD*PX,role:role,assignment:assignment};
group.push(p);all.push(p);return p;
}
function side(n){return n<0?left:right}
function outside(n){return side(n)[0]}
function slot(n){return side(n)[1]}
function bunch(n){var a=side(n);return a.length>1&&Math.abs(a[0].x-a[a.length-1].x)<8.5*scaleX}
// The apex between the box and the #2 receiver; with one receiver (or none) on that side there is no
// apex to play, so that linebacker stays in the box as the weak hook player.
function apex(n){var r=slot(n);return r?(center+n*box+r.x)/2:center+n*3*scaleX}
function safetyX(n){var r=slot(n)||outside(n);return Math.max(SL+8*scaleX,Math.min(SR-8*scaleX,r?r.x:center+n*10*scaleX))}
// Consistent four-down front; technique widths follow the existing offensive line.
var ppf=(SR-SL)/160,lt=QBX-9*ppf,lg=QBX-4*ppf,rg=QBX+4*ppf,rt=QBX+9*ppf;
// Three down: the ends and a nose over the center, and the other tackle stands up off the ball.
if(st.front==='three'){[lt-1*ppf,QBX,rt+1*ppf].forEach(function(x,i){add(lb,['DL0','DL1','DL3'][i],x,1,'DL','rush')});add(lb,'DROP',QBX+strong*2*scaleX,4,'LB','middle hook (dropped tackle)')}
else [lt-2.5*ppf,(lg+QBX)/2,(QBX+rg)/2,rt+2.5*ppf].forEach(function(x,i){add(lb,'DL'+i,x,1,'DL','rush')});
if(look.man){
var outerIds=[outside(-1),outside(1)].filter(Boolean).map(function(r){return r.i});
routes.forEach(function(r){
// A back (or anyone) who stays in to block has nobody on him: that defender plays the middle instead.
if(st.play.r[r.i].c==='BLOCK')return;
var outer=outerIds.indexOf(r.i)>=0,n=r.x<center?-1:1;
var d=r.back?5:outer?look.cb:look.slot;
if(!r.back&&bunch(n))d=outer?5:7+(side(n).findIndex(function(q){return q.i===r.i})%2);
// Inside leverage is the default man technique in this teaching package.
var leverage=-n;
add(cd,'M'+r.i,r.x+leverage*scaleX*.75,d,outer?'CB':'MAN','receiver '+r.i);
});
}else{
[-1,1].forEach(function(n){
var r=outside(n),d=look.cb;
if(c==='Cover 6')d=n===strong?7:2;
if(bunch(n))d=Math.max(d,7);
var cloud=c==='Cover 2'||c==='Tampa 2'||(c==='Cover 6'&&n!==strong)||(c==='Cover 3 Cloud'&&n===strong);
if(c==='Cover 3 Cloud'&&n===strong)d=Math.min(d,4);
add(cd,n<0?'CBL':'CBR',(r?r.x:center+n*10*scaleX)+(cloud?n:-n)*scaleX,d,'CB',cloud?'flat / reroute':c==='Prevent'?'prevent quarter':'outside deep / match');
});
}
if(look.s.length===1){
add(sf,'FS',center+strong*(Math.max(left.length,right.length)>=3?2*scaleX:0),look.s[0],'S','middle third / post');
}else if(look.s.length===2){
[-1,1].forEach(function(n,i){
var d=look.s[i],x=safetyX(n),assignment='deep half';
if(c==='Cover 4'||c==='Cover 4 Palms')assignment='read #2 / quarters';
if(c==='Prevent')assignment='prevent quarter';
if(c==='Cover 6'){d=n===strong?12:14;assignment=n===strong?'quarters / read #2':'deep half'}
if(Math.max(left.length,right.length)>=3&&n!==strong&&(c==='Cover 4'||c==='Cover 4 Palms')){x=center+n*4*scaleX;assignment='trips poach check / read #3'}
add(sf,n<0?'SL':'SR',x,d,'S',assignment);
});
}
var extras=Math.max(0,Math.min(st.extra,7-cd.length-sf.length));
var count=7-cd.length-sf.length-extras;
var positions=count===4?[apex(-1),center-2*scaleX,center+2*scaleX,apex(1)]:count===3?[apex(-1),center+strong*scaleX,apex(1)]:count===2?[center-3*scaleX,center+3*scaleX]:[center];
for(var k=0;k<count;k++){
var x=positions[k]===undefined?center:positions[k];
if(count===2&&slot(k?1:-1))x=apex(k?1:-1);
if(count===3&&k===1&&Math.max(left.length,right.length)>=3)x=center+strong*4*scaleX;
var mug=c==='Simulated Blitz'&&k<2,tampa=look.tampa&&count>=3&&k===1;
if(tampa)x=center;
if(mug)x=center+(k?1:-1)*2.5*scaleX;
add(lb,'U'+k,x,mug?2:tampa?6:look.lb,'LB',mug?'show pressure; one rushes, one drops':tampa?'run the deep middle (Tampa)':'hook / apex / back release');
}
for(var b=0;b<extras;b++)add(lb,'BL'+b,center+strong*(b?5:1.5)*scaleX,2,'BL','rush');
return{cd:cd,sf:sf,lb:lb};
};
})();
(function(){
if(typeof CONCEPTS==='undefined')return;
CONCEPTS.forEach(function(c){
(c.rb||[]).forEach(function(r){
if(r.n==='Angle')r.p=[[0,-90],[-50,-120]];
});
});
})();
(function(){
if(typeof CONCEPTS==='undefined')return;
CONCEPTS.forEach(function(c){
(c.rb||[]).forEach(function(r){
if(r.n==='Wheel')r.p=[[0,-8],[70,-18],[55,-150]];
});
});
})();
// ---------------------------------------------------------------- Post-snap defense (2D)
// At the snap the eleven defenders from the pre-snap look keep playing their own jobs, instead of
// being replaced by one shadow per receiver:
//   rushers rush; man defenders trail their man (and switch, "banjo", on bunched or stacked receivers
//   when the routes break in and out); zone defenders drop to their landmark and carry a receiver who
//   runs into their area; match defenders (Cover 3 Match corners, quarters, Cover 6 and Palms safeties)
//   carry a vertical route and pass off a short or crossing one; on simulated pressure one linebacker
//   who showed blitz drops out and the strong-side end drops into the hook zone, so four still rush.
// The drill's covered/open draw still decides each receiver's result: the nearest defender closes on a
// covered receiver, and nobody stands on an open one, so what you see matches the result.
(function(){
if(window.QBFlag&&QBFlag.on)return;
if(!/(?:twominute-sim|game-scenarios)\.html$/.test(location.pathname)||typeof align!=='function'||typeof rpos!=='function')return;
var SX=(SR-SL)/(160/3);
function cl1(v){return v<0?0:v>1?1:v}
function looksFor(c){return window.qbDefenseLooks&&window.qbDefenseLooks[c]}
function yards(a,b){return Math.hypot((a.x-b.x)/SX,(a.y-b.y)/PX)}
function depthYd(y){return (LOSY-y)/PX}
function routeYards(i){var a=pts(i),L=0;for(var k=1;k<a.length;k++)L+=Math.hypot((a[k][0]-a[k-1][0])/SX,(a[k][1]-a[k-1][1])/PX);return L}
function sides(){
var wide=st.play.r.map(function(r,i){return{i:i,x:r.x,back:(r.y||0)>20}}).filter(function(r){return !r.back});
var left=wide.filter(function(r){return r.x<QBX}).sort(function(a,b){return a.x-b.x});
var right=wide.filter(function(r){return r.x>=QBX}).sort(function(a,b){return b.x-a.x});
return{left:left,right:right,strong:right.length>=left.length?1:-1};
}
function setup(){
var al=align(true),c=st.cvg,sd=sides(),list=[].concat(al.cd,al.sf,al.lb);
var matchCov=c==='Cover 3 Match'||c==='Cover 4'||c==='Cover 4 Palms'||c==='Cover 6';
var seconds=st.dur*.75/1000;
var speeds=st.play.r.map(function(r,i){return r.c==='BLOCK'?0:routeYards(i)/seconds});
var top=Math.max.apply(null,speeds.concat([8]));
var defs=list.map(function(d){
var n=d.x<QBX?-1:1,side=n<0?sd.left:sd.right,a=String(d.assignment||''),job;
if(a==='rush')job={type:'rush',arrive:d.role==='BL'?.85:1};
else if(a==='prevent quarter')job={type:'zone',lx:d.role==='S'?QBX+n*7*SX:d.x,ld:d.role==='S'?27:25,half:9,deep:true};
else if(/^receiver (\d+)/.test(a))job={type:'man',target:Number(/^receiver (\d+)/.exec(a)[1])};
else if(a==='outside deep / match')job=matchCov&&side[0]?{type:'match',target:side[0].i,lx:d.x,ld:16,half:9}:{type:'zone',lx:d.x,ld:16,half:9,deep:true};
else if(a==='flat / reroute')job={type:'zone',lx:d.x+n*SX*2,ld:5,half:7,deep:false};
else if(a==='middle third / post')job={type:'zone',lx:QBX,ld:17,half:11,deep:true};
else if(a==='deep half')job={type:'zone',lx:d.x,ld:17,half:16,deep:true};
else if(/read #3|poach/.test(a)){var trips=sd.strong>0?sd.right:sd.left;job=trips[2]?{type:'match',target:trips[2].i,lx:QBX,ld:15,half:10}:{type:'zone',lx:QBX,ld:15,half:10,deep:true}}
else if(/read #2|quarters/.test(a))job=side[1]?{type:'match',target:side[1].i,lx:d.x,ld:15,half:9}:{type:'zone',lx:d.x,ld:15,half:9,deep:true};
else if(/show pressure/.test(a))job=d.id==='U0'?{type:'rush',arrive:1}:{type:'zone',lx:d.x+sd.strong*3*SX,ld:8,half:7,deep:false,late:.25};
else if(/middle hook/.test(a))job={type:'zone',lx:QBX,ld:9,half:7,deep:false};
else if(/deep middle/.test(a))job={type:'zone',lx:QBX,ld:15,half:9,deep:true};
else job={type:'zone',lx:d.x,ld:7,half:7,deep:false,rb:true};
// Disguised rotations: the two safeties who showed a two-deep shell rotate at the snap.
var rot=(looksFor(c)||{}).rotate;
if(rot&&(d.id==='SL'||d.id==='SR')){
var strongSafety=(d.id==='SR')===(sd.strong>0);
if(rot==='down')job=strongSafety?{type:'zone',lx:QBX+sd.strong*6*SX,ld:8,half:7,deep:false}:{type:'zone',lx:QBX,ld:17,half:11,deep:true};
else if(rot==='cloud'){var cloudCB=list.filter(function(q){return q.id===(sd.strong>0?'CBR':'CBL')})[0];job=strongSafety?{type:'zone',lx:cloudCB?cloudCB.x:QBX+sd.strong*16*SX,ld:17,half:10,deep:true}:{type:'zone',lx:QBX,ld:17,half:11,deep:true}}
else if(rot==='robber')job=strongSafety?{type:'zone',lx:QBX,ld:10,half:8,deep:false}:{type:'zone',lx:QBX,ld:17,half:11,deep:true};
else if(rot==='corner')job=d.id==='SL'?{type:'zone',lx:list.filter(function(q){return q.id==='CBL'})[0]?list.filter(function(q){return q.id==='CBL'})[0].x:d.x,ld:16,half:9,deep:true}:{type:'zone',lx:QBX,ld:17,half:11,deep:true};
}
// Corner blitz: the left corner comes off the edge.
if(rot==='corner'&&d.id==='CBL')job={type:'rush',arrive:.8,corner:true};
// Simulated pressure: the strong-side end, who lined up to rush, drops into the hook zone.
if(c==='Simulated Blitz'&&d.id===(sd.strong>0?'DL3':'DL0'))job={type:'zone',lx:QBX+sd.strong*6*SX,ld:6,half:7,deep:false,late:.2};
var speed=job.type==='man'?(speeds[job.target]||top)*.97:job.deep||job.type==='match'?top*.9:top*.75;
return{id:d.id,job:job,sx:d.x,sy:d.y,x:d.x,y:d.y,speed:Math.max(5,speed),state:job.type};
});
return{play:st.play,cvg:c,defs:defs,last:0,banjo:false,close:null};
}
function winner(S){
if(!S.prot)return null;
if(S.win===undefined){
var rush=S.defs.filter(function(d){return d.job.type==='rush'}),free=rush.filter(function(d){return !/^DL/.test(d.id)&&!S.prot.blocked[d.id]}),dl=rush.filter(function(d){return /^DL/.test(d.id)});
// A stunt gets home with the man who loops inside.
var loop=st.stunt?dl.filter(function(d){return d.id===(st.stunt<0?'DL0':'DL3')}):[];
S.win=(free[0]||loop[0]||dl[Math.floor(Math.random()*dl.length)]||{}).id||null;
}
return S.win;
}
function manAim(d,recv,t){
var r=recv[d.job.target];if(!r)return{x:d.x,y:d.y};
var inside=r.x<QBX?1:-1,x=r.x,y=r.y;
// He sees the break a moment late (d.lag, longer for a beaten man) and until then runs on the way his man was going.
if(d.lag&&t>d.lag+.1){var sec=st.dur*.75/1000,now=rpos(r.i,(t-d.lag)/sec),was=rpos(r.i,(t-d.lag-.1)/sec);x=now.x+(now.x-was.x)*10*d.lag;y=now.y+(now.y-was.y)*10*d.lag}
return{x:x+inside*.75*SX,y:y-(t<.4?0:.4*PX)};
}
function zoneAim(d,recv,t){
var j=d.job,lx=j.lx,ly=LOSY-j.ld*PX,best=null,wide=Math.abs(lx-QBX)/SX,side=lx<QBX?-1:1;
// A deep third (16-17 yards, not a deep half, quarters or prevent): see the deep thirds below.
var third=j.deep&&j.ld>=16&&j.ld<=17&&j.half<=11;
// A curl-flat defender (underneath, 8+ yards outside the ball) takes the flat first: a shallow receiver outside
// him, or one releasing fast toward his sideline (a back on a swing too), however far out the flat takes
// him, even past the edge of his zone. Before, the flat was outside his zone and left open.
// A linebacker with the back on his side takes him first when he swings out toward that sideline, leading him.
if(j.rb&&t>.35){var sw=recv.filter(function(r){return r.back&&!r.block&&(r.x<QBX)===(lx<QBX)&&depthYd(r.y)<2&&(r.vx||0)/SX*side>3})[0];
if(sw){d.on=sw.i;var to=sw.x+(sw.vx||0)*.5,edgeB=(SR-SL)/2-1.5*SX;to=Math.max(QBX-edgeB,Math.min(QBX+edgeB,to));return{x:to+(sw.x<QBX?1:-1)*.8*SX,y:Math.min(sw.y+(sw.vy||0)*.5+.9*PX,LOSY-.5*PX)}}}
if(!j.deep&&wide>=8&&t>.35){var flat=null;
recv.forEach(function(r){if(r.block)return;var dep=depthYd(r.y),rx=(r.x-QBX)/SX,vx=(r.vx||0)/SX,out=vx*side;
if(dep>=5||dep<-4||(rx<0?-1:1)!==side||!(Math.abs(rx)>=wide-3||out>3))return;
if(!flat||Math.abs(rx)>Math.abs((flat.x-QBX)/SX))flat=r});
// He takes an angle to where the receiver is going (0.5 s ahead), not to where he is, so he does not trail him.
if(flat){d.on=flat.i;var ahead=flat.x+(flat.vx||0)*.5,edge=(SR-SL)/2-1.5*SX;ahead=Math.max(QBX-edge,Math.min(QBX+edge,ahead));return{x:ahead+(flat.x<QBX?1:-1)*.8*SX,y:Math.min(flat.y+(flat.vy||0)*.5+.9*PX,LOSY-.5*PX)}}}
recv.forEach(function(r){
if(r.block||Math.abs(r.x-lx)/SX>j.half)return;
var dep=depthYd(r.y);
if(j.deep?dep<j.ld-10:(dep<j.ld-7||dep>j.ld+6))return;
// A deep defender lets a receiver who has stopped short of 12 yards go (a curl, a hitch: underneath help).
if(j.deep&&dep<12&&Math.abs(r.vy||0)/PX<2&&Math.abs(r.vx||0)/SX<2)return;
// A deep third favours the receiver nearest his landmark, so a corner stays on the go and not a seam inside.
var score=j.deep?dep-(third?(wide<4?.15:.4)*Math.abs(r.x-lx)/SX:0):-yards(r,{x:lx,y:ly});
if(!best||score>best.score)best={r:r,score:score};
});
if(best&&t>.35){d.on=j.deep?-1:best.r.i;var r=best.r,inside=r.x<QBX?1:-1;
// A deep third closes his cushion from 6 yards to 2.5 as the route gets deeper instead of waiting at his
// landmark, and an outside third keeps outside leverage, so a post, fade or corner into his third is squeezed.
if(third){var rd=depthYd(r.y),deepTo=Math.max(11,rd+Math.min(6,Math.max(2.5,6-(rd-7)*.6)),Math.min(j.ld-4,rd+6));
return{x:r.x+inside*(wide>=15?-1:1)*.8*SX,y:LOSY-deepTo*PX}}
return j.deep?{x:r.x+inside*.8*SX,y:Math.min(r.y-2.5*PX,ly)}:{x:r.x+inside*SX,y:r.y+1.2*PX}}
// A linebacker with no one in his zone follows the back if he releases to his side.
if(j.rb){var back=recv.filter(function(r){return r.back&&!r.block&&depthYd(r.y)>-3&&(r.x<QBX)===(lx<QBX)})[0];if(back&&t>.5){d.on=back.i;return{x:back.x,y:back.y-PX}}}
return{x:lx+Math.sin(t*1.4+d.sx)*.8*SX,y:ly+Math.sin(t*.9+d.sy)*.4*PX};
}
function matchAim(d,recv,t){
var r=recv[d.job.target];
if(d.state==='match'&&r&&t>.45){
var vertical=Math.abs(r.vy)/PX>Math.abs(r.vx)/SX*1.1;
// Carry a vertical route; pass off a route that breaks short, across or out under 8 yards.
if(!vertical&&depthYd(r.y)<8)d.state='zone';
}
if(d.state==='match'&&r){var inside=r.x<QBX?1:-1;return t<.45?{x:d.sx,y:d.sy-.5*PX}:{x:r.x+inside*.8*SX,y:r.y-2*PX}}
return zoneAim({job:{lx:d.job.lx,ld:d.job.ld,half:d.job.half,deep:true},sx:d.sx,sy:d.sy},recv,t);
}
function banjo(S,recv,t){
// Man defenders on receivers on the same side lined up within 3.5 yards of the next one (a stack, a bunch, a
// tight split; at most three) switch once the routes declare: when one of them is 4.5 yards upfield or 2.5
// yards across (at the earliest 0.6 s, at the latest 1.3 s): receivers who cross are switched, the rest keep their man.
// Crossers that start apart (mesh, drive) are not switched; their defenders trail them.
if(t<.6)return false;
var men=S.defs.filter(function(d){var r=st.play.r[d.job.target];return d.job.type==='man'&&r&&(r.y||0)<=20});
var groups=[];[-1,1].forEach(function(side){
var mine=men.filter(function(d){return (st.play.r[d.job.target].x<QBX?-1:1)===side}).sort(function(a,b){return Math.abs(st.play.r[a.job.target].x-QBX)-Math.abs(st.play.r[b.job.target].x-QBX)});
var g=[];mine.forEach(function(d){if(g.length&&Math.abs(st.play.r[d.job.target].x-st.play.r[g[g.length-1].job.target].x)/SX>3.5||g.length===3){if(g.length>1)groups.push(g);g=[]}g.push(d)});
if(g.length>1)groups.push(g)});
if(!groups.length)return true;
var start=function(i){return rpos(i,0)};
var ready=t>=1.3||groups.some(function(g){return g.some(function(d){var i=d.job.target,s=start(i),r=recv[i];return (s.y-r.y)/PX>=4.5||Math.abs(r.x-s.x)/SX>=2.5})});
if(!ready)return false;
// Each group takes whoever comes to it: of all the ways to pair its defenders with its receivers, the one with
// the shortest total distance (in yards) to where the receivers will be 0.4 s later. It switches only if that
// beats keeping the men they have by half a yard or more.
var cost=function(g,recs){return g.reduce(function(sum,d,k){var r=recv[recs[k]];return sum+Math.hypot((r.x+r.vx*.4-d.x)/SX,(r.y+r.vy*.4-d.y)/PX)},0)};
var orders=function(list){return list.length<2?[list]:list.reduce(function(all,x,i){return all.concat(orders(list.slice(0,i).concat(list.slice(i+1))).map(function(rest){return [x].concat(rest)}))},[])};
groups.forEach(function(g){
var kept=g.map(function(d){return d.job.target}),best=kept,low=cost(g,kept)-.5;
orders(kept).forEach(function(recs){var c=cost(g,recs);if(c<low){low=c;best=recs}});
g.forEach(function(d,k){d.job.target=best[k]})});
return true;
}
window.drawDefense=function(el,p){
if(!st._def||st._def.play!==st.play||st._def.cvg!==st.cvg||el<st._def.last)st._def=setup();
var S=st._def,dt=Math.min(1,Math.max(0,(el-S.last)/1000)),t=el/1000,seconds=st.dur*.75/1000;S.last=el;
var recv=st.play.r.map(function(r,i){var now=rpos(i,p),prev=rpos(i,Math.max(0,p-.03));return{i:i,x:now.x,y:now.y,vx:(now.x-prev.x)/(.03*seconds),vy:(now.y-prev.y)/(.03*seconds),back:(r.y||0)>20,block:r.c==='BLOCK'}});
if(!S.banjo)S.banjo=banjo(S,recv,t);
// Palms: the corner reads the second man on his side. If he breaks out short, the corner jumps him and the safety takes the widest one.
if(S.cvg==='Cover 4 Palms'&&t>.5&&t<1.8){S.palms=S.palms||{};var two=sides();[['CBL','SL',two.left,-1],['CBR','SR',two.right,1]].forEach(function(m){
var a=m[2][0]&&recv[m[2][0].i],b=m[2][1]&&recv[m[2][1].i],cb=S.defs.filter(function(d){return d.id===m[0]})[0],sf=S.defs.filter(function(d){return d.id===m[1]})[0];
if(S.palms[m[3]]||!a||!b||!cb||!sf||depthYd(b.y)>=6.5||b.vx/SX*m[3]<3)return;
S.palms[m[3]]=true;S.jumped=(S.jumped||[]).concat(b.i);cb.job={type:'man',target:b.i};cb.state='man';cb.lag=.16;sf.job={type:'match',target:a.i,lx:a.x,ld:15,half:9};sf.state='match';
// The man underneath leaves the flat to the corner and sinks under the curl.
S.defs.forEach(function(d){if(d.job.type==='zone'&&!d.job.deep&&(d.job.lx-QBX)*m[3]>6*SX)d.job={type:'zone',lx:QBX+m[3]*9.5*SX,ld:9,half:5,deep:false,late:d.job.late}})})}
var after={};S.defs.forEach(function(d){after[d.id]=d.on;d.on=-1});
S.defs.forEach(function(d){
var j=d.job,aim;
// A blitzer the line or the back picked up (see pass protection below) is stopped at his blocker.
if(j.type==='rush'&&S.hold&&S.hold[d.id]){var h=S.hold[d.id],hx=(h.x-d.x)/SX,hy=(h.y-d.y)/PX,hl=Math.hypot(hx,hy),hs=Math.min(hl,6*cl1(t/.4)*dt);if(hl>.02){d.x+=hx/hl*hs*SX;d.y+=hy/hl*hs*PX}return}
if(j.type==='rush'){var side=d.sx<QBX?-1:1,won=d.id===winner(S),ex=QBX+side*(won?11:14),ey=QBY-(won?5:10);
// The rush in the picture is the clock: one man wins, or the blitzer nobody blocks comes free, and he gets there when
// the clock runs out. The others stay on their blockers.
var far=Math.hypot((ex-d.sx)/SX,(ey-d.sy)/PX),wait=won&&!/^DL/.test(d.id)?Math.max(150,Math.min(1000,st.press-far/5.6*1000)):0,q=cl1((el-wait)/(st.press-wait));
if(!won&&q>.55)q=.55+(q-.55)*.25;
// A stunt: on one side the tackle crashes outside first and the end loops inside behind him.
var s=st.stunt,pair=s<0?{DL1:'out',DL0:'loop'}:s>0?{DL2:'out',DL3:'loop'}:{},role=pair[d.id],cx,cy;
if(role==='out'){cx=d.sx+s*4*SX;cy=LOSY+.5*PX}else if(role==='loop'){cx=QBX+s*1.5*SX;cy=LOSY-2*PX}
if(role){var a1=1-q;d.x=a1*a1*d.sx+2*a1*q*cx+q*q*ex;d.y=a1*a1*d.sy+2*a1*q*cy+q*q*ey}
else{d.x=d.sx+(ex-d.sx)*q;d.y=d.sy+(ey-d.sy)*q}
return}
if(j.late&&t<j.late)return;
// Two underneath zone defenders do not run after the same man: the nearer one has him, the other keeps his zone.
var left=j.type!=='zone'||j.deep?recv:recv.filter(function(r){return !(S.jumped&&S.jumped.indexOf(r.i)>=0)&&!S.defs.some(function(o){return o!==d&&o.job.type==='zone'&&!o.job.deep&&after[o.id]===r.i&&yards(o,r)<yards(d,r)})});
aim=j.type==='man'?manAim(d,recv,t):j.type==='match'?matchAim(d,recv,t):zoneAim(d,left,t);
// Nobody covers grass behind the end zone.
aim.y=Math.max(aim.y,LOSY-(G.ball+8.5)*PX,14);
var go=d.speed,mine=(j.type==='man'||d.state==='match')&&recv[j.target];
// A beaten man does not make the lost step up again.
if(d.beaten&&mine&&t>st.run.men[j.target].ready-.2&&yards(d,mine)<3.4)go=Math.max(1,Math.hypot(mine.vx/SX,mine.vy/PX)*.8);
var dx=(aim.x-d.x)/SX,dy=(aim.y-d.y)/PX,far=Math.hypot(dx,dy),step=go*dt;
if(far<=step){d.x=aim.x;d.y=aim.y}else{d.x+=dx/far*step*SX;d.y+=dy/far*step*PX}
});
// Two defenders never stand on one spot: a zone defender makes room.
S.defs.forEach(function(a,i){S.defs.slice(i+1).forEach(function(b){
if(a.job.type==='rush'||b.job.type==='rush')return;
var sa=a.job.type==='man'?0:1,sb=b.job.type==='man'?0:1,dx=(b.x-a.x)/SX,dy=(b.y-a.y)/PX,gap=Math.hypot(dx,dy);
if(!sa&&!sb||gap>=1.7)return;
if(gap<.05){dx=b.sx>=a.sx?1:-1;dy=0;gap=1}
var by=Math.min(3.2*dt,(1.7-Math.min(gap,1.7))/2+.02);
a.x-=dx/gap*by*sa*(sb?1:2)*SX;a.y-=dy/gap*by*sa*(sb?1:2)*PX;b.x+=dx/gap*by*sb*(sa?1:2)*SX;b.y+=dy/gap*by*sb*(sa?1:2)*PX;
})});
// Match the drill's result: the nearest cover defender closes on each covered receiver; open
// receivers keep at least three yards of space.
var cover=S.defs.filter(function(d){return d.job.type!=='rush'});
if(!S.close&&p>=.35){S.close={};var used={};recv.forEach(function(r){if(r.block||!st.cov[r.i])return;var best=null;cover.forEach(function(d){if(used[d.id])return;var g2=yards(d,r);if(!best||g2<best.g)best={d:d,g:g2}});if(best){S.close[r.i]=best.d.id;used[best.d.id]=1}})}
var shown=S.defs.map(function(d){return{id:d.id,x:d.x,y:d.y,rush:d.job.type==='rush'}});
if(S.close){var w=cl1((p-.35)/.35);recv.forEach(function(r){var id=S.close[r.i];if(id===undefined)return;var s=shown.filter(function(o){return o.id===id})[0],inside=r.x<QBX?1:-1;if(s){s.x+=(r.x+inside*.7*SX-s.x)*w;s.y+=(r.y-.5*PX-s.y)*w}})}
recv.forEach(function(r){if(r.block||st.cov[r.i]!==false||p<.4)return;shown.forEach(function(s){if(s.rush)return;if(yards(s,r)<3){var ux=(s.x-r.x)/SX,uy=(s.y-r.y)/PX,len=Math.hypot(ux,uy)||1;s.x=r.x+ux/len*3*SX;s.y=r.y+uy/len*3*PX}})});
shown.forEach(function(s){g.fillStyle=s.rush?'#7F1D1D':'#DC2626';g.beginPath();g.arc(s.x,s.y,s.rush?9:11,0,7);g.fill();if(s.rush){g.fillStyle='#fff';g.font='bold 11px sans-serif';g.textAlign='center';g.fillText('R',s.x,s.y+4)}});
window.qbDefenseState=S;
};
})();
// ---------------------------------------------------------------- Pass protection (2D)
// The offensive line adjusts to the front: each rushing lineman has his blocker (a three-man front puts
// the center on the nose); a stunt is passed off (the tackle takes the crashing tackle, the guard the
// looping end); a lineman with nobody over him, or whose man dropped, picks up the nearest blitzer in
// his area; a back who stays in takes the next one; a spare with nobody to pick up helps double the
// nearest rusher. A blitzer nobody picks up is free (throw hot); if every blitzer is picked up the
// quarterback gets about 0.4 s more.
(function(){
if(window.QBFlag&&QBFlag.on)return;
if(!/(?:twominute-sim|game-scenarios)\.html$/.test(location.pathname)||typeof window.drawDefense!=='function')return;
var SX=(SR-SL)/(160/3),ppf=(SR-SL)/160;
var G=4*ppf,T=G+5*ppf,BASE=[-T,-G,0,G,T];
function cl1(v){return v<0?0:v>1?1:v}
// The pocket: the line sets about three yards deep, tackles a little wider.
function basePos(i,el){
var q=cl1(el/(st.press||3150)),sign=i<2?-1:i>2?1:0,radius=ppf;
var startY=LOSY+radius+2,endY=LOSY+(QBY-LOSY)*.55,stagger=i===2?0:(i===0||i===4?.65:.35)*PX;
return{x:QBX+BASE[i]+sign*q*(i===0||i===4?1.5:.5)*ppf,y:startY+stagger+(endY-startY-stagger)*q};
}
function plan(S){
var defs=S.defs,rush=defs.filter(function(d){return d.job.type==='rush'});
var dl=rush.filter(function(d){return /^DL\d$/.test(d.id)}),blitz=rush.filter(function(d){return !/^DL\d$/.test(d.id)});
var who={},blocked={};
// Slide protection. Every rusher the line can reach (inside about 8 yards of the ball) is matched to
// a blocker in left-to-right order, so nobody crosses and the line slides toward a blitz: the tackle
// takes an edge blitzer and the others shift over one man. Linemen are always blocked first; with
// more rushers than blockers the line leaves the widest blitzer for the back (or he comes free).
var reachable=rush.filter(function(d){return Math.abs(d.sx-QBX)/SX<=8}).sort(function(a,b){return a.sx-b.sx});
var best=null,bestCost=Infinity,n=Math.min(5,reachable.length);
function cost(pick,ol){var c=0;pick.forEach(function(r,k){c+=Math.abs(QBX+BASE[ol[k]]-r.sx)/SX});
reachable.forEach(function(r){if(pick.indexOf(r)<0)c+=/^DL\d$/.test(r.id)?40:6});return c}
(function pickR(from,pick){
if(pick.length===n){(function pickO(of,ol){
if(ol.length===n){var c=cost(pick,ol);if(c<bestCost){bestCost=c;best={pick:pick.slice(),ol:ol.slice()}}return}
for(var o=of;o<5;o++){ol.push(o);pickO(o+1,ol);ol.pop()}
})(0,[]);return}
for(var i=from;i<reachable.length;i++){pick.push(reachable[i]);pickR(i+1,pick);pick.pop()}
})(0,[]);
if(best)best.pick.forEach(function(r,k){who[best.ol[k]]=r.id;if(!/^DL\d$/.test(r.id))blocked[r.id]={ol:best.ol[k]}});
var spares=[0,1,2,3,4].filter(function(i){return !who[i]});
// A back who stays in takes the nearest blitzer the line left.
var back=st.play.r.map(function(r,i){return{r:r,i:i}}).filter(function(o){return o.r.c==='BLOCK'})[0];
var left=blitz.filter(function(b){return !blocked[b.id]}).sort(function(a,b){return Math.hypot(a.sx-QBX,a.sy-QBY)-Math.hypot(b.sx-QBX,b.sy-QBY)});
if(back&&left.length)blocked[left[0].id]={rb:back.i};
// Spares with nobody to block help (double) the nearest rushing lineman.
var doubles={};spares.forEach(function(i){if(!dl.length)return;var near=dl.reduce(function(a,b){return Math.abs(a.sx-(QBX+BASE[i]))<Math.abs(b.sx-(QBX+BASE[i]))?a:b});doubles[i]=near.id});
var free=blitz.some(function(b){return !blocked[b.id]});
// Stunt: the tackle and guard on that side trade their men once the twist declares.
var swap=null;if(st.stunt<0)swap={a:0,b:1};else if(st.stunt>0)swap={a:4,b:3};
return{who:who,blocked:blocked,doubles:doubles,free:free,swap:swap,blitzers:blitz.length};
}
function defPos(S,id){var d=S.defs.filter(function(o){return o.id===id})[0];return d?{x:d.x,y:d.y}:null}
window.qbOLPos=function(i,el){
var S=st._def,p=basePos(i,el);if(!S||!S.prot)return p;
var P=S.prot,t=el/1000,id=P.who[i];
if(P.swap&&t>.25&&(i===P.swap.a||i===P.swap.b)){var other=i===P.swap.a?P.swap.b:P.swap.a;if(P.who[other]&&/^DL/.test(P.who[other])&&/^DL/.test(id||''))id=P.who[other]}
var r=id&&defPos(S,id);
if(r&&!/^DL/.test(id)){var w=cl1((t-.3)/.4);p.x+=(r.x-p.x)*.6*w;p.y+=(Math.min(p.y,r.y+1*PX)-p.y)*.5*w;return p}
if(r){p.x+=Math.max(-SX,Math.min(SX,(r.x-p.x)*.35));return p}
var dbl=P.doubles[i]&&defPos(S,P.doubles[i]);
if(dbl)p.x+=Math.max(-1.2*SX,Math.min(1.2*SX,(dbl.x-p.x)*.45))*cl1(t/.6);
return p;
};
// Picked-up blitzers stop at their blocker (the defense engine holds them there); free ones keep coming.
var drawDefense=window.drawDefense;
function protect(S){
if(S.prot)return;
S.prot=plan(S);
if(!S.prot.free&&S.prot.blitzers&&st._pressFor!==st.play){st.press+=400;st._pressFor=st.play}
}
window.drawDefense=function(el,p){
var S=st._def;
if(S&&S.play===st.play&&S.cvg===st.cvg&&el>=S.last){
protect(S);
var hold={};
Object.keys(S.prot.blocked).forEach(function(id){var b=S.prot.blocked[id],at;
if(b.ol!==undefined)at=window.qbOLPos(b.ol,el);else{var rr=rpos(b.rb,p);at={x:rr.x,y:rr.y}}
hold[id]={x:at.x,y:at.y-1.2*PX}});
S.hold=hold;
}
drawDefense(el,p);
if(st._def)protect(st._def);
};
})();
