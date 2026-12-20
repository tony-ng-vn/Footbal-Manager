"""Pair by opening, keeping all same-match requests in the same group."""
import argparse
from collections import Counter
import json
from math import sqrt
from pathlib import Path

ACTIONS = ['go', 'delay', 'reconsider']


def paired(rows):
    """Each opening supplies a numerator difference and its denominator."""
    n = len(rows)
    total = sum(x for x, _ in rows)
    size = sum(y for _, y in rows)
    if not size or n < 2:
        return dict(total=total, n=size)
    mean = total / size
    se = sqrt(n / (n - 1) * sum((x - mean * y)**2 for x, y in rows)) / size
    return dict(total=total, n=size, mean=round(mean, 6),
                interval=[round(mean - 1.96 * se, 6), round(mean + 1.96 * se, 6)])


def decisions(games, model, pressure=False):
    groups, choices, outcomes, fixed = [], Counter(), Counter(), Counter()
    rescues = costs = recoverable = 0
    for g in games:
        delta = n = 0
        for d in g['decisions']:
            if pressure and not d['pressure']:
                continue
            n += 1
            scored = [y == 'direct' for y in d['outcomes']]
            picked = d['choices'][model]
            for i, action in enumerate(ACTIONS):
                fixed[action] += scored[i]
            choices[ACTIONS[picked]] += 1
            outcomes[d['outcomes'][picked]] += 1
            recoverable += not scored[0] and any(scored)
            rescues += not scored[0] and scored[picked]
            costs += scored[0] and not scored[picked]
            delta += int(scored[picked]) - int(scored[0])
        groups.append((delta, n))
    return dict(difference=paired(groups), choices=choices, outcomes=outcomes, fixed=fixed,
                rescued=rescues, missed=costs, recoverable=recoverable)


def minutes(games, mixed):
    first, second = Counter(), Counter()
    changes, live, choices, flags = [], [], Counter(), Counter()
    longest = 0
    for g in games:
        base, both, amber, cobalt = g['matches']
        group = [amber, cobalt] if mixed else [base, both]
        for m in group:
            if m['errors']:
                raise ValueError(f"Audit failure at {g['seed']}")
            flags.update(m['warnings'])
            choices.update(m.get('counts', {}))
            longest = max(longest, m.get('consecutive', 0))
        if mixed:
            a = [amber['teams'][1], cobalt['teams'][0]]
            b = [amber['teams'][0], cobalt['teams'][1]]
        else:
            a, b = base['teams'], both['teams']
        before, after = Counter(), Counter()
        for t in a:
            before.update(t)
        for t in b:
            after.update(t)
        first.update(before)
        second.update(after)
        changes.append((after['openDirect'] - before['openDirect'], 2))
        live.append([m['liveSeconds'] for m in group])
    return dict(reference=first, trained=second, perTeamMinute=paired(changes),
                liveSeconds=[round(sum(c)/len(c), 2) for c in zip(*live)], choices=choices,
                longestConsecutiveWait=longest, warnings=flags)


def report(folder, first, count):
    selection = json.loads((folder / 'selection.json').read_text())
    chosen = selection['selected']
    data = [json.loads(line) for p in sorted(folder.glob('test-*.jsonl')) for line in p.read_text().splitlines()]
    games = sorted(data, key=lambda g: g['seed'])
    if [g['seed'] for g in games] != list(range(first, first+count)) or any(g['model'] != chosen for g in games):
        raise ValueError('Missing, duplicate or unmatched test results')
    changes = sum(d['choices']['stationary'] != d['choices']['full']
                  for g in games for d in g['decisions'])
    return dict(first=first, games=count, model=chosen,
                velocityHidden=dict(changedChoices=changes, decisions=decisions(games, 'stationary')),
                decisions={m: decisions(games, m) for m in selection['best']},
                pressure=decisions(games, chosen, True), both=minutes(games, False), mixed=minutes(games, True))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('folder', type=Path)
    parser.add_argument('--first', type=int, default=1201)
    parser.add_argument('--count', type=int, default=192)
    args = parser.parse_args()
    print(json.dumps(report(args.folder, args.first, args.count), indent=2))
