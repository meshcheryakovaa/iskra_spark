// Pages keeps only the login challenge verifier in sessionStorage during the round trip.
// The short-lived bearer is held in this closure and cleared on logout / navigation.
(async()=>{
 const server='https://iskra-spark-library.alexanderrichard00.chatgpt.site';
 const endpoint='https://chzdsaqvzptfbdwgxrqv.supabase.co/functions/v1/iskra-literature';
 const storageKey='iskra.pages.verifier';
 const code=new URLSearchParams(location.hash.slice(1)).get('code');
 if(location.hash)history.replaceState(null,'',location.pathname);
 const get=id=>document.getElementById(id);
 const login=get('login'),message=get('message'),go=get('start');
 get('illustration').replaceWith(get('empty').content.querySelector('svg.art').cloneNode(true));
 let token='',expires;
 go.onclick=async()=>{
  try{
   go.disabled=true;
   const verifier=crypto.randomUUID()+crypto.randomUUID();
   sessionStorage.setItem(storageKey,verifier);
   const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier));
   const challenge=Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
   location.assign(server+'/pages?challenge='+challenge);
  }catch{go.disabled=false;message.textContent='Разрешите хранение данных вкладки или откройте закрытую версию.'}
 };
 function clear(){
  token='';
  clearTimeout(expires);
  document.getElementById('private').remove();
  location.replace(location.pathname+'?signedout=1');
 }
 async function pagesApi(data){
  const headers={'Content-Type':'application/json'};
  if(token)headers['x-iskra-session']=token;
  const r=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(data),credentials:'omit',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(25000)});
  if(r.status===401&&token)clear();
  if(!r.ok)throw Error('Не удалось связаться с библиотекой. Повторите вход.');
  return r.json();
 }
 if(!code)return;
 go.disabled=true;message.textContent='Подключаем вашу библиотеку…';
 try{
  const verifier=sessionStorage.getItem(storageKey);
  sessionStorage.removeItem(storageKey);
  if(!verifier)throw Error();
  const result=await pagesApi({op:'exchange',code,verifier});
  if(!result.secret)throw Error();
  token=result.secret;
 }catch{
  message.textContent='Вход не завершён или код устарел. Повторите вход в этой вкладке.';
  go.disabled=false;return;
 }
 expires=setTimeout(clear,3600000);
 window.addEventListener('pageshow',e=>{if(e.persisted)clear()});
 get('logout').onclick=async()=>{try{await pagesApi({op:'logout'})}finally{clear()}};
 login.remove();get('private').hidden=false;
 startLibrary(pagesApi);
})();
