// Serves the studio, and the site's own files for anything it does not have itself.
const http=require('http'),fs=require('fs'),path=require('path');
const HERE=__dirname,REPO=process.env.REPO||path.resolve(HERE,'../../..');
const T={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.woff2':'font/woff2','.json':'application/json'};
http.createServer((q,r)=>{if(q.method==='POST'){const f=path.join(process.env.OUT||path.join(HERE,'..','frames'),path.normalize(new URL(q.url,'http://x').pathname.replace('/save/','')));fs.mkdirSync(path.dirname(f),{recursive:true});const w=fs.createWriteStream(f);q.pipe(w);w.on('finish',()=>{r.writeHead(200);r.end('ok')});return;}
 const u=decodeURIComponent(new URL(q.url,'http://x').pathname);

 if(u.startsWith('/frames/')){const f=path.join(HERE,'..',path.normalize(u));if(fs.existsSync(f)){r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'max-age=5'});return fs.createReadStream(f).pipe(r);}r.writeHead(404);return r.end();}
 for(const base of [HERE,REPO]){const f=path.normalize(path.join(base,u));if(f.startsWith(base)&&fs.existsSync(f)&&fs.statSync(f).isFile()){r.writeHead(200,{'Content-Type':T[path.extname(f)]||'application/octet-stream','Cache-Control':'no-store'});return fs.createReadStream(f).pipe(r);}}
 r.writeHead(404);r.end();}).listen(process.env.PORT||8765,'127.0.0.1');
