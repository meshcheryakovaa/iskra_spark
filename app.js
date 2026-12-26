function startLibrary(api){
"use strict";
const $=id=>document.getElementById(id);
const paths={
 books:'M4 4v16M8 4v16M12 6v14M15 5l5 14',
 chart:'M4 20V10m6 10V4m6 16v-7m5 7H2',
 refresh:'M20 5v6h-6M4 19v-6h6M5 9a7.5 7.5 0 0 1 13-3l2 5M4 13l2 5a7.5 7.5 0 0 0 13-3',
 link:'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7L12 5M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7L12 19',
 plus:'M12 4v16M4 12h16', download:'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
 search:'M18 10a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0M16 16l5 5',
 filter:'M3 7h4m4 0h10M3 17h10m4 0h4M7 5h4v4H7zM13 15h4v4h-4z',
 sort:'M5 4v16m-3-3 3 3 3-3M11 5h10M11 11h7M11 17h4',down:'M6 9l6 6 6-6',
 pen:'M4 16 16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1zM14 6l4 4',close:'M5 5l14 14M5 19 19 5'
};
function icons(el){el.querySelectorAll('i[data-icon]').forEach(i=>i.outerHTML='<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[i.dataset.icon]+'"/></svg>')}
icons(document);icons($('empty').content);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const kinds={author:"Авторская",summary:"Пересказ",missing:"Без аннотации"};
const badge=r=>'<span class="badge '+r.kind+'">'+kinds[r.kind]+'</span>';
const tags=r=>'<div class="tags">'+r.tags.map(t=>'<span>'+esc(t)+'</span>').join('')+'</div>';
const info=r=>[r.authors,r.journal,r.year].filter(Boolean).map(esc).join(' · ');
const filters=['kind','year','tag','journal'];
let rows=[],visible=[],section='library',page=0,loading=false,ready=false,timer,selected;
function toast(message){$('toast').textContent=message;$('toast').hidden=false;clearTimeout(timer);timer=setTimeout(()=>$('toast').hidden=true,4200)}

function options(id,values,label){
 const old=$(id).value;
 $(id).innerHTML='<option value="">'+label+'</option>'+[...new Set(values.filter(Boolean))].sort((a,b)=>id==='year'?b-a:a.localeCompare(b,'ru')).map(x=>'<option value="'+esc(x)+'">'+esc(x)+'</option>').join('');
 $(id).value=old;if($(id).selectedIndex<0)$(id).selectedIndex=0;
}
async function load(){
 if(loading)return;
 loading=true;$('sync').disabled=true;$('state').textContent='Загрузка';
 try{
  const fresh=[];let offset=0;
  do{const res=await api({op:'list',offset});fresh.push(...res.items);offset=res.next}while(offset!==null);
  rows=[...new Map(fresh.map(r=>[r.id,r])).values()];ready=true;
  options('year',rows.map(r=>r.year),'Все годы');options('tag',rows.flatMap(r=>r.tags),'Все темы');options('journal',rows.map(r=>r.journal),'Все журналы');
  $('state').textContent='Синхронизировано';$('dot').className='online';$('alert').hidden=true;
  render();
 }catch{
  $('state').textContent='Нет связи';$('dot').className='off';$('alert').hidden=false;
  $('alert').innerHTML='Не удалось обновить библиотеку. '+(ready?'Показаны ранее загруженные данные. ':'')+'<button class="clear" data-action="reload">Повторить</button>';
 }finally{loading=false;$('sync').disabled=false}
}
function analysis(){
 const panel=(name,values,years=false)=>{
  const counts=new Map();
  for(const v of values.filter(Boolean))counts.set(v,(counts.get(v)||0)+1);
  const items=[...counts].sort((a,b)=>years?b[0]-a[0]:b[1]-a[1]).slice(0,12);
  const max=Math.max(1,...items.map(x=>x[1]));
  return '<article class="panel"><h3>'+name+'</h3>'+(items.map(([v,n])=>'<div class="bar"><span title="'+esc(v)+'">'+esc(v)+'</span><i><b style="width:'+100*n/max+'%"></b></i><em>'+n+'</em></div>').join('')||'<p class="muted">Поле пока не заполнено</p>')+'</article>';
 };
 return '<div class="pages">В выборке — '+visible.length+'. Для каждого графика показано до 12 значений.</div><div class="panels">'+panel('Годы публикаций',visible.map(r=>r.year),true)+panel('Аннотации',visible.map(r=>kinds[r.kind]))+panel('Темы',visible.flatMap(r=>r.tags))+panel('Журналы',visible.map(r=>r.journal))+'</div>';
}
function render(){
 const q=$('query').value.trim().toLowerCase().split(/\s+/);
 const [kind,year,tag,journal]=filters.map(id=>$(id).value);
 $('counter').textContent=[kind,year,tag,journal].filter(Boolean).length||'';
 visible=rows.filter(r=>(!kind||r.kind===kind)&&(!year||String(r.year)===year)&&(!tag||r.tags.includes(tag))&&(!journal||r.journal===journal)&&q.every(w=>[r.title,r.authors,r.doi,r.year,r.abstract,r.journal,...r.tags].join(' ').toLowerCase().includes(w)));
 if($('sort').value==='year')visible.sort((a,b)=>b.year-a.year);
 if($('sort').value==='title')visible.sort((a,b)=>a.title.localeCompare(b.title,'ru'));
 const missing=rows.filter(r=>!r.abstract).length;
 $('metrics').innerHTML='<span>Всего <b>'+rows.length+'</b></span><span>С аннотацией <b>'+(rows.length-missing)+'</b></span><span>Без аннотации <b>'+missing+'</b></span>';
 $('export').disabled=!visible.length;
 document.querySelectorAll('[data-page]').forEach(b=>b.classList.toggle('selected',b.dataset.page===section));
 document.querySelector('h1').textContent=section==='library'?'Научная библиотека':'Анализ литературы';
 const out=$('results');
 if(!rows.length){out.replaceChildren($('empty').content.cloneNode(true));if(section==='analysis')out.querySelector('h2').textContent='Для анализа нужны публикации';return}
 if(!visible.length){out.innerHTML='<div class="empty"><h2>Публикации не найдены</h2><p>Измените запрос или сбросьте фильтры.</p><button data-action="reset">Сбросить всё</button></div>';return}
 if(section==='analysis'){out.innerHTML=analysis();return}
 page=Math.min(page,Math.floor((visible.length-1)/20));
 out.innerHTML='<div class="papers">'+visible.slice(page*20,page*20+20).map(r=>'<article class="paper" data-id="'+r.id+'"><div class="meta">'+badge(r)+esc(r.doi)+'</div><h3><button>'+esc(r.title)+'</button></h3><div class="muted">'+info(r)+'</div><p>'+esc(r.abstract)+'</p>'+tags(r)+'</article>').join('')+'</div><div class="pages"><button data-action="prev" '+(!page?'disabled':'')+'>Назад</button>'+(page*20+1)+'–'+Math.min(visible.length,page*20+20)+' из '+visible.length+'<button data-action="next" '+((page+1)*20>=visible.length?'disabled':'')+'>Далее</button></div>';
}
function modal(title,html){
 $('modalTitle').textContent=title;$('content').innerHTML=html;$('dialog').setAttribute('aria-labelledby','modalTitle');
 if(!$('dialog').open)$('dialog').showModal();$('dialog').scrollTop=0;
}
function details(r){
 selected=r;
 const link=(url,caption)=>/^https?:\/\//i.test(url)?'<a target="_blank" rel="noopener noreferrer" href="'+esc(url)+'">'+esc(caption)+'</a>':'';
 modal('Публикация','<div class="stack"><h3>'+esc(r.title)+'</h3><p class="muted">'+info(r)+'</p>'+tags(r)+'<div>'+badge(r)+'</div><p class="full">'+esc(r.abstract||'Аннотация пока не добавлена.')+'</p>'+(r.doi?link('https://doi.org/'+r.doi,r.doi):'')+link(r.source_url,'Открыть источник ↗')+'<button data-action="edit">Редактировать</button></div>');
}
function edit(r={}){
 const field=(id,label,attr='')=>'<label>'+label+'<input name="'+id+'" '+attr+' value="'+esc(r[id])+'"></label>';
 modal(r.id?'Редактировать':'Новая публикация','<form id="paperForm">'+field('title','Название *','required maxlength="1500"')+field('authors','Авторы','maxlength="3000"')+'<div class="pair">'+field('year','Год','type="number" min="1000" max="2100"')+field('journal','Журнал','maxlength="600"')+'</div>'+field('doi','DOI','placeholder="10.…" maxlength="500"')+field('source_url','Ссылка на источник','type="url" placeholder="https://"')+'<label>Аннотация<textarea name="abstract" maxlength="20000">'+esc(r.abstract)+'</textarea></label><div class="pair"><label>Тип текста<select name="kind"><option value="summary">Пересказ</option><option value="author" '+(r.kind==='author'?'selected':'')+'>Авторская аннотация</option></select></label><label>Темы через запятую<input name="tags" value="'+esc(r.tags?.join(', '))+'"></label></div><div class="error" role="alert"></div><button class="primary">Сохранить</button></form>');
 $('paperForm').onsubmit=async e=>{
  e.preventDefault();const f=e.target,item=Object.fromEntries(new FormData(f));
  item.tags=item.tags.split(',').map(t=>t.trim()).filter(Boolean);item.year=item.year?Number(item.year):null;
  if(!item.abstract.trim())item.kind='missing';
  const btn=f.querySelector('button');btn.disabled=true;
  try{
   const data=await api({op:r.id?'edit':'import',items:[item],id:r.id,revision:r.revision});
   if(data.issues.length)throw Error(data.issues[0].reason);
   if($('paperForm')===f)$('dialog').close();
   toast(data.skipped?'Публикация уже есть в библиотеке':data.enriched?'Карточка дополнена':'Публикация сохранена');
   await load();
  }catch(err){f.querySelector('.error').textContent=err.message}finally{btn.disabled=false}
 };
}
const promptText='Добавь приложенный список литературы в ИСКРУ через import_publications. Для каждой работы укажи название, авторов, год, журнал, DOI и темы, если они известны. Используй предоставленную авторскую аннотацию (author) либо составь краткий пересказ на русском по проверенному тексту (summary) со ссылкой на источник. Если есть только название, оставь аннотацию пустой (missing). Не выдумывай данные. Разбивай по 50 записей. Сообщи, сколько добавлено, дополнено, пропущено и что не удалось обработать.';
function mcp(){
 modal('Импорт через ChatGPT','<div class="stack"><ol><li>В ChatGPT выберите приложение «ИСКРА · Научная библиотека».</li><li>Приложите список литературы или статьи и отправьте запрос ниже. Подтвердите запись, если ChatGPT попросит.</li><li>Вернитесь сюда и обновите список.</li></ol><textarea id="prompt" rows="8" aria-label="Запрос для ChatGPT" readonly>'+promptText+'</textarea><button class="dark" data-action="copy">Скопировать запрос</button><button data-action="reload">Обновить библиотеку</button><p class="muted">Повторный импорт заполнит пустые поля. Сохранённая аннотация останется прежней.</p></div>');
}
function download(format){
 const fields=['title','authors','year','journal','doi','abstract','kind','source_url','tags'];
 const data=visible.map(r=>Object.fromEntries(fields.filter(k=>r[k]!==null).map(k=>[k,r[k]])));
 const cell=v=>{const s=String(v??'');return '"'+(/^[\s]*[=+@-]/.test(s)?"'":'')+s.replaceAll('"','""')+'"'};
 const text=format==='json'?JSON.stringify(data,null,2):'\ufeff'+[fields.join(';'),...data.map(r=>fields.map(k=>cell(r[k])).join(';'))].join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:format==='json'?'application/json':'text/csv;charset=utf-8'}));a.download='iskra.'+format;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);$('dialog').close();
}
$('export').onclick=()=>modal('Экспорт выборки','<div class="stack">Публикаций с учётом фильтров — '+visible.length+'<button data-action="csv">CSV для Excel</button><button data-action="json">JSON</button></div>');
$('close').onclick=()=>$('dialog').close();
$('sync').onclick=load;
$('filters').onclick=()=>{$('filterbar').hidden=!$('filterbar').hidden;$('filters').setAttribute('aria-expanded',!$('filterbar').hidden)};
for(const id of ['query',...filters,'sort'])$(id).oninput=()=>{page=0;render()};
document.addEventListener('keydown',e=>{if(e.key==='/'&&!$('dialog').open&&document.activeElement!==$('query')){e.preventDefault();$('query').focus()}});
document.addEventListener('click',async e=>{
 const p=e.target.closest('[data-page]')?.dataset.page;
 if(p){section=p;render();return}
 const id=e.target.closest('[data-id]')?.dataset.id;
 if(id){details(rows.find(r=>r.id===id));return}
 const a=e.target.closest('[data-action]')?.dataset.action;
 if(a==='reset'){for(const k of [...filters,'query'])$(k).value='';page=0;render()}
 if(a==='prev'||a==='next'){page+=a==='prev'?-1:1;render();scrollTo(0,0)}
 if(a==='add')edit();
 if(a==='edit')edit(selected);
 if(a==='mcp')mcp();
 if(a==='json'||a==='csv')download(a);
 if(a==='reload'){$('dialog').close();load()}
 if(a==='copy'){const b=e.target;try{await navigator.clipboard.writeText(promptText);b.textContent='Запрос скопирован'}catch{$('prompt').select();b.textContent='Нажмите Ctrl+C для копирования'}}
});
window.addEventListener('focus',()=>{if(!$('dialog').open)load()});
$('export').disabled=true;load();

}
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
