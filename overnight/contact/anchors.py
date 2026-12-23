"""Extract selected positive and negative controls from already assessed arms."""
import csv
import gzip
import json
from pathlib import Path
import sys

O = Path(__file__).resolve().parent
keep = {
    'near': ['fixed'], 'wide': ['chosen', 'stride'], 'concealedFast': ['fixed'],
    9867851: ['chosen'], 9867857: ['chosen'], 9867859: ['chosen'], 9867832: ['chosen'],
    9868503: ['solo', 'aloneB', 'active', 'stride', 'phase', 'half', 'shift'],
    9868512: ['opposite'], 9868524: ['lateA'], 9868602: ['active', 'earlier', 'lag', 'blind'],
    9868816: ['solo', 'aloneB', 'active', 'fixed', 'outward', 'stride'],
    9879508: ['fixed'], 9879600: ['chosen'], 9879609: ['stride'], 9879815: ['fixed']
}
out = []
for folder, prefixes in [('results', ('timing-', 'encounter-')), ('fresh', ('solo-', 'pair-'))]:
    for f in sorted((O / folder).glob('*.json.gz')):
        if not f.name.startswith(prefixes):
            continue
        with gzip.open(f) as source:
            data = json.load(source)
        for row in data['rows']:
            key = row['key']
            if key not in keep:
                continue
            for arm, x in row['arms'].items():
                if arm not in keep[key] and key != 9868503:
                    continue
                for variant in ('old', 'now'):
                    a = x[variant]
                    fault = a.get('stop') or a.get('invalid') or {}
                    r = dict(source=f.name, key=key, side=row['side'], arm=arm, variant=variant,
                             complete=a['clean'], cutoff_s=fault.get('time'), reason=fault.get('reason'),
                             event_times_s=' '.join(str(h['time']) for h in a['hits']),
                             surfaces=' '.join('/'.join([h['who'], h['side'], h['part']]) for h in a['hits']))
                    for who in ('A', 'B'):
                        p = a.get(who, {})
                        for field in ('status', 'tick', 'launch', 'miss', 'credit', 'long', 'unsupported', 'unknown', 'min', 'post'):
                            r[who + '_' + field] = p.get(field)
                    out.append(r)
writer = csv.DictWriter(sys.stdout, fieldnames=list(out[0]), lineterminator='\n')
writer.writeheader()
writer.writerows(out)
