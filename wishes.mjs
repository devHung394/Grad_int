import {randomUUID} from 'node:crypto';
import {readFile, writeFile, rename, unlink} from 'node:fs/promises';
import path from 'node:path';

export async function openGuestbook({dataDir,auth,json,body,invalid}) {
  const file = path.join(dataDir,'wishes.json');
  const photoPath = id => path.join(dataDir,'wish-'+id+'.jpg');
  let entries = [];
  try {
    entries = JSON.parse(await readFile(file,'utf8'));
    if (!Array.isArray(entries)) throw Error('Sổ lời chúc không hợp lệ.');
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }

  let queue = Promise.resolve();
  function commit(change) {
    const task = queue.then(async () => {
      const next = entries.slice();
      const result = await change(next);
      await writeFile(file+'.tmp',JSON.stringify(next),{mode:0o600});
      await rename(file+'.tmp',file);
      entries = next;
      return result;
    });
    queue = task.catch(()=>{});
    return task;
  }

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
    if (!id && req.method==='GET')
      return json(res,200,admin ? entries : entries.filter(e=>e.published));

    if (!admin && !id && req.method==='POST') {
      rateLimit(req.socket.remoteAddress);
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
      try {
        await commit(async next=>{
          if (next.filter(e=>!e.published).length>=500) invalid('Sổ đang chờ Hưng duyệt. Vui lòng thử lại sau.',503);
          if (bytes) await writeFile(photoPath(entry.id),bytes,{mode:0o600,flag:'wx'});
          next.unshift(entry);
        });
      } catch(err) {
        if (bytes && err.code!=='EEXIST') await unlink(photoPath(entry.id)).catch(()=>{});
        throw err;
      }
      return json(res,201,{ok:true});
    }
    if (photo && req.method==='GET') {
      const entry=entries.find(e=>e.id===id && (admin || e.published));
      if (!entry?.photo) invalid('Không tìm thấy ảnh.',404);
      const bytes=await readFile(photoPath(entry.id));
      if (admin) return json(res,200,'data:image/jpeg;base64,'+bytes.toString('base64'));
      res.writeHead(200,{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
      return res.end(bytes);
    }
    if (admin && id && !photo && ['PATCH','DELETE'].includes(req.method)) {
      const remove=req.method==='DELETE';
      const published=remove ? false : (await body(req)).published;
      if (typeof published!=='boolean') invalid('Trạng thái không hợp lệ.');
      const entry=await commit(next=>{
        const i=next.findIndex(e=>e.id===id);
        if (i<0) invalid('Không tìm thấy lời chúc.',404);
        if (remove) return next.splice(i,1)[0];
        next[i]={...next[i],published};
      });
      if (entry?.photo) await unlink(photoPath(id)).catch(err=>{if(err.code!=='ENOENT')throw err});
      return json(res,200,{ok:true});
    }
    invalid('Phương thức không được hỗ trợ.',405);
  };
}
