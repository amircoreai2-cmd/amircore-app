/* delivery and payment: the customer sees the instructions, uploads a receipt, and the files unlock after approval */
const payFile=p=>{
  const u=/^https:\/\//.test(p?.file_url||'')?p.file_url:'';if(!u)return '';
  if(/\.(png|jpe?g|webp|gif)$/i.test(u))return `<figure class="payfig"><img src="${esc(u)}" alt=""></figure>`;
  if(/\.(mp4|webm)$/i.test(u))return `<figure class="payfig"><video src="${esc(u)}" controls playsinline></video></figure>`;
  return `<a class="btn ghostbtn" href="${esc(u)}?download=${encodeURIComponent(p.file_name||'file')}">${icon('down')} <span dir="auto">${esc(p.file_name||L('دریافت فایل راهنما','Open the instructions file'))}</span></a>`;
};
const PAY={};
/* r is the result of track() for one order */
function delivery(r){
  if(!r||!r.ready)return '';
  if(r.pay_state==='approved')return `<div class="deliver done"><p class="paystate ok">✓ ${L('پرداخت تأیید شد؛ پروژه شما آماده دریافت است.','Payment approved. Your project is ready.')}</p>${fileList(r.code,r.files)}</div>`;
  PAY[r.code]=r;
  const sent=r.pay_state==='sent';
  return `<div class="deliver"><p class="paystate ${r.pay_state}">${sent?L('فیش شما رسید و در انتظار تأیید است.','Your receipt arrived and is waiting for approval.')
    :r.pay_state==='rejected'?L('فیش قبلی تأیید نشد. لطفاً فیش درست را دوباره بارگذاری کنید.','The last receipt was not accepted. Please upload it again.')
    :L('پروژه شما آماده است. تا فیش پرداخت بارگذاری و تأیید نشود، پروژه تحویل داده نمی‌شود.','Your project is ready. It is delivered after your payment receipt is uploaded and approved.')}</p>
    ${r.pay_amount?`<p class="amountdue">${L('مبلغ قابل پرداخت:','Amount due:')} <b dir="auto">${esc(r.pay_amount)}</b></p>`:''}
    <button type="button" class="paybtn" data-pay="${esc(r.code)}">${sent?L('ارسال دوباره فیش','Send another receipt'):L('پرداخت','Pay')}</button></div>`;
}
function payModal(r){
  const p=r.pay||{},text=LANG==='en'?(p.text_en||p.text_fa):p.text_fa;
  modal(L('پرداخت','Payment'),`<div class="paysheet">${payFile(p)}
    <div class="paytext" dir="auto">${text?linkify(text):L('برای دریافت راهنمای پرداخت به پشتیبانی پیام بدهید.','Message support for payment instructions.')}</div>
    ${r.pay_amount?`<p class="amountdue">${L('مبلغ:','Amount:')} <b dir="auto">${esc(r.pay_amount)}</b></p>`:''}
    <label class="drop"><input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" hidden><b>${L('بارگذاری فیش پرداخت','Upload payment receipt')}</b><small>${L('عکس یا PDF، حداکثر ۵ مگابایت','Image or PDF, up to 5 MB')}</small></label>
    <p class="note">${L('تا فیش پرداخت بارگذاری و تأیید نشود، پروژه تحویل داده نخواهد شد.','The project is not delivered until the receipt is uploaded and approved.')}</p></div>`,b=>{
    const input=$('input[type=file]',b),drop=$('.drop',b);
    input.onchange=async()=>{const file=input.files[0];if(!file)return;
      if(file.size>5242880){input.value='';return say(L('حجم فیش باید کمتر از ۵ مگابایت باشد.','The receipt must be under 5 MB.'))}
      drop.classList.add('busy');$('b',drop).textContent=L('در حال ارسال…','Sending…');
      const body=new FormData();body.append('code',r.code);body.append('file',file);
      const {data,error}=await sb.functions.invoke('receipt',{body});
      if(error||!data?.ok){input.value='';drop.classList.remove('busy');$('b',drop).textContent=L('بارگذاری فیش پرداخت','Upload payment receipt');
        return say(L('ارسال نشد. فایل باید عکس یا PDF باشد؛ کمی بعد دوباره تلاش کنید.','Upload failed. Use an image or PDF and try again.'))}
      b.innerHTML=`<p class="paystate ok">✓ ${L('فیش ارسال شد. پس از تأیید، دکمه دریافت پروژه برای شما نمایش داده می‌شود.','Receipt sent. The download button appears after approval.')}</p>`;
      window.appRefresh&&window.appRefresh();
    };
  });
}
document.addEventListener('click',e=>{const b=e.target.closest('[data-pay]');if(b&&PAY[b.dataset.pay])payModal(PAY[b.dataset.pay])});
