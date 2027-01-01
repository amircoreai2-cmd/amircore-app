/* manager panel (Persian). Every action here is also enforced by database rules. */
const ADMIN=[['content:ad','تبلیغات'],['content:announcement','اطلاعیه‌ها'],['content:post','وبلاگ'],['content:service','خدمات'],['content:pricing','تعرفه‌ها'],['content:portfolio','نمونه‌کار'],['content:prompt','پرامپت‌ها'],['orders','سفارش‌ها'],['tickets','تیکت‌ها'],['chats','گفتگوها'],['rooms','کانال و گروه'],['suggestions','پیشنهادها'],['users','کاربران'],['settings','تنظیمات']];
const ok=r=>{if(r.error)throw r.error;return r.data};
const run=fn=>async(...a)=>{try{await fn(...a)}catch(e){console.warn(e);say(errText(e))}};
const opts=(sel)=>Object.entries(STATUS).map(([k,v])=>`<option value="${k}" ${k===sel?'selected':''}>${v[0]}</option>`).join('');
const reload=()=>{paint();loadContent()};

async function dashboard(v){
  const count=(t,f)=>{let q=sb.from(t).select('*',{count:'exact',head:true});return (f?f(q):q).then(r=>r.count||0)};
  v.innerHTML=`<h2>پیشخوان مدیریت</h2><div class="stats">${MEMO.stats||''}</div><h3>تازه‌ترین رویدادها</h3><div class="list"></div>`;
  const items=[['admin:orders','order','سفارش در انتظار',count('orders',q=>q.eq('status','open'))],['admin:tickets','support','تیکت در انتظار',count('tickets',q=>q.eq('status','open'))],
    ['admin:users','user','کاربر',count('profiles')],['admin:suggestions','explore','پیشنهاد تازه',count('suggestions',q=>q.eq('status','new'))]];
  const n=await Promise.all(items.map(i=>i[3]));
  const s=$('.stats',v);if(!s)return;
  s.innerHTML=items.map((i,k)=>`<button type="button" class="glass" data-go="${i[0]}">${icon(i[1])}<b>${num(n[k])}</b><span>${i[2]}</span></button>`).join('');MEMO.stats=s.innerHTML;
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
  v.innerHTML=`<h2>پنل مدیریت</h2><div class="chips">${ADMIN.map(a=>`<button type="button" data-go="admin:${a[0].replace(':','/')}" class="${sec===a[0].replace(':','/')?'on':''}">${a[1]}</button>`).join('')}</div><div class="list">${MEMO['adm'+sec]||'<p class="empty">…</p>'}</div>`;
  const l=$('.list',v),[s,kind]=sec.split('/');
  // lists are shown from the last visit while the new copy loads (never forms, so nothing typed is lost)
  try{await PANEL[s](l,kind);if(['content','chats','users','suggestions'].includes(s))MEMO['adm'+sec]=l.innerHTML}catch(e){l.innerHTML=`<p class="empty">${errText(e)}</p>`}
}
const bubble=m=>`<div class="bubble ${m.from_admin?'me':''}">${linkify(m.body)}<time>${fmtDate(m.created_at)}</time></div>`;
const none='<p class="empty">موردی نیست.</p>';
const PANEL={
 async content(l,kind){
  const rows=ok(await sb.from('content').select('*').eq('kind',kind).order('sort').order('id',{ascending:false}));
  l.innerHTML=`<button type="button" class="btn" data-new>افزودن</button>`+(rows.map(r=>`<article class="row glass"><span>${esc(r.title_fa||r.title_en)}${r.published?'':' (پنهان)'}</span><button type="button" class="link" data-edit="${r.id}">ویرایش</button><button type="button" class="link danger" data-del="${r.id}">حذف</button></article>`).join('')||none);
  const edit=r=>modal(r.id?'ویرایش':'مورد تازه',`<form class="form">
    <label><span>عنوان فارسی</span><input name="title_fa" value="${esc(r.title_fa)}" required></label><label><span>عنوان انگلیسی (خالی = ترجمه خودکار)</span><input name="title_en" dir="ltr" value="${esc(r.title_en)}"></label>
    <label><span>${kind==='prompt'?'متن پرامپت':'متن فارسی'}</span><textarea name="body_fa" rows="${kind==='post'?12:4}" dir="auto">${esc(r.body_fa)}</textarea></label><label><span>متن انگلیسی (خالی = ترجمه خودکار)</span><textarea name="body_en" rows="${kind==='post'?8:4}" dir="ltr">${esc(r.body_en)}</textarea></label>
    ${kind==='pricing'?`<label><span>قیمت تومان (خالی = تماس بگیرید)</span><input name="price_toman" type="number" min="0" value="${r.price_toman??''}"></label><label><span>قیمت دلار</span><input name="price_usd" type="number" min="0" step="0.01" value="${r.price_usd??''}"></label>`:''}
    ${kind==='ad'?`<label><span>لینک دکمه «مشاهده» (اختیاری)</span><input name="link_url" type="url" dir="ltr" maxlength="500" pattern="https://.*" placeholder="https://" value="${esc(r.link_url)}"></label>
    <label><span>فایل برای دانلود کاربران (حداکثر ۵۰ مگابایت؛ برای همه قابل دریافت است)</span><input name="attach" type="file"></label>
    ${r.file_url?`<label class="check"><input type="checkbox" name="nofile"> حذف فایل فعلی (<bdi>${esc(r.file_name)}</bdi>)</label>`:''}`:''}
    <label><span>تصویر (حداکثر ۵ مگابایت)</span><input name="file" type="file" accept="image/png,image/jpeg,image/webp"></label>
    ${r.image_url?'<label class="check"><input type="checkbox" name="noimg"> حذف تصویر فعلی</label>':''}
    ${kind==='post'?`<p class="note">نشانی‌هایی که در متن می‌نویسید (با https:// یا www.) خودکار لینک می‌شوند.</p>
    <label><span>عکس‌های بیشتر داخل نوشته (تا ۸ عکس)</span><input name="photos" type="file" accept="image/png,image/jpeg,image/webp" multiple></label>
    ${(r.gallery||[]).length?`<label class="check"><input type="checkbox" name="nophotos"> حذف ${num(r.gallery.length)} عکس داخل نوشته</label>`:''}`:''}
    <label><span>ترتیب نمایش</span><input name="sort" type="number" value="${r.sort??0}"></label>
    <label class="check"><input type="checkbox" name="published" ${r.published===false?'':'checked'}> نمایش روی سایت</label>${btn('ذخیره')}</form>`,b=>onSubmit($('form',b),async(d,f)=>{
    say('در حال ذخیره…');
    const row={kind,title_fa:d.title_fa,title_en:await autoEn(d.title_fa,d.title_en,r.title_fa,r.title_en),body_fa:d.body_fa,body_en:await autoEn(d.body_fa,d.body_en,r.body_fa,r.body_en),published:!!d.published,sort:+d.sort||0};
    if(kind==='pricing'){row.price_toman=d.price_toman===''?null:+d.price_toman;row.price_usd=d.price_usd===''?null:+d.price_usd}
    if(d.noimg)row.image_url=null;
    let file=f.file.files[0];
    const upload=async f=>{f=await shrink(f);const path=`${kind}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${f.type.split('/')[1]}`;ok(await sb.storage.from('media').upload(path,f,{contentType:f.type}));return sb.storage.from('media').getPublicUrl(path).data.publicUrl};
    if(file)row.image_url=await upload(file);
    if(kind==='post'){
      const more=[...f.photos.files],keep=d.nophotos?[]:r.gallery||[];
      if(keep.length+more.length>8)return say('حداکثر ۸ عکس داخل هر نوشته');
      for(const x of more)keep.push(await upload(x));
      row.gallery=keep}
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
   <select name="status">${opts(o.status)}</select><textarea name="reply" rows="3" placeholder="پاسخ به مشتری">${esc(o.reply)}</textarea><label><span>مبلغ قابل پرداخت (مثلاً ۵۰۰ هزار تومان)</span><input name="pay_amount" maxlength="60" value="${esc(o.pay_amount)}"></label>${btn('ذخیره')}
   <div class="paybox ${o.pay_state}"><b>پرداخت: ${{none:'هنوز فیشی نرسیده',sent:'فیش رسیده؛ منتظر بررسی شما',approved:'تأیید شده',rejected:'فیش رد شده'}[o.pay_state]}</b>
   ${o.receipt_path?'<button type="button" class="btn ghostbtn" data-receipt>مشاهده فیش</button>':''}
   <label class="check"><input type="checkbox" data-approve ${o.pay_state==='approved'?'checked':''}> پرداخت را تأیید می‌کنم (فایل برای مشتری باز شود)</label>
   ${o.pay_state==='sent'?'<button type="button" class="link danger" data-reject>رد فیش</button>':''}</div><div class="files"><b>فایل تحویلی</b>${(o.order_files||[]).map(x=>`<div class="file"><span dir="auto">${esc(x.name)}</span><small dir="ltr">${fileSize(x.size)}</small><button type="button" class="link danger" data-del="${x.id}">حذف</button></div>`).join('')}<label class="btn ghostbtn upload">+ ارسال فایل به مشتری<input type="file" hidden></label><small>حداکثر ۵۰ مگابایت</small></div></form>`).join('')||none;
  $$('form',l).forEach(f=>{const o=rows.find(x=>x.id===+f.dataset.id);
    onSubmit(f,async d=>{ok(await sb.from('orders').update({status:d.status,reply:d.reply,pay_amount:d.pay_amount}).eq('id',o.id));say('ذخیره شد')});
    const pay=async state=>{ok(await sb.from('orders').update({pay_state:state}).eq('id',o.id));paint()};
    const tick=$('[data-approve]',f);
    tick.onchange=run(async()=>{
      if(tick.checked){if(!confirm(o.receipt_path?'واریز را در حساب بانکی خود دیده‌اید و تأیید می‌کنید؟':'هنوز فیشی نرسیده. فایل بدون فیش باز شود؟')){tick.checked=false;return}await pay('approved')}
      else await pay(o.receipt_path?'sent':'none')});
    const no=$('[data-reject]',f);if(no)no.onclick=run(async()=>{if(confirm('فیش رد شود؟'))await pay('rejected')});
    const see=$('[data-receipt]',f);if(see)see.onclick=run(async()=>{const blob=ok(await sb.storage.from('receipts').download(o.receipt_path)),url=URL.createObjectURL(blob);
      modal('فیش پرداخت '+o.code,blob.type==='application/pdf'?`<a class="btn" href="${url}" download="receipt-${esc(o.code)}.pdf">دانلود فیش (PDF)</a>`:`<img class="receipt" src="${url}" alt="">`)});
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
   <div class="thread">${t.ticket_messages.sort((a,b)=>a.id-b.id).map(bubble).join('')}</div>
   <textarea name="body" rows="3" placeholder="پاسخ شما"></textarea><select name="status">${opts(t.status)}</select>${btn('ثبت')}</form>`).join('')||none;
  $$('form',l).forEach(f=>onSubmit(f,async d=>{const id=+f.dataset.id,old=rows.find(t=>t.id===id).status;
   if(d.body)ok(await sb.from('ticket_messages').insert({ticket_id:id,from_admin:true,body:d.body}));
   // a reply marks the ticket "answered" unless another status was chosen
   if(d.status!==old)ok(await sb.from('tickets').update({status:d.status,updated_at:new Date().toISOString()}).eq('id',id));
   if(d.body){$('.thread',f).insertAdjacentHTML('beforeend',bubble({from_admin:true,body:d.body,created_at:new Date()}));f.body.value=''}
   rows.find(t=>t.id===id).status=d.status;say('ثبت شد')}));
  // new messages from customers appear on their own
  const first=$('form',l);
  const look=async()=>{if(!first?.isConnected)return;
    if(!document.hidden){const {data}=await sb.from('ticket_messages').select('*').in('ticket_id',rows.map(t=>t.id)).order('id');
      if(data)$$('form',l).forEach(f=>{const mine=data.filter(m=>m.ticket_id===+f.dataset.id),t=$('.thread',f);if(mine.length>t.children.length)t.innerHTML=mine.map(bubble).join('')})}
    setTimeout(look,5000)};
  setTimeout(look,5000);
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
  l.innerHTML=`<form class="card glass form">${[['instagram','آیدی اینستاگرام (بدون @)']].map(x=>`<label><span>${x[1]}</span><input name="${x[0]}" dir="ltr" value="${esc(s[x[0]])}"></label>`).join('')}<label><span>درباره ما (فارسی)</span><textarea name="about_fa" rows="6">${esc(s.about_fa)}</textarea></label><label><span>درباره ما (انگلیسی، خالی = ترجمه خودکار)</span><textarea name="about_en" rows="6" dir="ltr">${esc(s.about_en)}</textarea></label>
${btn('ذخیره')}</form>`;
  const pi=ok(await sb.from('pay_info').select('*').eq('id',1).maybeSingle())||{};
  l.insertAdjacentHTML('beforeend',`<form class="card glass form" data-payform><h3>راهنمای پرداخت</h3><p class="note">مشتری پس از زدن دکمه «پرداخت»، اول فایل شما و زیر آن متن را می‌بیند.</p>
    <label><span>متن راهنما (شماره کارت، نام صاحب حساب و توضیح)</span><textarea name="text_fa" rows="6" maxlength="3000">${esc(pi.text_fa)}</textarea></label>
    <label><span>متن انگلیسی (خالی = ترجمه خودکار)</span><textarea name="text_en" rows="4" dir="ltr" maxlength="3000">${esc(pi.text_en)}</textarea></label>
    <label><span>فایل راهنما: عکس، ویدئو یا PDF (حداکثر ۵۰ مگابایت)</span><input name="file" type="file" accept="image/*,video/mp4,application/pdf"></label>
    ${pi.file_url?`<label class="check"><input type="checkbox" name="nofile"> حذف فایل فعلی (<bdi>${esc(pi.file_name)}</bdi>)</label>`:''}${btn('ذخیره راهنمای پرداخت')}</form>
    <div class="card glass form"><h3>ترجمه متن‌های قبلی</h3><button type="button" class="btn ghostbtn" data-trall>ترجمه متن‌هایی که انگلیسی ندارند</button></div>
    <div class="card glass form"><h3>پشتیبان‌گیری</h3><p class="note">«گزارش کامل» یک فایل است که با لمس باز می‌شود و همه چیز را مرتب زیر هم نشان می‌دهد. «ZIP» همان گزارش به‌همراه خود فایل‌هاست. هر دو خصوصی‌اند.</p><button type="button" class="btn" data-backup="page">دانلود گزارش کامل (یک فایل)</button><button type="button" class="btn ghostbtn" data-backup="zip">دانلود فایل‌ها (ZIP)</button><p class="note" data-prog></p></div>`);
  onSubmit($('[data-payform]',l),async(d,f)=>{
    say('در حال ذخیره…');
    const row={id:1,text_fa:d.text_fa,text_en:await autoEn(d.text_fa,d.text_en,pi.text_fa,pi.text_en),file_url:pi.file_url||null,file_name:pi.file_name||null};
    if(d.nofile)row.file_url=row.file_name=null;
    let file=f.file.files[0];
    if(file){if(file.size>52428800)return say('حجم فایل بیشتر از ۵۰ مگابایت است');
      const name=file.name;if(file.type.startsWith('image/'))file=await shrink(file);
      const ext=file.name==='image.webp'?'.webp':(name.match(/\.[a-z0-9]{1,8}$/i)||[''])[0].toLowerCase(),path=`${crypto.randomUUID()}${ext}`;
      ok(await sb.storage.from('promos').upload(path,file,{contentType:file.type||'application/octet-stream'}));
      row.file_url=sb.storage.from('promos').getPublicUrl(path).data.publicUrl;row.file_name=name.slice(-200)}
    ok(await sb.from('pay_info').upsert(row));
    if(pi.file_url&&row.file_url!==pi.file_url)await dropPromo(pi.file_url);
    say('ذخیره شد');paint()});
  $('[data-trall]',l).onclick=run(async()=>{say('در حال ترجمه…');let n=0;
    for(const c of ok(await sb.from('content').select('*'))){const patch={};
      for(const k of ['title','body']){const fa=c[k+'_fa'];if(fa&&!c[k+'_en']&&HAS_FA.test(fa))patch[k+'_en']=await translateFa(fa)}
      if(Object.keys(patch).length){ok(await sb.from('content').update(patch).eq('id',c.id));n++}}
    say(num(n)+' مورد ترجمه شد');loadContent()});
  $$('[data-backup]',l).forEach(bb=>bb.onclick=run(async()=>{
    if(IN_APK)return say('برای پشتیبان‌گیری، سایت را در مرورگر باز کنید.');
    const prog=$('[data-prog]',l),one=bb.dataset.backup==='page';$$('[data-backup]',l).forEach(x=>x.disabled=true);
    try{const {blob,failed,skipped}=await fullBackup(t=>prog.textContent=t,one);
      const x=document.createElement('a');x.href=URL.createObjectURL(blob);x.download=`amircore-backup-${new Date().toISOString().slice(0,10)}.${one?'html':'zip'}`;document.body.append(x);x.click();x.remove();setTimeout(()=>URL.revokeObjectURL(x.href),60000);
      prog.textContent='پشتیبان آماده شد.'+(failed?` ${num(failed)} فایل دریافت نشد.`:'')+(skipped?` ${num(skipped)} فایل بزرگ فقط در ZIP می‌آید.`:'');
    }finally{$$('[data-backup]',l).forEach(x=>x.disabled=false)}
  }));
  onSubmit($('form',l),async d=>{say('در حال ذخیره…');d.about_en=await autoEn(d.about_fa,d.about_en,s.about_fa,s.about_en);ok(await sb.from('settings').upsert(Object.entries(d).map(([key,value])=>({key,value}))));say('ذخیره شد');loadContent();paint()});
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
