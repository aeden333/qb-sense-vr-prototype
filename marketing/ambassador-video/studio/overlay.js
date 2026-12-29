// Type, graphics and cuts. render(f) draws picture f of 1152 (30 a second; a beat is 12, a bar 48).
const F='/frames/', $=(id)=>document.getElementById(id), pad=n=>String(n).padStart(4,'0');
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)), lerp=(a,b,k)=>a+(b-a)*k, ease=k=>{k=clamp(k);return k*k*(3-2*k)}, out=(k,p=3)=>1-Math.pow(1-clamp(k),p);
const back=(k,s=1.7)=>{k=clamp(k)-1;return 1+(s+1)*k*k*k+s*k*k};
const IG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.3" cy="6.7" r=".7" fill="currentColor"/></svg>';
const LINK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3A4.5 4.5 0 0 0 13 4.600l-1.2 1.200"/><path d="M14 10a4.500 4.500 0 0 0-6.400 0l-3 3A4.500 4.500 0 0 0 11 19.400l1.200-1.200"/></svg>';
// a word that lands: big and soft, then sharp. "a" when it lands, "z" when it leaves
function hit(f,a,z=1e9,o={}){ const k=(f-a+3)/ (o.d||6); if(k<=0||f>=z+4)return 'opacity:0'; const s=lerp(o.from||1.42,1,out(k,3.2))+(f-a>3?Math.min(.05,(f-a)*.0007):0), e=clamp((f-z)/4), blur=(1-out(k,2))*(o.blur??16)+e*18;
  return `opacity:${(clamp(k*2.2)*(1-e)).toFixed(3)};transform:translateY(${(-e*46).toFixed(1)}px) scale(${(s+e*.05).toFixed(4)});filter:${blur>.2?`blur(${blur.toFixed(1)}px)`:'none'}` }
// a line that slides up from behind an edge
function rise(f,a,z=1e9){const k=out((f-a)/9,3.4),e=clamp((f-z)/4);return `opacity:${(clamp((f-a)/4)*(1-e)).toFixed(3)};transform:translateY(${((1-k)*44-e*30).toFixed(1)}px)`}
// red and cyan edges for a moment when it lands
const split=(f,a)=>{const k=Math.exp(-Math.max(0,f-a)/2.6)*13;return f>=a-3&&k>.4?`text-shadow:${k}px 0 0 rgba(255,60,80,.6),${-k}px 0 0 rgba(40,220,255,.7)`:''};
const T=(html,top,size,style='',cls='')=>`<div class="t ${cls}" style="top:${top}px;font-size:${size}px;${style}">${html}</div>`;
const shade=(css)=>`position:absolute;inset:0;background:${css}`;
const LOWER='linear-gradient(180deg,rgba(2,8,20,.0) 0%,rgba(2,8,20,0) 40%,rgba(2,8,20,.78) 61%,rgba(2,8,20,.93) 100%)';

const SCENES=[
{from:0,to:48,shot:'hook',draw(f){return{
  behind:T('AMBASSADORS',322,184,`transform:scale(${(f<5?1.07-f*.014:1+(f-5)*.0008).toFixed(4)})`+';'+split(f,1),'sh')+T('<span class="cy">WANTED.</span>',486,300,hit(f,20,1e9,{from:1.7})+';'+split(f,20),'sh'), shade:'linear-gradient(180deg,rgba(2,8,20,.58),rgba(2,8,20,.34) 40%,rgba(2,8,20,0) 58%)'}}},
{from:48,to:96,shot:'perk1',draw(f){return{shade:'linear-gradient(180deg,rgba(2,8,20,.50),rgba(2,8,20,.22) 45%,rgba(2,8,20,0) 60%)',
  behind:T('AMBASSADORS GET',262,96,hit(f,3,44,{from:1.15,blur:8})+';letter-spacing:.03em','sh')+T('FREE',372,470,hit(f,3,44)+';'+split(f,3),'sh')+T('<span class="cy">ACCESS.</span>',782,330,hit(f,12,44)+';'+split(f,12),'sh')}}},
{from:96,to:144,shot:'perk2',draw(f){return{shade:'linear-gradient(180deg,rgba(2,8,20,.62),rgba(2,8,20,.40) 34%,rgba(2,8,20,0) 52%)',
  behind:T('+ EARN',300,330,hit(f,1,44)+';'+split(f,1),'sh'),top:T('<span class="au">COMMISSION.</span>',598,206,hit(f,12,44,{from:1.5})+';'+split(f,12),'sh')}}},
{from:144,to:192,shot:'few',draw(f){const p=1+(f<24?0:.03*Math.exp(-((f-24)%6)/2.2));return{shade:'linear-gradient(180deg,rgba(2,8,20,.62),rgba(2,8,20,.42) 40%,rgba(2,8,20,0) 58%)',
  behind:T('SPOTS ARE',330,228,hit(f,1,44)+';'+split(f,1),'sh')+`<div style="transform-origin:50% 665px;transform:scale(${p.toFixed(4)})">`+T('<span class="rd">LIMITED.</span>',536,298,hit(f,12,44,{from:1.55})+';'+split(f,12),'sh')+'</div>'}}},
{from:192,to:288,shot:'lineup',draw(f){return{
  behind:T('QB SENSE HAS',628,124,hit(f,24,91,{from:1.2}),'sh')+T('<span class="cy">AMBASSADORS.</span>',756,184,hit(f,48,91,{from:1.3})+';'+split(f,48),'sh')}}},
{from:288,to:384,shot:'spot',draw(f){const n=f<48, t=TRACK.spot?.[f]||[.5,.5];return{
  behind:n?T('NOW WE WANT',318,140,hit(f,1,43,{from:1.2}),'sh')+T('<span class="cy">MORE.</span>',446,452,hit(f,12,43)+';'+split(f,12),'sh'):'',
  top:n?'':T('THIS SPOT',430,212,hit(f,48,93),'sh')+T('<span class="cy">IS OPEN.</span>',614,262,hit(f,60,93)+';'+split(f,60),'sh'), shade:n?'':'linear-gradient(180deg,rgba(2,8,20,.35),rgba(2,8,20,.35) 45%,rgba(2,8,20,0) 62%)'}}},
{from:384,to:432,pic:f=>F+'g11/b'+pad(8+f)+'.jpg',zoom:f=>1.30+f*.0012,draw(f){return{shade:'linear-gradient(180deg,rgba(3,9,22,.97) 0%,rgba(3,9,22,.88) 26%,rgba(3,9,22,.35) 42%,rgba(3,9,22,0) 56%)',
  top:`<div class="g brand" style="top:248px;${rise(f,1)}"><img src="/images/logo-mark.png" style="width:300px"><div class="w">QB <b>Sense</b></div></div>`+T('QUARTERBACK<br>TRAINING <span class="cy">IN 3D.</span>',560,148,hit(f,12,1e9,{from:1.2}),'sh')}}},
{from:432,to:456,pic:f=>F+'g23/b'+pad(1+f)+'.jpg',zoom:f=>1.42+f*.003,word:['READ.',0]},
{from:456,to:480,pic:f=>F+'g23/b'+pad(30+f)+'.jpg',zoom:f=>1.36+f*.003,word:['DECIDE.',0]},
{from:480,to:528,pic:f=>F+'g23/b'+pad(62+f)+'.jpg',zoom:f=>1.22+f*.002,word:['THROW.',1]},
{from:528,to:588,shot:'back',item:1,size:1.37,lift:-306,draw(f){return{shade:LOWER,top:eyebrow(f,1)+T('REP<br><span class="cy">QB SENSE.</span>',1116,204,hit(f,12,1e9,{from:1.25})+';'+split(f,12),'sh')+T('To your team and your followers.',1492,52,rise(f,20),'sub')}}},
{from:588,to:660,shot:'helmet',item:2,dim:.2,size:1.24,lift:-190,draw(f){const word='YOURNAME',n=clamp(Math.floor((f-12)/3),0,8),k=back((f-1)/12,1.2);return{shade:'linear-gradient(180deg,rgba(2,8,20,.30),rgba(2,8,20,.12) 37%,rgba(2,8,20,.84) 60%,rgba(2,8,20,.94))',
  top:eyebrow(f,99)+`<div class="code" style="top:${690+(1-k)*150}px;opacity:${clamp(f/5)};transform:perspective(1500px) rotateX(${(1-k)*22}deg) rotateY(${lerp(-7,5,f/72)}deg) scale(${1+f*.0006})"><label>Referral code</label><div class="box">${word.slice(0,n)}${f%14<9||n<8?'<i></i>':''}</div></div>`
  +T('GET YOUR<br><span class="cy">OWN CODE.</span>',1116,204,hit(f,12,1e9,{from:1.25})+';'+split(f,12),'sh')+T('Friends type it in when they sign up.',1492,52,rise(f,20),'sub')}}},
{from:660,to:720,pic:f=>F+'g5/b'+pad(18+f)+'.jpg',zoom:f=>1.24+f*.0012,item:3,draw(f){return{shade:'linear-gradient(180deg,rgba(2,8,20,.62) 0%,rgba(2,8,20,.12) 30%,rgba(2,8,20,0) 37%,rgba(2,8,20,.84) 60%,rgba(2,8,20,.95) 100%)',
  top:eyebrow(f,99)+T('GET MORE QB<span style="text-transform:none">s</span><br><span class="cy">MORE REPS.</span>',1130,188,hit(f,12,1e9,{from:1.25})+';'+split(f,12),'sh qbs')+T('11v11, 7v7 and flag.',1492,52,rise(f,20),'sub')}}},
{from:720,to:816,shot:'take',draw(f){const t=TRACK.take?.[f]||[.5,.42],k=back((f-6)/10,2);return{shade:f<48?'':'linear-gradient(180deg,rgba(2,8,20,.55),rgba(2,8,20,.42) 36%,rgba(2,8,20,0) 52%)',
  behind:T('TAKE',352,262,hit(f,48,1e9)+';'+split(f,48),'sh')+T('<span class="cy">THE SPOT.</span>',580,262,hit(f,54,1e9)+';'+split(f,54),'sh')+T('<span class="rd">BEFORE IT’S GONE.</span>',822,132,hit(f,66,1e9,{from:1.4})+';'+split(f,66),'sh'),
  top:f>=5?`<div class="tag" style="left:${t[0]*1080}px;top:${t[1]*1920-(f<48?92:92)}px;transform:translateX(-50%) scale(${Math.max(0,k)*(1+.35*Math.exp(-Math.max(0,f-48)/4)*(f>=48))});opacity:${f<48?1:1-clamp((f-49)/4)}">YOU</div>`:''}}},
{from:816,to:1008,shot:'sky',draw:apply},
{from:1008,to:1152,shot:'full',size:1.13,lift:122,draw(f){const p=1+.02*Math.sin(Math.max(0,f-64)/12*Math.PI*.5);return{shade:'linear-gradient(180deg,rgba(2,8,20,.45),rgba(2,8,20,.30) 50%,rgba(2,8,20,0) 68%)',
  top:`<div class="g brand" style="top:228px;gap:18px;${rise(f,3)}"><img src="/images/logo-mark.png" style="width:240px"><div class="w" style="font-size:62px">QB <b>Sense</b></div></div>`
  +T('BECOME AN',474,118,hit(f,1,1e9,{from:1.2}),'sh')+T('<span class="cy">AMBASSADOR.</span>',590,194,hit(f,12,1e9,{from:1.3})+';'+split(f,12),'sh')
  +T('FREE ACCESS <span class="au">+ COMMISSION</span>',794,92,hit(f,24,1e9,{from:1.2,blur:8}),'sh')
  +`<div class="t" style="font-size:0;top:910px;${hit(f,36,1e9,{from:1.5})}"><div class="lim">SPOTS ARE LIMITED</div></div>`
  +`<div class="t" style="font-size:0;top:1050px;${hit(f,48,1e9,{from:1.2,blur:8})}"><div class="pill" style="transform:scale(${p})">${IG}<span>FORM LINK IN OUR STORY</span></div></div>`+T('@qbsense_',1194,58,rise(f,56)+';line-height:1;text-transform:none;font-family:B;font-weight:700;letter-spacing:0','sh')}}},
];
function eyebrow(f,a){return T('AS AN AMBASSADOR',1030,58,(a===1?rise(f,2):'')+';letter-spacing:.17em;text-indent:.17em;font-weight:700','sh')}
SCENES.forEach(s=>{if(s.word)s.draw=f=>({shade:'linear-gradient(180deg,rgba(3,9,22,.90) 0%,rgba(3,9,22,.62) 28%,rgba(3,9,22,.10) 48%,rgba(3,9,22,0) 60%)',top:T(s.word[1]?`<span class="cy">${s.word[0]}</span>`:s.word[0],340,346,hit(f,2,1e9,{d:4,from:1.25})+';'+split(f,1),'sh')})});

const TILES=['drill-blitz','drill-pocket','drill-read','drill-two','drill-red','drill-order'];
function apply(f){
  const OPEN=48,up=back(f/16,1.0),y=lerp(2000,574,up),step=f<OPEN?1:f<96?2:3;
  const a=[540,574+16+118+38+46+118];                       // the middle of the profile picture on the screen
  const open=out((f-OPEN)/9,3),in1=clamp((f-24)/9),press1=f>=36&&f<44;
  const taps=[96,120,144,168].map(t=>f-t).filter(d=>d>=-1&&d<18), press3=taps.some(d=>d>=0&&d<6);
  const sk=back((f-66)/10,2.2), beat=1+.035*Math.max(0,Math.sin((f-78)/12*Math.PI))*(f>80), sy=1136;
  const tapAt=(x,y,o,s)=>`<div class="tap" style="left:${x}px;top:${y}px;opacity:${o};transform:scale(${s})"></div>`;
  const rip=(x,y,d,c='#fff')=>{const k=out(d/16,2);return `<div class="rip" style="left:${x-60-140*k}px;top:${y-60-140*k}px;width:${120+280*k}px;height:${120+280*k}px;opacity:${(1-k).toFixed(2)};border-color:${c}"></div>`};
  const prof=`<div class="prof"><div class="top">qbsense_</div><div class="ava" style="transform:scale(${1+.05*Math.sin(f/12*Math.PI)*(f<OPEN)-(press1?.07:0)})"><div class="ring" style="transform:rotate(${f*4}deg)"></div><img src="/icon-512.png"></div><h4>QB Sense</h4><p>Quarterback training in 3D</p><div class="btns"><div>Follow</div><div>Message</div></div><div class="grid">${TILES.map(t=>`<i style="background-image:url(/images/${t}.jpg)"></i>`).join('')}</div></div>`;
  const story=open>0?`<div class="story" style="clip-path:circle(${lerp(6,150,open)}% at 50% 25.500%);transform:scale(${lerp(.86,1,open)})"><img class="bg" style="transform-origin:50% 0;transform:scale(1.15)" src="${F}story.jpg"><div style="${shade('linear-gradient(180deg,rgba(2,8,20,.75),rgba(2,8,20,.25) 40%,rgba(2,8,20,0) 60%,rgba(2,8,20,.55))')}"></div>
    <div class="bars"><i><b style="width:${clamp((f-OPEN)/150)*100}%"></b></i></div><div class="who"><img src="/icon-512.png">qbsense_</div>
    <div class="t" style="left:0;width:598px;top:226px;font-size:102px" >AMBASSADORS<br><span class="cy">WANTED.</span></div><div class="t" style="left:0;width:598px;top:414px;font-size:46px;letter-spacing:.01em">FREE ACCESS <span class="au">+ COMMISSION</span></div><div class="t" style="left:0;width:598px;top:468px;font-size:0"><div class="lim" style="font-size:44px;padding:9px 22px 11px;border-radius:12px">SPOTS ARE LIMITED</div></div>
    ${f>=63?`<div class="stk" style="top:${sy-574-16-0+0}px;transform:translateX(-50%) scale(${(Math.max(0,sk)*beat*(press3?.93:1)).toFixed(3)})">${LINK}APPLY HERE</div>`:''}</div>`:'';
  const tx=540, ty=sy+48+0;
  return {shade:'linear-gradient(180deg,rgba(2,8,20,.72),rgba(2,8,20,.30) 40%,rgba(2,8,20,.35))',
   top:(f<44?T('WANT IN?',226,250,hit(f,2,40)+';'+split(f,2),'sh'):T('THE FORM IS IN<br><span class="cy">OUR STORY.</span>',196,150,hit(f,48,1e9,{from:1.2})+';'+split(f,48),'sh'))
   +`<div class="phone" style="top:${y}px;transform:perspective(2400px) rotateY(${lerp(-9,0,out(f/40))+Math.sin(f/40)*1.6}deg) scale(${1+f*.00012})"><div class="isl"></div><div class="scr">${prof}${story}</div></div>`
   +(f>=24&&f<54?tapAt(lerp(700,a[0]+34,ease(in1)),lerp(1500,a[1]+34,ease(in1)),clamp((f-24)/5)*(1-clamp((f-48)/5)),press1?.8:1):'')+(f>=36&&f<52?rip(a[0],a[1],f-36):'')
   +(f>=84?tapAt(lerp(790,tx+178,ease((f-84)/11)),lerp(1560,ty+74,ease((f-84)/11)),clamp((f-84)/5),press3?.8:1):'')+taps.filter(d=>d>=0).map(d=>rip(tx,ty,d,'#45DDF2')).join('')
   +`<div class="step" style="top:478px;${rise(f-(step===1?0:step===2?OPEN:96),step===1?14:0)}"><div><b>${step}</b>${['','Go to @qbsense_','Open our story','Tap the link and apply'][step]}</div></div>`};
}
const TRACK={}; for(const s of ['spot','take']){try{TRACK[s]=await(await fetch(F+s+'/track-0.json')).json()}catch(e){TRACK[s]={}}}
// how hard the picture jumps on each hit: [picture, pixels, light]
const HITS=[[20, 15, 0.16], [48, 34, 1], [60, 12, 0.08], [96, 26, 0.42], [108, 10, 0.06], [144, 20, 0.3], [156, 16, 0.1], [162, 6, 0.04], [168, 6, 0.04], [174, 6, 0.04], [180, 10, 0.06], [192, 10, 0.05], [204, 9, 0.1], [216, 9, 0.1], [228, 9, 0.1], [240, 14, 0.16], [288, 16, 0.22], [300, 16, 0.1], [348, 12, 0.08], [384, 14, 0.3], [432, 8, 0.07], [456, 8, 0.07], [480, 14, 0.12], [528, 14, 0.24], [588, 12, 0.18], [660, 12, 0.18], [768, 30, 0.62], [786, 14, 0.1], [816, 14, 0.24], [864, 8, 0.14], [1008, 28, 0.6], [1020, 12, 0.12], [1032, 8, 0.1]];
const loaded=(img,src)=>new Promise((ok,no)=>{if(img.dataset.s===src)return ok();img.dataset.s=src;img.onload=()=>ok();img.onerror=()=>no(new Error(src));img.src=src});
window.render=async(f)=>{
  const s=SCENES.find(s=>f>=s.from&&f<s.to), n=f-s.from, d=s.draw(n);
  const src=s.shot?`${F}${s.shot}/b${pad(n)}.jpg`:s.pic(n), front=s.shot&&s.shot!=='sky';
  $('fgwrap').style.display=front?'':'none';
  await Promise.all([loaded($('bg'),src),front?loaded($('fg'),`${F}${s.shot}/f${pad(f===47?46:n)}.webp`):0]);
  let x=0,y=0,l=0,z=0; for(const [at,px,li] of HITS){const q=f-at;if(q<0||q>16)continue;const e=Math.exp(-q/3.4);x+=px*e*Math.sin(q*2.3+at);y+=px*e*Math.cos(q*2.9+at*1.7);l+=li*Math.exp(-q/2.1);z+=px*.0011*e}
  const size=s.size||1,lift=s.lift?`translateY(${s.lift}px) `:'',zoom=(s.zoom?s.zoom(n):size), cut=Math.exp(-n/1.7)*(s.from&&!s.word?1:0);
  $('stage').style.transform=`translate(${x.toFixed(2)}px,${y.toFixed(2)}px) scale(${(1.004+Math.abs(x)*.0011+z).toFixed(4)})`;
  $('bg').style.transform=`${lift}scale(${(zoom*(1+cut*.05)).toFixed(4)})`; $('bg').style.transformOrigin=s.pic?'50% 76%':'50% 55%'; $('fg').style.transform=`${lift}scale(${(size*(1+cut*.07)*(f===47?1.5:1)).toFixed(4)})`;
  const bf=[s.pic?'saturate(1.12) contrast(1.10) brightness(1.03)':'',s.dim?`brightness(${1-s.dim*.35})`:'',cut>.08&&f!==48?`blur(${(cut*9).toFixed(1)}px)`:''].filter(Boolean).join(' '); $('bg').style.filter=bf||'none'; $('fg').style.filter=cut>.08&&f!==48?`blur(${(cut*7).toFixed(1)}px)`:'none';
  $('shade').style.background=d.shade||'none'; $('behind').innerHTML=d.behind||''; $('top').innerHTML=d.top||'';
  $('flash').style.opacity=Math.min(1,l).toFixed(3); $('flash').style.background=f>=48&&f<56?'#e9f8ff':'#dff2ff';
  $('dark').style.opacity=f>=950?((f-949)/11*.0).toFixed(3):0;
  await Promise.all([...document.querySelectorAll('#top img')].map(i=>i.decode().catch(()=>{})));
};
await Promise.all(['700 10px BC','800 10px BC','900 10px BC','500 10px B','600 10px B','700 10px B','300 10px M'].map(x=>document.fonts.load(x)));
window.READY=true;
