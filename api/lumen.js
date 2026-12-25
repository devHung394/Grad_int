import {createHandler} from '../handler.mjs';
import {supabaseStorage} from '../storage.mjs';

let handle;
export default async function api(req,res) {
  try {
    handle ??= createHandler(supabaseStorage(process.env),process.env.ADMIN_PASSWORD,{vercel:true});
  } catch {
    res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});
    return res.end(JSON.stringify({error:'Chưa cấu hình máy chủ trên Vercel.'}));
  }
  return handle(req,res);
}
