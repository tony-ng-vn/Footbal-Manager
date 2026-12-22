"""Check the archived proof, scores, downstream records and local patch."""
from pathlib import Path
import runpy,sys
out=Path(__file__).resolve().parent
check = '--check' in sys.argv
for filename in ['archive.py','audit.py','follow.py','package.py']:
    script=out/filename
    sys.argv=[str(script)]+(['--check'] if check or filename=='audit.py' else [])
    runpy.run_path(str(script),run_name='__main__')
if check and (out/"initial-table-fields.zip").exists():
    sys.argv=[str(out/"tables.py"),"--check"]
    runpy.run_path(sys.argv[0],run_name="__main__")
