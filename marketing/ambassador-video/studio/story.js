// The picture for the Instagram story: node story.js -> ../story.png (needs PORT=8766 node serve.js and, once, the backdrop:
// full:120 drawn 1620 wide, saved as ../frames/storypic/b.jpg and f.webp). The link sticker goes under the arrows, in Instagram.
const {chromium}=require('playwright');
(async()=>{const b=await chromium.launch(),p=await b.newPage({viewport:{width:1080,height:1920}});await p.goto('http://127.0.0.1:8766/story.html');await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(400);await p.screenshot({path:__dirname+'/../story.png'});await b.close()})();
