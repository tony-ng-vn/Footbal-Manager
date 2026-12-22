import os,json,pathlib
p=pathlib.Path(os.environ['S'])/'feedback.json'
a=json.loads(p.read_text())
assert len(a)==1
a[0]['correction']={'cause':'The early stride control passed mutable skin vertices to the detached comparison, corrupting the prior endpoint of a stride-only chord. The off-overlay paths exposed this. Clone before translating. The frozen and detached metrics did not change.','earlierInvalidValues':a[0]['outcome']['ordinaryStrideMm'],'log':'cycle1-corrected.log','data':'diagnosis-corrected.json'}
a[0]['outcome']['ordinaryStrideMm']=[0.961,0.860]
p.write_text(json.dumps(a,indent=2)+'\n')
