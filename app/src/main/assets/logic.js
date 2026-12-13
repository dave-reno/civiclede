'use strict';
const DAY=86400000;
const E=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=x=>String(x||'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
function idOf(s){let a=0,b=7;for(let i=0;i<s.length;i++){a=(a*31+s.charCodeAt(i))|0;b=(b*131+s.charCodeAt(i))|0}return (a>>>0).toString(36)+'-'+(b>>>0).toString(36)}
function words(s){return [...new Set(s.split(/[,\n]/).map(w=>w.trim()).filter(w=>norm(w).length))]}
function includesTerm(s,terms){return terms.some(t=>(' '+s+' ').includes(' '+norm(t)+' '))}
function valid(s){try{let u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!!u.hostname&&s.length<3000&&!/[\\\s]/.test(s)}catch{return false}}
function format(t,time=false){return t?new Date(t).toLocaleString('en-US',time?{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}:{month:'short',day:'numeric'}):'Undated'}
function ago(t){const n=Date.now()-t;return !t?'Undated':n<0||n>=DAY?format(t):n<60000?'Just now':n<3600000?Math.floor(n/60000)+'m ago':Math.floor(n/3600000)+'h ago'}
const tags=['All','KCK','Utilities','Roads','Español','Metro','Industry'];
const initial=[
 {id:'roads',name:'Roads & bridges',terms:['I-670','I-70','I-35','I-435','I-635','I-470','I-49','I-29','highway','bridge','bridges','road closures','road closure','street closure','detour','detours','KDOT','MoDOT','potholes','snowplows','carretera','puente','cierres','desvíos'],messages:[],pin:true},
 {id:'ug',name:'KCK & Wyandotte',pin:false,terms:['KCK','Wyandotte County','Kansas City, Kansas','Unified Government','BPU','Gobierno Unificado'],messages:[],alert:false},
 {id:'pw',name:'Public Works',pin:true,terms:['public works','sewer','water main','snowplow','trash collection','potholes','storm debris','stormwater','flooding','garbage','trash','recycling','street maintenance','wastewater','storm cleanup','obras públicas','basura','inundaciones'],messages:[],alert:false},
 {id:'ut',name:'Utilities',pin:true,terms:['ONE Gas','Evergy','Westar','BPU','KC Water','Spire','natural gas','gas line','gas leak','Kansas Gas Service','utility rates','power outage','rate increase','fuga de gas','corte de agua'],messages:[],alert:false}
];
function annotate(raw){
 const title=raw.title.replace(/ [–—-] FOX 4 Kansas City WDAF-TV.*$/i,'');
 const src=raw.src==='The Kansas City Beacon'?'The Beacon':raw.src.split(' • page ')[0];
 const text=norm(title),t=title.toLowerCase();
 const k=/\bkck\b|wyandotte (county|co\.)|kansas city,? (kansas|kan\.|ks\b)|unified government|condado de wyandotte|gobierno unificado|\bbpu\b|bonner springs/.test(t);
 const water=/\bwater (?:main|supply|quality|break|bills?|rates?|lines?|service|treatment|utility|pipe)|drinking water|kc water|sewer|sewage|stormwater|wastewater|drainage|alcantarill|agua potable|corte de agua/.test(t);
 const util=water||/utilities|\butility\b|natural gas|gas (?:leak|line|main|service|pipeline|explosion)|power outage|electricity|electric (?:bill|rate|grid)|\bbpu\b|evergy|trash|recycl|garbage|solid waste|flood|storm debris|illegal dumping|basura|inundaci|apagón|fuga de gas/.test(t);
 const road=!/road rage|road trip|on the road to|road win|road game|road loss|trafficking/.test(t)&&/\broad(?:s|way|work)?\b|\bi[- ]?\d{2,3}\b|highway|\bbridge\b|street (?:clos|repai|maint|work)|streetlight|pothole|snow|traffic |plow|detour|pavement|\btransit\b|carretera|nieve|\bcalles?\b|cierre|cerrad|tráfico|cierran/.test(t);
 const es=raw.es||/\b(para|los|las|del|por|tras|en|como|con|hacia|desde|cachorro|cachorra|adoptad[oa]s?|adoptan|muere|mueren|fallece|choque|motociclista|reanuda|rescatado|rescatada|anuncian|anuncia|accidente|reabre|reabren|vecinos|retrasos|perrito|perrita|perro|gato)\b|[ñáéíóú¿¡]/.test(t);
 const metro=k||/evergy|kansas gas service/.test(t)||/kansas city|\bkc(mo)?\b|overland park|johnson county|olathe|lenexa|shawnee|lee.s summit|wyandotte|modot|kdot|i-670|i-435|independence|blue springs|jackson county|platte county|northland/.test(t);
 const local=metro||(!/california|pennsylvania|florida|texas|new york|new jersey|ohio|illinois|canada|iowa|arizona|louisiana|alabama|pennsylvania|nevada|colorado|michigan|montana|tennessee|wisconsin|oklahoma|carolina|mexico/.test(t)&&(raw.local||[0,1,2,3,4,5,9,10,11,12,13,14,15,16,17,18,19,21,33,34,35,36,37,38,42,43,46,47,48,49,51,52,53,54,55,57].includes(raw.f)));
 const topic=water?'Water & sewer':util?'Utilities':road?'Roads':/infrastructure|public works|obras públicas|infraestructura|construction|storm damage|storm cleanup|development project/.test(t)?'Public works':k?'Wyandotte':es?'En español':raw.sector?'Industry':local?'Local news':'Other news';
 const publicWork=(util||road||topic==='Public works')&&!/out of (the )?trash|snow globe/.test(t);
 const score=(publicWork?6:0)+(/water main|gas leak|power outage|sewer|flood|potholes|public works|storm debris|detour|road closure|highway closure|i-670|street closure|snowplow|obras públicas|inundaci|fuga de gas/.test(t)?4:0)-(/#shorts|live .*traffic updates|out of (the )?trash|gas station|road rage/.test(t)?7:0)+(k?5:metro?3:local?1:0)+(es&&publicWork?1:0)-(raw.sector?6:0)-(/chiefs|quarterback|touchdown|vs\.? |nfl|football|soccer|hockey|basketball|baseball|wrestling|world series|fútbol/.test(t)?8:0);
 const flags=['All',k?'KCK':'',util?'Utilities':'',road?'Roads':'',es?'Español':'',local?'Metro':'',raw.sector?'Industry':''];
 return {...raw,src,title,text,es,k,local,topic,score,publicWork,flags,id:idOf(raw.url),date:raw.t||raw.first||0};
}
function prepare(raw){
 const seen=new Set(),items=[];
 for(const r of raw){
  if(!r||!valid(r.url)||!r.title||/ Archives$/i.test(r.title))continue;
  const a=annotate(r);
  const sig=norm(a.src)+'|'+a.text;
  const key=a.t+'|'+norm(a.src)+'|'+a.text.split(' ').filter(w=>!['in','the','a','of','an','to'].includes(w)).sort().join(' ');
  if(seen.has(sig)||seen.has(a.id)||(a.t&&a.text.length>40&&seen.has(key)))continue;
  seen.add(sig);seen.add(a.id);seen.add(key);items.push(a);
 }
 return items.sort((a,b)=>b.date-a.date);
}
function csvCell(value){
 let t=String(value??'');if(/^\s*[=+\-@\t\r]/.test(t))t="'"+t;
 return '"'+t.replace(/"/g,'""')+'"';
}
function csv(lines){return '\uFEFF'+lines.map(row=>row.map(csvCell).join(',')).join('\r\n')}
function tally(list){const m=new Map();for(const x of list)m.set(x,(m.get(x)||0)+1);return [...m].sort((a,b)=>b[1]-a[1])}
function breakdown(items,w,reviews){
 const messages=(w?.messages||[]).map(m=>{
    const values=items.map(a=>reviews[a.id]?.checks?.[w.id]?.[m]).filter(v=>v);
    return [m,values.filter(v=>v==='Included').length,values.length,values.filter(v=>v==='Inaccurate').length];
 });
 return {messages,topics:tally(items.map(a=>a.topic)),outlets:tally(items.map(a=>a.src))};
}
