import {timingSafeEqual} from 'node:crypto';
import {openGuestbook} from './wishes.mjs';

export function createHandler(storage,password,{vercel=false}={}) {
  if (!password || password.length<12) throw Error('Cần đặt ADMIN_PASSWORD dài ít nhất 12 ký tự.');
  const {guests}=storage;
  const clientIP=req=> (vercel && req.headers['x-vercel-forwarded-for']?.split(',')[0]) || req.socket?.remoteAddress || 'unknown';
  function invalid(message, status = 400) {
    throw Object.assign(new Error(message), {status});
  }
  const equal=(a,b)=>{const aa=Buffer.from(a),bb=Buffer.from(b);return aa.length===bb.length&&timingSafeEqual(aa,bb)};
  const slugify=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'khach-moi';
  const clean=(v,max)=>typeof v==='string'?v.trim().slice(0,max):'';
  const json=(res,status,value)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(value));};
  async function body(req, limit = 12000) {
    if (req.body !== undefined) {
      const raw=Buffer.isBuffer(req.body) ? req.body.toString('utf8') :
        typeof req.body==='string' ? req.body : JSON.stringify(req.body);
      if (Buffer.byteLength(raw)>limit) invalid('Dữ liệu quá lớn.',413);
      try { return JSON.parse(raw) ?? {} } catch { invalid('Dữ liệu không đúng định dạng.') }
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > limit) invalid('Dữ liệu quá lớn.', 413);
      chunks.push(chunk);
    }
    try {
      return JSON.parse(Buffer.concat(chunks).toString('utf8')) ?? {};
    } catch {
      invalid('Dữ liệu không đúng định dạng.');
    }
  }
  const attempts=new Map();
  function auth(req,res){const now=Date.now(),key=clientIP(req);if(attempts.size>1000)for(const [k,v] of attempts)if(v.until<now)attempts.delete(k);let a=attempts.get(key);if(a&&a.until>now&&a.count>=12){json(res,429,{error:'Quá nhiều lần đăng nhập. Hãy thử lại sau một phút.'});return false;}if(equal(req.headers.authorization||'','Bearer '+password)){attempts.delete(key);return true;}if(!a||a.until<now)a={count:0,until:now+60000};a.count++;attempts.set(key,a);json(res,401,{error:'Mật khẩu quản trị chưa đúng.'});return false;}
  const guestbook=openGuestbook({...storage,auth,json,body,invalid,clientIP});
  return async function handle(req,res) {
    try {
      const url=new URL(req.url,'http://localhost');const pathname=url.pathname;
      if (/^\/api\/(admin\/)?wishes(\/|$)/.test(pathname)) return await guestbook(req,res,pathname);
      if(pathname==='/api/health'&&req.method==='GET')return json(res,200,{mode:'invitation-server'});
      if(pathname==='/api/admin/guests'||pathname.startsWith('/api/admin/guests/')){
        if(!auth(req,res))return;
        if(pathname==='/api/admin/guests'&&req.method==='GET')return json(res,200,await guests.list());
        if(pathname==='/api/admin/guests'&&req.method==='POST'){
          const input = await body(req, 256000);
          const batch = Array.isArray(input);
          const rows = batch ? input : [input];
          if (!rows.length || rows.length > 500) invalid('Mỗi lần nhập từ 1 đến 500 khách.');
          const records = await guests.update(next => {
            const used = new Set(next.map(g => g.slug));
            return rows.map(row => {
              const name = clean(row?.name, 81);
              if (!name || name.length > 80) invalid('Tên khách cần từ 1 đến 80 ký tự.');
              const base = slugify(name);
              let slug = base, i = 2;
              while (used.has(slug)) slug = base + '-' + i++;
              used.add(slug);
              const record = {name, slug, message: clean(row.message,360), tag: clean(row.tag,40) || 'Khác'};
              next.push(record);
              return record;
            });
          });
          return json(res,201,batch ? records : records[0]);
        }
        if (/^\/api\/admin\/guests\/[a-z0-9-]+$/.test(pathname) && req.method === 'DELETE') {
          await guests.update(next => {
            const i = next.findIndex(g => g.slug === pathname.split('/').at(-1));
            if (i < 0) invalid('Không tìm thấy thư.',404);
            next.splice(i,1);
          });
          return json(res,200,{ok:true});
        }
        return json(res,405,{error:'Phương thức không được hỗ trợ.'});
      }
      const guestMatch=pathname.match(/^\/api\/guest\/([a-z0-9-]+)$/);
      if(guestMatch&&req.method==='GET'){const g=(await guests.list()).find(item=>item.slug===guestMatch[1]);return g?json(res,200,{name:g.name,message:g.message}):json(res,404,{error:'Không tìm thấy thư.'});}
      const rsvpMatch=pathname.match(/^\/api\/rsvp\/([a-z0-9-]+)$/);
      if (rsvpMatch && req.method === 'POST') {
        const input = await body(req), choice = clean(input.choice,80);
        if (!['Mình sẽ tham dự.','Mình chưa chắc chắn.','Mình không thể tham dự.'].includes(choice))
          invalid('Phản hồi không hợp lệ.');
        await guests.update(next => {
          const g = next.find(item => item.slug === rsvpMatch[1]);
          if (!g) invalid('Không tìm thấy thư.',404);
          g.rsvp = {name:clean(input.name,80)||g.name, choice, wish:clean(input.wish,400), at:new Date().toISOString()};
        });
        return json(res,200,{ok:true});
      }
      return json(res,404,{error:'Không tìm thấy API.'});
    } catch(e) {
      if(!e.status) console.error(e.message);
      if(res.headersSent) return res.end();
      return json(res,e.status||500,{error:e.status?e.message:'Máy chủ không thể xử lý yêu cầu. Vui lòng thử lại.'});
    }
  };
}
