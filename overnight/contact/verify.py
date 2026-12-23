"""Recheck the sealed source, proof, records and reports in the assigned checkout."""
from pathlib import Path
import hashlib
import json
import os
import re
import subprocess
import sys

O = Path(__file__).resolve().parent
assert Path(os.environ['O']).resolve() == O
P = O.parent


def call(*argv):
    return subprocess.check_output(argv, text=True)


def py(file, *argv):
    return call(sys.executable, '-B', str(O / file), *argv)


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def verify():
    print(py('inputs.py'), end='')
    print(py('freeze.py'), end='')
    proof = py('package.py', '--verify')
    assert proof == (O / 'package-proof.txt').read_text()
    print(proof, end='')
    assert py('receipt.py') == (O / 'RESULT.json').read_text()
    print('Saved event counts, gains, losses, timing flags, stress grid and limits verified.')
    peer = P / 'receipts/closing-contact.json'
    if peer.exists() and peer.with_suffix('.py').exists():
        result = json.loads(py(peer.with_suffix('.py')))
        assert result == json.loads(peer.read_text())
        print('Independent closing reader matches the original parent receipt.', result['rows'])
    print(call('git', '-c', 'core.fsmonitor=false', 'diff', '--check'), end='')
    print(call('git', '-c', 'core.fsmonitor=false', 'status', '--short'), end='')
    assert 'overlap []' in (O / 'coordination-final.txt').read_text()
    notes = ['HANDOFF.md', 'EVIDENCE.md', 'CORRECTIONS.md', 'PHYSICS.md', 'REPRODUCE.md', 'RESOURCE.md']
    paths = sorted(p for p in O.rglob('*') if p.is_file() and p.suffix in
                   {'.sh', '.mjs', '.py', '.md', '.patch', '.gz', '.json', '.csv', '.txt', '.err', ''} and
                   p.relative_to(O).as_posix() not in
                   {'verification.txt', 'verification.err', 'RESOURCE.md', 'compute.jsonl', 'evidence.sha256'}
                   and not p.name.startswith('verify-again'))
    manifest = ''.join(sha(p) + '  ' + p.relative_to(O).as_posix() + '\n' for p in paths)
    stored = O / 'evidence.sha256'
    if '--record' in sys.argv:
        with stored.open('x') as stream:
            stream.write(manifest)
    for row in stored.read_text().splitlines():
        digest, name = row.split('  ', 1)
        assert sha(O / name) == digest, name
    print('Verified', len(stored.read_text().splitlines()), 'stored SHA-256 digests.')
    n = 0
    for name in notes:
        contents = (O / name).read_text(encoding='ascii')
        for link in re.findall(r'\]\(([^)]+)\)', contents):
            if link.startswith('https://'):
                continue
            assert (O / link).exists(), (name, link)
            n += 1
    print('Verified ASCII and', n, 'local links in', len(notes), 'handoff files.')
    log = [json.loads(t) for t in (O / 'compute.jsonl').read_text().splitlines()]
    assert all(entry['elapsed'] < 40 and entry['cpu'] < 40 for entry in log)
    print('Before this verifier:', len(log), 'payloads,', round(sum(x['cpu'] for x in log), 6), 'CPU,',
          round(sum(x['charge'] for x in log), 6), 'charged seconds.')
    print('Longest recorded payload:', round(max(x['elapsed'] for x in log), 6), 'elapsed,',
          round(max(x['cpu'] for x in log), 6), 'CPU seconds.')
    print('All closing checks passed.')


if __name__ == '__main__':
    verify()
