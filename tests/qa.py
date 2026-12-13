"""Browser integration checks. Use an updated Chromium with Playwright."""
import json, os, time, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
D=Path(__file__).resolve().parents[1]
url=(D/'app/src/main/assets/index.html').as_uri()
now=int(time.time()*1000)-5000
def row(i,src,title,es=False):
 return dict(title=title,src=src,url='https://example.org/'+str(i),t=now-i*60000,first=now,es=es,local=True,f=0)
rows=[row(1,'Alpha','KDOT announces detour after road closure on I-70'),row(2,'Beta','I-70 closure in Kansas City delays traffic'),row(3,'Gamma','I-435 closure near KCK'),row(4,'Delta','Neighbors criticize Evergy for delays after storm'),row(5,'Epsilon','Vecinos critican a Evergy tras corte de agua',True),row(6,'Zeta','Residents praise Evergy crews for quick response after storm'),row(7,'Eta','Kansas City public works crews clear street debris'),row(8,'Theta','<img src=x onerror=alert(1)>')]
rows.extend([row(9,'Pet news','Puppy Adopted'),row(10,'FOX4 KC','Motorcyclist dies after crash near 40 Highway Friday night'),row(11,'Noticias','Cachorro adoptado'),row(12,'Noticias hoy','Muere motociclista tras choque en la carretera 40'),row(13,'Metro','Residents welcome improvements but question costs'),row(14,'Metro','City announces revised trash collection schedule')])
cache=dict(format=16,checked=now,time=now,log=[],rows=rows)
errors=[]
def page(b,stored,data=cache,width=390):
 p=b.new_page(viewport=dict(width=width,height=840),timezone_id='America/Chicago',is_mobile=True,has_touch=True)
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('console',lambda m:errors.append(m.text) if m.type=='error' else None)
 p.set_default_timeout(3200)
 p.add_init_script('window.snap='+json.dumps(json.dumps(data))+';window.stored='+json.dumps(stored)+""";window.calls=[];window.Phone={
  photo(url,id){
   calls.push(url);
   const canvas=document.createElement('canvas');canvas.width=320;canvas.height=180;
   const jpeg=canvas.toDataURL('image/jpeg').split(',')[1];
   setTimeout(()=>photoReady(id,url.includes('/missing')?'':jpeg),30);
  },
  get(){return JSON.stringify(stored)},save(s,r){window.stored=JSON.parse(s);window.rules=JSON.parse(r);return true},
  status(){return '[false,0,0,"",0,true]'},refresh(){window.refreshed=true},schedule(n){window.hours=n},
  intent(){return '["",""]'},snapshot(){return snap.length},part(i){return snap.slice(i,i+190000)},
  exportFile(t,h){window.output=t},translate(t,id){setTimeout(()=>translated(id,''),10)},share(t){window.shared=t}
 };""")
 p.goto(url);p.evaluate('document.fonts.ready')
 return p
def click(a,k=None):
 container=p.locator('#sheet') if p.locator('#overlay').is_visible() else p
 container.locator('[data-a="'+a+'"]'+('[data-id="'+str(k)+'"]' if k!=None else '')).first.click()
def check(js):
 assert p.evaluate(js),js
def fill(id,value):p.locator('#'+id).fill(value)
with sync_playwright() as api:
 b=api.chromium.launch(executable_path=os.getenv('CHROMIUM') or None,args=['--no-sandbox'])
 p=page(b,{},dict(),320);click('start');check('refreshed&&user.hello');p.close()
 p=page(b,dict(hello=True),width=360)
 check("items.length===14&&document.documentElement.scrollWidth<=360&&document.querySelector('img')===null")
 check("group(items.slice(0,3)).length===2")
 check("['Negative','Negative','Positive'].every((v,i)=>assessment(items[i+3]).label===v)")
 check("items.slice(8).map(x=>assessment(x).label).join(' ')==='Positive Negative Positive Negative Mixed Neutral'")
 click('tab','feed');fill('needle','Puppy Adopted');check("document.querySelector('.card .rating').textContent==='Positive'")
 click('detail');check("document.querySelector('.ratingRow .rating').textContent==='Positive'")
 click('sentiment');check("!document.querySelector('#subjectName')&&!document.getElementById('sheet').innerText.includes('Toward')")
 p.locator('.ratingEdit summary').click();p.get_by_role('button',name='Neutral',exact=True).click()
 check("document.querySelector('.ratingRow .rating').textContent==='Neutral · Yours'")
 click('sentiment');click('resetTone');check("document.querySelector('.ratingRow .rating').textContent==='Positive'")
 click('close');click('tab','brief')
 click('openWatch','roads');check('shown[0].links.length===2');click('save');click('view','saved');check('shown.length===1');click('view','all')
 click('article');click('share');check('shared.includes("example.org")');click('close')
 click('listRead');click('view','unread');check('shown.length===0');click('tab','brief')
 click('openWatch','ut');click('sentiment',p.evaluate('items[3].id'))
 check("!document.querySelector('#subjectName')&&document.querySelector('.scoreLine .rating').textContent==='Negative'")
 p.locator('.ratingEdit summary').click();p.get_by_role('button',name='Mixed',exact=True).click();check('Object.values(stored.ratings)[0].label==="Mixed"')
 click('sentiment',p.evaluate('items[3].id'));click('review');fill('note','test notes');click('submitReview');check('Object.values(stored.reviews)[0].note==="test notes"')
 click('tab','watch');click('new');fill('wname','Storm');fill('terms','Evergy');check("!document.querySelector('#subject')")
 p.locator('#sheet summary').first.click();fill('must','delays');fill('not','praise');fill('places','Neighbors');p.locator('#lang').select_option('en')
 p.locator('#remote').check();fill('messages','Help is available');click('saveWatch')
 check("hits(user.watch.at(-1)).length===1&&rules.watch.at(-1).remote&&!JSON.stringify(rules).includes('Help is available')")
 wid=p.evaluate("user.watch.at(-1).id")
 click('openWatch',wid);click('sentiment');click('review');p.locator('[id^=m_]').first.select_option('Included');click('submitReview')
 click('report');check("reportRows().stats.messages[0][1]===1");click('csv');check("output.includes('Mixed')&&output.includes('Negative')&&output.includes('Included')");click('html');check("output.includes('Coverage sentiment')&&output.includes('Mixed')")
 click('estimates');click('sentiment');click('close');click('close')
 click('tab','feed');fill('needle','Vecinos');click('detail');click('translate');p.wait_for_timeout(80);check("document.getElementById('english').innerText.includes('unavailable')")
 click('close');click('keepSearch');check("document.getElementById('terms').value==='Vecinos'");click('close')
 click('add');fill('url','https://example.org/999');fill('headline','Additional utilities coverage');click('submitLink');check('Object.values(stored.manual).length===1')
 click('tab','brief');click('read');check("!items.some(a=>unread(a))")
 click('settings');p.locator('#hours').select_option('3');click('apply');check("hours===3")
 before=p.evaluate("stored");p.close()
 p=page(b,before);check("!items.some(a=>unread(a))&&user.watch.at(-1).name==='Storm'&&Object.values(user.ratings)[0].label==='Mixed'")
 p.close()
 before.update(watch=[dict(id='custom',terms=['Evergy'],name='My list',messages=['Keep'],alert=True)])
 for k in ('schema','decisions','readAt'):before.pop(k,None)
 p=page(b,before)
 check("stored.schema===15&&stored.watch[1].mode==='soon'&&stored.watch[1].messages[0]==='Keep'&&stored.watch[0].id==='roads'&&Object.values(stored.ratings)[0].label==='Mixed'&&Object.keys(stored.saved).length>=2")
 p.close()
 legacy=dict(hello=True,schema=13,watch=[dict(id='custom',name='Old list',terms=['puppy'],messages=[],target='West')])
 p=page(b,legacy);idx=p.evaluate('items[8].id');p.close()
 legacy.update(reviews={idx:dict(tone='Negative',target='West',note='Retained note')},decisions={idx+'|west':dict(target='West',tone='Negative')})
 p=page(b,legacy);check("stored.schema===15&&stored.watch.length===1&&stored.watch[0].name==='Old list'&&assessment(items[8]).label==='Positive'&&!assessment(items[8]).human")
 click('tab','watch');click('openWatch','custom');click('sentiment');click('review');check("document.querySelector('#note').value==='Retained note'&&document.querySelector('#sheet').textContent.includes('West · Negative')");p.close()
 p=page(b,dict(hello=True),width=320)
 click('tab','feed');fill('needle','Motorcyclist');click('detail');check("document.querySelector('.ratingRow .rating').textContent==='Negative'&&document.documentElement.scrollWidth<=320")
 check("!document.querySelector('#subjectName')")
 p.close()
 # A positive headline must yield to the publisher's negative article.
 one=dict(row(20,'KCTV5','Puppy Adopted'),basis='article',copy='Neighbors criticize Evergy for delays after storm. Floods destroy roads. Service failures leave families angry.')
 two=dict(row(21,'Noticias','Anuncian cambios',True),basis='summary',copy='Vecinos critican a Evergy tras corte de agua. Muere motociclista tras choque en la carretera 40.')
 three=dict(row(22,'Desk','Daily update'),basis='partial',copy='Puppy adopted. Motorcyclist dies after crash near 40 Highway Friday night.')
 p=page(b,dict(hello=True,schema=14),dict(cache,rows=[one,two,three]),320)
 check("stored.schema===15&&assessment(items[0]).label==='Negative'&&assessment(items[0]).ml.n===3")
 check("assessment(items[1]).label==='Negative'&&assessment(items[1]).ml.basis==='summary'&&assessment(items[2]).label==='Mixed'")
 check("hits(user.watch.find(w=>w.id==='ut')).length===2&&matchWhere(items[0],user.watch.find(w=>w.id==='ut')).includes('Matched in article')")
 check("!match(items[0],{terms:['Evergy'],not:['floods']})&&match(items[0],{terms:['Evergy'],must:['angry']})")
 click('tab','feed');fill('needle','service failures');check("shown.length===1");click('detail')
 check("document.querySelector('.ratingRow').textContent.includes('Article text')&&document.documentElement.scrollWidth<=320")
 click('save');check("!JSON.stringify(stored).includes('Service failures')&&Object.values(stored.saved)[0].snapshot.label==='Negative'")
 click('sentiment');check("document.querySelector('.scopeNote').textContent.includes('3 sentences analyzed')")
 p.locator('.ratingEdit summary').click();p.get_by_role('button',name='Neutral',exact=True).click()
 check("assessment(items[0]).human&&assessment(items[0]).label==='Neutral'&&assessment(items[0]).ml.label==='Negative'")
 click('close');click('tab','insights');click('csv')
 check("output.includes('Text analyzed')&&output.includes('Article text')&&output.includes('Publisher summary')&&output.includes('Partial article')&&!output.includes('Service failures')")
 click('html');check("output.includes('Article text')&&!output.includes('Service failures')")
 before=p.evaluate('stored');p.close()
 p=page(b,before,dict(cache,rows=[]))
 click('tab','saved');click('detail');click('sentiment');click('resetTone')
 check("document.querySelector('.ratingRow .rating').textContent==='Negative'");p.close()
 print('PASS | article priority, summary, partial, Spanish, body search and exclusions, export source, bookmark privacy and restore')
 # The fake photo bridge returns a generated JPEG, or a controlled failure.
 articles=[dict(r,photo='https://fox4kc.com/test.jpg') for r in rows[:2]]
 articles.extend([dict(row(40+i,'Desk','Metro update '+str(i)+' site'+str(i)),photo='https://fox4kc.com/'+('missing' if i==0 else str(i))+'.jpg') for i in range(30)])
 for width in [320,412]:
  p=page(b,dict(hello=True,schema=15),dict(cache,rows=articles),width)
  p.wait_for_selector('.mainstory .wide img')
  check("calls.length===1&&document.images.length===1&&document.documentElement.scrollWidth<=innerWidth")
  click('openWatch','roads');p.wait_for_selector('.story .thumb img')
  check("shown[0].links.length===2&&document.images.length===1&&calls.length===1")
  click('detail');p.wait_for_selector('#sheet .detailPhoto img')
  check("calls.length===1&&document.querySelector('#sheet').scrollWidth<=innerWidth")
  click('save');check("!JSON.stringify(stored).includes('data:image')")
  click('close');click('tab','feed');p.wait_for_selector('.lead .thumb img');p.wait_for_timeout(140)
  check("calls.length<14&&calls.some(x=>x.includes('missing'))&&document.querySelectorAll('.lead')[1].querySelector('img')===null")
  check("document.querySelectorAll('.lead')[1].querySelector('.thumb').offsetWidth===0&&document.documentElement.scrollWidth<=innerWidth")
  p.evaluate("window.scrollTo(0,document.body.scrollHeight)");p.wait_for_selector('.card:last-child img')
  click('settings');p.locator('#showPhotos').uncheck();click('apply')
  check("stored.photos===false&&!document.querySelector('[data-photo]')")
  before=p.evaluate('stored');p.close()
  p=page(b,before,dict(cache,rows=articles),width)
  check("calls.length===0&&!document.querySelector('[data-photo]')")
  click('settings');p.locator('#showPhotos').check();click('apply');p.wait_for_selector('.mainstory .wide img')
  p.close()
 print('PASS | photos, grouped card, cache, lazy load, failed request, details, bookmarks, photo opt-out, 320/412 widths')
 if len(sys.argv)>1:
  p=page(b,{'hello':True},json.loads(Path(sys.argv[1]).read_text()),412)
  print('Replay UI links, estimates',p.evaluate('[items.length,items.filter(a=>a.photo).length,machineStats(items)]'))
  for t in ['watch','feed','insights','saved','brief']:
   click('tab',t);check("document.documentElement.scrollWidth<=412")
  click('settings');click('sources');check("document.getElementById('sheet').innerText.includes('KCTV5')")
 assert not errors,errors
 print('PASS | welcome, saved data migration, reopening, timelines, read markers, EN/ES estimates, abstention, corrections, campaigns, advanced filters, search, imports, settings, layout, exports')

