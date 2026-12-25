import {randomUUID} from 'node:crypto';

export function openGuestbook({wishes,photos,auth,json,body,invalid,clientIP}) {
  const visitors = new Map();
  function rateLimit(ip) {
    const now = Date.now();
    for (const [key,item] of visitors) if (item.until <= now) visitors.delete(key);
    const item = visitors.get(ip) || {until:now+60000,count:0};
    visitors.set(ip,item);
    if (++item.count > 15) invalid('Bạn gửi quá nhanh. Vui lòng thử lại sau một phút.',429);
  }

  return async function guestbook(req,res,pathname) {
    const admin = pathname.startsWith('/api/admin/');
    if (admin && !auth(req,res)) return;
    const [,id,photo] = pathname.match(/\/wishes(?:\/([a-f0-9-]{36})(\/photo)?)?$/) || [];
    if (!id && !pathname.endsWith('/wishes')) invalid('Không tìm thấy trang.',404);
    if (!id && req.method==='GET') {
      const entries=await wishes.list();
      return json(res,200,admin ? entries : entries.filter(e=>e.published));
    }

    if (!admin && !id && req.method==='POST') {
      rateLimit(clientIP(req));
      const input = await body(req,750000);
      const name = typeof input.name==='string' && input.name.trim();
      const message = typeof input.message==='string' && input.message.trim();
      if (!name || name.length>80 || !message || message.length>600)
        invalid('Vui lòng nhập tên (tối đa 80 ký tự) và lời chúc (tối đa 600 ký tự).');
      let bytes;
      if (input.photo) {
        const prefix='data:image/jpeg;base64,';
        if (typeof input.photo!=='string' || !input.photo.startsWith(prefix)) invalid('Ảnh không hợp lệ.');
        bytes=Buffer.from(input.photo.slice(prefix.length),'base64');
        if (bytes.length<32 || bytes.length>540000 || bytes.readUIntBE(0,3)!==0xffd8ff ||
            bytes.readUInt16BE(bytes.length-2)!==0xffd9) invalid('Ảnh không hợp lệ hoặc quá lớn.');
      }
      const entry={id:randomUUID(),name,message,photo:!!bytes,published:false,at:new Date().toISOString()};
      if (bytes) await photos.put(entry.id,bytes);
      try {
        await wishes.update(next=>{
          if (next.filter(e=>!e.published).length>=500) invalid('Sổ đang chờ Hưng duyệt. Vui lòng thử lại sau.',503);
          next.unshift(entry);
        });
      } catch(err) {
        if (bytes) await photos.remove(entry.id).catch(()=>{});
        throw err;
      }
      return json(res,201,{ok:true});
    }
    if (photo && req.method==='GET') {
      const entry=(await wishes.list()).find(e=>e.id===id && (admin || e.published));
      if (!entry?.photo) invalid('Không tìm thấy ảnh.',404);
      const bytes=await photos.get(entry.id);
      if (admin) return json(res,200,'data:image/jpeg;base64,'+bytes.toString('base64'));
      res.writeHead(200,{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
      return res.end(bytes);
    }
    if (admin && id && !photo && ['PATCH','DELETE'].includes(req.method)) {
      const remove=req.method==='DELETE';
      const published=remove ? false : (await body(req)).published;
      if (typeof published!=='boolean') invalid('Trạng thái không hợp lệ.');
      const entry=await wishes.update(next=>{
        const i=next.findIndex(e=>e.id===id);
        if (i<0) invalid('Không tìm thấy lời chúc.',404);
        if (remove) return next.splice(i,1)[0];
        next[i]={...next[i],published};
      });
      if (entry?.photo) await photos.remove(id);
      return json(res,200,{ok:true});
    }
    invalid('Phương thức không được hỗ trợ.',405);
  };
}
