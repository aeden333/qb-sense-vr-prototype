// node compose.js from to : the finished pictures, type and all
const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const [,,a,b]=process.argv.map(Number);const dir=`${__dirname}/../frames/out`;fs.mkdirSync(dir,{recursive:true});const br=await chromium.launch();const p=await br.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>console.log('ERR',e.message));
await p.goto('http://127.0.0.1:8766/overlay.html');await p.waitForFunction('window.READY',null,{timeout:20000});const t=Date.now();
for(let f=a;f<b;f++){await p.evaluate(f=>window.render(f),f);await p.screenshot({path:`${dir}/o${String(f).padStart(4,'0')}.jpg`,type:'jpeg',quality:96})}
console.log(a,b,((Date.now()-t)/1000).toFixed(0)+'s');await br.close()})();
