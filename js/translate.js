/* Persian -> English for the manager's public texts (free MyMemory service) */
const HAS_FA=/[\u0600-\u06FF]/;
async function trPiece(q){
  const r=await (await fetch('https://api.mymemory.translated.net/get?langpair=fa|en&q='+encodeURIComponent(q))).json();
  const t=r?.responseData?.translatedText;
  if(Number(r?.responseStatus)!==200||!t||/MYMEMORY WARNING/i.test(t))throw new Error('translate');
  const x=document.createElement('textarea');x.innerHTML=t;return x.value;
}
async function translateFa(text){
  const out=[];
  for(const line of String(text).split('\n')){
    if(!HAS_FA.test(line)){out.push(line);continue}
    // the service takes at most 500 bytes at a time
    const parts=[''];
    for(const w of line.split(' ')){const last=parts.length-1,next=parts[last]?parts[last]+' '+w:w;
      if(new Blob([next]).size>450&&parts[last])parts.push(w);else parts[last]=next}
    const done=[];for(const p of parts)done.push(await trPiece(p));
    out.push(done.join(' '));
  }
  return out.join('\n');
}
/* keeps English the manager wrote himself; fills it when empty, and redoes it when only the Persian changed */
async function autoEn(fa,en,oldFa,oldEn){
  if(!fa)return en;
  if(en&&!(fa!==(oldFa??'')&&en===(oldEn??'')))return en;
  try{return await translateFa(fa)}
  catch(e){say('ترجمه خودکار انجام نشد؛ متن فارسی ذخیره می‌شود.');return en===(oldEn??'')&&fa!==oldFa?'':en}
}
