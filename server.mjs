import http from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { timingSafeEqual } from 'node:crypto';
const root=path.dirname(fileURLToPath(import.meta.url));
const port=Number(process.env.PORT||8080);
const password=process.env.ADMIN_PASSWORD||'';
if(password.length<12){console.error('Set ADMIN_PASSWORD to a strong password of at least 12 characters before running.');process.exit(1);}
const dataDir=process.env.DATA_DIR||path.join(root,'data');await mkdir(dataDir,{recursive:true});const dataPath=path.join(dataDir,'guests.json');
let guests=[];try{guests=JSON.parse(await readFile(dataPath,'utf8'));if(!Array.isArray(guests))throw Error('Invalid guest database');}catch(e){if(e.code!=='ENOENT')throw e;}
let queue=Promise.resolve();
function save(){const snapshot=JSON.stringify(guests,null,2);queue=queue.catch(()=>{}).then(async()=>{const tmp=dataPath+'.tmp';await writeFile(tmp,snapshot,{mode:0o600});await rename(tmp,dataPath);});return queue;}
const equal=(a,b)=>{const aa=Buffer.from(a),bb=Buffer.from(b);return aa.length===bb.length&&timingSafeEqual(aa,bb)};
const slugify=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'khach-moi';
const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
const mime={'/style.css':'text/css; charset=utf-8','/app.js':'text/javascript; charset=utf-8','/world.js':'text/javascript; charset=utf-8','/fallback.js':'text/javascript; charset=utf-8','/hero.webp':'image/webp','/still.webp':'image/webp','/index.html':'text/html; charset=utf-8','/album-01.webp':'image/webp','/album-02.webp':'image/webp','/album-03.webp':'image/webp','/album-04.webp':'image/webp'};
const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));};
async function body(req){let chunks=[],size=0;for await(const chunk of req){size+=chunk.length;if(size>12000)throw new Error('Dữ liệu quá lớn.');chunks.push(chunk);}return JSON.parse(Buffer.concat(chunks).toString('utf8'));}
const attempts=new Map();
function auth(req,res){const now=Date.now(),key=req.socket.remoteAddress||'unknown';if(attempts.size>1000)for(const [k,v] of attempts)if(v.until<now)attempts.delete(k);let a=attempts.get(key);if(a&&a.until>now&&a.count>=12){json(res,429,{error:'Quá nhiều lần đăng nhập. Hãy thử lại sau một phút.'});return false;}if(equal(req.headers.authorization||'','Bearer '+password)){attempts.delete(key);return true;}if(!a||a.until<now)a={count:0,until:now+60000};a.count++;attempts.set(key,a);json(res,401,{error:'Mật khẩu quản trị chưa đúng.'});return false;}
http.createServer(async(req,res)=>{
  try {
    const url=new URL(req.url,'http://localhost');const pathname=url.pathname;
    if(pathname==='/api/health'&&req.method==='GET')return json(res,200,{mode:'invitation-server'});
    if(pathname==='/api/admin/guests'||pathname.startsWith('/api/admin/guests/')){
      if(!auth(req,res))return;
      if(pathname==='/api/admin/guests'&&req.method==='GET')return json(res,200,guests);
      if(pathname==='/api/admin/guests'&&req.method==='POST'){
        const input=await body(req),name=clean(input.name,80),message=clean(input.message,360),tag=clean(input.tag,40)||'Khác';
        if(!name)return json(res,400,{error:'Tên khách mời không được để trống.'});
        const base=slugify(name);let slug=base,i=2;while(guests.some(g=>g.slug===slug))slug=base+'-'+i++;
        const record={name,message,tag,slug};guests.push(record);await save();return json(res,201,record);
      }
      if(pathname.startsWith('/api/admin/guests/')&&req.method==='DELETE'){const slug=pathname.split('/').at(-1);guests=guests.filter(g=>g.slug!==slug);await save();return json(res,200,{ok:true});}
      return json(res,405,{error:'Phương thức không được hỗ trợ.'});
    }
    const guestMatch=pathname.match(/^\/api\/guest\/([a-z0-9-]+)$/);
    if(guestMatch&&req.method==='GET'){const g=guests.find(item=>item.slug===guestMatch[1]);return g?json(res,200,{name:g.name,message:g.message}):json(res,404,{error:'Không tìm thấy thư.'});}
    const rsvpMatch=pathname.match(/^\/api\/rsvp\/([a-z0-9-]+)$/);
    if(rsvpMatch&&req.method==='POST'){const g=guests.find(item=>item.slug===rsvpMatch[1]);if(!g)return json(res,404,{error:'Không tìm thấy thư.'});const input=await body(req),choice=clean(input.choice,80);if(!['Mình sẽ tham dự.','Mình chưa chắc chắn.','Mình không thể tham dự.'].includes(choice))return json(res,400,{error:'Phản hồi không hợp lệ.'});g.rsvp={name:clean(input.name,80)||g.name,choice,wish:clean(input.wish,400),at:new Date().toISOString()};await save();return json(res,200,{ok:true});}
    if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'Phương thức không được hỗ trợ.'});
    const asset=pathname==='/'||/^\/moi\/[a-z0-9-]+\/?$/.test(pathname)?'/index.html':pathname;
    if(!Object.hasOwn(mime,asset)){res.writeHead(404);return res.end('Not found');}
    const bytes=await readFile(path.join(root,'dist',asset.slice(1)));res.writeHead(200,{'Content-Type':mime[asset],'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Cache-Control':asset==='/index.html'?'no-cache':'public,max-age=3600'});res.end(req.method==='HEAD'?undefined:bytes);
  }catch(e){console.error(e?.message||'Request error');if(!res.headersSent)json(res,400,{error:'Không thể xử lý yêu cầu.'});else res.end();}
}).listen(port,()=>console.log('Invitation server ready: http://localhost:'+port));
