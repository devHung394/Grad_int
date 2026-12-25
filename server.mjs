import {createHandler} from './handler.mjs';
import {localStorageAt} from './storage.mjs';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const root=path.dirname(fileURLToPath(import.meta.url));
const port=Number(process.env.PORT||8080);
const password=process.env.ADMIN_PASSWORD||'';
if(password.length<12){console.error('Hãy đặt ADMIN_PASSWORD dài ít nhất 12 ký tự.');process.exit(1);}
const storage=await localStorageAt(process.env.DATA_DIR||path.join(root,'data'));
const handle=createHandler(storage,password);
const mime={'/QuocHung.png':'image/png','/style.css':'text/css; charset=utf-8','/app.js':'text/javascript; charset=utf-8','/world.js':'text/javascript; charset=utf-8','/fallback.js':'text/javascript; charset=utf-8','/hero.webp':'image/webp','/still.webp':'image/webp','/index.html':'text/html; charset=utf-8','/album-01.webp':'image/webp','/album-02.webp':'image/webp','/album-03.webp':'image/webp','/album-04.webp':'image/webp'};
http.createServer(async(req,res)=>{
  try {
    const {pathname}=new URL(req.url,'http://localhost');
    if (pathname.startsWith('/api/')) return await handle(req,res);
    if (!['GET','HEAD'].includes(req.method)) {res.writeHead(405);return res.end()}
    const asset=pathname==='/'||/^\/moi\/[a-z0-9-]+\/?$/.test(pathname)?'/index.html':pathname;
    if(!Object.hasOwn(mime,asset)){res.writeHead(404);return res.end('Không tìm thấy trang');}
    const bytes=await readFile(path.join(root,'dist',asset.slice(1)));res.writeHead(200,{'Content-Type':mime[asset],'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':'no-cache'});res.end(req.method==='HEAD'?undefined:bytes);
  }catch(e){console.error(e.message);if(!res.headersSent)res.writeHead(500);res.end()}
}).listen(port,()=>console.log('Máy chủ đã sẵn sàng: http://localhost:'+port));
