import csv, json, math, pathlib
p=pathlib.Path(__file__).parent
get=lambda n: json.loads((p/(n+'.json')).read_text())
fields='prefix solver in_peak100ms step tick substep fraction time_s instant player kind new_episode cause gap_mm predicted_reclose_ms normal_before_closing_mps swept_closing_mps normal_after_separating_mps power_mismatch_mps Jx_Ns Jy_Ns Jz_Ns Jnorm_Ns normal_Ns prescribed_J travel_J in_speed_mps out_speed_mps spin_in_x spin_in_y spin_in_z spin_out_x spin_out_y spin_out_z instant_dK_J instant_dKspin_J'.split()
n=0
with (p/'impulses.csv').open('w') as f:
    w=csv.writer(f)
    w.writerow(fields)
    for prefix in ['stock','r9']:
        for solver in ['stock','r9','height','closing','both','chosen']:
            label={'chosen':'chosen-dev','stock':'height','r9':'height'}.get(solver,solver)
            item=get(label+'-'+prefix+'-'+solver)
            start=item['summary']['peak']['start']
            records=iter(item['records'])
            valid=0
            for j,g in enumerate(item['groups']):
                for i,h in enumerate(g['loads']):
                    detail=next(records)
                    assert(detail['id'],detail['time'])==(h['id'],h['time'])
                    ispeak=int(start-1e-12<=h['time']<start+.1-1e-12)
                    hit=(h.get('otherAlone') or {}).get('firstSec')
                    row=[prefix,solver,ispeak,h['step'],h['tick'],h['substep'],h['u'],h['time'],j,h['id'],h['kind'],int(detail['episode']),detail['cause'],1000*h['gap'],None if hit is None else hit*1000,h['closing'],h['swept'],h['relativeAfter'],h['mismatch'],*h['J'].values(),h['magnitude'],h['Jn'],h['driveWork'],h['travelWork'],g['inSpeed'],g['outSpeed'],*g['spinIn'].values(),*g['spinOut'].values(),None if i else g['dK'],None if i else g['dSpin']]
                    assert len(row)==len(fields)
                    w.writerow(row)
                    n+=1
                    valid+=ispeak
            assert valid==item['window']['raw'] and next(records,None)==None
print(n,'impulses. Each joint energy appears only once per instant.')
