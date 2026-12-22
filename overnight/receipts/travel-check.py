"""Check the frozen experiment in an existing Football Manager checkout."""
import argparse, hashlib, json, pathlib, subprocess, sys

d = pathlib.Path(__file__).resolve().parent
def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()

def require(test, explanation):
    if not test:
        raise SystemExit(explanation)

def inputs():
    names = set()
    for line in (d / 'SHA256SUMS').read_text().splitlines():
        h, name = line.split('  ', 1)
        require(pathlib.Path(name).name == name and name not in names, 'Invalid local manifest')
        require((d / name).is_file() and not (d / name).is_symlink() and digest(d / name) == h, 'Changed input: ' + name)
        names.add(name)
    require(names == {'README.md','check.py','verify.py','expected.json','Joint.patch','candidate.patch',
                      'Player Lab.html','Player Lab - Original.html','NOTICE.txt'}, 'Wrong archive members')
    return json.loads((d / 'expected.json').read_bytes())

def check_results(rows, expected, flag, complete, tests):
    require(rows[0]['base'] == expected['base'], 'Unexpected git base')
    require(rows[0]['patches'] == [{'name':flag, 'sha256':expected['patches'][flag]}], 'Unexpected revision')
    keys = ['seconds','seed','actors','tick','events','score','eventHash','coachHash','finalHash']
    required = {(15,83167),(15,2201)}
    if complete:
        required.update((5400,s) for s in (83167,2201,2202,2203,2204,2205))
    seen = {'candidate':set(), 'reference':set(), 'repeat':set()}
    for r in rows:
        if not r.get('stage'):
            continue
        mark = r['stage']
        require(mark in seen, 'Unexpected record')
        data = r['result']
        case = data['seconds'],data['seed']
        require(case not in seen[mark], 'Duplicate observation')
        seen[mark].add(case)
        if mark == 'reference':
            continue
        want = expected['results'][str(case[0]) + '-' + str(case[1])]
        for key in keys:
            require(data[key] == want[key], f'{flag} {mark} {case} differs on {key}')
    require(seen['candidate'] == required and seen['reference'] == required, 'Missing game')
    require(seen['repeat'] == {(15,83167),(15,2201)}, 'Missing short repeat')
    require(rows[-1] == dict(status='passed', cases=len(required), short_replays_repeated=2, tests=tests, patch_count=1), 'Run incomplete')
    return dict(status='verified', patch=flag, cases=len(required), short_repeats=2, tests=tests, node=rows[0]['node'])

def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--player', action='store_true', help='test the copy with the lab included instead of the small engine patch')
    ap.add_argument('--full', action='store_true', help='also simulate the six complete historical fixtures on both versions')
    ap.add_argument('--tests', action='store_true', help='also type check and run the normal project test files')
    args = ap.parse_args()
    data = inputs()
    patch = 'candidate.patch' if args.player else 'Joint.patch'
    command = [sys.executable, '-B', str(d/'verify.py')]
    if args.full:
        command.append('--full')
    if args.tests:
        command.append('--tests')
    command.append(str(d/patch))
    r = subprocess.run(command, stdout=subprocess.PIPE, text=True, check=True)
    sys.stdout.write(r.stdout)
    rows = [json.loads(s) for s in r.stdout.splitlines()]
    print(json.dumps(check_results(rows, data, patch, args.full, args.tests)))
if __name__ == '__main__':
    main()
