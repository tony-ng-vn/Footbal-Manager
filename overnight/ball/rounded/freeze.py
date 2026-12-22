from pathlib import Path
import hashlib,subprocess,json,sys,datetime
p=Path(__file__).parent
sha=lambda f:hashlib.sha256(f.read_bytes()).hexdigest()
names=['FREEZE.md','probe.mjs','reference.mjs','controls.mjs','air.mjs','edges.mjs','support.mjs','transfer.mjs','weak.mjs','signals.mjs','pressure.mjs','motor.mjs','anchors.mjs','live.mjs','history.mjs','burst.mjs','direct.mjs','release3d.mjs','fresh-physics.sh','fresh-contacts.sh','fresh-tape.sh','use.mjs','build.mjs','build-four.mjs','patches.json','run.sh','measure.py','oracle.py','cost.mjs','forensics.mjs','timed-oracle.mjs']
files=[p/x for x in names]+sorted(p.glob('*.patch'))+sorted(p.glob('versions/*/*.ts'))+sorted((p/'cases/tests').glob('*.ts'))
work=[Path(f) for f in json.loads((p/'patches.json').read_text())[0]['files']]+[Path(n) for n in ['src/small-match/rules/compression.ts','src/physics/motion.ts','src/small-match/turf.ts','src/physics/strike.ts','src/small-match/engine.ts','src/small-match/rules/frame.ts']]
historical=[p.parent/n for n in ['HANDOFF.md','ball.patch','round7.diff','round9.diff','support/HANDOFF.md','support/ball.patch','support/feedback.json','support/burst-starts.json','support/overlap-squeeze-raw.json','support/height-only.patch','support/FREEZE.md']]
for f in files+work+historical:assert f.is_file()
text=''.join(sha(f)+'  '+str(f.absolute())+'\n' for f in files+work+historical)
out=p/'FREEZE.sha256'
if sys.argv[1]=='seal':
 assert not out.exists() and not list(p.glob('fresh-*-summary.json'))
 out.write_text(text)
 print('sealed',datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds'))
else:
 assert out.read_text()==text
print('verified',len(files),len(work),len(historical),sha(out))
