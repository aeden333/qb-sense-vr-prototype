// node render.js shot:from:to[:step],shot:...   renders those pictures into ../frames/<shot>
const {chromium}=require('playwright');
(async()=>{const jobs=process.argv[2].split(',').map(j=>j.split(':'));
const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
for(const [n,from,to] of jobs){const p=await b.newPage();p.on('pageerror',e=>console.log('ERR',n,e.message));await p.goto(`http://127.0.0.1:8765/studio.html`);await p.waitForFunction('window.STUDIO',null,{timeout:240000});
const t=Date.now(),tracks={};for(let f=+from;f<+to;f++){const r=await p.evaluate(([n,f])=>window.shoot(n,f),[n,f]);if(r.track)tracks[f]=r.track}
require('fs').writeFileSync(`${__dirname}/../frames/${n}/track-${from}.json`,JSON.stringify(tracks));console.log(n,from,to,((Date.now()-t)/1000).toFixed(0)+'s');await p.close()}
await b.close();console.log('DONE')})();
