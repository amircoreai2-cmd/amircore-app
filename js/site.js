/* public website: content, language, forms, robot, music */
let ITEMS=[],SETTINGS={},COUNTS={};
const visitor=store.get('visitor')||(crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16)));
store.set('visitor',visitor);
const mine=JSON.parse(store.get('reactions')||'{}');

function cachedContent(){try{const c=JSON.parse(store.get('cache')||'null');if(c){ITEMS=c.i;SETTINGS=c.s;COUNTS=c.c;renderSite()}}catch(e){}}
async function loadContent(){
  const [a,b,c]=await Promise.all([
    sb.from('content').select('*').eq('published',true).order('sort').order('id',{ascending:false}),
    sb.from('settings').select('*'),
    sb.rpc('reaction_counts')]);
  if(a.data)ITEMS=a.data;
  if(b.data)SETTINGS=Object.fromEntries(b.data.map(r=>[r.key,r.value]));
  if(c.data)COUNTS=Object.fromEntries(c.data.map(r=>[r.item_id,r]));
  if(a.error)say(errText(a.error));
  else if(b.data)store.set('cache',JSON.stringify({i:ITEMS,s:SETTINGS,c:COUNTS}));
  renderSite();window.showWelcome&&window.showWelcome();
}
const tx=(i,f)=>i[f+'_'+LANG]||i[f+'_fa']||i[f+'_en']||'';
const pic=i=>i.image_url?`<img src="${esc(i.image_url)}" alt="${esc(tx(i,'title'))}" loading="lazy">`:'';
const reactBtn=(i,v,ic)=>`<button type="button" class="react ${ic}${mine[i.id]===v?' on':''}" data-react="${i.id}" data-v="${v}" aria-pressed="${mine[i.id]===v}" aria-label="${v>0?'like':'dislike'}">${icon(ic)}<b>${num(COUNTS[i.id]?.[v>0?'likes':'dislikes']||0)}</b></button>`;
const CARD={
 service:i=>`<article class="card glass">${pic(i)}<h3>${esc(tx(i,'title'))}</h3><p>${esc(tx(i,'body'))}</p></article>`,
 pricing:i=>{const p=[i.price_toman!=null?`<strong>${num(i.price_toman)} <small>${L('تومان','Toman')}</small></strong>`:'',i.price_usd!=null?`<strong>$${num(i.price_usd)}</strong>`:''].join('');
   return `<article class="card glass price"><h3>${esc(tx(i,'title'))}</h3><p>${esc(tx(i,'body'))}</p><div class="amount">${p||`<strong>${L('تماس بگیرید','Contact us')}</strong>`}</div><button class="btn" type="button" data-open="order" data-type="${esc(tx(i,'title'))}">${L('ثبت سفارش','Order')}</button></article>`},
 portfolio:i=>`<article class="card glass">${pic(i)}<h3>${esc(tx(i,'title'))}</h3><p>${esc(tx(i,'body'))}</p><div class="reacts">${reactBtn(i,1,'up')}${reactBtn(i,-1,'up')}</div></article>`,
 prompt:i=>`<article class="card glass">${pic(i)}<h3>${esc(tx(i,'title'))}</h3><p class="prompt" dir="auto">${esc(tx(i,'body'))}</p><div class="reacts"><button type="button" class="btn ghostbtn" data-copy="${i.id}">${L('کپی پرامپت','Copy prompt')}</button>${reactBtn(i,1,'heart')}</div></article>`,
 announcement:i=>`<article class="card glass">${pic(i)}<small>${fmtDate(i.created_at)}</small><h3>${esc(tx(i,'title'))}</h3><p>${linkify(tx(i,'body'))}</p></article>`
};
const PHOTOS=i=>(i.gallery||[]).filter(u=>/^https:\/\//.test(u));
CARD.post=i=>{const t=tx(i,'body').replace(/\s+/g,' ');return `<article class="card glass post" data-post="${i.id}" role="button" tabindex="0">${pic(i)}<small>${fmtDate(i.created_at)}</small><h3 dir="auto">${esc(tx(i,'title'))}</h3><p dir="auto">${esc(t.length>130?t.slice(0,130)+'…':t)}</p><span class="more">${L('ادامه مطلب','Read more')}</span></article>`};
const EMPTY={post:['نوشته‌های وبلاگ به‌زودی اینجا قرار می‌گیرند.','Blog posts are coming soon.'],portfolio:['نمونه‌کارها به‌زودی اینجا قرار می‌گیرند.','Work samples are coming soon.']};
function cards(kind){const l=ITEMS.filter(i=>i.kind===kind);if(kind==='announcement'||kind==='post')l.sort((a,b)=>b.id-a.id);
  return l.length?l.map(CARD[kind]).join(''):`<p class="empty">${L(...(EMPTY[kind]||['هنوز موردی ثبت نشده است.','Nothing here yet.']))}</p>`}
function renderSite(){
  $$('[data-list]').forEach(e=>e.innerHTML=cards(e.dataset.list));
  window.renderPromos&&window.renderPromos();
  window.renderBlog&&window.renderBlog();
  $('#latestPosts').hidden=!ITEMS.some(i=>i.kind==='post');$('#latestPosts .grid').innerHTML=ITEMS.filter(i=>i.kind==='post').sort((a,b)=>b.id-a.id).slice(0,3).map(CARD.post).join('');
  $('#aboutText').textContent=SETTINGS['about_'+LANG]||'';
  const urls={instagram:'https://instagram.com/'};
  $$('[data-social]').forEach(a=>{const v=(SETTINGS[a.dataset.social]||'').trim();a.dataset.href=v?(/^https:\/\//.test(v)?v:urls[a.dataset.social]+v.replace(/^@/,'')):''});
}
function applyLang(){
  document.title=LANG==='fa'?'AmirCore.AI | وب، محتوا و اتوماسیون با هوش مصنوعی':'AmirCore.AI | Web, content and automation with AI';
  document.documentElement.lang=LANG;document.body.classList.toggle('fa',LANG==='fa');
  $$('[data-fa]').forEach(e=>e.textContent=e.dataset[LANG]);
  $$('[data-ph-fa]').forEach(e=>e.placeholder=LANG==='fa'?e.dataset.phFa:e.dataset.phEn);
  $$('[data-rtl]').forEach(e=>e.dir=LANG==='fa'?'rtl':'ltr');
  $('#langBtn').textContent=LANG==='fa'?'EN':'فا';
  renderSite();updateTrack();
}

/* forms */
const OPEN={
 support(){modal(L('پشتیبان','Support'),`<form class="form">${field('name',L('نام و نام خانوادگی','Full name'))}${phoneField()}${area('message',L('پیام شما','Your message'),'maxlength="4000"')}${btn(L('ارسال به پشتیبان','Send'))}</form><button type="button" class="link" data-open="track">${L('پیگیری با کد','Track with a code')}</button>`,b=>onSubmit($('form',b),async d=>{
   const code=await rpc('create_ticket',{p_name:d.name,p_phone:toEnDigits(d.phone),p_message:d.message});showCode(b,code)}))},
 order(type=''){const u=window.ME?.profile;modal(L('ثبت سفارش','Place an order'),`<form class="form">${field('name',L('نام و نام خانوادگی','Full name'),`value="${esc(u?.full_name||'')}"`)}${phoneField(u?.phone||'')}
   <label><span>${L('از چه راهی با شما در تماس باشیم؟','How should we contact you?')}</span><select name="method">${Object.entries(METHODS).map(([k,v])=>`<option value="${k}">${L(...v)}</option>`).join('')}</select></label>
   ${field('value',L('شماره یا آیدی در همان راه','Number or ID for that channel'),'dir="ltr" maxlength="80"')}${field('type',L('نوع پروژه','Project type'),`maxlength="80" value="${esc(type)}"`)}${area('desc',L('توضیحات کامل','Full description'),'minlength="10" maxlength="4000"')}${btn(L('ثبت سفارش','Submit order'))}</form>`,b=>onSubmit($('form',b),async d=>{
   const code=await rpc('create_order',{p_name:d.name,p_phone:toEnDigits(d.phone),p_method:d.method,p_value:d.value,p_type:d.type,p_desc:d.desc});showCode(b,code)}))},
 track(code=''){modal(L('پیگیری سفارش و پشتیبانی','Track an order or ticket'),`<form class="form">${field('code',L('کد پیگیری','Tracking code'),`dir="ltr" value="${esc(code)}" placeholder="T-… / O-…"`)}${btn(L('جستجو','Search'))}</form><div class="result"></div>`,b=>{
   const out=$('.result',b);
   const run=async c=>{const r=await rpc('track',{p_code:c});
     if(!r){out.innerHTML=`<p class="empty">${L('کدی با این مشخصات پیدا نشد.','No match for this code.')}</p>`;return}
     out.innerHTML=(r.type==='order'?stepper(r.status):`<p class="status s-${r.status}">${stName(r.status)}</p>`)+(r.type==='order'
       ?`<p><b>${esc(r.project_type)}</b> · ${fmtDate(r.created_at)}</p>${r.reply?`<div class="bubble">${linkify(r.reply)}</div>`:''}${delivery(r)}`
       :`<div class="thread">${thread(r.messages)}</div>${['cancelled','closed'].includes(r.status)?'':`<form class="form reply">${area('message',L('پیام بعدی','Follow-up message'))}${btn(L('ارسال','Send'))}</form>`}`);
     const f=$('form.reply',out);if(f)onSubmit(f,async d=>{const t=$('.thread',out),area=$('textarea',f);
       await rpc('reply_ticket',{p_code:r.code,p_message:d.message});area.value='';
       t.insertAdjacentHTML('beforeend',thread([{body:d.message,created_at:new Date()}]));say(L('ارسال شد','Sent'))});
     if(r.type==='ticket')watchTicket(out,r.code,(r.messages||[]).length)};
   const thread=list=>(list||[]).map(m=>`<div class="bubble ${m.from_admin?'':'me'}">${linkify(m.body)}<time>${fmtDate(m.created_at)}</time></div>`).join('');
   let watcher;
   const watchTicket=(out,code,count)=>{clearTimeout(watcher);const t=$('.thread',out);
     const look=async()=>{if(!t.isConnected)return;
       if(!document.hidden){const r=await rpc('track',{p_code:code}).catch(()=>null);
         if(r&&t.isConnected&&(r.messages||[]).length!==count){count=r.messages.length;t.innerHTML=thread(r.messages)}}
       watcher=setTimeout(look,5000)};
     watcher=setTimeout(look,5000)};
   onSubmit($('form',b),d=>run(d.code));if(code)run(code).catch(e=>say(errText(e)))})},
 suggest(){modal(L('پیشنهاد پرامپت','Suggest a prompt'),`<form class="form">${field('name',L('نام شما','Your name'))}${area('prompt',L('متن پرامپت','Prompt text'),'minlength="10" maxlength="4000" dir="auto"')}${btn(L('ارسال پیشنهاد','Send'))}</form>`,b=>onSubmit($('form',b),async d=>{
   await rpc('submit_suggestion',{p_name:d.name,p_prompt:d.prompt});closeModal();say(L('پیشنهاد شما رسید. سپاس!','Thanks, we received it!'))}))},
 app(){startMusic();location.hash='app'},
 explore(){$('#explore').scrollIntoView({behavior:'smooth'})},
 assistant(){openAssistant()},
 terms(){legal(L('شرایط استفاده','Terms of use'),TERMS)},
 privacy(){legal(L('حریم خصوصی','Privacy policy'),PRIVACY)}
};
const legal=(t,list)=>modal(t,`<div class="legal">${list.map(x=>`<h4>${L(x[0],x[1])}</h4><p>${L(x[2],x[3])}</p>`).join('')}</div>`);
const TERMS=[
 ['پذیرش شرایط','Acceptance','استفاده از وب‌سایت و اپلیکیشن AmirCore.AI به معنای پذیرش این شرایط است.','By using the AmirCore.AI website and app you accept these terms.'],
 ['سفارش‌ها','Orders','ثبت سفارش یک درخواست بررسی است و قرارداد قطعی نیست. دامنه کار، هزینه و زمان تحویل پیش از شروع با شما توافق می‌شود.','Submitting an order is a request for review, not a binding contract. Scope, price and delivery time are agreed with you before work starts.'],
 ['حساب کاربری','Accounts','مسئولیت نگهداری از رمز عبور با شماست. حسابی که برای مزاحمت، تقلب یا نقض قانون استفاده شود ممکن است تعلیق شود.','You are responsible for your password. Accounts used for abuse, fraud or unlawful activity may be suspended.'],
 ['محتوا و مالکیت','Content and ownership','محتوای این سامانه متعلق به AmirCore.AI است. پرامپت‌هایی که پیشنهاد می‌دهید ممکن است پس از بررسی با نام شما منتشر شود.','Content here belongs to AmirCore.AI. Prompts you suggest may be published with your name after review.']];
const PRIVACY=[
 ['اطلاعاتی که می‌گیریم','What we collect','نام، شماره تلفن، ایمیل (اختیاری)، متن سفارش‌ها و پیام‌ها. برای پسندها یک شناسه تصادفی در مرورگر شما ذخیره می‌شود.','Name, phone number, email (optional), and the text of your orders and messages. A random ID in your browser is used for likes.'],
 ['کاربرد اطلاعات','How we use it','فقط برای رسیدگی به سفارش، پشتیبانی و ارتباط با شما. اطلاعات شما فروخته نمی‌شود.','Only to handle orders, give support and contact you. We do not sell your data.'],
 ['فایل‌های تحویلی','Delivered files','فایل‌ها خصوصی نگهداری می‌شوند و با حساب شما یا کد پیگیری سفارش قابل دریافت‌اند؛ کد پیگیری را در اختیار دیگران نگذارید.','Files are stored privately and can be downloaded from your account or with the order tracking code, so keep that code to yourself.'],
 ['محل نگهداری','Where it is stored','داده‌ها روی زیرساخت ابری Supabase در خارج از ایران نگهداری می‌شود. رمز عبور به‌صورت رمزنگاری‌شده (هش) ذخیره می‌شود. مدیر سامانه به سفارش‌ها و پیام‌ها دسترسی دارد.','Data is stored on Supabase cloud servers outside Iran. Passwords are stored hashed. The platform manager can read orders and messages.'],
 ['تبلیغ‌ها و برنامه','Adverts and app','تبلیغ‌های این سایت متعلق به خود برند است و ردیاب تبلیغاتی ندارد. برنامه اندروید فقط دسترسی اینترنت می‌خواهد.','Adverts here are the brand’s own, with no ad trackers. The Android app only asks for internet access.'],
 ['فیش پرداخت','Payment receipts','فیش‌هایی که بارگذاری می‌کنید خصوصی‌اند و فقط مدیر برای تأیید پرداخت آن‌ها را می‌بیند.','Receipts you upload are private and only the manager sees them to confirm payment.'],
 ['ترجمه','Translation','متن‌های عمومی سایت برای ترجمه خودکار به سرویس MyMemory فرستاده می‌شوند؛ پیام‌ها و سفارش‌های شما نه.','Public site texts are sent to the MyMemory service for translation; your messages and orders are not.'],
 ['حذف اطلاعات','Deletion','برای اصلاح یا حذف اطلاعات خود از بخش پشتیبانی پیام بدهید.','To correct or delete your data, send a message to support.']];
function showCode(b,code){b.innerHTML=`<p>${L('ثبت شد. این کد را نگه دارید؛ پیگیری فقط با همین کد ممکن است.','Done. Keep this code to follow up.')}</p><p class="code" dir="ltr">${esc(code)}</p><button type="button" class="btn" data-copy-text="${esc(code)}">${L('کپی کد','Copy code')}</button>`}

document.addEventListener('click',async e=>{
  const t=e.target.closest('[data-open],[data-copy],[data-copy-text],[data-react],[data-social]');if(!t)return;
  if(t.dataset.open){e.preventDefault();OPEN[t.dataset.open](t.dataset.type)}
  else if(t.dataset.copy){const i=ITEMS.find(x=>x.id==t.dataset.copy);if(i)copyText(tx(i,'body'))}
  else if(t.dataset.copyText)copyText(t.dataset.copyText);
  else if(t.dataset.social){e.preventDefault();t.dataset.href?window.open(t.dataset.href,'_blank','noopener'):say(L('به‌زودی','Coming soon'))}
  else{const id=+t.dataset.react,v=+t.dataset.v,old=mine[id]||0,next=old===v?0:v;
    try{await rpc('react',{p_item:id,p_visitor:visitor,p_value:next});
      const c=COUNTS[id]||(COUNTS[id]={likes:0,dislikes:0});
      if(old)c[old>0?'likes':'dislikes']--;if(next)c[next>0?'likes':'dislikes']++;
      next?mine[id]=next:delete mine[id];store.set('reactions',JSON.stringify(mine));
      renderSite();window.appRefresh&&window.appRefresh();
    }catch(err){say(errText(err))}}
});

/* music: random first track, then loops through all */
const TRACKS=['Digital Identity','Digital Dawn','Broadening Horizons','Bright Studio Plucks'];
/* switching the music off lasts for this visit only; the next visit starts with music again */
function quiet(v){try{if(v)sessionStorage.setItem('music',v);return sessionStorage.getItem('music')}catch(e){return null}}
const audio=new Audio();audio.preload='auto';let track=Math.random()*4|0,wantMusic=quiet()!=='off';
function setTrack(i){track=(i+4)%4;audio.src=`assets/audio/${track+1}.mp3?v=2`;$('#trackName').textContent=TRACKS[track]}
function playMusic(){audio.play().catch(()=>{})}
function toggleMusic(){if(audio.paused){wantMusic=true;playMusic()}else{wantMusic=false;audio.pause()}quiet(wantMusic?'on':'off')}
/* entering the app always starts the music; the button in the app bar stops it */
function startMusic(){wantMusic=true;if(audio.paused)playMusic()}
function nextTrack(){setTrack(track+1);wantMusic=true;quiet('on');playMusic()}
setTrack(track);
audio.addEventListener('ended',()=>{setTrack(track+1);playMusic()});
['play','pause'].forEach(ev=>audio.addEventListener(ev,()=>$$('[data-music=toggle]').forEach(b=>{b.classList.toggle('active',!audio.paused);b.setAttribute('aria-pressed',!audio.paused)})));
/* phones refuse sound until the visitor touches the page; a finger counts when it lifts (pointerup/touchend/click),
   so keep listening until the music has really started */
const UNLOCK=['pointerup','touchend','click','keydown'];
const unlock=e=>{const stop=()=>UNLOCK.forEach(n=>removeEventListener(n,unlock,true));
  if(!wantMusic||!audio.paused)return stop();
  if(e.target.closest?.('[data-music]'))return;
  audio.play().then(stop,()=>{})};
UNLOCK.forEach(n=>addEventListener(n,unlock,true));
/* a web browser only allows sound after a touch. If it refuses, greet the visitor with one tap that starts the music.
   (the installed app is allowed to play straight away) */
function entryGate(){
  const g=document.createElement('button');g.type='button';g.className='gate';
  g.innerHTML=`<img src="assets/logo-full.png" alt="AmirCore.AI"><span>${L('ورود','Enter')}</span><small>${L('برای ورود همراه با موسیقی لمس کنید','Tap to enter with music')}</small>`;
  g.onclick=()=>{if(wantMusic&&audio.paused)playMusic();g.remove()};
  document.body.appendChild(g);
}
if(wantMusic)audio.play().catch(e=>{if(e.name==='NotAllowedError'&&!/AmirCoreApp/.test(navigator.userAgent))entryGate()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-music]');if(b)b.dataset.music==='next'?nextTrack():toggleMusic()});

/* tracking search bar */
$('#track').addEventListener('submit',e=>{e.preventDefault();const i=$('input',e.target),c=toEnDigits(i.value).toUpperCase();
  if(!/^[TO]-[0-9A-F]{6,}$/.test(c)){say(L('کد پیگیری را کامل وارد کنید؛ مثل O-1A2B3C4D5E','Enter the full code, e.g. O-1A2B3C4D5E'));i.focus();return}
  OPEN.track(c);i.value=''});

/* header + first screen layout (template scaling) */
const stage=$('#stage'),burger=$('.menu'),panel=$('.menu-panel');
const setMenu=o=>{stage.classList.toggle('menu-open',o);burger.setAttribute('aria-expanded',o);panel.setAttribute('aria-hidden',!o)};
burger.addEventListener('click',()=>setMenu(!stage.classList.contains('menu-open')));
document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target)&&!burger.contains(e.target))setMenu(false)},true);
$$('.nav a,.menu-panel a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();setMenu(false);if(a.hash==='#blog'){location.hash='blog';return}$(a.getAttribute('href')).scrollIntoView({behavior:'smooth'})}));
const PHONE=matchMedia('(max-width:520px) and (orientation:portrait)');
function layout(){
  if(PHONE.matches){stage.classList.remove('is-mobile','is-fit');stage.classList.add('is-phone','nav-compact');stage.style.width=stage.style.height=stage.style.transform='';stage.style.removeProperty('--hf');return}
  stage.classList.remove('is-phone');
  const w=document.documentElement.clientWidth,h=innerHeight,mobile=w/h<1.05;
  stage.classList.toggle('is-mobile',mobile);
  const bh=mobile?1366:1024,ideal=Math.round(bh*w/h),bw=Math.max(mobile?560:1060,Math.min(mobile?1450:2600,ideal)),s=Math.min(w/bw,h/bh);
  stage.style.setProperty('--hf',Math.min(79,79*(bw-295)/965).toFixed(2)+'px');
  stage.classList.toggle('is-fit',Math.abs(ideal-bw)>1);
  stage.classList.toggle('nav-compact',mobile||s<.52);
  stage.style.width=bw+'px';stage.style.height=bh+'px';stage.style.transform=`translate(-50%,-50%) scale(${s})`;
}
layout();addEventListener('resize',layout,{passive:true});
$('#langBtn').addEventListener('click',()=>{LANG=LANG==='fa'?'en':'fa';store.set('lang',LANG);closeModal();applyLang();window.appRefresh&&window.appRefresh()});
function updateTrack(){$('#trackName').textContent=TRACKS[track]}
applyLang();cachedContent();loadContent();


/* template avatars come from a remote host; show a drawn icon if it cannot be reached */
$$('.face img').forEach(im=>{const fail=()=>{im.parentNode.innerHTML=icon(im.parentNode.dataset.icon)};im.complete&&!im.naturalWidth?fail():im.addEventListener('error',fail)});
$$('footer a[href^="#"]:not([data-social]):not([href="#blog"])').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();$(a.getAttribute('href')).scrollIntoView({behavior:'smooth'})}));

/* reveal on scroll */
const seeing=new IntersectionObserver(l=>l.forEach(x=>{if(x.isIntersecting){x.target.classList.add('in');seeing.unobserve(x.target)}}),{rootMargin:'0px 0px -8% 0px'});
function watch(){$$('.reveal:not(.in),.grid[data-list]>.card:not(.in)').forEach((e,i)=>{e.classList.add('reveal');e.style.transitionDelay=(i%4)*70+'ms';seeing.observe(e)})}
watch();new MutationObserver(watch).observe($('.content'),{childList:true,subtree:true});
