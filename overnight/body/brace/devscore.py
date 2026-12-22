from pathlib import Path
import sys
out=Path(__file__).parent
sys.path.insert(0,'research/phase1/body/brace')
from assess import main
seedargs=sys.argv[1:]
for name,parts in [('quiet',['quiet']),('dev',['dev-a','dev-b'])]:
    suffix=seedargs[0] if seedargs else 'strict'
    sys.argv=['assess',str(out/(name+'-'+suffix+'.json')),*[str(out/(p+'.json')) for p in parts]]
    if seedargs:
        sys.argv.extend(['--challenge',suffix])
    main()
