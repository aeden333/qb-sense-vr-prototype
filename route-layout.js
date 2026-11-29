/* QB Sense VR: formations and pass-route layouts shared by the 2D Game Situations and Two-Minute
   Drill. Route shapes are the same yard shapes the 3D drills use (read-throw.html), at five pixels a yard. */
// Receiver spots on the 640-wide field (320 is the ball). Trips and Bunch are three receivers to one side
// and one to the other; Bunch is the three packed tight. Spread is a wide 2x2. The back is always in the
// backfield, so there is no empty formation.
var FORMATIONS=[{name:'2x2',wr3:[{x:90},{x:190},{x:450}],wr4:[{x:90},{x:190},{x:450},{x:550}]},{name:'Trips Right',wr3:[{x:90},{x:410},{x:550}],wr4:[{x:90},{x:410},{x:470},{x:550}]},{name:'Trips Left',wr3:[{x:90},{x:230},{x:550}],wr4:[{x:90},{x:170},{x:230},{x:550}]},{name:'Bunch Right',wr3:[{x:90},{x:420},{x:450}],wr4:[{x:90},{x:415},{x:445},{x:475}]},{name:'Bunch Left',wr3:[{x:190},{x:220},{x:550}],wr4:[{x:165},{x:195},{x:225},{x:550}]},{name:'Spread',wr3:[{x:70},{x:170},{x:570}],wr4:[{x:70},{x:170},{x:470},{x:570}]}];
// Routes by where the receivers line up. The core of each concept goes to the passing strength (the side
// with more receivers), numbered from the outside in: #1 the widest, then #2, then #3. The backside runs
// its own routes: "solo" for a single receiver, or "out" and "in" for two. Paths below are in pixels
// (five per yard) with x positive toward the middle of the field and y negative downfield.
// Same yard shapes as the 3D drills (read-throw.html ROUTE_SHAPES): [in, depth] in yards, times five pixels.
var YARD_SHAPES={Slant:[[0,2.5],[18,20.5]],Flat:[[-2,0.8],[-7,2.5],[-13,3],[-14.5,3]],Hitch:[[-0.6,3],[-0.6,6],[-0.6,5]],Go:[[-0.5,6],[-1,40]],Clear:[[-0.5,6],[-1,40]],Seam:[[0.5,6],[1,40]],Post:[[0,12],[6,18],[12,35]],Corner:[[0,11],[-6,17],[-9,24]],Dig:[[0,12],[24,12.5]],Out:[[0,10],[-9,9.6]],Curl:[[0,12],[1.5,10.5]],Sit:[[0,9],[0.5,8.5]],Stick:[[0,5.5],[1,5]],Sail:[[0,10],[-6,16],[-10,19]],Drag:[[1,2],[8,2.5],[35,3]],Shallow:[[1,3],[8,4],[30,4]],Cross:[[0,4],[6,9],[20,14],[35,15]],China:[[0,3],[-4,5.5],[8,6.5],[16,7]]};
var ROUTE_KIND={Slant:'Q',Flat:'Q',Hitch:'Q',Go:'D',Clear:'D',Seam:'D',Post:'D',Corner:'D',Dig:'M',Out:'Q',Curl:'M',Sit:'M',Stick:'Q',Sail:'M',Drag:'Q',Shallow:'Q',Cross:'M',China:'M'};
var ROUTE_SHAPES={};Object.keys(YARD_SHAPES).forEach(function(k){ROUTE_SHAPES[k]={p:YARD_SHAPES[k].map(function(pt){return [pt[0]*5,-pt[1]*5]}),c:ROUTE_KIND[k],oob:k==='Out'}});
// Running back routes from his spot beside the quarterback, in yards [toward his side, upfield] (the 3D
// drills' RB shapes), times five pixels.
var RB_YARDS={Swing:[[2,0],[6,1],[10,3],[13,5]],Flat:[[2,1.5],[6,4],[11,5.5],[13,6]],Angle:[[2,1],[4,3],[1,7],[-3,10]],Wheel:[[2,0.5],[7,3],[10,8],[10.5,35]],Checkdown:[[0,2],[-0.5,6],[-1,7]]};
function rbPath(rb){var y=RB_YARDS[rb.n];return y?y.map(function(pt){return [pt[0]*5,-pt[1]*5]}):rb.p}
var LAYOUT={
'Slants':{strong:['Slant','Slant','Seam'],solo:'Slant',out:'Slant',in:'Slant'},
'Flood':{strong:['Clear','Sail','Flat'],solo:'Dig',out:'Post',in:'Dig'},
'Levels':{strong:['Dig','Shallow','Seam'],solo:'Go',out:'Go',in:'Out'},
'Four Verticals':{strong:['Go','Seam','Seam'],solo:'Go',out:'Go',in:'Seam'},
'Mesh':{strong:['Corner','Drag','Sit'],solo:'Drag',out:'Go',in:'Drag'},
'Spacing':{strong:['Hitch','Sit','Flat'],solo:'Hitch',out:'Hitch',in:'Sit'},
'Smash':{strong:['Hitch','Corner','Seam'],solo:'Dig',out:'Go',in:'Dig'},
'Dagger':{strong:['Dig','Seam','Shallow'],solo:'Go',out:'Go',in:'Shallow'},
'Curl-Flat':{strong:['Curl','Flat','Seam'],solo:'Curl',out:'Curl',in:'Flat'},
'Stick':{strong:['Clear','Stick','Flat'],solo:'Slant',out:'Go',in:'Slant'},
'Y-Cross':{strong:['Go','Cross','Flat'],solo:'Post',out:'Go',in:'Dig'},
'China':{strong:['Go','China','Flat'],solo:'Dig',out:'Go',in:'Slant'},
'Shallow Cross':{strong:['Go','Dig','Shallow'],solo:'Post',out:'Go',in:'Post'}
};
function shapeRoute(name,x){var t=ROUTE_SHAPES[name]||ROUTE_SHAPES.Slant,inward=x<320?1:-1;return {n:name,x:x,y:0,p:t.p.map(function(pt){return [Math.max(40-x,Math.min(600-x,pt[0]*inward)),pt[1]]}),c:t.c,oob:!!t.oob}}
// The receivers of a formation, strong side outside-in, then the backside outside-in, with their routes.
function layoutRoutes(conceptName,slots){var L=LAYOUT[conceptName]||LAYOUT.Slants;var left=slots.filter(function(s){return s.x<320}).sort(function(a,b){return a.x-b.x}),right=slots.filter(function(s){return s.x>=320}).sort(function(a,b){return b.x-a.x});var strongRight=right.length>left.length||(right.length===left.length&&Math.random()<.5);var strong=strongRight?right:left,weak=strongRight?left:right,out=[];strong.forEach(function(s,i){out.push(shapeRoute(i<L.strong.length?L.strong[i]:L.in,s.x))});if(weak.length===1)out.push(shapeRoute(L.solo,weak[0].x));else weak.forEach(function(s,i){out.push(shapeRoute(i===0?L.out:L.in,s.x))});out.strongRight=strongRight;out.strongCount=strong.length;return out}
// The back lines up away from a three-receiver side, so his release does not double the concept's routes.
function backSide(wrs){return wrs.strongCount>=3?(wrs.strongRight?'Left':'Right'):(Math.random()<.5?'Left':'Right')}
