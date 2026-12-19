// Compile a strict subset of network filters into Chromium's native format.
// No scripts, rewrites, HTML or extension code from the source lists.
const fs=require("node:fs"), zlib=require("node:zlib");
const sources=["easylist","ruadlist"].map(f=>fs.readFileSync(__dirname+"/"+f+".txt","utf8"));
const types={image:"image",script:"script",subdocument:"sub_frame",stylesheet:"stylesheet",media:"media",object:"object",ping:"ping",font:"font",websocket:"websocket",xmlhttprequest:"xmlhttprequest",other:"other"};
const host=/^(?=.{3,253}$)(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z0-9-]{2,}$/;
const hosts=new Set(["doubleclick.net","googlesyndication.com","adservice.google.com","googletagservices.com","adnxs.com","adsystem.com","adsrvr.org","ads-twitter.com","amazon-adsystem.com","ads.yahoo.com","ads.linkedin.com","ads.reddit.com","ads.tiktok.com","ads.youtube.com","adfox.ru","adriver.ru","ad.mail.ru","an.yandex.ru","yandexadexchange.net","ads.vk.com","admanmedia.com","ads.betweendigital.com","criteo.com","taboola.com","outbrain.com","adform.net","advertising.com","ads.pubmatic.com","rubiconproject.com","ads.mopub.com"]);
const raw=new Set(sources.flatMap(s=>s.split(/\r?\n/)));
const entries=[];
function add(action,condition){
 entries.push({id:entries.length+1,priority:action==="allow"?2:1,action:{type:action},condition});
}
function parse(line){
 if(line.length<4||line.length>1024||line.startsWith('!')||line.startsWith('[')||line.includes('#')||/[^\x21-\x7e]/.test(line))return;
 const allow=line.startsWith('@@');
 if(allow)line=line.slice(2);
 const [pattern,opts,extra]=line.split('$');
 if(extra!==undefined||pattern.length<4||pattern.includes("\\")||pattern.startsWith('/')&&pattern.endsWith('/')&&/[\\()[\]]/.test(pattern))return;
 if(!opts&&!allow&&pattern.startsWith("||")&&pattern.endsWith("^")&&host.test(pattern.slice(2,-1))){
  hosts.add(pattern.slice(2,-1));return;
 }
 if(pattern==="*"||pattern.startsWith("||*")||pattern.split('*').length>5)return;
 const cond={urlFilter:pattern},include=[],exclude=["main_frame"];
 for(let opt of opts?opts.split(','):[]){
  const neg=opt.startsWith("~"); if(neg)opt=opt.slice(1);
  if(Object.hasOwn(types,opt)){(neg?exclude:include).push(types[opt]);continue}
  if(["3p","third-party","1p","first-party"].includes(opt)){
   cond.domainType=neg===["3p","third-party"].includes(opt)?"firstParty":"thirdParty";continue;
  }
  if(!neg&&opt.startsWith("domain=")){
   for(let site of opt.slice(7).split("|")){
    const key=site.startsWith("~")?"excludedInitiatorDomains":"initiatorDomains";
    site=site.replace(/^~/,"");
    if(!host.test(site))return;
    (cond[key]??=[]).push(site);
   }
  }else if(opt==="match-case"&&!neg)cond.isUrlFilterCaseSensitive=true;
  else return;
 }
 if(include.length){
  cond.resourceTypes=[...new Set(include.filter(t=>!exclude.includes(t)))];
  if(!cond.resourceTypes.length)return;
 } else cond.excludedResourceTypes=[...new Set(exclude)];
 add(allow?"allow":"block",cond);
}
for(const line of raw)parse(line);
const sorted=[...hosts].sort();
for(let i=0;i<sorted.length;i+=2000)add("block",{requestDomains:sorted.slice(i,i+2000),excludedResourceTypes:["main_frame"]});
for(const pattern of ["/pagead/ads?","/pagead/js/adsbygoogle","/ads/banner/","/gampad/ads?","/api/ads/serve","/adserver/serve","/adfox/loader.js","/ads/ads.js","/youtubei/v1/player/ad_break","/ads/instream/","/ads/advertisement.js","/advertising/banners/","/ads/vast/","/ads/pre-roll/"])
 add("block",{urlFilter:pattern,excludedResourceTypes:["main_frame"]});
if(entries.length>29500)throw Error("Check static rule limit");
const data=Buffer.from(JSON.stringify(entries));
const info={domains:sorted.length,rules:entries.length,versions:sources.map(s=>s.match(/! Version: (\d+)/)[1])};
fs.writeFileSync(__dirname+"/rules.gz",zlib.gzipSync(data,{level:9}));
fs.writeFileSync(__dirname+"/summary.json",JSON.stringify(info));
console.log(info,data.length);

