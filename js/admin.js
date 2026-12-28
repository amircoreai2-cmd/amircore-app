/* manager panel (Persian). Every action here is also enforced by database rules. */
const ADMIN=[['content:announcement','اطلاعیه‌ها'],['content:service','خدمات'],['content:pricing','تعرفه‌ها'],['content:portfolio','نمونه‌کار'],['content:prompt','پرامپت‌ها'],['orders','سفارش‌ها'],['tickets','تیکت‌ها'],['chats','گفتگوها'],['rooms','کانال و گروه'],['suggestions','پیشنهادها'],['users','کاربران'],['settings','تنظیمات']];
const ok=r=>{if(r.error)throw r.error;return r.data};
const run=fn=>async(...a)=>{try{await fn(...a)}catch(e){console.warn(e);say(errText(e))}};
const opts=(sel)=>Object.entries(STATUS).map(([k,v])=>`<option value="${k}" ${k===sel?'selected':''}>${v[0]}</option>`).join('');
const reload=()=>{paint();loadContent()};

async function paintAdmin(v){
  const sec=SUB||'orders';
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
    <label><span>تصویر (حداکثر ۵ مگابایت)</span><input name="file" type="file" accept="image/png,image/jpeg,image/webp"></label>
    ${r.image_url?'<label class="check"><input type="checkbox" name="noimg"> حذف تصویر فعلی</label>':''}
    <label><span>ترتیب نمایش</span><input name="sort" type="number" value="${r.sort??0}"></label>
    <label class="check"><input type="checkbox" name="published" ${r.published===false?'':'checked'}> نمایش روی سایت</label>${btn('ذخیره')}</form>`,b=>onSubmit($('form',b),async(d,f)=>{
    const row={kind,title_fa:d.title_fa,title_en:d.title_en,body_fa:d.body_fa,body_en:d.body_en,published:!!d.published,sort:+d.sort||0};
    if(kind==='pricing'){row.price_toman=d.price_toman===''?null:+d.price_toman;row.price_usd=d.price_usd===''?null:+d.price_usd}
    if(d.noimg)row.image_url=null;
    const file=f.file.files[0];
    if(file){const path=`${kind}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${file.type.split('/')[1]}`;ok(await sb.storage.from('media').upload(path,file,{contentType:file.type}));row.image_url=sb.storage.from('media').getPublicUrl(path).data.publicUrl}
    ok(r.id?await sb.from('content').update(row).eq('id',r.id):await sb.from('content').insert(row));closeModal();say('ذخیره شد');reload()}));
  $('[data-new]',l).onclick=()=>edit({});
  $$('[data-edit]',l).forEach(b=>b.onclick=()=>edit(rows.find(r=>r.id==b.dataset.edit)));
  $$('[data-del]',l).forEach(b=>b.onclick=run(async()=>{if(!confirm('حذف شود؟'))return;ok(await sb.from('content').delete().eq('id',+b.dataset.del));reload()}));
 },
 async orders(l){
  const rows=ok(await sb.from('orders').select('*').order('id',{ascending:false}).limit(200));
  l.innerHTML=rows.map(o=>`<form class="card glass form" data-id="${o.id}"><h3>${esc(o.name)} · ${esc(o.project_type)}</h3><p><a dir="ltr" href="tel:${esc(o.phone)}">${esc(o.phone)}</a> · ${METHODS[o.contact_method][0]}: <bdi>${esc(o.contact_value)}</bdi></p><p>${esc(o.description)}</p><small><bdi>${esc(o.code)}</bdi> · ${fmtDate(o.created_at)}</small>
   <select name="status">${opts(o.status)}</select><textarea name="reply" rows="3" placeholder="پاسخ به مشتری">${esc(o.reply)}</textarea>${btn('ذخیره')}</form>`).join('')||none;
  $$('form',l).forEach(f=>onSubmit(f,async d=>{ok(await sb.from('orders').update({status:d.status,reply:d.reply}).eq('id',+f.dataset.id));say('ذخیره شد')}));
 },
 async tickets(l){
  const rows=ok(await sb.from('tickets').select('*,ticket_messages(*)').order('updated_at',{ascending:false}).limit(100));
  l.innerHTML=rows.map(t=>`<form class="card glass form" data-id="${t.id}"><h3>${esc(t.name)} · <bdi>${esc(t.phone)}</bdi></h3><small><bdi>${esc(t.code)}</bdi></small>
   <div class="thread">${t.ticket_messages.sort((a,b)=>a.id-b.id).map(m=>`<div class="bubble ${m.from_admin?'me':''}">${esc(m.body)}<time>${fmtDate(m.created_at)}</time></div>`).join('')}</div>
   <textarea name="body" rows="3" placeholder="پاسخ شما"></textarea><select name="status">${opts(t.status)}</select>${btn('ثبت')}</form>`).join('')||none;
  $$('form',l).forEach(f=>onSubmit(f,async d=>{const id=+f.dataset.id,old=rows.find(t=>t.id===id).status;
   if(d.body)ok(await sb.from('ticket_messages').insert({ticket_id:id,from_admin:true,body:d.body}));
   // a reply marks the ticket "answered" unless another status was chosen
   if(d.status!==old)ok(await sb.from('tickets').update({status:d.status,updated_at:new Date().toISOString()}).eq('id',id));
   say('ثبت شد');paint()}));
 },
 async chats(l){
  const rooms=ok(await sb.from('rooms').select('*, messages(created_at)').in('kind',['direct','support']).order('created_at',{referencedTable:'messages',ascending:false}).limit(1,{referencedTable:'messages'}));
  const users=ok(await sb.from('profiles').select('id,full_name,phone'));
  const name=id=>users.find(u=>u.id===id)?.full_name||'کاربر';
  const list=rooms.filter(r=>r.messages.length).sort((a,b)=>b.messages[0].created_at.localeCompare(a.messages[0].created_at));
  l.innerHTML=list.map(r=>`<button type="button" class="row glass" data-room="${r.id}">${icon('chat')}<span>${esc(name(r.owner))}</span>${r.messages[0].created_at>r.admin_read_at?'<i class="dot"></i>':''}<small>${r.kind==='support'?'پشتیبانی':'مدیر'}</small></button>`).join('')||none;
  $$('[data-room]',l).forEach(b=>b.onclick=()=>{const r=list.find(x=>x.id==b.dataset.room);l.dataset.name=name(r.owner)+(r.kind==='support'?' (پشتیبانی)':'');openChat(r.id,l)});
 },
 async rooms(l){
  const rooms=ok(await sb.from('rooms').select('*').in('kind',['channel','group']).order('id'));
  l.innerHTML=`<form class="card glass form" id="newRoom">${field('title','نام کانال یا گروه','maxlength="60"')}<select name="kind"><option value="channel">کانال (فقط مدیر پیام می‌دهد)</option><option value="group">گروه (اعضا هم پیام می‌دهند)</option></select>${btn('ساختن')}</form>`+
   rooms.map(r=>`<article class="row glass"><span>${esc(r.title)} · ${r.kind==='channel'?'کانال':'گروه'}</span><button type="button" class="link" data-a="chat" data-id="${r.id}">گفتگو</button><button type="button" class="link" data-a="link" data-id="${r.id}">کپی لینک</button><button type="button" class="link" data-a="members" data-id="${r.id}">اعضا</button><button type="button" class="link" data-a="post" data-id="${r.id}">${r.members_can_post?'اعضا می‌نویسند':'فقط مدیر'}</button><button type="button" class="link danger" data-a="del" data-id="${r.id}">حذف</button></article>`).join('');
  onSubmit($('#newRoom',l),async d=>{ok(await sb.from('rooms').insert({title:d.title,kind:d.kind,members_can_post:d.kind==='group',invite_code:crypto.randomUUID().replace(/-/g,'')}));paint()});
  $$('[data-a]',l).forEach(b=>b.onclick=run(async()=>{const r=rooms.find(x=>x.id==b.dataset.id),a=b.dataset.a;
   if(a==='chat'){l.dataset.name=r.title;await openChat(r.id,l)}
   else if(a==='link')await copyText(location.href.split('#')[0]+'#join/'+r.invite_code);
   else if(a==='post'){ok(await sb.from('rooms').update({members_can_post:!r.members_can_post}).eq('id',r.id));paint()}
   else if(a==='del'){if(confirm('این گفتگو و همه پیام‌هایش حذف شود؟')){ok(await sb.from('rooms').delete().eq('id',r.id));paint()}}
   else await members(r)}));
 },
 async suggestions(l){
  const rows=ok(await sb.from('suggestions').select('*').order('id',{ascending:false}).limit(200));
  l.innerHTML=rows.map(s=>`<article class="card glass"><h3>${esc(s.name)}</h3><p dir="auto">${esc(s.prompt)}</p><small>${{new:'تازه',published:'منتشر شده',rejected:'رد شده'}[s.status]}</small>${s.status==='new'?`<div><button type="button" class="btn" data-id="${s.id}" data-a="published">انتشار</button> <button type="button" class="link danger" data-id="${s.id}" data-a="rejected">رد</button></div>`:''}</article>`).join('')||none;
  $$('[data-a]',l).forEach(b=>b.onclick=run(async()=>{const s=rows.find(x=>x.id==b.dataset.id);b.disabled=true;
   if(b.dataset.a==='published')ok(await sb.from('content').insert({kind:'prompt',title_fa:'پیشنهاد '+s.name,title_en:'Suggested by '+s.name,body_fa:s.prompt,body_en:s.prompt}));
   ok(await sb.from('suggestions').update({status:b.dataset.a}).eq('id',s.id));reload()}));
 },
 async users(l){
  const rows=ok(await sb.from('profiles').select('*').order('created_at',{ascending:false}));
  l.innerHTML=`<p class="note">${num(rows.length)} کاربر</p>`+rows.map(u=>`<article class="row glass"><span>${esc(u.full_name)}<br><bdi>${esc(u.phone)}</bdi> <bdi>${esc(u.email||'')}</bdi></span><small>${fmtDate(u.created_at)}</small><button type="button" class="link" data-id="${u.id}">رمز تازه</button></article>`).join('');
  $$('[data-id]',l).forEach(b=>b.onclick=()=>modal('رمز تازه برای کاربر',`<p class="note">پیش از تغییر رمز، با همان شماره ثبت‌شده تماس بگیرید و مطمئن شوید صاحب حساب است.</p><form class="form">${field('password','رمز تازه (حداقل ۸ نویسه)','minlength="8" dir="ltr"')}${btn('ثبت رمز')}</form>`,x=>onSubmit($('form',x),async d=>{
   const r=await sb.functions.invoke('signup',{body:{action:'reset',user_id:b.dataset.id,password:d.password}});if(r.error)throw r.error;closeModal();say('رمز تغییر کرد')})));
 },
 async settings(l){
  const s=Object.fromEntries(ok(await sb.from('settings').select('*')).map(r=>[r.key,r.value]));
  l.innerHTML=`<form class="card glass form">${[['instagram','آیدی اینستاگرام'],['telegram','آیدی تلگرام'],['eitaa','آیدی ایتا']].map(x=>`<label><span>${x[1]}</span><input name="${x[0]}" dir="ltr" value="${esc(s[x[0]])}"></label>`).join('')}<label><span>درباره ما (فارسی)</span><textarea name="about_fa" rows="6">${esc(s.about_fa)}</textarea></label><label><span>درباره ما (انگلیسی)</span><textarea name="about_en" rows="6" dir="ltr">${esc(s.about_en)}</textarea></label>${btn('ذخیره')}</form>`;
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
