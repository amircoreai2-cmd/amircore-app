/* welcome window and Android app download */
const APK_URL='assets/amircore.apk';
const IN_APK=/AmirCoreApp/.test(navigator.userAgent);
const IS_IOS=/iphone|ipad|ipod/i.test(navigator.userAgent);
const installed=matchMedia('(display-mode: standalone)').matches;
let welcomed=false;
window.showWelcome=()=>{
  if(welcomed||(location.hash&&!IN_APK)||$('.modal'))return;
  const s=SETTINGS,own=s.popup_on==='1'&&(s.popup_title||s.popup_text||s.popup_image);
  const offer=s.apk_on!=='0'&&!IN_APK&&!installed;
  if(!own&&!offer)return;
  welcomed=true;
  // once per visit; a changed message is shown again
  const sig=[s.popup_title,s.popup_text,s.popup_image,s.popup_link,own,offer].join('|');
  try{if(sessionStorage.getItem('welcome')===sig)return;sessionStorage.setItem('welcome',sig)}catch(e){}
  const link=/^https:\/\//.test(s.popup_link||'')?s.popup_link:'';
  const apk=!offer?'':IS_IOS
    ?`<p class="note">${L('در آیفون: در Safari دکمه اشتراک‌گذاری و سپس «Add to Home Screen» را بزنید تا برنامه نصب شود.','On iPhone: in Safari tap Share, then “Add to Home Screen”.')}</p>`
    :`<a class="btn apk" href="${APK_URL}" download="AmirCore.AI.apk">${icon('down')}<span>${L('دانلود برنامه اندروید (APK)','Download the Android app (APK)')}</span></a><p class="note">${L('پس از دانلود، فایل را باز کنید و در صورت پرسش، اجازه نصب بدهید.','After downloading, open the file and allow installation if asked.')}</p>`;
  modal(own?(s.popup_title||'AmirCore.AI'):L('برنامه AmirCore.AI','AmirCore.AI app'),
    `<div class="welcome">${own&&s.popup_image?`<img src="${esc(s.popup_image)}" alt="">`:''}
     ${own&&s.popup_text?`<p class="msg" dir="auto">${linkify(s.popup_text)}</p>`:''}
     ${own&&link?`<a class="btn" href="${esc(link)}" target="_blank" rel="noopener noreferrer">${L('مشاهده / دریافت','Open')}</a>`:''}
     ${!own?`<p>${L('برنامه را روی گوشی نصب کنید تا سفارش‌ها، پیام‌ها و اطلاعیه‌ها همیشه در دسترس باشند.','Install the app to keep your orders, messages and news close.')}</p>`:''}
     ${apk}<button type="button" class="link" data-open="app">${L('ورود یا ثبت‌نام','Log in or sign up')}</button></div>`);
};
/* if the server answered before this file loaded */
if(Object.keys(SETTINGS).length)window.showWelcome();
/* the Android app opens straight into the app view, so show the message after it has drawn */
if(IN_APK)setTimeout(()=>window.showWelcome(),2500);
