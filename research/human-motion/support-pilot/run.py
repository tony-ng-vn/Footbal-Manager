"""Usage: run.py NEW_OUTPUT_DIR [D V H repeat]"""
from contextlib import redirect_stdout
from hashlib import sha256
from pathlib import Path
import sys
import pilot as p
from candidate import Balance

out = Path(sys.argv[1])
out.mkdir(exist_ok=True,parents=True)
for group in sys.argv[2:] or ['D','V','H','repeat']:
    assert sha256(Path(__file__).with_name('candidate.py').read_bytes()).hexdigest() == (
        'de5e642c2ab4420b28f305fabba6bc56e3e55d08fc81738007af5577c77bb187')
    for n,cls in enumerate([p.recovery.Recovery,Balance]):
        if group=='repeat':
            rows = [s.split()[1:] for s in (out/f'D{n}').read_text().splitlines()
                    if s.startswith('R ')]
            for i in (22,25):
                start,row = p.run(list(p.panel('D'))[i],cls)
                assert [sha256(start).hexdigest(),*map(str,row)]==rows[i]
        else:
            assert group in 'DVH'
            with (out/f'{group}{n}').open('x') as f, redirect_stdout(f):
                p.batch(group,cls)
        print(group,n,'ok',flush=True)
