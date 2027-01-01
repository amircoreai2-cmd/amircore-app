/* application: login, home, orders, explore, messages, notifications */
window.ME=null;
const root=$('#app');
let TAB='home',SUB='',chat=null,back=null,NOTES=[],channel=null,pollTimer=null;

/* who is signed in is remembered on the device, so the app opens at once and is checked in the background
   (this only decides what is drawn; the database enforces every permission itself) */
const forgetMe=()=>{store.set('me','');try{Object.keys(localStorage).filter(k=>k.startsWith('c:')).forEach(k=>localStorage.removeItem(k))}catch(e){}};
const keep=(k,v)=>store.set(`c:${ME.id}:${k}`,JSON.stringify(v));
const kept=k=>{try{return JSON.parse(store.get(`c:${ME.id}:${k}`)||'null')}catch(e){return null}};
async function checkMe(id){
  const [p,a]=await Promise.all([sb.from('profiles').select('*').eq('id',id).maybeSingle(),sb.from('admins').select('user_id').eq('user_id',id).maybeSingle()]);
  if(p.data?.suspended){window.ME=null;forgetMe();await sb.auth.signOut();say(errText('suspended'));return}
  if(p.error||a.error){if(!window.ME)window.ME=null;return}
  if(!p.data&&!a.data){window.ME=null;forgetMe();await sb.auth.signOut();return}
  window.ME={id,profile:p.data,admin:!!a.data};store.set('me',JSON.stringify(window.ME));
}
async function loadMe(){
  const {data:{session}}=await sb.auth.getSession();
  if(!session){window.ME=null;forgetMe();return}
  let kept=null;try{kept=JSON.parse(store.get('me')||'null')}catch(e){}
  if(kept&&kept.id===session.user.id){
    window.ME=kept;
    checkMe(kept.id).then(()=>{if(!window.ME){unlisten();render()}else if(window.ME.admin!==kept.admin)render()}).catch(()=>{});
  }else await checkMe(session.user.id);
  if(window.ME){listen();loadNotes()}
}
function listen(){
  if(channel)return;
  channel=sb.channel('live')
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},m=>{if(chat&&m.new.room_id===chat.id)addMessages(chat,[m.new])})
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications'},m=>{
      loadNotes().then(()=>{say(noteText(m.new));
        if(document.hidden&&window.Notification&&Notification.permission==='granted'){try{new Notification('AmirCore.AI',{body:noteText(m.new),icon:'assets/icon.png'})}catch(e){}}})})
    .subscribe();
  // fallback in case the live connection is filtered on the user's network
  pollTimer=setInterval(()=>{if(!document.hidden)loadNotes()},15000);
}
function unlisten(){if(channel)sb.removeChannel(channel);channel=null;clearInterval(pollTimer)}

const NOTE={msg_direct:['پیام تازه در گفتگو با مدیر','New message in manager chat'],msg_support:['پیام تازه پشتیبانی','New support message'],msg_channel:['پیام تازه در کانال','New channel message'],msg_group:['پیام تازه در گروه','New group message'],ticket_reply:['پشتیبان پاسخ داد','Support replied'],ticket_update:['وضعیت تیکت تغییر کرد','Ticket status changed'],order_update:['سفارش شما به‌روزرسانی شد','Your order was updated'],file:['پروژه شما آماده تحویل است','Your project is ready'],receipt:['فیش پرداخت تازه','New payment receipt'],pay_ok:['پرداخت تأیید شد؛ پروژه آماده دریافت است','Payment approved, your files are ready'],pay_no:['فیش تأیید نشد؛ دوباره بارگذاری کنید','Receipt not accepted, please upload again'],announcement:['اطلاعیه تازه','New announcement'],signup:['ثبت‌نام تازه','New signup'],order:['سفارش تازه','New order'],ticket:['تیکت پشتیبانی','Support ticket'],suggestion:['پیشنهاد پرامپت','Prompt suggestion']};
const noteText=n=>(NOTE[n.kind]?L(...NOTE[n.kind]):n.kind)+(n.text?' · '+n.text:'');
async function loadNotes(){
  if(!ME)return;
  let q=sb.from('notifications').select('*').order('id',{ascending:false}).limit(60);
  q=ME.admin?q.eq('for_admin',true):q.eq('for_admin',false);
  const {data}=await q;if(data){NOTES=data;badge()}
}
const unread=()=>NOTES.filter(n=>n.id>+(store.get('seen:'+ME?.id)||0)).length;
function badge(){const b=$('.badge',root);if(b){const n=unread();b.textContent=n?num(Math.min(n,99)):'';b.hidden=!n}}

function router(){
  const h=location.hash.slice(1);
  if(h.startsWith('join/')){store.set('join',h.slice(5));location.hash='app';return}
  const open=h==='app';if(open&&root.hidden)startMusic();root.hidden=!open;document.body.classList.toggle('in-app',open);
  if(open){closeModal();render()}else chat=null;
}
async function render(){
  if(root.hidden)return;
  root.dir=LANG==='fa'?'rtl':'ltr';chat=null;
  if(!ME)return renderAuth('login');
  const code=store.get('join');
  if(code&&!ME.admin){store.set('join','');try{const id=await rpc('join_room',{p_code:code});TAB='messages';SUB='';shell();back=()=>paint();return openChat(id)}catch(e){say(errText(e))}}
  shell();paint();
}
window.appRefresh=()=>{if(!root.hidden&&!chat&&ME&&TAB!=='admin'&&!(TAB==='order'))paint()};

function renderAuth(mode){
  const signup=mode==='signup';
  root.innerHTML=`<div class="auth"><a class="x" href="#" aria-label="close">${icon('close')}</a><img src="assets/logo-full.png" alt="AmirCore.AI">
  <div class="sheet glass"><div class="seg"><button type="button" data-mode="login" class="${signup?'':'on'}">${L('ورود','Log in')}</button><button type="button" data-mode="signup" class="${signup?'on':''}">${L('ثبت‌نام','Sign up')}</button></div>
  <form class="form">${signup?field('name',L('نام و نام خانوادگی','Full name'),'maxlength="80" autocomplete="name"')+phoneField()+`<label><span>${L('ایمیل (اختیاری)','Email (optional)')}</span><input name="email" type="email" dir="ltr" maxlength="120"></label>`
    :field('phone',L('شماره تلفن (مدیر: ایمیل)','Phone number (manager: email)'),'dir="ltr" autocomplete="username" autocapitalize="off" spellcheck="false"')}
  ${field('password',L('رمز عبور (حداقل ۸ نویسه)','Password (8+ characters)'),`type="password" dir="ltr" minlength="${signup?8:1}" maxlength="72" autocomplete="${signup?'new-password':'current-password'}"`)}
  ${signup?`<p class="note">${L('رمز خود را به خاطر بسپارید؛ برای ورود به اپ لازم است.','Remember your password, you need it to log in.')}</p>`:''}${btn(signup?L('ساخت حساب','Create account'):L('ورود به اپ','Enter'))}</form>
  ${signup?'':`<button type="button" class="link" data-open="support">${L('رمز را فراموش کرده‌ام (پیام به پشتیبان)','Forgot password? Message support')}</button>`}</div></div>`;
  $$('[data-mode]',root).forEach(b=>b.onclick=()=>renderAuth(b.dataset.mode));
  onSubmit($('form',root),async d=>{
    let id=toEnDigits(d.phone);
    if(signup){
      const {data,error}=await sb.functions.invoke('signup',{body:{full_name:d.name,phone:id,email:d.email,password:d.password}});
      if(error){let m=error.message;try{m=(await error.context.json()).error}catch(e){}throw new Error(m)}
      if(data?.error)throw new Error(data.error);
    }
    // the brand manager signs in with an e-mail address, everyone else with a phone number
    const email=id.includes('@')?id:`p${id}@users.amircoreai2-cmd.github.io`;
    const {error}=await sb.auth.signInWithPassword({email,password:d.password});if(error)throw error;
    await loadMe();TAB='home';SUB='';render();warm();
    if(window.Notification&&Notification.permission==='default')Notification.requestPermission();
  });
}

const TABS=[['news','bell','اطلاعیه‌ها','News'],['order','order','سفارش','Order'],['home','home','خانه','Home'],['messages','chat','مدیر و پیام‌ها','Messages'],['explore','explore','اکسپلور','Explore']];
function shell(){
  const tabs=ME.admin?[['admin:users','user','کاربران','Users'],['admin:chats','chat','گفتگوها','Chats'],['home','home','پیشخوان','Dashboard'],['admin:orders','order','سفارش‌ها','Orders'],['admin','grid','مدیریت','Manage']]:TABS;
  root.innerHTML=`<header class="appbar"><a href="#" class="round" aria-label="${L('بازگشت به سایت','Back to site')}">${icon('close')}</a><b><img src="assets/logo.png" alt=""> AmirCore.AI</b>
    <button type="button" class="round music" data-music="toggle" aria-label="${L('موسیقی','Music')}" aria-pressed="${!audio.paused}">${icon('music')}</button><button type="button" class="round" data-go="notes" aria-label="${L('اعلان‌ها','Notifications')}">${icon('bell')}<i class="badge" hidden></i></button><button type="button" class="round" data-go="profile" aria-label="${L('پروفایل','Profile')}">${icon('user')}</button></header>
  <div class="view"></div>
  <nav class="tabs glass">${tabs.map(t=>`<button type="button" data-go="${t[0]}" class="${t[0]==='home'?'mid':''}">${icon(t[1])}<span>${L(t[2],t[3])}</span></button>`).join('')}</nav>`;
  badge();$('.appbar [data-music]',root).classList.toggle('active',!audio.paused);
}
root.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;const [tab,sub]=b.dataset.go.split(':');TAB=tab;SUB=sub||'';chat=null;paint()});
root.addEventListener('click',e=>{if(e.target.closest('[data-back]')){chat=null;back?back():paint()}});
const view=()=>$('.view',root);
const MEMO={},STATE={}; // last drawn lists, shown instantly while fresh data is on its way
const title=t=>`<h2>${t}</h2>`;
const grid=k=>`<div class="grid">${cards(k)}</div>`;

async function paint(){
  const v=view();if(!v)return;v.className='view';delete v.dataset.name;back=null;
  const here=ME.admin&&TAB==='admin'&&['users','chats','orders'].includes(SUB)?'admin:'+SUB:TAB;
  $$('.tabs button',root).forEach(b=>b.classList.toggle('on',b.dataset.go===here));
  if(TAB==='home'){
    const name=ME.profile?.full_name||L('مدیر','Manager');
    if(ME.admin){await dashboard(v);return}
    const short=[['order','order','ثبت سفارش','New order'],['my','track','سفارش‌های من','My orders'],['messages','support','پشتیبانی','Support'],['messages','chat','کانال‌ها','Channels'],['list:service','grid','خدمات','Services'],['list:portfolio','image','نمونه‌کار','Portfolio'],['list:pricing','tag','تعرفه‌ها','Pricing'],['list:post','image','وبلاگ','Blog'],['explore','explore','اکسپلور','Explore']];
    v.innerHTML=`${title(L('سلام ','Hello ')+esc(name))}<div class="shortcuts">${short.map(s=>`<button type="button" class="glass" data-go="${s[0]}">${icon(s[1])}<span>${L(s[2],s[3])}</span></button>`).join('')}</div><div class="appads glass" hidden></div><h3>${L('اطلاعیه‌ها','Announcements')}</h3>${grid('announcement')}`;
    const slides=adSlides(),offer=appSlide(),box=$('.appads',v);if(offer)slides.push(offer);if(slides.length){box.hidden=false;carousel(box,slides)}
  }
  else if(TAB==='news')v.innerHTML=title(L('اطلاعیه‌ها','Announcements'))+grid('announcement');
  else if(TAB==='list')v.innerHTML=title({service:L('خدمات','Services'),portfolio:L('نمونه‌کارها','Portfolio'),pricing:L('تعرفه‌ها','Pricing'),post:L('وبلاگ','Blog')}[SUB])+grid(SUB);
  else if(TAB==='explore')v.innerHTML=title(L('اکسپلور','Explore'))+`<button type="button" class="btn" data-open="suggest">${L('پیشنهاد پرامپت','Suggest a prompt')}</button>`+grid('prompt');
  else if(TAB==='order'||TAB==='my'){
    v.innerHTML=title(L('سفارش‌ها','Orders'))+`<button type="button" class="btn" data-open="order">${L('ثبت سفارش تازه','New order')}</button> <div class="list">${MEMO.my||''}</div>`;
    const [o,t]=await Promise.all([sb.from('orders').select('*').eq('user_id',ME.id).order('id',{ascending:false}),sb.from('tickets').select('code,status,created_at').eq('user_id',ME.id).order('id',{ascending:false})]);
    const l=$('.list',v);if(!l)return;
    const draw=state=>{if(!l.isConnected||o.error)return;l.innerHTML=((o.data||[]).map(o=>`<article class="card glass"><h3>${esc(o.project_type)}</h3>${stepper(o.status)}<p>${linkify(o.description)}</p>${o.reply?`<div class="bubble"><em>AmirCore</em>${linkify(o.reply)}</div>`:''}${delivery(state[o.code])}<small>${fmtDate(o.created_at)} · <bdi>${esc(o.code)}</bdi></small></article>`).join('')||`<p class="empty">${L('هنوز سفارشی ندارید. وضعیت سفارش‌هایی که از اینجا ثبت کنید همین‌جا دیده می‌شود.','No orders yet. Orders you place here show their status on this page.')}</p>`)
      +((t.data||[]).length?`<h3>${L('درخواست‌های پشتیبانی','Support requests')}</h3>`+t.data.map(x=>`<button type="button" class="row glass" data-open="track" data-type="${esc(x.code)}">${icon('support')}<span>${fmtDate(x.created_at)}</span><small class="status s-${x.status}">${stName(x.status)}</small></button>`).join(''):'');
    MEMO.my=l.innerHTML};
    draw(STATE);
    await Promise.all((o.data||[]).map(async x=>{STATE[x.code]=await rpc('track',{p_code:x.code}).catch(()=>null)}));
    draw(STATE);
  }
  else if(TAB==='messages')paintMessages(v);
  else if(TAB==='notes'){
    v.innerHTML=title(L('اعلان‌ها','Notifications'))+(NOTES.map(n=>`<article class="row glass"><span>${esc(noteText(n))}</span><small>${fmtDate(n.created_at)}</small></article>`).join('')||`<p class="empty">${L('اعلانی ندارید.','No notifications.')}</p>`);
    if(NOTES[0])store.set('seen:'+ME.id,NOTES[0].id);badge();
  }
  else if(TAB==='profile'){
    v.innerHTML=`<div class="profile glass">${icon('user')}<h2>${esc(ME.profile?.full_name||L('مدیر برند','Brand manager'))}</h2><p dir="ltr">${esc(ME.profile?.phone||'')}</p><button type="button" class="btn" id="out">${L('خروج از حساب','Log out')}</button></div>`;
    $('#out',v).onclick=async()=>{unlisten();forgetMe();for(const k in MEMO)delete MEMO[k];await sb.auth.signOut();window.ME=null;NOTES=[];render()};
  }
  else if(TAB==='admin'&&ME.admin)paintAdmin(v);
}

const row=(attrs,ava,name,preview,time,dot)=>`<button type="button" class="row glass conv" ${attrs}><i class="ava">${ava}</i><span><b>${name}</b><small>${preview}</small></span><em>${time?fmtDate(time):''}${dot?'<i class="dot"></i>':''}</em></button>`;
const newest=q=>q.order('created_at',{referencedTable:'messages',ascending:false}).limit(1,{referencedTable:'messages'});
async function paintMessages(v){
  back=()=>paint();
  v.innerHTML=title(L('پیام‌ها','Messages'))+`<div class="list">${MEMO['rooms'+SUB+LANG]||'<p class="empty">…</p>'}</div>`;
  const l=$('.list',v);
  const open=b=>async()=>{try{openChat(b.dataset.kind?await roomOf(b.dataset.kind):+b.dataset.room,v)}catch(e){say(errText(e))}};
  $$('.conv',l).forEach(b=>b.onclick=open(b));
  try{
    const {data,error}=await newest(sb.from('rooms').select('*, messages(body,sender,created_at), members(user_id,last_read_at)'));if(error)throw error;
    if(!l.isConnected||chat)return;
    const info=r=>{const m=r?.messages?.[0],me=r?.members?.find(x=>x.user_id===ME.id);
      return {prev:m?esc(m.body.slice(0,60)):'',time:m?.created_at,dot:!!m&&m.sender!==ME.id&&!(me&&me.last_read_at>=m.created_at)}};
    const fixed=[['direct','A',L('مدیر AmirCore','AmirCore manager'),L('گفتگوی مستقیم با مدیر برند','Chat directly with the brand manager')],['support',icon('support'),L('پشتیبانی','Support'),L('پرسش و راهنمایی','Questions and help')]];
    const rooms=(data||[]).filter(r=>['channel','group'].includes(r.kind)&&(SUB!=='support'));
    l.innerHTML=fixed.map(f=>{const i=info(data.find(r=>r.kind===f[0]&&r.owner===ME.id));return row(`data-kind="${f[0]}"`,f[1],f[2],i.prev||f[3],i.time,i.dot)}).join('')
      +`<h3>${L('کانال‌ها و گروه‌ها','Channels and groups')}</h3>`
      +(rooms.map(r=>{const i=info(r);return row(`data-room="${r.id}"`,esc(r.title.slice(0,1)),esc(r.title),i.prev||(r.kind==='channel'?L('کانال','Channel'):L('گروه','Group')),i.time,i.dot)}).join('')||`<p class="empty">${L('با لینک دعوت می‌توانید عضو کانال یا گروه شوید.','Join a channel or group with an invite link.')}</p>`);
    MEMO['rooms'+SUB+LANG]=l.innerHTML;
    for(const r of data){const {messages,members,...room}=r;keep('room'+r.id,room);if(['direct','support'].includes(r.kind)&&r.owner===ME.id)keep('rid'+r.kind,r.id)}
    $$('.conv',l).forEach(b=>b.onclick=open(b));
  }catch(e){say(errText(e))}
}
// fetch the user's conversations in one request right after entry, so a chat opens without waiting
async function warm(){
  if(!window.ME||ME.admin)return;
  try{const {data}=await sb.from('rooms').select('*, messages(*)').order('id',{referencedTable:'messages',ascending:false}).limit(40,{referencedTable:'messages'}).limit(20);
    for(const {messages,members,...room} of data||[]){keep('room'+room.id,room);if(['direct','support'].includes(room.kind)&&room.owner===ME.id)keep('rid'+room.kind,room.id);
      if(messages?.length)keep('msgs'+room.id,messages.slice().reverse())}
  }catch(e){}
}
async function roomOf(kind){let id=kept('rid'+kind);if(!id){id=await rpc('open_room',{p_kind:kind});keep('rid'+kind,id)}return id}
/* chat view, shared by users and the manager */
async function openChat(id,host){
  host=host||view();
  const load=()=>sb.from('rooms').select('*').eq('id',id).maybeSingle().then(({data})=>{if(data)keep('room'+id,data);return data});
  let room=kept('room'+id);
  if(room)load().catch(()=>{});else{host.innerHTML='<div class="boot"><i></i></div>';room=await load()}
  if(!room)return say(errText('invalid'));
  const post=ME.admin||['direct','support'].includes(room.kind)||room.members_can_post;
  const name=room.kind==='direct'?L('گفتگو با مدیر','Manager'):room.kind==='support'?L('پشتیبانی','Support'):room.title;
  const shownName=ME.admin&&host.dataset.name||name;
  host.classList.add('chatting');
  host.innerHTML=`<div class="chat glass"><div class="chat-head"><button type="button" class="round" data-back aria-label="${L('بازگشت','Back')}">${icon('back')}</button><span class="ava">${esc(shownName.slice(0,1))}</span><b>${esc(shownName)}</b></div><div class="msgs" aria-live="polite"></div>
   ${post?`<form class="composer"><textarea name="t" rows="1" maxlength="4000" placeholder="${L('پیام…','Message…')}" required></textarea><button type="submit" aria-label="${L('ارسال','Send')}">${icon('send')}</button></form>`:`<p class="note">${L('در این کانال فقط مدیر پیام می‌فرستد.','Only the manager can post here.')}</p>`}</div>`;
  const c=chat={id,room,el:$('.msgs',host),names:{},list:[],pending:[],seenAt:null,last:'',queue:Promise.resolve()};
  const f=$('form',host);
  if(f){const box=$('textarea',f);
    f.addEventListener('submit',e=>{e.preventDefault();const body=box.value.trim();if(!body)return;
      // the message appears at once; it is delivered in the background, one after another so the order holds
      const mine={body,sender:ME.id,created_at:new Date().toISOString()};
      box.value='';box.focus();c.pending.push(mine);draw(c);
      c.queue=c.queue.then(async()=>{const {data,error}=await sb.from('messages').insert({room_id:id,body}).select().single();
        c.pending=c.pending.filter(x=>x!==mine);
        if(error){say(errText(error));if(!box.value)box.value=body;draw(c);return}
        addMessages(c,[data])}).catch(err=>{c.pending=c.pending.filter(x=>x!==mine);if(!box.value)box.value=body;draw(c);say(errText(err))})});
    box.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&matchMedia('(pointer:fine)').matches){e.preventDefault();f.requestSubmit()}})}
  c.list=kept('msgs'+id)||[];if(c.list.length)draw(c);
  await refreshChat().catch(()=>{});
  // in case the live connection is blocked on the user's network, ask for newer messages every few seconds
  let tick=0;
  const poll=async()=>{if(chat!==c||!c.el.isConnected)return;
    if(!document.hidden){try{
      if(++tick%5===0)await refreshChat();
      else{const {data}=await sb.from('messages').select('*').eq('room_id',id).gt('id',c.list.at(-1)?.id||0).order('id').limit(50);if(data?.length)addMessages(c,data)}
    }catch(e){}}
    setTimeout(poll,3000)};
  setTimeout(poll,3000);
}
async function addMessages(c,rows){
  const have=new Set(c.list.map(x=>x.id)),fresh=rows.filter(x=>!have.has(x.id));
  if(!fresh.length)return draw(c);
  c.list=c.list.concat(fresh).sort((a,b)=>a.id-b.id);
  draw(c);await names(c);
  if(fresh.some(x=>x.sender!==ME.id))rpc('mark_read',{p_room:c.id}).catch(()=>{});
}
async function names(c){
  if(c.room.kind!=='group'||!c.list.some(x=>x.sender!==ME.id&&!(x.sender in c.names)))return;
  try{(await rpc('room_names',{p_room:c.id})).forEach(n=>c.names[n.id]=n.name);c.list.forEach(x=>c.names[x.sender]??='');draw(c)}catch(e){}
}
function draw(c){
  if(chat!==c||!c.el.isConnected)return;
  const all=c.list.concat(c.pending);
  const html=all.map(x=>{const me=x.sender===ME.id,read=me&&c.seenAt&&new Date(c.seenAt)>=new Date(x.created_at);
    return `<div class="bubble ${me?'me':''}" dir="auto">${!me&&c.room.kind==='group'?`<em>${esc(c.names[x.sender]||'AmirCore')}</em>`:''}${linkify(x.body)}<time>${fmtDate(x.created_at)}${me?(!x.id?' 🕓':read?' ✓✓':' ✓'):''}</time></div>`}).join('')||`<p class="empty">${L('اولین پیام را بفرستید.','Send the first message.')}</p>`;
  if(html===c.last)return;
  const bottom=!c.last||c.el.scrollHeight-c.el.scrollTop-c.el.clientHeight<80||all.at(-1)?.sender===ME.id;
  c.last=html;c.el.innerHTML=html;if(bottom)c.el.scrollTop=c.el.scrollHeight;
  if(c.list.length)keep('msgs'+c.id,c.list.slice(-40));
}
async function refreshChat(){
  const c=chat;if(!c||!c.el.isConnected)return;
  const [m,r]=await Promise.all([sb.from('messages').select('*').eq('room_id',c.id).order('id',{ascending:false}).limit(200),
    ME.admin?sb.from('members').select('user_id,last_read_at').eq('room_id',c.id):sb.from('rooms').select('admin_read_at').eq('id',c.id).maybeSingle()]);
  if(!m.data||chat!==c)return;
  const first=!c.marked;c.marked=true;const newest=m.data[0]?.id||0,later=c.list.filter(x=>x.id>newest);
  c.list=m.data.reverse().concat(later);
  c.seenAt=['direct','support'].includes(c.room.kind)?(ME.admin?r.data?.find(x=>x.user_id===c.room.owner)?.last_read_at:r.data?.admin_read_at):null;
  draw(c);await names(c);
  if(first)rpc('mark_read',{p_room:c.id}).catch(()=>{});
}
addEventListener('hashchange',router);
if(location.hash==='#app'){root.hidden=false;document.body.classList.add('in-app');startMusic();
  let me=null;try{me=JSON.parse(store.get('me')||'null')}catch(e){}
  if(me){window.ME=me;render()}else root.innerHTML='<div class="boot"><img src="assets/logo-full.png" alt="AmirCore.AI"><i></i></div>'}
const early=!!window.ME;
loadMe().finally(()=>{warm();if(early&&window.ME&&location.hash==='#app')return;router()});
