const {chromium}=require('playwright');
(async()=>{const list=process.argv[2].split(',').map(Number);const b=await chromium.launch();const p=await b.newPage({viewport:{width:1080,height:1920}});p.on('pageerror',e=>console.log('ERR',e.message));p.on('console',m=>console.log('>',m.text()));
await p.goto(`http://127.0.0.1:${process.env.PORT||8766}/overlay.html`);await p.waitForFunction('window.READY',null,{timeout:20000});
for(const f of list){await p.evaluate(f=>window.render(f),f);await p.screenshot({path:`${__dirname}/../look/o${f}.png`})}await b.close()})();
