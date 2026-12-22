"""Read public match-stat columns only. Do not save the source CSV."""
from pathlib import Path
import csv,io,json,hashlib,datetime,collections,subprocess,sys
p=Path(__file__).resolve().parent
season=sys.argv[1];site=sys.argv[2] if len(sys.argv)>2 else 'football-data.co.uk'
assert season in ('1920','2223') and site in ('football-data.co.uk','www.football-data.co.uk')
f=p/('real-'+season+'.json')
assert not f.exists()
url='https://'+site+'/mmz4281/'+season+'/E0.csv'
raw=subprocess.check_output(['curl','-fLsS','--proto','=https','--max-time','17','--max-filesize','1200000',url])
assert len(raw)>4000
reader=csv.DictReader(io.StringIO(raw.decode('utf-8-sig')))
names=['Div','Date','HomeTeam','AwayTeam','FTHG','FTAG','HS','AS','HST','AST','HC','AC']
assert all(k in reader.fieldnames for k in names)
def parse(r):
 o={k:r[k] for k in names[:4]}
 assert o['Div']=='E0' and o['HomeTeam']!=o['AwayTeam']
 t=datetime.datetime.strptime(o['Date'],'%d/%m/%Y').date()
 assert t.year in (2000+int(season[:2]),2000+int(season[2:]))
 for k in names[4:]:
  o[k]=int(r[k])
  assert 0<=o[k]<100
 assert o['HS']>=o['HST'] and o['AS']>=o['AST']
 return o
a=[parse(row) for row in reader]
teams=set(r['HomeTeam'] for r in a)
assert len(a)==380 and len(teams)==20
assert set((r['HomeTeam'],r['AwayTeam']) for r in a)==set((x,y) for x in teams for y in teams if x!=y)
ref=[x for x in a if {x['HomeTeam'],x['AwayTeam']}=={'Man City','Liverpool'}]
assert len(ref)==2
record=dict(season=season,url=url,downloadedAt=datetime.datetime.now(datetime.timezone.utc).isoformat(),sha=hashlib.sha256(raw).hexdigest(),size=len(raw),values=a)
with f.open('x') as out:json.dump(record,out,separators=(',',':'))
print(season,len(a),len(teams),len(raw),record['sha'],[(x['Date'],x['HomeTeam'],x['HS'],x['AS']) for x in ref])
