"""Final local checks and digests for the self-contained evidence bundle."""
import re,subprocess,runpy
from pathlib import Path
root=Path(__file__).resolve().parent
results=runpy.run_path(str(root/'verify-complete.py'))
sha=results['sha']
assert len(results['rounds'])==24
assert subprocess.check_output(['git','diff','--name-only','fa0d8af'])==b''
for file in [*root.glob('*.md'),root/'feedback.json']:
    content=file.read_text('ascii')
    assert content.strip() and content.endswith('\n')
    for target in re.findall(r'\]\(([^)]+)\)',content):
        if not target.startswith('https://'):assert (root/target.split('#')[0]).exists(),target
    assert not any(line.rstrip()!=line for line in content.splitlines())
assert sha(root/'pose-complete.patch') in (root/'HANDOFF.md').read_text()
assert '38e33b92d94c68ce96c3c90715a6892daf056bcf' in (root/'coord-final.log').read_text()
assert not list(root.glob('pose-modules-*'))
files=sorted(f for f in root.iterdir() if f.is_file() and f.name not in ['closeout.log','cpu.log','EVIDENCE.sha256'])
manifest=''.join(sha(f)+'  '+f.name+'\n' for f in files)
path=root/'EVIDENCE.sha256'
if path.exists():assert path.read_text()==manifest
else:path.write_text(manifest)
print('All internal document links, ASCII, checkout, tracking, complete patch digest and',len(files),'file signatures verified.')
