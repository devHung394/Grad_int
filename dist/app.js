'use strict';
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const store={get(k){try{return localStorage.getItem(k)}catch{return null}},set(k,v){try{localStorage.setItem(k,v);return true}catch{return false}}};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const fallbackName='Quý người thân/thầy/cô/Anh/Chị/Em bạn bè';
let guest={name:fallbackName,message:'',slug:''}, online=false, password='', guests=[], toastTimer;
function notify(msg){$('#toast').textContent=msg;$('#toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').classList.remove('show'),3000)}
const slugify=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/gi,'d').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70)||'khach-moi';
function download(name,blob){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
async function copy(value){try{await navigator.clipboard.writeText(value);notify('Đã sao chép.')}catch{const t=document.createElement('textarea');t.value=value;t.style.position='fixed';t.style.top='0';t.style.left='0';const owner=$('dialog[open]')||document.body;owner.append(t);t.select();let ok=false;try{ok=document.execCommand('copy')}catch{}t.remove();notify(ok?'Đã sao chép.':'Hãy chọn văn bản và sao chép thủ công.')}} 
function setGuest(g){guest=g;$$('.recipient').forEach(el=>el.textContent=g.name);const note=$('#guest-note');note.textContent=g.message||'';note.hidden=!g.message;$('#rsvp-name').value=g.slug?g.name:'';document.title=g.slug?'Gửi '+g.name+' · Nông Quốc Hưng':'LUMEN · Nông Quốc Hưng';if(online&&g.slug){$('#rsvp-intro').textContent='Phản hồi sẽ được lưu vào danh sách khách mời của Hưng.';$('#rsvp-submit').textContent='Gửi xác nhận';}}
async function api(path,method='GET',payload,auth=false){let res;try{res=await fetch(path,{method,headers:{...(payload?{'Content-Type':'application/json'}:{}),...(auth?{'Authorization':'Bearer '+password}:{})},...(payload?{body:JSON.stringify(payload)}:{})})}catch{throw Error('Mất kết nối. Kiểm tra lại danh sách trước khi thử lại.')}let data;try{data=await res.json()}catch{throw Error('Máy chủ chưa sẵn sàng.')}if(!res.ok)throw Error(data.error||'Không thể xử lý yêu cầu.');return data}
const personalPath = location.pathname.match(/^\/moi\/([a-z0-9-]+)\/?$/);
const preview = !personalPath && location.hash.match(/^#\/moi\/([a-z0-9-]+)(?:\?(.*))?$/i);
async function connect() {
  if (location.protocol === 'file:' || preview) return false;
  for (let attempt=0; attempt<2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(()=>controller.abort(),5000);
    try {
      const response = await fetch('/api/health',{signal:controller.signal});
      if (response.ok && (await response.json()).mode === 'invitation-server') return true;
    } catch {} finally {clearTimeout(timer)}
  }
  return false;
}
const ready=(async()=>{
  setGuest(guest);
  if (preview) {
    $('#rsvp-intro').textContent='Đây là thiệp xem thử. Hãy sao chép lời xác nhận và gửi trực tiếp cho Hưng.';
    const params=new URLSearchParams(preview[2]||'');
    setGuest({slug:preview[1],name:(params.get('name')||fallbackName).slice(0,80),message:(params.get('message')||'').slice(0,360)});
  } else if (personalPath) {
    $('#save-ticket').disabled=$('#rsvp-open').disabled=true;
    try {
      const g=await api('/api/guest/'+personalPath[1]);
      if (!g?.name) throw Error();
      online=true;
      setGuest({...g,slug:personalPath[1]});
    } catch {
      setGuest(guest);
      $('.invited').insertAdjacentHTML('afterend','<p class="modal-info">Chưa mở được thiệp riêng. Đây là thiệp chung. <button class="text-button" id="retry">Thử lại</button></p>');
      $('#retry').onclick=()=>location.reload();
    } finally {
      $('#save-ticket').disabled=$('#rsvp-open').disabled=false;
    }
  } else online=await connect();
 try{guests=JSON.parse(store.get('lumen-v4-guests')||'[]');if(!Array.isArray(guests))guests=[]}catch{guests=[]}
})();
function theme(day){document.body.classList.toggle('day',day);$('#theme').setAttribute('aria-pressed',String(day));$('#theme').setAttribute('aria-label',day?'Chuyển chế độ đêm':'Chuyển chế độ ngày');store.set('lumen-v4-theme',day?'day':'night');window.lumenDay=day}
$('#theme').onclick=()=>theme(!document.body.classList.contains('day'));theme(store.get('lumen-v4-theme')==='day');
const chapters=$$('.chapter');let current=0;
function go(id){document.getElementById(id)?.scrollIntoView({behavior:reduced?'instant':'smooth',block:'start'})}
$$('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go));
$('#scroll-next').onclick=()=>go(chapters[(current+1)%chapters.length].id);
const masthead = $('.masthead');
const headerLines = $$('main .invited, main .scene-label, main h1, main h2, main .date-title, main .lede, main .identity, main .count-note, main .event-info p, main .album-lede');
function updateHeaderLines() {
  const edge = masthead.getBoundingClientRect().bottom + 2;
  const covered = headerLines.map(line => line.getBoundingClientRect().top <= edge);
  headerLines.forEach((line,i) => line.classList.toggle('past-header',covered[i]));
}
window.addEventListener('pageshow',updateHeaderLines);
$('#home').addEventListener('animationend',updateHeaderLines);
function scrollUpdate(){updateHeaderLines();const y=scrollY;let c=0;for(let i=0;i<chapters.length;i++){if(y>=chapters[i].offsetTop-innerHeight*.25)c=i}current=c;const a=chapters[c];let actual=0;for(let i=0;i<chapters.length;i++){if(y>=chapters[i].offsetTop)actual=i}const ca=chapters[actual],cb=chapters[actual+1];let fraction=cb?Math.max(0,Math.min(1,(y-ca.offsetTop)/(cb.offsetTop-ca.offsetTop))):0;fraction=Math.max(0,Math.min(1,(fraction-.16)/.84));const cameraProgress=actual+(cb?(fraction*fraction*(3-2*fraction)):0);window.lumenProgress=Math.min(3,cameraProgress);document.body.classList.toggle('album-active',c>=4);window.lumenAlbumActive=c>=4;const max=Math.max(1,document.documentElement.scrollHeight-innerHeight),p=Math.max(0,Math.min(1,y/max));$('#scroll-progress').style.transform='scaleX('+p+')';$('#scene-progress').style.width=(p*100)+'%';$('#scene-count').textContent=String(c+1).padStart(2,'0');$$('[data-go]').forEach(b=>b.classList.toggle('active',b.dataset.go===a.id));$('#scroll-next').textContent=c===chapters.length-1?'↑':'↓';$('.scroll-hint').classList.toggle('hide',y>70);chapters.forEach((sec,i)=>{const rect=sec.getBoundingClientRect();const content=sec.querySelector('.content');if(!content)return;const distance=Math.abs(rect.top)/Math.max(1,innerHeight);const out=rect.top<0&&i<chapters.length-1?Math.max(.25,1-Math.max(0,distance-.25)*1.1):1;content.style.opacity=String(out);});}
window.addEventListener('scroll',scrollUpdate,{passive:true});window.addEventListener('resize',scrollUpdate);scrollUpdate();
const target=Date.parse('2027-01-09T10:30:00+07:00');
const endTime=Date.parse('2027-01-09T12:00:00+07:00');
const calendarDate=t=>new Date(t).toISOString().replace(/[-:]/g,'').split('.')[0]+'Z';
function countdown(){const diff=Math.max(0,Math.floor((target-Date.now())/1000));const values=[Math.floor(diff/86400),Math.floor(diff/3600)%24,Math.floor(diff/60)%60,diff%60];['day','hour','min','sec'].forEach((k,i)=>$('#'+k+'-count').textContent=String(values[i]).padStart(2,'0'));if(!diff)$('#count-note').textContent=Date.now()<endTime?'Buổi lễ đang diễn ra.':'Cảm ơn vì đã cùng Hưng lưu giữ ngày đặc biệt này!'}
countdown();setInterval(countdown,1000);
$('#calendar').onclick=()=>download('Le_tot_nghiep_Nong_Quoc_Hung.ics',new Blob(['BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//LUMEN//Invitation//VI\r\nBEGIN:VEVENT\r\nUID:hung-graduation-20270109@invitation\r\nDTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').split('.')[0]+'Z\r\nDTSTART:'+calendarDate(target)+'\r\nDTEND:'+calendarDate(endTime)+'\r\nSUMMARY:Lễ tốt nghiệp Nông Quốc Hưng\r\nLOCATION:Trường Đại học Công nghệ Kỹ thuật TP.HCM\\, 1 Võ Văn Ngân\\, Thủ Đức\r\nDESCRIPTION:10g30 – 12g00 (giờ Việt Nam)\r\nEND:VEVENT\r\nEND:VCALENDAR\r\n'],{type:'text/calendar;charset=utf-8'}));
function wrap(ctx,text,max){const lines=[];let line='';for(const word of text.split(/\s+/)){const next=line?line+' '+word:word;if(ctx.measureText(next).width>max&&line){lines.push(line);line=word}else line=next}if(line)lines.push(line);return lines}
$('#save-ticket').onclick=()=>saveTicket(guest);
function saveTicket(person){const c=document.createElement('canvas');c.width=1080;c.height=1400;const g=c.getContext('2d');g.fillStyle='#eef3f7';g.fillRect(0,0,1080,1400);g.strokeStyle='#bdcede';g.lineWidth=2;g.strokeRect(36,36,1008,1328);g.fillStyle='#192f42';g.textAlign='center';g.font='23px Arial';g.fillText('THƯ MỜI LỄ TỐT NGHIỆP',540,152);g.font='italic 91px Georgia';g.fillText('Thương mời',540,300,940);g.strokeStyle='#cc6048';g.beginPath();g.moveTo(390,360);g.lineTo(690,360);g.stroke();g.font='25px Arial';g.font='46px Georgia';let lines=wrap(g,person.name,900);lines.slice(0,4).forEach((l,i)=>g.fillText(l,540,500+i*56,900));g.font='48px Georgia';g.fillText('Nông Quốc Hưng',540,775);g.font='25px Arial';g.fillText('Kỹ sư Công nghệ thông tin',540,827);g.font='italic 80px Georgia';g.fillStyle='#cc6048';g.fillText('09.01.2027',540,980);g.fillStyle='#192f42';g.font='29px Arial';g.fillText('Trường Đại học Công nghệ Kỹ thuật TP.HCM',540,1080);g.font='23px Arial';g.fillText('Số 1, Võ Văn Ngân, Thủ Đức, TP.HCM',540,1130);g.fillText('10g30 – 12g00 (giờ Việt Nam)',540,1174);g.font='italic 28px Georgia';g.fillText('Hẹn gặp bạn!',540,1290);c.toBlob(blob=>{if(blob)download('Thu_moi_'+(person.slug||'Nong_Quoc_Hung')+'.png',blob)},'image/png')};
$$('[data-close]').forEach(b=>b.onclick=()=>document.getElementById(b.dataset.close).close());
$$('dialog').forEach(d=>d.addEventListener('click',e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}));$('#rsvp-open').onclick=()=>{$('#rsvp-modal').showModal()};
$('#rsvp-form').onsubmit=async e=>{e.preventDefault();const name=$('#rsvp-name').value.trim(),choice=$('input[name=attend]:checked').value,wish=$('#rsvp-wish').value.trim();if(!name)return;const submit=$('#rsvp-submit');submit.disabled=true;try{await ready;if(online&&guest.slug){await api('/api/rsvp/'+guest.slug,'POST',{name,choice,wish});$('#rsvp-intro').textContent='Hưng đã nhận được phản hồi của bạn. Cảm ơn bạn!';$('#rsvp-result').hidden=true;notify('Đã gửi xác nhận.')}else{$('#rsvp-copy').value='Gửi Hưng, mình là '+name+'.\n'+choice+(wish?'\n'+wish:'');$('#rsvp-result').hidden=false;notify('Đã soạn lời xác nhận. Hãy sao chép và gửi cho Hưng.')}}catch(err){$('#rsvp-intro').textContent='Chưa xác nhận được phản hồi. Vui lòng thử lại.'}finally{submit.disabled=false}};
$('#copy-rsvp').onclick=()=>copy($('#rsvp-copy').value);
function linkFor(g){if(online)return location.origin+'/moi/'+g.slug;const p=new URLSearchParams({name:g.name,message:g.message||''});const url=new URL(location.href);url.hash='/moi/'+g.slug+'?'+p.toString();return url.href}
function studioMsg(text=''){ $('#studio-status').textContent=text; }
function saveLocal(){return store.set('lumen-v4-guests',JSON.stringify(guests))}
async function refresh(){if(online)guests=await api('/api/admin/guests','GET',null,true);renderGuests()}
function renderGuests(){$('#guest-count').textContent=guests.length;$('#list-mode').textContent=online?'Dữ liệu được lưu trên máy chủ.':'Danh sách thử nghiệm lưu trên trình duyệt này.';const list=$('#guest-list');list.replaceChildren();if(!guests.length){const p=document.createElement('p');p.className='modal-info';p.textContent='Chưa có khách mời.';list.append(p);return}
 for(const g of guests){const row=document.createElement('div');row.className='guest-row';const strong=document.createElement('strong');strong.textContent=g.name+' · '+g.tag;const p=document.createElement('p');p.textContent=g.rsvp?[g.rsvp.name,g.rsvp.choice,g.rsvp.wish,g.rsvp.at && new Date(g.rsvp.at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})].filter(Boolean).join(' · '):'Chưa có phản hồi';const link=document.createElement('a');link.className='small-button';link.textContent='Xem';link.href=linkFor(g);link.target='_blank';link.rel='noopener';const copyButton=document.createElement('button');copyButton.className='small-button';copyButton.textContent='Sao chép liên kết';copyButton.onclick=()=>copy(linkFor(g));const del=document.createElement('button');del.className='small-button';del.textContent='Xóa';del.onclick=async()=>{if(!confirm('Xóa thiệp của '+g.name+'?'))return;try{if(online){await api('/api/admin/guests/'+g.slug,'DELETE',null,true);await refresh()}else{guests=guests.filter(x=>x.slug!==g.slug);if(!saveLocal())throw Error('Không thể lưu thay đổi.');renderGuests()}studioMsg('Đã xóa thư.')}catch(e){studioMsg(e.message)}};const png=document.createElement('button');
 png.className='small-button';
 png.textContent='Tải ảnh thiệp';
 png.onclick=()=>saveTicket(g);
 row.append(strong,p,link,copyButton,png,del);list.append(row)}}
$('#studio-open').onclick=async()=>{
 await ready;
 if(!online && location.protocol!=='file:' && !preview){
   online=await connect();
   if(!online){notify('Chưa kết nối được máy chủ. Hãy thử mở lại phần quản lý.');return}
 }
 $('#bulk').hidden=!online;
 $('[data-tab="wishes"]').hidden=!online;
 if(!online && !$('#wishes-tab').hidden) $('[data-tab="create"]').click();
 studioMsg('');$('#studio').showModal();$('#studio-auth').hidden=!online||!!password;$('#studio-body').hidden=online&&!password;try{if(!online||password)await refresh()}catch(err){studioMsg(err.message);password='';$('#studio-auth').hidden=false;$('#studio-body').hidden=true}};
$('#studio-auth').onsubmit=async e=>{e.preventDefault();password=$('#admin-password').value;try{await refresh();$('#admin-password').value='';$('#studio-auth').hidden=true;$('#studio-body').hidden=false;studioMsg()}catch(err){password='';studioMsg(err.message)}};
$$('[data-tab]').forEach(b=>b.onclick=()=>{$$('[data-tab]').forEach(el=>el.setAttribute('aria-selected',String(el===b)));$('#create-tab').hidden=b.dataset.tab!=='create';$('#list-tab').hidden=b.dataset.tab!=='list';$('#wishes-tab').hidden=b.dataset.tab!=='wishes';
 studioMsg('');
 if(b.dataset.tab==='wishes'){
   if(localBook) $('#wish-review').textContent='Hãy khởi động lại máy chủ bằng npm start rồi tải lại trang để quản lý lời chúc.';
   else loadReview().catch(e=>studioMsg(e.message));
 }
 if(b.dataset.tab==='list')refresh().catch(e=>studioMsg(e.message))});
$('#guest-form').onsubmit=async e=>{e.preventDefault();const form={name:$('#guest-name').value.trim(),message:$('#guest-message').value.trim(),tag:$('#guest-tag').value};if(!form.name)return;let g;try{if(online){g=await api('/api/admin/guests','POST',form,true);guests.push(g);renderGuests()}else{let slug=slugify(form.name),base=slug,i=2;while(guests.some(x=>x.slug===slug))slug=base+'-'+i++;g={...form,slug};guests.push(g);if(!saveLocal())studioMsg('Trình duyệt không cho lưu dữ liệu.');renderGuests()}const link=linkFor(g);$('#guest-link').value=link;$('#preview-link').href=link;$('#link-note').textContent=online?'Đường dẫn cá nhân để gửi khách. Bất kỳ ai có đường dẫn đều có thể mở; không nhập thông tin nhạy cảm.':'Đây là đường dẫn xem thử trên máy hiện tại. Cần đưa trang thiệp lên mạng để gửi thiệp riêng.';$('#guest-result').hidden=false;$('#guest-form').reset()}catch(err){studioMsg(err.message)}finally{submit.disabled=false}};
$('#copy-link').onclick=()=>copy($('#guest-link').value);
$('#export-list').onclick=()=>{const safe=s=>{s=String(s??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};const lines=[['Tên','Nhóm','Đường dẫn','Lời nhắn','Người phản hồi','Phản hồi','Lời chúc','Thời điểm (giờ Việt Nam)'],...guests.map(g=>[g.name,g.tag,linkFor(g),g.message,g.rsvp?.name,g.rsvp?.choice,g.rsvp?.wish,g.rsvp?.at && new Date(g.rsvp.at).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'})])];download('Danh_sach_khach_moi.csv',new Blob(['\ufeff'+lines.map(row=>row.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}))};

const lightTouch=$('#light-touch');
function burst(){window.lumenBurstAt=performance.now();lightTouch.classList.remove('firing');requestAnimationFrame(()=>lightTouch.classList.add('firing'));setTimeout(()=>lightTouch.classList.remove('firing'),1300)}
lightTouch.onclick=burst;
document.addEventListener('pointerup',e=>{if(!window.lumenAlbumActive&&!e.target.closest('button,a,input,textarea,select,dialog,.content')&&e.clientX>innerWidth*.54&&e.clientY>innerHeight*.12&&e.clientY<innerHeight*.78)burst()},{passive:true});

const albumCards=$$('.photo-card'),photoDialog=$('#photo-dialog'),photoFull=$('#photo-full'),thumbs=$('#photo-thumbs');let photoIndex=0,touchStart=null;
function showPhoto(i){photoIndex=(i+albumCards.length)%albumCards.length;const image=albumCards[photoIndex].querySelector('img');photoFull.src=image.src;photoFull.alt=image.alt;$('#photo-count').textContent=(photoIndex+1)+' / '+albumCards.length;Array.from(thumbs.children).forEach((b,j)=>{b.classList.toggle('selected',j===photoIndex);b.setAttribute('aria-current',j===photoIndex?'true':'false')})}
albumCards.forEach((b,i)=>{b.onclick=()=>{showPhoto(i);if(!photoDialog.open)photoDialog.showModal()};const thumb=document.createElement('button');thumb.type='button';thumb.setAttribute('aria-label','Xem ảnh '+(i+1));const image=document.createElement('img');image.src=b.querySelector('img').src;image.alt='';thumb.append(image);thumb.onclick=()=>showPhoto(i);thumbs.append(thumb)});
$('#photo-prev').onclick=()=>showPhoto(photoIndex-1);$('#photo-next').onclick=()=>showPhoto(photoIndex+1);
photoDialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){e.preventDefault();showPhoto(photoIndex-1)}if(e.key==='ArrowRight'){e.preventDefault();showPhoto(photoIndex+1)}});
photoFull.addEventListener('touchstart',e=>{touchStart=e.changedTouches[0].clientX},{passive:true});photoFull.addEventListener('touchend',e=>{if(touchStart===null)return;const dx=e.changedTouches[0].clientX-touchStart;if(Math.abs(dx)>45)showPhoto(photoIndex+(dx<0?1:-1));touchStart=null},{passive:true});
if(!reduced&&'IntersectionObserver'in window){const reveal=new IntersectionObserver(entries=>entries.forEach(e=>{if(e.isIntersecting){e.target.classList.add('seen');reveal.unobserve(e.target)}}),{threshold:.08});albumCards.forEach((card,i)=>{card.classList.add('album-reveal');card.style.setProperty('--delay',(i*95)+'ms');reveal.observe(card)})}

function parseNames(text, csv) {
  const rows = text.replace(/^\uFEFF/,'').split(/\r\n?|\n/).map(s=>s.trim()).filter(Boolean);
  const names = rows.map((line,i)=>{
    if (csv && /^"(?:[^"]|"")*"$/.test(line)) line=line.slice(1,-1).replace(/""/g,'"').trim();
    else if (csv && /[,;"\t]/.test(line)) throw Error('Cần tệp CSV một cột tên. Kiểm tra dòng '+(i+1)+'.');
    if (!line || line.length>80) throw Error('Tên ở dòng '+(i+1)+' cần từ 1 đến 80 ký tự.');
    return line;
  });
  if (csv && /^(tên|họ tên|họ và tên|tên khách mời|name)$/i.test(names[0])) names.shift();
  if (!names.length || names.length>500) throw Error('Vui lòng chọn từ 1 đến 500 tên.');
  return names;
}
$('#import-names').onclick=async e=>{
  const button=e.currentTarget, input=$('#names-file'), file=input.files[0];
  if (!online || !file) return studioMsg('Hãy chọn tệp danh sách khách.');
  if (!/\.(csv|txt)$/i.test(file.name) || file.size>256000) return studioMsg('Chọn tệp CSV hoặc TXT tối đa 256 KB.');
  button.disabled=true;
  try {
    const text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());
    const names=parseNames(text,/\.csv$/i.test(file.name));
    const existing=new Set(guests.map(g=>g.name));
    let duplicates=0;
    for(const name of names){if(existing.has(name))duplicates++;existing.add(name)}
    if (!confirm('Tạo '+names.length+' thiệp mới?'+(duplicates?' Có '+duplicates+' tên trùng, mỗi tên vẫn nhận một đường dẫn riêng.':''))) return;
    const added=await api('/api/admin/guests','POST',names.map(name=>({name})),true);
    guests.push(...added);
    input.value='';
    renderGuests();
    $('[data-tab="list"]').click();
    studioMsg('Đã tạo '+added.length+' thiệp. Chọn Xuất CSV để tải danh sách đường dẫn.');
  } catch(err) {
    studioMsg(err instanceof TypeError ? 'Kiểm tra bảng mã UTF-8 và kết nối máy chủ.' : err.message);
  } finally {button.disabled=false}
};

// Sổ lưu bút
const wishForm = $('#wish-form');
const wishDialog = $('#wish-modal');
const wishFile = $('#wish-photo');
const wishSend = $('#wish-send');
const wishStatus = $('#wish-status');
let localBook = location.protocol === 'file:' || !!preview;
let wishPhoto = '', photoVersion = 0, shownWishes = 6, publicWishes = [];
const wishHelp = $('#wish-notice').textContent;

function makeText(tag, text) {
  const node=document.createElement(tag);
  node.textContent=text;
  return node;
}

function wishCard(entry) {
  const card=document.createElement('article');
  card.className='wish-card';
  if (entry.photo) {
    const image=new Image();
    image.alt='Ảnh kỷ niệm từ '+entry.name;
    image.loading='lazy';
    image.src=localBook ? entry.photo : '/api/wishes/'+entry.id+'/photo';
    card.append(image);
  }
  const quote=makeText('blockquote',entry.message);
  const signature=makeText('footer',entry.name);
  card.append(quote,signature);
  return card;
}

function renderBook() {
  $('#wish-cards').replaceChildren(...publicWishes.slice(0,shownWishes).map(wishCard));
  $('#wish-empty').hidden=publicWishes.length>0;
  $('#wish-more').hidden=publicWishes.length<=shownWishes;
  scrollUpdate();
}
async function loadBook() {
  if (!localBook) {
    const res=await fetch('/api/wishes',{cache:'no-store'});
    if (res.status===404 || (res.ok && !res.headers.get('content-type')?.includes('application/json'))) {
      localBook=true;
      $('#wish-empty-text').textContent='Sổ lưu bút đang ở chế độ xem thử. Máy chủ chưa hỗ trợ lưu lời chúc.';
      updateWishMode();
    } else {
      if (!res.ok) throw Error('Chưa tải được sổ lưu bút.');
      publicWishes=await res.json();
    }
  }
  renderBook();
}
$('#wish-more').onclick=()=>{shownWishes+=6;renderBook()};
function updateWishMode() {
  $('#wish-notice').textContent=localBook ? 'Chỉ xem thử trên trang này. Lời chúc và ảnh chưa gửi đến Hưng và sẽ mất khi tải lại.' : wishHelp;
  wishSend.textContent=localBook ? 'Xem thử lời chúc' : 'Gửi lời chúc';
}
function openWishForm() {
  if (!$('#wish-name').value && guest.slug) $('#wish-name').value=guest.name;
  updateWishMode();
  if (!wishDialog.open) wishDialog.showModal();
}
$('#first-wish').onclick=openWishForm;
$('#write-wish').onclick=openWishForm;

function clearWishPhoto() {
  photoVersion++;
  wishPhoto='';
  wishFile.value='';
  $('#wish-preview').hidden=true;
  $('#wish-preview img').removeAttribute('src');
  wishStatus.textContent='';
  wishSend.disabled=false;
}
$('#wish-remove').onclick=clearWishPhoto;

async function compressWishPhoto(file) {
  if (file.size>15*1024*1024 || !['image/jpeg','image/png','image/webp'].includes(file.type))
    throw Error('Chọn ảnh JPG, PNG hoặc WebP tối đa 15 MB.');
  const image=new Image();
  image.src=URL.createObjectURL(file);
  try {
    await image.decode();
    const canvas=document.createElement('canvas');
    const ratio=Math.min(1,1200/Math.max(image.naturalWidth,image.naturalHeight));
    canvas.width=Math.max(1,Math.round(image.naturalWidth*ratio));
    canvas.height=Math.max(1,Math.round(image.naturalHeight*ratio));
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,0,0,canvas.width,canvas.height);
    for(const quality of [.86,.72,.56,.4]) {
      const data=canvas.toDataURL('image/jpeg',quality);
      if(data.startsWith('data:image/jpeg;') && data.length<720000) return data;
    }
    throw Error('Ảnh quá lớn. Hãy chọn ảnh nhỏ hơn.');
  } finally { URL.revokeObjectURL(image.src) }
}

wishFile.onchange=async()=>{
  const file=wishFile.files[0];
  if(!file) return clearWishPhoto();
  const version=++photoVersion;
  wishSend.disabled=true;
  wishStatus.textContent='Đang chuẩn bị ảnh…';
  try {
    const photo=await compressWishPhoto(file);
    if(version!==photoVersion) return;
    wishPhoto=photo;
    $('#wish-preview img').src=photo;
    $('#wish-preview').hidden=false;
    wishStatus.textContent='';
    wishSend.disabled=false;
  } catch(err) {
    if(version!==photoVersion) return;
    clearWishPhoto();
    wishStatus.textContent=err.name==='EncodingError'?'Không đọc được ảnh. Hãy chọn ảnh khác.':err.message;
  }
};

wishForm.onsubmit=async e=>{
  e.preventDefault();
  if(wishSend.disabled) return;
  const name=$('#wish-name').value.trim(),message=$('#wish-message').value.trim();
  if(!name || !message) {
    wishStatus.textContent='Vui lòng nhập tên và lời chúc.';
    return;
  }
  const entry={name,message,photo:wishPhoto};
  for(const input of wishForm.elements) input.disabled=true;
  wishStatus.textContent='Đang gửi…';
  try {
    if(localBook) {
      publicWishes.unshift(entry);
      renderBook();
    } else await api('/api/wishes','POST',entry);
    wishForm.reset();
    clearWishPhoto();
    wishDialog.close();
    notify(localBook?'Đã thêm bản xem thử trên trang này.':'Cảm ơn bạn! Lời chúc sẽ hiện sau khi Hưng duyệt.');
  } catch(err) {wishStatus.textContent=err.message}
  finally {for(const input of wishForm.elements) input.disabled=false}
};

async function loadReview() {
  const list=$('#wish-review');
  list.textContent='Đang tải…';
  const entries=await api('/api/admin/wishes','GET',null,true);
  list.textContent=entries.length?'':'Chưa có lời chúc.';
  for(const entry of entries.sort((a,b)=>Number(a.published)-Number(b.published))) {
    const row=document.createElement('article');
    row.className='guest-row';
    const url='/api/admin/wishes/'+entry.id;
    row.append(makeText('strong',entry.name),makeText('p',entry.published?'Đã đăng':'Chờ duyệt'),makeText('p',entry.message));
    if(entry.photo) {
      const view=makeText('button','Xem ảnh');
      view.className='small-button';
      view.onclick=async()=>{
        view.disabled=true;
        try {
          const img=new Image();
          img.alt='Ảnh kỷ niệm';
          img.src=await api(url+'/photo','GET',null,true);
          await img.decode();
          view.replaceWith(img);
        } catch {studioMsg('Không thể mở ảnh.');view.disabled=false}
      };
      row.append(view);
    }
    for(const remove of [false,true]) {
      const action=makeText('button',remove?'Xóa':entry.published?'Ẩn lời chúc':'Duyệt đăng');
      action.className='small-button';
      action.onclick=async()=>{
        if(remove && !confirm('Xóa vĩnh viễn lời chúc và ảnh của '+entry.name+'?'))return;
        action.disabled=true;
        try {
          await api(url,remove?'DELETE':'PATCH',remove?null:{published:!entry.published},true);
          await Promise.all([loadReview(),loadBook()]);
          studioMsg(remove?'Đã xóa.':entry.published?'Đã ẩn.':'Đã đăng lời chúc.');
        } catch(err) {studioMsg(err.message);action.disabled=false}
      };
      row.append(action);
    }
    list.append(row);
  }
}

loadBook().catch(()=>{
  $('#wish-empty-text').textContent='Chưa tải được sổ lưu bút.';

});
