/* help assistant: ready-made answers from the site's own content. No outside AI service, so no quota and no cost. */
function openAssistant(){
  const list=k=>ITEMS.filter(x=>x.kind===k);
  const Q=[
   {k:/خدم|کار|چی.*میکن|service|what.*do/i,q:['چه خدماتی دارید؟','What do you offer?'],a:()=>list('service').map(x=>'• '+L(x.title_fa,x.title_en)).join('\n')||L('طراحی وب، تولید محتوا با هوش مصنوعی، اتوماسیون و مهندسی پرامپت.','Web design, AI content, automation and prompt engineering.'),go:['order',['ثبت سفارش','Place an order']]},
   {k:/قیمت|هزینه|تعرفه|چقدر|price|cost/i,q:['هزینه چقدر است؟','How much does it cost?'],a:()=>L('هزینه به نیاز پروژه بستگی دارد و پیش از شروع کار با شما توافق می‌شود. پلن‌ها در بخش «تعرفه‌ها» آمده‌اند.','The price depends on the project and is agreed with you before work starts. See the Pricing section.'),go:['order',['درخواست برآورد','Ask for a quote']]},
   {k:/سفارش|ثبت|order/i,q:['چطور سفارش بدهم؟','How do I order?'],a:()=>L('فرم سفارش را پر کنید. بلافاصله یک کد پیگیری می‌گیرید و ما از راهی که انتخاب کرده‌اید تماس می‌گیریم.','Fill in the order form. You get a tracking code right away and we contact you the way you chose.'),go:['order',['فرم سفارش','Order form']]},
   {k:/پیگیر|کد|وضعیت|track|status/i,q:['سفارشم را چطور پیگیری کنم؟','How do I track my order?'],a:()=>L('کد پیگیری را در نوار جستجو وارد کنید. اگر داخل اپ سفارش داده‌اید، وضعیت در «سفارش‌های من» دیده می‌شود.','Enter your code in the search bar. If you ordered in the app, see “My orders”.'),go:['track',['پیگیری','Track']]},
   {k:/نصب|برنامه|اندروید|apk|install|android/i,q:['برنامه را چطور نصب کنم؟','How do I install the app?'],a:()=>L('در اندروید دکمه «دانلود برنامه اندروید» را بزنید و فایل را باز کنید. در آیفون از Safari گزینه «Add to Home Screen» را بزنید.','On Android download the app and open the file. On iPhone use “Add to Home Screen” in Safari.')},
   {k:/فایل|تحویل|دانلود|file|download/i,q:['فایل نهایی را کجا بگیرم؟','Where do I get my files?'],a:()=>L('وقتی پروژه آماده شد، در سفارش خود دکمه «پرداخت» را می‌بینید. فیش را بارگذاری کنید؛ پس از تأیید، فایل برای دانلود باز می‌شود.','When your project is ready you see a Pay button on the order. Upload the receipt; after approval the files unlock.'),go:['track',['پیگیری','Track']]},
   {k:/رمز|ورود|ثبت.?نام|حساب|login|password|account/i,q:['ورود و رمز عبور','Login and password'],a:()=>L('با شماره تلفن و رمز وارد اپ می‌شوید. اگر رمز را فراموش کرده‌اید، به پشتیبانی پیام بدهید.','Log in with your phone number and password. Forgot it? Message support.'),go:['app',['ورود به اپ','Enter the app']]},
  ];
  const other={a:()=>L('پاسخ آماده‌ای برای این پرسش ندارم. پشتیبانی پیام شما را می‌خواند و جواب می‌دهد.','I have no ready answer for that. Support will read your message and reply.'),go:['support',['پیام به پشتیبانی','Message support']]};
  modal(L('دستیار راهنما','Help assistant'),`<div class="thread bot"><div class="bubble">${L('سلام! من پاسخ‌های آماده دارم. یکی از پرسش‌ها را انتخاب کنید یا بنویسید.','Hi! I have ready-made answers. Pick a question or type one.')}</div></div>
   <div class="asks">${Q.map((x,i)=>`<button type="button" data-q="${i}">${L(...x.q)}</button>`).join('')}</div>
   <form class="composer"><input name="t" maxlength="200" autocomplete="off" placeholder="${L('پرسش شما…','Your question…')}"><button type="submit" aria-label="${L('ارسال','Send')}">${icon('send')}</button></form>`,b=>{
    const thread=$('.bot',b);
    const answer=(text,x)=>{thread.insertAdjacentHTML('beforeend',`<div class="bubble me">${esc(text)}</div><div class="bubble">${esc(x.a()).replace(/\n/g,'<br>')}<br><button type="button" class="link" data-open="${x.go[0]}">${L(...x.go[1])} ←</button></div>`);thread.scrollTop=thread.scrollHeight};
    $$('[data-q]',b).forEach(btn=>btn.onclick=()=>answer(btn.textContent,Q[+btn.dataset.q]));
    $('form',b).onsubmit=e=>{e.preventDefault();const i=$('input',b),t=i.value.trim();if(!t)return;i.value='';answer(t,[Q[4],Q[3],Q[5],Q[1],Q[2],Q[0]].find(x=>x.k.test(t))||other)};
  });
}
