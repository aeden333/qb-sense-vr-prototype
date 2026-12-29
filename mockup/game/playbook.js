/* QB Sense VR — shared playbook engine. */
var DEFAULT_PLAYS = [
{name:'Four Verticals',r:[{n:'Seam',x:70,y:0,p:[[0,-150]],c:'D'},{n:'Seam',x:170,y:0,p:[[0,-150]],c:'D'},{n:'Seam',x:470,y:0,p:[[0,-150]],c:'D'},{n:'Seam',x:570,y:0,p:[[0,-150]],c:'D'}]},
{name:'Mesh',r:[{n:'Drag',x:70,y:0,p:[[0,-7.5],[450,-7.5]],c:'Q'},{n:'Drag',x:570,y:0,p:[[0,-7.5],[-450,-7.5]],c:'Q'},{n:'Corner',x:470,y:0,p:[[0,-170],[60,-250]],c:'D'},{n:'Sit',x:250,y:0,p:[[0,-100],[0,-90]],c:'M'}]},
{name:'Levels',r:[{n:'Dig',x:440,y:0,p:[[0,-120],[-110,-120]],c:'M'},{n:'Shallow In',x:370,y:0,p:[[0,-7.5],[-100,-7.5]],c:'Q'},{n:'Go',x:570,y:0,p:[[0,-250]],c:'D'},{n:'Out',x:70,y:0,p:[[0,-80],[-50,-80]],c:'Q',oob:true}]},
{name:'Five Verticals',r:[{n:'Seam',x:70,y:0,p:[[0,-150]],c:'D'},{n:'Seam',x:170,y:0,p:[[0,-150]],c:'D'},{n:'Go',x:570,y:0,p:[[0,-250]],c:'D'},{n:'Go',x:470,y:0,p:[[0,-250]],c:'D'},{n:'Post',x:250,y:0,p:[[0,-170],[-110,-250]],c:'D'}]},
{name:'Flood',r:[{n:'Clear',x:570,y:0,p:[[0,-250]],c:'D'},{n:'Sail',x:470,y:0,p:[[0,-120],[50,-140]],c:'M'},{n:'Flat',x:390,y:0,p:[[40,-30],[90,-40]],c:'Q'},{n:'Slant',x:70,y:0,p:[[0,-25],[60,-80]],c:'Q'},{n:'Checkdown',x:250,y:30,p:[[-60,-30]],c:'Q'}]}
];
/* Shared stored/drill coordinates: negative depth, five pixels per yard. */
/* Route points are stored at five pixels a yard both ways, but the 640-pixel field is about twelve pixels a
   yard across (sideline to sideline is 53 yards). Sideways breaks are drawn at that scale so an out, a corner
   or a wheel looks as wide as it really is; the stored points (and the 3D drills) are unchanged. */
var ROUTE_SIDE_SCALE=2.4;
function sideX(x,dx){return Math.max(8,Math.min(632,Number(x)+Number(dx)*ROUTE_SIDE_SCALE))}
/* How many yards behind the line a player with the stored depth "y" is: five pixels a yard while he is a receiver (on the
   line or up to three yards off it), and from 30 on the backfield, four to seven yards deep. The builder, the 2D drives
   and the 3D drills all go by this, and a route counts from there. */
function yardsBehind(y){y=Math.abs(Number(y)||0);return y<30?y/5:Math.max(4,Math.min(7,y/9))}
function isShallowRoute(route){return route&&route.assignment!=='block'&&/\b(shallow|drag)\b/i.test(String(route.n||''))}
/* The stored depth of a route that stays a yard and a half past the line, for a player who starts at "y". */
function shallowDepth(y,pixelsPerYard){y=Math.abs(Number(y)||0);return -(y<30?y:Math.round(yardsBehind(y)*pixelsPerYard*10)/10)-1.5*pixelsPerYard}
function shallowRouteDepth(route,pixelsPerYard){if(!isShallowRoute(route)||!Array.isArray(route.p))return route;var depth=shallowDepth(route.y,pixelsPerYard);route.p=route.p.map(function(p){return [p[0],depth]});return route}
/* The player's own plays in the 2D drives, at five pixels a yard. A route counts from the line as it was drawn. A man off the
   line is shown clear of the one in front of him, so both can be seen. Whoever stays in to block is no target, so he is not
   among the numbered receivers: he is drawn in grey. */
function ownSpot(route,los){var y=Math.abs(Number(route.y)||0);return [Number(route.x),los+(y<30?Math.min(28,y*2):y)]}
function blockersOf(play,los){return play&&play.own&&Array.isArray(play.blockers)?play.blockers.map(function(r){return ownSpot(r,los).concat(Math.abs(Number(r.y)||0)>=30)}):[]}
function drawBlockers(g,list){list.forEach(function(at){g.fillStyle='#94A3B8';g.beginPath();g.arc(at[0],at[1],15,0,7);g.fill();g.fillStyle='#0A1628';g.font='bold 12px sans-serif';g.textAlign='center';g.fillText(at[2]?'RB':'B',at[0],at[1]+4)})}
/* A "swing/flat/wheel left or right" route goes that way on the field. Plays saved before this was fixed
   could have it mirrored (a back behind the quarterback swinging the wrong way); this turns them around.
   Only the exact paths the Playbook menu made are repaired: a path drawn by hand always runs as drawn. */
var MENU_SHAPES={swing:[[85,-20]],flat:[[70,-25]],wheel:[[55,-20],[75,-180]]};
function routeWay(route){if(!route||!Array.isArray(route.p)||!route.p.length)return route;var m=/\b(swing|flat|wheel)[- ](left|right)\b/i.exec(String(route.n||''));if(!m)return route;var shape=MENU_SHAPES[m[1].toLowerCase()],want=m[2].toLowerCase()==='right'?1:-1,p=route.p,s=Math.sign(Number(p[0]&&p[0][0]));var menuMade=p.length===shape.length&&p.every(function(pt,k){return Array.isArray(pt)&&Math.abs(Number(pt[0]))===shape[k][0]&&Number(pt[1])===shape[k][1]&&Math.sign(Number(pt[0]))===s});if(menuMade&&s!==want)route.p=p.map(function(pt){return [-pt[0],pt[1]]});return route}
/* The wheel: out wide toward the sideline (about 20 yards from the ball), then up
   it. "way" is 1 for right, -1 for left. Wheels saved from the old, narrower menu shape are widened too. */
function wheelPath(way){return [[15*way,-5],[50*way,-20],[80*way,-45],[100*way,-180]]}
function swingPath(way){return [[25*way,-2],[50*way,-10]]}
/* Wheels and swings saved from older menu shapes (a wheel that turned up at the hash, a briefly wider one,
   and a 17-yard-wide swing) are redrawn with the current shapes, keeping their direction. */
var OLD_WIDTHS={wheel:[[[55,-20],[75,-180]],[[50,-5],[130,-20],[190,-45],[205,-180]]],swing:[[[85,-20]]]};
function wheelWide(route){if(!route||!Array.isArray(route.p)||!route.p.length)return route;var m=/\b(wheel|swing)\b/i.exec(String(route.n||''));if(!m)return route;var kind=m[1].toLowerCase(),s=Math.sign(Number(route.p[0]&&route.p[0][0]));if(!s)return route;var hit=OLD_WIDTHS[kind].some(function(old){return old.length===route.p.length&&old.every(function(q,k){var pt=route.p[k];return Array.isArray(pt)&&Number(pt[0])===q[0]*s&&Number(pt[1])===q[1]})});if(hit)route.p=kind==='wheel'?wheelPath(s):swingPath(s);return route}
/* Route menu presets in yards ([in, depth] from the receiver; "in" is toward the middle), the same shapes as
   the 3D drills, so a play drawn from the menu has realistic depths. Shallow and drag stay at 1.5 yards. */
var PRESET_YARDS={slant:[[0,2.5],[10,12]],out:[[0,10],[-9,9.6]],comeback:[[0,13],[-2.5,10.5]],curl:[[0,12],[1.5,10.5]],dig:[[0,12],[24,12.5]],post:[[0,12],[6,18],[12,35]],corner:[[0,11],[-6,17],[-9,24]],seam:[[0.5,6],[1,40]],go:[[-0.5,6],[-1,40]],fade:[[-1.5,8],[-3,40]],sit:[[0,9],[0.5,8.5]],hitch:[[-0.6,6],[-0.6,5]],stick:[[0,5.5],[1,5]],sail:[[0,10],[-6,16],[-10,19]],cross:[[0,4],[6,9],[20,14],[35,15]],bender:[[0.5,6],[1,13],[4,18],[8,35]],'deep-cross':[[0,5],[3,10],[12,16],[26,18.5],[42,19.5]],shallow:[[1,1.5],[30,1.5]],drag:[[1,1.5],[35,1.5]]};
function presetPath(name,inward){var y=PRESET_YARDS[name];return y?y.map(function(pt){return [pt[0]*5*inward,-pt[1]*5]}):null}
/* Plays saved from the menu before the presets were fixed have depths about twice too deep (a 24-yard dig).
   Only those exact old menu paths are redrawn with the new presets; hand-drawn paths are left as drawn. */
var OLD_PRESETS={slant:[[0,-30],[70,-90]],out:[[0,-70],[-70,-70]],comeback:[[0,-170],[-40,-210],[-110,-140]],curl:[[0,-110],[-50,-80]],dig:[[0,-120],[140,-120]],post:[[0,-170],[120,-250]],corner:[[0,-170],[-70,-250]],seam:[[0,-220]],sit:[[0,-95],[0,-85]]};
function presetDepth(route){if(!route||!Array.isArray(route.p))return route;var name=String(route.n||'').toLowerCase(),old=OLD_PRESETS[name];if(!old||route.p.length!==old.length)return route;var same=route.p.every(function(pt,k){return Array.isArray(pt)&&Math.abs(Number(pt[0]))===Math.abs(old[k][0])&&Number(pt[1])===old[k][1]});if(same)route.p=presetPath(name,Number(route.x)<320?1:-1);return route}
/* Stored depth "y" is positive behind the line. Plays saved with the back set to Behind QB or QB left/right
   before this was fixed stored it negative (in front of the line); this puts those backs back behind it. */
function behindLine(route){if(route&&Number(route.y)<0)route.y=-Number(route.y);return route}
function shallowPlaybook(data){if(data&&Array.isArray(data.plays))data.plays.forEach(function(play){if(Array.isArray(play.r))play.r.forEach(function(route){routeWay(route);wheelWide(route);behindLine(route);presetDepth(route);shallowRouteDepth(route,5)})});return data}
function getTeamPlaybook(){try{var raw=localStorage.getItem('qbsense_team_playbook');if(!raw)return null;var data=JSON.parse(raw);if(!data||!Array.isArray(data.plays)||!data.plays.length)return null;return shallowPlaybook(data)}catch(e){return null}}
function saveTeamPlaybook(data){localStorage.setItem('qbsense_team_playbook',JSON.stringify(shallowPlaybook(data)))}
function clearTeamPlaybook(){localStorage.removeItem('qbsense_team_playbook')}
function isTeamPlaybookActive(){return localStorage.getItem('qbsense_team_playbook_active')==='true'}
function setTeamPlaybookActive(active){localStorage.setItem('qbsense_team_playbook_active',active?'true':'false')}
function getPlay(concept){var team=getTeamPlaybook();if(team&&isTeamPlaybookActive()){var match=team.plays.filter(function(p){return !concept||String(p.concept||p.name||'').toLowerCase().indexOf(String(concept).toLowerCase())>=0});if(match.length)return match[Math.floor(Math.random()*match.length)]}var pool=DEFAULT_PLAYS;if(concept){var fallback=pool.filter(function(p){return String(p.name).toLowerCase().indexOf(String(concept).toLowerCase())>=0});if(fallback.length)pool=fallback}return pool[Math.floor(Math.random()*pool.length)]}
/* The ball of an own play lies where it was drawn, on a hash or in the middle. */
function ballOf(play){var x=play&&play.own&&play.ballPlacement?Number(play.ballPlacement.x):320;return x>=60&&x<=580?x:320}
/* Shallow depth applies to every built-in play, whatever the source; own plays run as drawn (getTeamPlaybook has seen to theirs). */
document.addEventListener('DOMContentLoaded',function(){
if(!document.getElementById('playbookSource')||typeof window.nextPlay!=='function'||!window.st)return;
var original=window.nextPlay;
window.nextPlay=function(){var result=original.apply(this,arguments);var play=window.st.play;/* 7v7 and 5v5 plays on the 2D field have been played out already, at their own depths. */if(!play||play.own||!Array.isArray(play.r)||(window.QBFlag&&QBFlag.on&&!(typeof threeD!=='undefined'&&threeD)))return result;var auto=document.getElementById('playbookSource').value==='auto';play.r.forEach(function(route){if(!Array.isArray(route.p))return;if(isShallowRoute(route)){shallowRouteDepth(route,window.PX||5);return}if(!auto)return;var name=String(route.n).toLowerCase();if(name==='out'){var depth=-10*window.PX-route.y;route.p=route.p.map(function(p){return [p[0],depth]});return}if(name!=='slant')return;var inward=route.x<320?1:-1;route.p=route.p.map(function(p){return [Math.abs(p[0])*inward,p[1]]})});return result};
});
/* The 11v11 editor of the Playbook page. The field, the small pictures and Undo come from play-draw.js. The play itself
   is kept in the menus of "Exact spots and yards" (spot, route and read of every player) and in the lists below, so AI
   convert, Edit and the menus all work on one and the same play.
   Depth in the editor is negative behind the line; saving flips it. A route is relative to its player, at five pixels a
   yard both ways, as it is stored and as the drills read it. */
document.addEventListener('DOMContentLoaded',function(){
var canvas=document.getElementById('playPreview'),Draw=window.QBDraw;if(!canvas||!Draw||typeof window.routeData!=='function')return;
var $=function(id){return document.getElementById(id)};
/* Of every player: his own path (null: the one from the menu), a name of his own for it, his place in the read, and what
   the menus cannot show of a loaded play. */
var paths=[null,null,null,null,null],labels=['','','','',''],reads=[0,1,2,3,4],kept=[null,null,null,null,null];
var editing=-1,opened='',chosen=0,mode='draw',ballYard=50,stroke=null,held=null,moved=false,tapped=[],tap=0,told='',undo;
/* The built-in play it was started from, whether it is still as built, and the side its main routes go to. */
var begun=null,asBuilt=false,strongRight=true;
var originalRouteData=window.routeData;
window.routeData=function(side,route,custom){var r=originalRouteData(side,route==='block'?'slant':route,custom);if(route==='block'){r.n='Block';r.p=[];r.c='B';r.assignment='block';r.eligibleTarget=false}else shallowRouteDepth(r,5);return r};
var originalNormalizeRoute=window.normalizeRoute;
if(typeof originalNormalizeRoute==='function')window.normalizeRoute=function(value){return String(value||'').trim().toLowerCase()==='block'?'block':originalNormalizeRoute(value)};
/* The route menus also have "Block", and a dash for a player who has no route yet. */
function addBlockOptions(){$('routeRows').querySelectorAll('select[id^="route"]').forEach(function(s){if(s.querySelector('option[value="block"]'))return;var now=s.value;[['block','Block'],['','–']].forEach(function(p){var o=document.createElement('option');o.value=p[0];o.textContent=p[1];s.appendChild(o)});s.value=now})}
function count(){return Number($('receiverCount').value)}
function each(f){for(var i=0,n=count(),all=[];i<n;i++)all.push(f(i));return all}
/* Read order: reads[i] is the player's place (0 = first read). The drills read a saved play's receivers in the
   order they are stored, so saving sorts them by it. */
var READ_NAMES=['Read 1','Read 2','Read 3','Read 4','Read 5'];
function addReads(){var n=count();tidyReads(n);$('routeRows').querySelectorAll('.route-row').forEach(function(row,i){var s=$('read'+i);if(!s){s=document.createElement('select');s.id='read'+i;s.className='read-pick';row.appendChild(s)}if(s.options.length!==n)s.innerHTML=READ_NAMES.slice(0,n).map(function(t,k){return '<option value="'+k+'">'+t+'</option>'}).join('');s.setAttribute('aria-label',(i===4?'RB 5':'WR '+(i+1))+' read');s.value=String(reads[i]);s.disabled=blocking(i);row.querySelector('b').style.background=blocking(i)?Draw.BLOCK:Draw.COLOUR[i]})}
function tidyReads(n){var order=[0,1,2,3,4].sort(function(a,b){return (a<n?0:1)-(b<n?0:1)||reads[a]-reads[b]||a-b});order.forEach(function(i,k){reads[i]=k})}
function setRead(i,to){var n=count();for(var j=0;j<n;j++)if(reads[j]===to)reads[j]=reads[i];reads[i]=to}
function readNumber(i){var n=count(),k=1;for(var j=0;j<n;j++)if(!blocking(j)&&reads[j]<reads[i])k++;return k}
function inOrder(){return each(function(i){return i}).sort(function(a,b){return blocking(a)-blocking(b)||reads[a]-reads[b]})}
var originalBuildRows=window.buildRows;
if(typeof originalBuildRows==='function')window.buildRows=function(){var result=originalBuildRows.apply(this,arguments);addBlockOptions();addReads();return result};

/* ---- The exact part, folded away: ball placement, and the chosen player's route in yards */
var placement=document.createElement('section');
placement.innerHTML='<h3>Ball placement</h3><label for="playbookHash">Across the field</label><select id="playbookHash"><option value="left">Left hash</option><option value="middle" selected>Middle of the field</option><option value="right">Right hash</option></select><label for="playbookSpot">Field position</label><select id="playbookSpot"><option value="redzone">Red zone — opponent 20</option><option value="midfield" selected>Midfield — 50-yard line</option><option value="backedup">Backed up — own 10</option><option value="custom">Custom yard line</option></select><label for="playbookHalf">Exact placement</label><select id="playbookHalf"><option value="own" selected>Own</option><option value="opp">Opponent</option></select><input id="playbookYard" aria-label="Yard line" type="number" min="1" max="50" step="1" value="50"><p id="playbookPlacementNote" role="status"></p><h3>Offensive line</h3><p>Fixed alignment: modeled body width 1.2 yards plus a 1-yard body gap gives 2.2 yards center-to-center. Guards are 2.2 yards and tackles 4.4 yards from the center. '+(window.qbApp?'This is a chosen alignment, not a universal NFL standard.':'This is a chosen prototype alignment, not a universal NFL standard.')+' Enlarged lineman icons and their displayed spacing are schematic, not to field scale. LT, LG, C, RG, RT follow the ball and line of scrimmage. Linemen are not passing targets; no blocking simulation.</p>';
$('pbPlacement').appendChild(placement);
var panel=document.createElement('section');
panel.innerHTML='<div id="routeEditorPoints"></div><div class="row"><button type="button" class="btn ghost" id="routeEditorUndo">Remove last point</button></div><div class="two" style="margin-top:12px"><div><label for="routeEditorDepth">Depth scale (%)</label><input id="routeEditorDepth" type="number" min="1" max="500" value="100"></div><div><label for="routeEditorWidth">Width scale (%)</label><input id="routeEditorWidth" type="number" min="1" max="500" value="100"></div></div><button type="button" class="btn ghost" id="routeEditorScale" style="margin-top:10px">Apply scale</button><p class="hint" id="routeEditorStatus" role="status"></p>';
$('pbYards').appendChild(panel);
function offensiveLine(){return {splitYards:2.2,bodyWidthYards:1.2,gapYards:1,offsetsYards:[-4.4,-2.2,0,2.2,4.4],schematic:true}}
function ball(){return ballYard}
function qbX(){return $('playbookHash').value==='left'?190:$('playbookHash').value==='right'?450:320}
function syncBall(){var b=ball();$('playbookHalf').value=b<=50?'own':'opp';$('playbookYard').value=b<=50?b:100-b;$('playbookSpot').value=b===80?'redzone':b===50?'midfield':b===10?'backedup':'custom'}
function place(b){if(!Number.isFinite(b))return;ballYard=Math.max(1,Math.min(99,Math.round(b)));syncBall();render()}

/* ---- The players and their routes */
function blocking(i){return Boolean($('route'+i)&&$('route'+i).value==='block')}
function base(i){return window.routeData($('side'+i).value,$('route'+i).value,window.customPositions[i])}
function points(i){if(blocking(i))return [];var r=base(i),p=paths[i]===null?r.p:paths[i];if(labels[i].trim())r.n=labels[i].trim();return isShallowRoute(r)?p.map(function(pt){return [pt[0],shallowDepth(r.y,5)]}):p}
function edit(i){if(paths[i]===null)paths[i]=points(i).map(function(p){return p.slice()});return paths[i]}
function menuName(i){var s=$('route'+i);return s.selectedOptions[0]?s.selectedOptions[0].text:''}
function nameOf(i){return blocking(i)?'Block':!points(i).length?'':labels[i].trim()||menuName(i)}
function setPlace(i,x,y){window.customPositions[i]={x:x,y:y};$('side'+i).value='custom'}
function isBack(i){return Math.abs(base(i).y)>=30}
/* What his circle says: his number in the read, or what he is when he stays in to block. */
function badge(i){return !blocking(i)?String(readNumber(i)):isBack(i)?'RB':'B'}

/* ---- The field: 640 wide (12 pixels a yard), 16 pixels a yard deep, the line 31 yards from the top.
   "behind" gives the yards behind the line of a stored depth, "depthOf" the stored depth of so many yards. */
var HIGH=640,LINE=496,DEEP=16,behind=yardsBehind;
function depthOf(yards){return yards===4?30:tenth(yards*(yards<4?5:9))}
function tenth(n){return Math.round(n*10)/10}
function spot(i){var r=base(i);return [r.x,LINE+behind(r.y)*DEEP]}
function onField(r,pt){return [sideX(r.x,pt[0]),LINE+(behind(r.y)+pt[1]/5)*DEEP]}
function routeOnField(i){var r=base(i);return [spot(i)].concat(points(i).map(function(pt){return onField(r,pt)}))}
function yards(p){return [(Math.max(8,Math.min(632,p[0]))-320)/12,Math.max(-8,Math.min(31,(LINE-p[1])/DEEP))]}
/* A point of a route in whole yards: across from the player, deep from the line. */
function whole(r,q){var x=(r.x-320)/12;return [Math.max(-26,Math.min(26,x+Math.round(q[0]-x))),Math.round(q[1])]}
function toRoute(r,q){return [Math.round((q[0]*12+320-r.x)/ROUTE_SIDE_SCALE*2)/2,Math.round(-(q[1]+behind(r.y))*10)/2]}
function inYards(i){var r=base(i),s=[(r.x-320)/12,-behind(r.y)];return {at:s,path:points(i).map(function(pt){return [(sideX(r.x,pt[0])-320)/12,-behind(r.y)-pt[1]/5]})}}
function render(){
 var d=Draw.pen(canvas,HIGH),g=d.g,u=d.u,x=qbX(),wait=empty();
 Draw.grass(g,u,{high:HIGH,line:LINE,deep:DEEP,left:3,right:637,hashes:[190,450],goal:100-ballYard});
 g.fillStyle='#64748B';for(var k=-2;k<=2;k++)g.fillRect(x+k*22-8,LINE+3,16,14);
 g.fillStyle='#9A5B2C';g.beginPath();g.ellipse(x,LINE,7*u,4.2*u,0,0,7);g.fill();g.lineWidth=u;g.strokeStyle='#fff';g.stroke();
 var order=each(function(i){return i}).filter(function(i){return i!==chosen});if(chosen<count())order.push(chosen);
 order.forEach(function(i){if(stroke&&stroke.i===i)return;var s=spot(i);
  if(blocking(i)){g.strokeStyle=Draw.BLOCK;g.lineWidth=3*u;g.beginPath();g.moveTo(s[0],s[1]);g.lineTo(s[0],s[1]-22*u);g.moveTo(s[0]-7*u,s[1]-22*u);g.lineTo(s[0]+7*u,s[1]-22*u);g.stroke()}
  else Draw.route(g,u,routeOnField(i),Draw.COLOUR[i],i===chosen&&mode!=='read',i===chosen&&mode==='draw')});
 Draw.other(g,u,[x,LINE+5*DEEP],11,'#F59E0B','QB','#0A1628');
 if(stroke)Draw.live(g,u,stroke.line,Draw.COLOUR[stroke.i],Math.max(0,Math.round((LINE-stroke.line[stroke.line.length-1][1])/DEEP)));
 else if(wait){var s=spot(chosen),way=s[0]<320?1:-1;Draw.hint(g,u,[s,[s[0],LINE-12*DEEP],[s[0]+way*9*12,LINE-12*DEEP]],pulse)}
 order.forEach(function(i){var reading=mode==='read';g.globalAlpha=reading&&tapped.indexOf(i)<0?.55:1;Draw.man(g,u,spot(i),blocking(i)?Draw.BLOCK:Draw.COLOUR[i],badge(i),reading?tapped.indexOf(i)>=0:i===chosen);g.globalAlpha=1});
 $('playbookPlacementNote').textContent='Ball / LOS: '+(ballYard===50?'50-yard line':ballYard<50?'own '+ballYard:'opponent '+(100-ballYard))+' — '+$('playbookHash').selectedOptions[0].text+'. Formation and route distances follow the LOS. Placement is saved as metadata; Game Situations drive setup is unchanged.';
}
window.drawPreview=render;
/* The picture of a stored play in My plays: the same field, cut at 21 yards. */
window.pbThumb=function(box,play){
 var g=box.getContext('2d'),z=box.width/640,top=160,u=1.15,hash=play.ballPlacement&&Number(play.ballPlacement.x)||320,yard=play.ballPlacement&&Number(play.ballPlacement.yardLine)||50;
 g.setTransform(z,0,0,z,0,-top*z);g.lineJoin=g.lineCap='round';
 Draw.grass(g,u,{high:HIGH,line:LINE,deep:DEEP,left:3,right:637,hashes:[],goal:100-yard,plain:true});
 g.fillStyle='#64748B';for(var k=-2;k<=2;k++)g.fillRect(hash+k*22-8,LINE+3,16,14);
 Draw.other(g,u,[hash,LINE+5*DEEP],11,'#F59E0B');
 var seat=(play.r||[]).concat(play.blockers||[]).sort(function(a,b){return (Number(a.playerIndex)-Number(b.playerIndex))||((Number(a.y)||0)>=30)-((Number(b.y)||0)>=30)||a.x-b.x});
 (play.blockers||[]).concat((play.r||[]).slice().reverse()).forEach(function(r){
  var block=r.assignment==='block',at=[Number(r.x),LINE+behind(r.y)*DEEP],colour=block?Draw.BLOCK:Draw.COLOUR[seat.indexOf(r)%5];
  if(!block&&Array.isArray(r.p))Draw.route(g,u,Draw.clip([at].concat(r.p.map(function(pt){return onField(r,[Number(pt[0])||0,Number(pt[1])||0])})),top+12),colour);
  Draw.man(g,u,at,colour,!block?String(play.r.indexOf(r)+1):Math.abs(Number(r.y))>=30?'RB':'B')});
};
/* An empty play shows how it works: a fingertip pulls a route out of the first player, until somebody draws. */
var pulse=1,beat=0;
function empty(){return mode==='draw'&&!stroke&&each(function(i){return !blocking(i)&&points(i).length>0}).indexOf(true)<0}
function show(){
 clearInterval(beat);
 if(!empty()||(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)){pulse=1;return}
 var from=Date.now();
 beat=setInterval(function(){if(!canvas.offsetParent){from=Date.now();return}if(!empty()||Date.now()-from>16000){clearInterval(beat);pulse=1;render();return}pulse=((Date.now()-from)%2700)/2700;render()},40);
}

/* ---- What the player can do */
/* A drawn route gets the name of the route it is, or "Route". Its old name would be wrong now: the drills stop a
   receiver on a hitch and run a drag at a yard and a half. */
var KEY={'In':'dig','Whip':'stick','Sluggo':'go','Out and Up':'go','Post-Corner':'corner','Corner-Post':'post','Checkdown':'sit','Angle':'slant'};
function setName(i,name){var s=$('route'+i),key=name.toLowerCase().replace(/ /g,'-'),has=Boolean(name&&s.querySelector('option[value="'+key+'"]'));s.value=has?key:KEY[name]||'slant';labels[i]=has?'':name||'Route'}
function whichRoute(i,path){var r=base(i),x=(r.x-320)/12;return Draw.name(path,{x:x,d:-behind(r.y),back:isBack(i),style:'11v11',wide:!each(function(j){var o=base(j).x-320;return j!==i&&!isBack(j)&&o*x>0&&Math.abs(o)>Math.abs(x)*12+1}).some(Boolean)})}
function keepOwn(i,path){var top=Math.max.apply(null,path.map(function(q){return q[1]}));kept[i]={c:labels[i]?(top>15?'D':top>8?'M':'Q'):''};
 /* Shapes that an old version of the menu made are "repaired" when a play is saved. This one was drawn, so it stays. */
 var was=JSON.stringify(paths[i]),r={n:nameOf(i),x:base(i).x,p:JSON.parse(was)};if(r.p)[routeWay,wheelWide,presetDepth].forEach(function(f){f(r)});if(JSON.stringify(r.p)!==was)paths[i][0][1]-=.5}
function drawn(i,line,size){
 var path=Draw.clean(line,size,yards,1);if(!path){refresh();return}
 if(blocking(i))$('route'+i).value='slant';
 var r=base(i);path=path.map(function(q){return [Math.max(-26,Math.min(26,q[0])),q[1]]});paths[i]=path.map(function(q){return toRoute(r,q)});
 setName(i,whichRoute(i,path));keepOwn(i,path);asBuilt=false;
 told=says(i);changed();
}
/* As it will be run: in 11v11 a drag or a shallow is always at a yard and a half. */
function says(i){return Draw.says(nameOf(i),inYards(i).path)}
/* A dot of the chosen route. A name somebody typed stays; the name of a route follows its new shape. It always starts
   from the route as it was when the finger came down, so nothing adds up on the way. */
function pull(k,p){
 var i=chosen;if(!held)held=JSON.stringify({own:points(i),path:inYards(i).path,label:labels[i],route:$('route'+i).value});
 var was=JSON.parse(held),q=whole(base(i),yards(p));if(!was.own[k])return;
 labels[i]=was.label;$('route'+i).value=was.route;paths[i]=was.own;paths[i][k]=toRoute(base(i),q);was.path[k]=q;
 rename(i,was.path);keepOwn(i,was.path);asBuilt=false;told=says(i);render();
}
/* The new name of a route that changed its shape. When it is no clear route any more, the old name stays, unless the
   drills would stop him or keep him low because of it. */
function rename(i,path){
 var was=labels[i].trim(),name;if(was&&was!=='Route'&&!KEY[was])return;
 name=whichRoute(i,path);if(name)setName(i,name);else if(isShallowRoute({n:nameOf(i)})||/hitch|curl|sit|stick|whip|comeback|check/i.test(nameOf(i)))setName(i,'');
}
/* A player goes where he is pulled, in half yards: on the line, one to three yards off it (a bunch, a stack), or into the
   backfield, four to seven yards deep. Close to straight behind a teammate or the ball he stands exactly behind it. */
function moveMan(i,p){
 var d=Math.round(Math.max(0,Math.min(7,(p[1]-LINE)/DEEP))*2)/2,x=Math.max(20,Math.min(620,p[0]));
 d=d<1?(p[1]-LINE)/DEEP<.6?0:1:d===3.5?p[1]-LINE<3.5*DEEP?3:4:d;
 var same=each(function(j){return j===i?null:base(j).x}).concat(320).filter(function(v){return v!==null&&Math.abs(v-x)<7}).sort(function(a,b){return Math.abs(a-x)-Math.abs(b-x)});
 setPlace(i,same.length?same[0]:Math.round(x),d?-depthOf(d):0);$('formation').value='custom';moved=true;render()}
/* Let go on top of a teammate, the quarterback or the line, he takes the nearest free spot. The quarterback's place is kept
   free on the hash and in the middle too: 3D and Red-Zone Decisions have the ball there, whatever the play says. */
function settle(i){
 var r=base(i),qb=[320,qbX()].map(function(x){return (x-320)/12}),men=each(function(j){return j===i?null:[(base(j).x-320)/12,-behind(base(j).y)]}).filter(Boolean);
 var q=Draw.free([(r.x-320)/12,-behind(r.y)],men.concat(qb.map(function(x){return [x,-5]})),2,function(q){
  var d=-q[1];return Math.abs(q[0])<=25&&(d===0||d>=1&&d<=3||d>=4&&d<=7)&&qb.every(function(x){var side=Math.abs(q[0]-x);return side>=5.2||d>=2&&(side>=1.5||d>=7)})});
 setPlace(i,Math.round(q[0]*12+320),q[1]?-depthOf(-q[1]):0);
}
function turned(name){return name.replace(/left|right/gi,function(w){var o=w.toLowerCase()==='left'?'right':'left';return w[0]===w[0].toUpperCase()?o[0].toUpperCase()+o.slice(1):o})}
/* His route the other way. */
function turnRoute(i){
 if(blocking(i)||!points(i).length)return;
 var s=$('route'+i),was=labels[i].trim(),menu=s.value;
 if(turned(menu)!==menu){if(paths[i])paths[i]=paths[i].map(function(pt){return [-pt[0],pt[1]]});s.value=turned(menu)}
 else{paths[i]=edit(i).map(function(pt){return [-pt[0],pt[1]]});var path=inYards(i).path;rename(i,path);keepOwn(i,path)}
 if(was)labels[i]=turned(labels[i]);asBuilt=false;told='';changed();
}
/* Puts a player somewhere else with his route. On the other side of the ball the route is turned around. */
function goTo(i,x,y){
 var r=base(i),turn=(r.x<320)!==(x<320),own=paths[i],up=(behind(r.y)-behind(y))*5;
 if(own)paths[i]=own.map(function(pt){var dx=turn?-pt[0]:pt[0];return [Math.max((8-x)/ROUTE_SIDE_SCALE,Math.min((632-x)/ROUTE_SIDE_SCALE,dx)),up?tenth(pt[1]+up):pt[1]]});
 if(turn){$('route'+i).value=turned($('route'+i).value);labels[i]=turned(labels[i])}
 setPlace(i,x,y);
}
/* The whole play to the other side. */
function flip(){
 each(function(i){var r=base(i),own=paths[i];if(own===null&&!blocking(i)&&r.x===320)own=r.p;if(own)paths[i]=own.map(function(pt){return [-pt[0],pt[1]]});$('route'+i).value=turned($('route'+i).value);labels[i]=turned(labels[i]);setPlace(i,640-r.x,r.y)});
 strongRight=!strongRight;$('formation').value=turned($('formation').value);told='';changed();
}

/* ---- Formations and built-in plays (route-layout.js) */
var MORE=[{name:'Two Backs',backs:2,wr4:[{x:90},{x:450},{x:550}]},{name:'2x2 Tight Left',wr4:[{x:190},{x:220},{x:450},{x:570}]},{name:'2x2 Tight Right',wr4:[{x:70},{x:190},{x:420},{x:450}]},{name:'Empty',back:false,wr4:[{x:70},{x:150,y:7},{x:230,y:7},{x:480,y:7},{x:570}]}];
function key(name){return name.toLowerCase().replace(/ /g,'-')}
function form(){var v=$('formation').value;return FORMATIONS.concat(MORE).filter(function(f){return key(f.name)===v})[0]||null}
/* The places on the line. With two backs the side with two receivers is the strong one; the other formations say it in their name. */
function places(f){return f.backs===2&&!strongRight?f.wr4.map(function(s){return {x:640-s.x,y:s.y}}):f.wr4}
/* The built-in plays as this formation and side show them. They are made once, because some of it is chance: a picture
   is exactly the play it loads. */
var shelf={key:'',plays:{}};
function builtIn(){
 var f=form()||FORMATIONS[0],k=f.name+strongRight;if(shelf.key===k)return shelf.plays;
 shelf={key:k,plays:{}};
 Object.keys(LAYOUT).forEach(function(name){
  for(var tries=0,p;tries<60;tries++){p=buildPlay({name:name,rb:[{n:'Checkdown',p:[[0,-20]],c:'Q'}]},{wr4:places(f)});var lead=p.r.filter(function(r){return r.role==='s1'})[0],back=p.r.filter(function(r){return r.role==='rb'})[0];if(f.back===false||(lead.x>320)===strongRight&&(back.x>320)!==strongRight)break}
  if(f.back===false)p.r=p.r.filter(function(r){return r.role!=='rb'});
  /* The second back stands on the other side of the quarterback and runs to the flat there. */
  if(f.backs===2)p.r.push({n:strongRight?'Flat Right':'Flat Left',x:640-back.x,y:back.y,p:[[strongRight?70:-70,-25]],c:'Q',role:'rb2'});
  shelf.plays[name]=p});
 return shelf.plays;
}
function loadBuiltIn(name){
 /* A name that is typed in belongs to the play that is being made; the name of a saved play stays with that one. */
 var look=$('formation').value,hash=$('playbookHash').value,yard=ballYard,typed=editing<0?$('playName').value:'';
 window.pbLoadPlay(builtIn()[name],-1);
 $('playName').value=typed;$('playConcept').value='';
 $('formation').value=look==='custom'?key(FORMATIONS[0].name):look;$('playbookHash').value=hash;ballYard=yard;syncBall();
 begun=name;asBuilt=true;chosen=inOrder()[0];
}
/* Another formation. A built-in play nobody has changed is built again for it (three receivers on one side get other
   routes). Otherwise everybody keeps his route, from left to right. */
function lineUp(){
 var f=form();told='';if(!f){changed();return}
 if(/Left|Right/.test(f.name)&&!/Tight/.test(f.name))strongRight=/Right/.test(f.name);
 if(begun&&asBuilt){loadBuiltIn(begun);changed();return}
 var men=each(function(i){return {i:i,x:base(i).x,back:isBack(i)}}).sort(function(a,b){return a.x-b.x}),slots=places(f).slice().sort(function(a,b){return a.x-b.x});
 /* Who stands in the backfield: whoever is there already, then the fifth player, then whoever is nearest to the ball. */
 var near=men.slice().sort(function(a,b){return b.back-a.back||(b.i===4)-(a.i===4)||Math.abs(a.x-320)-Math.abs(b.x-320)}),want=f.back===false?0:f.backs||(men.length>4||near[0].back?1:0);
 var backs=near.slice(0,want).sort(function(a,b){return a.x-b.x}),onLine=men.filter(function(m){return backs.indexOf(m)<0});
 while(slots.length>onLine.length)slots.splice(Math.floor(slots.length/2),1);
 var left=slots.filter(function(s){return s.x<320}).length;
 onLine.slice(0,slots.length).forEach(function(m,k){goTo(m.i,slots[k].x,-(slots[k].y||0))});
 if(want===2)backs.forEach(function(m,k){goTo(m.i,k?355:285,-30)});
 else if(want)goTo(backs[0].i,left*2===slots.length?(base(backs[0].i).x>320?355:285):left*2>slots.length?355:285,-30);
 changed();
}

/* ---- The pictures: built-in plays, the players in read order, and the routes of the chosen one */
var WIDE=['slant','hitch','out','dig','curl','comeback','post','corner','go','flat','drag','cross','seam','fade','stick','sit','sail','deep-cross','bender','wheel','block'],BACK=['block','Checkdown','flat','swing','Angle','wheel'];
function mini(p){
 /* The same colors as on the field: from left to right, the back last. */
 var seat=p.r.slice().sort(function(a,b){return ((a.y||0)>=30)-((b.y||0)>=30)||a.x-b.x});
 return p.r.map(function(r){var d0=-behind(r.y);return {at:[(r.x-320)/12,d0],path:r.p.map(function(pt){return [(sideX(r.x,pt[0])-320)/12,d0-pt[1]/5]}),colour:Draw.COLOUR[seat.indexOf(r)]}});
}
function concepts(){
 var plays=builtIn(),box=$('playConcepts');
 if(box.dataset.key!==shelf.key){box.dataset.key=shelf.key;var at=box.scrollLeft;
  box.innerHTML=Draw.BLANK+Object.keys(plays).map(function(n){return '<button type="button" class="tile play" data-start="'+n+'">'+Draw.card(mini(plays[n]),53.4)+'<span>'+n+'</span></button>'}).join('');box.scrollLeft=at}
 box.querySelectorAll('.tile').forEach(function(b){var on=Boolean(begun)&&b.dataset.start===begun;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
}
/* A route of the pictures for this player: { key of the menu, name of his own, path of his own }. */
function offer(i,name){
 var r=base(i),side=r.x<320?-1:1;
 if(name==='Checkdown'||name==='Angle')return {key:KEY[name],label:name,path:rbPath({n:name}).map(function(pt){return [pt[0]*side,pt[1]]})};
 return {key:isBack(i)&&/^(flat|swing|wheel)$/.test(name)?name+(side<0?'-left':'-right'):name,label:'',path:null};
}
function routes(){
 var i=chosen,r=base(i),box=$('playRoutes'),list=isBack(i)?BACK:WIDE,k=(isBack(i)?'back':'wide')+(r.x<320),now=nameOf(i).toLowerCase().replace(/-/g,' ');
 if(box.dataset.key!==k){box.dataset.key=k;
  box.innerHTML=list.map(function(name){var o=offer(i,name),p=o.path||window.routeData('custom',o.key,{x:r.x,y:r.y}).p,s=$('route'+i).querySelector('option[value="'+o.key+'"]'),title=o.label||(s?s.text:name);return '<button type="button" class="tile" data-route="'+name+'">'+Draw.icon(p.map(function(pt){return [pt[0]/5,-pt[1]/5]}))+'<span>'+title+'</span></button>'}).join('')}
 box.querySelectorAll('.tile').forEach(function(b){var on=b.querySelector('span').textContent.toLowerCase().replace(/-/g,' ')===now;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on)});
 box.style.setProperty('--c',blocking(i)?Draw.BLOCK:Draw.COLOUR[i]);
}
function men(){Draw.people($('playMen'),inOrder().map(function(i){return {man:i,on:i===chosen,colour:blocking(i)?Draw.BLOCK:Draw.COLOUR[i],number:badge(i),name:nameOf(i)}}))}
function tip(){$('playTip').textContent=mode==='move'?'Drag a player to move him. Behind the line works too: a bunch, a stack or two backs.':mode==='read'?'Tap the players in the order you read them.':told||'Start on a player and draw his route. Or tap him, then tap a route.'}
/* The boxes stay while only the numbers change, so a tap from one box into the next one works the first time. */
function yardsList(){
 var i=chosen,r=base(i),p=points(i),block=blocking(i),box=$('routeEditorPoints'),key=block?'block':'points '+p.length;
 ['routeEditorUndo','routeEditorDepth','routeEditorWidth','routeEditorScale'].forEach(function(id){$(id).disabled=block||!p.length});
 if(box.dataset.key!==key){box.dataset.key=key;box.innerHTML=block?'<p class="hint">Block assignment: no pass-route points.</p>':'<p class="hint">Each point: horizontal yards from receiver; depth yards from line of scrimmage.</p>'+p.map(function(pt,k){return '<div class="yard-row"><span>Point '+(k+1)+'</span><input aria-label="Point '+(k+1)+' horizontal yards" data-point="'+k+'" data-axis="0" type="number" step="0.1"><input aria-label="Point '+(k+1)+' depth yards" data-point="'+k+'" data-axis="1" type="number" step="0.1"></div>'}).join('')}
 box.querySelectorAll('[data-point]').forEach(function(e){var pt=p[e.dataset.point];e.value=e.dataset.axis==='0'?tenth(pt[0]/5):tenth(-behind(r.y)-pt[1]/5)});
}
function freeName(){var team=getTeamPlaybook();return Draw.freeName(begun,team?team.plays:[])}
function refresh(){
 addBlockOptions();addReads();if(chosen>=count())chosen=0;
 ['draw','move','read'].forEach(function(m){var b=$('playMode-'+m);b.classList.toggle('on',mode===m);b.setAttribute('aria-pressed',mode===m)});
 var own=!blocking(chosen)&&paths[chosen]!==null&&points(chosen).length>0;
 $('playTurn').disabled=blocking(chosen)||!points(chosen).length;$('routeEditorName').classList.toggle('hidden',!own);
 if(document.activeElement!==$('routeEditorName'))$('routeEditorName').value=own?nameOf(chosen):'';
 $('playName').placeholder=freeName();$('playConcept').placeholder=begun||'';
 tip();concepts();men();routes();yardsList();render();
}
function note(){if(undo&&undo.note(tap))quiet();tap=0}
/* What was said about saving is over as soon as the play changes. A message of AI convert stays: it is a list to work through. */
var said='';
function tell(text,good){window.setConvert(text,good);said=text}
function quiet(){if(said&&$('convertStatus').textContent===said)window.setConvert('',true);said=''}
function changed(){held=null;refresh();note();show()}
function setMode(m){mode=m;tapped=[];told='';refresh();show()}
function choose(i){if(mode==='read'){if(blocking(i)||tapped.indexOf(i)>=0)return;tap=tapped.push(i);tapped.concat(inOrder().filter(function(j){return tapped.indexOf(j)<0})).forEach(function(j,k){reads[j]=k});asBuilt=false;if(tapped.length>=inOrder().filter(function(j){return !blocking(j)}).length){mode='draw';tapped=[];told='The read order is set.'}}else{if(i!==chosen)told='';chosen=i}refresh()}

/* ---- Undo: the whole play before every change */
function snap(){return {n:count(),s:each(function(i){return $('side'+i).value}),r:each(function(i){return $('route'+i).value}),x:window.customPositions,p:paths,l:labels,d:reads,k:kept,f:$('formation').value,h:$('playbookHash').value,y:ballYard,b:begun,a:asBuilt,q:strongRight,e:opened,w:$('playName').value,o:$('playConcept').value}}
function back(s){
 /* What is typed stays as it is, unless this goes back to another play. */
 if(s.e!==opened)$('playName').value=s.w;if(s.e!==opened||s.b!==begun)$('playConcept').value=s.o;
 $('receiverCount').value=String(s.n);[0,1,2,3,4].forEach(function(i){window.customPositions[i]=s.x[i]||null});
 paths=s.p;labels=s.l;reads=s.d;kept=s.k;window.buildRows();
 s.s.forEach(function(v,i){$('side'+i).value=v;$('route'+i).value=s.r[i]});
 $('formation').value=s.f;$('playbookHash').value=s.h;ballYard=s.y;begun=s.b;asBuilt=s.a;strongRight=s.q;stroke=held=null;tapped=[];told='';quiet();setOpen(s.e);syncBall();refresh();show();
}
undo=Draw.history($('playUndo'),snap,back);

/* ---- Finger and mouse */
Draw.gestures(canvas,{high:HIGH,mode:function(){return mode},chosen:function(){return chosen},
 men:function(){return each(spot)},dots:function(){return blocking(chosen)?[]:routeOnField(chosen).slice(1)},
 pick:choose,
 stroke:function(i,line){clearInterval(beat);stroke={i:i,line:line.map(function(p){return [Math.max(8,Math.min(632,p[0])),Math.max(3,Math.min(HIGH-14,p[1]))]})};render()},
 drawn:function(i,line,size){stroke=null;drawn(i,line,size)},
 pull:pull,move:moveMan,
 done:function(){if(moved)settle(chosen);moved=false;changed()},cancel:function(){moved=false;back(undo.last())}});
['draw','move','read'].forEach(function(m){$('playMode-'+m).addEventListener('click',function(){setMode(mode===m&&m!=='draw'?'draw':m)})});
$('playMen').addEventListener('click',function(e){var b=e.target.closest('[data-man]');if(b){choose(Number(b.dataset.man));note()}});
$('playRoutes').addEventListener('click',function(e){var b=e.target.closest('[data-route]');if(!b)return;var i=chosen,o=offer(i,b.dataset.route);$('route'+i).value=o.key;paths[i]=o.path;labels[i]=o.label;kept[i]=o.path?{c:'Q'}:null;asBuilt=false;told='';changed()});
$('playConcepts').addEventListener('click',function(e){var b=e.target.closest('[data-start]');if(!b)return;if(b.dataset.start)loadBuiltIn(b.dataset.start);else blank($('formation').value);window.setConvert('',true);mode='draw';told='';changed();Draw.into(canvas,this)});
$('playTurn').addEventListener('click',function(){turnRoute(chosen)});
$('playFlip').addEventListener('click',flip);
$('formation').addEventListener('change',lineUp);
$('routeEditorName').addEventListener('input',function(){labels[chosen]=this.value;told=says(chosen);tip();men();render()});
$('routeEditorName').addEventListener('change',function(){var i=chosen,o=Array.from($('route'+i).options).filter(function(x){return x.text.toLowerCase()===labels[i].trim().toLowerCase()&&x.value!=='block'})[0];if(o){$('route'+i).value=o.value;labels[i]=''}else if(!labels[i].trim())labels[i]='';keepOwn(i,inYards(i).path);told=says(i);changed()});
$('routeRows').addEventListener('change',function(e){var id=e.target.id,w=Number(id.replace(/\D/g,''));if(/^read\d+$/.test(id)){setRead(w,Number(e.target.value))}else if(/^route\d+$/.test(id)){paths[w]=e.target.value?null:[];labels[w]='';kept[w]=null}else $('formation').value='custom';if(!/^side/.test(id))asBuilt=false;chosen=w;told='';changed()});
/* More players: a new one gets the next open spot and no route yet, the fifth one is the back. */
$('receiverCount').addEventListener('change',function(){
 var n=count();addBlockOptions();
 for(var i=undo.last().n;i<n;i++){
  labels[i]='';kept[i]=null;
  if(i===4){setPlace(4,285,-30);paths[4]=null;$('route4').value='block';continue}
  var open=[70,570,170,470,250].filter(function(x){for(var j=0;j<i;j++)if(Math.abs(base(j).x-x)<45&&!isBack(j))return false;return true});
  setPlace(i,open[0],0);paths[i]=[];$('route'+i).value='';
 }
 asBuilt=false;told='';changed()});
$('playbookHash').addEventListener('change',changed);
$('playbookSpot').addEventListener('change',function(){if(this.value!=='custom'){place(this.value==='redzone'?80:this.value==='backedup'?10:50);changed()}});
function exact(){var v=Number($('playbookYard').value);if(!Number.isFinite(v)||v<1||v>50){$('playbookPlacementNote').textContent='Enter a yard line from 1 to 50.';return}place($('playbookHalf').value==='own'?v:100-v);changed()}
$('playbookHalf').addEventListener('change',exact);$('playbookYard').addEventListener('change',exact);
['playName','playConcept'].forEach(function(id){$(id).addEventListener('input',function(){undo.same()})});
function renamed(i){var path=inYards(i).path;rename(i,path);keepOwn(i,path);asBuilt=false;told='';changed()}
$('routeEditorUndo').onclick=function(){edit(chosen).pop();if(paths[chosen].length)renamed(chosen);else changed()};
$('routeEditorScale').onclick=function(){var ds=Number($('routeEditorDepth').value)/100,ws=Number($('routeEditorWidth').value)/100;if(!Number.isFinite(ds)||!Number.isFinite(ws)||ds<=0||ws<=0||ds>5||ws>5){$('routeEditorStatus').textContent='Enter scales from 1 to 500 percent.';return}$('routeEditorStatus').textContent='';paths[chosen]=edit(chosen).map(function(pt){return [pt[0]*ws,pt[1]*ds]});$('routeEditorDepth').value=100;$('routeEditorWidth').value=100;renamed(chosen)};
$('routeEditorPoints').addEventListener('change',function(e){var input=e.target,k=Number(input.dataset.point),axis=Number(input.dataset.axis),v=Number(input.value);if(!input.hasAttribute('data-point')||!Number.isFinite(v))return;var p=edit(chosen),r=base(chosen);p[k][axis]=axis===0?v*5:-(v+behind(r.y))*5;renamed(chosen)});

/* ---- Saving, opening and starting over */
$('savePlay').addEventListener('click',function(){
 var name=$('playName').value.trim()||freeName(),concept=$('playConcept').value.trim()||begun||name,routes=[],blockers=[],n=count();
 for(var i=0;i<n;i++){
  var r=base(i);if(kept[i]){r.c=kept[i].c||r.c;if(kept[i].oob)r.oob=true}
  r.playerIndex=i;r.playerLabel=i===4?'RB 5':'WR '+(i+1);
  if(blocking(i)){r.y=-r.y;r.p=[];blockers.push(r);continue}
  if(!points(i).length){chosen=i;setMode('draw');tell('Receiver '+readNumber(i)+' has no route yet. Draw one, tap one, or let him block.',false);return}
  r.p=points(i).map(function(pt){return pt.slice()});r.y=-r.y;if(labels[i].trim())r.n=labels[i].trim();shallowRouteDepth(r,5);routes.push(r)}
 routes.sort(function(a,b){return reads[a.playerIndex]-reads[b.playerIndex]});
 if(!routes.length){tell('Keep at least one pass route for this passing drill. Blockers do not count as targets.',false);return}
 try{
  var team=getTeamPlaybook()||{name:'Team Playbook',plays:[]},made={name:name,concept:concept,r:routes,blockers:blockers,offensiveLine:offensiveLine(),ballPlacement:{hash:$('playbookHash').value,spot:$('playbookSpot').value,yardLine:ball(),x:qbX()}};
  setOpen(opened);var at=editing<0?team.plays.length:editing;team.plays[at]=made;
  saveTeamPlaybook(team);setTeamPlaybookActive(true);setEditing(at);
  /* It stays open: another change and "Save changes" goes to the same play. */
  $('playName').value=name;refresh();undo.start();tell('Saved '+name+'. It is now in My plays.',true);window.update();
 }catch(error){tell(window.qbApp?'Could not save the play. The storage on this device may be full.':'Could not save the play. Browser storage may be full or blocked.',false)}
});
/* The play being changed: as it is stored in My plays ('' for a new one) and its place there (-1). The list can change
   while a play is open, when plays come in from the account or from another tab, so the play is looked up by what is
   stored of it. Its old place could be another play by now. */
function stored(){var team=getTeamPlaybook();return team?team.plays.map(function(p){return JSON.stringify(p)}):[]}
function setOpen(text){editing=text?stored().indexOf(text):-1;opened=editing<0?'':text;$('savePlay').textContent=editing<0?'Save play':'Save changes'}
function setEditing(i){setOpen(i<0?'':stored()[i]||'')}
window.pbEditing=function(){return editing};
/* The list has changed: play i was deleted, or (-1) all were, or plays came in from the account (plays-sync.js). A play that
   was deleted leaves the builder too. Any other one stays open just as it is, also half drawn, and finds its new place; if
   it is not in the list any more, it is a new play from now on. */
window.pbDeleted=function(i){
 var gone=i>=0&&editing===i;if(gone){blank();midfield()}
 setTimeout(function(){setOpen(opened);$('playName').placeholder=freeName();if(gone){refresh();undo.start();show()}});
};
/* For AI convert: a new play starts clean (no hand edits or labels left from the last one), and a player can be given a
   drawn path, in yards: across from his own spot (right positive) and depth past the line of scrimmage, plus the
   route name from the diagram as his label. pbOpened comes last, when the play is complete. */
function clear(){paths=[null,null,null,null,null];labels=['','','','',''];reads=[0,1,2,3,4];kept=[null,null,null,null,null];begun=null;asBuilt=false;stroke=null;told='';setEditing(-1);addBlockOptions();addReads()}
function midfield(){$('playbookHash').value='middle';ballYard=50;syncBall()}
window.pbResetEditor=function(){clear();midfield()};
window.pbSetPath=function(i,at,label){if(label!==undefined)labels[i]=String(label||'');if(Array.isArray(at)&&at.length){var deep=behind(base(i).y);paths[i]=at.map(function(p){return [p[0]*5,tenth(-(p[1]+deep)*5)]})}};
window.pbOpened=function(){chosen=0;mode='draw';refresh();undo.start();show()};
/* An empty play: everybody lined up, nobody with a route yet, and the back stays in to block. */
function blank(look){
 if(editing>=0)$('playName').value='';$('playConcept').value='';$('receiverCount').value='5';window.customPositions.fill(null);window.buildRows();
 $('formation').value=look||key(FORMATIONS[0].name);if(!form())$('formation').value=key(FORMATIONS[0].name);
 clear();var f=form(),line=places(f);
 line.forEach(function(s,i){setPlace(i,s.x,-(s.y||0));paths[i]=[];$('route'+i).value=''});
 if(f.backs===2){setPlace(3,355,-30);paths[3]=[];$('route3').value=''}
 if(f.back!==false){var left=line.filter(function(s){return s.x<320}).length;setPlace(4,left>2?355:285,-30);$('route4').value='block'}
 chosen=0;mode='draw';
}
window.pbNewPlay=function(){$('playName').value='';blank();midfield();window.setConvert('',true);changed()};
/* Puts a stored play (one of My plays, or a built-in one) in the editor. Every player keeps his spot, the
   exact path he runs and his name; i is the play's place in My plays, or -1 to start a new play from it. */
window.pbLoadPlay=function(play,i){
 var all=(play.r||[]).map(function(r){return {r:r,block:r.c==='BLOCK'||r.assignment==='block'}}).concat((play.blockers||[]).map(function(r){return {r:r,block:true}})).slice(0,5),n=Math.max(2,all.length);
 var own=all.every(function(e,k){var p=e.r.playerIndex;return Number.isInteger(p)&&p>=0&&p<all.length&&all.findIndex(function(o){return o.r.playerIndex===p})===k});
 var seat=all.slice();
 if(own)seat.sort(function(a,b){return a.r.playerIndex-b.r.playerIndex});
 else{seat.sort(function(a,b){return ((Number(a.r.y)||0)>=30)-((Number(b.r.y)||0)>=30)||a.r.x-b.r.x})}
 $('receiverCount').value=String(n);window.customPositions.fill(null);
 seat.forEach(function(e,k){window.customPositions[k]={x:Number(e.r.x)||320,y:-Math.abs(Number(e.r.y)||0)}});
 window.buildRows();clear();
 if(play.ballPlacement&&play.ballPlacement.hash)$('playbookHash').value=play.ballPlacement.hash;else $('playbookHash').value='middle';
 reads=[0,1,2,3,4].map(function(k){var at=seat[k]?all.indexOf(seat[k]):-1;return at<0?9:at});
 for(var k=0;k<n;k++){var e=seat[k];if(!e){$('side'+k).value='middle';$('route'+k).value='block';continue}$('side'+k).value='custom';if(e.block){$('route'+k).value='block';continue}var name=String(e.r.n||'').trim(),menu=(window.normalizeRoute?window.normalizeRoute(name):'')||'slant';$('route'+k).value=menu;if(Array.isArray(e.r.p)&&e.r.p.length)paths[k]=e.r.p.map(function(pt){return [Number(pt[0])||0,Number(pt[1])||0]});labels[k]=name.toLowerCase().replace(/ /g,'-')===menu?'':name;kept[k]={c:e.r.c,oob:!!e.r.oob}}
 $('formation').value='custom';$('playName').value=i<0?'':play.name||'';$('playConcept').value=play.concept||'';
 setEditing(i);ballYard=Math.max(1,Math.min(99,Math.round(play.ballPlacement&&Number(play.ballPlacement.yardLine)||50)));syncBall();
 if(i>=0){mode='draw';chosen=inOrder()[0];refresh();undo.start();show()}
};
if(window.ResizeObserver)new ResizeObserver(function(){if(canvas.offsetParent)render()}).observe(canvas);
if(document.fonts&&document.fonts.ready)document.fonts.ready.then(render);
syncBall();blank();refresh();undo.start();show();
});

/* Save the repaired playbook back, so the 3D drills (which read it directly) get the same fixes. */
try{var repairedPlaybook=getTeamPlaybook();if(repairedPlaybook)saveTeamPlaybook(repairedPlaybook)}catch(e){}
