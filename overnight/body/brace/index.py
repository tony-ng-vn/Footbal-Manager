import csv,sys,json
from pathlib import Path
from log import read
out=Path(__file__).parent
sys.path.insert(0,'research/phase1/body/brace')
from paired import outcome,LANES
from candidates import margin
from support import Signal
from assess import angle_error
items=[]
for panel in ['quiet','dev','validation','final','reverse','mirror','settle']:
    rows=read(panel+'.json')['rows'] if panel!='dev' else read('dev-a.json')['rows']+read('dev-b.json')['rows']
    if panel in ['dev','quiet']:
        for variant in ['finite','retry','contact','flight','transfer']:
            ds=read(panel+'-'+variant+'.json')['decisions']
            for r,d in zip(rows,ds):
                assert d['key']==[r['case'][k] for k in ('seed','sign','lateral')]
                r['sensor']['plans'].update(d['plans'])
    for i,r in enumerate(rows):
        c=r['case']
        for arm,plan in r['sensor']['plans'].items():
            sensor=r['late_sensor'] if arm.startswith('late') else r['sensor']
            real=[s for s in sensor['senses'] if s['k'] in {k for k,_ in plan['checks']}]
            s=Signal(**{k:real[-1][k] for k in Signal.__annotations__}) if real else None
            for label in LANES:
                g=outcome(r,arm,label)
                ref=outcome(r,'never',label)
                now=outcome(r,'always',label)
                later=outcome(r,'delay',label)
                score=g['score']
                cmd=g['command']
                assert bool(cmd)==bool(plan['start'])
                lands=[e for e in g['landings'] if e['after_cue'] and e['loaded'] is not None and
                       (g['fall_ms'] is None or (e['loaded']-c['onset'])*2<g['fall_ms'])]
                def when(j):return (lands[j]['loaded']-c['onset'])*2 if len(lands)>j else None
                plant=(1 if cmd['boot']=='left_foot' else 0) if cmd else None
                items.append(dict(panel=panel,index=i,seed=c['seed'],mirror=c['sign'],arm=arm,lane=label,
                    angle_deg=c['angle'],speed_mps=c['speed'],lateral_Ns=c['lateral'],back_Ns=c['back'],counter_Ns=c['counter'],
                    intended_boot=c['target'],grip=c['grip'],onset_ms=2*c['onset'],target_deg=score['lane_deg'],
                    decision=' | '.join(f'{2*k} ms {why}' for k,why in plan['checks']) or ('no boot pressure' if sensor['first_pressure'] is None else 'no eligible decision'),
                    current_N=round(735.75*s.now_bw,3) if s else None,recent_N=round(735.75*s.mean_bw,3) if s else None,
                    tilt_deg=round(s.worst_deg,4) if s else None,single_mm=round(1000*s.margin,4) if s else None,
                    margin_340_mm=round(1000*margin(s),4) if s else None,margin_250_mm=round(1000*margin(s,.25),4) if s else None,
                    start_ms=2*plan['start'] if plan['start'] else None,first_motor_ms=2*cmd['first_motor'] if cmd else None,
                    first_hit_ms=2*g['episodes'][0]['start'] if g['episodes'] else None,
                    first_released=g['first_release'],settled_from_hit_ms=g['settled_ms'],free_500=g['clean_500'],
                    powered=score['powered'],directed=score['directed'],supported=score['supported'],reason=score['status'],
                    heading_deg=score.get('heading_deg'),max_angle_error_deg=round(angle_error(score),4) if score['powered'] else None,
                    added_Ns=score.get('extra_along_Ns'),preimpact_load_N=score.get('plant_N'),
                    first_landing_from_push_ms=when(0),second_landing_from_push_ms=when(1),
                    fall_from_push_ms=g['fall_ms'],recovery_from_push_ms=g['recovery_ms'],stable_under_50=g['stable_plant'],
                    cross_50_from_push_ms=g['crossed_ms'],early_left_mm=g['early_soles_mm'][0],early_right_mm=g['early_soles_mm'][1],
                    late_plant_mm=g['late_soles_mm'][plant] if cmd else None,left_mm=g['soles_mm'][0],right_mm=g['soles_mm'][1],
                    passive_fall_ms=ref['fall_ms'],passive_settled_ms=ref['settled_ms'],always_fall_ms=now['fall_ms'],
                    always_supported=now['score']['supported'],delay_supported=later['score']['supported'],digest=g['digest']))
with (out/'requests.csv').open('w',newline='') as f:
    writer=csv.DictWriter(f,fieldnames=items[0].keys())
    writer.writeheader()
    writer.writerows(items)
print(len(items),'records',len([r for r in items if r['panel']=='final' and r['arm']=='transfer' and not r['start_ms']]),'no swing in 64 final lane requests')
for group in ['validation','final']:
    s=read(group+'-stats.json')['stats']
    print(group,s['transfer']['primary']['comparisons']['never'],s['transfer']['contrary']['comparisons']['never'])
    print('versus delay',*[s['transfer'][l]['comparisons']['delay']['supported'] for l in LANES])
print('settled',*[read('settle.json')['stats']['late_support'][l]['comparisons']['never']['stable'] for l in LANES])
