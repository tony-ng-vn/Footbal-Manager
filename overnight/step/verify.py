"""Cross-check the saved outputs independently of the trial observer."""
from freeze import root as s, sha, check
from pathlib import Path
from math import hypot
import csv, sys, io, json
def read(n): return json.loads((s/(n+'.json')).read_bytes())
def evidence(n): return read('results/'+n)
def write(n,content):
    p=s/n
    if p.exists():
        assert p.read_bytes()==content, n
    else:
        assert '--check' not in sys.argv
        with p.open('xb') as f: f.write(content)
def numbers(a): return [round(v,6) if isinstance(v,float) else v for v in a]
def checksum():
    path=s/'SHA256SUMS'
    listed=set()
    for line in path.read_text().splitlines():
        digest,name=line.split('  ',1)
        assert name not in listed and not Path(name).is_absolute() and '..' not in Path(name).parts
        assert sha(s/name)==digest,name
        listed.add(name)
    actual={str(p.relative_to(s)) for p in s.rglob('*') if p.is_file() and p.name not in ['SHA256SUMS','repeat-cpu.jsonl']}
    assert actual==listed,actual^listed
    print(len(listed),'aggregate hashes checked',sha(path))
def audit():
    pin=check(s/'source')
    meta=read('patch-proof')
    assert sha(s/'step.patch')==meta['patchSha256'] and meta['added']==sorted(pin['code'])
    assert meta['base']==pin['base'] and meta['reversedTree']==meta['baseTree']!=meta['appliedTree']
    assert sha(s/'freeze.json')==read('loader')['frozen']==meta['freezeSha256']
    assert sha(s/'observe-loader.mjs')==read('loader')['preload']==meta['shimSha256']
    assert sha(s/'stance.mjs')==meta['stanceSha256']
    assert sha(s/'checks/grade-approach.txt')==read('loader')['failure']
    original=list(csv.DictReader((s/'inputs/later/data/original.csv').read_text().splitlines()))
    book={}; lines=[]; pairs=[]; compared=0
    for key in pin['cases']:
        panel=evidence('panel-'+key)
        info=panel['input']
        seed=info['seed']
        assert info['key']==key and seed in [2201,2203,2204,2205]
        assert info['error']==0 and info['actors']==22
        assert info['lastTick']<info['old']*20 and info['stop']==(info['lastTick']+1)/20
        target=[v for v in original if v['variant']=='base' and int(v['seed'])==seed and float(v['release_s'])==info['release']]
        assert len(target)==1
        old=target[0]
        assert (old['from'],old['stock'],float(old['old_s']))==(info['passer'],info['actor'],info['old'])
        branches={r['mode']:r for r in panel['methods']}
        assert list(branches)==pin['order']
        book[key]=branches
        gait,zero,once,retry,confirm=branches.values()
        assert gait['motion']==zero['motion'] and gait['roots']==zero['roots']
        assert all(gait[field]==zero[field] for field in ['shoeCut','markerCut','shoeEnd','markerEnd','atCut','end','warning'])
        assert abs(1000*float(old['old_marker_gap_m'])-zero['markerCut'])<.001
        for name,r in branches.items():
            compared+=1
            assert r['actor']==info['actor'] and not r['onTime'] and r['end']<=info['stop']
            assert min(r['shoeCut'],r['markerCut'],r['atCut']['body']['mm'])>0
            if name!='gait': assert r['private']==zero['private']
            assert r['oppositeChangeMm']==0
            d=panel['details'][r['motion']]
            assert not d['localWarnings']
            if r['warning']:
                assert d['warnings'][0]['time']==r['warning']['time']<info['old']
                assert all(a['time']<=r['end'] for a in d['warnings'])
            else:
                assert not d['warnings']
            if r['marker']: assert info['old']<r['marker']['time']<=r['end']
            own=[q for q in r['launches'] if q['actor']==info['actor']]
            assert len(own)<=1
            for q in r['launches']:
                assert info['release']<q['tick']/20<r['end'] and q['eta']<=.55
                dt=(q['tick']-q['prior'])/20
                assert 0<dt<=.25
                v=[(b-a)/dt for a,b in zip(q['previous'],q['current'])]
                assert hypot(*(a-b for a,b in zip(v,q['reported'])))<1e-10
            if r['timing']:
                assert own and not r['equalOwnBoots']
                assert r['timing']['firstPositiveEndpoint']>own[0]['tick']/20+.3
            if r['surface']:
                e=r['event']
                assert info['old']<e['time']==r['end']<info['stop']
                assert e['time']==(e['k']+e['f'])/120 and e['region']=='heel'
                assert e['reason']=='entry' and e['incident']['position']['z']==0 and e['normal'][2]<0
                assert e['forward']<3 and abs(e['gapMm'])<.002 and e['closing']>0
                assert e['clearance']['closest']['gapMm']>.05
                assert e['errors']['wrongRegion'] and e['errors']['slowToe']
            else: assert r['end']==info['stop']
            w=d['actor']['whole']
            assert w['actualLegExcessMm']['value']<=.001
            v=d['actor']['during']
            line=dict(case=key,seed=seed,from_id=info['passer'],actor=info['actor'],arm=name,
                release_s=info['release'],cut_s=info['old'],command_end_s=info['stop'],
                launch_tick=own[0]['tick'] if own else None,leg=own[0]['leg'] if own else None,
                motion_from_s=r['timing']['firstChord']/120 if r['timing'] else None,
                shoe_mm=r['shoeCut'],shoe_side=r['atCut']['shoe']['side'],shoe_part=r['atCut']['shoe']['part'],
                marker_mm=r['markerCut'],marker_side=r['atCut']['marker']['side'],marker_part=r['atCut']['marker']['part'],
                body_mm=r['atCut']['body']['mm'],delta_shoe_mm=r['shoeCut']-zero['shoeCut'],
                stop_s=r['end'],stop_shoe_mm=r['shoeEnd'],stop_marker_mm=r['markerEnd'],
                first_shoe_s=(r['surface'] or {}).get('time'),first_marker_s=(r['marker'] or {}).get('time'),
                first_bound_s=(r['warning'] or {}).get('time'),opposite_held=(r['surface'] or {}).get('oppositeHeld'),
                max_marker_mps=w['speed']['value'],max_delta_mps=w['deltaV']['value'],
                max_braking_mps2=w['toeBraking']['value'],low_hip_excess_mm=w['lowHipExcessMm']['value'],
                posed_request_excess_mm=w['posedHipRequestExcessMm']['value'],
                blend_max_marker_mps=v.get('speed',{}).get('value'),blend_max_delta_mps=v.get('deltaV',{}).get('value'),
                blend_requested_excess_mm=v.get('posedHipRequestExcessMm',{}).get('value'),
                blend_low_hip_excess_mm=v.get('lowHipExcessMm',{}).get('value'),longest_unanchored_endpoint_ms=d['longestNoPlantMs'])
            lines.append(line)
            if name=='retry':
                print(key,numbers([line[k] for k in ['shoe_mm','marker_mm','delta_shoe_mm','max_marker_mps','max_delta_mps','max_braking_mps2','low_hip_excess_mm','posed_request_excess_mm','blend_max_marker_mps','blend_max_delta_mps','blend_requested_excess_mm','blend_low_hip_excess_mm']]))
                pairs.append(dict(key=key,rawBounds=d['warnings'],heelDelayMs=1000*(r['end']-info['old']) if r['surface'] else None,
                                  entryCriteria=r['event']['errors'] if r['event'] else None))
    counts={}
    for mode in pin['order']:
        rows=[m[mode] for m in book.values()]
        counts[mode]=dict(ownLaunch=sum(any(l['actor']==r['actor'] for l in r['launches']) for r in rows),
            ownMotion=sum(bool(r['timing']) for r in rows),onTime=sum(r['onTime'] for r in rows),
            lateHeel=sum(bool(r['surface']) for r in rows),held=sum(bool(r['surface'] and r['surface']['oppositeHeld']) for r in rows),
            smallerGap=sum(r['atCut']['reductionMm']>1e-7 for r in rows),largerGap=sum(r['atCut']['reductionMm']< -1e-7 for r in rows))
    assert counts['retry']==dict(ownLaunch=5,ownMotion=4,onTime=0,lateHeel=3,held=1,smallerGap=4,largerGap=0)
    assert counts['once']['lateHeel']==2 and not counts['confirm']['lateHeel']
    assert not book['short']['retry']['timing']
    for key in ['focal','home','away']:
        st=evidence('stance-'+key)
        row=book[key]['retry']
        assert st['mute']['surface'] is None and st['solo']['surface']==row['surface']
        assert st['prior50']['pass']==st['through']['pass']==st['interval']['through']==(key=='home')
        assert abs(st['full']['end']-row['end'])<1e-7
        assert max(q['braking'] for q in st['maxExit'])>130
    for key in ['focal','approach']:
        r=evidence('sight-'+key)
        assert r['hidden']['actorMotion']==r['gait']['actorMotion']
        assert r['live']['actorMotion']==r['others']['actorMotion']==r['later']['actorMotion']
        assert r['missing']['shoeCut']>r['live']['shoeCut']
    e=evidence('envelope-focal')
    assert e['counts']['permitted']==6 and e['counts']['byCut']==0 and e['counts']['delayed']==2
    assert len(evidence('corrections')['changes'])==4
    a=evidence('arm-crossing')
    assert len({w['witness']['vertices'] for w in a['rows']})==1
    assert all(w['witness']['time']<5.4<w['cut']<=w['conditionalEnd'] for w in a['rows'])
    assert a['release']['thighPair']>30
    pair=evidence('release-pair')
    assert [pair['pair']]==a['release']['overlapping']
    assert pair['clearPairs']==231 and not pair['unresolved']
    assert abs(evidence('refinement')['unsplitMinusSplitUs'])<.001
    table=io.StringIO()
    w=csv.DictWriter(table,fieldnames=list(lines[0]),lineterminator='\n')
    w.writeheader();w.writerows(lines)
    write('trials.csv',table.getvalue().encode())
    write('findings.json',(json.dumps(dict(arms=compared,counts=counts,paired=pairs),indent=2)+'\n').encode())
    print('Checked',compared,'rows',counts)
if __name__=='__main__':
    if (s/'SHA256SUMS').exists(): checksum()
    audit()
