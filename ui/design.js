"use strict";

// Use the space the strip can offer, independent of the current width of the tabs.
let fitKey="";
function fitTabs(){
 const strip=$("#strip"),list=$("#tabs"),count=list.childElementCount;
 const key=strip.clientWidth+"/"+count;
 if(key===fitKey||!count||!strip.clientWidth)return;
 fitKey=key;
 const width=el=>{
  const style=getComputedStyle(el);
  return el.offsetWidth+parseFloat(style.marginLeft)+parseFloat(style.marginRight);
 };
 const available=strip.clientWidth-parseFloat(getComputedStyle(strip).paddingLeft)-
  width($("#windowKeys"))-width($("#addTab"))-parseFloat(getComputedStyle($("#drag")).minWidth);
 const icons=(available-4*(count-1))/count<109;
 document.body.classList.toggle("iconTabs",icons);
 if(icons)requestAnimationFrame(()=>{
  if(list.scrollWidth>list.clientWidth)list.querySelector(".selected")?.scrollIntoView({block:"nearest",inline:"nearest"});
 });
}
$("header").addEventListener("transitionend",layout);

const forms={cut:"Срез",soft:"Мягкая",square:"Прямая",pill:"Капсула",blade:"Лезвие",leaf:"Лист",arc:"Арка",ticket:"Билет",chip:"Чип",orbit:"Орбита",shield:"Щит",facet:"Грань"};
const profiles={
 cut:["10px 2px","bevel"],soft:["11px","round"],square:["2px","round"],pill:["60px","round"],
 blade:["2px 15px","bevel"],leaf:["17px 3px","round"],arc:["18px 18px 3px 3px","round"],
 ticket:["6px","scoop"],chip:["5px 1px","notch"],orbit:["18px 4px 4px 18px","round"],
 shield:["3px 3px 13px 13px","bevel"],facet:["9px","bevel"]
};
let shapeGroup="tabs";
function shapePanel(){
 const group=(key,label)=>'<h3>'+label+'</h3><div class="forms">'+Object.entries(forms).map(([v,n])=>
  '<button data-form="'+key+'" data-variant="'+v+'" aria-pressed="'+((p[key]||"soft")===v)+'"><i style="border-radius:'+profiles[v][0]+';corner-shape:'+profiles[v][1]+'"></i>'+n+'</button>').join("")+'</div>';
 const key={tabs:p.game?"tabForm":"dayTabs",buttons:p.game?"buttonForm":"dayButtons",tiles:"tileForm"}[shapeGroup];
 return '<div class="scopePicker">'+[["tabs","Вкладки"],["buttons","Кнопки"],["tiles","Плитки"]].map(([value,label])=>pick("formgroup",value,label,shapeGroup===value)).join("")+'</div>'+group(key,"Форма");
}
const groups={
 tab:["Активная вкладка",".tab.selected",true],
 rest:["Остальные вкладки",".tab:not(.selected)",false],
 add:["Новая вкладка","#addTab",true],
 nav:["Кнопки навигации","#tools [data-go=back],#tools [data-go=forward],#tools [data-go=reload]",false],
 menu:["Меню и панель","#tools [data-go=sidebar],#tools [data-go=menu]",true],
 window:["Кнопки окна","#windowKeys button",false],
 address:["Адресная строка","#addressForm",true],
 rail:["Боковая панель","#rail button:not(.brand):not([data-go=game])",false],
 search:["Поиск","#searchForm",true],
 tiles:["Быстрые ссылки",".tile i",true],
 settings:["Кнопка «Настроить»","#themeBtn",true]
};
let target="all",edgeConfigs={};
const designKey=()=> (p.game?"game-":"normal-")+(p.customColors?"custom":p.theme);
const design=()=>p.outlines[designKey()]||{};
const baseEdge=()=>({type:p.game?"gradient":"off",palette:true,a:"#aaf7d4",b:"#83a6ff",width:1,alpha:90,angle:125,
 play:"always",seconds:5,direction:"normal",ease:"linear",length:70,intensity:95});
function edgeFor(group){
 const current=design();
 return current[group]||current.all||{...baseEdge(),type:group==="all"||groups[group]?.[2]?baseEdge().type:"off"};
}
function edgeStyle(c){
 const vars={one:c.palette?"var(--a)":c.a,two:c.palette?"var(--b)":c.b,thick:c.width+"px",tilt:c.angle+"deg",
  alphaEdge:c.alpha/100,trail:c.length+"px",shine:c.intensity/100};
 return Object.entries(vars).map(([key,v])=>"--"+key+":"+v).join(";");
}
function applyDesign(){
 const body=document.body;
 body.dataset.tabs=p.game?p.tabForm:p.dayTabs||"soft";
 body.dataset.buttons=p.game?p.buttonForm:p.dayButtons||"soft";
 body.dataset.tile=p.tileForm;
 for(const [name,variant] of [["tab",body.dataset.tabs],["button",body.dataset.buttons],["tile",p.tileForm]]){
  const [radius,corner]=profiles[variant]||profiles.soft;
  body.style.setProperty("--"+name+"-radius",radius);
  body.style.setProperty("--"+name+"-corner",corner);
 }
 body.classList.toggle("customForm",p.game||!!p.dayTabs||!!p.dayButtons);
 // Brighten very dark user palettes only for text and icons on the dark shell.
 const [a,b]=p.customColors?[p.a,p.b]:pairColors(themes[p.theme]);
 const luma=color=>[.2126,.7152,.0722].reduce((v,k,i)=>{
  const x=parseInt(color.slice(1+i*2,3+i*2),16)/255;
  return v+k*(x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
 },0);
 const ink=luma(a)*.63+luma(b)*.37;
 body.style.setProperty("--accent",ink<.34?"color-mix(in srgb,var(--a) 36%,white)":"color-mix(in srgb,var(--a) 63%,var(--b))");
 body.style.setProperty("--onFill",Math.min(luma(a),luma(b))>.19?"#07111d":"white");
 body.classList.toggle("darkFill",Math.min(luma(a),luma(b))<=.19);
 edgeConfigs={};
 for(const group of [...Object.keys(groups),"preview"]){
  const c=edgeFor(group==="preview"?target:group);
  const moving=c.type==="flow"&&animateUI();
  // Older themes have no play field. A selected flow must keep running there too.
  const play=c.play||"always";
  const primary=["tab","address","search"].includes(group)||design()[group]?.type==="flow";
  const live=group==="preview"||play==="always"||(play==="auto"&&primary);
  const easing=c.ease==="ease-in-out"?"cubic-bezier(.4,.2,.6,.8)":"linear";
  edgeConfigs[group]={type:c.type==="flow"&&!moving?"gradient":c.type,style:edgeStyle(c),
   live,motion:moving?{duration:c.seconds*1000,direction:c.direction,easing,iterations:Infinity}:null};
 }
 refreshEdges();
}
// Move one gradient under a fixed outline mask. Its footprint stays visible at corners.
function traceStroke(layer){
 const settings=layer.motion,spot=layer.firstElementChild;
 if(!settings||!spot||document.hidden)return;
 const pad=parseFloat(layer.style.getPropertyValue("--thick"))/2;
 const w=layer.clientWidth-2*pad,h=layer.clientHeight-2*pad;
 const previous=layer.effect;
 if(w<=0||h<=0){
  previous?.pause();return;
 }
 const style=getComputedStyle(layer);
 const corners=["TopRight","BottomRight","BottomLeft","TopLeft"];
 const compact=w<150&&h<100;
 layer.classList.toggle("compactFlow",compact);
 const length=parseFloat(layer.style.getPropertyValue("--trail"));
 const points=[];
 let distance=0;
 function add(x,y,angle,span){
  const last=points.at(-1);
  if(last){
   const delta=Math.hypot(x-last.x,y-last.y);
   if(delta<.001)return;
   distance+=delta;
  }
  points.push({x,y,distance,angle,span});
 }
 const radii=corners.map(k=>{
  const r=style["border"+k+"Radius"];
  return Math.max(.5,Math.min(w/2,h/2,(r.endsWith("%")?parseFloat(r)*Math.min(w,h)/100:parseFloat(r)||0)-pad));
 });
 // Put the loop seam on a straight section, away from the turn at the corner.
 const widthAtSide=i=>Math.min(length,Math.max(8,(i%2?h:w)-2*Math.max(radii[i],radii[(i+3)%4])));
 add(w/2,0,0,widthAtSide(0));
 radii.forEach((r,i)=>{
  const dx=i<2?1:-1,dy=i===0||i===3?-1:1;
  const cx=dx>0?w-r:r,cy=dy>0?h-r:r;
  const kind=style["corner"+corners[i]+"Shape"];
  const steps=kind==="bevel"||kind==="notch"?2:6;
  if(i===1)add(w,h/2,90,widthAtSide(i));
  if(i===2)add(w/2,h,180,widthAtSide(i));
  if(i===3)add(0,h/2,270,widthAtSide(i));
  for(let j=0;j<=steps;j++){
   const rad=(i+j/steps)*Math.PI/2;
   let x=Math.sin(rad),y=-Math.cos(rad);
   if(kind==="bevel"&&j===1){x=dx/2;y=dy/2}
   else if(kind==="scoop"){
    [x,y]=[dx*(1-Math.abs(y)),dy*(1-Math.abs(x))];
   }else if(kind==="notch"&&j===1){x=y=0}
   add(cx+r*x,cy+r*y,(i+j/steps)*90,Math.min(length,Math.max(8,r*.92,pad*5)));
  }
 });
 add(w/2,0,360,widthAtSide(0));
 if(!distance)return;
 points.at(-1).angle=360;
 points.at(-1).span=points[0].span;
 const frames=points.map(p=>({
  offset:p.distance/distance,
  transform:"translate3d("+(p.x+pad)+"px,"+(p.y+pad)+"px,0) translate(-50%,-50%)"+
   (compact?" rotate("+p.angle+"deg) scaleX("+p.span/32+")":"")
 }));
 if(previous){
  // Keep the current position through resizes, including panel and tab transitions.
  previous.effect.setKeyframes(frames);
  if(previous.playState==="paused")previous.play();
 }else{
  layer.effect=spot.animate(frames,settings);
 }
}
// Only observe moving elements. Recompute paths in one batch after layout has settled.
const movingLayers=new Set();
const pathsChanged=new ResizeObserver(changes=>{
 for(const {target:layer} of changes){
  if(!layer.isConnected){setMotion(layer,null);continue}
  if(layer.motion)traceStroke(layer);
 }
});
function setMotion(layer,motion){
 const prior=layer.motion;
 const key=motion?[layer.style.getPropertyValue("--thick"),layer.style.getPropertyValue("--trail"),document.body.dataset.tabs,document.body.dataset.buttons,p.tileForm,p.game].join("/"):"";
 layer.motion=motion;
 if(!motion){
  if(!prior)return;
  layer.classList.remove("compactFlow");
  layer.motionKey="";movingLayers.delete(layer);pathsChanged.unobserve(layer);
  layer.effect?.cancel();layer.effect=null;layer.replaceChildren();return;
 }
 if(prior&&layer.effect&&(prior.duration!==motion.duration||prior.direction!==motion.direction||prior.easing!==motion.easing)){
  const progress=(layer.effect.currentTime||0)/prior.duration;
  layer.effect.effect.updateTiming(motion);
  layer.effect.currentTime=progress*motion.duration;
 }
 if(layer.motionKey===key)return;
 layer.motionKey=key;
 if(!layer.firstChild)layer.append(document.createElement("em"));
 movingLayers.add(layer);
 pathsChanged.unobserve(layer);pathsChanged.observe(layer);
}
function motionFor(el){
 const layer=el.lastElementChild;
 if(!layer?.classList.contains("stroke"))return;
 const c=edgeConfigs[layer.group];
 if(!c)return;
 const live=c.motion&&(c.live||el.matches(":hover,:focus-visible"));
 setMotion(layer,live?c.motion:null);
}
for(const type of ["pointerover","pointerout","focusin","focusout"]){
 document.addEventListener(type,e=>{
  const el=e.target.closest?.("[data-outlined]");
  if(el&&!el.contains(e.relatedTarget))requestAnimationFrame(()=>{if(el.isConnected)motionFor(el)});
 });
}
document.addEventListener("visibilitychange",()=>{
 for(const layer of movingLayers){
  if(!layer.isConnected){setMotion(layer,null);continue}
  if(document.hidden)layer.effect?.pause();else traceStroke(layer);
 }
});
matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change",applyDesign);
function decorate(el,group){
 const c=edgeConfigs[group];
 if(!c)return;
 let layer=el.lastElementChild?.classList.contains("stroke")?el.lastElementChild:null;
 if(c.type==="off"){
  if(layer){setMotion(layer,null);layer.remove()}
  if(el.hasAttribute("data-outlined"))el.removeAttribute("data-outlined");
  return;
 }
 if(!layer){
  layer=document.createElement("u");layer.className="stroke";layer.setAttribute("aria-hidden","true");
  el.append(layer);el.dataset.outlined="";
 }
 if(layer.dataset.paint!==c.type)layer.dataset.paint=c.type;
 if(layer.paint!==c.style){layer.style.cssText=c.style;layer.paint=c.style}
 layer.group=group;motionFor(el);
}
function refreshEdges(tabsOnly=false){
 if(!edgeConfigs.tab)return;
 for(const layer of movingLayers)if(!layer.isConnected)setMotion(layer,null);
 for(const [group,[,selector]] of Object.entries(groups)){
  if(tabsOnly&&!["tab","rest","nav"].includes(group))continue;
  for(const el of $$(selector))decorate(el,group);
 }
 if(tabsOnly)return;
 const preview=$("#edgePreview");if(preview)decorate(preview,"preview");
}
let advanced=false;
function outlinePanel(){
 const c=edgeFor(target),moving=c.type==="flow",gradient=moving||c.type==="gradient";
 const option=(key,label,values,current=c[key])=>'<label class="row">'+label+'<select data-edge="'+key+'">'+
 Object.entries(values).map(([v,n])=>'<option value="'+v+'" '+(current===v?"selected":"")+'>'+n+'</option>').join("")+'</select></label>';
 const range=(key,label,min,max,step=1)=>'<label class="row range">'+label+'<input type="range" min="'+min+'" max="'+max+'" step="'+step+'" data-edge="'+key+'" value="'+c[key]+'"><output>'+c[key]+'</output></label>';
 const choices=Object.fromEntries(Object.entries(groups).map(([k,[label]])=>[k,label+(design()[k]?" •":"")]));
 let html='<div class="edgeSample"><div id="edgePreview">'+logo+'<strong>'+(p.customColors?"Свои цвета":themes[p.theme][0])+'</strong><small>'+(p.game?"GAME":"NEXORA")+'</small></div></div>'+
 '<div class="scopePicker">'+pick("scope","all","Вся тема",target==="all")+pick("scope","one","Отдельно",target!=="all")+'</div>'+
 (target!=="all"?option("target","Элемент",choices,target):"")+
 '<div class="paintModes">'+Object.entries({off:"Нет",solid:"Цвет",gradient:"Градиент",flow:"Поток"}).map(([value,label])=>pick("paint",value,'<i></i>'+label,c.type===value)).join("")+'</div>';
 if(c.type!=="off"){
  html+='<div class="group">'+range("width","Толщина, px",1,5)+
   (moving?range("seconds","Оборот, с",1,20,.5):"")+
   '<label class="row">Цвета темы<input data-edge="palette" type="checkbox" '+(c.palette?"checked":"")+'></label>';
  if(!c.palette)html+='<div class="row colors">Свои цвета<input aria-label="Первый цвет" type="color" data-edge="a" value="'+c.a+'">'+(gradient?'<input aria-label="Второй цвет" type="color" data-edge="b" value="'+c.b+'">':"")+'</div>';
  if(moving)html+=option("play","Движение",{always:"Постоянно",auto:"Выборочно",hover:"При наведении"},c.play||"always");
  html+='</div>';
  if(moving)html+='<p class="muted">'+(!animateUI()?"Анимации отключены.":c.play==="hover"?"Блик движется, пока курсор на элементе.":c.play!=="auto"?"Блик непрерывно движется по контуру.":target==="all"?"Постоянно на активной вкладке, адресной строке и поиске. На остальных элементах — при наведении.":"На выбранном элементе блик движется постоянно.")+'</p>';
  html+='<details class="fineTune" '+(advanced?"open":"")+'><summary>Точная настройка</summary>'+
    range("alpha","Яркость, %",10,100)+(gradient?range("angle","Угол, °",0,360):"")+
    (moving?range("length","Длина, px",20,260,5)+range("intensity","Блик, %",5,100)+
    option("direction","Направление",{normal:"По часовой",reverse:"Против часовой",alternate:"Туда и обратно"})+
    option("ease","Скорость",{linear:"Постоянная","ease-in-out":"С ускорением"}):"")+'</details>';
 }
 return html+'<button class="secondary" data-style="inherit">'+(target==="all"?"Сбросить контуры этой темы":"Как у темы")+'</button>';
}
content.addEventListener("toggle",e=>{if(e.target.matches(".fineTune"))advanced=e.target.open},true);
function changeEdge(key,value){
 const record=p.outlines[designKey()]??={};
 const settings={...edgeFor(target)};
 if(key==="palette"&&!value)[settings.a,settings.b]=p.customColors?[p.a,p.b]:pairColors(themes[p.theme]);
 settings[key]=value;record[target]=settings;
 applyDesign();
}
function editOutline(field){
 const key=field.dataset.edge;
 if(key==="target"){target=field.value;applyDesign();renderStyle();return}
 const value=field.type==="checkbox"?field.checked:field.type==="range"?Number(field.value):field.value;
 changeEdge(key,value);
 if(field.type==="range")field.nextElementSibling.textContent=value;
 else if(field.type!=="color"){save();if(key==="palette"||key==="play")renderStyle()}
}
function designClick(d){
 if(d.formgroup){shapeGroup=d.formgroup;renderStyle();return true}
 if(d.scope){target=d.scope==="all"?"all":"tab";advanced=false}
 else if(d.form)p[d.form]=d.variant;
 else if(d.paint){changeEdge("type",d.paint);save();renderStyle();return true}
 else if(d.style==="inherit"){
  if(target==="all")delete p.outlines[designKey()];
  else delete design()[target];
 }else return false;
 applyDesign();save();renderStyle();return true;
}

