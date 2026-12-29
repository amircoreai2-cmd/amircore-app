/* shared helpers */
const SB_URL='https://uisvouqwciybmbtpfbac.supabase.co';
const sb=supabase.createClient(SB_URL,'sb_publishable_pLe75cGym8KPS5j6ekVc-A_XNTWO2sQ'); // public key; access is enforced by RLS
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const store={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}}};
let LANG=store.get('lang')==='en'?'en':'fa';
const L=(fa,en)=>LANG==='fa'?fa:en;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
/* plain text -> safe HTML with clickable links (only http, https and www addresses) */
const linkify=s=>String(s??'').split(/((?:https?:\/\/|www\.)[^\s<>"']+)/i).map((p,i)=>{
  if(!(i%2))return esc(p);
  const tail=p.match(/[.,;:!?)\]}،؛؟»]*$/)[0],u=p.slice(0,p.length-tail.length),href=/^www\./i.test(u)?'https://'+u:u;
  const own=href.startsWith(location.origin+location.pathname+'#');
  return `<a class="lnk" dir="ltr" href="${esc(href)}"${own?'':' target="_blank" rel="noopener noreferrer"'}>${esc(u)}</a>`+esc(tail)}).join('');
const fmtDate=d=>new Date(d).toLocaleString(LANG==='fa'?'fa-IR':'en-US',{dateStyle:'medium',timeStyle:'short'});
const num=n=>Number(n).toLocaleString(LANG==='fa'?'fa-IR':'en-US');
const toEnDigits=s=>String(s).replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).trim();
let toastTimer;
function say(m){const t=$('#toast');t.textContent=m;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2600)}
function errText(e){const m=String(e?.message||e?.error||e||'');
  if(/rate_limited/.test(m))return L('تعداد درخواست‌ها زیاد است؛ کمی بعد دوباره تلاش کنید.','Too many requests. Try again later.');
  if(/exists/.test(m))return L('با این شماره قبلاً حساب ساخته شده است.','An account with this number already exists.');
  if(/Invalid login/.test(m))return L('شماره (یا ایمیل) یا رمز درست نیست.','Wrong number, email or password.');
  if(/password/.test(m))return L('رمز باید حداقل ۸ نویسه باشد.','Password needs at least 8 characters.');
  if(/suspended|User is banned|user_banned/.test(m))return L('این حساب تعلیق شده است. برای پیگیری با پشتیبانی تماس بگیرید.','This account is suspended. Please contact support.');
  if(/banned/.test(m))return L('دسترسی شما به این گفتگو بسته شده است.','You were removed from this chat.');
  if(/invalid/.test(m))return L('اطلاعات را کامل و درست وارد کنید.','Please check the details you entered.');
  return L('ارتباط برقرار نشد؛ دوباره تلاش کنید.','Something went wrong. Please try again.')}
async function rpc(name,args){const {data,error}=await sb.rpc(name,args);if(error)throw error;return data}
async function copyText(t){try{await navigator.clipboard.writeText(t)}catch(e){const a=document.createElement('textarea');a.value=t;document.body.appendChild(a);a.select();document.execCommand('copy');a.remove()}say(L('کپی شد','Copied'))}
const STATUS={open:['ثبت شد','Received'],review:['در حال بررسی','Under review'],progress:['در حال انجام','In progress'],answered:['پاسخ داده شد','Answered'],cancelled:['لغو شد','Cancelled'],closed:['تحویل و مختومه','Completed']};
const STEPS=['open','review','progress','closed'];
const stepper=s=>{if(s==='cancelled')return `<p class="status s-cancelled">${stName(s)}</p>`;const at=s==='answered'?1:STEPS.indexOf(s);
  return `<ol class="stepper">${STEPS.map((k,i)=>`<li class="${i<at||s==='closed'?'done':i===at?'now':''}"${i===at?' aria-current="step"':''}>${stName(k)}</li>`).join('')}</ol>`};
const stName=s=>STATUS[s]?L(...STATUS[s]):s;
const METHODS={phone:['تماس تلفنی','Phone'],telegram:['تلگرام','Telegram'],instagram:['اینستاگرام','Instagram'],eitaa:['ایتا','Eitaa']};
const ICON={
 support:'<path d="M4 14v-2a8 8 0 0 1 16 0v2M4 14a2 2 0 0 1 2-2h1v6H6a2 2 0 0 1-2-2zm16 0a2 2 0 0 0-2-2h-1v6h1a2 2 0 0 0 2-2zM18 18c0 2-2 3-5 3"/>',
 app:'<rect x="7" y="2" width="10" height="20" rx="3"/><path d="M11 18h2"/>',
 explore:'<circle cx="12" cy="12" r="9"/><path d="m15.500 8.500-2 5-5 2 2-5z"/>',
 order:'<path d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h6"/>',
 track:'<circle cx="11" cy="11" r="7"/><path d="m16.500 16.500 4 4"/>',
 home:'<path d="m3 11 9-8 9 8M6 9.500V21h12V9.500"/>',
 chat:'<path d="M4 5h16v11H9l-5 4z"/>',
 bell:'<path d="M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21c.500-5 3.500-7 8-7s7.500 2 8 7"/>',
 grid:'<path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z"/>',
 tag:'<path d="M3 12V3h9l9 9-9 9zM8 8h.010"/>',
 image:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="m3 17 5-5 4 4 3-3 6 6M16 9h.010"/>',
 heart:'<path d="M12 20S3 14.500 3 8.500A4.500 4.500 0 0 1 12 7a4.500 4.500 0 0 1 9 1.500C21 14.500 12 20 12 20z"/>',
 up:'<path d="M7 11v10H3V11zm0 0 5-8c3 0 2 4 2 6h5a2 2 0 0 1 2 2.500l-2 8a2 2 0 0 1-2 1.500H7"/>',
 send:'<path d="m3 11 18-8-8 18-2-8z"/>',music:'<path d="M9 18V5l11-2v12M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm11-3a3 3 0 1 1-6 0 3 3 0 0 1 6 0z"/>',
 down:'<path d="M12 4v11m-5-5 5 5 5-5M5 20h14"/>',
 close:'<path d="M5 5l14 14M19 5 5 19"/>',back:'<path d="m14 5-7 7 7 7"/>'
};
const icon=n=>`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;

/* modal */
function modal(title,html,onMount){
  closeModal();
  const m=document.createElement('div');m.className='modal';m.dir=LANG==='fa'?'rtl':'ltr';
  m.innerHTML=`<div class="sheet glass" role="dialog" aria-modal="true" aria-label="${esc(title)}"><header><h3>${esc(title)}</h3><button class="x" type="button" aria-label="close">${icon('close')}</button></header><div class="body">${html}</div></div>`;
  document.body.appendChild(m);requestAnimationFrame(()=>m.classList.add('show'));
  m.addEventListener('click',e=>{if(e.target===m||e.target.closest('.x'))closeModal()});
  onMount&&onMount(m.querySelector('.body'));
}
function closeModal(){$$('.modal').forEach(m=>m.remove())}
addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});
/* form submit with busy state and error toast */
function onSubmit(form,fn){form.addEventListener('submit',async e=>{e.preventDefault();const b=$('[type=submit]',form);if(b)b.disabled=true;
  try{const d={};new FormData(form).forEach((v,k)=>d[k]=typeof v==='string'?v.trim():v);await fn(d,form)}catch(err){console.warn(err);say(errText(err))}finally{if(b)b.disabled=false}})}
const field=(name,label,extra='')=>`<label><span>${label}</span><input name="${name}" ${extra} required></label>`;
const area=(name,label,extra='')=>`<label><span>${label}</span><textarea name="${name}" rows="5" ${extra} required></textarea></label>`;
const phoneField=(v='')=>field('phone',L('شماره تلفن','Phone number'),`inputmode="tel" dir="ltr" maxlength="11" placeholder="09123456789" value="${esc(v)}"`);
const btn=t=>`<button class="btn" type="submit">${t}</button>`;

/* delivered files: list and download (the link is created on request and expires after a few minutes) */
const fileSize=n=>n>1048576?num((n/1048576).toFixed(1))+' MB':num(Math.max(1,Math.round(n/1024)))+' KB';
const fileList=(code,files)=>files&&files.length?`<div class="files"><b>${L('فایل تحویلی','Your files')}</b>${files.map(f=>`<button type="button" class="file" data-file="${f.id}" data-code="${esc(code)}">${icon('down')}<span dir="auto">${esc(f.name)}</span><small dir="ltr">${fileSize(f.size)}</small></button>`).join('')}</div>`:'';
document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-file]');if(!b)return;b.disabled=true;
  try{const {data,error}=await sb.functions.invoke('delivery',{body:{code:b.dataset.code,file_id:+b.dataset.file}});
    if(error||!data?.url)throw error||new Error('failed');
    const a=document.createElement('a');a.href=data.url;a.rel='noopener';document.body.append(a);a.click();a.remove();
  }catch(_){say(L('دانلود انجام نشد. دوباره تلاش کنید.','Download failed. Please try again.'))}
  b.disabled=false;
});
/* never run inside another site's frame */
if(top!==self)document.documentElement.hidden=true;
if('serviceWorker'in navigator&&location.protocol==='https:')addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));
