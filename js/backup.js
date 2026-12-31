/* one ZIP with the real files (pictures, videos, deliveries, receipts) and readable reports */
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
/* values that start like a formula are quoted so a spreadsheet shows them as text */
const csv=(rows,cols)=>'\ufeff'+[cols.map(c=>c[1]),...rows.map(r=>cols.map(c=>r[c[0]]))].map(l=>l.map(v=>{let s=String(v??'');if(/^[=+\-@]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'}).join(',')).join('\r\n');
const REPORTS=[
 ['profiles','کاربران',[['full_name','نام'],['phone','تلفن'],['email','ایمیل'],['created_at','عضویت'],['suspended','تعلیق']]],
 ['orders','سفارش‌ها',[['code','کد'],['name','نام'],['phone','تلفن'],['contact_value','راه تماس'],['project_type','نوع پروژه'],['description','توضیحات'],['status','وضعیت'],['reply','پاسخ'],['pay_amount','مبلغ'],['pay_state','پرداخت'],['created_at','تاریخ']]],
 ['tickets','درخواست‌های-پشتیبانی',[['code','کد'],['name','نام'],['phone','تلفن'],['status','وضعیت'],['created_at','تاریخ']]],
 ['ticket_messages','پیام‌های-پشتیبانی',[['ticket_id','شماره درخواست'],['from_admin','از مدیر'],['body','متن'],['created_at','تاریخ']]],
 ['messages','گفتگوها',[['room_id','گفتگو'],['sender','فرستنده'],['body','متن'],['created_at','تاریخ']]],
 ['content','محتوای-سایت',[['kind','بخش'],['title_fa','عنوان'],['title_en','عنوان انگلیسی'],['body_fa','متن'],['body_en','متن انگلیسی'],['price_toman','تومان'],['price_usd','دلار'],['link_url','لینک']]],
 ['suggestions','پیشنهادها',[['name','نام'],['prompt','متن'],['status','وضعیت'],['created_at','تاریخ']]]
];
async function fullBackup(progress){
  const all=async t=>{const out=[];for(let from=0;;from+=1000){const {data,error}=await sb.from(t).select('*').range(from,from+999);if(error)throw error;out.push(...data);if(data.length<1000)return out}};
  const zip=makeZip(),failed=[],db={};
  progress('در حال گرفتن اطلاعات…');
  for(const t of [...REPORTS.map(r=>r[0]),'order_files','pay_info','settings','rooms'])db[t]=await all(t);
  const who=Object.fromEntries(db.profiles.map(p=>[p.id,p.full_name]));db.messages.forEach(m=>m.sender=who[m.sender]||'مدیر');
  const room=Object.fromEntries(db.rooms.map(r=>[r.id,r.title||((r.kind==='support'?'پشتیبانی ':'گفتگو با ')+(who[r.owner]||''))]));db.messages.forEach(m=>m.room_id=room[m.room_id]||m.room_id);
  for(const [t,name,cols] of REPORTS)await zip.add(`اطلاعات/${name}.csv`,csv(db[t],cols));
  const about=db.settings.filter(s=>/^about_|instagram/.test(s.key)).map(s=>s.key+': '+s.value).join('\n\n');
  const pay=db.pay_info[0]||{};
  await zip.add('اطلاعات/متن‌ها.txt','\ufeff'+about+'\n\nراهنمای پرداخت:\n'+(pay.text_fa||''));
  const files=[];
  const web=(url,path)=>files.push({path,get:async()=>{const r=await fetch(url);if(!r.ok)throw 0;return r.blob()}});
  const locked=(bucket,key,path)=>files.push({path,get:async()=>{const {data,error}=await sb.storage.from(bucket).download(key);if(error)throw error;return data}});
  db.content.forEach(c=>{const t=safeName(c.title_fa||c.title_en);
    if(c.image_url)web(c.image_url,`عکس‌ها/${t}${extOf(c.image_url)}`);
    if(c.file_url)web(c.file_url,`فایل‌های-تبلیغ/${safeName(c.file_name)}`)});
  db.settings.forEach(s=>{if(s.key==='popup_image'&&/^https:/.test(s.value))web(s.value,`عکس‌ها/خوشامد${extOf(s.value)}`)});
  if(pay.file_url)web(pay.file_url,`راهنمای-پرداخت/${safeName(pay.file_name)}`);
  const code=Object.fromEntries(db.orders.map(o=>[o.id,o.code]));
  db.order_files.forEach(f=>locked('deliveries',f.path,`پروژه‌های-تحویلی/${code[f.order_id]}/${safeName(f.name)}`));
  db.orders.forEach(o=>{if(o.receipt_path)locked('receipts',o.receipt_path,`فیش‌های-پرداخت/${o.code}${extOf(o.receipt_path)}`)});
  [['assets/logo-full.png','برند/لوگو.png'],['assets/app-icon.png','برند/آیکون-برنامه.png'],['assets/app-promo.webp','برند/پوستر-برنامه.webp'],['assets/robot/26.webp','برند/ربات.webp']].forEach(x=>web(x[0],x[1]));
  ['Digital Identity','Digital Dawn','Broadening Horizons','Bright Studio Plucks'].forEach((n,i)=>web(`assets/audio/${i+1}.mp3`,`موسیقی/${n}.mp3`));
  let n=0;
  for(const f of files){progress(`در حال دریافت فایل ${num(++n)} از ${num(files.length)}…`);try{await zip.add(f.path,await f.get())}catch(e){failed.push(f.path)}}
  if(failed.length)await zip.add('فایل‌های-دریافت‌نشده.txt','\ufeff'+failed.join('\n'));
  return {blob:zip.blob(),failed:failed.length};
}
