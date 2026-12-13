'use strict';
// Scores and search indices are per story. A cluster never lends text to another publisher.
const basisNames={article:'Article text',page:'Article page',partial:'Partial article',summary:'Publisher summary',headline:'Headline only'};
const basisShort={article:'Article',page:'Article',partial:'Partial',summary:'Summary',headline:'Headline'};
const basisOf=a=>a.copy? a.basis||'summary':a.snapshot?.basis||'headline';
const wordCount=s=>(s.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu)||[]).length;
const readingIndex=new WeakMap();
function searchable(a){
 if(!readingIndex.has(a))readingIndex.set(a,a.copy?a.text+' | '+norm(a.copy):a.text);
 return readingIndex.get(a);
}
function splitNews(s){
 const seen=new Set(),sentences=[];
 for(const part of s.split(/\n+|(?<=[.!?])\s+(?=[“"‘'¿¡A-ZÁÉÍÓÚÜÑ0-9])/u)){
  const v=part.trim();
  if(!v)continue;
  const last=sentences.length-1;
  if(last>=0&&/(?:\b(?:Mrs?|Ms|Dr|Prof|Rep|Sen|St|Ave|Sr|Jr|Gov|Dept|Mo|Kan|Sra|Srta|EE|UU|EEUU|U\.S|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sept?|Oct|Nov|Dec)|\b[A-Z])\.$/i.test(sentences[last].slice(-13)))sentences[last]+=' '+v;
  else sentences.push(v);
 }
 return sentences.filter(t=>{
  const sig=norm(t);if(!sig||seen.has(sig)||!/[a-záéíóúñü]/i.test(t))return false;
  seen.add(sig);return true;
 });
}
function languageOf(t,es){
 // Mixed-language outlets may publish the English and Spanish versions together.
 const low=t.toLowerCase();
 const spanish=(low.match(/\b(?:la|el|los|las|una|para|del|por|en|que|con|tras|según|una|un|como|está|fue|sus|también|sobre|cachorro|adoptado|muere|motociclista|vecinos|adoptada)\b|[ñáéíóú¿¡]/g)||[]).length;
 const english=(low.match(/\b(?:the|is|that|has|have|an|and|was|with|of|said|from|after|on|this|their|at|for|to|in)\b/g)||[]).length;
 if(spanish>english)return true;
 if(english>spanish)return false;
 return es;
}
function estimateText(a){
 if(!a.copy&&a.snapshot&&a.snapshot.title===a.title)return a.snapshot;
 const headline=()=>({...classifyHeadline(a.title,a.es),basis:'headline',words:wordCount(a.title),title:a.title});
 if(!a.copy)return headline();
 const counts={Positive:0,Negative:0,Neutral:0,Mixed:0};
 let n=0;
 const clues=new Map();
 for(const line of splitNews(a.copy)){
  const r=classifyHeadline(line,languageOf(line,a.es));
  if(r.label==='Undetermined')continue;
  counts[r.label]++;n++;
  for(const key of r.clues)clues.set(key,(clues.get(key)||0)+1);
 }
 if(!n)return headline();
 // Equal sentence weights. Mixed contributes one half to each polarity.
 const pos=counts.Positive+.5*counts.Mixed,neg=counts.Negative+.5*counts.Mixed;
 const mean=(pos-neg)/n;
 const label=Math.min(pos,neg)/n>=.20?'Mixed':mean>=.15?'Positive':mean<=-.15?'Negative':'Neutral';
 return {label,counts,n,words:wordCount(a.copy),basis:basisOf(a),title:a.title,
  clues:[...clues].sort((x,y)=>y[1]-x[1]).slice(0,5).map(x=>x[0])};
}
function readingLabel(a){
 const m=assessment(a).ml;
 return basisNames[m.basis]+' · '+num(m.words,'word');
}
function archived(a){
 // Neither publisher bodies nor summaries enter bookmarks or exported reports.
 const {copy,basis,copyUrl,copyAt,pageChecked,...bookmark}=a;
 if(copy)bookmark.snapshot=assessment(a).ml;
 return bookmark;
}
function readingNote(a){
 const r=assessment(a).ml;
 if(!r.n)return '<p class="scopeNote">No additional publisher text was available for this rating.</p>';
 const mix=['Positive','Neutral','Negative','Mixed'].filter(t=>r.counts[t]).map(t=>r.counts[t]+' '+t.toLowerCase()).join(' · ');
 const source=r.basis==='article'?'Text provided in the publisher’s feed. It may be shorter than the web version.':
 r.basis==='page'?'Text extracted from the publisher’s article page.':
 r.basis==='partial'?'The available article was cut short. Only the available portion was analyzed.':'Based on the publisher’s short description.';
 return `<div class="scopeNote"><b>${num(r.n,'sentence')} analyzed</b><p>${E(mix)}</p>${E(source)}${a.snapshot&&!a.copy?' This is a saved estimate.':''}</div>`;
}
function excerpt(a,w){
 if(!a.copy)return '';
 const foundTerm=w?.terms?.find(x=>mention(searchable(a),x)&&!mention(a.text,x));
 const candidates=splitNews(a.copy).map(s=>s.replace(/^[A-ZÁÉÍÓÚÑ .,]{3,42}(?:[A-Za-z.]{0,5} )?\([A-Z0-9 ]{2,12}\)\s*[-–—]\s*/,''));
 const titleSet=new Set(norm(a.title).split(' '));
 let best='',score=-Infinity;
 for(let i=0;i<Math.min(candidates.length,foundTerm?500:7);i++){
  const line=candidates[i],t=norm(line),len=wordCount(line);
  if(len<6||t===a.text||/https?:|www\.|^share |^by |^sign up|^this story was|^follow |^copyright|^watch live|^click here|^read more/i.test(line))continue;
  const overlapping=t.split(' ').filter(x=>titleSet.has(x)).length;
  const s=(foundTerm&&mention(t,foundTerm)?500:0)+Math.min(overlapping,4)*.4-i*.7-(len>25?2:0)-(overlapping/len>.85?5:0);
  if(s>score){best=line;score=s}
 }
 if(!best)return '';
 const words=best.split(/\s+/);
 let start=0;
 if(foundTerm&&words.length>22){
  const i=words.findIndex((x,j)=>mention(norm(words.slice(j,j+foundTerm.split(' ').length).join(' ')),foundTerm));
  if(i>12)start=Math.max(0,i-8);
 }
 return (start?'… ':'')+words.slice(start,start+22).join(' ')+(words.length>start+22?'…':'');
}
function storyNote(a,w){
 const s=excerpt(a,w);if(!s)return '';
 return `<div class="newsNote"><small>${E(a.src)} · ${E(basisShort[basisOf(a)])}</small><p>${E(s)}</p></div>`;
}
function matchWhere(a,w){
 if(!w)return '';
 const terms=w.terms.filter(x=>mention(searchable(a),x));
 if(!terms.length)return '';
 const head=terms.filter(t=>mention(a.text,t)),body=terms.filter(t=>!head.includes(t));
 const label=(where,set)=>set.length?'<small class="matchNote">Matched in '+where+' · '+E(set.slice(0,3).join(', '))+'</small>':'';
 return label('headline',head)+label(basisOf(a)==='summary'?'summary':'article',body);
}
const paragraphKeys=new WeakMap();
function contentKeys(a){
 if(!paragraphKeys.has(a)){
  const ignore=new Set(['from','into','also','will','this','their','they','there','were','when','what','that','first','news','area','after','would','people','told','over','about','said','says','which','have','with','more','kansas','city','missouri','para','como','esta','pero','sobre','dijo','este','años']);
  const words=new Map();
  for(const t of ascii((a.copy||'').slice(0,1100)))if(t.length>=5&&!ignore.has(t)||/^\d{3,5}$/.test(t))words.set(t,(words.get(t)||0)+1);
  paragraphKeys.set(a,new Set([...words].sort((x,y)=>y[1]-x[1]).slice(0,18).map(x=>x[0])));
 }
 return paragraphKeys.get(a);
}
function relatedText(a,b){
 if(!a.copy||!b.copy)return false;
 const x=contentKeys(a),y=contentKeys(b);
 if(x.size<5||y.size<5)return false;
 let shared=0;for(const k of x)if(y.has(k))shared++;
 return shared>=5&&shared/Math.min(x.size,y.size)>=.48;
}
