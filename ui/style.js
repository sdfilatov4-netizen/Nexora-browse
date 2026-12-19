"use strict";
// Built-in art and accents are paired. A wallpaper override never deletes a personal photo.
const themes=[
 ["Сумерки","dusk","#ffc093","#f48276","#ffb483","#ff705c"],
 ["Чаща","stag","#d2eaff","#71abc9","#bee7ff","#4997ce"],
 ["Лагуна","bay","#c9ff85","#14e2c5","#a6ff00","#00eec9"],
 ["Сакура","blossom","#ffe0e4","#f69fbc","#ffd3df","#f58dae"],
 ["Маяк","coast","#ffe297","#ff826f","#ff3737","#ffb51e"],
 ["Полночь","midnight","#96ceff","#406aff","#65baff","#2956ff"],
 ["Сияние","aurora","#90ffb5","#20d9b4","#00ff91","#4b8aff"]
];
let section="themes", photoUrl="", displayed="", pendingArt=0,artReady=Promise.resolve(),pendingReveal=false;
function loadStyle(options){
 const data={...structuredClone(defaults),...options};
 if(!options || !options.version || options.version<2){
  data.theme=[0,5,2,3,4,1,0][options?.theme]??0;
  data.customColors=options?.theme===6;
  data.scene=options?.gradient||data.customColors?"gradient":wallpaper?"photo":"auto";
  delete data.gradient;
 }
 if((options?.version||0)<3 && data.font==="system")data.font="manrope";
 if((options?.version||0)<4)data.labels=false;
 delete data.tabNames;
 data.version=6;
 if(!options?.tileForm)data.tileForm=({circle:"pill",square:"square"})[data.shape]||(data.game?"cut":"soft");
 const paired=themes.findIndex(t=>t[1]===data.scene);
 if(data.linkPalette&&paired>=0&&!data.customColors){data.theme=paired;data.scene="auto"}
 if(!themes[data.theme])data.theme=0;
 if(!wallpaper&&data.scene==="photo")data.scene="auto";
 return data;
}
function chooseArt(key){
 const url=key==="photo"?photoUrl:key==="gradient"?"":key+".jpg";
 if(displayed===url)return;
 const token=++pendingArt;
 displayed=url;
 const layer=$("#wall");
 if(!url){layer.replaceChildren();return}
 const image=new Image();
 image.alt="";
 image.decoding="async";
 image.src=url;
 artReady=image.decode().then(()=>{
  if(token!==pendingArt)return;
  layer.replaceChildren(image);
  if(document.body.classList.contains("mounted")&&animateUI())
   image.animate([{opacity:.78},{opacity:1}],{duration:210,easing:"ease-out"});
 }).catch(()=>{if(token===pendingArt){displayed="";toast("Не удалось загрузить обои")}});
}
function pairColors(t){
 return p.game?[t[4],t[5]]:[t[2],t[3]];
}
function appearance(){
 const t=themes[p.theme], [a,b]=p.customColors?[p.a,p.b]:pairColors(t);
 const style=document.documentElement.style,body=document.body;
 const scene=p.scene==="auto"?t[1]:p.scene;
 const values={a,b,dimness:p.dim/100,glass:p.opacity/100,glow:p.eco?0:p.glow/100,
  size:p.tileSize+"px",round:({soft:"28%",square:"9%",circle:"50%"})[p.shape],
  letter:({manrope:"Manrope",system:'"Segoe UI Variable","Segoe UI"',tech:"Bahnschrift",classic:"Georgia"})[p.font]};
 for(const [key,value] of Object.entries(values)){
  if(style.getPropertyValue("--"+key)!==String(value))style.setProperty("--"+key,value);
 }
 for(const [k,v] of Object.entries({compact:p.compact,norail:!p.sidebar,gradient:scene==="gradient",still:!p.motion||p.eco,game:p.game,eco:p.eco,plain:!p.labels}))
  body.classList.toggle(k,v);
 body.dataset.align=p.align;
 body.dataset.shape=p.shape;
 body.dataset.font=p.font;
 if(body.classList.contains("mounted")&&$("#rail").inert===p.sidebar)slideLayout();
 body.dataset.theme=p.customColors?"custom":t[1];
 $("#rail").inert=!p.sidebar;
 layout();
 $("#clock").hidden=!p.clock;
 updateClockStyle();
 $("h1").hidden=!p.logo;
 $("#shortcuts").hidden=!p.links;
 if($("#engine").current!==p.engine){
  $("#engine").current=p.engine;
  $("#engine").innerHTML=brand(p.engine)+icon("down");
 }
 chooseArt(scene);
 const btn=$('[data-go="game"]');
 btn.setAttribute("aria-pressed",p.game);
 btn.title=(p.game?"Включить обычный режим":"Включить Game")+" · Ctrl+Shift+G";
 applyDesign();
}
const slider=(key,label,min,max)=>'<label class="row range">'+label+'<input type="range" min="'+min+'" max="'+max+'" data-key="'+key+'" value="'+p[key]+'"><output>'+p[key]+'</output></label>';
const pick=(data,key,name,on)=>'<button data-'+data+'="'+key+'" aria-pressed="'+on+'">'+name+'</button>';
function catalog(asThemes){
 const list=themes.map((t,i)=>{
  const [name,file]=t, [a,b]=pairColors(t);
  const chosen=asThemes?i===p.theme&&!p.customColors:file===p.scene||p.scene==="auto"&&i===p.theme;
  return pick(asThemes?"theme":"scene",asThemes?i:file,
   '<img src="'+file+'-sm.jpg" alt="" decoding="async"><span>'+name+(asThemes?'<i style="background:linear-gradient(110deg,'+a+','+b+')"></i>':'')+'</span><b>'+icon("check")+'</b>',chosen);
 }).join("");
 const last=asThemes?pick("style","custom",'<div class="sample" style="background:linear-gradient(125deg,'+p.a+','+p.b+')">'+icon("tune")+'</div><span>Свои цвета</span><b>'+icon("check")+'</b>',p.customColors):
  pick("scene","gradient",'<div class="sample"></div><span>Градиент</span><b>'+icon("check")+'</b>',p.scene==="gradient");
 return '<div class="catalog">'+list+last+'</div>';
}
function renderStyle(){
 let html='<div class="switcher">'+pick("mode","normal",logo+"Обычный",!p.game)+pick("mode","game",icon("game")+"Game",p.game)+'</div>'+
 '<div class="sections">'+[["themes","Темы"],["walls","Обои"],["edges","Контур"],["clock","Виджеты"],["details","Детали"]].map(([key,title])=>pick("section",key,title,section===key)).join("")+'</div>';
 if(section==="themes"){
  html+=catalog(true)+'<div class="row colors">Свой градиент<input aria-label="Начало градиента" type="color" data-key="a" value="'+p.a+'"><input aria-label="Конец градиента" type="color" data-key="b" value="'+p.b+'"></div>'+
   (p.game?slider("glow","Свечение",0,100):"");
 }else if(section==="walls"){
  html+=toggle("linkPalette","Менять палитру вместе с обоями")+slider("dim","Затемнение",0,85)+'<div class="wallbar">'+pick("scene","auto","Из темы",p.scene==="auto")+
   (wallpaper?pick("scene","photo","Моё фото",p.scene==="photo"):"")+'<button data-go="pickWallpaper">'+icon("plus")+'С диска</button></div>'+
   catalog(false)+(wallpaper?'<button class="secondary" data-go="resetWallpaper">Убрать копию моих обоев</button>':"");
 }else if(section==="edges"){
  html+=outlinePanel();
 }else if(section==="clock"){
  html+=clockPanel();
 }else{
  html+=shapePanel()+toggle("welcome","Приветствие при запуске")+'<button class="secondary" data-style="welcome">Посмотреть приветствие</button>'+
   slider("opacity","Плотность фона",35,95)+slider("tileSize","Размер плиток",42,70)+
   select("font","Шрифт названия",{manrope:"Manrope",system:"Системный",tech:"Bahnschrift",classic:"Georgia"})+
   select("align","Блок поиска",{up:"Выше",center:"По центру",down:"Ниже"})+
   toggle("logo","Логотип и название")+toggle("links","Быстрые ссылки")+toggle("labels","Подписи плиток")+
   menu("clockStyle","history","Настроить виджеты")+toggle("compact","Компактные панели")+
   toggle("sidebar","Боковая панель")+toggle("motion","Анимации")+toggle("eco","Лёгкий интерфейс")+
   '<button class="secondary" data-style="reset">Сбросить оформление</button>';
 }
 if(p.eco)html+='<p class="muted">Включён лёгкий интерфейс. Анимации, размытие и свечение отключены.</p>';
 content.innerHTML=html;
 if(section==="clock"&&p.widget==="focus")clock();
 if(section==="edges")decorate($("#edgePreview"),"preview");
}
function switchMode(value){
 p.game=value;appearance();save();
 if(panel==="theme")renderStyle();
 if(panel==="menu")renderMenu();
}
function styleClick(d){
 if(d.style==="welcome"){send("welcome");return true}
 if(designClick(d))return true;
 if(widgetClick(d))return true;
 if(d.mode){switchMode(d.mode==="game");return true}
 if(d.section){section=d.section;content.scrollTop=0;renderStyle();return true}
 if(d.theme!=null){p.theme=+d.theme;p.customColors=false;p.scene="auto"}
 else if(d.scene){
  const index=themes.findIndex(t=>t[1]===d.scene);
  if(p.linkPalette&&index>=0){p.theme=index;p.customColors=false;p.scene="auto"}
  else p.scene=d.scene;
 }
 else if(d.style==="custom")p.customColors=true;
 else if(d.style==="reset"){
  p.outlines={};p.tabForm=p.buttonForm="cut";p.welcome=true;
  delete p.dayTabs;delete p.dayButtons;
  for(const key of ["linkPalette","tileForm","widget","clockSkin","clockAnim","focusMinutes","zone"])p[key]=defaults[key];
  for(const key of ["theme","a","b","customColors","scene","game","dim","clock","links","sidebar","compact","motion","tileSize","labels","logo","opacity","glow","align","shape","font","hour12","eco"])p[key]=defaults[key];
  for(const key of ["clockType","clockSize","clockAlpha","clockDate","seconds"])p[key]=defaults[key];
  section="themes";content.scrollTop=0;
 }else return false;
 appearance();save();renderStyle();return true;
}
new ResizeObserver(fitTabs).observe($("#strip"));
new ResizeObserver(layout).observe($("header"));
const sizes=new ResizeObserver(layout);
sizes.observe($("#rail"));sizes.observe($("#panel"));
send("ready");
