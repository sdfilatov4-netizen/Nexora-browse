"use strict";
const zones={"Europe/Moscow":"Москва","Asia/Tokyo":"Токио","America/New_York":"Нью-Йорк","Europe/London":"Лондон","Asia/Dubai":"Дубай","Asia/Almaty":"Алматы","Asia/Yekaterinburg":"Екатеринбург","Asia/Shanghai":"Шанхай","America/Los_Angeles":"Лос-Анджелес"};
const widgets={time:"Часы",focus:"Фокус",week:"Неделя",memo:"Заметка"};
const skins={theme:"Тема",ice:"Лёд",amber:"Янтарь",mint:"Мята",lilac:"Сирень"};
let end=0,remaining=null,alarm=0;
function secondsLeft(){
 return end?Math.max(0,Math.ceil((end-Date.now())/1000)):remaining??p.focusMinutes*60;
}
function focusText(){
 const s=secondsLeft();return two(Math.floor(s/60))+":"+two(s%60);
}
function focusAction(cmd){
 const left=secondsLeft();
 clearTimeout(alarm);
 if(cmd==="reset"){end=0;remaining=null}
 else if(end){remaining=left;end=0}
 else{
  const seconds=left||p.focusMinutes*60;
  end=Date.now()+seconds*1000;
  alarm=setTimeout(()=>{
   remaining=0;end=0;clock();toast("Время для перерыва");
   if(panel==="theme"&&section==="clock")renderStyle();
  },seconds*1000);
 }
 clock(true);
 if(panel==="theme"&&section==="clock")renderStyle();
}
function weekCard(d){
 const monday=new Date(d);monday.setDate(d.getDate()-(d.getDay()+6)%7);
 const days=["Пн","Вт","Ср","Чт","Пт","Сб","Вс"].map((n,i)=>{
  const day=new Date(monday);day.setDate(monday.getDate()+i);
  return '<div class="'+(day.toDateString()===d.toDateString()?"today":"")+'"><small>'+n+'</small><b>'+day.getDate()+'</b></div>';
 }).join("");
 return '<div class="watch week">'+days+'</div>';
}
function widgetMarkup(d){
 if(p.widget==="week")return weekCard(d);
 if(p.widget==="memo")return '<div class="watch memo">'+icon("edit")+'<div>'+esc(p.note||"Записать мысль…")+'</div></div>';
 if(p.widget==="focus")return '<div class="watch focusCard"><i style="--pct:'+100*secondsLeft()/(p.focusMinutes*60)+'%">'+icon(end?"pause":"play")+'</i><div><small>'+(end?"Фокус":remaining===0?"Перерыв":remaining?"Пауза":"Таймер")+'</small><time>'+focusText()+'</time></div></div>';
 return clockMarkup(p.clockType,d);
}
function animateDigits(node){
 if(!node||!animateUI()||p.clockAnim==="off")return;
 const first=p.clockAnim==="roll"?{transform:"perspective(100px) rotateX(-75deg)",opacity:.4}:
  p.clockAnim==="pulse"?{transform:"scale(.86)",opacity:.64}:{transform:"translateY(5px)",opacity:.2};
 node.animate([first,{transform:"none",opacity:1}],{duration:240,easing:"ease-out"});
}
function clock(force=false){
 clearTimeout(clockJob);
 if(document.hidden)return;
 const demo=p.widget==="focus"&&panel==="theme"&&section==="clock"&&$("#focusValue");
 if(demo)demo.textContent=focusText();
 if(!p.clock||tab.url){
  if(demo&&end)clockJob=setTimeout(clock,1000-Date.now()%1000+12);
  return;
 }
 const d=new Date(),box=$("#clock"),widget=p.widget,seconds=widget==="time"&&p.seconds;
 const stamp=[widget,d.toDateString(),d.getHours(),d.getMinutes(),!!end].join("/");
 if(force===true||stamp!==box.stamp||!box.firstChild){
  box.innerHTML=widgetMarkup(d);box.stamp=stamp;
  animateDigits(box.querySelector(".flip b:last-of-type,time")||box.firstChild);
 }else if(seconds){
  const sec=box.querySelector("time em");if(sec){sec.textContent=":"+two(d.getSeconds());animateDigits(sec)}
 }else if(widget==="focus"){
  box.querySelector("time").textContent=focusText();
  box.querySelector("i").style.setProperty("--pct",100*secondsLeft()/(p.focusMinutes*60)+"%");
 }
 if(widget==="memo"||widget==="focus"&&!end)return;
 const step=seconds||widget==="focus"?1000:60000;
 clockJob=setTimeout(clock,step-Date.now()%step+12);
}
document.addEventListener("visibilitychange",()=>clock(true));
function updateClockStyle(){
 const sig=[p.widget,p.clock,p.clockType,p.clockDate,p.seconds,p.hour12,p.clockSkin,p.clockAnim,p.note,p.focusMinutes,p.zone].join("/");
 const box=$("#clock");
 box.style.setProperty("--alpha",p.clockAlpha/100);
 box.style.setProperty("--scale",p.clockSize/100);
 box.title=p.widget==="focus"?"Таймер · Нажмите для управления":"Настроить виджет";
 document.body.dataset.skin=p.clockSkin;
 if(sig!==clockSignature){
  clockSignature=sig;clock(true);
  if(panel==="theme"&&section==="clock")$$("[data-clocktype]").forEach(b=>b.firstElementChild.outerHTML=clockMarkup(b.dataset.clocktype,new Date(),true));
 }
}
function clockPanel(){
 let html='<div class="scopePicker widgetTabs">'+Object.entries(widgets).map(([v,n])=>pick("widget",v,n,p.widget===v)).join("")+'</div>';
 if(p.widget==="time"){
  html+='<div class="clocks">'+Object.entries(clockNames).map(([k,name])=>pick("clocktype",k,clockMarkup(k,new Date(),true)+'<label>'+name+'</label>',k===p.clockType)).join("")+'</div>';
  if(p.clockType==="world")html+=select("zone","Второй город",zones);
 }else if(p.widget==="focus"){
  html+='<div class="focusDemo"><strong id="focusValue">'+focusText()+'</strong><div><button data-focus="toggle">'+(end?"Пауза":"Старт")+'</button><button data-focus="reset">Сброс</button></div></div>'+
   (remaining===null&&!end?slider("focusMinutes","Минуты",1,60):"")+'<p class="muted">Таймер работает, пока открыт NEXORA.</p>';
 }else if(p.widget==="week")html+='<div class="weekDemo">'+weekCard(new Date())+'</div>';
 else html+='<label>Текст на главной странице<textarea class="field" rows="3" maxlength="120" data-key="note" placeholder="До 120 символов">'+esc(p.note)+'</textarea></label>';
 html+='<h3>Палитра виджета</h3><div class="skins">'+Object.entries(skins).map(([k,n])=>pick("skin",k,'<i></i>'+n,k===p.clockSkin)).join("")+'</div>'+
 select("clockAnim","Анимация",{off:"Без анимации",rise:"Подъём",roll:"Перелистнуть",pulse:"Пульс"})+
 slider("clockSize","Масштаб, %",75,130)+slider("clockAlpha","Фон, %",0,95)+toggle("clock","Показывать виджет");
 if(p.widget==="time")html+=toggle("clockDate","День недели и дата")+toggle("seconds","Секунды")+toggle("hour12","12-часовой формат");
 return html;
}
function widgetClick(d){
 if(d.focus){focusAction(d.focus);return true}
 if(d.widget)p.widget=d.widget;
 else if(d.clocktype){p.widget="time";p.clockType=d.clocktype}
 else if(d.skin)p.clockSkin=d.skin;
 else return false;
 p.clock=true;$("#clock").hidden=false;updateClockStyle();save();renderStyle();return true;
}

