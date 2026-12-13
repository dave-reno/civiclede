"""Rebuild the optional grouping vectors. No article text gets packaged."""
from pathlib import Path
from zipfile import ZipFile
import hashlib, json, re, sys, urllib.request, unicodedata
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.decomposition import TruncatedSVD
from sklearn.preprocessing import normalize
from sklearn.metrics import f1_score, accuracy_score, precision_score
DIR=Path(__file__).resolve().parent
OUT=DIR.parent/'app/src/main/assets'
CACHE=Path(sys.argv[1] if len(sys.argv)>1 else Path.home()/'.cache/civic-training')
CACHE.mkdir(exist_ok=True,parents=True)
def corpus(filename,path,digest):
    p=CACHE/filename
    if not p.exists():urllib.request.urlretrieve('https://raw.githubusercontent.com/'+path,p)
    if hashlib.sha256(p.read_bytes()).hexdigest()!=digest:raise ValueError('Data changed: '+filename)
    return ZipFile(p)
mad=corpus('mad.zip','EvanDufraisse/MAD_TSC/main/data/MAD_TSC.zip','0385ea209dcae3939565309f84720296517de063585c053de8a407d524ea167b')
def clean(s):return re.findall('[a-z0-9]+',unicodedata.normalize('NFD',s.lower()).encode('ascii','ignore').decode())
def records(which,split):
    z,key=mad,'MAD_TSC/original/'+which+'/'+split+'.jsonl'
    for line in z.read(key).splitlines():
        row=json.loads(line)
        t=next(t for t in row['targets'] if t['Input.gid']==row['primary_gid'])
        txt=row['sentence_normalized']
        yield (txt[:t['from']]+' ZZX '+txt[t['to']:],int(t['polarity']/2-1))
def dump(filename,name,obj):
    (OUT/filename).write_text('const '+name+'='+json.dumps(obj,separators=(',',':'))+';\n')
# Multilingual LSA. Every matched pair contributes a joint training document.
docs=[' '.join(clean(a+' '+b)) for (a,_),(b,_) in zip(records('en','train'),records('es','train'))]
topics=(DIR/'concepts.txt').read_text().strip().splitlines()
for line in topics:
    docs+=[' '.join(clean(line))]*12
words=TfidfVectorizer(min_df=4,stop_words='english',max_df=.08)
M=words.fit_transform(docs)
svd=TruncatedSVD(n_components=64,random_state=13,n_iter=8).fit(M)
matrix=(normalize(svd.components_.T*svd.singular_values_)*100).round().astype(int)
dump('vectors.js','vectors',dict(zip(words.get_feature_names_out(),matrix.tolist())))
