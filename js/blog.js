/* blog: its own page at #blog (one post at #blog/<id>); the same posts open in a sheet inside the app */
const blogPage=$('#blogPage');
const posts=()=>ITEMS.filter(i=>i.kind==='post').sort((a,b)=>b.id-a.id);
const article=i=>`<article class="article">${pic(i)}<small>${fmtDate(i.created_at)}</small><h2 dir="auto">${esc(tx(i,'title'))}</h2><div class="story" dir="auto">${linkify(tx(i,'body'))}</div>${PHOTOS(i).map(u=>`<img src="${esc(u)}" alt="" loading="lazy">`).join('')}</article>`;
let blogDrawn='';
window.renderBlog=()=>{
  const h=location.hash.slice(1),open=h==='blog'||h.startsWith('blog/');
  blogPage.hidden=!open;document.body.classList.toggle('in-blog',open);
  if(!open){blogDrawn='';return}
  const one=posts().find(i=>String(i.id)===h.slice(5));
  blogPage.dir=LANG==='fa'?'rtl':'ltr';
  blogPage.innerHTML=`<header class="appbar"><a class="round" href="${one?'#blog':'#'}" aria-label="${L('بازگشت','Back')}">${icon('back')}</a><b><img src="assets/logo.png" alt=""> ${L('وبلاگ AmirCore','AmirCore Blog')}</b><a class="round" href="#" aria-label="${L('صفحه اصلی','Home')}">${icon('home')}</a></header>
   <div class="wrap">${one?`<div class="glass read">${article(one)}</div>`:`<div class="head"><span class="eyebrow">${L('وبلاگ','Blog')}</span><h1>${L('ایده‌ها، آموزش‌ها و خبرها','Ideas, guides and news')}</h1><p>${L('تازه‌ترین نوشته‌های AmirCore.AI','The latest from AmirCore.AI')}</p></div><div class="grid">${cards('post')}</div>`}</div>`;
  if(blogDrawn!==h){blogPage.scrollTop=0;blogDrawn=h}
};
const openPost=el=>{const i=posts().find(x=>x.id===+el.dataset.post);if(!i)return;
  if(document.body.classList.contains('in-app')){modal(L('وبلاگ','Blog'),article(i));return}
  closeModal();location.hash='blog/'+i.id};
document.addEventListener('click',e=>{const c=e.target.closest('[data-post]');if(c)openPost(c)});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches?.('[data-post]'))openPost(e.target)});
addEventListener('hashchange',()=>{closeModal();window.renderBlog()});
window.renderBlog();
