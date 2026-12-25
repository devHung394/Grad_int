import {readFile,writeFile,rename,mkdir,unlink} from 'node:fs/promises';
import path from 'node:path';

export async function localStorageAt(dir) {
  await mkdir(dir,{recursive:true});
  async function collection(name) {
    const file=path.join(dir,name+'.json');
    let records=[];
    try {
      records=JSON.parse(await readFile(file,'utf8'));
      if (!Array.isArray(records)) throw Error('Dữ liệu không hợp lệ: '+name);
    } catch (err) { if (err.code!=='ENOENT') throw err }
    let queue=Promise.resolve();
    return {
      async list(){return records},
      update(change) {
        const task=queue.then(async()=>{
          const next=structuredClone(records);
          const result=change(next);
          await writeFile(file+'.tmp',JSON.stringify(next,null,2),{mode:0o600});
          await rename(file+'.tmp',file);
          records=next;
          return result;
        });
        queue=task.catch(()=>{});
        return task;
      }
    };
  }
  const photo=id=>path.join(dir,'wish-'+id+'.jpg');
  return {
    guests:await collection('guests'), wishes:await collection('wishes'),
    photos:{
      put:(id,bytes)=>writeFile(photo(id),bytes,{mode:0o600,flag:'wx'}),
      get:id=>readFile(photo(id)),
      remove:id=>unlink(photo(id)).catch(err=>{if(err.code!=='ENOENT')throw err})
    }
  };
}

export function supabaseStorage(env, request=fetch) {
  const url=env.SUPABASE_URL?.trim().replace(/\/+$/,'');
  const key=env.SUPABASE_SECRET_KEY?.trim();
  if (!url?.startsWith('https://') || !key?.startsWith('sb_secret_'))
    throw Error('Cần cấu hình SUPABASE_URL và SUPABASE_SECRET_KEY.');
  async function call(route,options={}) {
    const result=await request(url+route,{
      ...options,redirect:'error',signal:AbortSignal.timeout(12000),
      headers:{apikey:key,...options.headers}
    });
    if (!result.ok) throw Error('Supabase HTTP '+result.status);
    return result;
  }
  function collection(name) {
    const route='/rest/v1/lumen_lists?name=eq.'+name;
    async function snapshot() {
      const [row]=await (await call(route+'&select=records,revision')).json();
      if (!Array.isArray(row?.records) || !Number.isInteger(row.revision))
        throw Error('Chưa khởi tạo bảng lumen_lists.');
      return row;
    }
    return {
      async list(){return (await snapshot()).records},
      async update(change) {
        // Hai phiên bản Vercel có thể cùng ghi. Chỉ chấp nhận bản sửa trên phiên bản mới nhất.
        for (let attempt=0;attempt<6;attempt++) {
          const {records,revision}=await snapshot();
          const result=change(records);
          const saved=await call(route+'&revision=eq.'+revision+'&select=revision',{
            method:'PATCH',headers:{'Content-Type':'application/json',Prefer:'return=representation'},
            body:JSON.stringify({records,revision:revision+1})
          });
          if ((await saved.json()).length===1) return result;
          await new Promise(resolve=>setTimeout(resolve,20*(attempt+1)+Math.random()*50));
        }
        throw Error('Danh sách đang được cập nhật. Hãy thử lại.');
      }
    };
  }
  const bucket='lumen-wishes';
  const object=id=>'/storage/v1/object/'+bucket+'/'+id+'.jpg';
  return {
    guests:collection('guests'), wishes:collection('wishes'),
    photos:{
      async put(id,bytes) {
        await call(object(id),{method:'POST',headers:{'Content-Type':'image/jpeg'},body:bytes});
      },
      async get(id) {
        const response=await call('/storage/v1/object/authenticated/'+bucket+'/'+id+'.jpg');
        return Buffer.from(await response.arrayBuffer());
      },
      async remove(id) {
        await call('/storage/v1/object/'+bucket,{method:'DELETE',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({prefixes:[id+'.jpg']})});
      }
    }
  };
}
