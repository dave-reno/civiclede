'use strict';
// Feature extractor used by both ml/train.py and the on-device classifier.
// The indicators describe events common in local news. Coefficients are learned.
const newsFeatures=[
 'dead death deaths dies die died deadly fatal fatalities killed kills killing killings slain murder murdered murders homicide homicides shooting shootings shot stabbed drowning drowns victim victims assault assaults rape abuse robbery violence violent arson',
 'muere mueren muerto muertos muerta muertas murio fallece fallecio fallecidos fallecido fallecida muerte muertes fatal mortal matan asesinan asesinato asesinatos homicidio homicidios tiroteo balacera baleado baleada victima victimas violencia robo agresion',
 'crash crashes crashed collision collisions wreck injured injuries injury hurt hurts hospitalizes hospitalized wounds wounded missing disaster destroyed destroys devastation explosion explosions emergency evacuation evacuated evacuate evacuations damage damages damaged dangerous tragedy tragic struck fire fires flooding floods flooded tornado severe contamination contaminated earthquake',
 'choque choques choca accidente accidentes colision atropellado atropellada heridos herido herida lesiones lesionados desaparecido desaparecida desastre destruido explosion emergencia evacuacion evacuados danos peligro peligroso tragedia incendio incendios inundaciones inundacion contaminacion contaminada',
 'slowdown slowing slowed difficulties gridlock congestion shutdown closures delays delay delayed frustration frustrated angry anger outrage angry backlash protest protests outrage criticize criticizes criticized struggle struggles complaint complaints concerns worry worried fears failed failing fails failure shortage disruption disruptions outage outages overflow spills leak leaks broken closures disruption costly costs losses lawsuit cuts layoffs lost arrested arrest charges charged fraud scandal threat threats',
 'congestion dificultades retraso retrasos demoras demorado frustrados molestia indignacion enojo protestan protestas critican critica quejas preocupa preocupados temor fracaso falla fallas escasez interrupcion apagon apagones fuga fugas perdidas demanda despidos detenido arrestado denuncian fraude amenaza',
 'adoption adoptions adopted adopts adopt foster forever reunited reunites reunion rescued rescues saves saved heroes hero lifesaving safe safely found survives survive recovered recovery celebrates celebrate celebration milestone wins win won winner award awarded victory success successful achievement breakthrough honored honour honored praised praise thank thanks grateful welcome welcomed relief improves improve improved improvement improvements progress joy donation donated donations generosity volunteers',
 'adopcion adopciones adoptado adoptada adoptados adoptan adopta adoptar rescate rescatado rescatada rescatan salva salvan salvado salvada reencuentro heroes heroe salvo sana sobrevive recuperacion celebran celebra festejan gana ganan triunfo exito premio galardon reconoce reconocido reconocen agradecen aplauden alivio mejoras mejora avance alegria donacion voluntarios',
 'reopens reopened reopening restored restores repaired fixed completed completes resolved lifted cleared return returns expanding expansion awarded ahead funding grant opens',
 'reabre reabren reapertura restablecen restablecido restauran reparado terminado completan resuelto levantan regresa amplia inauguran abre abren',
 'announces announce announced scheduled schedules schedule plans proposes proposal proposed meeting hearing update updates revised calendar discussion discusses sets considers agenda board vote votes council dates planned map routes',
 'anuncia anuncian anunciado horario calendario programado planes propone propuesta reunion audiencia actualizacion discuten considera consejo votacion fechas rutas'
].map(s=>new Set(s.split(' ')));
const flipWords=new Set('no not never without nobody neither avoids avoid avoided averts averted prevented prevents prevent denies denied ruled isnt wasnt arent cant cannot didnt wont sin nadie nunca evita evito evitan niega descarta'.split(' '));
function extractTone(text,es){
 const tokens=text.replace(/[,.!?;:—]/g,' clauseboundary ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/['’]/g,'').match(/[a-z]+/g)||[];
 const lex=es?spanishDAL:newsModel.lex;
 const signals=Array(6).fill(0),clues=[];
 let pos=0,neg=0,flip=0;
 for(let i=0;i<tokens.length;i++){
  const word=tokens[i];
  if(flipWords.has(word)&&tokens[i+1]!=='only'){flip=3;continue}
  if(word==='clauseboundary'){flip=0;continue}
  if(['and','but','y','pero','after','tras','before','when','cuando','as','then'].includes(word))flip=0;
  // Avoid treating place names and routine administrative uses as events.
  if((word==='ahead'&&tokens[i+2]!=='schedule')||
     (word==='grant'&&tokens.includes('permission'))||
     (word==='increase'&&tokens.some(t=>['rate','rates','cost','tax','prices','price'].includes(t)))||
     (word==='opens'&&['investigation','probe','case','inquiry'].includes(tokens[i+1]))||
     (word==='fire'&&['department','station','chief','district'].includes(tokens[i+1]))||
     (word==='adopted'||word==='adopts'||word==='adoption'||word==='adopt')&&tokens.some(t=>['budget','ordinance','ordinances','policy','plan','rules','resolution','legislation','law','zoning','regulation'].includes(t))||
     (word==='adopta'||word==='adoptan'||word==='adopcion'||word==='adoptado')&&tokens.some(t=>['presupuesto','ley','normas','reglamento','plan','ordenanza'].includes(t)))continue;
  let value=Object.prototype.hasOwnProperty.call(lex,word)?lex[word]:0;
  let event=-1;
  for(let k=0;k<6;k++)if(newsFeatures[2*k+Number(es)].has(word)){event=k;break}
  if(word==='found'&&!tokens.some(t=>['safe','safely','alive'].includes(t)))event=-1;
  if(word==='costs'&&!tokens.some(t=>['higher','rising','concerns','question','rise','soar','surge','increase'].includes(t)))event=-1;
  if(flip&&(value||event!==-1)){
   value*=-.74;
   if(event>=0&&event<=2)event=-1;else if(event===3||event===4)event=2;
   flip=0;
  }
  if(event>=0)signals[event]=Math.min(2,signals[event]+1);
  if(event>=0||Math.abs(value)>=1)clues.push(word);
  if(value>0)pos+=value;else neg-=value;
  if(flip)flip--;
 }
 return {x:[Math.min(pos,5),Math.min(neg,5),...signals],clues:[...new Set(clues)].slice(0,5),valid:tokens.some(t=>t!=='clauseboundary')};
}
function classifyPart(text,es){
 const f=extractTone(text,es);
 if(!f.valid)return {label:'Undetermined',clues:[]};
 const scores=newsModel.weights.map(row=>f.x.reduce((sum,n,i)=>sum+n*row[i+1],row[0]));
 return {label:['Negative','Neutral','Positive'][scores.indexOf(Math.max(...scores))],clues:f.clues};
}
function classifyHeadline(text,es=false){
 const chunks=text.split(/\s+(?:but|yet|whereas|despite|although|however|pero|aunque|sin embargo|a pesar de)\s+|;/i);
 const r=classifyPart(text,!!es);
 if(chunks.length>1){
  const sides=chunks.map(t=>classifyPart(t,!!es).label);
  if(sides.includes('Positive')&&sides.includes('Negative'))r.label='Mixed';
 }
 return r;
}
