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
function isShallowRoute(route){return route&&route.assignment!=='block'&&/\b(shallow|drag)\b/i.test(String(route.n||''))}
function shallowRouteDepth(route,pixelsPerYard,editor){if(!isShallowRoute(route)||!Array.isArray(route.p))return route;var y=Number(route.y)||0,depth=editor?y-1.5*pixelsPerYard:-y-1.5*pixelsPerYard;route.p=route.p.map(function(p){return [p[0],depth]});return route}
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
function shallowPlaybook(data){if(data&&Array.isArray(data.plays))data.plays.forEach(function(play){if(Array.isArray(play.r))play.r.forEach(function(route){routeWay(route);wheelWide(route);behindLine(route);presetDepth(route);shallowRouteDepth(route,5,false)})});return data}
function getTeamPlaybook(){try{var raw=localStorage.getItem('qbsense_team_playbook');if(!raw)return null;var data=JSON.parse(raw);if(!data||!Array.isArray(data.plays)||!data.plays.length)return null;return shallowPlaybook(data)}catch(e){return null}}
function saveTeamPlaybook(data){localStorage.setItem('qbsense_team_playbook',JSON.stringify(shallowPlaybook(data)))}
function clearTeamPlaybook(){localStorage.removeItem('qbsense_team_playbook')}
function isTeamPlaybookActive(){return localStorage.getItem('qbsense_team_playbook_active')==='true'}
function setTeamPlaybookActive(active){localStorage.setItem('qbsense_team_playbook_active',active?'true':'false')}
function getPlay(concept){var team=getTeamPlaybook();if(team&&isTeamPlaybookActive()){var match=team.plays.filter(function(p){return !concept||String(p.concept||p.name||'').toLowerCase().indexOf(String(concept).toLowerCase())>=0});if(match.length)return match[Math.floor(Math.random()*match.length)]}var pool=DEFAULT_PLAYS;if(concept){var fallback=pool.filter(function(p){return String(p.name).toLowerCase().indexOf(String(concept).toLowerCase())>=0});if(fallback.length)pool=fallback}return pool[Math.floor(Math.random()*pool.length)]}
/* Shallow depth applies to every source; other automatic corrections remain preset-only. */
document.addEventListener('DOMContentLoaded',function(){
if(!document.getElementById('playbookSource')||typeof window.nextPlay!=='function'||!window.st)return;
var original=window.nextPlay;
window.nextPlay=function(){var result=original.apply(this,arguments);var play=window.st.play;if(!play||!Array.isArray(play.r))return result;var auto=document.getElementById('playbookSource').value==='auto';play.r.forEach(function(route){if(!Array.isArray(route.p))return;if(isShallowRoute(route)){shallowRouteDepth(route,window.PX||5,false);return}if(!auto)return;var name=String(route.n).toLowerCase();if(name==='out'){var depth=-10*window.PX-route.y;route.p=route.p.map(function(p){return [p[0],depth]});return}if(name!=='slant')return;var inward=route.x<320?1:-1;route.p=route.p.map(function(p){return [Math.abs(p[0])*inward,p[1]]})});return result};
});
/* Editor geometry: five pixels per yard, all routes relative to the LOS. */
document.addEventListener('DOMContentLoaded',function(){
var canvas=document.getElementById('playPreview');if(!canvas||typeof window.routeData!=='function')return;
var $=function(id){return document.getElementById(id)},paths=[null,null,null,null,null],labels=['','','','',''],reads=[0,1,2,3,4],kept=[null,null,null,null,null],editing=-1,drag=-1,ballDrag=false,ballYard=50,origin=550;
var originalRouteData=window.routeData;
window.routeData=function(side,route,custom){var r=originalRouteData(side,route==='block'?'slant':route,custom);if(route==='block'){r.n='Block';r.p=[];r.c='B';r.assignment='block';r.eligibleTarget=false}else shallowRouteDepth(r,5,true);return r};
var originalNormalizeRoute=window.normalizeRoute;
if(typeof originalNormalizeRoute==='function')window.normalizeRoute=function(value){return String(value||'').trim().toLowerCase()==='block'?'block':originalNormalizeRoute(value)};
function addBlockOptions(){$('routeRows').querySelectorAll('select[id^="route"]').forEach(function(s){if(!s.querySelector('option[value="block"]')){var o=document.createElement('option');o.value='block';o.textContent='Block';s.appendChild(o)}})}
/* Read order: reads[i] is the player's place (0 = first read). The drills read a saved play's receivers in the
   order they are stored, so saving sorts them by it. "kept" holds what the menus cannot show of a loaded play. */
var READ_NAMES=['Read 1','Read 2','Read 3','Read 4','Read 5'];
function addReads(){var n=Number($('receiverCount').value);tidyReads(n);$('routeRows').querySelectorAll('.route-row').forEach(function(row,i){var s=$('read'+i);if(!s){s=document.createElement('select');s.id='read'+i;s.className='read-pick';row.appendChild(s)}if(s.options.length!==n)s.innerHTML=READ_NAMES.slice(0,n).map(function(t,k){return '<option value="'+k+'">'+t+'</option>'}).join('');s.setAttribute('aria-label',(i===4?'RB 5':'WR '+(i+1))+' read');s.value=String(reads[i]);s.disabled=blocking(i)})}
function tidyReads(n){var order=[0,1,2,3,4].sort(function(a,b){return (a<n?0:1)-(b<n?0:1)||reads[a]-reads[b]||a-b});order.forEach(function(i,k){reads[i]=k})}
function setRead(i,to){var n=Number($('receiverCount').value);for(var j=0;j<n;j++)if(reads[j]===to)reads[j]=reads[i];reads[i]=to;addReads();render()}
function readNumber(i){var n=Number($('receiverCount').value),k=1;for(var j=0;j<n;j++)if(!blocking(j)&&reads[j]<reads[i])k++;return k}
var originalBuildRows=window.buildRows;
if(typeof originalBuildRows==='function')window.buildRows=function(){var result=originalBuildRows.apply(this,arguments);addBlockOptions();addReads();return result};
canvas.height=440;
var placement=document.createElement('section');
placement.innerHTML='<h3>Ball placement</h3><label for="playbookHash">Across the field</label><select id="playbookHash"><option value="left">Left hash</option><option value="middle" selected>Middle of the field</option><option value="right">Right hash</option></select><label for="playbookSpot">Field position</label><select id="playbookSpot"><option value="redzone">Red zone — opponent 20</option><option value="midfield" selected>Midfield — 50-yard line</option><option value="backedup">Backed up — own 10</option><option value="custom">Custom yard line</option></select><label for="playbookHalf">Exact placement</label><select id="playbookHalf"><option value="own" selected>Own</option><option value="opp">Opponent</option></select><input id="playbookYard" aria-label="Yard line" type="number" min="1" max="50" step="1" value="50"><label><input id="playbookMoveBall" type="checkbox" style="width:auto"> Move ball mode — drag the ball or tap the field</label><p id="playbookPlacementNote" role="status"></p>';
canvas.insertAdjacentElement('beforebegin',placement);
var lineControls=document.createElement('section');
lineControls.innerHTML='<h3>Offensive line</h3><p>Fixed alignment: modeled body width 1.2 yards plus a 1-yard body gap gives 2.2 yards center-to-center. Guards are 2.2 yards and tackles 4.4 yards from the center. This is a chosen prototype alignment, not a universal NFL standard. Enlarged lineman icons and their displayed spacing are schematic, not to field scale. LT, LG, C, RG, RT follow the ball and line of scrimmage. Linemen are not passing targets; no blocking simulation.</p>';
placement.appendChild(lineControls);
function offensiveLine(){return {splitYards:2.2,bodyWidthYards:1.2,gapYards:1,offsetsYards:[-4.4,-2.2,0,2.2,4.4],schematic:true}}
function lineDisplayStep(){return 16+offensiveLine().gapYards*5}
function ball(){return ballYard}
function los(){return origin-ballYard*5}
function qbX(){return $('playbookHash').value==='left'?190:$('playbookHash').value==='right'?450:320}
function syncBall(){var b=ball();$('playbookHalf').value=b<=50?'own':'opp';$('playbookYard').value=b<=50?b:100-b;$('playbookSpot').value=b===80?'redzone':b===50?'midfield':b===10?'backedup':'custom'}
function place(b,recenter){if(!Number.isFinite(b))return;ballYard=Math.max(1,Math.min(99,Math.round(b)));if(recenter||los()<40||los()>380)origin=300+ballYard*5;syncBall();render()}
var panel=document.createElement('section');
panel.innerHTML='<h3>Draw and measure routes</h3><p>Select a receiver. In Draw mode, tap to add points or drag a breakpoint. Turn both modes off to move players. Distances are in yards; right is positive, left is negative. Routes labeled Shallow or Drag always run at 1.5 yards deep, including saved plays; their horizontal paths remain editable. Choose Block in a player route menu for a schematic blocking assignment. Blockers have no pass route and are saved separately from passing targets. At least one pass route is required for a drill play.</p><label>Receiver</label><select id="routeEditorPlayer"></select><label><input id="routeEditorDraw" type="checkbox" style="width:auto"> Draw mode</label> <label><input id="routeEditorSnap" type="checkbox" checked style="width:auto"> Snap to 1 yard</label><div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0"><button type="button" class="btn ghost" id="routeEditorPreset">Edit preset</button><button type="button" class="btn ghost" id="routeEditorClear">Clear route</button><button type="button" class="btn ghost" id="routeEditorUndo">Remove last point</button><button type="button" class="btn ghost" id="routeEditorReset">Restore preset</button></div><label>Route label</label><input id="routeEditorName" maxlength="40" placeholder="Optional custom label"><label>Depth scale (%)</label><input id="routeEditorDepth" type="number" min="1" max="500" value="100"><label>Width scale (%)</label><input id="routeEditorWidth" type="number" min="1" max="500" value="100"><button type="button" class="btn ghost" id="routeEditorScale">Apply scale</button><div id="routeEditorPoints"></div><p id="routeEditorStatus" role="status"></p>';
canvas.insertAdjacentElement('afterend',panel);
function selected(){return Number($('routeEditorPlayer').value)||0}
function blocking(i){return $('route'+i)&&$('route'+i).value==='block'}
function base(i){return window.routeData($('side'+i).value,$('route'+i).value,window.customPositions[i])}
function points(i){if(blocking(i))return [];var r=base(i),p=paths[i]===null?r.p:paths[i];if(labels[i].trim())r.n=labels[i].trim();return isShallowRoute(r)?p.map(function(pt){return [pt[0],r.y-7.5]}):p}
function edit(){var i=selected();if(blocking(i))return [];if(paths[i]===null)paths[i]=points(i).map(function(p){return p.slice()});return paths[i]}
function round(n){return Math.round(n*10)/10}
function rows(){addBlockOptions();addReads();var n=Number($('receiverCount').value),old=selected();$('routeEditorPlayer').innerHTML='';for(var i=0;i<n;i++){var o=document.createElement('option');o.value=i;o.textContent=i===4?'RB 5':'WR '+(i+1);$('routeEditorPlayer').appendChild(o)}$('routeEditorPlayer').value=Math.min(old,n-1);refresh()}
function refresh(){var i=selected(),r=base(i),p=points(i),block=blocking(i);['routeEditorDraw','routeEditorPreset','routeEditorClear','routeEditorUndo','routeEditorReset','routeEditorName','routeEditorDepth','routeEditorWidth','routeEditorScale'].forEach(function(id){$(id).disabled=block});if(block){$('routeEditorDraw').checked=false;drag=-1} $('routeEditorName').value=labels[i];$('routeEditorPoints').innerHTML=block?'<p>Block assignment: no pass-route points. Move the player with Draw and Move ball modes off.</p>':'<p>Each point: horizontal yards from receiver; depth yards from line of scrimmage.</p>'+p.map(function(pt,k){return '<div style="display:grid;grid-template-columns:65px 1fr 1fr;gap:8px;margin:8px 0"><span>Point '+(k+1)+'</span><input aria-label="Point '+(k+1)+' horizontal yards" data-point="'+k+'" data-axis="0" type="number" step="0.1" value="'+round(pt[0]/5)+'"><input aria-label="Point '+(k+1)+' depth yards" data-point="'+k+'" data-axis="1" type="number" step="0.1" value="'+round((r.y-pt[1])/5)+'"></div>'}).join('');$('routeEditorStatus').textContent=block?'Block: schematic inward arrow, not an animated defender matchup.':paths[i]===null?'Preset route. Choose Edit preset or draw a custom path.':'Custom route: '+p.length+' points.';render()}
function render(){
var g=canvas.getContext('2d'),n=Number($('receiverCount').value),b=ball(),L=los(),goal=origin-500,ownGoal=origin;
g.clearRect(0,0,640,440);g.fillStyle='#14532D';g.fillRect(0,0,640,440);g.fillStyle='#0A3620';g.fillRect(0,goal-50,640,50);g.fillRect(0,ownGoal,640,50);g.lineWidth=1;
for(var yard=0;yard<=100;yard++){var y=origin-yard*5;if(y<0||y>440)continue;g.strokeStyle=yard%5===0?'rgba(255,255,255,.35)':'rgba(255,255,255,.08)';g.beginPath();g.moveTo(0,y);g.lineTo(640,y);g.stroke()}
if($('routeEditorSnap').checked){g.strokeStyle='rgba(255,255,255,.08)';for(var x=0;x<=640;x+=5){g.beginPath();g.moveTo(x,Math.max(0,goal-50));g.lineTo(x,Math.min(440,ownGoal+50));g.stroke()}}
g.fillStyle='#fff';g.font='11px sans-serif';for(var yard=5;yard<100;yard+=5){var yy=origin-yard*5;if(yy<10||yy>430)continue;g.fillText(yard===50?'50':yard<50?'Own '+yard:'Opp '+(100-yard),5,yy-3)}
g.strokeStyle='rgba(255,255,255,.7)';g.setLineDash([4,6]);g.lineWidth=2;[190,450].forEach(function(h){g.beginPath();g.moveTo(h,Math.max(0,goal));g.lineTo(h,Math.min(440,ownGoal));g.stroke()});g.setLineDash([]);
function boundary(y,text){if(y<0||y>440)return;g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.moveTo(0,y);g.lineTo(640,y);g.stroke();g.fillStyle='#fff';g.fillText(text,230,y-6)}
boundary(goal,'OPPONENT GOAL LINE');boundary(goal-50,'BACK OF END ZONE');boundary(ownGoal,'OWN GOAL LINE');boundary(ownGoal+50,'BACK OF OWN END ZONE');
g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.moveTo(2,0);g.lineTo(2,440);g.moveTo(638,0);g.lineTo(638,440);g.stroke();g.strokeStyle='#60A5FA';g.beginPath();g.moveTo(0,L);g.lineTo(640,L);g.stroke();g.fillStyle='#fff';g.fillText('LOS',5,L+15);
for(var i=0;i<n;i++){var r=base(i),sy=L-r.y,p=points(i),block=blocking(i);g.strokeStyle=block?'#FB923C':i===selected()?'#FFD700':'#fff';g.lineWidth=i===selected()?3:2;g.beginPath();g.moveTo(r.x,sy);p.forEach(function(pt){g.lineTo(sideX(r.x,pt[0]),sy+pt[1])});g.stroke();if(block){var dx=r.x<qbX()?24:r.x>qbX()?-24:0,dy=-12,ex=r.x+dx,ey=sy+dy,a=Math.atan2(dy,dx);g.beginPath();g.moveTo(r.x,sy);g.lineTo(ex,ey);g.moveTo(ex-7*Math.cos(a-.5),ey-7*Math.sin(a-.5));g.lineTo(ex,ey);g.lineTo(ex-7*Math.cos(a+.5),ey-7*Math.sin(a+.5));g.stroke();g.fillStyle='#FB923C';g.save();g.textAlign='center';g.fillText('Block',r.x,sy+37);g.restore()}g.fillStyle=block?'#FB923C':'#FFD700';g.beginPath();g.arc(r.x,sy,8,0,Math.PI*2);g.fill();g.fillStyle='#fff';g.save();g.textAlign='center';g.fillText(i===4?'RB 5':'WR '+(i+1),r.x,sy+23);if(!block){g.fillStyle='#0A1628';g.font='bold 11px sans-serif';g.fillText(String(readNumber(i)),r.x,sy+4);g.font='11px sans-serif'}g.restore();if(i===selected()&&!block)p.forEach(function(pt){g.fillStyle='#38BDF8';g.beginPath();g.arc(r.x+pt[0],sy+pt[1],5,0,Math.PI*2);g.fill()})}
g.save();g.textAlign='center';g.font='bold 11px sans-serif';['LT','LG','C','RG','RT'].forEach(function(name,i){var x=qbX()+(i-2)*lineDisplayStep();g.fillStyle='#2563EB';g.strokeStyle='#fff';g.lineWidth=1;g.beginPath();g.moveTo(x-5,L-3);g.lineTo(x+5,L-3);g.quadraticCurveTo(x+8,L-3,x+8,L);g.lineTo(x+8,L+12);g.quadraticCurveTo(x+8,L+15,x+5,L+15);g.lineTo(x-5,L+15);g.quadraticCurveTo(x-8,L+15,x-8,L+12);g.lineTo(x-8,L);g.quadraticCurveTo(x-8,L-3,x-5,L-3);g.closePath();g.fill();g.stroke();g.fillStyle='#fff';g.fillText(name,x,L+11)});g.restore();
g.fillStyle='#F59E0B';g.beginPath();g.arc(qbX(),L+35,10,0,Math.PI*2);g.fill();g.fillStyle='#fff';g.fillText('QB',qbX()-10,L+55);g.beginPath();g.ellipse(qbX(),L,7,4,0,0,Math.PI*2);g.fill();
$('playbookPlacementNote').textContent='Ball / LOS: '+(b===50?'50-yard line':b<50?'own '+b:'opponent '+(100-b))+' — '+$('playbookHash').selectedOptions[0].text+'. Formation and route distances follow the LOS. Placement is saved as metadata; Game Situations drive setup is unchanged.';
}
window.drawPreview=render;
var originalCanvasPoint=window.canvasPoint;
window.canvasPoint=function(e){var p=originalCanvasPoint(e);return {x:p.x,y:p.y+300-los()}};
$('playbookHash').addEventListener('change',render);
$('playbookSpot').addEventListener('change',function(){if(this.value!=='custom')place(this.value==='redzone'?80:this.value==='backedup'?10:50,true)});
function exact(){var v=Number($('playbookYard').value);if(!Number.isFinite(v)||v<1||v>50){$('playbookPlacementNote').textContent='Enter a yard line from 1 to 50.';return}place($('playbookHalf').value==='own'?v:100-v,true)}
$('playbookHalf').addEventListener('change',exact);$('playbookYard').addEventListener('change',exact);
$('playbookMoveBall').addEventListener('change',function(){ballDrag=false;drag=-1;if(this.checked)$('routeEditorDraw').checked=false});
$('routeEditorDraw').addEventListener('change',function(){ballDrag=false;drag=-1;if(blocking(selected())){this.checked=false;return}if(this.checked)$('playbookMoveBall').checked=false});
$('routeEditorPlayer').addEventListener('change',refresh);$('routeEditorName').addEventListener('input',function(){labels[selected()]=this.value;render()});$('routeEditorSnap').addEventListener('change',render);
$('routeEditorPreset').onclick=function(){edit();refresh()};$('routeEditorClear').onclick=function(){if(blocking(selected()))return;paths[selected()]=[];refresh()};$('routeEditorUndo').onclick=function(){edit().pop();refresh()};$('routeEditorReset').onclick=function(){if(blocking(selected()))return;paths[selected()]=null;labels[selected()]='';refresh()};
$('routeEditorScale').onclick=function(){if(blocking(selected()))return;var ds=Number($('routeEditorDepth').value)/100,ws=Number($('routeEditorWidth').value)/100;if(!Number.isFinite(ds)||!Number.isFinite(ws)||ds<=0||ws<=0||ds>5||ws>5){$('routeEditorStatus').textContent='Enter scales from 1 to 500 percent.';return}paths[selected()]=edit().map(function(pt){return [pt[0]*ws,pt[1]*ds]});$('routeEditorDepth').value=100;$('routeEditorWidth').value=100;refresh()};
$('routeEditorPoints').addEventListener('change',function(e){if(blocking(selected()))return;var input=e.target,k=Number(input.dataset.point),axis=Number(input.dataset.axis),v=Number(input.value);if(!input.hasAttribute('data-point')||!Number.isFinite(v))return;var p=edit(),r=base(selected());p[k][axis]=axis===0?v*5:r.y-v*5;refresh()});
function location(e){var rect=canvas.getBoundingClientRect();return {x:(e.clientX-rect.left)*640/rect.width,y:(e.clientY-rect.top)*canvas.height/rect.height}}
function store(k,pos){if(blocking(selected()))return;var r=base(selected()),sx=(pos.x-r.x)/ROUTE_SIDE_SCALE;if($('routeEditorSnap').checked)sx=Math.round(sx/5)*5;var depth=los()-pos.y;if($('routeEditorSnap').checked)depth=Math.round(depth/5)*5;edit()[k]=[sx,r.y-depth]}
function moveBall(pos){var y=Math.max(40,Math.min(380,pos.y));ballYard=Math.max(1,Math.min(99,Math.round((origin-y)/5)));syncBall();render()}
canvas.addEventListener('pointerdown',function(e){if(!$('routeEditorDraw').checked&&!$('playbookMoveBall').checked)return;e.preventDefault();e.stopImmediatePropagation();if(!$('playbookMoveBall').checked&&blocking(selected()))return;var pos=location(e);canvas.setPointerCapture(e.pointerId);if($('playbookMoveBall').checked){ballDrag=true;moveBall(pos);return}var r=base(selected()),p=edit();drag=-1;p.forEach(function(pt,k){if(Math.hypot(sideX(r.x,pt[0])-pos.x,los()-r.y+pt[1]-pos.y)<12)drag=k});if(drag<0){drag=p.length;store(drag,pos)}refresh()},true);
canvas.addEventListener('pointermove',function(e){if(ballDrag){e.preventDefault();moveBall(location(e));return}if(drag<0)return;e.preventDefault();store(drag,location(e));refresh()},true);
function finish(){drag=-1;ballDrag=false}
canvas.addEventListener('pointerup',finish);canvas.addEventListener('pointercancel',finish);
['mousedown','mousemove','mouseup','touchstart','touchmove','touchend'].forEach(function(type){canvas.addEventListener(type,function(e){if($('routeEditorDraw').checked||$('playbookMoveBall').checked){e.preventDefault();e.stopImmediatePropagation()}},{capture:true,passive:false})});
$('routeRows').addEventListener('change',function(e){if(/^read\d+$/.test(e.target.id)){setRead(Number(e.target.id.slice(4)),Number(e.target.value));return}if(/^route\d+$/.test(e.target.id)){var w=Number(e.target.id.slice(5));paths[w]=null;if(kept[w])labels[w]='';kept[w]=null;drag=-1;addReads()}refresh()});$('receiverCount').addEventListener('change',rows);$('formation').addEventListener('change',function(){paths=[null,null,null,null,null];labels=['','','','',''];kept=[null,null,null,null,null];rows()});
$('savePlay').addEventListener('click',function(e){e.preventDefault();e.stopImmediatePropagation();var name=$('playName').value.trim(),concept=$('playConcept').value.trim();if(!name||!concept){window.setConvert('Enter a play name and concept.',false);return}var routes=[],blockers=[],n=Number($('receiverCount').value);for(var i=0;i<n;i++){var r=base(i);if(kept[i]){r.c=kept[i].c||r.c;if(kept[i].oob)r.oob=true}r.playerIndex=i;r.playerLabel=i===4?'RB 5':'WR '+(i+1);if(blocking(i)){r.y=-r.y;r.p=[];blockers.push(r);continue}if(!points(i).length){window.setConvert('Add at least one route point for receiver '+(i+1)+'.',false);return}r.p=points(i).map(function(pt){return pt.slice()});r.y=-r.y;if(labels[i].trim())r.n=labels[i].trim();shallowRouteDepth(r,5,false);routes.push(r)}routes.sort(function(a,b){return reads[a.playerIndex]-reads[b.playerIndex]});if(!routes.length){window.setConvert('Keep at least one pass route for this passing drill. Blockers do not count as targets.',false);return}try{var team=getTeamPlaybook()||{name:'Team Playbook',plays:[]};var made={name:name,concept:concept,r:routes,blockers:blockers,offensiveLine:offensiveLine(),ballPlacement:{hash:$('playbookHash').value,spot:$('playbookSpot').value,yardLine:ball(),x:qbX()}},changed=editing>=0&&editing<team.plays.length;if(changed)team.plays[editing]=made;else team.plays.push(made);saveTeamPlaybook(team);setTeamPlaybookActive(true);if(changed){window.pbNewPlay();window.setConvert('Saved your changes to '+name+'.',true);window.update();return}window.setConvert('Saved '+name+' with '+routes.length+' pass routes, '+blockers.length+' blockers, and ball placement.',true);window.update()}catch(error){window.setConvert('Could not save the play. Browser storage may be full or blocked.',false)}},true);
// For AI convert: a new play starts clean (no hand edits or labels left from the last one), and a
// player can be given a drawn path, in yards: across from his own spot (right positive) and depth
// past the line of scrimmage, plus the route name from the diagram as his label.
window.pbResetEditor=function(){paths=[null,null,null,null,null];labels=["","","","",""];reads=[0,1,2,3,4];kept=[null,null,null,null,null];drag=-1;setEditing(-1);rows();render()};
/* The play being changed (its place in My plays), or -1 for a new one. */
function setEditing(i){editing=i;$('savePlay').textContent=i<0?'Save play':'Save changes';if($('newPlay'))$('newPlay').textContent=i<0?'Start a new play':'Cancel and start new'}
window.pbEditing=function(){return editing};
window.pbDeleted=function(i){if(i<0||editing===i)setEditing(-1);else if(editing>i)editing--};
/* An empty Spread play. */
window.pbNewPlay=function(){$('playName').value='';$('playConcept').value='';if($('startFrom'))$('startFrom').value='';window.customPositions.fill(null);$('receiverCount').value='4';window.buildRows();['left','right','left-hash','right-hash'].forEach(function(s,i){$('side'+i).value=s});$('formation').value='spread';$('playbookHash').value='middle';window.pbResetEditor();place(50,true);window.setConvert('',true)};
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
window.buildRows();window.pbResetEditor();
if(play.ballPlacement&&play.ballPlacement.hash)$('playbookHash').value=play.ballPlacement.hash;else $('playbookHash').value='middle';
reads=[0,1,2,3,4].map(function(k){var at=seat[k]?all.indexOf(seat[k]):-1;return at<0?9:at});
for(var k=0;k<n;k++){var e=seat[k];if(!e){$('side'+k).value='middle';$('route'+k).value='block';continue}$('side'+k).value='custom';if(e.block){$('route'+k).value='block';continue}var name=String(e.r.n||'').trim(),menu=(window.normalizeRoute?window.normalizeRoute(name):'')||'slant';$('route'+k).value=menu;if(Array.isArray(e.r.p)&&e.r.p.length)paths[k]=e.r.p.map(function(pt){return [Number(pt[0])||0,Number(pt[1])||0]});labels[k]=name.toLowerCase().replace(/ /g,'-')===menu?'':name;kept[k]={c:e.r.c,oob:!!e.r.oob}}
$('formation').value='custom';$('playName').value=i<0?'':play.name||'';$('playConcept').value=play.concept||'';
setEditing(i);rows();
place(play.ballPlacement&&Number(play.ballPlacement.yardLine)||50,true);
};

window.pbSetPath=function(i,yards,label){if(label!==undefined)labels[i]=String(label||"");if(Array.isArray(yards)&&yards.length){var y=base(i).y;paths[i]=yards.map(function(p){return [p[0]*5,y-p[1]*5]})}rows();render()};
syncBall();rows();
});

/* Save the repaired playbook back, so the 3D drills (which read it directly) get the same fixes. */
try{var repairedPlaybook=getTeamPlaybook();if(repairedPlaybook)saveTeamPlaybook(repairedPlaybook)}catch(e){}
