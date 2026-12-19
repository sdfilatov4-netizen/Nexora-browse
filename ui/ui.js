"use strict";
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const send=(cmd,arg)=>chrome.webview.postMessage({cmd,arg});
const paths={
 game:"M9 6H15C19 5 20 7 21 12L22 17C22 20 19 20 17 18L15 16H9L7 18C5 20 2 20 2 17L3 12C4 7 5 5 9 6ZM6 11H10M8 9V13M15 12H15.2M18 10H18.2",
 check:"M4 13L9 18 20 6",
 home:"M3 10 12 3 21 10V20Q21 21 20 21H15V14H9V21H4Q3 21 3 20Z",
 bookmark:"M5 5Q5 3 7 3H17Q19 3 19 5V21L12 16 5 21Z",
 history:"M3 4V10H9M3.3 10A9 9 0 1 1 4 16 M12 7V12L15 14",
 download:"M12 3V15M7 10L12 15 17 10M4 15V19Q4 21 6 21H18Q20 21 20 19V15",
 palette:"M14 21A9.2 9.2 0 1 1 21 12Q20.5 15 17 15H15C11 15 18 21 14 21ZM7 11h.5M10 7h.5M15 7.5h.5M17 11h.5",
 settings:"M10 2H14L15 4.5 17 5.6 19.5 5.3 21.6 8.8 20 11V13L21.6 15.2 19.5 18.7 17 18.4 15 19.5 14 22H10L9 19.5 7 18.4 4.5 18.7 2.4 15.2 4 13V11L2.4 8.8 4.5 5.3 7 5.6 9 4.5Z M15.5 12A3.5 3.5 0 1 1 8.5 12 3.5 3.5 0 1 1 15.5 12",
 plus:"M12 5V19M5 12H19",min:"M4 12H20",max:"M4 4H20V20H4Z",x:"M5 5 19 19M5 19 19 5",
 back:"M20 12H4M11 5 4 12 11 19",forward:"M4 12H20M13 5 20 12 13 19",
 refresh:"M20 4V10H14M20 10A8.3 8.3 0 1 0 20 15",
 star:"M12 2L15.1 8.5 22 9.4 17 14.4 18.2 21.4 12 18 5.8 21.4 7 14.4 2 9.4 8.9 8.5Z",
 sidebar:"M3 6Q3 4 5 4H19Q21 4 21 6V18Q21 20 19 20H5Q3 20 3 18ZM9 4V20",
 menu:"M3 6H21M3 12H21M3 18H21",search:"M17.5 10.5A7 7 0 1 1 3.5 10.5 7 7 0 1 1 17.5 10.5M16 16L21 21",
 tune:"M3 7H7M12 7H21M3 17H12M17 17H21M12 7A2.5 2.5 0 1 1 7 7 2.5 2.5 0 1 1 12 7M17 17A2.5 2.5 0 1 1 12 17 2.5 2.5 0 1 1 17 17",
 globe:"M21 12A9 9 0 1 1 3 12 9 9 0 1 1 21 12M3 12H21M12 3Q4 12 12 21Q20 12 12 3",
 lock:"M5 10H19V21H5ZM8 10V7A4 4 0 1 1 16 7V10",
 down:"M6 9 12 15 18 9", sleep:"M5 10H12L5 19H12M14 4H20L14 12H20",
 audio:"M3 9H7L12 4V20L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18",
 mute:"M3 9H7L12 4V20L7 15H3ZM16 9L22 15M22 9L16 15",
 full:"M3 9V3H9M15 3H21V9M3 15V21H9M15 21H21V15",
 edit:"M4 16 16 4 20 8 8 20 3 21Z"
};
const icon=k=>'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>';
const logo='<svg><use href="#nexora-mark"/></svg>';
$$('[data-icon]').forEach(el=>el.innerHTML=icon(el.dataset.icon));
const art={
 Google:'<path fill="#4285f4" d="M22.6 12.2q0-1.1-.2-2.2H12v4.3h6a5.2 5.2 0 0 1-2.2 3.3v2.8h3.6q3.2-3 3.2-8.2"/> <path fill="#34a853" d="M12 23q4.4 0 7.4-2.6l-3.6-2.8a6.6 6.6 0 0 1-10-3.5H2.2V17Q5 23 12 23"/> <path fill="#fbbc05" d="M5.8 14.1a7 7 0 0 1 0-4.2V7H2.2a11 11 0 0 0 0 10Z"/><path fill="#ea4335" d="M2.2 7 5.8 9.9A6.5 6.5 0 0 1 16.6 7l3.2-3.1A11 11 0 0 0 2.2 7"/>',
 Яндекс:'<circle cx="12" cy="12" r="12" fill="#fc4026"/><text x="12" y="18" font-size="17" font-weight="600" fill="white" text-anchor="middle">Я</text>',
 DuckDuckGo:'<circle cx="12" cy="12" r="12" fill="#ea673f"/><text x="12" y="18" font-size="17" font-weight="bold" fill="white" text-anchor="middle">D</text>',
 YouTube:'<rect x=".3" y="4" width="23.4" height="16" rx="5" fill="#ff0033"/><path d="M10 8.5V15.5L16 12Z" fill="white"/>',
 Telegram:'<circle cx="12" cy="12" r="12" fill="#29a9eb"/><path d="M5 11.6 18 6.6Q19 6.2 18.8 7.4L16.8 17.3Q16.6 18.5 15.4 17.8L10.8 14.5Q10.1 14 10.9 13.3L15.5 9.1Q15.8 8.7 15.3 9L8.7 13.3 5.1 12.3Q4.2 12 5 11.6" fill="white"/>',
 VK:'<rect width="24" height="24" rx="7" fill="#087ffc"/><path fill="white" d="M3 7h3c.3 4 2.2 6 4 6.5V7h2.9v3.8c1.9-.2 3.5-2 4-3.8H20c-.4 2.3-2.3 4.1-3.7 4.9 1.4.6 3.6 2.2 4.4 5.1h-3.3c-.6-1.8-2.3-3.2-4.5-3.4V17C6.5 17.5 3.3 13.2 3 7"/>',
 GitHub:'<path fill="white" d="M12 .7a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.2.8-.6v-2.1c-3.2.7-3.9-1.3-3.9-1.3-.5-1.3-1.3-1.7-1.3-1.7-1.1-.7.1-.7.1-.7 1.1.1 1.8 1.2 1.8 1.2 1 1.8 2.7 1.3 3.3 1 .1-.7.4-1.2.7-1.5-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.7.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v2.9c0 .4.2.7.8.6A11.5 11.5 0 0 0 12 .7"/>'
};
const brand=name=>'<svg viewBox="0 0 24 24">'+art[name]+'</svg>';
const engines={Google:"https://www.google.com/search?q=",Яндекс:"https://yandex.ru/search/?text=",DuckDuckGo:"https://duckduckgo.com/?q="};
const defaults={
 version:6,theme:0,a:"#ff4678",b:"#9a6aff",customColors:false,scene:"auto",game:false,dim:9,engine:"Google",clock:true,links:true,sidebar:true,compact:false,motion:true,
 pins:[],limit:4,welcome:true,tabForm:"cut",buttonForm:"cut",outlines:{},linkPalette:true,
 widget:"time",clockSkin:"theme",clockAnim:"rise",focusMinutes:25,note:"",zone:"Europe/Moscow",tileForm:"soft",
 clockType:"glass",clockSize:100,clockAlpha:52,clockDate:true,seconds:false,
 tileSize:56,labels:false,logo:true,opacity:60,glow:55,align:"center",shape:"soft",font:"manrope",hour12:false,eco:false,
 remember:true,restore:false,sleep:5,bookmarks:[],
 tiles:[["YouTube","https://www.youtube.com/"],["VK","https://vk.com/"],["Telegram","https://web.telegram.org/"],["GitHub","https://github.com/"],["Яндекс","https://ya.ru/"]].map(([title,url])=>({title,url}))
};
let p=structuredClone(defaults), state={}, tab={}, visits=[], panel="", timer, dragId, prevId, editing=-1, wallpaper=false;
const icons=new Map();
const address=$("#address"),search=$("#search"),content=$("#content");
function esc(x){return String(x).replaceAll("&","&amp;").replaceAll('"',"&quot;").replaceAll("<","&lt;").replaceAll(">","&gt;")}
const host=url=>{try{return new URL(url).hostname}catch{return ""}};
function urlOf(s,only=false){
 s=s.trim();
 if(!s)return "";
 if(!/\s/.test(s)&&(/^(https?:\/\/|localhost\b|\[::1\])/i.test(s)||s.split('/')[0].includes('.')||only)){
  try{
   const url=new URL(/^https?:\/\//i.test(s)?s:(/^(localhost|127\.|\[::1\])/i.test(s)?"http://":"https://")+s);
   if(!url.username&&!url.password&&url.hostname)return url.href;
  }catch{}
 }
 return only?"":engines[p.engine]+encodeURIComponent(s);
}
function toast(text){
 const t=$("#toast");t.textContent=text;t.classList.add("show");
 clearTimeout(timer);timer=setTimeout(()=>t.classList.remove("show"),2200);
}
let lastLayout="",layoutFrame,layoutUntil=0;
function slideLayout(){
 if(animateUI())layoutUntil=performance.now()+285;
 layout();
}
function layout(){
 if(layoutFrame)return;
 layoutFrame=requestAnimationFrame(()=>{
  layoutFrame=0;
  const drawer=$("#panel").getBoundingClientRect();
  const dims=[Math.round($("header").getBoundingClientRect().left),$("header").offsetHeight,
   drawer.width?Math.max(0,Math.round(innerWidth-drawer.left)):0];
  if(String(dims)!==lastLayout){lastLayout=String(dims);send("layout",dims)}
  if(tab.url&&performance.now()<layoutUntil)layout();
 });
}
function save(){send("options",p)}
function tiles(){
 const list=$("#shortcuts");list.replaceChildren();
 [...p.tiles,null].forEach((item,i)=>{
  let b=document.createElement("button");b.className="tile";b.style.setProperty("--i",i);
  const title=item?.title||"Добавить";
  b.title=item?item.url+" · Правая кнопка — изменить · Перетащите для сортировки":title;
  if(item){
   b.draggable=true;
   b.ondragstart=e=>e.dataTransfer.setData("application/x-nexora-tile",String(i));
   b.ondragover=e=>{if(e.dataTransfer.types.includes("application/x-nexora-tile"))e.preventDefault()};
   b.ondrop=e=>{
    const source=e.dataTransfer.getData("application/x-nexora-tile");
    if(!/^\d+$/.test(source)||!p.tiles[+source]||+source===i)return;
    e.preventDefault();
    p.tiles.splice(i,0,p.tiles.splice(+source,1)[0]);tiles();save();
   };
  }
  b.innerHTML="<i>"+(!item?icon("plus"):siteGlyph(item))+'</i><span class="trim">'+esc(title)+'</span>';
  b.setAttribute("aria-label",title);
  b.onclick=()=>item?openUrl(item.url):editTile(-1);
  b.oncontextmenu=e=>{e.preventDefault();editTile(item?i:-1)};
  b.onauxclick=e=>{if(item&&e.button===1)send("newUrl",item.url)};
  list.append(b);
 });
 refreshEdges();
}
function openUrl(url){
 if(!url)return;
 show("");$("#engines").hidden=true;search.value="";address.blur();send("open",url);
}
$("#searchForm").onsubmit=e=>{e.preventDefault();openUrl(urlOf(search.value))};
$("#addressForm").onsubmit=e=>{e.preventDefault();openUrl(urlOf(address.value))};
address.onfocus=()=>address.select();
address.onblur=()=>address.value=tab.url||"";
$("#engine").onclick=()=>$("#engines").hidden=!$("#engines").hidden;
Object.keys(engines).forEach(name=>{
 const b=document.createElement("button");
 b.innerHTML=brand(name)+name;
 b.onclick=()=>{p.engine=name;save();appearance();$("#engines").hidden=true;search.focus()};
 b.type="button";$("#engines").append(b);
});
document.addEventListener("pointerdown",e=>{
 if(!e.target.closest("#engine,#engines"))$("#engines").hidden=true;
 if(panel&&e.target.closest("main")&&!e.target.closest("#themeBtn"))show("");
});

function activeButtons(){
 $$("nav [data-go],#tools [data-go]").forEach(b=>b.classList.toggle("active",b.dataset.go===(panel||(!tab.url?"home":""))));
 const star=$('[data-go="bookmark"]');
 star.disabled=!tab.url;
 const saved=p.bookmarks.some(x=>x.url===tab.url);
 star.classList.toggle("saved",saved);
 star.title=(saved?"Удалить из закладок":"Добавить в закладки")+" · Ctrl+D";
 updateShield();
}
function redraw(){
 tab=state.tabs.find(t=>t.id===state.id);
 const list=$("#tabs");
 const ids=new Set(state.tabs.map(t=>t.id));
 for(const b of [...list.children])if(!ids.has(+b.dataset.id))b.remove();
 for(const [i,t] of state.tabs.entries()){
  let b=$("#tab"+t.id);
  if(!b){
   b=document.createElement("div");b.id="tab"+t.id;b.dataset.id=t.id;b.className="tab new";b.draggable=true;
   b.onanimationend=()=>b.classList.remove("new");
   b.ondragstart=e=>{dragId=t.id;e.dataTransfer.setData("text/plain",String(t.id))};
   b.ondragend=()=>dragId=null;
   b.ondragover=e=>e.preventDefault();
   b.ondrop=e=>{e.preventDefault();if(dragId)send("move",[dragId,t.id])};
   b.onauxclick=e=>{if(e.button===1)send("close",t.id)};
   b.ondblclick=e=>{if(e.button===0&&!e.target.closest("button")){e.preventDefault();send("close",t.id)}};
   b.setAttribute("role","tab");b.tabIndex=0;
   b.onkeydown=e=>{if(e.target===b&&e.key==="Enter")send("select",t.id)};
   b.onclick=e=>{
    if(e.target.closest("button"))send(e.target.closest("button").dataset.act,t.id);
    else if(e.detail<2){show("");if(t.id!==state.id)send("select",t.id)}
   };
  }
  if(b!==list.children[i])list.insertBefore(b,list.children[i]||null);
  const title=t.title||host(t.url)||"Новая вкладка";
  b.classList.toggle("selected",t.id===state.id);
  b.setAttribute("aria-selected",t.id===state.id);
  b.classList.toggle("dormant",t.parked||t.asleep);
  const cached=b.snapshot;
  if(cached && cached.title===t.title && cached.url===t.url && cached.asleep===t.asleep && cached.parked===t.parked && cached.keep===t.keep &&
     cached.muted===t.muted && cached.audio===t.audio && cached.busy===t.busy && b.favicon===icons.get(t.id))continue;
  b.snapshot=t;b.favicon=icons.get(t.id);
  const hint=title+(t.parked?" · Выгружена":t.asleep?" · Спит":t.keep?" · Оставлена в памяти":"")+"\nДвойной щелчок — закрыть";
  b.setAttribute("aria-label",title);
  if(b.title!==hint)b.title=hint;
  const glyph=t.busy?'<i class="spin">'+icon("refresh")+'</i>':t.url?(icons.get(t.id)||siteGlyph(t)):logo;
  const audio=t.audio||t.muted?'<button data-act="mute" title="Звук вкладки">'+icon(t.muted?"mute":"audio")+'</button>':"";
  const html=glyph+'<span>'+esc(title)+'</span>'+audio;
  if(b.markup!==html){b.innerHTML=html;b.markup=html}
 }
 if(prevId!==tab.id){
  if(panel)show("");
  if(!tab.url)clock(true);
  if(state.tabs.length>3)requestAnimationFrame(()=>{
   const current=$("#tab"+tab.id);
   if(current && list.scrollWidth>list.clientWidth)current.scrollIntoView({block:"nearest",inline:"nearest"});
  });
  address.blur();search.value="";prevId=tab.id;
 }
 for(const id of icons.keys())if(!ids.has(id))icons.delete(id);
 if(document.activeElement!==address&&address.value!==tab.url)address.value=tab.url;
 const statusIcon=tab.url?(tab.url.startsWith("https:")?"lock":"globe"):"search";
 if($("#status").glyph!==statusIcon){$("#status").innerHTML=icon(statusIcon);$("#status").glyph=statusIcon}
 $("#status").title=tab.url?host(tab.url):"Поиск";
 if(tab.url&&!(panel==="theme"&&section==="clock"&&p.widget==="focus"))clearTimeout(clockJob);
 document.body.classList.toggle("web",!!tab.url);
 document.body.classList.toggle("busy",tab.busy);
 for(const dir of ["back","forward"])$('[data-go="'+dir+'"]').disabled=!state[dir];
 let reload=$('[data-go="reload"]');reload.disabled=!tab.url;
 if(reload.busy!==tab.busy){reload.innerHTML=icon(tab.busy?"x":"refresh");reload.title=tab.busy?"Остановить":"Обновить · Ctrl+R";reload.busy=tab.busy}
 if(state.focusNew&&!tab.url){search.focus();state.focusNew=false}
 activeButtons();
 markPins();
 fitTabs();
 refreshEdges(true);
 if(panel==="settings")refreshMemoryControls();
 if(panel==="menu")render();
}
$("#tabs").onwheel=e=>$("#tabs").scrollLeft+=e.deltaY;
function bookmark(){
 if(!tab.url)return;
 const i=p.bookmarks.findIndex(x=>x.url===tab.url);
 if(i<0)p.bookmarks.unshift({url:tab.url,title:tab.title||host(tab.url)});
 else p.bookmarks.splice(i,1);
 rememberCurrent();save();activeButtons();toast(i<0?"Добавлено в закладки":"Закладка удалена");
 if(panel==="bookmarks")render();
}
const titles={theme:"Оформление",settings:"Настройки",menu:"Меню",history:"История",downloads:"Загрузки",bookmarks:"Закладки",edit:"Быстрая ссылка",clear:"Удалить данные?",about:"О NEXORA"};
const toggle=(key,name)=>'<label class="row">'+name+'<input type="checkbox" data-key="'+key+'" '+(p[key]?'checked':'')+'></label>';
const select=(key,name,values)=>'<label class="row">'+name+'<select data-key="'+key+'">'+Object.entries(values).map(([v,n])=>'<option value="'+v+'" '+(v==p[key]?'selected':'')+'>'+n+'</option>').join("")+'</select></label>';
const menu=(key,glyph,name,hint="")=>'<button class="row menuitem" data-go="'+key+'">'+icon(glyph)+name+'<small>'+hint+'</small></button>';
function show(name){
 if(panel===name)return;
 panel=name;movePanel(name);
 if(name){render();content.scrollTop=0}
 activeButtons();layout();
}
function editTile(index){
 editing=index;show("edit");$("#tileName").focus();
}
function render(){
 $("h2").textContent=titles[panel];
 switch(panel){
 case "pin":renderPin();break;
 case "shield":renderShield();break;
 case "menu":
  renderMenu();
  break;
 case "theme":
  renderStyle();
  break;
 case "settings":
  content.innerHTML='<h3>Основные</h3>'+select("engine","Поисковик",Object.fromEntries(Object.keys(engines).map(n=>[n,n])))+
   toggle("restore","Открывать прошлые вкладки")+toggle("welcome","Приветствие при запуске")+menu("theme","palette","Оформление")+menu("addPin","plus","Сайт на боковую панель")+menu("shield","guard","Блокировка рекламы")+
   '<h3>Производительность</h3>'+toggle("eco","Лёгкий интерфейс")+'<div class="muted">Убирает размытие, свечение и анимации. Сохранённые настройки остаются на месте.</div>'+select("sleep","Сон вкладок",{0:"Никогда",1:"Через 1 мин",5:"Через 5 мин",15:"Через 15 мин",30:"Через 30 мин"})+
   '<div id="memoryControls"></div>'+toggle("motion","Анимации")+
   '<h3>Данные на этом ПК</h3>'+toggle("remember","Запоминать историю NEXORA")+
   '<button class="secondary" data-go="clear">Очистить данные сайтов</button><h3>Быстрые ссылки</h3>'+
   p.tiles.map((t,i)=>'<button class="row" data-edit="'+i+'">'+icon("edit")+'<span class="trim">'+esc(t.title)+'</span></button>').join("")+
   '<button class="secondary" data-edit="-1">Добавить ссылку</button>'+menu("about","globe","Версия и лицензии");
  refreshMemoryControls();
  break;
 case "edit":{
  const item=p.tiles[editing]||{title:"",url:""};
  content.innerHTML='<label>Название<input class="field" id="tileName" maxlength="32" value="'+esc(item.title)+'"></label><label>Адрес<input class="field" id="tileUrl" placeholder="example.com" value="'+esc(item.url)+'"></label><button class="primary" data-go="saveTile">Сохранить</button>'+(editing>=0?'<button class="secondary warn" data-go="deleteTile">Удалить ссылку</button>':"");break;
 }
 case "about":
  content.replaceChildren();send("about");break;
 case "clear":
  content.innerHTML='<p>Будут удалены история, кэш, файлы cookie и локальные данные сайтов. Потребуется снова войти в аккаунты. Закладки сохранятся.</p><button class="secondary warn" data-go="clearData">Удалить данные</button><button class="secondary" data-go="settings">Отмена</button>';break;
 case "history":case "bookmarks":case "downloads":renderLibrary();break;
 }
}
content.oninput=e=>{
 if(e.target.dataset.edge){editOutline(e.target);return}
 const el=e.target,k=el.dataset.key;if(!k)return;
 p[k]=el.type==="checkbox"?el.checked:(el.type==="range"||k==="sleep"||k==="limit")?+el.value:el.value;
 if(k==="limit"||k==="sleep")refreshMemoryControls();
 if(k==="linkPalette"&&p.linkPalette){
  const index=themes.findIndex(t=>t[1]===p.scene);
  if(index>=0){p.theme=index;p.customColors=false;p.scene="auto"}
 }
 if(k==="linkPalette")renderStyle();
 if(k==="note"){updateClockStyle();save();return}
 if(el.type==="color"&&(k==="a"||k==="b"))p.customColors=true;
 if(el.type==="range")el.nextElementSibling.textContent=el.value;
 if(el.type==="range"&&["glow","dim","opacity","tileSize"].includes(k)){
  const name={glow:"glow",dim:"dimness",opacity:"glass",tileSize:"size"}[k];
  document.documentElement.style.setProperty("--"+name,k==="tileSize"?p[k]+"px":p.eco&&k==="glow"?0:p[k]/100);
 }else if(["seconds","hour12","clockDate","clockAnim","zone","clockAlpha","clockSize","focusMinutes"].includes(k)){
  updateClockStyle();
 }else appearance();
 if(el.type!=="range"&&el.type!=="color")save();
};
content.onchange=e=>{if(["range","color"].includes(e.target.type))save();if(e.target.type==="color"&&!e.target.dataset.edge)render()};
function action(cmd){
 if(!cmd)return;
 if(Object.hasOwn(titles,cmd)){show(panel===cmd?"":cmd);return}
 switch(cmd){
 case "addPin":editPin(-1);return;
 case "savePin":savePin();return;
 case "deletePin":p.pins.splice(editingPin,1);pins();save();show("");return;
 case "keep":send("keep");return;
 case "clockStyle":section="clock";if(panel==="theme"){renderStyle();content.scrollTop=0}else show("theme");return;
 case "game":switchMode(!p.game);return;
 case "pickWallpaper":case "resetWallpaper":send(cmd);return;
 case "sidebar":p.sidebar=!p.sidebar;appearance();save();return;
 case "bookmark":bookmark();return;
 case "home":show("");if(tab.url)send("new");else search.focus();return;
 case "saveTile":{
  const title=$("#tileName").value.trim(),url=urlOf($("#tileUrl").value,true);
  if(!title||!url){toast("Проверьте название и адрес");return}
  if(editing<0){
   if(p.tiles.length>=11){toast("На странице помещается 11 ссылок");return}
   p.tiles.push({title,url});
  }else p.tiles[editing]={title,url};
  p.links=true;save();tiles();appearance();show("");return;
 }
 case "deleteTile":p.tiles.splice(editing,1);tiles();save();show("");return;
 case "clearHistory":{
  const btn=$('[data-go="clearHistory"]');
  if(!btn.dataset.confirm){btn.dataset.confirm=1;btn.textContent="Подтвердить очистку истории";return}
  send(cmd);return;
 }
 }
 if(!["min","max","quit"].includes(cmd))show("");
 send(cmd);
}
document.onclick=e=>{
 const b=e.target.closest("button");if(!b)return;
 const d=b.dataset;
 if(d.shield){send("shield",d.shield);return}
 if(d.pinmark!=null){const item=p.bookmarks[+d.pinmark];if(item)appendPin(item);return}
 if(d.pinpick!=null){const item=p.bookmarks[+d.pinpick];$("#pinTitle").value=item.title;$("#pinUrl").value=item.url;$("#pinUrl").preview();return}
 if(libraryClick(b))return;
 if(styleClick(d))return;
 if(d.entry!=null){openUrl((panel==="history"?visits:p.bookmarks)[d.entry].url);return}
 if(d.remove!=null){p.bookmarks.splice(+d.remove,1);save();activeButtons();entries();return}
 if(d.edit!=null){editTile(+d.edit);return}
 if(d.zoom!=null){send("zoom",+d.zoom?Math.round((state.zoom+.1*d.zoom)*100)/100:1);return}
 action(d.go);
};
$("#panelClose").onclick=()=>show("");
document.onkeydown=e=>{
 if((e.key==="F5"||e.ctrlKey&&e.code==="KeyR")&&tab.url){e.preventDefault();send("reload")}
 if(e.key==="Escape"){
  $("#engines").hidden=true;show("");address.blur();search.blur();send("focus");
 }
 if(e.key==="Enter"&&panel==="edit"&&e.target.tagName==="INPUT")action("saveTile");
 if(e.key==="Enter"&&panel==="pin"&&e.target.tagName==="INPUT")action("savePin");
};
chrome.webview.addEventListener("message",({data:m})=>{
 if(m.about&&panel==="about"){
  content.innerHTML='<h3>NEXORA '+esc(m.about)+'</h3><p class="muted">Windows x64 · WebView2 '+esc(m.runtime)+'</p>'+
   '<h3>Лицензии компонентов</h3>'+Object.entries(m.notices).map(([name,value])=>
    '<details class="notice"><summary>'+esc(name)+'</summary><pre>'+esc(value)+'</pre></details>').join("")+
   '<button class="secondary" data-go="settings">Вернуться в настройки</button>';
 }
 if("maximized" in m)windowState(m.maximized);
 if(m.transfers)receiveDownloads(m.transfers);
 if(m.shield){shieldState=m.shield;updateShield();if(panel==="shield")renderShield()}
 if("wallpaper" in m){
  wallpaper=m.wallpaper;
  photoUrl=wallpaper?"wallpaper?"+Date.now():"";
  if(!m.init){
   p.scene=wallpaper?"photo":"auto";save();appearance();
   if(panel==="theme")render();
  }
 }
 if(m.favicon){
  if(m.image)rememberIcon(m.source,m.image);
  if(m.image)icons.set(m.favicon,'<img width="16" height="16" alt="" src="data:image/png;base64,'+m.image+'">');
  else icons.delete(m.favicon);
  redraw();
 }
 if("full" in m)document.body.classList.toggle("full",m.full);
 if(m.init){
  p=loadStyle(m.options);appearance();tiles();pins();
  pendingReveal=true;
 }
 if(m.history){visits=m.history;if(panel==="history")entries()}
 if(m.visit){visits=[m.visit,...visits.filter(v=>v.url!==m.visit.url)].slice(0,400);if(panel==="history")entries()}
 if(m.tabs){
  state=m;redraw();
  if(pendingReveal){
   pendingReveal=false;
   Promise.race([artReady,new Promise(resolve=>setTimeout(resolve,1300))]).then(()=>{
    requestAnimationFrame(()=>requestAnimationFrame(()=>{document.body.classList.add("mounted");send("painted")}));
   });
  }
  if(m.measure)send("marked",Number($(".tab.selected").dataset.id));
 }
 if(m.toast)toast(m.toast);
 if(m.action==="address"){address.focus();address.select()}
 else if(m.action==="type")search.focus();
 else if(m.action==="home"){show("");search.value=""}
 else if(m.action)action(m.action);
});
window.onresize=layout;

