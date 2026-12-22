"""Add passive taps in a temporary verified Joint tree, leave all sealed games untouched."""
from seal import *
from audit import measure
import sys, shutil, difflib

def once(s,old,new):
    assert s.count(old)==1,old
    return s.replace(old,new)
def taps(w):
    patch=[]
    def edit(path,edits):
        p=w/path
        orig=s=p.read_text()
        for anchor,after in edits:
            s=once(s,anchor,anchor+after)
        p.write_text(s)
        patch.extend(difflib.unified_diff(orig.splitlines(True),s.splitlines(True),fromfile='a/'+path,tofile='b/'+path))
    edit('src/small-match/player.ts',[
        ("    const utility = benefit - cost - 5 * risk",
         "\n    globalThis.quiet.option(kick, base, delay, benefit, cost, risk, utility, receiver, start, end, defenders)"),
        ("        const kick = chooseKick(belief, ball, options, runs)",
         "\n        globalThis.quiet.pick(belief, kick)")])
    edit('src/eleven/decisions.ts',[
        ("            const gain = clamp(advance, -10, 18) * (.09 + .15 * plan.direct)",
         "\n            globalThis.quiet.outlet(plan.direct, room, advance, seconds, metres, receiver.age, !!view.restart)")])
    edit('src/small-match/engine.ts',[
        ('    const { position, velocity } = ball',
         '\n    globalThis.quiet.clock(tick, period.endTick)'),
        ('      clearPosts(ankles, boots, before, players, pitch)',
         '\n      if (globalThis.quiet.armed) globalThis.quiet.motor(step, boots, players, ball)'),
        ('            events.push(event)',
         '\n            globalThis.quiet.hit(event, contact, step, players, boots, intents[index])')])
    return ''.join(patch)
def run(w,which,g,dry):
    # Retain the exact sample, digest, match, fixture and final score logic.
    # Drop the original disk writer to avoid outputting full paths or events.
    probe=taps(w)
    template=recorder(g['arm'])
    raw=template[:template.index('for(const [name,val] of Object.entries({summary:data')]
    raw=once(raw,'for(let s of match(c)){',"""import {openProbe} from './probe.mjs'
const monitor=openProbe(c,initial)
globalThis.quiet=monitor
for(let s of match(c)){
 monitor.frame(s)""")
    raw+="""
assert.equal(initial,JSON.stringify(c))
assert.equal(starts.length,2)
monitor.close({data,extra,starts,events,changes,paths})
"""
    (w/'record.mjs').write_text(raw)
    shutil.copyfile(HERE/'probe.mjs',w/'probe.mjs')
    if not (OUT/'observer.diff').exists():
        save_file=OUT/'observer.diff'
        with save_file.open('x') as f:f.write(probe)
    assert (OUT/'observer.diff').read_text()==probe
    receipt=read(OUT/(which+'-events.json'))
    assert measure(g)=={k:v for k,v in receipt.items() if k!='pair'}
    env={**os.environ,'QUIET_INPUT':str(g['d']),'QUIET_AUDIT':str(OUT/(which+'-events.json'))}
    cmd=['node','--single-threaded']
    if dry:
        for path in ['record.mjs','probe.mjs','src/small-match/player.ts','src/eleven/decisions.ts','src/small-match/engine.ts']:
            sp.run(cmd+['--check',path],cwd=w,check=True,timeout=3,env=env)
        # Fixture reconstruction through the producer's original prelude. No game.
        (w/'prelude.mjs').write_text(raw[:raw.index('for(let s of match(c)){')]+'\nconsole.log("Checked fixture and imports, no simulation")\n')
        sp.run(cmd+['prelude.mjs',str(g['seed']),g['arm']],cwd=w,check=True,timeout=3,env=env)
        checked(w/'fixture.json',g['passed']['hashes']['fixture.json'])
        return
    cmd+=['record.mjs',str(g['seed']),g['arm']]
    seconds=float(os.environ['QUIET_STOP'])-time.monotonic()-1.5
    assert seconds>39
    sp.run(cmd,cwd=w,check=True,timeout=seconds,env=env)
    checked(w/'fixture.json',g['passed']['hashes']['fixture.json'])
    result=read(w/'trace.json')
    assert result['verified'] and result['identity']['hashes']==receipt['hashes']
    result.update(instrumented=sha(raw.encode()),edits=sha(probe.encode()),probe=digest(w/'probe.mjs'),
                  choices=digest(w/'choices.csv.gz'),node='v24.13.0',base=BASE,patch=PATCH)
    assert (w/'choices.csv.gz').stat().st_size < 1_000_000
    save(which+'-trace.json',result)
    with (OUT/(which+'-choices.csv.gz')).open('xb') as f:f.write((w/'choices.csv.gz').read_bytes())
if __name__=='__main__':
    which=sys.argv[1]
    assert sys.argv[2:] in ([],['--dry'])
    with snapshot() as w:run(w,which,load(which),'--dry' in sys.argv)
