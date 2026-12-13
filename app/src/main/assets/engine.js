'use strict';
const ascii=s=>s.toLowerCase().normalize('NFD').replace(/[^\x00-\x7f]/g,'').match(/[a-z0-9]+/g)||[];
const mention=(text,x)=>!!norm(x)&&includesTerm(text,[x]);
const embeddings=new WeakMap();
function embed(a){
 if(embeddings.has(a))return embeddings.get(a);
 const v=new Float32Array(64);
 for(const word of new Set(ascii(a.title||a.terms.join(' ')))){
  if(stop.has(word))continue;
  const f=vectors[word];if(Array.isArray(f))for(let i=0;i<64;i++)v[i]+=f[i];
 }
 const len=Math.hypot(...v)||1;for(let i=0;i<64;i++)v[i]/=len;
 embeddings.set(a,v);return v;
}
function similarity(a,b){
 let x=0;const v=embed(a),u=embed(b);for(let i=0;i<64;i++)x+=v[i]*u[i];return x;
}
function active(w){return !w.paused&&(!w.until||Date.now()<new Date(w.until+'T23:59:59.999').valueOf())}
function match(a,w){
 if(w.lang&&w.lang!==(a.es?'es':'en'))return false;
 if(w.scope&&!a.flags.includes(w.scope))return false;
 const haystack=' '+searchable(a)+' ';
 const hit=t=>haystack.includes(' '+t+' ');
 if(!watchTerms.has(w))watchTerms.set(w,[w.terms,w.must,w.not,w.places].map(arr=>(arr||[]).map(norm).filter(Boolean)));
 const [any,must,not,places]=watchTerms.get(w);
 return any.some(hit)&&must.every(hit)&&!not.some(hit)&&(!places.length||places.some(hit));
}
const watchTerms=new WeakMap();
const stop=new Set('the a an at for on of to from new how us news by and in that after with as its it is has are will says no more about en la del de el los por que con para las se kansas city kc kck missouri mo metro today update live video watch what you know this into your out here'.split(' '));
function routeOf(a){return a.title.match(/\bI[- ]?(\d{2,3})\b/i)?.[1]}
function group(list){
 const groups=[],index=new Map();
 for(const a of list){
  const tokens=[...new Set(a.text.split(' ').filter(x=>x.length>=3&&!stop.has(x)))],route=routeOf(a);
  if(route)tokens.push('i-'+route);
  const candidates=new Map();
  for(const w of tokens)for(const g of index.get(w)||[])candidates.set(g,1+(candidates.get(g)||0));
  let found=null,best=0;
  for(const [g,n] of candidates){
   const hours=Math.abs(g.a.date-a.date)/3600000;
   if(hours>120||route&&g.route&&route!==g.route)continue;
   const jac=n/(g.size+tokens.length-n);
   let score=0;
   if(a.text===g.a.text)score=2;
   else if(n>=4&&jac>=.52)score=1+jac;
   else if(hours<=72){
    const close=x=>/clos|shut|detour|cier|cierr|reopen|desvío/i.test(x.title)&&!/crash|accident|wreck|choque/i.test(x.title);
    if(route&&route===g.route&&close(a)&&close(g.a))score=.95;
    else if(n>=1&&relatedText(a,g.a))score=.76;
    else if(n>=3&&jac>=.29&&similarity(a,g.a)>.79)score=jac+.2;
   }
   if(score>best){found=g;best=score}
  }
  if(!found){
   found={a,size:tokens.length,route,links:[]};groups.push(found);
   for(const w of tokens){if(!index.has(w))index.set(w,[]);index.get(w).push(found)}
  }
  found.links.push(a);
 }
 return groups;
}
const num=(n,s)=>n+' '+s+(n===1?'':'s');
const outlets=list=>new Set(list.map(a=>norm(a.src)));
const lastSeen=w=>Math.max(user.readAt||0,w?.readAt||0);
function unread(a,w){
 const t=lastSeen(w);
 return t?(a.first||a.date)>t:a.date>Date.now()-DAY;
}
function changes(g,w){
 const old=g.links.filter(a=>!unread(a,w)),fresh=g.links.filter(a=>unread(a,w));
 const count=outlets(g.links).size,added=count-outlets(old).size,first=!lastSeen(w);
 const gap=old.length&&fresh.length&&(fresh[fresh.length-1].date-old[0].date)>2*DAY;
 const status=!fresh.length?'Earlier coverage':gap?'Resurfaced':fresh.length>=3&&added>=2&&fresh.filter(x=>x.date>Date.now()-21600000).length>=3?'Picking up':count>1?'Developing':'New coverage';
 const priorOutlets=outlets(old);
 const names=[...new Set(fresh.filter(a=>!priorOutlets.has(norm(a.src))).map(a=>a.src))];
 const national=fresh.find(a=>/^(yahoo|newsbreak|msn|usa today|ap news|associated press|aol)\b/i.test(a.src));
 let line='';
 if(!fresh.length)line='No additional reports since you marked this read.';
 else if(old.length&&names.length&&names.length<=2&&names.join(' and ').length<=38)line=names.join(' and ')+(names.length===1?' is':' are')+' now covering the story.';
 else if(old.length)line=num(fresh.length,'new report')+(added?' across '+num(added,'additional outlet'):' from outlets already covering this story')+'.';
 else line=num(g.links.length,'report')+' from '+num(count,'outlet')+(first?' in the past 24 hours.':' added since your last read.');
 if(national&&g.links.some(a=>a!==national&&a.local)&&!line.includes(national.src))line+=' Also carried by '+national.src+'.';
 else if(fresh.length&&g.links.length>1&&!line.includes(fresh[0].src))line+=' Latest from '+fresh[0].src+'.';
 if(g.links.some(a=>a.es)&&g.links.some(a=>!a.es))line+=' Includes Spanish coverage.';
 return {count,status,line,fresh};
}
function surge(list){
 const days=Array(8).fill(0);
 for(const a of list){
  const d=Math.floor((Date.now()-a.t)/DAY);if(d>=0&&d<8)days[d]++;
 }
 const mean=days.slice(1).reduce((a,b)=>a+b)/7;
 return days[0]>=5&&days.slice(1).filter(Boolean).length>=3&&days[0]>mean+3*Math.sqrt(Math.max(1,mean))?
  days[0]+' reports in 24h vs. '+mean.toFixed(1)+' per day over the previous week.':'';
}
