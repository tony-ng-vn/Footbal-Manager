"""Read just the mesh team's two tiny witnesses, without editing their work."""
from pathlib import Path
import os, hashlib
d=Path(os.environ['S'])
pins={'direct.json':'93238b60c04351ebf077c73eacf2a178aef2101125d99c5945519ca602557954',
      'direct-proof.json':'0ebe31949a642a5fbbb19221630426fadd70690d64c34652df439a4d527df7bc',
      'refined-proof.json':'fef6bc1bf35d667670d67635af0e05a7a200a6744aee4af23d75ee98c0284098'}
(d/'inputs/mesh').mkdir(exist_ok=True)
for key,pin in pins.items():
    content=(d.parent/'mesh'/key).read_bytes()
    assert hashlib.sha256(content).hexdigest()==pin
    target=d/'inputs/mesh'/key
    if not target.exists():
        with target.open('xb') as f: f.write(content)
    assert target.read_bytes()==content
    print(key,pin)
