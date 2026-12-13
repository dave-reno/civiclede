'use strict';
const $=s=>document.getElementById(s);
const paths={
 brief:'M3 5h18v15H3zM7 9h4v7H7zM15 9h3M15 13h3M15 17h2',
 feed:'M5 19h.1M4 12a8 8 0 0 1 8 8M4 5a15 15 0 0 1 15 15',
 watch:'M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
 insights:'M4 20V10h3v10zM11 20V4h3v16zM18 20v-7h3v7z',
 saved:'M6 3h12v18l-6-4-6 4z',search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0M15 15l6 6',
 refresh:'M20 5v5h-5M4 19v-5h5M20 10a8.3 8.3 0 0 0-15-3M4 14a8.3 8.3 0 0 0 15 3',
 settings:'M3 6h4m4 0h10M3 18h10m4 0h4M3 12h12m4 0h2M7 4h4v4H7zM15 10h4v4h-4zM13 16h4v4h-4z',
 next:'M9 5l7 7-7 7',arrow:'M6 18 18 6M6 6h12v12',close:'M5 5l14 14M5 19 19 5',
 plus:'M12 4v16M4 12h16',layers:'M2 8l10-5 10 5-10 5zM2 12l10 5 10-5M2 16l10 5 10-5',
 share:'M12 15V3m-5 5 5-5 5 5M5 12H3v9h18v-9h-2',globe:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18',
 mark:'M12 22Q4 14 4 9a8 8 0 0 1 16 0q0 5-8 13M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 edit:'M4 16 16 4l4 4L8 20H4zM13 7l4 4',check:'M4 12l5 5L20 6',down:'M12 3v13m-6-6 6 6 6-6M4 17v4h16v-4',
 bars:'M2 14h5l3-9 4 14 3-9 2 4h3'
};
const I=(n,size=20)=>`<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${paths[n]}"/></svg>`;
function B(a,label,style='btn',id='',ico=''){return `<button class="${style}" data-a="${a}" data-id="${E(id)}">${ico?I(ico,17):''}${E(label)}</button>`}
function icon(a,name,label,id='',css=''){return `<button class="ico ${css}" data-a="${a}" data-id="${E(id)}" aria-label="${E(label)}">${I(name,21)}</button>`}
function title(t,action=''){return `<div class="row between title"><h2>${E(t)}</h2>${action}</div>`}
function metrics(m){return '<div class="metrics">'+m.map(([v,k])=>`<div><b>${E(v)}</b>${E(k)}</div>`).join('')+'</div>'}
function row(a,label,sub='',id='',right=I('next',17)){return `<button class="line" data-a="${a}" data-id="${E(id)}"><div class="grow"><b>${E(label)}</b><small>${E(sub)}</small></div>${right}</button>`}
function panel(s){return `<div class="panel">${s}</div>`}
function empty(t){return `<div class="panel empty">${E(t)}</div>`}
function chips(options,active,act){return '<div class="chips">'+options.map(([id,v])=>B(act,v,id===active?'on':'',id)).join('')+'</div>'}
function link(url,title){return valid(url)?`<a class="row" href="${E(url)}">${E(title)}${I('arrow',16)}</a>`:''}
function input(id,label,v='',placeholder='',area=false){return `<label>${E(label)}${area?`<textarea id="${id}" maxlength="2500" placeholder="${E(placeholder)}">${E(v)}</textarea>`:`<input id="${id}" maxlength="500" value="${E(v)}" placeholder="${E(placeholder)}">`}</label>`}
function select(id,label,options,v){return `<label>${E(label)}<select id="${id}">${options.map(([k,l])=>`<option value="${E(k)}" ${k===v?'selected':''}>${E(l)}</option>`).join('')}</select></label>`}
function box(id,label,b){return `<label class="check"><input type="checkbox" id="${id}" ${b?'checked':''}>${E(label)}</label>`}
const tabs={brief:'Briefing',watch:'Watchlists',feed:'Feed',insights:'Insights',saved:'Saved'};
let user={watch:initial,decisions:{},ratings:{},readAt:0,saved:{},reviews:{},manual:{},brief:true,days:7,hello:false},data={},items=[],byId={},tab='brief',filter='All',needle='',listId='',limit=35,shown=[],modal='',historyStack=[],rptId='',rptDays=7,target='',currentGroup=null,timer,toastTimer,updating=false;
let transId=0,automatic=false,started=0;
const status=()=>JSON.parse(Phone.status());
function toast(t){$('toast').textContent=t;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3400)}
function persist(){
 const rules={watch:user.watch.map(({name,terms,must,not,places,mode,paused,until,lang,remote,id})=>({name,terms,must,not,places,mode,paused,until,lang,remote,id})),brief:user.brief};
 const ok=Phone.save(JSON.stringify(user),JSON.stringify(rules));if(!ok)toast('Device storage limit reached. Remove older saved links.');return ok;
}
function reload(){
 let n=Phone.snapshot(),s='';if(n<0){toast('Could not load cached headlines');return}
 while(s.length<n){let p=Phone.part(s.length);if(!p)break;s+=p}
 data=JSON.parse(s||'{}');indexRows();
}
function indexRows(){
 const rows=data.rows||[],rich=new Set(rows.filter(a=>a.copy).map(a=>a.url));
 items=prepare([...Object.values(user.manual).filter(a=>!rich.has(a.url)),...rows]);
 byId={...user.saved};
 for(const a of items){
  const prior=user.saved[a.id];
  if(!a.copy&&prior?.snapshot?.title===a.title)a.snapshot=prior.snapshot;
  byId[a.id]=a;
 }
 for(const id of Object.keys(user.ratings))if(!byId[id])delete user.ratings[id];
}
function updateBar(){
 const [busy,i,n,err]=status();
 $('progress').hidden=!busy&&!err;
 $('progress').textContent=busy?'Checking sources'+(n?' · '+i+' of '+n:'…'):err;
 const b=$('actions').querySelector('[data-a="refresh"]');if(b){b.disabled=busy;b.classList.toggle('spin',busy)}
 return busy;
}
function waitForData(){
 clearInterval(timer);
 updating=true;
 timer=setInterval(()=>{if(!updateBar())syncNow()},800);
}
function refresh(){if(status()[0])return;Phone.refresh();waitForData();updateBar()}
function syncNow(){
 if(updateBar()){waitForData();return}
 clearInterval(timer);updating=false;
 const prev=data.checked;reload();
 if(data.checked!==prev){
  if(modal||document.activeElement?.tagName==='INPUT'){if(modal==='sources')sources(true);return}
  render();if(data.checked)toast(data.time===data.checked?data.newCount+' new links':'No feeds returned items. Showing prior results.');
 }
}
function resumeCheck(){if(updateBar())waitForData();else if(updating)syncNow();if(modal==='settings'&&!$('hours'))settings(true)}
function nav(t,keep=false){
 if(t==='brief'&&!data.checked&&user.hello&&!status()[0])refresh();
 if(!keep){view='all';pageSize=8;filter='All';needle='';listId='';limit=35}
 closeSheet(false);tab=t;render();window.scrollTo(0,0);
}
function openSheet(kind,heading,html,stay=false){
 if(modal&&!stay)historyStack.push({kind:modal,html:$('sheet').innerHTML,pos:$('sheet').scrollTop});
 modal=kind;$('overlay').hidden=false;document.body.style.overflow='hidden';
 const pos=stay?$('sheet').scrollTop:0;
 $('sheet').innerHTML=`<div class="row between cap"><h2>${E(heading)}</h2>${icon('close','close','Close')}</div>${html}`;
 $('sheet').scrollTop=pos;
}
function closeSheet(reset=true){
 if(modal==='welcome'){user.hello=true;persist();if(!data.checked&&!status()[0])refresh()}
 historyStack=[];modal='';$('overlay').hidden=true;$('sheet').innerHTML='';document.body.style.overflow='';
 if(reset)render();
}
function goBack(){
 if(modal){
  if(historyStack.length){const prev=historyStack.pop();modal=prev.kind;$('sheet').innerHTML=prev.html;$('sheet').scrollTop=prev.pos}
  else closeSheet();return true;
 }
 if(tab==='watch'&&listId){nav('watch');return true}
 if(tab!=='brief'){nav('brief');return true}
 return false;
}
function render(){
 $('nav').innerHTML=Object.entries(tabs).map(([k,v])=>`<button data-a="tab" data-id="${k}" ${k===tab?'aria-current="page"':''}><span>${I(k,21)}</span>${v}</button>`).join('');
 $('actions').innerHTML=icon('search','search','Search all coverage')+icon('settings','settings','Settings and sources');
 const w=tab==='watch'&&current();const d=new Date(),day=d.toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric'});
 $('hero').innerHTML=tab==='brief'?`<div class="tag">Kansas City metro</div><h1>${d.getHours()<12?'Morning':d.getHours()<17?'Afternoon':'Evening'} brief</h1><small>${E(day)}</small>${sky}`:
 w?`<div class="backlink">${B('tab','Watchlists','text','watch','back')}</div><div class="row between"><h1>${E(w.name)}</h1>${icon('edit','bell','Alerts and watchlist settings',w.id)}</div>`:
 `<h1>${E({feed:'News feed',watch:'Watchlists',insights:'Coverage insights',saved:'Saved stories'}[tab])}</h1>`;
 shown=[];updateBar();
 if(tab==='feed'||tab==='saved')return feed();
 $('content').innerHTML=tab==='brief'?brief():tab==='watch'?watch():insights();
}
function card(g,feature=false){
 const a=g.a,idx=shown.push(g)-1,multi=g.links.length>1,saved=!!user.saved[a.id];
 const topic=[a.k&&a.topic!=='Wyandotte'?'KCK':'',a.topic,a.es&&a.topic!=='En español'?'ES':''].filter(Boolean).join(' · ');
 return `<article class="card ${feature?'feature':''}"><button class="lead" data-a="detail" data-id="${idx}"><div class="row between"><span class="tag ${a.topic==='Roads'?'gold':a.topic==='Water & sewer'?'blue':a.sector?'purple':''}">${I(a.es?'globe':a.k?'mark':'layers',14)}${E(topic)}</span><span class="date">${E(ago(a.t))}</span></div><h3>${storyPhoto(a,"thumb")}${E(a.title)}</h3></button><div class="row meta"><button data-a="detail" data-id="${idx}">${E(a.src)}${multi?' · '+(g.links.length-1)+' related':''}</button>${chipFor(a)}${icon('save','saved',saved?'Remove bookmark':'Save story',a.id,saved?'sel':'')}</div></article>`;
}
function feed(){
 const w=user.watch.find(x=>x.id===listId);
 $('content').innerHTML=(w?`<div class="row between note info"><b>${E(w.name)}</b>${B('unlist','Clear','text')}</div>`:'')+
 `<div class="row search">${I('search',18)}<input type="search" aria-label="Search stories and outlets" id="needle" value="${E(needle)}" placeholder="Search stories and outlets"></div>`+
 chips(tags.map(t=>[t,t]),filter,'filter')+'<div id="results"></div>';
 $('needle').oninput=()=>{needle=$('needle').value;limit=35;results()};results();
}
function results(){
 const w=user.watch.find(x=>x.id===listId),q=norm(needle);shown=[];
 const list=(tab==='saved'?Object.keys(user.saved).map(id=>byId[id]).sort((a,b)=>b.date-a.date):items)
 .filter(a=>a.flags.includes(filter)&&(!w||match(a,w))&&(!q||searchable(a).includes(q)||norm(a.src).includes(q)));
 const groups=group(list);
 $('results').innerHTML=`<div class="row wrap between small"><span>${num(list.length,'link')} · ${num(groups.length,'group')}</span>${q?B('keepSearch','Watch phrase','text','','watch'):''}${B('add','Add link','text','','plus')}</div>`+
 (groups.length?groups.slice(0,limit).map(g=>card(g)).join(''):empty(tab==='saved'?'No saved stories match. Use the bookmark on a headline.':'No matches. Try All or a shorter search.'))+
 (groups.length>limit?B('more','Show more','btn full'):'');
}
function detail(g,stay=false){
 currentGroup=g;
 const a=g.a,saved=!!user.saved[a.id];
 openSheet('detail','Story details',panel(`<div class="row between"><span class="tag">${E(a.topic)}</span><small>${E(format(a.t,true))}</small></div><p class="small">${E(a.src)}</p>${storyPhoto(a,"detailPhoto")}<h2>${E(a.title)}</h2>${matchWhere(a,current())}${storyNote(a,current())}${sentimentRow(a)}<p id="english" class="small"></p><div class="row wrap">${link(a.direct||a.url,'Read original')+B('translate','Translate','text',a.id,'globe')}</div><hr><div class="row between wrap">${B('save',saved?'Saved':'Save','text',a.id,saved?'check':'saved')+B('share','Share','text',a.id,'share')}</div>`)+
 (g.links.length>1?panel('<h3>Coverage timeline</h3><p class="small">Related by wording, timing or route. Check sources to confirm.</p>'+g.links.slice(1).map(x=>row('related',x.title,x.src+' · '+format(x.t,true),x.id,badge(x))).join('')):'')+
 panel('<small>'+E(a.manual?'Added from a shared link':('First seen '+format(a.first,true)+' · '+(a.origin||data.log?.[a.f]?.name||'Feed')))+'. Headline tags are estimates.</small>'),stay);
 if(a.es&&automatic)translate(a);
}
let translating=null;
function translate(a){
 const id=++transId;translating=a;$('english').textContent='Trying on-device Spanish to English…';
 Phone.translate(a.title,id);setTimeout(()=>translated(id,''),12000);
}
function translated(id,t){
 if(id!==transId||!$('english')||translating!==currentGroup?.a)return;
 transId++;
 $('english').innerHTML=t?`<b>English · Android</b><br>${E(t)}`:'On-device translation unavailable. Opening Google Translate sends this headline to Google. '+link('https://translate.google.com/?sl=es&tl=en&op=translate&text='+encodeURIComponent(translating.title),'Open Google Translate');
}
function save(id){
 const a=byId[id];if(!a)return;
 if(user.saved[id]){
  if(user.reviews[id]&&!user.manual[id])user.manual[id]={...archived(a),manual:false};
  delete user.saved[id];toast('Bookmark removed')
 }else{user.saved[id]=archived(a);toast('Saved on this phone')}
 persist();if(modal==='detail')detail(currentGroup,true);else render();
}
function addLink(s=''){
 const url=(s.match(/https:\/\/[^\s]+/)||[''])[0];
 openSheet('add','Add a missed story',panel(input('url','HTTPS article link',url)+input('headline','Headline',s.replace(url,'').trim())+input('outlet','Publisher','','Defaults to website name')+
 '<label>Publication date, if known<input type="date" id="published"></label>'+box('spanish','Spanish coverage',false)+B('submitLink','Save link','btn primary full')));
}
function submitLink(){
 const url=$('url').value.trim(),title=$('headline').value.trim();if(!valid(url)||!title)return toast('Enter an HTTPS link and a headline');
 const t=$('published').value?new Date($('published').value+'T12:00:00').valueOf():0;
 const raw={url,title,t,first:Date.now(),src:$('outlet').value.trim()||new URL(url).hostname,es:$('spanish').checked,f:-1,manual:true};
 const a=annotate(raw);if(!byId[a.id])user.manual[a.id]=raw;user.saved[a.id]=archived(byId[a.id]||a);
 persist();indexRows();nav('saved');toast('Saved to your archive');
}
function settings(stay=false){
 const [busy,i,n,err,hours,enabled]=status();
 openSheet('settings','Settings',panel(row('sources','Source checks',data.checked?'Last check '+format(data.checked,true):'No checks yet')+row('refresh','Refresh coverage','Check KC sources now')+row('add','Add a missed story','You can also share links to CivicLede from Android'))+
 panel(`<h3>Alerts & briefing</h3>${select('hours','Background refresh',[[0,'Off · manual only'],[1,'About hourly'],[3,'About every 3 hours'],[6,'About every 6 hours']],hours)}
 <p class="small">Android schedules checks when connected. Delays are possible. A first check can transfer about 14 MB before compression. Older results are reused between checks. Watchlist alerts start after the first check.</p>
 ${box('morning','Notify me on the first check from 7 AM to 2 PM',user.brief)}
 ${box('showPhotos','Show publisher photos',user.photos!==false)}
 <p class="small">Visible stories can load images from publishers and their image hosts. Photos use data and are cached temporarily in memory.</p>
 ${box('auto','Try on-device translation when opening Spanish stories',automatic)}
 <p class="small">On-device translation needs a supported Android language service. External translation opens only by request.</p>
 ${!enabled&&hours?'<p class="note">Notifications are disabled. Enable them in Android settings.</p>':''}
 ${B('apply','Save settings','btn primary full')}`)+
 panel('<h3>CivicLede 1.6 · Beta</h3><p class="small">Personal, noncommercial news reader. Uses public RSS, YouTube and Google News. Extra watchlist searches send phrases to Google only if enabled. Machine estimates and notes stay local. External links open in your browser. Up to 6,500 headlines or 30 days are retained. Available publisher text is cached locally up to 7 MB and cleared after ten days at the next refresh. For some Beacon links the app checks the public article page. Bookmarks keep the rating and link separately. Coverage may be incomplete. Check original reporting.</p>'+method()),stay);
}
function sources(stay=false){
 const list=data.log||[],ok=list.filter(x=>x.recent).length;
 const source=x=>`<div class="line"><div class="grow"><b>${E(x.name)}</b><small>${E(x.route)} · ${E(x.issue||x.count+' items')}${x.latest?' · Latest '+E(new Date(x.latest).toLocaleDateString('en-US')):''}</small>${(x.issue||x.cached)&&x.last?'<small>Last success '+E(format(x.last,true))+'</small>':''}${x.home?link(x.home,'Open publisher'):''}</div><span class="status ${x.recent?'':'warn'}">${x.recent?x.recent+' recent':x.issue?'Check':'Stale'}</span></div>`;
 openSheet('sources','Source checks',panel(`<h3>${ok} of ${list.length} with recent items</h3><p class="small">Recent means a publication date within 10 days of a check. Checks include overlapping searches and cached results. A search can include unrelated results or miss a story. If a source goes quiet, use its publisher link to check directly.</p>${B('refresh','Check now','btn primary full','','refresh')}`)+
 (ok<list.length?title('Needs attention')+panel(list.filter(x=>!x.recent).map(source).join('')):'')+
 [...new Set(list.filter(x=>x.recent).map(x=>x.group))].map(g=>title(g)+panel(list.filter(x=>x.group===g&&x.recent).map(source).join(''))).join(''),stay);
}
function reportRows(){
 const w=user.watch.find(x=>x.id===rptId);
 const all=[...new Map([...Object.values(user.saved),...items].map(a=>[a.id,a])).values()];
 const list=all.filter(a=>(!w||match(a,w))&&a.t<=Date.now()&&a.t>Date.now()-rptDays*DAY);
 const stats=breakdown(list,w,user.reviews);
 return {w,list,stats};
}
function bars(tuples,max){
 return tuples.map(([k,n])=>`<div class="row between stat"><span>${E(k)}</span><span>${n}</span></div><progress value="${n}" max="${max||1}" aria-label="${E(k)}"></progress>`).join('');
}
function insights(){
 const {w,list,stats:s}=reportRows();
 const m=machineStats(list,w);const part=Date.now()-rptDays*DAY/2;
 const curr=list.filter(a=>a.t>part),prior=list.length-curr.length;
 const human=list.filter(a=>user.reviews[a.id]?.kind&&user.reviews[a.id].kind!=='Unverified');
 const userKinds=tally(human.map(a=>user.reviews[a.id].kind));
 return panel(select('rptSelect','Report scope',[['','All coverage'],...user.watch.map(w=>[w.id,w.name])],rptId)+chips([1,7,14,30].map(n=>[n,n===1?'24 hours':n+' days'] ),rptDays,'period')+`<div class="row wrap">${B('csv','CSV','btn grow','','down')+B('html','Report','btn grow primary','','down')}</div>`)+
 metrics([[list.length,'Dated links'],[s.outlets.length,'Outlets'],[m.manual,'Reassigned']])+
 (list.length?title('Coverage sentiment')+panel('<p class="small">'+(m.n-m.manual)+' automatic · '+m.manual+' reassigned · Beta</p><p class="small">'+m.sources.map(([k,v])=>v+' '+k.toLowerCase()).join(' · ')+'</p>'+bars(m.totals,m.n)+B('estimates','See ratings','btn full','','gauge')+method()):'')+
 (w?B('hits','Open matching stories','btn full',w.id,'feed'):'')+
 (!list.length?empty('No dated coverage in this period. Try a wider date range.'):'')+
 (s.messages.length?title('Key message inclusion')+panel(s.messages.map(([m,n,d,bad])=>`<b>${E(m)}</b><p class="small">${d?n+' of '+d+' reviewed · '+Math.round(n/d*100)+'% accurate · '+bad+' inaccurate':'No message reviews yet'}</p><progress value="${n}" max="${d||1}"></progress>`).join('')+'<small>Denominators include only explicit message reviews.</small>'):'')+
 title('Coverage over time')+panel(bars([['Earlier half',prior],['Recent half',curr.length]],Math.max(prior,curr.length))+'<p class="small">Equal time windows by publication date. Feed limits, repeats and missing days can change totals.</p>')+
 title('Topic trends')+panel(s.topics.map(([t,n])=>{const c=curr.filter(a=>a.topic===t).length;return '<div class="row between stat"><b>'+E(t)+'</b><span>'+(n-c)+' → '+c+'</span></div>'}).join('')+'<small>Earlier half → recent half</small>')+
 title('Share of coverage')+panel(bars(s.outlets.slice(0,8).map(([k,n])=>[k+' · '+(100*n/list.length).toFixed(1)+'%',n]),s.outlets[0]?.[1])||'No outlets yet')+
 (human.length?title('Reporting types')+panel(bars(userKinds,human.length)):'')+
 '<p class="small">Reports use retained dated links by publication time. Grouping does not prove syndication. Saved links may extend historical coverage.</p>';
}
function exportStats(html){
 const {w,list,stats:s}=reportRows();
 if(!list.length)return toast('No dated links in this period');
 const name=w?.name||'All coverage';
 const rows=[['Published UTC','Source','Headline','URL','Topic','Language estimate','Coverage sentiment','Automatic estimate (beta)','Rating source','Text analyzed','Word count','Reporting type','Notes','Added manually','First seen UTC',...(w?.messages||[])]];
 for(const a of list){
  let r=user.reviews[a.id]||{},p=assessment(a,w);
  rows.push([new Date(a.t).toISOString(),a.src,a.title,a.direct||a.url,a.topic,a.es?'es':'en',p.label,p.ml.label,p.human?'Manual':'Automatic',basisNames[p.ml.basis],p.ml.words,r.kind,r.note,a.manual?'Yes':'No',a.first?new Date(a.first).toISOString():'',...(w?.messages||[]).map(m=>r.checks?.[w.id]?.[m])]);
 }
 if(!html)return Phone.exportFile(csv(rows),false);
 const listOf=m=>m.map(([k,v])=>`<li>${E(k)} — ${E(v)}</li>`).join('');
 const m=machineStats(list,w);const out=`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>CivicLede · ${E(name)}</title><style>body{font:16px/1.48 system-ui;max-width:760px;color:#103343;margin:4% auto;padding:20px}h2,a{color:#006759}li{margin:6px 0}h1{border-top:6px solid #06765f;padding-top:12px}article{border-top:1px solid #ddd;padding:12px 0;break-inside:avoid}</style><b>CIVICLEDE &nbsp; / &nbsp; PERSONAL COVERAGE REPORT</b><h1>${E(name)}</h1><p>${E(format(Date.now()-rptDays*DAY,true))} – ${E(format(Date.now(),true))} · ${rptDays} days</p><h2>${list.length} links from ${s.outlets.length} outlets</h2><p>Retained links by publication date. Coverage can include repeats and omit stories. Counts do not estimate reach or public opinion.</p><h2>Topics</h2><ul>${listOf(s.topics)}</ul><h2>Outlets</h2><ul>${listOf(s.outlets)}</ul>${s.messages.length?'<h2>Message review</h2><ul>'+listOf(s.messages.map(([m,n,d,b])=>[m,n+' accurate of '+d+' assessed, '+b+' inaccurate']))+'</ul>':''}<h2>Coverage sentiment · Beta</h2><p>${m.n-m.manual} automatic estimates and ${m.manual} manual ratings. Local accuracy is unknown.</p><ul>${listOf(m.sources)}</ul><ul>${listOf(m.totals)}</ul><h2>Source links</h2>${list.map(a=>`<article>${E(format(a.t))} · ${E(a.src)} · ${E(assessment(a).label)} (${assessment(a).human?'manual':'automatic'}) · ${E(readingLabel(a))}<br><a href="${E(a.direct||a.url)}">${E(a.title)}</a></article>`).join('')}</html>`;
 Phone.exportFile(out,true);
}
function intentCheck(){
 const [dest,s]=JSON.parse(Phone.intent());
 if(Object.prototype.hasOwnProperty.call(tabs,dest))nav(dest);
 if(s)addLink(s);
 return !!(dest||s);
}
document.addEventListener('click',e=>{
 if(e.target===$('overlay')){goBack();return}
 const b=e.target.closest('button[data-a]');if(!b)return;
 const {a,id}=b.dataset;
 switch(a){
 case 'home':nav('brief');break;
 case 'tab':nav(id);break;
 case 'close':goBack();break;
 case 'refresh':refresh();if(modal==='settings')closeSheet();break;
 case 'search':nav('feed');$('needle').focus();break;
 case 'read':user.readAt=Date.now();persist();render();toast('Briefing marked as read');break;
 case 'listRead':current().readAt=Date.now();persist();view='all';render();window.scrollTo(0,0);toast('Watchlist marked as read');break;
 case 'view':view=id;pageSize=8;render();break;
 case 'nextPage':pageSize+=8;render();break;
 case 'first':saveWatch(id,true);break;
 case 'article':detail({a:byId[id],links:[byId[id]]});break;
 case 'openWatch':view='all';pageSize=8;listId=id;nav('watch',true);break;
 case 'keepSearch':edit('',needle);break;
 case 'estimates':showEstimates();break;
 case 'moreRatings':estimateLimit+=40;showEstimates(true);break;
 case 'sentiment':sentiment(id);break;
 case 'tone':{const [key,num]=id.split(':');record(key,tones[num]);break}
 case 'resetTone':record(id,'');break;
 case 'settings':settings();break;
 case 'sources':sources();break;
 case 'apply':
  user.photos=$('showPhotos').checked;automatic=user.auto=$('auto').checked;user.brief=$('morning').checked;persist();
  Phone.schedule(Number($('hours').value));closeSheet();toast('Settings saved');break;
 case 'filter':
  filter=id;limit=35;
  document.querySelectorAll('[data-a=filter]').forEach(x=>x.classList.toggle('on',x===b));results();break;
 case 'more':limit+=35;results();break;
 case 'detail':detail(shown[+id]);break;
 case 'related':detail({a:byId[id],links:[byId[id]]},true);break;
 case 'save':save(id);break;
 case 'share':Phone.share(byId[id].title+'\n'+ (byId[id].direct||byId[id].url));break;
 case 'translate':translate(byId[id]);break;
 case 'review':review(id);break;
 case 'submitReview':submitReview(id);break;
 case 'clearReview':if(b.textContent==='Confirm deletion'){const r=user.reviews[id];if(r?.tone){r.note='';r.kind='Unverified';r.checks={}}else delete user.reviews[id];persist();closeSheet()}else b.textContent='Confirm deletion';break;
 case 'add':addLink();break;
 case 'submitLink':submitLink();break;
 case 'new':edit('');break;
 case 'edit':edit(id);break;
 case 'saveWatch':saveWatch(id);break;
 case 'deleteWatch':
  if(b.textContent==='Confirm removal'){
    user.watch=user.watch.filter(x=>x.id!==id);if(rptId===id)rptId='';if(listId===id)listId='';persist();closeSheet();
  }else b.textContent='Confirm removal';break;
 case 'hits':listId=id;filter='All';limit=35;needle='';nav('feed',true);break;
 case 'unlist':listId='';feed();break;
 case 'report':rptId=id;nav('insights');break;
 case 'period':rptDays=Number(id);render();break;
 case 'csv':case 'html':exportStats(a==='html');break;
 }
});
document.addEventListener('change',e=>{if(e.target.id==='rptSelect'){rptId=e.target.value;render()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')goBack()});
function boot(){
 user={...user,...JSON.parse(Phone.get()||'{}')};automatic=!!user.auto;
 if(!user.schema||user.schema<13){
  const stock=JSON.parse(JSON.stringify(initial));
  if(!user.watch.some(w=>w.id==='roads'))user.watch.unshift(stock[0]);
  for(const w of user.watch){
   const base=stock.find(x=>x.id===w.id);
   w.pin=w.pin??base?.pin??true;w.mode=w.mode??(w.alert?'soon':'');w.messages=w.messages||[];
   if(base&&((w.name==='Public works'&&w.terms.join('|')==='public works|sewer|water main|snowplow|trash collection|potholes|storm debris|stormwater|flooding|obras públicas|basura|inundaciones')||(w.name==='Utility service'&&w.terms.join('|')==='gas leak|Kansas Gas Service|utility rates|power outage|rate increase|fuga de gas|corte de agua'))){w.name=base.name;w.terms=[...new Set([...w.terms,...base.terms])]}
  }
  user.schema=13;
 }
 if(user.schema===13||user.schema===14){user.schema=15;persist()}
 reload();render();
 if(!intentCheck()&&!user.hello){
  persist();
  openSheet('welcome','Welcome to CivicLede',panel(`<h2>Kansas City · Version 1.6 beta</h2><p>Read your local briefing, follow a topic or save coverage for later.</p><p class="small">Your phone rates article text when available, then falls back to the summary or headline. Tap a rating for details or to change it. Ratings are experimental. Check original sources. Photos load as you scroll. You can turn them off in Settings. The first refresh uses public feeds and can take a minute. Background checks are off. You can turn them on in Settings.</p>${B('start','Get my briefing','btn primary full','','next')}`));
 }
 if(status()[0])waitForData();
 else if(user.hello&&modal!=='welcome'&&!modal&&(!data.checked||data.format!==16||Date.now()-data.checked>3600000))refresh();
}
document.addEventListener('click',e=>{if(e.target.closest('[data-a=start]')){user.hello=true;persist();nav('brief')}});
