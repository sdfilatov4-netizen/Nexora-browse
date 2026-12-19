"use strict";
Object.assign(paths,{
 guard:"M12 2 21 5V11C21 17 16 21 12 22 8 21 3 17 3 11V5ZM8 12 11 15 16 9",
 unguard:"M12 2 21 5V11C21 17 16 21 12 22 8 21 3 17 3 11V5ZM8 12H16",
 pin:"M8 3H16L15 9 19 13V15H5V13L9 9ZM12 15V22"
});
Object.assign(titles,{pin:"Сайт на панели",shield:"Блокировка рекламы"});
let editingPin=-1,shieldState=null;
const imageCache=new Map();
try{
 for(const [key,data] of JSON.parse(localStorage.getItem("favicons")||"[]"))
  if(typeof data==="string"&&/^[a-zA-Z0-9+/]+=*$/.test(data))imageCache.set(key,data);
}catch{}
function rememberIcon(url,data){
 const key=host(url);
 if(!key||data.length>24576||imageCache.get(key)===data)return;
 const pinned=p.pins.some(t=>host(t.url)===key);
 const tile=p.tiles.some(t=>host(t.url)===key);
 if(!pinned&&!tile&&!p.bookmarks.some(t=>host(t.url)===key))return;
 imageCache.delete(key);imageCache.set(key,data);
 while(imageCache.size>100)imageCache.delete(imageCache.keys().next().value);
 try{localStorage.setItem("favicons",JSON.stringify([...imageCache]))}catch{}
 if(pinned)pins();
 if(tile)tiles();
 if(panel==="bookmarks")entries();
}
function rememberCurrent(){
 const src=icons.get(tab.id)?.match(/base64,([A-Za-z0-9+/=]+)"/);
 if(src)rememberIcon(tab.url,src[1]);
}
function siteGlyph(item){
 const name=host(item.url),png=imageCache.get(name);
 if(png)return '<img alt="" src="data:image/png;base64,'+png+'">';
 const preset=defaults.tiles.find(t=>host(t.url).replace(/^www\./,"")===name.replace(/^www\./,""));
 if(preset)return brand(preset.title);
 const color=[...name].reduce((a,c)=>(a*31+c.charCodeAt(0))%360,186);
 return '<b class="mono" style="--h:'+color+'">'+esc((name.replace(/^www\./,"")[0]||"?").toUpperCase())+'</b>';
}
function goPinned(item){
 const same=state.tabs.find(t=>t.url===item.url);
 show("");
 if(same)send("select",same.id);
 else send("newUrl",item.url);
}
function markPins(){
 for(const b of $$("#pins button"))b.classList.toggle("here",p.pins[b.dataset.index]?.url===tab.url);
}
function pins(){
 const slot=$("#pins");slot.replaceChildren();
 p.pins.forEach((item,i)=>{
  const button=document.createElement("button");
  button.dataset.index=i;button.draggable=true;
  button.innerHTML=siteGlyph(item);
  button.title=item.title+"\n"+item.url+"\nПКМ — изменить · Перетащите для сортировки";
  button.setAttribute("aria-label",item.title);
  button.onclick=()=>goPinned(item);
  button.onauxclick=e=>{if(e.button===1)send("newUrl",item.url)};
  button.oncontextmenu=e=>{e.preventDefault();editPin(i)};
  button.ondragstart=e=>{e.dataTransfer.setData("application/x-nexora-site",String(i));e.dataTransfer.effectAllowed="move"};
  button.ondragover=e=>{if(e.dataTransfer.types.includes("application/x-nexora-site")){e.preventDefault();button.classList.add("drop")}};
  button.ondragleave=()=>button.classList.remove("drop");
  button.ondragend=()=>$$(".drop").forEach(n=>n.classList.remove("drop"));
  button.ondrop=e=>{
   e.preventDefault();button.classList.remove("drop");
   const from=e.dataTransfer.getData("application/x-nexora-site");
   if(!/^\d+$/.test(from)||!p.pins[+from]||+from===i)return;
   p.pins.splice(i,0,p.pins.splice(+from,1)[0]);pins();save();
  };
  slot.append(button);
 });
 markPins();
 refreshEdges();
}
function editPin(i){
 editingPin=i;
 if(panel==="pin")renderPin();else show("pin");
 const field=$("#pinUrl");
 field.focus();field.select();
}
function renderPin(){
 const item=p.pins[editingPin]||tab;
 $("h2").textContent=editingPin<0?"Добавить сайт":"Изменить сайт";
 content.innerHTML='<div class="pinPreview"></div><label>Адрес<input id="pinUrl" class="field" placeholder="example.com" maxlength="4096" value="'+esc(item.url||"")+'"></label><label>Название<input id="pinTitle" class="field" placeholder="Название сайта" maxlength="60" value="'+esc((item.title||"").slice(0,60))+'"></label>'+
 '<button data-go="savePin" class="primary">'+(editingPin<0?"Закрепить на панели":"Сохранить")+'</button>'+
 (editingPin<0?'<p class="muted">Перетаскивайте значки для сортировки. Правый клик открывает настройки сайта.</p>':'<button data-go="deletePin" class="secondary warn">Убрать с панели</button>')+
 (p.bookmarks.length&&editingPin<0?'<h3>Из закладок</h3><div class="markGrid">'+p.bookmarks.map((m,i)=>'<button data-pinpick="'+i+'" title="'+esc(m.title)+'">'+siteGlyph(m)+'</button>').join("")+'</div>':"");
 const preview=()=>{
  const url=urlOf($("#pinUrl").value,true);
  $(".pinPreview").innerHTML=(url?siteGlyph({url}):icon("pin"))+'<span class="trim">'+esc(host(url)||"Новый сайт")+'</span>';
 };
 let autoTitle=editingPin<0;
 $("#pinTitle").oninput=()=>autoTitle=false;
 $("#pinUrl").oninput=()=>{if(autoTitle)$("#pinTitle").value="";preview()};
 $("#pinUrl").preview=preview;preview();
}
function appendPin(item,index=-1){
 if(p.pins.some((t,i)=>i!==index&&t.url===item.url)){toast("Сайт уже на панели");return}
 if(index<0&&p.pins.length>=40){toast("На панели уже 40 сайтов");return}
 if(index<0)p.pins.push({...item});else p.pins[index]={...item};
 p.sidebar=true;appearance();rememberCurrent();pins();save();show("");
 $("#pins").children[index<0?p.pins.length-1:index]?.scrollIntoView({block:"nearest"});
}
function savePin(){
 const raw=$("#pinUrl").value.trim();
 const url=urlOf(raw,true);
 if(!url||!host(url)||(/^[a-z][\w+.-]*:\/\//i.test(raw)&&!/^https?:\/\//i.test(raw))){toast("Проверьте адрес сайта");return}
 appendPin({url,title:$("#pinTitle").value.trim().slice(0,60)||host(url)},editingPin);
}
function bookmarkGrid(needle){
 const list=p.bookmarks.map((m,i)=>({m,i})).filter(({m})=>(m.title+" "+m.url).toLowerCase().includes(needle));
 const root=$("#entries");
 root.innerHTML=list.length?'<div class="markGrid">'+list.slice(0,visibleRows).map(({m,i})=>'<button data-entry="'+i+'" title="'+esc(m.title+"\n"+m.url+"\nПКМ — действия")+'" aria-label="'+esc(m.title)+'">'+siteGlyph(m)+'</button>').join("")+'</div>'+
 (list.length>visibleRows?'<button data-more="1" class="secondary">Показать ещё</button>':'')+'<div id="markTools"></div>':
 '<div class="empty">'+icon("star")+'<strong>'+(needle?"Ничего не найдено":"Пока нет закладок")+'</strong><p>'+(needle?"Попробуйте другой запрос":"Добавьте страницу в закладки через Ctrl+D")+'</p></div>';
 for(const b of root.querySelectorAll("button[data-entry]")){
  const i=+b.dataset.entry;
  b.onauxclick=e=>{if(e.button===1)send("newUrl",p.bookmarks[i].url)};
  b.oncontextmenu=e=>{
   e.preventDefault();
   const item=p.bookmarks[i];
   $$(".markGrid button").forEach(x=>x.classList.toggle("active",x===b));
   $("#markTools").innerHTML='<div class="group"><div class="trim">'+esc(item.title)+'</div><button data-open="'+i+'" class="row">'+icon("arrow")+'Открыть в новой вкладке</button><button data-pinmark="'+i+'" class="row">'+icon("pin")+'На боковую панель</button><button data-remove="'+i+'" class="row warn">'+icon("x")+'Убрать из закладок</button></div>';
   $("#markTools").scrollIntoView({block:"nearest"});
  };
 }
}
function allowedHere(){
 const h=host(tab.url);
 return shieldState?.exceptions.find(s=>s===h||h.endsWith("."+s));
}
function updateShield(){
 if(!shieldState)return;
 const b=$("#shield"),on=shieldState.enabled&&!shieldState.error&&!allowedHere();
 const label=shieldState.error?"Фильтр недоступен":on?"Блокировка рекламы включена":"Блокировка рекламы выключена";
 if(b.title!==label){
  b.title=label;b.innerHTML=icon(on?"guard":"unguard");
  b.classList.toggle("on",on);
 }
}
function renderShield(){
 const s=shieldState;if(!s)return;
 const domain=host(tab.url),exception=allowedHere(),on=s.enabled&&!exception&&!s.error;
 const sw=(action,label,checked,disabled=false)=>'<button class="row shieldToggle" data-shield="'+action+'" '+(s.installing||disabled?"disabled":"")+' role="switch" aria-checked="'+checked+'">'+label+'<i></i></button>';
 content.innerHTML='<div class="shieldHero">'+icon(on?"guard":"unguard")+'<strong>'+(s.installing?"Применяем правила…":s.error?"Ошибка фильтра":on?"Защита включена":exception&&s.enabled?"Сайт в исключениях":"Защита выключена")+'</strong><small>Сетевые правила и скрытие баннеров</small></div>'+
 '<div class="group">'+sw("global","Блокировать рекламу",s.enabled)+
 (domain&&s.enabled&&!domain.includes(":")&&!/^[\d.]+$/.test(domain)?sw("site",'<span class="trim">На '+esc(exception||domain)+'</span>',!exception):"")+'</div>'+
 (s.error?'<p class="warn">'+esc(s.error)+'</p><button class="secondary" data-shield="retry">Повторить</button>':"")+
 (domain?'<button class="secondary" data-go="reload">Обновить страницу</button>':"")+
 '<h3>Локальные фильтры</h3><div class="numbers"><div><strong>'+s.listInfo.domains.toLocaleString("ru")+'</strong>доменов</div><div><strong>'+s.listInfo.rules.toLocaleString("ru")+'</strong>сетевых правил</div></div>'+
 '<p class="muted">EasyList и RU AdList · 17.12.2026<br>Часть рекламы внутри видео и публикаций может оставаться.</p>'+
 (s.exceptions.length?'<h3>Исключения</h3><p class="muted">'+s.exceptions.map(esc).join(", ")+'</p><button data-shield="reset" class="secondary">Очистить исключения</button>':"");
}
function refreshMemoryControls(){
 const box=$("#memoryControls");if(!box)return;
 const markup=select("limit","В памяти",{0:"Без выгрузки",2:"2 страницы",4:"4 страницы",8:"8 страниц",12:"12 страниц"})+
 '<p class="muted">'+(!p.sleep?"Сон и выгрузка отключены.":p.limit?"После минуты в фоне старые вкладки сверх лимита могут выгружаться. Через 15 минут выгружаются и остальные неактивные страницы. При возврате сайт загрузится заново.":"Сон сохраняет страницу в памяти.")+'</p>'+
 (tab.url?'<button class="secondary" data-go="keep">'+(tab.keep?"Разрешить сон этой вкладки":"Оставить эту вкладку в памяти")+'</button>':"");
 if(box.markup!==markup){box.innerHTML=markup;box.markup=markup}
}

