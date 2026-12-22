"""Read synced Metrica tracking and events. No names, player IDs or tracks saved."""
from arrival import D,math,hashlib,report,save,velocity,json
import csv,sys
from collections import Counter
BASE=D.parent/'validation'/'inputs.sha256'
digests={row.split('/')[-1]:row.split()[0] for row in BASE.read_text().splitlines() if row.strip()}
def validate(p,meta):
    g=hashlib.sha1(('blob %d\0'%p.stat().st_size).encode())
    sha=hashlib.sha256()
    with p.open('rb') as f:
        for x in iter(lambda:f.read(131072),b''):g.update(x);sha.update(x)
    assert g.hexdigest()==meta['sha'],(p.name,'original git object does not match')
    if p.name.startswith('met_'):assert sha.hexdigest()==digests[p.name]
    return sha.hexdigest()
def xy(a,b):
    return float(a)*105,float(b)*68
def calc(k):
    d=json.loads((D/'arrival-input.json').read_text())[k]
    f=D/('arrival-events-'+k+'.csv')
    checks={'events':validate(f,d)}
    with f.open() as fp: events=list(csv.DictReader(fp))
    def ref(e):return (e['Team'],int(e['Period']),int(e['Start Frame']))
    stopped={ref(e) for e in events if e['Type']=='SET PIECE'}
    rows=[];dropped=Counter();total=0;quality=Counter()
    for side in ('Home','Away'):
        wants={};selected=[]
        for e in events:
            if e['Team']!=side or e['Type']!='PASS':continue
            total+=1
            if ref(e) in stopped or any(word in e['Subtype'] for word in ('HEAD','GOAL KICK','CLEARANCE')):
                dropped['dead or tagged']+=1;continue
            nm=e['To'].strip().replace(' ','')
            if not nm or nm==e['From'].replace(' ',''):
                dropped['not a teammate']+=1;continue
            a,e2=int(e['Start Frame']),int(e['End Frame'])
            duration=(e2-a)/25
            if not .8<=duration<=4.5:dropped['duration']+=1;continue
            assert abs(float(e['End Time [s]'])-float(e['Start Time [s]'])-duration)<.001
            chord=velocity(xy(e['Start X'],e['Start Y']),xy(e['End X'],e['End Y']),duration)
            if not all(map(math.isfinite,chord)):dropped['missing label']+=1;continue
            r=dict(clock=25,p=[None]*19,b=[None]*19,chord=chord,length=math.hypot(*chord)*duration,
                   period=int(e['Period']),label=xy(e['End X'],e['End Y']))
            selected.append(r)
            for shift in range(19): wants.setdefault(e2-shift,[]).append((r,nm,shift))
        from pathlib import Path
        path=Path('/tmp/fmreview/real')/f'met_{k}_{side}.csv'
        checks[side]=validate(path,d[side])
        with path.open() as f:
            f.readline();f.readline()
            stream=csv.reader(f);header=next(stream)
            names={v.replace(' ',''):i for i,v in enumerate(header) if v.startswith('Player')}
            assert header[-2].strip()=='Ball'
            for row in stream:
                if not row:continue
                fid=int(row[1])
                if fid not in wants:continue
                assert len(row)==len(header)
                assert abs(float(row[2])-fid/25)<.001
                for r,nm,shift in wants.pop(fid):
                    if nm not in names or r['period']!=int(row[0]):continue
                    ix=names[nm]
                    r['p'][shift]=xy(*row[ix:ix+2]);r['b'][shift]=xy(*row[-2:])
        for r in selected:
            if any(v is None for v in r['p']+r['b']):dropped['gap or period']+=1;continue
            r['gap']=math.dist(r['p'][0],r['b'][0])
            quality['end_label_more_than_2m_from_tracked_ball']+=math.dist(r['label'],r['b'][0])>2
            rows.append(r)
    assert total==len(rows)+sum(dropped.values())
    body=dict(passes=total,dropped=dict(dropped),remarks=dict(quality),sha256=checks,counts=report(rows))
    save('tracked'+k,body)
if __name__=='__main__':calc(sys.argv[1])
