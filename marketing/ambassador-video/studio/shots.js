// The camera work. 30 pictures a second, 150 beats a minute: 12 pictures a beat, 48 a bar.
export function shots(E){
  const {grounded,THREE,scene,camera,A,POSE,man,nod,ball,rainFar,rainNear,foilFar,foilNear,shaft,light,lamps,stands,clamp,lerp,ease,out,ino,park,realism,rng}=E;
  const V=(x,y,z)=>new THREE.Vector3(x,y,z), aim=(x,y,z,a,b,c)=>{camera.up.set(0,1,0);camera.position.set(x,y,z);camera.lookAt(a,b,c)};
  let board; park.stadium.children.forEach(c=>{if(c.isGroup&&c.position.y===47)board=c}); board.visible=false;

  // ---- the ball again, finer: in the first shot it fills the picture
  { const spin=ball.children[0], HALF=.143,WIDE=.086,pts=[]; for(let i=0;i<=80;i++){const u=i/40-1;pts.push(new THREE.Vector2(Math.max(.0004,WIDE*Math.pow(Math.cos(u*Math.PI/2),.76)),u*HALF))}
    const c=document.createElement('canvas');c.width=4096;c.height=2048;const g=c.getContext('2d'),r=rng(77);
    g.fillStyle='#74351a';g.fillRect(0,0,4096,2048);
    for(let i=0;i<420;i++){const x=r()*4096,y=r()*2048,R=60+r()*220,p=g.createRadialGradient(x,y,0,x,y,R);p.addColorStop(0,i%2?'rgba(44,14,5,.22)':'rgba(170,92,48,.17)');p.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=p;g.fillRect(x-R,y-R,2*R,2*R)}
    for(let row=0;row<150;row++)for(let col=0;col<300;col++){const x=(col+(row%2)*.5)*13.65+(r()-.5)*2,y=row*13.65+(r()-.5)*2,s=4.6+r()*1.2;g.globalAlpha=Math.min(1,Math.max(0,(Math.min(y,2048-y)-130)/330));g.fillStyle='rgba(28,9,3,.42)';g.beginPath();g.arc(x+1.4,y+1.8,s+1.2,0,7);g.fill();g.fillStyle='rgba(196,112,66,.34)';g.beginPath();g.arc(x-.6,y-.8,s*.72,0,7);g.fill()}
    g.globalAlpha=1;g.fillStyle='#ebe7dd';for(const y of [320,1616]){g.fillRect(1024,y,2048,112)}
    g.fillStyle='rgba(90,70,50,.10)';for(let i=0;i<2200;i++){g.fillRect(1024+r()*2048,(r()<.5?320:1616)+r()*112,2+r()*7,2+r()*4)}
    g.fillStyle='rgba(20,7,2,.9)';for(const x of [0,1018,2044,3066,4086])g.fillRect(x,0,12,2048);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=16;
    const m=spin.children[0];m.geometry=new THREE.LatheGeometry(pts,120).rotateX(Math.PI/2);m.material=new THREE.MeshPhysicalMaterial({map:t,bumpMap:t,bumpScale:1.1,roughness:.46,clearcoat:.55,clearcoatRoughness:.28,envMap:realism.room,envMapIntensity:.8});
    const top=z=>WIDE*Math.pow(Math.cos(z/HALF*Math.PI/2),.76), lace=new THREE.MeshStandardMaterial({color:0xf2f0ea,roughness:.55}); spin.remove(spin.children[1]);
    const line=[];for(let i=0;i<=16;i++){const z=(i/16-.5)*.108;line.push(new THREE.Vector3(0,top(z)+.0006,z))}
    const seam=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(line),40,.0024,8),lace);spin.add(seam);
    for(let k=0;k<8;k++){const z=(k-3.5)*.0135,p=[];for(let i=0;i<=10;i++){const a=(i/10-.5)*.034/top(z),r=top(z)+.0014;p.push(new THREE.Vector3(Math.sin(a)*r,Math.cos(a)*r,z))}const m=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p),14,.0026,8),lace);m.castShadow=true;spin.add(m)} }

  // ---- two banks of floodlights that stand in the picture
  const dots=(x,y,z,s,cols=7,rows=4)=>{const g=new THREE.Group(),geo=new THREE.CircleGeometry(.42*s,18),mat=new THREE.MeshBasicMaterial({color:0xffffff,fog:false});for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){const m=new THREE.Mesh(geo,mat);m.position.set((i-(cols-1)/2)*1.15*s,(j-(rows-1)/2)*1.1*s,0);g.add(m)}
    const back=new THREE.Mesh(new THREE.PlaneGeometry(cols*1.2*s,rows*1.2*s),new THREE.MeshBasicMaterial({color:0x05080f,fog:false}));back.position.z=-.1;g.add(back);g.position.set(x,y,z);g.lookAt(0,1.5,6);g.userData.mat=mat;scene.add(g);g.visible=false;return g};
  const bankL=dots(-8.6,20.5,-46,1.0), bankR=dots(8.6,20.5,-46,1.0);
  const stand=(x,y)=>{bankL.position.set(-x,y,-46);bankR.position.set(x,y,-46)};
  const banks=(l,r=l)=>{for(const [b,k] of [[bankL,l],[bankR,r]]){b.visible=true;b.userData.mat.color.set(0xe6f1ff).multiplyScalar(.03+11*k)}};
  const rain=(t,far,near,o={})=>{const a=rainFar.userData.u,b=rainNear.userData.u,c=camera.position;a.fall.value=t*(o.speed||10);a.len.value=o.len||.55;a.power.value=far;a.at.value.set(c.x,c.y+5,c.z-22);b.fall.value=t*(o.near||8)+3;b.len.value=o.nlen||.34;b.power.value=near;b.at.value.set(c.x,c.y,c.z-2)};

  // ---- the squad: a wedge with its front man missing
  const at=[[-1.5,-2.5],[-.84,-1.25],[0,0],[.84,-1.25],[1.5,-2.5]];
  const squad=[man(10,'tall'),man(1,'fold'),man(12,'ball'),man(7,'hips'),man(4,'tall')];
  squad.forEach((m,i)=>{m.g.position.set(at[i][0],0,at[i][1]);m.g.rotation.y=Math.PI-at[i][0]*.09});
  const beams=at.map(([x,z])=>shaft(x,z,2.3,15));
  const ORDER=[1,3,0,4];      // who is lit on which beat
  const hideAll=()=>{squad.forEach(m=>m.g.visible=false);beams.forEach(b=>b.set(0,0));ball.visible=false;bankL.visible=bankR.visible=false;foilFar.visible=foilNear.visible=false};
  const slam=(f,at,hold=.5)=>f<at?0:hold+(1-hold)*Math.exp(-(f-at)/5)+(f-at<3&&(f-at)%2?-.35:0);  // a lamp that hits, flickers once and stays
  const passer=man(12,'thrown'); 

  // the man who takes the spot: he walks, then he stands
  const W=(()=>{const g=new THREE.Group(),look=A.look({offence:true,number:12,bulk:1}),r=A.running(look,false);g.add(r.body,grounded());scene.add(g);g.visible=false;const s=A.still(Math.PI,12);const pose=A.standing(look,POSE.tall);const hold=pose.userData.stance;return {g,r,s,hold}})();
  // (the body made only for its stance must not be drawn)
  const solo=man(12,'tall');
  const cheer=[man(12,'up'),man(1,'up'),man(7,'up')]; cheer.forEach((m,i)=>{m.g.position.set([0,-1.02,1.02][i],0,[0,-1.7,-1.7][i]);m.g.rotation.y=Math.PI});
  // five footballs, five spots: the last one is the ball of the other shots
  const PUT=[[-.53,-1.15],[-.31,-.48],[0,0],[.31,-.48],[.53,-1.15]], GONE=[18,30,1e9,24,36];       // the picture on which each is taken
  const row=PUT.map((p,i)=>{if(i===2)return ball;const b=ball.clone(true);b.visible=false;scene.add(b);return b});
  const place=(i,x,z,w)=>{const b=beams[i];b.m.position.x=x;b.m.position.z=z-.35;b.m.scale.x=w;b.spot.position.set(x,15,z+.3);b.spot.target.position.set(x,0,z);b.spot.angle=w<1?.021:.085};
  const under=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d'),q=g.createRadialGradient(64,64,4,64,64,62);q.addColorStop(0,'rgba(0,6,4,.95)');q.addColorStop(.38,'rgba(0,6,4,.72)');q.addColorStop(1,'rgba(0,6,4,0)');g.fillStyle=q;g.fillRect(0,0,128,128);
    const m=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c),transparent:true,depthWrite:false,fog:false});return PUT.map(([x,z],i)=>{const p=new THREE.Mesh(new THREE.PlaneGeometry(.36,.23).rotateX(-Math.PI/2),m.clone());p.position.set(x,.016+i*.0004,z);p.rotation.y=.02;p.renderOrder=3;p.visible=false;scene.add(p);return p})})();
  const RED=new THREE.Color(1,.20,.10), COLD=beams[2].m.material.uniforms.c.value.clone(), COLDSPOT=beams[2].spot.color.clone();
  // a runner with the ball tucked under his right arm
  const R=(()=>{const g=new THREE.Group(),look=A.look({offence:true,number:4,bulk:1}),r=A.running(look,false);g.add(r.body,grounded());scene.add(g);g.visible=false;return {g,r,s:A.still(Math.PI,4),n:-1}})();
  function run(n){if(n<R.n){R.n=-1;Object.assign(R.s,A.still(Math.PI,4))}while(R.n<n){if(R.n<0)for(let i=0;i<30;i++)A.step(R.s,0,7.2,Math.PI,0,1/30);R.n++;A.step(R.s,0,7.2,Math.PI,0,1/36);A.ready(R.r);A.move(R.r,R.s,Math.PI,false,0);const a=R.r.arms[1];A.handTo(a,.17,a.arm.position.y-.24,a.arm.position.z-.27,.8,-.7,.35,1)}}
  let walked=null;
  function walkTo(n){ // n pictures into the walk: from z=-4.2 to 0 in 40 pictures, then still
    if(walked===null||n<walked.n){walked={n:-1,z:-4.1,v:1.5};Object.assign(W.s,A.still(Math.PI,12))}
    while(walked.n<n){walked.n++;const left=-walked.z,v=Math.min(2.9,Math.sqrt(Math.max(0,2*3.4*left)));walked.v+=(v-walked.v)*.35;if(left<.03)walked.v=0;walked.z=Math.min(0,walked.z+walked.v/30);A.step(W.s,0,walked.v,Math.PI,0,1/30);
      A.ready(W.r);A.move(W.r,W.s,Math.PI,false,0);const st=ease(1-walked.v/1.3);walked.st=(walked.st||0)+(st-(walked.st||0))*.3;if(walked.st>.01){A.hold(W.r,W.hold,walked.st);W.r.body.rotation.x*=1-walked.st;W.r.body.rotation.z*=1-walked.st;W.r.body.position.y*=1-walked.st}}
    W.g.position.z=walked.z;
  }
  const project=(x,y,z)=>{camera.updateProjectionMatrix();camera.updateMatrixWorld();const p=V(x,y,z).project(camera);return [p.x*.5+.5,.5-p.y*.5]};

  return {
    // 1. The ball hangs in the rain, then comes for the lens.                                   48 pictures
    hook:{hide(){hideAll();passer.g.visible=false},show(){hideAll();passer.g.visible=true;ball.visible=true},frame(f){
      const k=clamp((f-26)/21), t=f/30, d=lerp(1.12,.80,out(f/30))-Math.pow(k,3.2)*.70;
      const wob=Math.sin(f*.09)*.012; camera.fov=50; aim(Math.sin(f*.05)*.02,1.5,0,0,1.86,-10); camera.rotateZ(.05-.06*k);
      stand(8.9,20.5); passer.g.position.set(-.35,0,-8.2); passer.g.rotation.y=Math.PI-.12;
      ball.position.set(lerp(.03,0,k)+wob,lerp(1.375,1.5+.17*.1,ease(k)),-d); ball.rotation.set(lerp(.30,.04,k),lerp(.46,.05,k),0,'YXZ'); ball.children[0].rotation.z=.9+f*.05+Math.pow(k,2)*8;
      light(1.05,4.2,.75); lamps(.7); stands(.85); banks(.5+.5*k);
      const s=.25+k*3; rain(f/30*s*.4+1,1,.9+k,{len:.12+k*.7,nlen:.035+k*.5,speed:6,near:3});
      return {front:['ball','rain'],blur:lerp(7.5,11,k),bloom:1.05,expo:1.15,cut:1.3,frontBlur:k>.75?(k-.75)*26:0}}},
    // 1b. What an ambassador gets. First his helmet comes up out of the dark, straight on.         48 pictures
    perk1:{hide(){hideAll();solo.g.visible=false},show(){hideAll();solo.g.visible=true},frame(f){
      const t=f/30+31,k=out(f/48,2); stand(13.2,24.5); solo.g.position.set(0,0,0); solo.g.rotation.y=Math.PI; nod(solo,.62*(1-out((f-1)/15)));
      camera.fov=30; aim(lerp(.10,-.10,f/48),lerp(1.30,1.36,k),lerp(3.75,3.25,k),0,lerp(2.02,1.99,k),0); light(.26,7.4,.20); lamps(.6); stands(.45); banks(.75+.4*Math.exp(-f/5)); rain(t,1,.5);
      return {front:['squad','rain'],blur:6,bloom:1.15,expo:1.12,cut:1.2}}},
    // 1c. Then his arms go up in gold.                                                            48 pictures
    perk2:{hide(){hideAll();cheer.forEach(m=>m.g.visible=false)},show(){hideAll();cheer.forEach(m=>m.g.visible=true)},frame(f){
      const t=f/30+34,k=out(f/48,2); stand(13.6,24); cheer.forEach((m,i)=>{nod(m,-.16+.10*Math.sin(f*.28+i*2));m.g.position.y=.035*Math.abs(Math.sin(f*.262+i*1.1))*(i?1:.7)});
      camera.fov=36; aim(lerp(.35,.05,k),.62,lerp(6.7,6.1,k),0,1.86,-.6); light(.62,6.4,.32); lamps(.6); stands(.55); banks(.8+.4*Math.exp(-f/5)); rain(t,.55,.22);
      foilFar.visible=foilNear.visible=true; for(const [m,z,g] of [[foilFar,-1.2,1.5],[foilNear,camera.position.z-1.6,1.15]]){const u=m.userData.u;u.t.value=2+f/30;u.at.value.set(0,z<0?3.2:1.7,z);u.power.value=g;u.burst.value=1-k}
      return {front:['squad','rain','foil'],blur:0,bloom:1.15,expo:1.14,cut:1.15}}},
    // 1d. Five balls, and somebody keeps taking them: one is left.                                48 pictures
    few:{hide(){hideAll();row.forEach(b=>{b.visible=false;b.scale.set(1,1,1)});under.forEach(p=>p.visible=false);at.forEach(([x,z],i)=>place(i,x,z,1));beams[2].m.material.uniforms.c.value.copy(COLD);beams[2].spot.color.copy(COLDSPOT)},
     show(){hideAll();PUT.forEach(([x,z],i)=>place(i,x,z,.27))},frame(f){
      const t=f/30+37,k=out(f/48,2),last=clamp((f-36)/5),pulse=f<36?0:Math.exp(-((f-36)%6)/2.5); stand(13.2,24.5);
      camera.fov=34; aim(lerp(.16,-.02,k),lerp(.52,.44,k),lerp(3.3,2.72,k),0,lerp(.47,.42,k),0);
      row.forEach((b,i)=>{const q=f-GONE[i],[x,z]=PUT[i],u=Math.max(0,q)/5; b.visible=q<7; under[i].visible=q<4; under[i].material.opacity=1-Math.min(1,u*1.6); b.position.set(x+Math.sign(x)*u*u*.10,.086+Math.pow(u,1.7)*1.9,z); b.rotation.set(0,[1.95,1.8,1.32,1.2,1.05][i]+u*.4,u*.9*Math.sign(x)); b.children[0].rotation.z=[-.2,.25,.12,-.1,.3][i]+u*4; b.scale.setScalar(1)});
      beams.forEach((b,i)=>b.set(i===2?.80+.25*last+.45*pulse:f<GONE[i]?.80:.80*Math.exp(-(f-GONE[i])/1.4),t));
      beams[2].m.material.uniforms.c.value.lerpColors(COLD,RED,last); beams[2].spot.color.lerpColors(COLDSPOT,new THREE.Color(1,.42,.30),last);
      light(.17,4.2,.16); lamps(.3); stands(.34); banks(.55+.4*Math.exp(-f/5)); rain(t,.9,.45);
      return {front:['ball','rain'],blur:0,bloom:1.15,expo:1.15,cut:1.15}}},
    // 2. Four lamps, four players. The spot in front stays dark.                                96 pictures
    lineup:{hide:hideAll,show(){hideAll();ball.visible=true},frame(f){
      stand(9.4,19.5); const t=f/30, beat=[12,24,36,48].map(a=>slam(f,a,.42)); ORDER.forEach((w,i)=>{squad[w].g.visible=f>=[12,24,36,48][i];beams[w].set(beat[i]*.8,t);nod(squad[w],.52*(1-out((f-[12,24,36,48][i]-2)/16)))}); beams[2].set(0,t);
      const on=beat.reduce((a,b)=>a+(b>0?1:0),0)/4, z=lerp(10,8.9,ease(f/96)); camera.fov=36; aim(lerp(-.25,.12,f/96),.62,z,0,1.98,-1.5);
      ball.position.set(0,.088,.0);ball.rotation.set(0,1.25,0);ball.children[0].rotation.z=.2; ball.visible=false;
      light(.10+.10*on,5.4*Math.min(1,on+.0),.05+.13*on); lamps(.05+.12*on); stands(.10+.22*on); banks(slam(f,12,.55),slam(f,24,.55));
      rain(t+2,.35+.7*on,.5); return {front:['squad','rain'],blur:0,bloom:1.1,expo:1.12,cut:1.2,frontLook:{expo:1.2}}}},
    // 3a. Down to the turf: the ball waits in its own light, the others stand behind it.        96 pictures
    spot:{hide:hideAll,show(){hideAll();squad.forEach((m,i)=>{m.g.visible=i!==2;nod(m,0)});ball.visible=true},frame(f){
      const t=f/30+4, k=ino(f/96); stand(lerp(18.5,10,ease(k*1.25)),lerp(23,21,k)); camera.fov=lerp(40,34,k); aim(lerp(.62,.10,k),lerp(.52,.20,k),lerp(4.6,2.35,k),lerp(.05,0,k),lerp(1.35,.60,k),-1);
      ball.position.set(0,.086,0);ball.rotation.set(0,lerp(1.0,1.32,f/96),0);ball.children[0].rotation.z=.12;
      beams.forEach((b,i)=>b.set(i===2?slam(f,0,.95)*1.15:.22,t)); light(.16,4.6,.16); lamps(.16); stands(.3); banks(.5);
      rain(t,1,.55); return {front:['ball','rain','squad'],blur:0,bloom:1.15,expo:1.15,cut:1.15,track:project(0,.55,0)}}},
    // 4. Behind the three things ambassadors do.
    back:{hide(){hideAll();solo.g.visible=false},show(){hideAll();solo.g.visible=true},frame(f){
      const t=f/30+9,k=ease(f/72); stand(9.2,19); solo.g.position.set(0,0,0); solo.g.rotation.y=.10; nod(solo,lerp(.38,-.10,ease((f-4)/26)));
      camera.fov=34; aim(lerp(.9,.25,k),lerp(1.0,.86,k),lerp(4.3,3.7,k),0,1.62,0); light(.42,7.2,.30); lamps(.6); stands(.5); banks(.85); rain(t,1,.5);
      return {front:['squad','rain'],blur:5,bloom:1.15,expo:1.12,cut:1.2}}},
    helmet:{hide(){hideAll();solo.g.visible=false},show(){hideAll();solo.g.visible=true},frame(f){
      const t=f/30+12,a=lerp(.98,.62,ease(f/84)); stand(8.6,17); solo.g.position.set(0,0,0); solo.g.rotation.y=Math.PI; nod(solo,lerp(.22,.02,out(f/30)));
      camera.fov=27; aim(Math.sin(a)*2.7,1.55,Math.cos(a)*2.7,0,1.60,0); light(.30,7,.2); lamps(.5); stands(.4); banks(.7); rain(t,1,.5);
      return {front:['squad','rain'],blur:7,bloom:1.1,expo:1.02,cut:1.2}}},
    // 5. Someone walks out of the dark and takes the spot.                                      96 pictures
    take:{hide(){hideAll();W.g.visible=false},show(){hideAll();squad.forEach((m,i)=>{m.g.visible=i!==2;m.g.position.set(at[i][0],0,at[i][1]);m.g.rotation.y=Math.PI-at[i][0]*.09;nod(m,0)});W.g.visible=true},frame(f){
      stand(9,18.5); const t=f/30+18, hit=48; walkTo(f); const on=f<hit?0:1, pop=f<hit?0:Math.exp(-(f-hit)/7);
      camera.fov=36; aim(lerp(-.5,0,ease(f/70)),lerp(.95,.66,ease(f/60)),lerp(7.2,7.9,ease(f/96)),0,lerp(1.7,1.98,ease(f/70)),-1.2);
      beams.forEach((b,i)=>b.set(i===2?(f<hit?.55:.75+pop*.7):f<hit?.12:.42+pop*.4,t)); light(lerp(.13,.55,on),4.4+on*1.6+pop*2,lerp(.12,.34,on)); lamps(.12+.4*on+pop*.4); stands(.24+.3*on+pop*.3); banks(.35+.5*on+pop*.4);
      rain(t,1,.5); return {front:['squad','rain'],blur:0,bloom:1.1,expo:1.12,cut:1.2,track:project(0,2.22,W.g.position.z)}}},
    // 6. Soft lights in the rain, to stand behind the phone and the last card.
    sky:{hide:hideAll,show(){hideAll()},frame(f){stand(8.6,20); const t=f/30+22; camera.fov=44; aim(Math.sin(f*.012)*.5,1.2,2,Math.sin(f*.012)*.2,6.2,-12); light(.6,4,.5); lamps(.7); stands(.55); banks(.26); rain(t,.9,.35);
      return {blur:10,bloom:1.1,expo:.86,cut:1.3,vig:.8}}},
    full:{hide(){hideAll();W.g.visible=false},show(){hideAll();squad.forEach((m,i)=>{m.g.visible=i!==2;m.g.position.set(at[i][0],0,at[i][1]);m.g.rotation.y=Math.PI-at[i][0]*.09;nod(m,0)});W.g.visible=true;walkTo(95)},frame(f){
      stand(17.5,24); const t=f/30+26; walkTo(95+f); camera.fov=36; aim(lerp(.35,-.1,f/150),.6,lerp(8.6,9.1,ease(f/150)),0,2.75,-1.2);
      beams.forEach((b,i)=>b.set(i===2?.8:.42,t)); light(.55,6,.34); lamps(.55); stands(.5); banks(.6+.5*Math.exp(-f/6)); rain(t,1,.5);
      return {front:['squad','rain'],blur:0,bloom:1.12,expo:1.12,cut:1.2}}},
  };
}
