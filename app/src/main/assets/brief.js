'use strict';
Object.assign(paths,{
 road:'M3 6h18v9H3zM4 14l7-8m0 9 8-9M6 15v6m12-6v6M6 3v3m12-3v3',
 pw:'M2 5h12v12H2zm12 4h5l3 4v4h-8M9 18a2 2 0 1 1-4 0 2 2 0 1 1 4 0m11 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
 ut:'M8 3v6m8-6v6M5 9h14v2a7 7 0 0 1-14 0zM12 18v4',
 bell:'M4 17h16l-2-4V9a6 6 0 0 0-12 0v4zM10 20q2 3 4 0',
 right:'M3 12h18m-6-6 6 6-6 6',back:'M15 5l-7 7 7 7',
 gauge:'M3 18a10 10 0 1 1 18 0zM11 15l6-6'
});
let view='all',pageSize=8;
const current=()=>user.watch.find(w=>w.id===listId);
const hits=w=>items.filter(a=>match(a,w));
const pinned=()=>user.watch.filter(w=>w.pin&&active(w));
const matchName=(a,w)=>w.terms.find(x=>mention(searchable(a),x))||a.topic;
const buttonRow=(act,id,label)=>`<button class="readrow row between" data-a="${act}" data-id="${E(id)}">${E(label)}${I('right',18)}</button>`;
function rank(g,ws){
 const a=g.a,age=Math.max(0,(Date.now()-a.date)/3600000);
 let boost=0;
 for(const w of ws)boost=Math.max(boost,match(a,w)?6:Math.max(0,similarity(a,w))*2);
 return a.score+boost+Math.min(9,3*(outlets(g.links).size-1))-Math.min(16,age/12)-(a.manual?0:a.local?0:3);
}
function order(gs,ws){
 for(const g of gs)g.priority=rank(g,ws);
 return gs.sort((a,b)=>b.priority-a.priority||b.a.date-a.a.date);
}
function watchRow(w,full=false){
 const list=hits(w),fresh=list.filter(a=>unread(a,w)),n=fresh.length;
 const a=order(group(fresh),[])[0]?.a;
 const key={roads:'road',pw:'pw',ut:'ut',ug:'mark'}[w.id]||'watch';
 const text=!active(w)?w.paused?'Paused':'Ended':a?(routeOf(a)?'I-'+routeOf(a)+' · '+a.src:matchName(a,w)+' · '+a.src):'No new coverage';
 return `<div class="wline row"><button data-a="openWatch" data-id="${E(w.id)}" class="row grow"><span class="tile ${key}">${I(key,25)}</span><span class="grow"><b>${E(w.name)}</b><small>${E(text)}</small></span>${n&&active(w)?'<span class="pill '+key+'">'+n+' new</span>':''}${I('next',16)}</button>${full?icon('edit','edit','Edit '+w.name,w.id):''}</div>`;
}
function brief(){
 const ws=pinned(),scope=items.filter(a=>!a.sector&&(a.local||a.manual||ws.some(w=>match(a,w))));
 const fresh=scope.filter(a=>unread(a)&&(!user.readAt||a.date>Date.now()-7*DAY));
 const gs=order(group(fresh.length?fresh:scope.slice(0,500)),ws),lead=gs[0];
 let top='';
 if(lead){
  const g=group([lead.a,...scope.filter(a=>a!==lead.a&&Math.abs(lead.a.date-a.date)<=5*DAY)])[0];g.links.sort((a,b)=>b.date-a.date);g.a=g.links[0];
  const idx=shown.push(g)-1,c=changes(g);
  const other=gs.find(x=>x.a.topic!==g.a.topic&&x.a.publicWork&&x.a.score>=7&&!g.links.includes(x.a));
  const note=fresh.length?c.line:'Your briefing is up to date. This is a recent story from your cache.';
  const extra=fresh.length&&other?`<button class="also" data-a="detail" data-id="${shown.push(other)-1}"><b>Also from ${E(other.a.src)}</b> · ${E(other.a.title)} ${badge(other.a)}</button>`:'';
  top=`<article class="panel mainstory"><span class="tag">${fresh.length?(user.readAt?'Since your last read':'Past 24 hours'): 'Caught up'}</span><button class="headline" data-a="detail" data-id="${idx}">${storyPhoto(g.a,"wide")}${E(g.a.title)}</button>${chipFor(g.a)}${storyNote(g.links.find(a=>a.copy)||g.a)}<p>${E(note)}</p>${extra}${buttonRow('detail',idx,g.links.length>1?'Read '+num(g.links.length,'related report'):'Read coverage · '+g.a.src)}</article>`;
 }else top=panel('<h2>'+(status()[0]?'Checking KC sources…':'Build your briefing')+'</h2><p>New reports from local outlets and your pinned watchlists will appear here.</p>'+B('refresh','Check sources','btn primary full','','refresh')+B('sources','View source checks','text full'));
 const limited=data.log?.filter(x=>!x.recent)||[];
 return (data.checked&&data.time!==data.checked?'<button class="note" data-a="sources">Last refresh failed. Showing cached headlines. Check sources.</button>':'')+top+
 title('Your watchlists',B('tab','View all','text','watch'))+(ws.length?'<div class="panel watchbox">'+ws.map(w=>watchRow(w)).join('')+'</div>':B('tab','Pin a watchlist','btn full','watch'))+
 (items.length?B('read','Mark briefing as read','text full markread','','check'):'')+
 `<div class="row between foot">${B('sources',data.time?'Checked '+ago(data.time)+(limited.length?' · '+limited.length+' gaps':''):'Source checks','text')+B('refresh','Refresh','text','','refresh')}</div>`;
}
function timeline(g,w){
 const a=g.a,idx=shown.push(g)-1,c=changes(g,w),n=g.links.length;
 return `<article class="panel story"><div class="row between"><span class="tag gold">● &nbsp;${E(c.status)}</span>${icon('save','saved',user.saved[a.id]?'Unsave':'Bookmark',a.id,user.saved[a.id]?'sel':'')}</div>
 <button class="headline" data-a="detail" data-id="${idx}">${storyPhoto(a,"thumb")}${E(a.title)}</button>${chipFor(a)}${matchWhere(a,w)}${storyNote(a,w)}
 <div class="muted">${num(n,'report')} &nbsp; · &nbsp; ${num(c.count,'outlet')} &nbsp; · &nbsp; ${a.t?'Updated ':'Seen '}${E(ago(a.date))}</div>
 <div class="delta"><b>What changed</b>${E(c.line)}</div>
 ${n>1?'<h3>Coverage timeline</h3>':''}
 <div class="timeline">${g.links.slice(0,3).map(x=>`<button data-a="article" data-id="${x.id}"><span class="row between"><b>${E(x.src)}</b><small>${x.t?'':'Seen '}${E(ago(x.date))}</small></span>${n>1?E(x.title):'Open report'} ${n>1?badge(x):''}</button>`).join('')}</div>
 ${buttonRow('detail',idx,n>1?'View all '+num(n,'report'):'Read report')}</article>`;
}
function watch(){
 const w=current();
 if(!w){
  const lists=user.watch.slice().sort((a,b)=>Number(!!b.pin)-Number(!!a.pin));
  return `<div class="row between"><h3>Your watchlists</h3>${B('new','New watchlist','btn primary','','plus')}</div>`+
   [true,false].map(x=>lists.some(w=>!!w.pin===x)?title(x?'Pinned':'Other watchlists')+'<div class="panel watchbox">'+lists.filter(w=>!!w.pin===x).map(w=>watchRow(w,true)).join('')+'</div>':'').join('')+
   '<p class="small">New counts are matching links since your last read. The first view uses the past 24 hours.</p>'+B('settings','Background checks & alerts','btn full','','settings');
 }
 const list=hits(w),n=list.filter(a=>unread(a,w)).length,spike=surge(list);
 const subset=view==='saved'?Object.keys(user.saved).map(id=>byId[id]).filter(a=>match(a,w)).sort((a,b)=>b.date-a.date):list;
 const gs=group(subset).filter(g=>view!=='unread'||g.links.some(a=>unread(a,w)));
 // Prioritize developing stories among recent items. Keep older results chronological.
 const today=gs.filter(g=>g.a.date>Date.now()-DAY);
 const sorted=order(today,[]).concat(gs.slice(today.length));
 return chips([['all','All stories'],['unread','Unread · '+n],['saved','Saved']],view,'view')+
 (!active(w)?'<div class="note">Tracking is inactive. You can still browse matches.</div>':'')+
 (spike?'<div class="note"><b>Unusual volume</b> · '+E(spike)+'</div>':'')+
 (sorted.length?sorted.slice(0,pageSize).map(g=>timeline(g,w)).join(''):empty('No matching reports here. Try All stories or edit this watchlist.'))+
 (gs.length>pageSize?B('nextPage','More stories','btn full'):'')+
 B('listRead','Mark watchlist as read','text full',w.id,'check')+
 '<div class="row between wrap">'+B('edit','Edit watchlist','text',w.id,'edit')+B('report','View insights','text',w.id,'insights')+'</div>';
}
function edit(id,query=''){
 const w=user.watch.find(x=>x.id===id)||{name:query,terms:query?[query]:[],messages:[],pin:true};
 openSheet('edit',id?'Edit watchlist':'New watchlist',panel(
 input('wname','Name',w.name,'Trash & recycling')+input('terms','Any phrase · one per line',w.terms.join('\n'),'trash carts\nrecycling carts',true)+
 select('mode','Alerts',[['','Off'],['soon','Next scheduled check'],['digest','Morning digest']],w.mode||'')+
 box('pin','Pin to briefing',w.pin)+
 '<details><summary>Refine matches & scheduling</summary>'+
 input('must','Also require all phrases',(w.must||[]).join('\n'),'One phrase per line',true)+input('not','Exclude any phrase',(w.not||[]).join('\n'),'One phrase per line',true)+
 input('places','Place names · match any',(w.places||[]).join('\n'),'KCK\nWyandotte County',true)+
 select('lang','Language estimate',[['','English & Spanish'],['en','English'],['es','Spanish']],w.lang)+
 '<label>Track through (optional)<input id="until" type="date" value="'+E(w.until)+'"></label>'+
 box('paused','Pause briefing and alerts',w.paused)+box('remote','Also search Google News during refresh',w.remote)+
 '<p class="small">Optional search sends up to six “any” phrases with Kansas City to Google. Filters and notes stay local. Results can enter the shared feed on this phone.</p>'+
 input('messages','Campaign messages · one per line',w.messages.join('\n'),'Optional',true)+'</details>'+
 B('saveWatch','Save watchlist','btn primary full',id)+(id?B('first','Move to top','text full',id)+B('deleteWatch','Remove watchlist','btn danger full',id):'')));
}
function saveWatch(id,first=false){
 const w={...user.watch.find(x=>x.id===id),id:id||Date.now().toString(36)};
 for(const key of ['terms','must','not','places','messages'])w[key]=[...new Set($(key).value.split('\n').map(t=>t.trim()).filter(t=>norm(t)))];
 for(const key of ['until','mode','lang'])w[key]=$(key).value;
 for(const key of ['pin','paused','remote'])w[key]=$(key).checked;
 w.name=$('wname').value.trim();
 if(!w.name||!w.terms.length)return toast('Add a name and at least one phrase');
 if(w.messages.some(k=>Object.hasOwnProperty.call(Object.prototype,k)))return toast('Please reword the message');
 if(first){w.pin=true;user.watch=[w,...user.watch.filter(x=>x.id!==id)]}
 else if(id)user.watch=user.watch.map(x=>x.id===id?w:x);else user.watch.push(w);
 persist();closeSheet();if(w.mode&&(!status()[4]||!status()[5]))settings();
}
