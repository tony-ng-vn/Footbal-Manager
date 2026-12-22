"""Static, read-only checks on the result packet, freezes and derived tables."""
from pathlib import Path
from collections import Counter
import csv, hashlib, json, re, sys, datetime

d=Path(__file__).resolve().parent
r=Path('research/phase1/delivery')
s=Path('artifacts/delivery')
def read(name):
    return json.loads((d/name).read_text())
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()
a=read('freeze.json')
b=read('freeze-v2.json')
early=a['manifest']
late=b['manifest']
assert early['engines']==late['engines']
assert all(early['pins'][k]==late['pins'][k] for k in early['pins'] if k not in ('package.log','delivery.patch'))
assert early['pins']['delivery.patch']==digest(d/'pre-repair/delivery.patch')
assert early['pins']['package.log']==digest(d/'pre-repair/package.log')
for file,h in early['files'].items():
    assert digest(s/'checked'/r/file)==h
expected={'README.md','case.mjs','links.test.mjs','matched.mjs','report.mjs','run.mjs'}
assert {key for key in late['files'] if early['files'].get(key)!=late['files'][key]}==expected
assert all(early['files'][key]==late['files'][key] for key in
           ('choices.mjs','fork.mjs','tape.mjs','outcomes.mjs','stats.mjs','recount.py','export.mjs'))
patch=(d/'delivery.patch').read_text(encoding='ascii')
names=re.findall(r'^diff --git a/(\S+) b/\1$',patch,re.M)
assert len(names)==20==patch.count('new file mode 100644')
assert set(names)=={(r/path).as_posix() for path in late['files']}
assert all(s not in patch for s in ('/Users/','/private/','/tmp/','98410','node_modules/'))
assert len({(s/'arms'/k/'src/small-match/engine.ts').stat().st_ino for k in late['engines']})==4
assert all(not f.is_symlink() for f in (s/'arms').rglob('*'))
print('Verified both input snapshots, identical engines across freezes, independent source copies and 20 evaluation-only patch files.')
checks=(d/'preserved.log').read_text().splitlines()
assert len(checks)==27 and all(l.endswith(': OK') for l in checks)
assert read('recount.json')['verified']==1578 and read('recount-dev.json')['verified']==788
assert read('audit.json')['intervalsChecked']==96
assert read('decision.json')['strict_subset_after_link_repair']['releases']==1175
assert len([l for l in (d/'native-replay.log').read_text().splitlines() if l.endswith('passes')])==8
rounds=read('feedback.json')
assert len(rounds)==16 and all(i==x['round'] and all(x.get(y) for y in ('utc','hypothesis','change','command','inputs','outcome','feedback','decision','next')) for i,x in enumerate(rounds,1))
log=[json.loads(e) for e in (d/'cpu.jsonl').read_text().splitlines()]
jobs=[v for v in log if 'confirm' in v['cmd']]
assert a['utc']<jobs[0]['utc']<b['utc']<jobs[1]['utc']
assert len(jobs)==5 and [j['code'] for j in jobs]==[1,0,0,0,0]
assert max(row['wall'] for row in log)<40
print('The original freeze preceded batch zero. The repair freeze preceded all resumed work. All 27 preserved tapes verified.')
print('Checked all 16 feedback rounds, 96 paired intervals and 8 native replays.')
with (d/'passes.csv').open() as f:
    passes=list(csv.DictReader(f))
assert len(passes)==2366
assert len({(r['file'],r['event']) for r in passes})==len(passes)
assert len({r['seed'] for r in passes})==26
assert all((d/r['file']).is_file() for r in passes)
held=[r for r in passes if r['file'].startswith('final-')]
assert len(held)==1578
assert len({r['file'] for r in held})==128
assert {int(r['seed']) for r in held}==set(range(9865500,9865516))
assert sum(r['loss']=='True' for r in held)==307
assert sum(r['complete']=='True' for r in held)==975
assert sum(r['act_side']=='unknown' for r in held)==213
assert sum(r['act_side']=='contest' for r in held)==3
assert sum(r['act_side']=='censored' for r in held)==0
assert sum(r['foot_side']=='opp' for r in held)==304
assert sum(r['foot_side']=='opp' and r['loss']=='True' for r in held)==206
assert sum(r['foot_side']=='opp' and r['act_side'] in ('mate','self','joint') for r in held)==44
assert sum(r['path_samples']=='0' for r in held)==41
assert sum(r['oneTouch']=='True' for r in held)==31
assert sum(r['retouch']=='True' for r in held)==89
with (d/'later.csv').open() as f:
    nxt=[r for r in csv.DictReader(f) if r['folder'].startswith('final-')]
assert Counter(e['outcome'] for e in nxt)==dict(returned=56,repeat=184,contest=3,dead=2,unknown=60)
assert {(r['file'],r['event']) for r in held if r['act_side']=='opp'}=={(e['folder']+'/'+e['file'],e['pass_event']) for e in nxt}
print('Reconciled 2366 CSV rows, including all 1578 prospective releases and the 305 subsequent opponent actions.')
for doc in d.glob('*.md'):
    text=doc.read_text(encoding='ascii')
    for link in re.findall(r'\]\(([^)]+)\)',text):
        if not link.startswith(('https://','http://','#')):
            assert (d/link.split('#')[0]).exists(),(doc.name,link)
    for paragraph in re.split(r'\n\s*\n',text):
        if paragraph.startswith('| '):
            assert len({l.count('|') for l in paragraph.splitlines()})==1,(doc,paragraph)
html=(d/'intervals.html').read_text(encoding='ascii')
assert html.count('class="grid case ')==8 and 'src=' not in html
print('Local document links, tables and eight plotted estimates checked.')
print('Verified at',datetime.datetime.now(datetime.timezone.utc).isoformat())
