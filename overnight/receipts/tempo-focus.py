"""Pre-select counterexamples by time rather than how persuasive a motion looks."""
import tempo as m,json,collections,sys
p=m.D/'tempo-focus.json'
out={'seeds':{},'fast':[]}
t=m.Tape()
for seed in m.SEEDS:
    a=m.read_sim(seed,'base',t)[0]
    b=m.band(a)
    act=[dict(row,seed=seed) for row in b if row['result']=='pass' and row['delay']<=.25+1e-8]
    receive=[dict(row,seed=seed) for row in b if row['when']<=180]
    print(seed,'in 180s',len(receive),'rapid',len(act),'earliest',min([round(r['at'],2) for r in act] or [None]))
    out['fast']+=act
    out['seeds'][seed]=receive
for r in sorted(out['fast'],key=lambda r:r['at'])[:4]:
    print(r['seed'],r['at'],r['when'],r['actor'],r['receiving_intent'],r['first'],r['delay'],round(r['angle'] or 0),round(r['incoming']/r['travel'],2))
for r in out['fast']:
    if r['delivered'] and r['outgoing']>=4 and 45<=r['angle']<135:
        print('across',r['seed'],r['at'],r['actor'],round(r['delay'],2),r['first'],round(r['speed'],3),round(r['incoming']/r['travel'],2))
with p.open('x') as f:json.dump(out,f,indent=2)
