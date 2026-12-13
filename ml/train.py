"""Rebuild the CivicLede headline classifier. Uses Node.js for feature parity."""
import hashlib,json,re,sys,tarfile,urllib.request,unicodedata,subprocess,tempfile
from zipfile import ZipFile
from pathlib import Path
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score,f1_score,confusion_matrix
DIR=Path(__file__).resolve().parent
OUT=DIR.parent/'app/src/main/assets'
CACHE=Path(sys.argv[1] if len(sys.argv)>1 else Path.home()/'.cache/civic-training')
CACHE.mkdir(exist_ok=True,parents=True)
def get(file,url,digest):
 p=CACHE/file
 if not p.exists():urllib.request.urlretrieve(url,p)
 if hashlib.sha256(p.read_bytes()).hexdigest()!=digest:raise ValueError('Changed file: '+file)
 return p
archive=get('sem.tar.gz','https://web.eecs.umich.edu/~mihalcea/downloads/AffectiveText.Semeval.2007.tar.gz','127c40710e48bd41963e978b0c930c5ff8b25d481654fd8eea7f6666283ae13c')
vader=get('vader_lexicon.txt','https://raw.githubusercontent.com/cjhutto/vaderSentiment/master/vaderSentiment/vader_lexicon.txt','ec636f884f36b5de6a4d681b2f61c08c2ec90eeb440472033f3307d0d6fa8bc9')
sdal=get('sdal.zip','https://codeload.github.com/abcsds/sdal/zip/refs/heads/master','1d5a4c87d140afc22232b791923e75bb7352fb7a762977728d03cfbca545084b')
def split(tag):
 with tarfile.open(archive) as z:
  def read(s):return z.extractfile('AffectiveText.'+tag+'/affectivetext_'+tag+s).read().decode('utf-8',errors='replace')
  labels={k:int(v) for k,v in (l.split() for l in read('.valence.gold').splitlines() if l.strip())}
  texts=re.findall(r'<instance id="(\d+)">(.*?)</instance>',read('.xml'),re.S)
  assert len(texts)==len(labels)
  return [(s,False,-1 if labels[k]<=-50 else 1 if labels[k]>=50 else 0) for k,s in texts]
def dump(file,name,obj):
 (OUT/file).write_text('const '+name+'='+json.dumps(obj,separators=(',',':'))+';\n')
words={}
for line in vader.read_text().splitlines():
 k,val,*_=line.split('\t')
 if re.fullmatch('[a-z]{3,}',k): words[k]=float(val)
spanish={}
for line in ZipFile(sdal).read('sdal-master/data/sdal.csv').decode().splitlines()[1:]:
 k,v,*_=line.split(';')
 token=unicodedata.normalize('NFD',k.split('_')[0].lower()).encode('ascii','ignore').decode()
 if abs(float(v)-2)>=.55:spanish[token]=round((float(v)-2)*3,2)
dump('sdal.js','spanishDAL',spanish)
model={'lex':words}
dump('classifier.js','newsModel',model)
def run(items,expr):
 with tempfile.TemporaryDirectory() as d:
  path=Path(d)/'compute.js'
  src='\n'.join((OUT/file).read_text() for file in ['classifier.js','sdal.js','polarity.js'])
  path.write_text(src+'\nconsole.log(JSON.stringify(JSON.parse(require("fs").readFileSync(0,"utf8")).map(([t,es])=>'+expr+')))')
  return json.loads(subprocess.check_output(['node',str(path)],input=json.dumps(items).encode()))
train=split('trial');n=len(train)
for row in (DIR/'headlines.tsv').read_text().splitlines():
 y,en,es=row.split('\t')
 train.extend([(en,False,int(y)),(es,True,int(y))])
X=run(train,'extractTone(t,es).x')
clf=LogisticRegression(C=1.3,class_weight='balanced',max_iter=500).fit(X,[t[2] for t in train])
model['weights']=np.column_stack([clf.intercept_,clf.coef_]).round(7).tolist()
dump('classifier.js','newsModel',model)
test=split('test')
gold=[t[2] for t in test]
labels=['Negative','Neutral','Positive'].copy()+['Mixed','Undetermined']
pred=[labels.index(x)-1 for x in run(test,'classifyHeadline(t,es).label')]
r={'trial':n,'supplemental':len(train)-n,'test':len(test),'accuracy':round(accuracy_score(gold,pred),4),'macro_f1':round(f1_score(gold,pred,average='macro',labels=[-1,0,1]),4),'labels':labels,'confusion':confusion_matrix(gold,pred,labels=[-1,0,1,2,3]).tolist()[:3]}
print(r)
(DIR/'evaluation.json').write_text(json.dumps(r,indent=2)+'\n')
