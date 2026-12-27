/* QB Sense VR: formations, pass-route layouts and read orders shared by the 2D Game Situations and
   Two-Minute Drill. Route shapes are in yards (as in the 3D drills, read-throw.html), at five pixels a yard.
   The 3D view of these drills runs the same play (sent as a custom play), so 2D and 3D always match. */
// Receiver spots on the 640-wide field (320 is the ball). y is how far off the line (pixels, behind it).
// Trips and Bunch are three receivers to one side and one to the other; in Bunch the middle man is off
// the line so the three do not stand on top of each other. In a Stack the slot stands right behind the outside man. Spread is a wide 2x2. The back is always in
// the backfield, so there is no empty formation.
var FORMATIONS=[
{name:'2x2',wr4:[{x:90},{x:190},{x:450},{x:550}]},
{name:'Trips Right',wr4:[{x:90},{x:410},{x:470},{x:550}]},
{name:'Trips Left',wr4:[{x:90},{x:170},{x:230},{x:550}]},
{name:'Bunch Right',wr4:[{x:90},{x:410},{x:455,y:12},{x:500}]},
{name:'Bunch Left',wr4:[{x:140},{x:185,y:12},{x:230},{x:550}]},
{name:'Spread',wr4:[{x:70},{x:170},{x:470},{x:570}]},
{name:'Stack Right',wr4:[{x:90},{x:190},{x:492,y:12},{x:500}]},
{name:'Stack Left',wr4:[{x:140},{x:148,y:12},{x:450},{x:550}]}];
// Route shapes: [in, depth] in yards from the receiver's spot; "in" is toward the middle of the field.
// Shallow and drag stay at 1.5 yards (the site's rule for those routes, as in playbook.js).
var YARD_SHAPES={Slant:[[0,2.5],[10,12]],Flat:[[-2,0.8],[-7,2.5],[-13,3],[-14.5,3]],Hitch:[[-0.6,3],[-0.6,6],[-0.6,5]],Go:[[-0.5,6],[-1,40]],Clear:[[-0.5,6],[-1,40]],Seam:[[0.5,6],[1,40]],Post:[[0,12],[6,18],[12,35]],Corner:[[0,11],[-6,17],[-9,24]],Dig:[[0,12],[24,12.5]],Out:[[0,10],[-9,9.6]],Curl:[[0,12],[1.5,10.5]],Sit:[[0,9],[0.5,8.5]],Stick:[[0,5.5],[1,5]],Sail:[[0,10],[-6,16],[-10,19]],Drag:[[1,1.5],[8,1.5],[35,1.5]],Shallow:[[1,1.5],[8,1.5],[30,1.5]],Cross:[[0,4],[6,9],[20,14],[35,15]],China:[[0,3],[-4,5.5],[8,6.5],[16,7]],Wheel:[[-3,1.5],[-8,3.5],[-11.5,7],[-12,40]],
// The red-zone and quick-game routes of the 3D drills: comeback, snag (settles inside at 5-6 yards), whip (in, then
// back out), fade (outside release, up the sideline) and option (stem to 7 yards, then break away from the defender).
Comeback:[[0,14],[-2.5,12]],Snag:[[0,4],[2.5,6],[3,6]],Whip:[[1.5,3.5],[1,5],[-6,5]],Fade:[[-1,4],[-3,12],[-4,40]],Option:[[0,7],[1.5,7.5],[1,7]],
// Four Verticals with three receivers to one side: the slot's bender (a seam that bends toward the middle at 13
// yards) and the inside man's (tight end's) deep cross (all the way across at 18 to 20 yards), as in the 3D drills.
Bender:[[0.5,6],[1,13],[4,18],[8,35]],'Deep Cross':[[0,5],[3,10],[12,16],[26,18.5],[42,19.5]]};
var ROUTE_KIND={Bender:'D','Deep Cross':'D',Comeback:'M',Snag:'Q',Whip:'Q',Fade:'D',Option:'M',Slant:'Q',Flat:'Q',Hitch:'Q',Go:'D',Clear:'D',Seam:'D',Post:'D',Corner:'D',Dig:'M',Out:'Q',Curl:'M',Sit:'M',Stick:'Q',Sail:'M',Drag:'Q',Shallow:'Q',Cross:'M',China:'M',Wheel:'D'};
var ROUTE_SHAPES={};Object.keys(YARD_SHAPES).forEach(function(k){ROUTE_SHAPES[k]={p:YARD_SHAPES[k].map(function(pt){return [pt[0]*5,-pt[1]*5]}),c:ROUTE_KIND[k],oob:k==='Out'}});
// Running back routes from his spot beside the quarterback, in yards [toward his side, upfield] (the 3D
// drills' RB shapes), times five pixels.
var RB_YARDS={Swing:[[2,0],[6,1],[10,3],[13,5]],Flat:[[2,1.5],[6,4],[11,5.5],[13,6]],Angle:[[2,1],[4,3],[1,7],[-3,10]],Wheel:[[3,1],[10,4],[16,9],[20,36]],Checkdown:[[0,2],[-0.5,6],[-1,7]]};
function rbPath(rb){var y=RB_YARDS[rb.n];return y?y.map(function(pt){return [pt[0]*5,-pt[1]*5]}):rb.p}
// Routes by where the receivers line up. The core of each concept goes to the passing strength (the side
// with more receivers), numbered from the outside in: s1 the widest, then s2, then s3. The backside runs
// its own routes: "solo" for a single receiver, or "out" and "in" for two. A concept may list "trips" to use
// other strong-side routes whenever three receivers line up on one side (Trips, Bunch or any other formation).
var LAYOUT={
'Slants':{strong:['Slant','Slant','Seam'],solo:'Slant',out:'Slant',in:'Slant'},
'Flood':{strong:['Clear','Sail','Flat'],solo:'Dig',out:'Post',in:'Dig'},
'Levels':{strong:['Dig','Shallow','Seam'],solo:'Go',out:'Go',in:'Out'},
'Four Verticals':{strong:['Go','Seam','Seam'],trips:['Go','Bender','Deep Cross'],solo:'Go',out:'Go',in:'Seam'},
'Mesh':{strong:['Corner','Drag','Sit'],solo:'Drag',out:'Go',in:'Drag'},
'Spacing':{strong:['Hitch','Sit','Flat'],solo:'Hitch',out:'Hitch',in:'Sit'},
'Smash':{strong:['Hitch','Corner','Seam'],solo:'Dig',out:'Go',in:'Dig'},
'Dagger':{strong:['Dig','Seam','Shallow'],solo:'Go',out:'Go',in:'Shallow'},
'Curl-Flat':{strong:['Curl','Flat','Seam'],solo:'Curl',out:'Curl',in:'Flat'},
'Stick':{strong:['Clear','Stick','Flat'],solo:'Slant',out:'Go',in:'Slant'},
'Y-Cross':{strong:['Go','Cross','Flat'],solo:'Post',out:'Go',in:'Dig'},
'China':{strong:['Go','China','Flat'],solo:'Dig',out:'Go',in:'Slant'},
'Shallow Cross':{strong:['Go','Dig','Shallow'],solo:'Post',out:'Go',in:'Post'},
// Scissors: the outside man runs a post and the inside man a corner, so the two cross; a third man
// (trips) drags underneath, and the backside runs a dig.
'Scissors':{strong:['Post','Corner','Shallow'],solo:'Dig',out:'Dig',in:'Shallow'},
// Drive: the outside man runs the shallow and the next man in a dig over the top of it (a high-low on
// the hook defender); a third man (trips) runs the seam, and the backside a post (and a flat).
'Drive':{strong:['Shallow','Dig','Seam'],solo:'Post',out:'Post',in:'Flat'},
// Post-Wheel: the outside man's post pulls the defense inside and the next man wheels up the sideline;
// a third man (trips) drags underneath, and the backside runs a dig (and a drag).
'Post-Wheel':{strong:['Post','Wheel','Drag'],solo:'Dig',out:'Dig',in:'Drag'},
// Post-Dig (Mills): the outside man runs a post and the next man a dig under it; a third man (trips)
// drags underneath, and the backside runs a curl (and a drag).
'Post-Dig':{strong:['Post','Dig','Drag'],solo:'Curl',out:'Curl',in:'Drag'},
// The other concepts of the 3D drills. Slant-Flat: a slant over the flat (and a stick from trips), a comeback and a
// hitch on the backside. Snag (trips) and Bunch Rub (bunch): the triangle and the rub. Y-Option: fades outside, the
// option over the middle, the flat. Fade-Out: a high-low on the corner (the out under the fade), the stick inside.
'Slant-Flat':{strong:['Slant','Flat','Stick'],solo:'Comeback',out:'Comeback',in:'Hitch'},
'Snag':{strong:['Snag','Corner','Flat'],solo:'Slant',out:'Slant',in:'Slant'},
'Bunch Rub':{strong:['Whip','Corner','Flat'],solo:'Slant',out:'Slant',in:'Slant'},
'Y-Option':{strong:['Fade','Flat','Option'],solo:'Fade',out:'Fade',in:'Option'},
'Fade-Out':{strong:['Fade','Out','Stick'],solo:'Fade',out:'Fade',in:'Stick'}
};
// Concepts that are only called from some formations (every other concept uses all of them).
var CONCEPT_FORMATIONS={'Scissors':['2x2','Trips Right','Trips Left'],'Snag':['Trips Right','Trips Left'],'Bunch Rub':['Bunch Right','Bunch Left'],
// As in the 3D drills: Y-Option and Fade-Out from a 2x2 look, Slant-Flat from 2x2, trips and stacks.
'Y-Option':['2x2','Spread'],'Fade-Out':['2x2','Spread'],'Slant-Flat':['2x2','Spread','Trips Right','Trips Left','Stack Right','Stack Left']};
// The stacks are only for the concepts whose two routes on that side split high and low or in and out.
var STACK_CONCEPTS=['Smash','Curl-Flat','Post-Wheel','Drive','Dagger','Post-Dig'];
function formationFor(conceptName){var ok=CONCEPT_FORMATIONS[conceptName];var pool=ok?FORMATIONS.filter(function(f){return ok.indexOf(f.name)>=0}):FORMATIONS.filter(function(f){return !/^Stack/.test(f.name)||STACK_CONCEPTS.indexOf(conceptName)>=0});return pool[Math.floor(Math.random()*pool.length)]}
// The progression for each concept: who the quarterback reads first, second, and so on. Receivers are
// numbered in this order, so "Read 1, 2, 3" follows the real read. Clear-outs come late (they rarely get
// the ball), and a back who stays in to block is never numbered.
var READS={
'Slants':['s2','s1','wsolo','win','wout','s3','rb'],
'Flood':['s2','s3','rb','wsolo','win','s1','wout'],
'Levels':['s1','s2','s3','win','wsolo','wout','rb'],
// Four Verticals: the slot first (his bender with three receivers to one side), then the inside man's deep cross,
// then the gos, as in the 3D drills.
'Four Verticals':['s2','s3','win','s1','wout','wsolo','rb'],
'Mesh':['s1','s2','win','wsolo','s3','rb','wout'],
'Spacing':['s3','s2','s1','win','wsolo','wout','rb'],
'Smash':['s2','s1','s3','wsolo','win','wout','rb'],
'Dagger':['s1','s3','win','rb','s2','wsolo','wout'],
'Curl-Flat':['s1','s2','s3','wsolo','wout','win','rb'],
'Stick':['s3','s2','rb','wsolo','win','s1','wout'],
'Y-Cross':['s1','s2','s3','rb','wsolo','win','wout'],
'China':['s2','s3','s1','wsolo','win','wout','rb'],
'Shallow Cross':['s3','s2','s1','wsolo','win','wout','rb'],
// Corner first (it beats a deep defender who chases the post inside), then the post, the backside dig,
// and the drags underneath.
'Scissors':['s2','s1','wsolo','wout','s3','win','rb'],
// Shallow, then the dig over it, then the backside post.
'Drive':['s1','s2','wsolo','wout','s3','win','rb'],
// Wheel first (it beats a flat defender who sinks with the post), then the post, then the backside.
'Post-Wheel':['s2','s1','wsolo','wout','s3','win','rb'],
// The post first (if the deep defender jumps the dig), then the dig, then the backside.
'Post-Dig':['s1','s2','wsolo','wout','s3','win','rb'],
'Slant-Flat':['s1','s2','wsolo','wout','s3','win','rb'],
// Snag: the corner behind the flat defender, the snag in the window, the flat in front.
'Snag':['s2','s1','s3','wsolo','rb'],
// Bunch Rub: the flat under the rub first, then the corner, then the whip back outside.
'Bunch Rub':['s3','s2','s1','wsolo','rb'],
// Y-Option: the option first, then the flat, then the fades.
'Y-Option':['s3','win','s2','s1','wout','wsolo','rb'],
// Fade-Out: the out under the fade first, then the fade, then the stick.
'Fade-Out':['s2','s1','s3','win','wout','wsolo','rb']
};
function shapeRoute(name,slot,role){var x=slot.x,t=ROUTE_SHAPES[name]||ROUTE_SHAPES.Slant,inward=x<320?1:-1,k=typeof ROUTE_SIDE_SCALE==='number'?ROUTE_SIDE_SCALE:1;return {n:name,x:x,y:slot.y||0,p:t.p.map(function(pt){return [Math.max((40-x)/k,Math.min((600-x)/k,pt[0]*inward)),pt[1]]}),c:t.c,oob:!!t.oob,role:role}}
// The receivers of a formation with their routes and roles.
function layoutRoutes(conceptName,slots){var L=LAYOUT[conceptName]||LAYOUT.Slants;var left=slots.filter(function(s){return s.x<320}).sort(function(a,b){return a.x-b.x}),right=slots.filter(function(s){return s.x>=320}).sort(function(a,b){return b.x-a.x});var strongRight=right.length>left.length||(right.length===left.length&&Math.random()<.5);var strong=strongRight?right:left,weak=strongRight?left:right,out=[],S=L.trips&&strong.length>=3?L.trips:L.strong;strong.forEach(function(s,i){out.push(i<S.length?shapeRoute(S[i],s,'s'+(i+1)):shapeRoute(L.in,s,'win'))});if(weak.length===1)out.push(shapeRoute(L.solo,weak[0],'wsolo'));else weak.forEach(function(s,i){out.push(shapeRoute(i===0?L.out:L.in,s,i===0?'wout':'win'))});out.strongRight=strongRight;out.strongCount=strong.length;return out}
// The back lines up away from a three-receiver side, so his release does not double the concept's routes.
function backSide(wrs){return wrs.strongCount>=3?(wrs.strongRight?'Left':'Right'):(Math.random()<.5?'Left':'Right')}
// A whole play for a concept in a formation: receivers and the back, in the concept's read order, with a
// blocking back last (and drawn as "B", not numbered).
function buildPlay(concept,form){var wrs=layoutRoutes(concept.name,form.wr4);var side=backSide(wrs),dir=side==='Left'?-1:1;var rb=concept.rb[Math.floor(Math.random()*concept.rb.length)];var back={n:rb.n,x:side==='Left'?285:355,y:30,p:rbPath(rb).map(function(pt){return [pt[0]*dir,pt[1]]}),c:rb.c,oob:rb.oob,role:'rb'};var order=READS[concept.name]||[];var all=wrs.concat([back]);function rank(r){if(r.c==='BLOCK')return 99;var i=order.indexOf(r.role);return i<0?50:i}all.sort(function(a,b){return rank(a)-rank(b)});return {name:concept.name+' — '+form.name+' — RB '+side,r:all}}
// Receiver numbers for drawing and the read message: blockers are "B" and not part of the read.
function readLabel(play,j){return play.r[j].c==='BLOCK'?'B':''+(j+1)}
function readNumbers(play){var n=[];play.r.forEach(function(r,j){if(r.c!=='BLOCK')n.push(j+1)});return n}
