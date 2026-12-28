/* public website: content, language, forms, robot, music */
let ITEMS=[],SETTINGS={},COUNTS={};
const visitor=store.get('visitor')||(crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>c/4).toString(16)));
store.set('visitor',visitor);
const mine=JSON.parse(store.get('reactions')||'{}');

async function loadContent(){
  const [a,b,c]=await Promise.all([
    sb.from('content').select('*').eq('published',true).order('sort').order('id',{ascending:false}),
    sb.from('settings').select('*'),
    sb.rpc('reaction_counts')]);
  if(a.data)ITEMS=a.data;
  if(b.data)SETTINGS=Object.fromEntries(b.data.map(r=>[r.key,r.value]));
  if(c.data)COUNTS=Object.fromEntries(c.data.map(r=>[r.item_id,r]));
  if(a.error)say(errText(a.error));
  renderSite();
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
 announcement:i=>`<article class="card glass">${pic(i)}<small>${fmtDate(i.created_at)}</small><h3>${esc(tx(i,'title'))}</h3><p>${esc(tx(i,'body'))}</p></article>`
};
const EMPTY={portfolio:['نمونه‌کارها به‌زودی اینجا قرار می‌گیرند.','Work samples are coming soon.']};
function cards(kind){const l=ITEMS.filter(i=>i.kind===kind);if(kind==='announcement')l.sort((a,b)=>b.id-a.id);
  return l.length?l.map(CARD[kind]).join(''):`<p class="empty">${L(...(EMPTY[kind]||['هنوز موردی ثبت نشده است.','Nothing here yet.']))}</p>`}
function renderSite(){
  $$('[data-list]').forEach(e=>e.innerHTML=cards(e.dataset.list));
  $('#aboutText').textContent=SETTINGS['about_'+LANG]||'';
  const urls={instagram:'https://instagram.com/',telegram:'https://t.me/',eitaa:'https://eitaa.com/'};
  $$('[data-social]').forEach(a=>{const v=(SETTINGS[a.dataset.social]||'').trim();a.dataset.href=v?(/^https:\/\//.test(v)?v:urls[a.dataset.social]+v.replace(/^@/,'')):''});
}
function applyLang(){
  document.documentElement.lang=LANG;document.body.classList.toggle('fa',LANG==='fa');
  $$('[data-fa]').forEach(e=>e.textContent=e.dataset[LANG]);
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
     out.innerHTML=`<p class="status s-${r.status}">${stName(r.status)}</p>`+(r.type==='order'
       ?`<p><b>${esc(r.project_type)}</b> · ${fmtDate(r.created_at)}</p>${r.reply?`<div class="bubble">${esc(r.reply)}</div>`:''}`
       :`<div class="thread">${(r.messages||[]).map(m=>`<div class="bubble ${m.from_admin?'':'me'}">${esc(m.body)}<time>${fmtDate(m.created_at)}</time></div>`).join('')}</div>${['cancelled','closed'].includes(r.status)?'':`<form class="form reply">${area('message',L('پیام بعدی','Follow-up message'))}${btn(L('ارسال','Send'))}</form>`}`);
     const f=$('form.reply',out);if(f)onSubmit(f,async d=>{await rpc('reply_ticket',{p_code:r.code,p_message:d.message});say(L('ارسال شد','Sent'));await run(r.code)})};
   onSubmit($('form',b),d=>run(d.code));if(code)run(code).catch(e=>say(errText(e)))})},
 suggest(){modal(L('پیشنهاد پرامپت','Suggest a prompt'),`<form class="form">${field('name',L('نام شما','Your name'))}${area('prompt',L('متن پرامپت','Prompt text'),'minlength="10" maxlength="4000" dir="auto"')}${btn(L('ارسال پیشنهاد','Send'))}</form>`,b=>onSubmit($('form',b),async d=>{
   await rpc('submit_suggestion',{p_name:d.name,p_prompt:d.prompt});closeModal();say(L('پیشنهاد شما رسید. سپاس!','Thanks, we received it!'))}))},
 app(){location.hash='app'}
};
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
const audio=new Audio();audio.preload='none';let track=Math.random()*4|0,wantMusic=store.get('music')!=='off';
function setTrack(i){track=(i+4)%4;audio.src=`assets/audio/${track+1}.mp3`;$('#trackName').textContent=TRACKS[track]}
function playMusic(){audio.play().catch(()=>{})}
function toggleMusic(){if(audio.paused){wantMusic=true;playMusic()}else{wantMusic=false;audio.pause()}store.set('music',wantMusic?'on':'off')}
function nextTrack(){setTrack(track+1);wantMusic=true;store.set('music','on');playMusic()}
setTrack(track);
audio.addEventListener('ended',()=>{setTrack(track+1);playMusic()});
['play','pause'].forEach(ev=>audio.addEventListener(ev,()=>$$('[data-music=toggle]').forEach(b=>{b.classList.toggle('active',!audio.paused);b.setAttribute('aria-pressed',!audio.paused)})));
const firstGesture=e=>{if(e.target.closest?.('[data-music]'))return;['pointerdown','keydown'].forEach(n=>removeEventListener(n,firstGesture,true));if(wantMusic&&audio.paused)playMusic()};
['pointerdown','keydown'].forEach(n=>addEventListener(n,firstGesture,true));
if(wantMusic)playMusic();
document.addEventListener('click',e=>{const b=e.target.closest('[data-music]');if(b)b.dataset.music==='next'?nextTrack():toggleMusic()});

/* robot: frames scrubbed by the pointer; dark twin revealed by a spotlight */
const loadFrames=dir=>Array.from({length:73},(_,i)=>{const im=new Image();im.src=`assets/${dir}/${String(i+1).padStart(3,'0')}.webp`;return im});
function draw(c,im){if(im.complete&&im.naturalWidth){c.getContext('2d').drawImage(im,0,0,c.width,c.height);return true}return false}
const turn=loadFrames('turn');let tilt=null;
const robot=$('#robot'),dark=$('#robotDark'),frame=$('.frame');
let aim=.5,pos=.5,shown=-1;
addEventListener('pointermove',e=>{
  aim=Math.min(1,Math.max(0,e.clientX/innerWidth));
  const r=frame.getBoundingClientRect(),x=(e.clientX-r.left)/r.width*100,y=(e.clientY-r.top)/r.height*100;
  const over=x>=0&&x<=100&&y>=0&&y<=100;frame.classList.toggle('spot',over);
  if(over){frame.style.setProperty('--x',x+'%');frame.style.setProperty('--y',y+'%')}
},{passive:true});
let tiltShown=-1,tiltPos=0;
(function loop(t){
  pos+=(aim-pos)*.09;const i=Math.round(pos*72);
  if(i!==shown&&draw(robot,turn[i])){draw(dark,turn[i]);shown=i}
  const about=$('#about').getBoundingClientRect();
  if(about.top<innerHeight*1.5&&about.bottom>0){
    tilt=tilt||loadFrames('tilt');
    const p=Math.min(1,Math.max(0,(innerHeight-about.top)/(innerHeight+about.height*.4)));
    tiltPos+=(p-tiltPos)*.09;const k=Math.round(tiltPos*72);
    if(k!==tiltShown&&draw($('#tilt'),tilt[k]))tiltShown=k;
  }
  requestAnimationFrame(loop);
})();

/* header + first screen layout (template scaling) */
const stage=$('#stage'),burger=$('.menu'),panel=$('.menu-panel');
const setMenu=o=>{stage.classList.toggle('menu-open',o);burger.setAttribute('aria-expanded',o);panel.setAttribute('aria-hidden',!o)};
burger.addEventListener('click',()=>setMenu(!stage.classList.contains('menu-open')));
document.addEventListener('pointerdown',e=>{if(!panel.contains(e.target)&&!burger.contains(e.target))setMenu(false)},true);
$$('.nav a,.menu-panel a').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();setMenu(false);$(a.getAttribute('href')).scrollIntoView({behavior:'smooth'})}));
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
applyLang();loadContent();
