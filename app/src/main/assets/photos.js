'use strict';
// Feed URLs never become WebView image sources. Android supplies downsampled JPEGs.
function storyPhoto(a,kind){
 if(user.photos===false||!a.photo||typeof Phone.photo!=='function')return '';
 return `<span class="newsPhoto ${kind}" data-photo="${E(a.id)}" aria-hidden="true"></span>`;
}
const photoReady=(()=>{
 const images=new Map(),inflight=new Map(),visible=new Set(),watching=new Map(),failed=new Map();
 let bytes=0,serial=0;
 function remember(url,jpg){
  if(images.has(url)){bytes-=images.get(url).length;images.delete(url)}
  images.set(url,jpg);bytes+=jpg.length;
  while(images.size>32||bytes>4200000){
   const first=images.keys().next().value;bytes-=images.get(first).length;images.delete(first);
  }
 }
 function stop(target){
  visible.delete(target);watching.delete(target);observer.unobserve(target);
 }
 function paint(slot,jpg){
  if(!slot.isConnected||user.photos===false)return;
  const img=new Image();
  img.alt='';img.decoding='async';img.onerror=()=>slot.classList.add('missing');
  img.onload=()=>{if(slot.isConnected&&user.photos!==false&&img.naturalWidth>0){slot.classList.remove('missing');slot.replaceChildren(img)}};
  img.src='data:image/jpeg;base64,'+jpg;
 }
 function pump(){
  for(const target of visible){
   const slot=watching.get(target);
   if(!slot?.isConnected||user.photos===false){stop(target);continue}
   const url=byId[slot.dataset.photo]?.photo;
   if(!url||failed.get(url)>Date.now()){slot.classList.add('missing');stop(target);continue}
   const hit=images.get(url);
   if(hit){remember(url,hit);stop(target);paint(slot,hit);continue}
   if(inflight.size>=3||[...inflight.values()].some(r=>r.url===url))continue;
   const id=++serial;
   inflight.set(id,{url,timer:setTimeout(()=>done(id,''),23000)});
   try{Phone.photo(url,id)}catch{done(id,'')}
  }
 }
 function done(id,jpg){
  const request=inflight.get(id);if(!request)return;
  clearTimeout(request.timer);inflight.delete(id);
  if(user.photos!==false){
   if(jpg&&jpg.length<=480000)remember(request.url,jpg);
   else failed.set(request.url,Date.now()+90000);
  }
  pump();
 }
 const observer=new IntersectionObserver(entries=>{
  for(const e of entries){
   if(!watching.has(e.target))continue;
   if(e.isIntersecting)visible.add(e.target);else visible.delete(e.target);
  }
  pump();
 },{rootMargin:'140px 0px'});
 // Observe the enclosing text. Empty slots never create placeholder boxes.
 new MutationObserver(changes=>{
  for(const [target,slot] of watching)if(!slot.isConnected)stop(target);
  if(user.photos===false){images.clear();failed.clear();bytes=0;return}
  for(const c of changes)for(const node of c.addedNodes){
   if(node.nodeType!==1||!node.isConnected||node.tagName==='IMG')continue;
   for(const slot of node.querySelectorAll('[data-photo]:empty')){
    const target=slot.parentElement;
    if(!watching.has(target)){watching.set(target,slot);observer.observe(target)}
   }
  }
 }).observe(document.body,{childList:true,subtree:true});
 return done;
})();
