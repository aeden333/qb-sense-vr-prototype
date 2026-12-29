import * as THREE from 'three';
const Q=new URLSearchParams(location.search), W=+(Q.get('w')||1080), H=Math.round(W*16/9), FPS=30, YD=0.9144;
await document.fonts.load('900 50px "Barlow Condensed"'); await document.fonts.load('800 50px "Barlow Condensed"');
const renderer=new THREE.WebGLRenderer({antialias:false,alpha:true,preserveDrawingBuffer:true,premultipliedAlpha:false});
renderer.setPixelRatio(1); renderer.setSize(W,H); document.body.append(renderer.domElement);
renderer.info.autoReset=false; renderer.setClearColor(0,0);
const scene=new THREE.Scene(), realism=window.qbRealism(THREE,renderer);
renderer.toneMapping=THREE.NoToneMapping;               // the last pass does the film look
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), lerp=(a,b,k)=>a+(b-a)*k, ease=k=>{k=clamp(k);return k*k*(3-2*k)}, out=k=>1-Math.pow(1-clamp(k),3), ino=k=>{k=clamp(k);return k<.5?4*k*k*k:1-Math.pow(-2*k+2,3)/2};
const rng=(seed)=>()=>(seed=(seed*16807)%2147483647)/2147483647;

// ---------- the ground, the stadium
const canvasTex=(w,h,draw)=>{const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=realism.anisotropy;return t};
const field=canvasTex(2048,4608,(c)=>{c.scale(2,2);realism.paintField(c,1024,2304);realism.wear(c,1024,2304,120)});
const turf=new THREE.Mesh(new THREE.PlaneGeometry(160/3*YD,120*YD),realism.turf({map:field}));
turf.rotation.x=-Math.PI/2; turf.receiveShadow=true; turf.renderOrder=-2; scene.add(turf);
const park=window.qbStadium(THREE,renderer,realism); scene.add(park.sky,park.stadium);
park.apron.material=realism.turf({color:0x2b5a38}); park.apron.receiveShadow=true;
realism.mirror(scene,park);
scene.fog=new THREE.Fog(park.haze,60,300);
const posts=new THREE.Group(); for(const [w,h,x,y] of [[.2,3,0,1.5],[5.7,.15,0,3],[.15,7,-2.8,6.5],[.15,7,2.8,6.5]]){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,.2),new THREE.MeshLambertMaterial({color:0xfacc15}));m.position.set(x,y,0);posts.add(m)} posts.position.z=-60*YD; scene.add(posts);
// lamps as bright as lamps, so that blur turns them into discs of light
let lampMesh; const glowSprites=[]; park.stadium.traverse(o=>{if(o.isMesh&&o.material.color&&o.material.color.getHex()===0xf4f8ff)lampMesh=o;if(o.isSprite)glowSprites.push(o)});
const crowd=[]; park.stadium.traverse(o=>{if(o.isMesh&&o.material.isMeshBasicMaterial&&o!==lampMesh)crowd.push([o.material,o.material.color.clone()])});
const lamps=(k)=>{lampMesh.material.color.set(0xeaf3ff).multiplyScalar(14*k+.02);glowSprites.forEach(s=>s.visible=false)};
const stands=(k)=>crowd.forEach(([m,c])=>m.color.copy(c).multiplyScalar(k));

// ---------- light
realism.lights(scene); const dirs=[],hemi=[]; scene.traverse(o=>{if(o.isDirectionalLight)dirs.push(o);if(o.isHemisphereLight)hemi.push(o)});
const [sun,rimL,rimR]=dirs; sun.shadow.mapSize.set(4096,4096); Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:1,far:120}); sun.shadow.camera.updateProjectionMatrix();
rimL.position.set(-30,26,-46); rimR.position.set(30,26,-46);
const light=(key,rim,sky)=>{sun.intensity=2.9*key;rimL.intensity=rim;rimR.intensity=rim;hemi[0].intensity=1.15*sky};

// ---------- players
await window.qbPlayerFiles('pads','high');
const A=window.qbAthletes(THREE,renderer,realism,{kit:'pads',scene});
const pair=p=>[[-p[0],p[1],p[2]],p];
const POSE={
  tall:{feet:pair([.2,.07,.0]),knees:pair([.21,.52,-.14]),hip:[0,.945,.01],chest:[0,1.45,-.02],elbows:pair([.38,1.17,.07]),hands:pair([.33,.87,-.08])},
  fold:{feet:pair([.2,.07,.0]),knees:pair([.21,.52,-.14]),hip:[0,.945,.01],chest:[0,1.45,-.01],elbows:pair([.36,1.16,-.1]),hands:[[.13,1.2,-.31],[-.11,1.13,-.35]]},
  hips:{feet:pair([.21,.07,.0]),knees:pair([.22,.52,-.14]),hip:[0,.945,.01],chest:[0,1.45,-.02],elbows:pair([.5,1.2,.06]),hands:pair([.2,1.0,-.1])},
  ball:{feet:pair([.2,.07,.0]),knees:pair([.21,.52,-.14]),hip:[0,.945,.01],chest:[0,1.45,-.02],elbows:[[-.38,1.17,.07],[.36,1.14,.06]],hands:[[-.33,.87,-.08],[.24,1.06,-.24]]},
  up:{feet:pair([.25,.07,.02]),knees:pair([.27,.52,-.12]),hip:[0,.935,.02],chest:[0,1.44,.03],elbows:pair([.47,1.66,-.05]),hands:pair([.43,1.99,-.10])},
  // just after the throw: the right arm across the body, the weight on the left foot
  thrown:{feet:[[-.16,.07,-.38],[.2,.14,.42]],knees:[[-.16,.5,-.42],[.2,.5,.02]],hip:[0,.88,-.04],chest:[-.03,1.36,-.24],elbows:[[-.42,1.1,-.12],[.1,1.36,-.5]],hands:[[-.3,.94,-.02],[-.02,1.2,-.74]]},
};
// a dark patch where he meets the grass
const patch=canvasTex(256,256,(c)=>{for(const x of [78,178]){c.save();c.translate(x,128);c.scale(1,1.25);const g=c.createRadialGradient(0,0,0,0,0,74);g.addColorStop(0,'rgba(0,6,3,.95)');g.addColorStop(.45,'rgba(0,6,3,.62)');g.addColorStop(1,'rgba(0,6,3,0)');c.fillStyle=g;c.fillRect(-80,-105,160,210);c.restore()}});
const patches=[];function grounded(){const m=new THREE.Mesh(new THREE.PlaneGeometry(1.02,.92),new THREE.MeshBasicMaterial({map:patch,transparent:true,depthWrite:false,fog:false}));m.rotation.x=-Math.PI/2;m.position.set(0,.02,-.05);m.renderOrder=1;patches.push(m);return m}
function man(number,pose,opt={}){const g=new THREE.Group(),look=A.look({offence:true,number,bulk:opt.bulk||1,...opt});const body=A.standing(look,POSE[pose]);g.add(body,grounded());g.rotation.y=Math.PI;scene.add(g);g.visible=false;return {g,body,bones:body.userData.ticket.bones,look}}
const headBase=new THREE.Quaternion(), tmpQ=new THREE.Quaternion(), X=new THREE.Vector3(1,0,0);
const nod=(m,a)=>{m.h0||(m.h0=m.bones[2].quaternion.clone(),m.hp=m.bones[2].position.clone());m.bones[2].quaternion.copy(m.h0).multiply(tmpQ.setFromAxisAngle(X,-a));m.bones[2].position.copy(m.hp);m.bones[2].position.z-=a*.09;m.bones[2].position.y-=a*.045};
const ball=window.qbFootball(THREE,realism); scene.add(ball); ball.visible=false;

// ---------- rain: thin quads that fall past the camera and come round again
function rainOf(n,box,seed,width){
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,0,0,.5,0,0,-.5,1,0,.5,1,0],3)); g.setIndex([0,1,2,2,1,3]); g.instanceCount=n;
  const r=rng(seed),d=new Float32Array(n*4); for(let i=0;i<n*4;i++)d[i]=r(); g.setAttribute('seed',new THREE.InstancedBufferAttribute(d,4));
  const u={fall:{value:0},len:{value:.5},box:{value:new THREE.Vector3(...box)},at:{value:new THREE.Vector3()},power:{value:1},width:{value:width},wind:{value:.12}};
  const m=new THREE.ShaderMaterial({uniforms:u,transparent:true,depthWrite:false,blending:THREE.CustomBlending,blendSrc:THREE.OneFactor,blendDst:THREE.OneFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor,side:THREE.DoubleSide,
   vertexShader:`attribute vec4 seed;uniform float fall,len,width,wind;uniform vec3 box,at;varying vec2 q;varying float a;
    void main(){vec3 p=(seed.xyz-.5)*box;p.y=mod(p.y-fall*(.85+.3*seed.w),box.y)-box.y*.5;p.x+=wind*p.y;p+=at;
     vec3 dir=normalize(vec3(wind,1.,0.));vec4 v=viewMatrix*vec4(p,1.);vec3 up=(viewMatrix*vec4(dir,0.)).xyz;vec3 side=normalize(cross(up,vec3(0.,0.,1.)));
     float far=-v.z;float w=max(width,far*.0009);a=(width/w)*smoothstep(.25,.8,far)*(.35+.65*seed.w);
     v.xyz+=side*position.x*w+up*position.y*len;q=vec2(position.x*2.,position.y);gl_Position=projectionMatrix*v;}`,
   fragmentShader:`uniform float power;varying vec2 q;varying float a;void main(){float k=(1.-q.x*q.x)*smoothstep(0.,.25,q.y)*smoothstep(1.,.55,q.y)*a*power;gl_FragColor=vec4(vec3(.72,.84,1.)*k,k*.55);}`});
  const mesh=new THREE.Mesh(g,m); mesh.frustumCulled=false; mesh.renderOrder=5; mesh.userData.u=u; scene.add(mesh); return mesh}
const rainFar=rainOf(5200,[44,22,40],5,.011), rainNear=rainOf(260,[3.4,5,3.2],9,.0042);

// ---------- gold confetti: small foil squares that turn over as they fall
function foil(n,box,seed,size){
  const g=new THREE.InstancedBufferGeometry(); g.setAttribute('position',new THREE.Float32BufferAttribute([-.5,-.5,0,.5,-.5,0,-.5,.5,0,.5,.5,0],3)); g.setIndex([0,1,2,2,1,3]); g.instanceCount=n;
  const r=rng(seed),d=new Float32Array(n*4),e=new Float32Array(n*4); for(let i=0;i<n*4;i++){d[i]=r();e[i]=r()} g.setAttribute('seed',new THREE.InstancedBufferAttribute(d,4)); g.setAttribute('more',new THREE.InstancedBufferAttribute(e,4));
  const u={t:{value:0},box:{value:new THREE.Vector3(...box)},at:{value:new THREE.Vector3()},size:{value:size},power:{value:1},burst:{value:1}};
  const m=new THREE.ShaderMaterial({uniforms:u,side:THREE.DoubleSide,
   vertexShader:`attribute vec4 seed,more;uniform float t,size,burst;uniform vec3 box,at;varying vec3 n;varying float tone;
    mat3 turn(vec3 a,float w){float c=cos(w),s=sin(w);vec3 k=a*(1.-c);return mat3(k.x*a.x+c,k.x*a.y+s*a.z,k.x*a.z-s*a.y,k.y*a.x-s*a.z,k.y*a.y+c,k.y*a.z+s*a.x,k.z*a.x+s*a.y,k.z*a.y-s*a.x,k.z*a.z+c);}
    void main(){vec3 p=(seed.xyz-.5)*box;float v=.75+.7*seed.w;p.y=mod(p.y+box.y*.5-t*v*1.5,box.y)-box.y*.5+burst*(more.w-.2)*1.6;p.x+=sin(t*2.2*v+more.x*6.3)*.16;p+=at;
     mat3 r=turn(normalize(more.xyz-.5+vec3(.001)),t*(5.+6.*more.w)+seed.x*20.);n=r*vec3(0.,0.,1.);tone=more.y;vec3 q=r*(position*vec3(1.,.62,1.)*size*(.7+.7*more.z));gl_Position=projectionMatrix*viewMatrix*vec4(p+q,1.);}`,
   fragmentShader:`uniform float power;varying vec3 n;varying float tone;void main(){vec3 v=normalize(n);float a=abs(dot(v,normalize(vec3(.35,.55,.75)))),b=abs(dot(v,normalize(vec3(-.5,.6,-.6))));vec3 c=mix(vec3(1.,.42,.06),vec3(1.,.66,.22),tone);gl_FragColor=vec4(c*(.10+.9*a*a+5.5*pow(b,14.))*power,1.);}`});
  const mesh=new THREE.Mesh(g,m); mesh.frustumCulled=false; mesh.visible=false; mesh.userData.u=u; scene.add(mesh); return mesh}
const foilFar=foil(1150,[9,8,7],21,.055), foilNear=foil(46,[2.6,4.6,1.6],33,.042);

// ---------- shafts of light from above, drawn as soft upright sheets
const shaftMat=()=>new THREE.ShaderMaterial({uniforms:{k:{value:1},t:{value:0},c:{value:new THREE.Color(.62,.82,1)}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,side:THREE.DoubleSide,
  vertexShader:'varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform float k,t;uniform vec3 c;varying vec2 q;float h(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
   void main(){float w=mix(1.,.16,q.y),x=(q.x-.5)*2./w;float g=exp(-x*x*3.2);float mist=.72+.5*n(vec2(q.x*5.+t*.15,q.y*7.+t*1.4))*n(vec2(q.x*11.-t*.2,q.y*3.+t*.7));gl_FragColor=vec4(c*g*mist*k*(.10+.55*q.y*q.y)*smoothstep(0.,.05,q.y),1.);}`});
function shaft(x,z,w=2.6,h=15){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),shaftMat());m.position.set(x,h/2,z-.35);m.renderOrder=4;scene.add(m);m.visible=false;
  const spot=new THREE.SpotLight(0xd6e8ff,0,0,.085,.7,0);spot.position.set(x,15,z+.3);spot.target.position.set(x,0,z);scene.add(spot,spot.target);return {m,spot,set(k,t){m.visible=k>.002;m.material.uniforms.k.value=k;m.material.uniforms.t.value=t;spot.intensity=9*k}}}

// ---------- film: blur by distance layers, bloom, grade
const RT=(w,h,s=0)=>new THREE.WebGLRenderTarget(w,h,{type:THREE.HalfFloatType,samples:s,depthBuffer:s>0||w===W});
const rtMain=RT(W,H,4), rtBlur=RT(W>>1,H>>1),rtHalf=RT(W>>1,H>>1), chain=[2,4,8,16,32,64].map(d=>[RT(Math.ceil(W/d),Math.ceil(H/d)),RT(Math.ceil(W/d),Math.ceil(H/d))]);
const cam2=new THREE.OrthographicCamera(-1,1,1,-1,0,1), quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2)), qs=new THREE.Scene(); quad.frustumCulled=false; qs.add(quad);
const pass=(frag,uniforms)=>new THREE.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,blending:THREE.NoBlending,vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:'varying vec2 u;'+frag});
const T=()=>({value:null}),N=(v)=>({value:v});
const copy=pass('uniform sampler2D a;uniform vec2 px;uniform float cut;void main(){vec4 s=vec4(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-.5:.5,(i==0||i==2)?-.5:.5);s+=texture2D(a,u+o*px);}s*=.25;float l=max(s.r,max(s.g,s.b));s.rgb*=cut>0.?smoothstep(cut,cut*2.2,l):1.;gl_FragColor=min(s,vec4(24.));}',{a:T(),px:N(new THREE.Vector2()),cut:N(0)});
const gauss=pass('uniform sampler2D a;uniform vec2 d;void main(){vec4 s=texture2D(a,u)*.227;s+=(texture2D(a,u+d*1.385)+texture2D(a,u-d*1.385))*.316;s+=(texture2D(a,u+d*3.231)+texture2D(a,u-d*3.231))*.0703;gl_FragColor=s;}',{a:T(),d:N(new THREE.Vector2())});
const bokeh=pass(`uniform sampler2D a;uniform vec2 r;void main(){vec4 s=vec4(0.);float w=0.;for(int i=0;i<64;i++){float k=sqrt((float(i)+.5)/64.),t=float(i)*2.39996;vec4 c=min(texture2D(a,u+vec2(cos(t),sin(t))*k*r),vec4(5.));float l=1.+dot(c.rgb,vec3(.5));s+=c*l;w+=l;}gl_FragColor=s/w;}`,{a:T(),r:N(new THREE.Vector2())});
const film=pass(`uniform sampler2D a,b0,b1,b2,b3,b4,b5;uniform float bloom,expo,sat,keep,flash,vig,seed;uniform vec3 lift,gain;
 vec3 aces(vec3 x){x*=.62;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+seed)*43758.5453);}
 void main(){vec4 s=texture2D(a,u);vec3 g=(texture2D(b0,u).rgb*.9+texture2D(b1,u).rgb*.8+texture2D(b2,u).rgb*.7+texture2D(b3,u).rgb*.7+texture2D(b4,u).rgb*.8+texture2D(b5,u).rgb*.9)*.2*bloom;
  float al=1.;vec3 c=s.rgb;
  if(keep>.5){al=clamp(s.a,0.,1.);c+=g*al;c=al>.003?c/al:vec3(0.);}else c+=g;
  c=c*expo*gain+lift*.02; vec2 v=u-.5;c*=1.-vig*smoothstep(.12,.95,dot(v,v)*2.4); c+=flash;
  c=aces(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,sat);
  c=mix(c,c*c*(3.-2.*c),.35); c=mix(c,c*vec3(.93,1.,1.07)+vec3(-.004,.002,.012),1.-l);
  c=pow(max(c,0.),vec3(1./2.2)); c+=(h(gl_FragCoord.xy)-.5)*.018;
  gl_FragColor=vec4(c,al);}`,{a:T(),b0:T(),b1:T(),b2:T(),b3:T(),b4:T(),b5:T(),bloom:N(1),expo:N(1),sat:N(1.08),keep:N(0),flash:N(0),vig:N(.6),seed:N(0),lift:N(new THREE.Vector3(.2,.5,1)),gain:N(new THREE.Vector3(1,1,1))});
const draw=(mat,to)=>{quad.material=mat;renderer.setRenderTarget(to);renderer.render(qs,cam2)};
function develop(o,keep){let src=rtMain.texture;
  if(o.blur>0){copy.uniforms.a.value=rtMain.texture;copy.uniforms.px.value.set(1/W,1/H);copy.uniforms.cut.value=0;draw(copy,rtHalf);bokeh.uniforms.a.value=rtHalf.texture;bokeh.uniforms.r.value.set(o.blur*H/W/1000,o.blur/1000);draw(bokeh,rtBlur);src=rtBlur.texture}
  let from=src,fw=W,fh=H; chain.forEach(([p,q],i)=>{copy.uniforms.a.value=from;copy.uniforms.px.value.set(1/fw,1/fh);copy.uniforms.cut.value=i?0:(o.cut??1.1);draw(copy,p);
    for(const [s,t,x,y] of [[p,q,1/p.width,0],[q,p,0,1/p.height]]){gauss.uniforms.a.value=s.texture;gauss.uniforms.d.value.set(x,y);draw(gauss,t)} from=p.texture;fw=p.width;fh=p.height;film.uniforms['b'+i].value=p.texture});
  const f=film.uniforms;f.a.value=src;f.bloom.value=o.bloom??1;f.expo.value=o.expo??1;f.sat.value=o.sat??1.08;f.keep.value=keep?1:0;f.flash.value=0;f.vig.value=keep?0:(o.vig??.6);f.seed.value=(o.seed||0)%97;draw(film,null)}
const camera=new THREE.PerspectiveCamera(40,W/H,.05,900);
const grab=(type,q)=>new Promise(r=>renderer.domElement.toBlob(r,type,q));

// ---------- shots: each sets the scene for frame f and says what is behind the type and what is in front
import {shots} from './shots.js';
const env={grounded,THREE,scene,camera,A,POSE,man,nod,ball,rainFar,rainNear,foilFar,foilNear,shaft,park,posts,turf,sun,light,lamps,stands,realism,renderer,clamp,lerp,ease,out,ino,rng,FPS,X};
const ready=shots(env);
const world=[turf,park.sky,park.stadium,posts];
let made=null;
window.shoot=async(name,f,opt={})=>{
  const shot=ready[name]; if(made!==name){made=name;Object.values(ready).forEach(s=>s.hide&&s.hide());shot.show&&shot.show()}
  window.CLOCK=(shot.at||0)*1000+f/FPS*1000;
  const o={seed:f*7.13,...shot.frame(f)}; const files=[];
  camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  scene.updateMatrixWorld(true);
  const fronts=o.front||[]; renderer.shadowMap.autoUpdate=false; renderer.shadowMap.needsUpdate=true;
  const vis=new Map(), hide=(m)=>{vis.has(m)||vis.set(m,m.visible);m.visible=false};
  const back=()=>{vis.forEach((v,m)=>m.visible=v);vis.clear()};
  // the front layer first: it also draws the shadows that the ground needs
  const shafts=scene.children.filter(c=>c.isMesh&&c.material.uniforms&&c.material.uniforms.c&&c.material.uniforms.k);
  if(o.front){ world.forEach(hide); patches.forEach(hide); hide(rainFar); hide(foilFar); shafts.forEach(hide); if(!fronts.includes('rain'))hide(rainNear); if(!fronts.includes('foil'))hide(foilNear); if(!fronts.includes('squad'))hide(A.squad); if(!fronts.includes('ball'))hide(ball);
    const fog=scene.fog; renderer.setRenderTarget(rtMain);renderer.clear();renderer.render(scene,camera);
    develop({...o,...(o.frontLook||{}),blur:o.frontBlur||0},true); const b=await grab('image/webp',.93); if(!opt.dry)await fetch(`/save/${name}/f${String(f).padStart(4,'0')}.webp`,{method:'POST',body:b}); files.push(b.size); back(); }
  if(o.front){ hide(rainNear); hide(foilNear); if(fronts.includes('squad'))hide(A.squad); if(fronts.includes('ball'))hide(ball);}
  renderer.setRenderTarget(rtMain);renderer.clear();renderer.render(scene,camera); develop(o,false);
  const b=await grab('image/jpeg',.94); if(!opt.dry)await fetch(`/save/${name}/b${String(f).padStart(4,'0')}.jpg`,{method:'POST',body:b}); files.push(b.size); back();
  return {files,track:o.track||null};
};
window.STUDIO=true;
