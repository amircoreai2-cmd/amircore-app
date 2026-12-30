/* manager panel (Persian). Every action here is also enforced by database rules. */
const ADMIN=[['content:ad','تبلیغات'],['content:announcement','اطلاعیه‌ها'],['content:service','خدمات'],['content:pricing','تعرفه‌ها'],['content:portfolio','نمونه‌کار'],['content:prompt','پرامپت‌ها'],['orders','سفارش‌ها'],['tickets','تیکت‌ها'],['chats','گفتگوها'],['rooms','کانال و گروه'],['suggestions','پیشنهادها'],['users','کاربران'],['settings','تنظیمات']];
const ok=r=>{if(r.error)throw r.error;return r.data};
const run=fn=>async(...a)=>{try{await fn(...a)}catch(e){console.warn(e);say(errText(e))}};
const opts=(sel)=>Object.entries(STATUS).map(([k,v])=>`<option value="${k}" ${k===sel?'selected':''}>${v[0]}</option>`).join('');
const reload=()=>{paint();loadContent()};

async function dashboard(v){
  const count=(t,f)=>{let q=sb.from(t).select('*',{count:'exact',head:true});return (f?f(q):q).then(r=>r.count||0)};
  v.innerHTML=`<h2>پیشخوان مدیریت</h2><div class="stats"></div><h3>تازه‌ترین رویدادها</h3><div class="list"></div>`;
  const items=[['admin:orders','order','سفارش در انتظار',count('orders',q=>q.eq('status','open'))],['admin:tickets','support','تیکت در انتظار',count('tickets',q=>q.eq('status','open'))],
    ['admin:users','user','کاربر',count('profiles')],['admin:suggestions','explore','پیشنهاد تازه',count('suggestions',q=>q.eq('status','new'))]];
  const n=await Promise.all(items.map(i=>i[3]));
  const s=$('.stats',v);if(!s)return;
  s.innerHTML=items.map((i,k)=>`<button type="button" class="glass" data-go="${i[0]}">${icon(i[1])}<b>${num(n[k])}</b><span>${i[2]}</span></button>`).join('');
  $('.list',v).innerHTML=NOTES.slice(0,8).map(x=>`<article class="row glass"><span>${esc(noteText(x))}</span><small>${fmtDate(x.created_at)}</small></article>`).join('')||none;
}
const dropPromo=url=>sb.storage.from('promos').remove([url.split('/promos/')[1]]);
const account=async body=>{const r=await sb.functions.invoke('signup',{body});if(r.error)throw r.error};
/* open (or create) a conversation with any user, even one who never wrote */
async function talkTo(host,user,kind){
  const id=await rpc('admin_open_room',{p_user:user.id,p_kind:kind});
  host.dataset.name=user.full_name+(kind==='support'?' (پشتیبانی)':'');await openChat(id,host);
}
const search=(l,ph)=>{const i=$('input.search',l);i.oninput=()=>{const q=toEnDigits(i.value).toLowerCase();$$('[data-q]',l).forEach(e=>e.hidden=!e.dataset.q.includes(q))}};

async function paintAdmin(v){
  const sec=SUB||'content/ad';
  v.innerHTML=`<h2>پنل مدیریت</h2><div class="chips">${ADMIN.map(a=>`<button type="button" data-go="admin:${a[0].replace(':','/')}" class="${sec===a[0].replace(':','/')?'on':''}">${a[1]}</button>`).join('')}</div><div class="list"><p class="empty">…</p></div>`;
  const l=$('.list',v),[s,kind]=sec.split('/');
  try{await PANEL[s](l,kind)}catch(e){l.innerHTML=`<p class="empty">${errText(e)}</p>`}
}
const none='<p class="empty">موردی نیست.</p>';
const PANEL={
 async content(l,kind){
  const rows=ok(await sb.from('content').select('*').eq('kind',kind).order('sort').order('id',{ascending:false}));
  l.innerHTML=`<button type="button" class="btn" data-new>افزودن</button>`+(rows.map(r=>`<article class="row glass"><span>${esc(r.title_fa||r.title_en)}${r.published?'':' (پنهان)'}</span><button type="button" class="link" data-edit="${r.id}">ویرایش</button><button type="button" class="link danger" data-del="${r.id}">حذف</button></article>`).join('')||none);
  const edit=r=>modal(r.id?'ویرایش':'مورد تازه',`<form class="form">
    <label><span>عنوان فارسی</span><input name="title_fa" value="${esc(r.title_fa)}" required></label><label><span>عنوان انگلیسی</span><input name="title_en" dir="ltr" value="${esc(r.title_en)}"></label>
    <label><span>${kind==='prompt'?'متن پرامپت':'متن فارسی'}</span><textarea name="body_fa" rows="4" dir="auto">${esc(r.body_fa)}</textarea></label><label><span>متن انگلیسی</span><textarea name="body_en" rows="4" dir="ltr">${esc(r.body_en)}</textarea></label>
    ${kind==='pricing'?`<label><span>قیمت تومان (خالی = تماس بگیرید)</span><input name="price_toman" type="number" min="0" value="${r.price_toman??''}"></label><label><span>قیمت دلار</span><input name="price_usd" type="number" min="0" step="0.01" value="${r.price_usd??''}"></label>`:''}
    ${kind==='ad'?`<label><span>لینک دکمه «مشاهده» (اختیاری)</span><input name="link_url" type="url" dir="ltr" maxlength="500" pattern="https://.*" placeholder="https://" value="${esc(r.link_url)}"></label>
    <label><span>فایل برای دانلود کاربران (حداکثر ۵۰ مگابایت؛ برای همه قابل دریافت است)</span><input name="attach" type="file"></label>
    ${r.file_url?`<label class="check"><input type="checkbox" name="nofile"> حذف فایل فعلی (<bdi>${esc(r.file_name)}</bdi>)</label>`:''}`:''}
    <label><span>تصویر (حداکثر ۵ مگابایت)</span><input name="file" type="file" accept="image/png,image/jpeg,image/webp"></label>
    ${r.image_url?'<label class="check"><input type="checkbox" name="noimg"> حذف تصویر فعلی</label>':''}
    <label><span>ترتیب نمایش</span><input name="sort" type="number" value="${r.sort??0}"></label>
    <label class="check"><input type="checkbox" name="published" ${r.published===false?'':'checked'}> نمایش روی سایت</label>${btn('ذخیره')}</form>`,b=>onSubmit($('form',b),async(d,f)=>{
    const row={kind,title_fa:d.title_fa,title_en:d.title_en,body_fa:d.body_fa,body_en:d.body_en,published:!!d.published,sort:+d.sort||0};
    if(kind==='pricing'){row.price_toman=d.price_toman===''?null:+d.price_toman;row.price_usd=d.price_usd===''?null:+d.price_usd}
    if(d.noimg)row.image_url=null;
    let file=f.file.files[0];
    if(file){file=await shrink(file);const path=`${kind}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${file.type.split('/')[1]}`;ok(await sb.storage.from('media').upload(path,file,{contentType:file.type}));row.image_url=sb.storage.from('media').getPublicUrl(path).data.publicUrl}
    if(kind==='ad'){
      row.link_url=d.link_url||null;
      if(d.nofile){row.file_url=null;row.file_name=null}
      const extra=f.attach.files[0];
      if(extra){if(extra.size>52428800)return say('حجم فایل بیشتر از ۵۰ مگابایت است');say('در حال ارسال فایل…');
        const ext=(extra.name.match(/\.[a-z0-9]{1,8}$/i)||[''])[0].toLowerCase(),path=`${crypto.randomUUID()}${ext}`;
        let up=await sb.storage.from('promos').upload(path,extra,{contentType:extra.type||'application/octet-stream'});
        if(up.error)up=await sb.storage.from('promos').upload(path,new Blob([extra],{type:'application/octet-stream'}),{contentType:'application/octet-stream'});
        ok(up);row.file_url=sb.storage.from('promos').getPublicUrl(path).data.publicUrl;row.file_name=extra.name.slice(-200)}
    }
    ok(r.id?await sb.from('content').update(row).eq('id',r.id):await sb.from('content').insert(row));
    if(r.file_url&&'file_url' in row&&row.file_url!==r.file_url)await dropPromo(r.file_url);
    closeModal();say('ذخیره شد');reload()}));
  $('[data-new]',l).onclick=()=>edit({});
  $$('[data-edit]',l).forEach(b=>b.onclick=()=>edit(rows.find(r=>r.id==b.dataset.edit)));
  $$('[data-del]',l).forEach(b=>b.onclick=run(async()=>{if(!confirm('حذف شود؟'))return;const old=rows.find(r=>r.id==b.dataset.del);ok(await sb.from('content').delete().eq('id',+b.dataset.del));if(old?.file_url)await dropPromo(old.file_url);reload()}));
 },
 async orders(l){
  const rows=ok(await sb.from('orders').select('*, order_files(id,name,size,path)').order('id',{ascending:false}).limit(200));
  l.innerHTML=rows.map(o=>`<form class="card glass form" data-id="${o.id}"><h3>${esc(o.name)} · ${esc(o.project_type)}</h3><p><a dir="ltr" href="tel:${esc(o.phone)}">${esc(o.phone)}</a> · ${METHODS[o.contact_method][0]}: <bdi>${esc(o.contact_value)}</bdi></p><p>${linkify(o.description)}</p><small><bdi>${esc(o.code)}</bdi> · ${fmtDate(o.created_at)}</small>
   <select name="status">${opts(o.status)}</select><textarea name="reply" rows="3" placeholder="پاسخ به مشتری">${esc(o.reply)}</textarea>${btn('ذخیره')}<div class="files"><b>فایل تحویلی</b>${(o.order_files||[]).map(x=>`<div class="file"><span dir="auto">${esc(x.name)}</span><small dir="ltr">${fileSize(x.size)}</small><button type="button" class="link danger" data-del="${x.id}">حذف</button></div>`).join('')}<label class="btn ghostbtn upload">+ ارسال فایل به مشتری<input type="file" hidden></label><small>حداکثر ۵۰ مگابایت</small></div></form>`).join('')||none;
  $$('form',l).forEach(f=>{const o=rows.find(x=>x.id===+f.dataset.id);
    onSubmit(f,async d=>{ok(await sb.from('orders').update({status:d.status,reply:d.reply}).eq('id',o.id));say('ذخیره شد')});
    const input=$('input[type=file]',f);
    input.onchange=run(async()=>{const file=input.files[0];if(!file)return;
      if(file.size>52428800){input.value='';return say('حجم فایل بیشتر از ۵۰ مگابایت است')}
      say('در حال ارسال…');
      const ext=(file.name.match(/\.[a-z0-9]{1,8}$/i)||[''])[0].toLowerCase(),path=`${o.id}/${crypto.randomUUID()}${ext}`;
      ok(await sb.storage.from('deliveries').upload(path,file,{contentType:file.type||'application/octet-stream'}));
      const r=await sb.from('order_files').insert({order_id:o.id,path,name:file.name.slice(-200),size:file.size});
      if(r.error){await sb.storage.from('deliveries').remove([path]);throw r.error}
      say('فایل برای مشتری ارسال شد');paint()});
    $$('[data-del]',f).forEach(b=>b.onclick=run(async()=>{if(!confirm('این فایل حذف شود؟'))return;const x=o.order_files.find(y=>y.id===+b.dataset.del);
      ok(await sb.storage.from('deliveries').remove([x.path]));ok(await sb.from('order_files').delete().eq('id',x.id));paint()}));
  });
 },
 async tickets(l){
  const rows=ok(await sb.from('tickets').select('*,ticket_messages(*)').order('updated_at',{ascending:false}).limit(100));
  l.innerHTML=rows.map(t=>`<form class="card glass form" data-id="${t.id}"><h3>${esc(t.name)} · <bdi>${esc(t.phone)}</bdi></h3><small><bdi>${esc(t.code)}</bdi></small>
   <div class="thread">${t.ticket_messages.sort((a,b)=>a.id-b.id).map(m=>`<div class="bubble ${m.from_admin?'me':''}">${linkify(m.body)}<time>${fmtDate(m.created_at)}</time></div>`).join('')}</div>
   <textarea name="body" rows="3" placeholder="پاسخ شما"></textarea><select name="status">${opts(t.status)}</select>${btn('ثبت')}</form>`).join('')||none;
  $$('form',l).forEach(f=>onSubmit(f,async d=>{const id=+f.dataset.id,old=rows.find(t=>t.id===id).status;
   if(d.body)ok(await sb.from('ticket_messages').insert({ticket_id:id,from_admin:true,body:d.body}));
   // a reply marks the ticket "answered" unless another status was chosen
   if(d.status!==old)ok(await sb.from('tickets').update({status:d.status,updated_at:new Date().toISOString()}).eq('id',id));
   say('ثبت شد');paint()}));
 },
 async chats(l){
  const rooms=ok(await newest(sb.from('rooms').select('*, messages(body,created_at)').in('kind',['direct','support'])));
  const users=ok(await sb.from('profiles').select('id,full_name,phone,suspended').order('full_name'));
  const host=view(),who=id=>users.find(u=>u.id===id)||{id,full_name:'کاربر',phone:''};
  const list=rooms.filter(r=>r.messages.length).sort((a,b)=>b.messages[0].created_at.localeCompare(a.messages[0].created_at));
  back=()=>paint();
  l.innerHTML=`<button type="button" class="btn" data-new>+ پیام تازه</button><input class="search" type="search" placeholder="جستجوی نام یا شماره">`+
   (list.map(r=>{const u=who(r.owner),m=r.messages[0];return row(`data-room="${r.id}" data-q="${esc((u.full_name+' '+u.phone).toLowerCase())}"`,esc(u.full_name.slice(0,1)),esc(u.full_name)+(r.kind==='support'?' · پشتیبانی':''),esc(m.body.slice(0,60)),m.created_at,!r.admin_read_at||m.created_at>r.admin_read_at)}).join('')||'<p class="empty">هنوز گفتگویی نیست. با «پیام تازه» شروع کنید.</p>');
  search(l);
  $$('[data-room]',l).forEach(b=>b.onclick=()=>{const r=list.find(x=>x.id==b.dataset.room);host.dataset.name=who(r.owner).full_name+(r.kind==='support'?' (پشتیبانی)':'');openChat(r.id,host)});
  $('[data-new]',l).onclick=()=>modal('پیام تازه به…',`<input class="search" type="search" placeholder="جستجوی نام یا شماره">`+(users.map(u=>`<button type="button" class="row" data-u="${u.id}" data-q="${esc((u.full_name+' '+u.phone).toLowerCase())}"><span>${esc(u.full_name)}${u.suspended?' (تعلیق)':''}</span><bdi>${esc(u.phone)}</bdi></button>`).join('')||none),
   b=>{search(b);$$('[data-u]',b).forEach(x=>x.onclick=run(async()=>{closeModal();await talkTo(host,who(x.dataset.u),'direct')}))});
 },
 async rooms(l){
  const rooms=ok(await sb.from('rooms').select('*').in('kind',['channel','group']).order('id'));
  l.innerHTML=`<form class="card glass form" id="newRoom">${field('title','نام کانال یا گروه','maxlength="60"')}<select name="kind"><option value="channel">کانال (فقط مدیر پیام می‌دهد)</option><option value="group">گروه (اعضا هم پیام می‌دهند)</option></select>${btn('ساختن')}</form>`+
   rooms.map(r=>`<article class="row glass"><span>${esc(r.title)} · ${r.kind==='channel'?'کانال':'گروه'}</span><button type="button" class="link" data-a="chat" data-id="${r.id}">گفتگو</button><button type="button" class="link" data-a="link" data-id="${r.id}">کپی لینک</button><button type="button" class="link" data-a="members" data-id="${r.id}">اعضا</button><button type="button" class="link" data-a="post" data-id="${r.id}">${r.members_can_post?'اعضا می‌نویسند':'فقط مدیر'}</button><button type="button" class="link danger" data-a="del" data-id="${r.id}">حذف</button></article>`).join('');
  onSubmit($('#newRoom',l),async d=>{ok(await sb.from('rooms').insert({title:d.title,kind:d.kind,members_can_post:d.kind==='group',invite_code:crypto.randomUUID().replace(/-/g,'')}));paint()});
  $$('[data-a]',l).forEach(b=>b.onclick=run(async()=>{const r=rooms.find(x=>x.id==b.dataset.id),a=b.dataset.a;
   if(a==='chat'){const h=view();h.dataset.name=r.title;back=()=>paint();await openChat(r.id,h)}
   else if(a==='link')await copyText(location.href.split('#')[0]+'#join/'+r.invite_code);
   else if(a==='post'){ok(await sb.from('rooms').update({members_can_post:!r.members_can_post}).eq('id',r.id));paint()}
   else if(a==='del'){if(confirm('این گفتگو و همه پیام‌هایش حذف شود؟')){ok(await sb.from('rooms').delete().eq('id',r.id));paint()}}
   else await members(r)}));
 },
 async suggestions(l){
  const rows=ok(await sb.from('suggestions').select('*').order('id',{ascending:false}).limit(200));
  l.innerHTML=rows.map(s=>`<article class="card glass"><h3>${esc(s.name)}</h3><p dir="auto">${linkify(s.prompt)}</p><small>${{new:'تازه',published:'منتشر شده',rejected:'رد شده'}[s.status]}</small>${s.status==='new'?`<div><button type="button" class="btn" data-id="${s.id}" data-a="published">انتشار</button> <button type="button" class="link danger" data-id="${s.id}" data-a="rejected">رد</button></div>`:''}</article>`).join('')||none;
  $$('[data-a]',l).forEach(b=>b.onclick=run(async()=>{const s=rows.find(x=>x.id==b.dataset.id);b.disabled=true;
   if(b.dataset.a==='published')ok(await sb.from('content').insert({kind:'prompt',title_fa:'پیشنهاد '+s.name,title_en:'Suggested by '+s.name,body_fa:s.prompt,body_en:s.prompt}));
   ok(await sb.from('suggestions').update({status:b.dataset.a}).eq('id',s.id));reload()}));
 },
 async users(l){
  const rows=ok(await sb.from('profiles').select('*').order('created_at',{ascending:false}));
  const host=view();back=()=>paint();
  l.innerHTML=`<p class="note">${num(rows.length)} کاربر</p><input class="search" type="search" placeholder="جستجوی نام یا شماره">`+rows.map(u=>`<article class="card glass user" data-q="${esc((u.full_name+' '+u.phone).toLowerCase())}"><h3>${esc(u.full_name)} ${u.suspended?'<span class="status s-cancelled">تعلیق‌شده</span>':''}</h3><p><bdi>${esc(u.phone)}</bdi> <bdi>${esc(u.email||'')}</bdi></p><small>عضویت: ${fmtDate(u.created_at)}</small>
   <div class="actions"><button type="button" class="btn" data-id="${u.id}" data-a="msg">پیام</button><button type="button" class="btn ghostbtn" data-id="${u.id}" data-a="pass">رمز تازه</button><button type="button" class="link danger" data-id="${u.id}" data-a="sus">${u.suspended?'رفع تعلیق':'تعلیق حساب'}</button></div></article>`).join('');
  search(l);
  $$('[data-a]',l).forEach(b=>b.onclick=run(async()=>{const u=rows.find(x=>x.id===b.dataset.id),a=b.dataset.a;
   if(a==='msg')return talkTo(host,u,'direct');
   if(a==='sus'){if(!confirm(u.suspended?`تعلیق حساب «${u.full_name}» برداشته شود؟`:`حساب «${u.full_name}» تعلیق شود؟ دیگر نمی‌تواند وارد شود.`))return;
     b.disabled=true;await account({action:'suspend',user_id:u.id,suspended:!u.suspended});say(u.suspended?'تعلیق برداشته شد':'حساب تعلیق شد');return paint()}
   modal('رمز تازه برای '+u.full_name,`<p class="note">پیش از تغییر رمز، با همان شماره ثبت‌شده تماس بگیرید و مطمئن شوید صاحب حساب است.</p><form class="form">${field('password','رمز تازه (حداقل ۸ نویسه)','minlength="8" dir="ltr"')}${btn('ثبت رمز')}</form>`,x=>onSubmit($('form',x),async d=>{await account({action:'reset',user_id:u.id,password:d.password});closeModal();say('رمز تغییر کرد')}));
  }));
 },
 async settings(l){
  const s=Object.fromEntries(ok(await sb.from('settings').select('*')).map(r=>[r.key,r.value]));
  l.innerHTML=`<form class="card glass form">${[['instagram','آیدی اینستاگرام (بدون @)']].map(x=>`<label><span>${x[1]}</span><input name="${x[0]}" dir="ltr" value="${esc(s[x[0]])}"></label>`).join('')}<label><span>درباره ما (فارسی)</span><textarea name="about_fa" rows="6">${esc(s.about_fa)}</textarea></label><label><span>درباره ما (انگلیسی)</span><textarea name="about_en" rows="6" dir="ltr">${esc(s.about_en)}</textarea></label>
${btn('ذخیره')}</form>`;
  l.insertAdjacentHTML('beforeend',`<div class="card glass form"><h3>پشتیبان‌گیری</h3><p class="note">یک فایل از کاربران، سفارش‌ها، پیام‌ها و محتوا دانلود می‌شود. اطلاعات خصوصی مشتریان در آن است؛ جای امن نگه دارید. (در مرورگر انجام دهید.)</p><button type="button" class="btn" data-backup>دانلود پشتیبان اطلاعات</button></div>`);
  $('[data-backup]',l).onclick=run(async()=>{
    if(IN_APK)return say('برای پشتیبان‌گیری، سایت را در مرورگر باز کنید.');
    say('در حال آماده‌سازی…');const out={date:new Date().toISOString()};
    for(const t of ['settings','content','profiles','orders','order_files','tickets','ticket_messages','rooms','members','messages','suggestions']){
      const all=[];for(let from=0;;from+=1000){const part=ok(await sb.from(t).select('*').range(from,from+999));all.push(...part);if(part.length<1000)break}out[t]=all}
    const x=document.createElement('a');x.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,1)],{type:'application/json'}));x.download=`amircore-backup-${out.date.slice(0,10)}.json`;document.body.append(x);x.click();x.remove();setTimeout(()=>URL.revokeObjectURL(x.href),30000);
  });
  onSubmit($('form',l),async d=>{ok(await sb.from('settings').upsert(Object.entries(d).map(([key,value])=>({key,value}))));say('ذخیره شد');loadContent()});
 }
};
async function members(room){
  const users=ok(await sb.from('profiles').select('id,full_name,phone').order('full_name'));
  const mem=ok(await sb.from('members').select('user_id,banned').eq('room_id',room.id));
  modal('اعضای '+room.title,users.map(u=>{const m=mem.find(x=>x.user_id===u.id);
   return `<div class="row"><span>${esc(u.full_name)} <bdi>${esc(u.phone)}</bdi>${m?.banned?' (مسدود)':''}</span>${!m?`<button type="button" class="link" data-u="${u.id}" data-a="add">افزودن</button>`:`<button type="button" class="link" data-u="${u.id}" data-a="ban">${m.banned?'رفع مسدودی':'مسدود'}</button><button type="button" class="link danger" data-u="${u.id}" data-a="remove">حذف</button>`}</div>`}).join('')||none,
  b=>$$('[data-a]',b).forEach(x=>x.onclick=run(async()=>{const q=sb.from('members'),u=x.dataset.u,a=x.dataset.a;
   if(a==='add')ok(await q.insert({room_id:room.id,user_id:u}));
   else if(a==='ban')ok(await q.update({banned:!mem.find(m=>m.user_id===u).banned}).match({room_id:room.id,user_id:u}));
   else ok(await q.delete().match({room_id:room.id,user_id:u}));
   await members(room)})));
}

async function shrink(file){
  try{const img=await createImageBitmap(file),k=Math.min(1,1600/Math.max(img.width,img.height));
    const c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    const b=await new Promise(r=>c.toBlob(r,'image/webp',.82));
    return b&&b.type==='image/webp'&&b.size<file.size?new File([b],'image.webp',{type:b.type}):file;
  }catch(_){return file}
}
