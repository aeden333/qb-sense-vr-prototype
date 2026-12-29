// Plays one real rep of Read & Throw on a clock we move by hand and keeps every picture.
const {chromium}=require('playwright');const fs=require('fs');
const [,,out='game1',seed='3',snapAt='24',throwAt='66',release='78',total='150',look='0']=process.argv;
(async()=>{const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const c=await b.newContext({viewport:{width:432,height:768},deviceScaleFactor:2.5});const p=await c.newPage();
p.on('pageerror',e=>console.log('ERR',e.message.slice(0,200)));
await p.addInitScript((seed)=>{localStorage.setItem('qbsense_graphics','high');localStorage.setItem('qbsense_winter','off');let s=+seed*7919+1;Math.random=()=>(s=(s*16807)%2147483647)/2147483647;},seed);
await p.route('**/*',r=>{const u=r.request().url();if(u.startsWith('http://127.0.0.1'))return r.continue();const m=u.match(/three@0\.170\.0\/(.*)$/);if(m)return r.fulfill({path:__dirname+'/node_modules/three/'+m[1],contentType:'text/javascript',headers:{'access-control-allow-origin':'*'}});r.abort()});
await p.clock.install({time:new Date('2026-10-09T20:00:00')});
await p.goto('http://127.0.0.1:8765/read-throw.html?guest=1');
for(let i=0;i<40;i++){await p.clock.runFor(100);await p.waitForTimeout(60);}
await p.evaluate(()=>{const g=[...document.querySelectorAll('button')].find(b=>b.textContent.trim()==='Got it');if(g)g.click();
 const s=document.createElement('style');s.textContent='body>*:not(canvas){visibility:hidden!important}body>* *{visibility:hidden!important}';document.head.append(s)});
await p.clock.pauseAt(new Date(await p.evaluate(()=>Date.now())+300));
const dir=`${__dirname}/../frames/${out}`;fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
const canvas=p.locator('body>canvas').first();
for(let f=0;f<+total;f++){
 if(f===+snapAt){await p.keyboard.press('Space')}
 if(f===+throwAt){await p.keyboard.down('Space')}
 if(f===+release){await p.keyboard.up('Space')}
 await p.clock.runFor(f%3===2?34:33);
 await p.screenshot({path:`${dir}/b${String(f).padStart(4,'0')}.jpg`,type:'jpeg',quality:92});
}
await b.close()})();
