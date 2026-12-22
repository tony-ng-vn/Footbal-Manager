"""Separate the request identity field from whether the support command changed."""
import csv, io, json, subprocess, sys, zipfile, runpy
from pathlib import Path

out = Path(__file__).resolve().parent
old = out/'initial-table-fields.zip'
subprocess.run(['bash','-n',str(out/'replay.sh')],check=True)
named = ['audit.py','pairs.json','cases.csv']
if not old.exists():
    assert sys.argv[1:]==['--correct']
    with zipfile.ZipFile(old,'x',compression=zipfile.ZIP_DEFLATED) as z:
        for f in named: z.write(out/f, f)
with zipfile.ZipFile(old) as z:
    original = {f:z.read(f) for f in named}
before = b"    return exact(r) and r['old']['detail']['deliveredRequest'] and r['fixed']['detail']['deliveredRequest']"
after = b"    return bool(r['cut'] and r['sameKick'] and r['old']['detail']['deliveredRequest'] and r['fixed']['detail']['deliveredRequest'])"
assert original['audit.py'].count(before)==1
fixed = original['audit.py'].replace(before,after)
if sys.argv[1:]==['--correct']:
    assert (out/'audit.py').read_bytes() in [original['audit.py'],fixed]
    original_summary = (out/'audit.json').read_bytes()
    (out/'audit.py').write_bytes(fixed)
    sys.argv = [str(out/'audit.py')]
    runpy.run_path(sys.argv[0],run_name='__main__')
    assert original_summary==(out/'audit.json').read_bytes()
else:
    assert sys.argv[1:]==['--check']
assert (out/'audit.py').read_bytes()==fixed
for f,col,was,now in [('pairs.json','sameRequest',False,True),('cases.csv','same_request','False','True')]:
    read = json.loads if f.endswith('json') else lambda data:list(csv.DictReader(io.StringIO(data.decode())))
    initial, current = read(original[f]), read((out/f).read_bytes())
    corrected=0
    for r in initial:
        if str((r.get('case') or [r.get('seed')])[0])=='9898415':
            assert r[col]==was
            r[col]=now
            corrected+=1
    assert corrected==4 and initial==current
print('Four explanation-only rows now show the identical original request independently of the movement flag.')
if sys.argv[1:]==[]:
    sys.argv=[str(out/'review.py'),'--check']
    runpy.run_path(sys.argv[0],run_name='__main__')
