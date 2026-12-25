/* CPU renderer: perspective projection and depth-sorted 3D geometry. */
window.startLumenFallback=()=>{
if(window.lumenFallbackStarted)return;window.lumenFallbackStarted=true;
let old=document.getElementById('world'),canvas=old.cloneNode(false);old.replaceWith(canvas);canvas.hidden=false;document.body.classList.remove('no-webgl');const ctx=canvas.getContext('2d');if(!ctx){document.body.classList.add('no-webgl');return}
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches,PI=Math.PI,T=2*PI;
const lerp=(a,b,t)=>a+(b-a)*t,clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),vadd=(a,b)=>a.map((v,i)=>v+b[i]),vsub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=a=>{const d=Math.hypot(...a)||1;return a.map(v=>v/d)};
const rot=(p,r)=>{let [x,y,z]=p,[a,b,c]=r;let q=x*Math.cos(c)-y*Math.sin(c);y=x*Math.sin(c)+y*Math.cos(c);x=q;q=y*Math.cos(a)-z*Math.sin(a);z=y*Math.sin(a)+z*Math.cos(a);y=q;q=x*Math.cos(b)+z*Math.sin(b);z=-x*Math.sin(b)+z*Math.cos(b);return [q,y,z]};
const group=(p=[0,0,0],r=[0,0,0],parent=q=>q)=>q=>parent(vadd(rot(q,r),p));
let W=1,H=1,D=1,eye,right,up,forward,F,items=[],night=1,time=0,progress=0,mouse=[0,0],pm=[0,0],bg;
function resize(){D=Math.min(devicePixelRatio||1,1.5);W=innerWidth;H=innerHeight;canvas.width=Math.round(W*D);canvas.height=Math.round(H*D);ctx.setTransform(D,0,0,D,0,0)}
resize();addEventListener('resize',resize);addEventListener('pointermove',e=>mouse=[e.clientX/W*2-1,e.clientY/H*2-1],{passive:true});addEventListener('pointerleave',()=>mouse=[0,0]);
const G=[239,173,88],gold=[247,194,117],white=[255,232,178],steel=[114,163,204],navy=[24,46,76],blue=[48,79,116],ivory=[237,222,185],red=[160,68,54];
const rgba=(c,a=1)=>'rgba('+c.map(v=>Math.round(clamp(v,0,255))).join(',')+','+clamp(a,0,1)+')';
const blend=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t));
function project(p){const d=vsub(p,eye),z=dot(d,forward);if(z<.2)return null;return {x:W/2+dot(d,right)*F/z,y:H/2-dot(d,up)*F/z,z}}
function face(ps,col,edge=0,emit=0){const vs=ps.map(project);if(vs.some(v=>!v))return;const z=vs.reduce((s,v)=>s+v.z,0)/vs.length,normal=norm(cross(vsub(ps[1],ps[0]),vsub(ps[2],ps[0]))),light=.46+.58*Math.abs(dot(normal,norm([-.45,.82,.55]))),bright=lerp(1.16,.91,night);const color=col.map(v=>v*(light*bright+emit));const fog=clamp((z-12)/27,0,.85);items.push({type:'face',vs,z,col:blend(color,night?[25,43,65]:[178,203,210],fog),edge:edge?blend(gold,[70,105,134],fog):null});}
function line(a,b,col,r=.018,alpha=.9,glow=false){const p=project(a),q=project(b);if(!p||!q)return;const z=(p.z+q.z)/2;const fade=clamp(1-(z-10)/36,.08,1);items.push({type:'line',p,q,z,w:Math.max(.55,F*r/z),col,alpha:alpha*fade,glow})}
function point(p,col,r=.10,alpha=1,glow=false){const q=project(p);if(!q||q.x<-150||q.x>W+150||q.y<-150||q.y>H+150)return;const fade=clamp(1-(q.z-13)/35,.08,1);items.push({type:'point',...q,r:clamp(F*r/q.z,.5,120),col,alpha:alpha*fade,glow})}
function box(p,s,r,col,parent,edge=0,emit=0){const tr=group(p,r,parent),[x,y,z]=s.map(v=>v*.5),q=[[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]].map(tr);[[0,3,2,1],[4,5,6,7],[0,4,7,3],[1,2,6,5],[3,7,6,2],[0,1,5,4]].forEach(ids=>face(ids.map(i=>q[i]),col,edge,emit))}
function cylinder(p,rad,h,col,parent,r=[0,0,0],topScale=1,edge=0,emit=0){const tr=group(p,r,parent),n=36,bot=[],top=[];for(let i=0;i<n;i++){let a=i*T/n;bot.push(tr([rad*Math.cos(a),-h/2,rad*Math.sin(a)]));top.push(tr([rad*topScale*Math.cos(a),h/2,rad*topScale*Math.sin(a)]))}for(let i=0;i<n;i++){const j=(i+1)%n;face([bot[i],bot[j],top[j],top[i]],col,0,emit);if(edge)line(top[i],top[j],gold,.018,.8)}face(top,col,edge,emit);face(bot,col,0,emit)}
function ring(p,rad,r,col,parent,w=.015,alpha=.82,glow=false){const tr=group(p,r,parent);let prev=tr([rad,0,0]);for(let i=1;i<=72;i++){let a=i*T/72,next=tr([Math.cos(a)*rad,0,Math.sin(a)*rad]);line(prev,next,col,w,alpha,glow);prev=next}}
function ball(p,rad,col,parent,glow=false){const w=parent(p),q=project(w);if(!q)return;items.push({type:'ball',...q,r:clamp(F*rad/q.z,.4,190),col,glow});if(glow)point(w,col,rad*4.2,.55,true)}
function rod(a,b,col,parent,r=.022,alpha=.9,g=false){line(parent(a),parent(b),col,r,alpha,g)}
function base(o,rad=2.65){const tr=group([o[0],-1.08,o[2]]);cylinder([0,-.16,0],rad,.24,blue,tr,[0,0,0],1,1);cylinder([0,-.014,0],rad*.95,.07,navy,tr);ring([0,.035,0],rad*.96,[0,0,0],gold,tr,.023,.91,true);ring([0,.06,0],rad*.8,[0,0,0],steel,tr,.012,.39);for(let i=0;i<12;i++){let a=i*T/12;point(tr([Math.cos(a)*rad*.96,.052,Math.sin(a)*rad*.96]),white,.045,.8,true)}}
// Hai ảnh cùng khung hình. Chỉ ghép một lần để giữ chi tiết ảnh gốc.
const cutout = new Image(), original = new Image();
let portrait = cutout;
function preparePortrait(){
  if (!cutout.naturalWidth || !original.naturalWidth) return;
  const layer = document.createElement('canvas');
  layer.width = original.naturalWidth;
  layer.height = original.naturalHeight;
  const paint = layer.getContext('2d');
  if (!paint) return;
  paint.drawImage(cutout,0,0,layer.width,layer.height);
  paint.globalCompositeOperation = 'source-in';
  paint.drawImage(original,0,0);
  portrait = layer;
}
cutout.onload = original.onload = preparePortrait;
cutout.src = 'QuocHung.png';
original.src = 'album-01.webp';

function graduate(o,t){
  base(o,2.72);
  const center = project(o);
  if (center && portrait.width) {
    const mobile = W <= 740;
    const scale = F / center.z;
    // Giữ chân ảnh trên bệ khi tăng kích thước, chừa chỗ cho thanh đầu trang.
    const bottom = Math.min(mobile ? H*.47 : H*.81, center.y + 2.72*scale);
    const availableHeight = Math.max(1, bottom - (mobile ? 74 : 98)) / .85;
    const height = Math.min(7.8 * scale, availableHeight, mobile ? 1.06*W : (W <= 1000 ? .54 : .58)*W);
    const width = height * portrait.width / portrait.height;
    const x = mobile ? center.x : clamp(center.x, W*(W <= 1000 ? .51 : .46) + width*.32, W - width*.29);
    items.push({type:'portrait',z:0,x:x-width*(mobile ? .547 : .565),y:bottom-height*.94+Math.sin(t*.8)*height*.01,
                width,height,alpha:clamp(1-progress*2.4,0,1)});
  }
const r=group(o),rot1=[.48,.2,-.32],rot2=[1.17,-.42,.56];ring([0,.13,0],3.25,rot1,gold,r,.027,.9,true);ring([0,.10,0],3.62,rot2,steel,r,.013,.69);ring([0,0,0],2.84,[.12,t*.12,.06],gold,r,.012,.41);let orbit=group([0,.13,0],rot1,r);for(let j=0;j<3;j++){let a=t*.55+j*T/3;for(let k=0;k<21;k++){let A=a-k*.034,q=orbit([Math.cos(A)*3.25,0,Math.sin(A)*3.25]);point(q,white,.055*(1-k/24),.75*(1-k/23),k===0)}point(orbit([Math.cos(a)*3.25,0,Math.sin(a)*3.25]),white,.55,.8,true)}}
function envelope(o,t){base(o,2.53);const r=group([o[0],o[1]+.38+.13*Math.sin(t*.78),o[2]],[.04*Math.sin(t),-.21+.19*Math.sin(t*.36),-.11]);box([0,-.04,-.04],[3.45,2.28,.15],[0,0,0],ivory,r,1);box([0,.5,-.03],[2.68,2.12,.08],[0,0,-.07],[254,244,216],r,.0);for(let j=0;j<4;j++)rod([-.86,.97-j*.19,.028],[.86-j*.1,.97-j*.19,.028],[166,127,71],r,.012,.8);box([0,-.12,.08],[3.46,2.24,.10],[0,0,0],ivory,r,1);const ps=[[-1.72,1.00,.16],[1.72,1.00,.16],[0,-.39,.22]];face(ps.map(r),[251,237,200],1,.13);for(let x of [-1.71,1.71]){rod([x,1,.17],[0,-.39,.22],[183,125,61],r,.019,.95);rod([x,-1.23,.15],[0,-.39,.22],[183,125,61],r,.013,.8)}cylinder([0,-.36,.24],.34,.12,red,r,[PI/2,0,0],1,1);ring([0,-.36,.32],.265,[PI/2,0,0],gold,r,.017,.9,true);rod([-.11,-.36,.33],[.11,-.36,.33],gold,r,.017,.85);rod([0,-.47,.33],[0,-.25,.33],gold,r,.017,.85);const orb=group(o);ring([0,.2,0],3.0,[.55,t*.15,-.4],gold,orb,.025,.85,true);ring([0,.2,0],3.45,[1.2,.12,.42],steel,orb,.013,.55);for(let i=0;i<24;i++){let a=i*T/24+t*.19;point(orb([Math.cos(a)*3.05,.32+Math.sin(a*2)*.48,Math.sin(a)*3.05]),white,.06,.68,i%7===0)}}
function ceremony(o,t){base(o,2.71);const r=group([o[0],o[1]+.25,o[2]],[.08,.10+.2*Math.sin(t*.25),0]);ball([0,0,0],1.25,blue,r);for(let j=0;j<5;j++){let a=(j-2)*.26;ring([0,a*1.25,0],Math.sqrt(1-a*a)*1.26,[0,0,0],steel,r,.014,.9)}for(let j=0;j<6;j++)ring([0,0,0],1.27,[PI/2,j*PI/6+t*.10,0],steel,r,.014,.64);const clock=group([0,0,.09],[PI/2,0,0],r);ring([0,0,0],2.35,[0,0,0],gold,clock,.055,.87,true);ring([0,0,0],2.62,[0,0,0],steel,clock,.018,.65);for(let j=0;j<48;j++){let a=j*T/48,R=2.20,q=j%4===0?1.96:2.1;rod([Math.cos(a)*q,0,Math.sin(a)*q],[Math.cos(a)*R,0,Math.sin(a)*R],j%4===0?white:gold,clock,j%4===0?.028:.012,.85)}const orbit=group([0,0,0],[.38,t*.13,-.5],r);ring([0,0,0],2.92,[0,0,0],gold,orbit,.024,.85,true);let a=t*.36;point(orbit([Math.cos(a)*2.92,0,Math.sin(a)*2.92]),white,.8,.95,true)}
function cap(o,t){base(o,2.72);const tr=group([o[0],o[1]+.26+.12*Math.sin(t*.72),o[2]],[.08*Math.sin(t*.35),.64+.25*Math.sin(t*.33),-.11]);cylinder([0,-.39,0],.95,.84,navy,tr,[0,0,0],1.1);cylinder([0,-.82,0],.87,.08,blue,tr,[0,0,0],1,1);box([0,.12,0],[3.13,.085,3.13],[0,0,0],G,tr,1,.16);box([0,.23,0],[3.04,.16,3.04],[0,0,0],navy,tr,0,.1);cylinder([0,.34,0],.13,.1,gold,tr);const pts=[[0,.40,0],[.55,.43,.25],[1.08,.45,.73],[1.55,.41,1.18],[1.59,.13,1.28],[1.60,-.38,1.30],[1.62,-.91,1.31]];for(let i=1;i<pts.length;i++)rod(pts[i-1],pts[i],white,tr,.028,.97,true);ball([1.62,-.91,1.31],.085,gold,tr);for(let j=0;j<12;j++){let a=j*T/12;rod([1.62+Math.cos(a)*.04,-.96,1.31+Math.sin(a)*.04],[1.62+Math.cos(a)*.12,-1.32+.04*Math.sin(j*2),1.31+Math.sin(a)*.12],gold,tr,.015,.86)}
const r=group(o),rot1=[.48,.2,-.32],rot2=[1.17,-.42,.56];ring([0,.13,0],3.25,rot1,gold,r,.027,.9,true);ring([0,.10,0],3.62,rot2,steel,r,.013,.69);ring([0,0,0],2.84,[.12,t*.12,.06],gold,r,.012,.41);let orbit=group([0,.13,0],rot1,r);for(let j=0;j<3;j++){let a=t*.55+j*T/3;for(let k=0;k<21;k++){let A=a-k*.034,q=orbit([Math.cos(A)*3.25,0,Math.sin(A)*3.25]);point(q,white,.055*(1-k/24),.75*(1-k/23),k===0)}point(orbit([Math.cos(a)*3.25,0,Math.sin(a)*3.25]),white,.55,.8,true)}}
const scenes=[graduate,envelope,ceremony,cap],spacing=18.6;
let seed=5501;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
const stars=Array.from({length:560},()=>({x:rand(),y:rand(),r:rand()*.9+.25,a:rand()*.7+.09,ph:rand()*T,color:rand()>.3?white:steel}));
const dust=Array.from({length:650},()=>({x:(rand()-.5)*24,y:rand()*8-1,z:8-rand()*102,s:.018+rand()*.035,a:.18+rand()*.72,ph:rand()*T,col:rand()>.3?white:steel}));
function halo(x,y,r,c,a){if(r<1)return;const grd=ctx.createRadialGradient(x,y,0,x,y,r);grd.addColorStop(0,rgba(c,a));grd.addColorStop(.12,rgba(c,a*.68));grd.addColorStop(.40,rgba(c,a*.19));grd.addColorStop(1,rgba(c,0));ctx.fillStyle=grd;ctx.fillRect(x-r,y-r,r*2,r*2)}
function background(){const g=ctx.createLinearGradient(0,0,0,H);g.addColorStop(0,rgba(blend([100,155,190],[5,13,31],night)));g.addColorStop(.48,rgba(blend([192,216,219],[21,41,68],night)));g.addColorStop(.77,rgba(blend([225,216,193],[36,62,88],night)));g.addColorStop(1,rgba(blend([159,186,194],[10,22,43],night)));ctx.fillStyle=g;ctx.fillRect(0,0,W,H);const cx=W*(W<=740?.5:.71),cy=H*(W<=740?.3:.44);halo(cx,cy,Math.max(W,H)*.49,blend([255,241,198],[65,113,167],night),.44);halo(cx+W*.10,cy+H*.2,Math.max(W,H)*.28,blend([245,198,140],[191,122,65],night),.15);
ctx.globalCompositeOperation='screen';for(const s of stars){let x=(s.x*W-progress*19+pm[0]*6+W*2)%W,y=(s.y*H+pm[1]*8+H)%H;const a=s.a*(.18+night*.82)*(.67+.33*Math.sin(time*.88+s.ph));ctx.fillStyle=rgba(s.color,a);ctx.beginPath();ctx.arc(x,y,s.r,0,T);ctx.fill();if(s.r>.98&&s.a>.6){ctx.strokeStyle=rgba(s.color,a*.3);ctx.lineWidth=.65;ctx.beginPath();ctx.moveTo(x-3,y);ctx.lineTo(x+3,y);ctx.moveTo(x,y-3);ctx.lineTo(x,y+3);ctx.stroke()}}ctx.globalCompositeOperation='source-over';
const floor=ctx.createLinearGradient(0,H*.56,0,H);floor.addColorStop(0,rgba(blend([175,200,208],[15,31,50],night),0));floor.addColorStop(1,rgba(blend([177,195,197],[5,12,24],night),.91));ctx.fillStyle=floor;ctx.fillRect(0,H*.56,W,H*.44);
ctx.lineWidth=.65;for(let x=-16;x<=16;x+=2){const a=project([x,-1.38,eye[2]-1]),b=project([x,-1.38,eye[2]-49]);if(!a||!b)continue;ctx.strokeStyle=rgba(blend([89,122,139],[95,145,185],night),.12);ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}for(let k=0;k<25;k++){let z=Math.floor((eye[2]-2)/2)*2-k*2,a=project([-22,-1.38,z]),b=project([22,-1.38,z]);if(!a||!b)continue;ctx.strokeStyle=rgba(blend([93,122,141],[99,147,186],night),.12*(1-k/27));ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.stroke()}
}
function render(){items.sort((a,b)=>b.z-a.z);for(const e of items){if(e.type==='portrait'){
  ctx.save();
  ctx.globalAlpha=e.alpha;
  ctx.drawImage(portrait,e.x,e.y,e.width,e.height);
  ctx.restore();
}else if(e.type==='face'){ctx.beginPath();e.vs.forEach((p,i)=>i?ctx.lineTo(p.x,p.y):ctx.moveTo(p.x,p.y));ctx.closePath();ctx.fillStyle=rgba(e.col);ctx.fill();if(e.edge){ctx.strokeStyle=rgba(e.edge,.4);ctx.lineWidth=.65;ctx.stroke()}}else if(e.type==='line'){if(e.glow){ctx.strokeStyle=rgba(e.col,e.alpha*.16*night);ctx.lineWidth=e.w*4+1;ctx.beginPath();ctx.moveTo(e.p.x,e.p.y);ctx.lineTo(e.q.x,e.q.y);ctx.stroke()}ctx.strokeStyle=rgba(e.col,e.alpha);ctx.lineWidth=e.w;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(e.p.x,e.p.y);ctx.lineTo(e.q.x,e.q.y);ctx.stroke()}else if(e.type==='point'){if(e.glow&&e.r>3){ctx.globalCompositeOperation='screen';halo(e.x,e.y,e.r*3,e.col,e.alpha*.64);ctx.globalCompositeOperation='source-over'}ctx.fillStyle=rgba(e.col,e.alpha*.85);ctx.beginPath();ctx.arc(e.x,e.y,Math.max(.55,e.glow?e.r*.21:e.r),0,T);ctx.fill()}else if(e.type==='ball'){const g=ctx.createRadialGradient(e.x-e.r*.28,e.y-e.r*.32,e.r*.05,e.x,e.y,e.r);g.addColorStop(0,rgba(blend(e.col,[255,249,215],.58)));g.addColorStop(.29,rgba(e.col));g.addColorStop(.85,rgba(e.col.map(v=>v*.28)));g.addColorStop(1,rgba(blend(e.col,steel,.41)));ctx.fillStyle=g;ctx.beginPath();ctx.arc(e.x,e.y,e.r,0,T);ctx.fill()}}
}
let prev=performance.now(),tick=0,start=prev;function frame(now){requestAnimationFrame(frame);if(document.hidden||window.lumenAlbumActive||now-tick<25)return;tick=now;let dt=clamp((now-prev)/1000,0,.08);prev=now;time=reduced?0:(now-start)/1000;const target=Number(window.lumenProgress||0);progress=reduced?Math.round(target):lerp(progress,target,Math.min(1,dt*7));night=lerp(night,window.lumenDay?0:1,Math.min(1,dt*4));pm=pm.map((v,i)=>lerp(v,reduced?0:mouse[i],.07));const mobile=W<=740,z=-progress*spacing,fraction=progress-Math.floor(progress),swing=Math.sin(fraction*PI)*.9;eye=[(mobile?1.85:0)+pm[0]*.36+swing,2.45+pm[1]*.20,z+(mobile?11.3:10.9)+(reduced?0:Math.max(0,1-time/1.6)*1.75*(1-Math.min(1,progress)))];const at=[mobile?1.85:-.83,mobile?-.35:1.18,z-1.0];forward=norm(vsub(at,eye));right=norm(cross(forward,[0,1,0]));up=cross(right,forward);F=H/2/Math.tan((mobile?58:51)*PI/360);background();items=[];
for(let i=0;i<scenes.length;i++){if(Math.abs(i-progress)<.91)scenes[i]([1.85,1.3,-i*spacing],time)}
for(let j=0;j<440;j++){const zz=9-j*.23;if(zz>eye[2]||zz<eye[2]-34)continue;let a=j*.075,xx=1.85+Math.sin(a)*2.5,yy=.55+Math.sin(a*1.23)*.62,s=.4+.6*Math.pow(.5+.5*Math.sin(j*.13-time*2),3);point([xx,yy,zz],white,.026+s*.021,.22+s*.48,j%19===0)}
for(const d of dust){if(d.z>eye[2]-.65||d.z<eye[2]-34)continue;point([d.x+.16*Math.sin(time*.25+d.ph),d.y+.12*Math.cos(time*.31+d.ph),d.z],d.col,d.s,d.a*(.63+.37*Math.sin(d.ph+time*.85)),false)}
const burst=(now-(window.lumenBurstAt||-5000))/1000;if(burst<1.3&&burst>=0){let n=Math.round(progress),o=[1.85,1.3,-n*spacing],rr=.45+burst*3.8;for(let j=0;j<110;j++){let a=j*2.399963,yy=1-2*j/109,r=Math.sqrt(Math.max(0,1-yy*yy));point([o[0]+Math.cos(a)*r*rr,o[1]+yy*rr,o[2]+Math.sin(a)*r*rr],j%3?white:steel,.075+(1-burst/1.3)*.03,.85*(1-burst/1.3),j%10===0)}}
render();
}requestAnimationFrame(frame)
};
