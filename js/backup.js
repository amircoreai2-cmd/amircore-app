/* backups: one readable page that shows everything in order, or a ZIP with the same page and the real files */
const CRC=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
function makeZip(){
  const parts=[],dir=[],used=new Set();let offset=0;const enc=new TextEncoder();
  const head=list=>{const a=new Uint8Array(list.reduce((s,x)=>s+x[0],0)),v=new DataView(a.buffer);let at=0;for(const [n,val] of list){n===2?v.setUint16(at,val,true):v.setUint32(at,val,true);at+=n}return a};
  return {
    async add(path,data){
      let p=path,k=1;while(used.has(p))p=path.replace(/(\.[^./]*)?$/,m=>`-${++k}${m}`);used.add(p);
      const blob=data instanceof Blob?data:new Blob([data]),bytes=new Uint8Array(await blob.arrayBuffer());
      let c=0xffffffff;for(let i=0;i<bytes.length;i++)c=CRC[(c^bytes[i])&255]^(c>>>8);c=(c^0xffffffff)>>>0;
      const name=enc.encode(p),d=new Date(),time=d.getHours()<<11|d.getMinutes()<<5|d.getSeconds()>>1,date=(d.getFullYear()-1980)<<9|(d.getMonth()+1)<<5|d.getDate();
      const meta=[[2,20],[2,0x0800],[2,0],[2,time],[2,date],[4,c],[4,blob.size],[4,blob.size],[2,name.length],[2,0]];
      parts.push(head([[4,0x04034b50],...meta]),name,blob);
      dir.push(head([[4,0x02014b50],[2,20],...meta,[2,0],[2,0],[2,0],[4,0],[4,offset]]),name);
      offset+=30+name.length+blob.size;
    },
    blob(){const size=dir.reduce((s,x)=>s+x.length,0),n=dir.length/2;
      return new Blob([...parts,...dir,head([[4,0x06054b50],[2,0],[2,0],[2,n],[2,n],[4,size],[4,offset],[2,0]])],{type:'application/zip'})}
  };
}
const safeName=s=>String(s||'file').replace(/[\\/:*?"<>|\u0000-\u001f]+/g,' ').trim().slice(0,90)||'file';
const extOf=u=>(String(u).split('?')[0].match(/\.[a-z0-9]{1,8}$/i)||[''])[0];
const SECTIONS=[
 ['orders','سفارش‌ها',o=>o.code,[['name','نام'],['phone','تلفن'],['contact_value','راه تماس'],['project_type','نوع پروژه'],['description','توضیحات'],['status','وضعیت'],['reply','پاسخ شما'],['pay_amount','مبلغ'],['pay_state','پرداخت'],['created_at','تاریخ']]],
 ['tickets','درخواست‌های پشتیبانی',t=>t.code,[['name','نام'],['phone','تلفن'],['status','وضعیت'],['talk','گفتگو'],['created_at','تاریخ']]],
 ['chats','گفتگوها و کانال‌ها',c=>c.title,[['talk','پیام‌ها']]],
 ['profiles','کاربران',p=>p.full_name,[['phone','تلفن'],['email','ایمیل'],['created_at','عضویت'],['suspended','تعلیق']]],
 ['content','محتوای سایت و وبلاگ',c=>c.title_fa||c.title_en,[['kind','بخش'],['title_en','عنوان انگلیسی'],['body_fa','متن'],['body_en','متن انگلیسی'],['price_toman','تومان'],['price_usd','دلار'],['link_url','لینک'],['created_at','تاریخ']]],
 ['suggestions','پیشنهادها',x=>x.name,[['prompt','متن'],['status','وضعیت'],['created_at','تاریخ']]]
];
const KINDS={service:'خدمات',pricing:'تعرفه',portfolio:'نمونه‌کار',prompt:'پرامپت',announcement:'اطلاعیه',ad:'تبلیغ',post:'وبلاگ'};
const PAYST={none:'پرداخت نشده',sent:'فیش ارسال شده',approved:'تأیید شده',rejected:'فیش رد شده'};
const show=(k,v)=>v==null||v===''?'':k==='created_at'?new Date(v).toLocaleString('fa-IR'):k==='status'?(STATUS[v]?.[0]||v):k==='pay_state'?PAYST[v]:k==='kind'?KINDS[v]||v:k==='suspended'?(v?'بله':''):String(v);
const REPORT_CSS='*{box-sizing:border-box}body{margin:0;font-family:Vazirmatn,Tahoma,sans-serif;background:#eef3fc;color:#06192f;line-height:2}main{max-width:820px;margin:auto;padding:16px}header{background:linear-gradient(120deg,#00b8f5,#1a5cff 35%,#7a22d6 70%,#e62ec4);color:#fff;border-radius:24px;padding:24px;text-align:center}h1{margin:0;font-size:24px}h2{margin:34px 0 10px;border-bottom:3px solid #7a22d6;padding-bottom:4px;font-size:20px}nav{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}nav a{background:#fff;border-radius:20px;padding:4px 14px;color:#1a5cff;text-decoration:none}section.card{background:#fff;border-radius:18px;padding:14px 18px;margin:12px 0;box-shadow:0 4px 14px rgba(27,18,102,.08)}h3{margin:0 0 6px;font-size:17px}dl{margin:0}dl div{padding:5px 0;border-top:1px solid #edf0f7}dt{font-size:12px;color:#6b7a90}dd{margin:0;white-space:pre-wrap;overflow-wrap:anywhere}img,video{display:block;max-width:100%;border-radius:14px;margin:8px 0}a.file{display:inline-block;margin:6px 0;padding:6px 16px;border-radius:20px;background:#eef1ff;color:#1a5cff;text-decoration:none;overflow-wrap:anywhere}@media print{body{background:#fff}section.card{break-inside:avoid;box-shadow:none;border:1px solid #ccc}nav{display:none}}';
/* oneFile: pictures and files are stored inside the page itself; otherwise the page points to the files in the ZIP */
async function fullBackup(progress,oneFile){
  const all=async t=>{const out=[];for(let from=0;;from+=1000){const {data,error}=await sb.from(t).select('*').range(from,from+999);if(error)throw error;out.push(...data);if(data.length<1000)return out}};
  const db={},failed=[],skipped=[];
  progress('در حال گرفتن اطلاعات…');
  for(const t of ['profiles','orders','tickets','ticket_messages','messages','content','suggestions','order_files','pay_info','settings','rooms'])db[t]=await all(t);
  const who=Object.fromEntries(db.profiles.map(p=>[p.id,p.full_name]));
  const when=d=>new Date(d).toLocaleString('fa-IR');
  db.tickets.forEach(t=>t.talk=db.ticket_messages.filter(m=>m.ticket_id===t.id).sort((a,b)=>a.id-b.id).map(m=>`${m.from_admin?'شما':t.name} · ${when(m.created_at)}\n${m.body}`).join('\n\n'));
  db.chats=db.rooms.map(r=>({title:r.title||((r.kind==='support'?'پشتیبانی ':'گفتگو با ')+(who[r.owner]||'')),talk:db.messages.filter(m=>m.room_id===r.id).sort((a,b)=>a.id-b.id).map(m=>`${who[m.sender]||'شما'} · ${when(m.created_at)}\n${m.body}`).join('\n\n')})).filter(c=>c.talk);
  /* every file, with the card it belongs to */
  const files=[],web=(owner,url,path)=>files.push({owner,path,get:async()=>{const r=await fetch(url);if(!r.ok)throw 0;return r.blob()}});
  const locked=(owner,bucket,key,path)=>files.push({owner,path,get:async()=>{const {data,error}=await sb.storage.from(bucket).download(key);if(error)throw error;return data}});
  const pay=db.pay_info[0]||{},general={},brand={};
  db.content.forEach(c=>{const t=safeName(c.title_fa||c.title_en);
    if(c.image_url)web(c,c.image_url,`عکس‌ها/${t}${extOf(c.image_url)}`);
    (c.gallery||[]).forEach((u,i)=>web(c,u,`عکس‌ها/${t}-${i+1}${extOf(u)}`));
    if(c.file_url)web(c,c.file_url,`فایل‌های-تبلیغ/${safeName(c.file_name)}`)});
  db.settings.forEach(s=>{if(s.key==='popup_image'&&/^https:/.test(s.value))web(general,s.value,`عکس‌ها/خوشامد${extOf(s.value)}`)});
  if(pay.file_url)web(general,pay.file_url,`راهنمای-پرداخت/${safeName(pay.file_name)}`);
  const order=Object.fromEntries(db.orders.map(o=>[o.id,o]));
  db.order_files.forEach(f=>locked(order[f.order_id],'deliveries',f.path,`پروژه‌های-تحویلی/${order[f.order_id]?.code}/${safeName(f.name)}`));
  db.orders.forEach(o=>{if(o.receipt_path)locked(o,'receipts',o.receipt_path,`فیش‌های-پرداخت/${o.code}${extOf(o.receipt_path)}`)});
  [['assets/logo-full.png','برند/لوگو.png'],['assets/app-icon.png','برند/آیکون-برنامه.png'],['assets/app-promo.webp','برند/پوستر-برنامه.webp'],['assets/robot/26.webp','برند/ربات.webp']].forEach(x=>web(brand,x[0],x[1]));
  ['Digital Identity','Digital Dawn','Broadening Horizons','Bright Studio Plucks'].forEach((n,i)=>web(brand,`assets/audio/${i+1}.mp3`,`موسیقی/${n}.mp3`));
  const zip=oneFile?null:makeZip(),html=new Map();let n=0,inside=0;
  const dataUrl=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(b)});
  for(const f of files){progress(`در حال دریافت فایل ${num(++n)} از ${num(files.length)}…`);
    try{const blob=await f.get(),name=f.path.split('/').pop(),image=/\.(png|jpe?g|webp|gif)$/i.test(name),video=/\.(mp4|webm)$/i.test(name);
      let src;
      if(zip){await zip.add(f.path,blob);src=f.path.split('/').map(encodeURIComponent).join('/')}
      // a single page has to stay small enough for a phone to open
      else if(blob.size>20971520||inside+blob.size>83886080){skipped.push(f.path);html.set(f.owner,(html.get(f.owner)||'')+`<p>فایل بزرگ «${esc(name)}» در پشتیبان ZIP است.</p>`);continue}
      else{inside+=blob.size;src=await dataUrl(blob)}
      html.set(f.owner,(html.get(f.owner)||'')+(image?`<img src="${src}" alt="${esc(name)}">`:video?`<video src="${src}" controls></video>`:'')+`<a class="file" href="${src}" download="${esc(name)}">⬇ ${esc(name)}</a> `);
    }catch(e){failed.push(f.path)}}
  progress('در حال ساختن گزارش…');
  const card=(title,row,cols,extra='')=>`<section class="card"><h3 dir="auto">${esc(title||'—')}</h3><dl>${cols.map(([k,label])=>{const v=show(k,row[k]);return v?`<div><dt>${label}</dt><dd dir="auto">${esc(v)}</dd></div>`:''}).join('')}</dl>${extra}</section>`;
  const set=Object.fromEntries(db.settings.map(s=>[s.key,s.value]));
  const parts=SECTIONS.map(([key,label,title,cols],i)=>({id:'s'+i,label,n:db[key].length,body:db[key].map(r=>card(title(r),r,cols,html.get(r)||'')).join('')}));
  parts.push({id:'texts',label:'متن‌ها و راهنمای پرداخت',n:1,body:card('درباره ما و شبکه‌ها',set,[['about_fa','درباره ما'],['about_en','About'],['instagram','اینستاگرام']])+card('راهنمای پرداخت',pay,[['text_fa','متن'],['text_en','متن انگلیسی']],html.get(general)||'')});
  parts.push({id:'brand',label:'برند و موسیقی',n:1,body:`<section class="card">${html.get(brand)||''}</section>`});
  const page=`<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>پشتیبان AmirCore.AI</title><style>${REPORT_CSS}</style><main><header><h1>پشتیبان AmirCore.AI</h1><div>${esc(new Date().toLocaleString('fa-IR'))}</div><div>خصوصی است؛ برای کسی نفرستید.</div></header><nav>${parts.map(p=>`<a href="#${p.id}">${p.label}</a>`).join('')}</nav>${failed.length?`<section class="card"><h3>فایل‌هایی که دریافت نشد</h3><p>${failed.map(esc).join('<br>')}</p></section>`:''}${parts.map(p=>`<h2 id="${p.id}">${p.label}</h2>${p.n?p.body:'<p>موردی نیست.</p>'}`).join('')}</main></html>`;
  if(!zip)return {blob:new Blob([page],{type:'text/html'}),failed:failed.length,skipped:skipped.length};
  await zip.add('گزارش-کامل.html',page);
  return {blob:zip.blob(),failed:failed.length,skipped:0};
}
