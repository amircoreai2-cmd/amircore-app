/* application: login, home, orders, explore, messages, notifications */
window.ME=null;
const root=$('#app');
let TAB='home',SUB='',chat=null,NOTES=[],channel=null,pollTimer=null;

async function loadMe(){
  const {data:{session}}=await sb.auth.getSession();
  if(!session){window.ME=null;return}
  const [p,a]=await Promise.all([sb.from('profiles').select('*').eq('id',session.user.id).maybeSingle(),sb.from('admins').select('user_id').eq('user_id',session.user.id).maybeSingle()]);
  if(!p.data&&!a.data){window.ME=null;if(!p.error&&!a.error)await sb.auth.signOut();return}
  window.ME={id:session.user.id,profile:p.data,admin:!!a.data};
  listen();await loadNotes();
}
function listen(){
  if(channel)return;
  channel=sb.channel('live')
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'messages'},m=>{if(chat&&m.new.room_id===chat.id)refreshChat()})
    .on('postgres_changes',{event:'INSERT',schema:'public',table:'notifications'},m=>{
      loadNotes().then(()=>{say(noteText(m.new));
        if(document.hidden&&window.Notification&&Notification.permission==='granted'){try{new Notification('AmirCore.AI',{body:noteText(m.new),icon:'assets/icon.png'})}catch(e){}}})})
    .subscribe();
  // fallback in case the live connection is filtered on the user's network
  pollTimer=setInterval(()=>{if(!document.hidden){if(chat)refreshChat();loadNotes()}},15000);
}
function unlisten(){if(channel)sb.removeChannel(channel);channel=null;clearInterval(pollTimer)}

const NOTE={msg_direct:['پیام تازه در گفتگو با مدیر','New message in manager chat'],msg_support:['پیام تازه پشتیبانی','New support message'],msg_channel:['پیام تازه در کانال','New channel message'],msg_group:['پیام تازه در گروه','New group message'],ticket_reply:['پشتیبان پاسخ داد','Support replied'],ticket_update:['وضعیت تیکت تغییر کرد','Ticket status changed'],order_update:['سفارش شما به‌روزرسانی شد','Your order was updated'],announcement:['اطلاعیه تازه','New announcement'],signup:['ثبت‌نام تازه','New signup'],order:['سفارش تازه','New order'],ticket:['تیکت پشتیبانی','Support ticket'],suggestion:['پیشنهاد پرامپت','Prompt suggestion']};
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
  const open=h==='app';root.hidden=!open;document.body.classList.toggle('in-app',open);
  if(open){closeModal();render()}else chat=null;
}
async function render(){
  if(root.hidden)return;
  root.dir=LANG==='fa'?'rtl':'ltr';chat=null;
  if(!ME)return renderAuth('login');
  const code=store.get('join');
  if(code&&!ME.admin){store.set('join','');try{const id=await rpc('join_room',{p_code:code});TAB='messages';SUB='rooms';shell();return openChat(id)}catch(e){say(errText(e))}}
  shell();paint();
}
window.appRefresh=()=>{if(!root.hidden&&!chat&&ME&&TAB!=='admin'&&!(TAB==='order'))paint()};

function renderAuth(mode){
  const signup=mode==='signup';
  root.innerHTML=`<div class="auth"><a class="x" href="#" aria-label="close">${icon('close')}</a><img src="assets/logo-full.png" alt="AmirCore.AI">
  <div class="sheet glass"><div class="seg"><button type="button" data-mode="login" class="${signup?'':'on'}">${L('ورود','Log in')}</button><button type="button" data-mode="signup" class="${signup?'on':''}">${L('ثبت‌نام','Sign up')}</button></div>
  <form class="form">${signup?field('name',L('نام و نام خانوادگی','Full name'),'maxlength="80" autocomplete="name"')+phoneField()+`<label><span>${L('ایمیل (اختیاری)','Email (optional)')}</span><input name="email" type="email" dir="ltr" maxlength="120"></label>`
    :field('phone',L('شماره تلفن','Phone number'),'dir="ltr" autocomplete="username"')}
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
    const email=id.includes('@')?id:`p${id}@users.amircore.app`;
    const {error}=await sb.auth.signInWithPassword({email,password:d.password});if(error)throw error;
    await loadMe();TAB=ME?.admin?'admin':'home';render();
    if(window.Notification&&Notification.permission==='default')Notification.requestPermission();
  });
}

const TABS=[['news','bell','اطلاعیه‌ها','News'],['order','order','سفارش','Order'],['home','home','خانه','Home'],['messages','chat','مدیر و پیام‌ها','Messages'],['explore','explore','اکسپلور','Explore']];
function shell(){
  const tabs=ME.admin?[['home','home','خانه','Home'],['admin','grid','مدیریت','Admin'],['explore','explore','اکسپلور','Explore']]:TABS;
  root.innerHTML=`<header class="appbar"><a href="#" class="round" aria-label="${L('بازگشت به سایت','Back to site')}">${icon('close')}</a><b><img src="assets/logo.png" alt=""> AmirCore.AI</b>
    <button type="button" class="round" data-go="notes" aria-label="${L('اعلان‌ها','Notifications')}">${icon('bell')}<i class="badge" hidden></i></button><button type="button" class="round" data-go="profile" aria-label="${L('پروفایل','Profile')}">${icon('user')}</button></header>
  <div class="view"></div>
  <nav class="tabs glass">${tabs.map(t=>`<button type="button" data-go="${t[0]}" class="${t[0]==='home'?'mid':''}">${icon(t[1])}<span>${L(t[2],t[3])}</span></button>`).join('')}</nav>`;
  badge();
}
root.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(!b)return;const [tab,sub]=b.dataset.go.split(':');TAB=tab;SUB=sub||'';chat=null;paint()});
const view=()=>$('.view',root);
const title=t=>`<h2>${t}</h2>`;
const grid=k=>`<div class="grid">${cards(k)}</div>`;

async function paint(){
  const v=view();if(!v)return;v.className='view';
  $$('.tabs button',root).forEach(b=>b.classList.toggle('on',b.dataset.go===TAB));
  if(TAB==='home'){
    const name=ME.profile?.full_name||L('مدیر','Manager');
    const short=[['order','order','ثبت سفارش','New order'],['my','track','سفارش‌های من','My orders'],['messages:support','support','پشتیبانی','Support'],['messages:rooms','chat','کانال‌ها','Channels'],['list:service','grid','خدمات','Services'],['list:portfolio','image','نمونه‌کار','Portfolio'],['list:pricing','tag','تعرفه‌ها','Pricing'],['explore','explore','اکسپلور','Explore']];
    v.innerHTML=`${title(L('سلام ','Hello ')+esc(name))}<div class="shortcuts">${short.filter(s=>!ME.admin||!['order','my','messages:support','messages:rooms'].includes(s[0])).map(s=>`<button type="button" class="glass" data-go="${s[0]}">${icon(s[1])}<span>${L(s[2],s[3])}</span></button>`).join('')}</div><h3>${L('اطلاعیه‌ها','Announcements')}</h3>${grid('announcement')}`;
  }
  else if(TAB==='news')v.innerHTML=title(L('اطلاعیه‌ها','Announcements'))+grid('announcement');
  else if(TAB==='list')v.innerHTML=title({service:L('خدمات','Services'),portfolio:L('نمونه‌کارها','Portfolio'),pricing:L('تعرفه‌ها','Pricing')}[SUB])+grid(SUB);
  else if(TAB==='explore')v.innerHTML=title(L('اکسپلور','Explore'))+`<button type="button" class="btn" data-open="suggest">${L('پیشنهاد پرامپت','Suggest a prompt')}</button>`+grid('prompt');
  else if(TAB==='order'||TAB==='my'){
    v.innerHTML=title(L('سفارش‌ها','Orders'))+`<button type="button" class="btn" data-open="order">${L('ثبت سفارش تازه','New order')}</button> <button type="button" class="btn ghostbtn" data-open="track">${L('پیگیری با کد','Track with code')}</button><div class="list"></div>`;
    const {data}=await sb.from('orders').select('*').eq('user_id',ME.id).order('id',{ascending:false});
    const l=$('.list',v);if(l)l.innerHTML=(data||[]).map(o=>`<article class="card glass"><p class="status s-${o.status}">${stName(o.status)}</p><h3>${esc(o.project_type)}</h3><p>${esc(o.description)}</p>${o.reply?`<div class="bubble">${esc(o.reply)}</div>`:''}<small dir="ltr">${esc(o.code)}</small></article>`).join('')||`<p class="empty">${L('هنوز سفارشی ندارید.','No orders yet.')}</p>`;
  }
  else if(TAB==='messages')paintMessages(v);
  else if(TAB==='notes'){
    v.innerHTML=title(L('اعلان‌ها','Notifications'))+(NOTES.map(n=>`<article class="row glass"><span>${esc(noteText(n))}</span><small>${fmtDate(n.created_at)}</small></article>`).join('')||`<p class="empty">${L('اعلانی ندارید.','No notifications.')}</p>`);
    if(NOTES[0])store.set('seen:'+ME.id,NOTES[0].id);badge();
  }
  else if(TAB==='profile'){
    v.innerHTML=`<div class="profile glass">${icon('user')}<h2>${esc(ME.profile?.full_name||L('مدیر برند','Brand manager'))}</h2><p dir="ltr">${esc(ME.profile?.phone||'')}</p><button type="button" class="btn" id="out">${L('خروج از حساب','Log out')}</button></div>`;
    $('#out',v).onclick=async()=>{unlisten();await sb.auth.signOut();window.ME=null;NOTES=[];render()};
  }
  else if(TAB==='admin'&&ME.admin)paintAdmin(v);
}

async function paintMessages(v){
  const seg=[['support','پشتیبانی','Support'],['direct','گفتگو با مدیر','Manager'],['rooms','کانال‌ها و گروه‌ها','Channels']];
  const s=SUB||'direct';
  v.innerHTML=title(L('پیام‌ها','Messages'))+`<div class="seg">${seg.map(x=>`<button type="button" data-go="messages:${x[0]}" class="${s===x[0]?'on':''}">${L(x[1],x[2])}</button>`).join('')}</div><div class="list"></div>`;
  const l=$('.list',v);
  try{
    if(s!=='rooms'){const id=await rpc('open_room',{p_kind:s});if(TAB==='messages'&&(SUB||'direct')===s)openChat(id,l)}
    else{const {data}=await sb.from('rooms').select('*').in('kind',['channel','group']).order('id');
      l.innerHTML=(data||[]).map(r=>`<button type="button" class="row glass" data-room="${r.id}">${icon('chat')}<span>${esc(r.title)}</span><small>${r.kind==='channel'?L('کانال','Channel'):L('گروه','Group')}</small></button>`).join('')||`<p class="empty">${L('هنوز عضو کانال یا گروهی نیستید.','You are not in any channel or group yet.')}</p>`;
      $$('[data-room]',l).forEach(b=>b.onclick=()=>openChat(+b.dataset.room,l));}
  }catch(e){say(errText(e))}
}
/* chat view, shared by users and the manager */
async function openChat(id,host){
  host=host||view();
  const {data:room}=await sb.from('rooms').select('*').eq('id',id).maybeSingle();
  if(!room)return say(errText('invalid'));
  const post=ME.admin||['direct','support'].includes(room.kind)||room.members_can_post;
  const name=room.kind==='direct'?L('گفتگو با مدیر','Manager'):room.kind==='support'?L('پشتیبانی','Support'):room.title;
  host.innerHTML=`<div class="chat glass"><div class="chat-head"><span class="ava">${esc((room.title||name).slice(0,1))}</span><b>${esc(ME.admin&&host.dataset.name||name)}</b></div><div class="msgs" aria-live="polite"></div>
   ${post?`<form class="composer"><textarea name="t" rows="1" maxlength="4000" placeholder="${L('پیام…','Message…')}" required></textarea><button type="submit" aria-label="${L('ارسال','Send')}">${icon('send')}</button></form>`:`<p class="note">${L('در این کانال فقط مدیر پیام می‌فرستد.','Only the manager can post here.')}</p>`}</div>`;
  chat={id,room,el:$('.msgs',host),names:{},last:''};
  const f=$('form',host);
  if(f){onSubmit(f,async d=>{const {error}=await sb.from('messages').insert({room_id:id,body:d.t});if(error)throw error;f.reset();await refreshChat()});
    $('textarea',f).addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&matchMedia('(pointer:fine)').matches){e.preventDefault();f.requestSubmit()}})}
  await refreshChat();
}
async function refreshChat(){
  const c=chat;if(!c||!c.el.isConnected)return;
  const [m,r]=await Promise.all([sb.from('messages').select('*').eq('room_id',c.id).order('id',{ascending:false}).limit(200),
    ME.admin?sb.from('members').select('user_id,last_read_at').eq('room_id',c.id):sb.from('rooms').select('admin_read_at').eq('id',c.id).maybeSingle()]);
  if(!m.data||chat!==c)return;
  const list=m.data.reverse();
  if(c.room.kind==='group'&&list.some(x=>x.sender!==ME.id&&!c.names[x.sender])){(await rpc('room_names',{p_room:c.id})).forEach(n=>c.names[n.id]=n.name)}
  const seenAt=['direct','support'].includes(c.room.kind)?(ME.admin?r.data?.find(x=>x.user_id===c.room.owner)?.last_read_at:r.data?.admin_read_at):null;
  const sig=(list.at(-1)?.id||0)+':'+list.length+':'+seenAt;
  if(sig===c.last)return;c.last=sig;
  c.el.innerHTML=list.map(x=>{const me=x.sender===ME.id,read=me&&seenAt&&new Date(seenAt)>=new Date(x.created_at);
    return `<div class="bubble ${me?'me':''}" dir="auto">${!me&&c.room.kind==='group'?`<em>${esc(c.names[x.sender]||'AmirCore')}</em>`:''}${esc(x.body)}<time>${fmtDate(x.created_at)}${me?(read?' ✓✓':' ✓'):''}</time></div>`}).join('')||`<p class="empty">${L('اولین پیام را بفرستید.','Send the first message.')}</p>`;
  c.el.scrollTop=c.el.scrollHeight;
  rpc('mark_read',{p_room:c.id}).catch(()=>{});
}
addEventListener('hashchange',router);
loadMe().finally(router);
