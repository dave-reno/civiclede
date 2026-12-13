"""Check the deployed model without re-training. Usage: python tests/model_check.py cache [APK]"""
from pathlib import Path
import json,sys,tarfile,tempfile,re,subprocess
from zipfile import ZipFile
root=Path(__file__).resolve().parents[1]
apk=ZipFile(sys.argv[2]) if len(sys.argv)>2 else None
src=''
for js in ['sdal.js','classifier.js','polarity.js']:
 path='assets/'+js
 body=(root/'app/src/main'/path).read_bytes()
 if apk:assert apk.read(path)==body
 src+=body.decode()+'\n'
src+='console.log(JSON.stringify(JSON.parse(require("fs").readFileSync(0,"utf8")).map(([t,es])=>classifyHeadline(t,es).label)))'
with tarfile.open(Path(sys.argv[1])/'sem.tar.gz') as z:
 def read(s):return z.extractfile('AffectiveText.test/affectivetext_test'+s).read().decode('utf-8',errors='replace')
 gold={k:int(v) for k,v in (l.split() for l in read('.valence.gold').splitlines() if l.strip())}
 data=re.findall(r'<instance id="(\d+)">(.*?)</instance>',read('.xml'),re.S)
assert len(data)==1000
cases=[('Puppy Adopted',False,'Positive'),('Cachorro adoptado',True,'Positive'),
 ('Motorcyclist dies after crash near 40 Highway Friday night',False,'Negative'),
 ('Muere motociclista tras choque en la carretera 40',True,'Negative'),
 ('Driver dies after driving without headlights, being hit by truck',False,'Negative'),
 ('City announces revised trash collection schedule',False,'Neutral'),
 ('Residents welcome improvements but question costs',False,'Mixed'),
 ('Long-awaited bridge reopens ahead of schedule',False,'Positive'),
 ('Residents frustrated by ongoing road closures',False,'Negative'),
 ('Anuncian cambios en el horario de recolección de basura',True,'Neutral'),
 ('!!!',False,'Undetermined')]
with tempfile.TemporaryDirectory() as d:
 path=Path(d)/'test.js';path.write_text(src)
 payload=[(t,False) for _,t in data]+[(t,es) for t,es,_ in cases]
 out=json.loads(subprocess.check_output(['node',str(path)],input=json.dumps(payload).encode()))
for (text,_,want),got in zip(cases,out[len(data):]):assert want==got,(text,want,got)
ref=json.loads((root/'ml/evaluation.json').read_text())
matrix=[[0]*5 for i in range(3)]
for (key,_),pred in zip(data,out):
 val=gold[key]
 matrix[0 if val<=-50 else 2 if val>=50 else 1][ref['labels'].index(pred)]+=1
assert matrix==ref['confusion'],matrix
print('PASS |',len(cases),'functional examples, 1000 held-out English headlines, accuracy',sum(matrix[i][i] for i in range(3))/1000)
