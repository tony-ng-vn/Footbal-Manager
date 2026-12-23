import json,sys
from pathlib import Path
out=Path(__file__).parent
sys.path.insert(0,'research/phase1/body/brace')
from assess import main, load_slices
for group in sys.argv[1:]:
    parts=sorted(out.glob(group+'-[0-9][0-9].json'))
    actual,names,rows=load_slices(parts)
    assert actual==group
    raw=out/(group+'.json')
    assert not raw.exists()
    raw.write_text(json.dumps(dict(group=group,start=0,names=names,player='receiver',hz=500,rows=rows),separators=(',',':'),allow_nan=False)+'\n')
    sys.argv=['assess',str(out/(group+'-stats.json')),*map(str,parts)]
    main()
