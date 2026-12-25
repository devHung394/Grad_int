import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {createHandler} from '../handler.mjs';
import {localStorageAt,supabaseStorage} from '../storage.mjs';

function mockCloud() {
  const rows={guests:{records:[],revision:0},wishes:{records:[],revision:0}};
  const images=new Map();
  return supabaseStorage({SUPABASE_URL:'https://example.invalid',SUPABASE_SECRET_KEY:'sb_secret_test'},async (url,opts)=>{
    assert.equal(opts.headers.apikey,'sb_secret_test');
    const {pathname,searchParams}=new URL(url);
    if (pathname==='/rest/v1/lumen_lists') {
      const row=rows[searchParams.get('name').slice(3)];
      if (opts.method==='PATCH') {
        if (searchParams.get('revision')!=='eq.'+row.revision) return Response.json([]);
        Object.assign(row,JSON.parse(opts.body));
      }
      return Response.json([row]);
    }
    const file=pathname.split('/').at(-1);
    if(opts.method==='POST') images.set(file,opts.body);
    else if(opts.method==='DELETE') assert(images.delete(JSON.parse(opts.body).prefixes[0]));
    else return new Response(images.get(file));
    return Response.json({});
  });
}

for (const cloud of [false,true]) test(cloud?'Supabase mô phỏng':'Tệp cục bộ',async t=>{
  const dir=await mkdtemp(path.join(tmpdir(),'lumen-test-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const storage=cloud?mockCloud():await localStorageAt(dir);
  const handle=createHandler(storage,'test-password-only',{vercel:cloud});
  async function call(url,method='GET',payload,auth=false,status=200) {
    const req={url:'/api/'+url,method,headers:auth?{authorization:'Bearer test-password-only'}:{},
      async *[Symbol.asyncIterator]() {yield Buffer.from(JSON.stringify(payload))}};
    if(cloud)req.body=payload;
    let code,body;
    await handle(req,{writeHead(s){code=s},end(b){body=b}});
    assert.equal(code,status,url);
    return Buffer.isBuffer(body)?body:JSON.parse(body);
  }
  await call('admin/guests','GET',null,false,401);
  const add=()=>call('admin/guests','POST',{name:'Anh Minh'},true,201);
  const two=await Promise.all([add(),add()]);
  assert.deepEqual(two.map(g=>g.slug).sort(),['anh-minh','anh-minh-2']);
  await call('rsvp/anh-minh','POST',{choice:'Mình sẽ tham dự.',wish:'Riêng tư'});
  assert.deepEqual(await call('guest/anh-minh'),{name:'Anh Minh',message:''});
  assert.equal((await call('admin/guests','GET',null,true))[0].rsvp.wish,'Riêng tư');
  const image=Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(32),Buffer.from([255,217])]);
  await call('wishes','POST',{name:'An',message:'Mừng tốt nghiệp!',photo:'data:image/jpeg;base64,'+image.toString('base64')},false,201);
  const [{id}]=await call('admin/wishes','GET',null,true);
  assert.deepEqual(await call('wishes'),[]);
  await call('wishes/'+id+'/photo','GET',null,false,404);
  await call('admin/wishes/'+id,'PATCH',{published:true},true);
  assert.deepEqual(await call('wishes/'+id+'/photo'),image);
  await call('admin/wishes/'+id,'DELETE',null,true);
  assert.deepEqual(await call('wishes'),[]);
});
