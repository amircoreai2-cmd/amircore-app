/* adverts, app install, updates and small page helpers */
const WEB_VERSION=11;
const APK_LATEST=13;
const APK_URL='assets/amircore.apk?v='+APK_LATEST;
const APK_UA=navigator.userAgent.match(/AmirCoreApp\/(\d+)\.(\d+)/);
const IN_APK=!!APK_UA;
const APK_HAVE=APK_UA?+(APK_UA[1]+APK_UA[2]):0;
const IS_IOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
const installed=matchMedia('(display-mode: standalone)').matches;
let installPrompt=null,welcomed=false;
/* the download button at the top: hidden inside the app itself */
const dl=$('#dlBtn');dl.href=APK_URL;dl.hidden=IN_APK;
dl.addEventListener('click',e=>{if(IS_IOS){e.preventDefault();say(L('در آیفون: در Safari دکمه اشتراک‌گذاری و سپس «Add to Home Screen» را بزنید.','On iPhone: in Safari tap Share, then “Add to Home Screen”.'))}});
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e});

const https=u=>/^https:\/\//.test(u||'')?u:'';
/* the install (or update) offer; empty when there is nothing to install */
function installBlock(){
  if(IN_APK&&APK_HAVE>=APK_LATEST||installed&&!IN_APK)return '';
  if(IS_IOS)return `<p class="note">${L('در آیفون: در Safari دکمه اشتراک‌گذاری و سپس «Add to Home Screen» را بزنید.','On iPhone: in Safari tap Share, then “Add to Home Screen”.')}</p>`;
  return `<a class="btn apk" href="${APK_URL}" download="AmirCore.AI.apk">${icon('down')}<span>${IN_APK?L('دریافت نسخه تازه برنامه','Get the new app version'):L('دانلود برنامه اندروید','Download the Android app')}</span></a>
   ${IN_APK?'':`<button type="button" class="link" data-install>${L('نصب روی همین دستگاه از مرورگر','Install from this browser')}</button>`}`;
}
const appSlide=()=>{const b=installBlock();return b&&`<figure><img src="assets/app-promo.webp" alt="" width="1200" height="680"></figure>
  <h4>${IN_APK?L('نسخه تازه آماده است','A new version is ready'):L('AmirCore.AI همیشه همراه شما','AmirCore.AI, always with you')}</h4>
  <p>${L('سفارش، پیام، اطلاعیه و دریافت فایل؛ همه در یک برنامه.','Orders, messages, news and your files in one app.')}</p>${b}`};
function adSlide(i){
  const link=https(i.link_url),file=https(i.file_url);
  return `${https(i.image_url)?`<figure><img src="${esc(i.image_url)}" alt="" loading="lazy"></figure>`:''}
   <h4>${esc(tx(i,'title'))}</h4>${tx(i,'body')?`<p class="msg" dir="auto">${linkify(tx(i,'body'))}</p>`:''}
   ${file?`<a class="btn" href="${esc(file)}?download=${encodeURIComponent(i.file_name||'file')}">${icon('down')}<span>${L('دانلود فایل','Download file')}</span></a>`:''}
   ${link?`<a class="btn ghostbtn" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${L('مشاهده','Open')}</a>`:''}`;
}
const adSlides=()=>ITEMS.filter(i=>i.kind==='ad'&&i.published!==false).map(adSlide);

/* a slideshow that moves on by itself; it pauses while touched, hovered or focused */
function carousel(host,slides){
  host.innerHTML=`<div class="carousel" dir="ltr"><div class="track">${slides.map(s=>`<div class="slide" dir="${LANG==='fa'?'rtl':'ltr'}">${s}</div>`).join('')}</div>
   ${slides.length>1?`<div class="dots"><button type="button" class="arrow" data-step="-1" aria-label="previous">‹</button>${slides.map((_,k)=>`<button type="button" class="dotb" data-k="${k}" aria-label="${k+1}"></button>`).join('')}<button type="button" class="arrow" data-step="1" aria-label="next">›</button></div>`:''}</div>`;
  const box=host.firstElementChild,track=$('.track',box),all=$$('.slide',box);let at=0,hold=false,from=null,seen=false;
  const show=k=>{at=(k+all.length)%all.length;track.style.transform=`translateX(${-100*at}%)`;all.forEach((s,i)=>s.inert=i!==at);$$('.dotb',box).forEach((d,i)=>d.classList.toggle('on',i===at))};
  show(0);
  if(slides.length<2)return;
  box.addEventListener('click',e=>{const d=e.target.closest('[data-k],[data-step]');if(d)show(d.dataset.k!==undefined?+d.dataset.k:at+ +d.dataset.step)});
  box.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')hold=true});
  box.addEventListener('pointerleave',()=>hold=false);
  box.addEventListener('pointerdown',e=>{from=e.clientX;hold=true});
  addEventListener('pointerup',e=>{if(from===null)return;const d=e.clientX-from;from=null;hold=false;if(Math.abs(d)>50)show(at+(d<0?1:-1))});
  box.addEventListener('pointercancel',()=>{from=null;hold=false});
  const timer=setInterval(()=>{if(box.isConnected)seen=true;else if(seen)return clearInterval(timer);if(!hold&&!document.hidden&&!box.contains(document.activeElement)&&!matchMedia('(prefers-reduced-motion:reduce)').matches)show(at+1)},4500);
}

/* shown once on every visit: every published advert, then the app */
window.showWelcome=()=>{
  if(welcomed||(location.hash&&!IN_APK)||$('.modal'))return;
  const slides=adSlides(),app=appSlide();if(app)slides.push(app);
  if(!slides.length)return;
  welcomed=true;
  modal('AmirCore.AI',`<div class="welcome"></div><button type="button" class="link" data-open="app">${L('ورود یا ثبت‌نام','Log in or sign up')}</button>`,b=>carousel($('.welcome',b),slides));
};
/* the permanent app section on the page, and the adverts section above it */
let drawnAds='';
window.renderPromos=()=>{
  const app=$('#appPromo'),ads=$('#adsBox');if(!app)return;
  const slide=appSlide();$('#getapp').hidden=!slide;app.innerHTML=slide||'';
  const list=adSlides(),sig=LANG+list.join('');
  if(sig===drawnAds)return;drawnAds=sig;
  $('#offers').hidden=!list.length;ads.innerHTML='';if(list.length)carousel(ads,list);
};
document.addEventListener('click',async e=>{
  if(!e.target.closest('[data-install]'))return;
  if(installPrompt){installPrompt.prompt();await installPrompt.userChoice;installPrompt=null}
  else say(L('از منوی مرورگر «افزودن به صفحه اصلی» یا «Install» را بزنید.','Use your browser menu: “Add to Home screen” or “Install”.'));
});

/* pick up changes without reinstalling: fresh content on return, and a reload when the site itself changed */
let checked=Date.now();
/* the page opens from the device first, so fetch the new one before reloading; only once per version */
async function renew(to){
  try{if(sessionStorage.getItem('renewed')==to)return;sessionStorage.setItem('renewed',to)}catch(e){return}
  await fetch(location.pathname,{cache:'reload'}).catch(()=>{});location.reload();
}
setTimeout(async()=>{try{const v=await (await fetch('version.json',{cache:'no-store'})).json();if(v.web>WEB_VERSION&&!$('.modal textarea'))await renew(v.web)}catch(e){}},1500);
async function refreshAll(){
  if(document.hidden||Date.now()-checked<60000)return;checked=Date.now();
  loadContent().then(()=>window.appRefresh&&window.appRefresh()).catch(()=>{});
  try{const v=await (await fetch('version.json',{cache:'no-store'})).json();
    const busy=$('.modal')||$$('input,textarea').some(x=>x.value&&x.type!=='checkbox'&&x.type!=='search')||!$('#app').hidden&&$('.chatting');
    if(v.web>WEB_VERSION){if(busy)say(L('نسخه تازه آماده است؛ صفحه را دوباره باز کنید.','A new version is ready. Reopen the page.'));else await renew(v.web)}
  }catch(e){}
}
document.addEventListener('visibilitychange',refreshAll);
setInterval(refreshAll,600000);

/* reading progress and back to top */
const bar=$('#progress'),up=$('#toTop');
const onScroll=()=>{const max=document.documentElement.scrollHeight-innerHeight;bar.style.transform=`scaleX(${max>0?scrollY/max:0})`;up.classList.toggle('show',scrollY>innerHeight*.8)};
addEventListener('scroll',onScroll,{passive:true});onScroll();
up.addEventListener('click',()=>scrollTo({top:0,behavior:'smooth'}));

if(Object.keys(SETTINGS).length||ITEMS.length){window.renderPromos();window.showWelcome()}
if(IN_APK)setTimeout(()=>window.showWelcome(),2500);
