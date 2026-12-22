"""Read-only cross-check of the delivered evidence. No draw or solver is run."""
from collections import Counter, defaultdict
from pathlib import Path
import csv
import gzip
import hashlib
import json
import re

root = Path(__file__).resolve().parent


def read(name):
    return json.loads((root / name).read_bytes())


def compressed(name):
    with gzip.open(root / name) as stream:
        return json.load(stream)


def csv_rows(name):
    with (root / 'results' / name).open(newline='') as stream:
        return list(csv.DictReader(stream))


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def count_events(audit, expected):
    for key, value in expected.items():
        assert audit[key] == value, (key, audit[key], value)


def totals(folder, names):
    summary = read(folder + '/summary.json')['tables']
    details = read(folder + '/details.json')
    out = Counter()
    for name in names:
        record = summary[name]
        values = record['clean']
        assert values['old'] + values['gain'] - values['loss'] == values['new']
        assert values['loss'] == 0
        assert values['n'] == values['new'] + sum(record['stops'].values())
        for side in ('A', 'B'):
            if side not in record:
                continue
            for field in ('credit', 'long', 'miss', 'launch'):
                assert record[side][field]['loss'] == 0, (folder, name, side, field)
        for field in ('decision', 'motion', 'badPrefix', 'creditLosses'):
            assert record['changes'][field] == 0, (folder, name, field)
        assert record['physical']['residual'] < 1e-8 and record['physical']['maxGap'] < 1e-8
        out.update(values)
        for when in ('first', 'later'):
            for what in ('time', 'angle', 'forwardLoss', 'forwardGain'):
                out[when + '_' + what] += record[when][what]
        out['commonLaterTime'] += details[name]['count'].get('common later timing', 0)
        assert details[name]['count'].get('common sequence', 0) == 0
    return dict(out)


rounds = read('feedback.json')
assert [row['round'] for row in rounds] == list(range(23))
assert all(len(row) == 10 and all(str(v).strip() for v in row.values()) for row in rounds)
seal = read('freeze.json')
assert len(seal['files']) == 100 and len(seal['evidence']) == 89
assert len(read('inputs.json')) == 45
assert len(read('results/ledger.json')['reports']) == 51
frozen = sha(root / 'freeze.json')
assert frozen == '596dfdc4e7be439fad1f5cc108142511ab741cedd96eb436b3d81102c421c4a7'
for name in ('contact.patch', 'contact-increment.patch'):
    assert sha(root / name) == seal['evidence'][name]
tests = (root / 'final-check/tests.txt').read_text()
assert all(re.search(r'\b' + key + r' ' + str(n) + r'\s*$', tests, re.M) for key, n in
           [('tests', 89), ('pass', 89), ('fail', 0), ('skipped', 0), ('cancelled', 0)])
assert (root / 'final-check/typecheck.txt').stat().st_size == 0
assert 'exit 0' in (root / 'final-check/checks.err').read_text()
assert 'All three outputs reproduced byte for byte.' in (root / 'baseline.txt').read_text()
assert 'overlap []' in (root / 'coordination-freeze.txt').read_text()

ledger = read('results/ledger.json')
fresh = read('fresh/arithmetic.json')
assert fresh['proof'] == frozen and not fresh['changes'] and len(fresh['failures']) == 28
assert fresh['records'] == 768 and fresh['draws'] == 96
count_events(ledger['count'], dict(spans=12384, events=144, shoe=62, induced=27, bearing=15))
count_events(fresh['events'], dict(events=1090, shoe=504, induced=158, bearing=9))
for audit in (ledger, fresh):
    for key in ['allWork', 'momentum', 'spinMomentum', 'hitDistance', 'immediateSign', 'oneUsClosing',
                'cone', 'passive', 'freeSign', 'workCeiling', 'pressureCeiling', 'recoveryBudget']:
        assert audit['worst'][key] <= 1e-8, (key, audit['worst'][key])
assert not fresh['directions']['common angle']
evidence = {k: len(csv_rows(k + '.csv')) for k in ['timeline', 'shoe', 'phases', 'driver']}
assert evidence == dict(timeline=225, shoe=62, phases=432, driver=566)
for r in csv_rows('driver.csv'):
    assert float(r['paid']) <= float(r['limit']) + 1e-9
    assert float(r['pressure']) <= float(r['momentum']) + 1e-9
case = defaultdict(list)
for r in csv_rows('shoe.csv'):
    assert abs(float(r['distance_mm']) - 165) < 1e-5 and float(r['one_us_m_s']) > 0
    assert float(r['outward_m_s']) >= -1e-11 and abs(float(r['balance_J'])) < 1e-8
    case[r['case']].append(r)
assert len(case) == 43
for side, count in [('Right', 6), ('Left', 7)]:
    near = case['near/fixed/' + side]
    repeat = case['9867857/chosen/' + side]
    pair = case['9867859/chosen/' + side]
    assert len(near) == 1 and len(repeat) == count
    assert all(float(c['reset_m_s']) < 0 < float(c['outward_m_s']) for c in (near[0], repeat[0]))
    assert len(pair) == 2 and pair[0]['marker'] != pair[1]['marker']
    assert .0292 < float(pair[1]['time_s']) - float(pair[0]['time_s']) < .0293
    for arm, first in [('active', 'away-8'), ('fixed', 'away-8'), ('outward', 'home-8')]:
        a, b = case['9868816-' + side + '-' + arm]
        assert a['k'] == b['k'] == '86' and a['marker'].startswith(first)
        assert a['marker'].split('/')[0] != b['marker'].split('/')[0] and float(a['time_s']) < float(b['time_s'])
split = compressed('results/splits.json.gz')
assert len(split['local']) == 552 and len(split['rows']) == 204
assert all(not x['stop'] and x['matched'] for x in split['rows'] + split['local'])
assert all(x['same'] and x['dt'] <= 100 and x['dx'] <= .1 and x['dv'] <= .01 for x in split['local'])
limits = compressed('results/limits.json.gz')
later = limits['later']
assert len(later) == 281 and max(x['physical'] for x in later) < 1
delays = [x for x in later if abs(x['dt']) > 100]
assert len(delays) == 12 and all(x['folder'] == 'results' for x in delays)
assert len(limits['limits']) == 34 and len(limits['ties']) == 162
controls = compressed('projected-controls.json.gz')
assert len(controls['cases']) == 576 and sum(not x['a']['stop'] for x in controls['cases']) == 358
assert controls['analyticError'] < 1e-8 and controls['sampleError'] < 1e-8
archived = totals('results', ['timing', 'encounter'])
new = totals('fresh', ['solo', 'pair', 'angle'])
count_events(archived, dict(n=3860, old=3440, new=3706, gain=266, loss=0, first_angle=188, commonLaterTime=12))
count_events(new, dict(n=768, old=732, new=740, gain=8, loss=0, first_angle=11, commonLaterTime=0))
repeat = (root / 'fresh/repeat.txt').read_text().splitlines()
assert len(repeat) == 5 and all(x.endswith('mismatches 0') for x in repeat)
assert sum(int(x.split('candidate ')[1].split()[0]) for x in repeat) == 768
assert sum(int(x.split('reversed ')[1].split()[0]) for x in repeat) == 64
gains = []
for name, (first, n) in seal['groups'].items():
    data = compressed('fresh/' + name + '.json.gz')
    assert data['proof'] == frozen and data['runs'] == data['stock']
    assert [r['key'] for r in data['rows']] == [k for k in range(first, first + n) for _ in range(2)]
    for row in data['rows']:
        for arm, record in row['arms'].items():
            old, now = record['old'], record['now']
            if old['clean']:
                assert now['clean'] and not record['d']['changed']
            elif now['clean']:
                gains.append([row['key'], row['side'], arm])
            if now['stop']:
                assert not any(now.get(role, {}).get('credit') for role in ('A', 'B'))
assert len(gains) == 8 and len(set(x[0] for x in gains)) == 4
print(json.dumps(dict(base=seal['base'], tree=seal['tree'], seal=frozen, rounds=len(rounds),
                      checks=89, archived=archived, new=new, newRecoveries=gains,
                      timingChanges=sorted(set(x['key'] for x in delays)), rows=evidence,
                      caseEvents=ledger['count'], freshEvents=fresh['events'],
                      maxWork_J=max(x['worst']['allWork'] for x in (ledger, fresh)),
                      decision='Keep in the two-foot lab. Measure compliance and skin before integration.'), indent=2))
