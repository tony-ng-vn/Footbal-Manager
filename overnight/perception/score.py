"""Reduce a saved probe JSON file. Only pairs with identical prefixes and both images visible enter transfer totals."""
import json
import statistics
import sys
from pathlib import Path

report = json.loads(Path(sys.argv[1]).read_text())
opening = report['isolation']
eligible = [q for q in report.get('transfer', []) if q.get('matchedPrefix') and
            all(q[k]['ageS'] == [0, 0] for k in ('raw', 'candidate'))]
excluded = [q['seed'] for q in report.get('transfer', []) if q not in eligible]

def weighted(field, key):
    n = sum(r[field]['n'] for r in opening)
    return (sum((r[field][key] or 0) * r[field]['n'] for r in opening) / n) if n else None

def transfer(key):
    rows = [q[key] for q in eligible]
    if not rows:
        return None
    def touched(q, case):
        return (q[key][case]['first'] or {}).get('player') == q['id']
    return {
        'firstClean': sum(touched(q, 'clean') for q in eligible),
        'firstAltered': sum(touched(q, 'altered') for q in eligible),
        'noContact': [q['seed'] for q in eligible if q[key]['altered']['first'] is None],
        'forecastM': statistics.mean(r['forecastM'][1] for r in rows),
        'shiftOver1M': sum(r['targetM'] > 1 for r in rows),
        'changedInitialAction': sum(r['actions'][0][0] != r['actions'][1][0] for r in rows),
        'changedOverFive': sum(a != b for r in rows for a, b in zip(*r['actions'])),
        'switchesCleanAltered': [sum(a != b for r in rows for a, b in zip(r['actions'][k], r['actions'][k][1:]))
                                for k in (0, 1)],
        'atPlantM': statistics.mean(r['atPlantM'] for r in rows if r['atPlantM'] is not None),
        'missingPlant': sum(r['atPlantM'] is None for r in rows),
        'body250M': statistics.mean(r['body250M'] for r in rows),
        'body500M': statistics.mean(r['body500M'] for r in rows),
    }

def received(q, method):
    return (q[method]['altered']['first'] or {}).get('player') == q['id']

print(json.dumps({
    'group': report['group'],
    'rawAndCandidateM': {k: [report.get('original', {}).get(k, {}).get('meanM'), v['meanM']]
                         for k, v in report['controlled'].items()},
    'controls': {key: sum(r['counts'][key] for r in opening) for key in opening[0]['counts']},
    'isolation': {k: sum(r[k] for r in opening) for k in ('frames', 'actionDifferences', 'afterExpiry',
                  'turnCount', 'uniqueTouches', 'seen', 'delayed', 'unresolved')},
    'mateForecasts': {k: [sum(r[k]['n'] for r in opening), weighted(k, 'forecastM')]
                      for k in ('newlyHidden', 'shortReturn', 'longReturn')},
    'cleanForecast': {**{key: sum(r['cleanForecast'][key] for r in opening) for key in ('n', 'better', 'worse')},
                      **{key: weighted('cleanForecast', key) for key in ('rawM', 'filteredM')}},
    'transfer': {'n': len(eligible), 'skippedOrUnmatched': excluded,
                 'raw': transfer('raw'), 'candidate': transfer('candidate'),
                 'gains': [q['seed'] for q in eligible if received(q, 'candidate') and not received(q, 'raw')],
                 'losses': [q['seed'] for q in eligible if received(q, 'raw') and not received(q, 'candidate')]},
    'pressure': report['pressure'],
}, indent=2))
