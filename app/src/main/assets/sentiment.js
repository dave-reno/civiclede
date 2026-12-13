'use strict';
const tones=['Positive','Neutral','Negative','Mixed','Undetermined'];
const cachedRatings=new WeakMap();
// Automatic ratings are recomputed on fresh imports. Keep edits for an unchanged headline.
function assessment(a){
 let ml=cachedRatings.get(a);
 if(!ml||ml.title!==a.title){
  ml=estimateText(a);cachedRatings.set(a,ml);
 }
 const edit=user.ratings[a.id];
 const human=!!edit&&edit.title===a.title&&tones.includes(edit.label);
 return {human,ml,label:human?edit.label:ml.label};
}
function badge(a){
 const r=assessment(a);
 return `<span class="rating r${tones.indexOf(r.label)}"><i></i>${E(r.label)}${r.human?' · Yours':''}</span>`;
}
function chipFor(a){
 return `<button class="chipFor" data-a="sentiment" data-id="${a.id}" aria-label="Sentiment · ${E(assessment(a).label)} · ${E(a.title)}">${badge(a)}<span class="basis">${E(basisShort[assessment(a).ml.basis])}</span></button>`;
}
function sentimentRow(a){
 const r=assessment(a);
 return `<button class="ratingRow row" data-a="sentiment" data-id="${a.id}"><span class="grow"><b>Sentiment</b><small>${E(readingLabel(a))}</small></span>${badge(a)}${I('next',15)}</button>`;
}
function method(){
 return `<details><summary>How sentiment works</summary><p class="small">CivicLede uses the best available text for each report. It checks publisher article text first, then a summary, then the headline. Feed articles may be shorter than the online version. The app scores English and Spanish on this phone.</p>
 <p class="small">The model uses logistic regression, the English VADER lexicon, Spanish DAL and news vocabulary. Positive and negative sentences count equally in opposite directions. If both sides reach 20%, the rating is Mixed. Otherwise a lead of 15 percentage points gives Positive or Negative. Smaller differences give Neutral.</p>
 <p class="small">Experimental. The model matched 63.9% of 1,000 English test headlines. Article, summary, Spanish and KC accuracy are unknown. This estimates wording and events. It cannot measure public opinion, intent or blame. Check the source. Your changes stay on this phone unless you export a report.</p>
 ${link('https://aclanthology.org/S07-1013/','SemEval · Affective Text')+link('https://github.com/cjhutto/vaderSentiment','VADER')+link('https://github.com/abcsds/sdal','Spanish DAL')}</details>`;
}
let ratingContext=null;
function sentiment(id){
 const a=byId[id];if(!a)return;
 ratingContext=a;
 const r=assessment(a);
 const explanation=r.ml.label==='Undetermined'?'There’s too little readable text to score.':
  r.ml.label==='Mixed'?'The text contains both favorable and adverse language.':
  r.ml.label==='Neutral'?'The model found no clear positive or negative tone.':
  r.ml.label==='Positive'?'The wording suggests a favorable outcome or reaction.':'The wording suggests harm, loss or criticism.';
 openSheet('sentiment','Sentiment',
 panel(`<p class="sourceLine">${link(a.direct||a.url,a.src)}</p><h3>${E(a.title)}</h3>
 <div class="row between scoreLine">${badge(a)}<small>${r.human?'Your rating':'Automatic · Beta'}</small></div>
 <div class="toneInfo"><b>${E(readingLabel(a))}</b>${r.human?'<p>Automatic estimate · '+E(r.ml.label)+'</p>':''}<p>${E(explanation)}</p>
 ${r.ml.clues.length?'<small>Words considered · '+E(r.ml.clues.join(', '))+'</small>':''}${readingNote(a)}</div>
 <details class="ratingEdit"><summary>Change rating</summary><div class="row wrap">${tones.map((v,i)=>B('tone',v,'btn'+(r.label===v?' primary':''),id+':'+i)).join('')}</div></details>
 ${r.human?B('resetTone','Restore automatic rating','text full',id):''}`)+
 panel(method())+B('review','Notes & campaign checks','text full',id,'edit'));
}
function record(id,label){
 const a=byId[id];if(!a||ratingContext?.title!==a.title){closeSheet();return toast('Headline changed. Open it again to rate it.')}
 const old=user.ratings[id];
 if(label)user.ratings[id]={title:a.title,label,at:Date.now()};else delete user.ratings[id];
 if(!persist()){if(old)user.ratings[id]=old;else delete user.ratings[id];return}
 const parent=historyStack[historyStack.length-1]?.kind;
 if(parent==='detail'&&currentGroup){
  historyStack.pop();detail(currentGroup,true);
 }else if(parent==='estimates'){
  historyStack.pop();showEstimates(true);
 }else closeSheet();
 toast(label?'Rating saved on this phone':'Automatic rating restored');
}
function machineStats(list){
 const values=list.map(a=>assessment(a));
 return {sources:tally(values.map(x=>basisNames[x.ml.basis])),totals:tally(values.map(x=>x.label)),manual:values.filter(x=>x.human).length,n:values.length};
}
let estimateLimit=40;
function showEstimates(stay=false){
 if(!stay)estimateLimit=40;
 const {list}=reportRows();
 openSheet('estimates','Coverage sentiment',panel(list.slice(0,estimateLimit).map(a=>{
  const r=assessment(a);return row('sentiment',a.title,a.src+' · '+readingLabel(a),a.id,badge(a));
 }).join('')+(estimateLimit<list.length?B('moreRatings','Show more','btn full'):'')),stay);
}
function review(id){
 const a=byId[id],r=user.reviews[id]||{};
 let m='';
 for(const w of user.watch)if(w.messages.length&&match(a,w)){
  m+=panel('<h3>'+E(w.name)+'</h3><p class="small">Check the original before marking accuracy.</p>'+w.messages.map((t,i)=>(mention(searchable(a),t)?'<small class="matchNote">Phrase found in '+E(mention(a.text,t)?'headline':basisNames[basisOf(a)].toLowerCase())+' · verify context</small>':'')+select('m_'+w.id+'_'+i,t,[['','Unreviewed'],['Included','Included accurately'],['Inaccurate','Inaccurate'],['Absent','Absent']],r.checks?.[w.id]?.[t])).join(''));
 }
 const legacy=Object.entries(user.decisions).filter(([key])=>key.startsWith(id+'|')).map(([,v])=>v);
 if(r.tone&&!legacy.some(x=>x.target===r.target))legacy.push(r);
 const archive=legacy.length?'<details><summary>Earlier reviews · archived</summary>'+legacy.map(x=>'<p>'+E(x.target)+' · '+E(x.tone)+'</p>').join('')+'<small>'+E([r.evidence,r.speaker,r.second].filter(Boolean).join(' · '))+'</small></details>':'';
 openSheet('review','Notes & campaign checks',panel('<b>'+E(a.title)+'</b><p>'+link(a.direct||a.url,a.src)+'</p>'+select('kind','Reporting type',['Unverified','Original','Follow-up','Reprint','Official release'].map(x=>[x,x]),r.kind)+input('note','Notes or original publisher',r.note,'Optional',true)+archive)+m+
 B('submitReview','Save notes','btn primary full',id)+(user.reviews[id]?B('clearReview','Clear notes and campaign checks','btn danger full',id):''));
}
function submitReview(id){
 const r=user.reviews[id]||{checks:{}};
 for(const key of ['note','kind'])r[key]=$(key).value.trim();
 r.checks=r.checks||{};
 for(const w of user.watch)if($('m_'+w.id+'_0')){
  const checks=Object.create(null);
  w.messages.forEach((t,i)=>{const v=$('m_'+w.id+'_'+i)?.value;if(v)checks[t]=v});
  r.checks[w.id]=checks;
 }
 user.reviews[id]=r;user.saved[id]=archived(byId[id]);if(persist()){closeSheet();toast('Notes and story saved')}
}
