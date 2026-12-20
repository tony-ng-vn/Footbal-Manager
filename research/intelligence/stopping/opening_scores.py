"""Compare pass timing outcomes within a response group, paired by opening."""
import numpy as np

from early_transfer import paired
from protocol import digest


def summarize(first, rows, candidate, reference, step_ms):
    runs = np.array([r["ticks"] for r in rows])
    plays = {k: np.array([r[k] for r in rows], dtype=int)
             for k in rows[0] if k != "ticks"}
    a, b = plays[candidate], plays[reference]
    scores = {}
    for key, trials in plays.items():
        diff = trials[:, 1] - plays["immediate"][:, 1]
        scores[key] = dict(received=int(trials[:, 1].sum()), clean=int(trials[:, 2].sum()),
                           quick=int(trials[:, 3].sum()), delayed=int((trials[:, 0] > 0).sum()),
                           won=int((diff > 0).sum()), lost=int((diff < 0).sum()))

    def compare(column):
        return {k: paired(a[:, [0, column]], v[:, [0, column]]) for k, v in plays.items() if k != candidate}

    changed = a[:, 0] != b[:, 0]
    received = a[:, 1] - b[:, 1]
    clean = a[:, 2] - b[:, 2]
    subsets = []
    for ticks in np.unique(runs):
        on = runs == ticks
        subsets.append(dict(ms=50 * int(ticks), n=int(on.sum()), changed=int(changed[on].sum()),
                            won=int((received[on] > 0).sum()), lost=int((received[on] < 0).sum()),
                            cleanWon=int((clean[on] > 0).sum()), cleanLost=int((clean[on] < 0).sum())))

    def example(mask):
        for i in np.flatnonzero(mask):
            return {"seed": first + int(i), "runMs": 50 * int(runs[i]),
                    reference + "Ms": step_ms * int(b[i, 0]), candidate + "Ms": step_ms * int(a[i, 0])}

    return dict(first=first, n=len(rows), outcomes=digest(rows), scores=scores, runs=subsets,
                versus=compare(1), clean=compare(2), quick=compare(3),
                examples=dict(won=example(received > 0), lost=example(received < 0), cleanLost=example(clean < 0)))


def decision(groups, reference):
    def gain(name):
        pair = groups[name]["versus"][reference]
        return pair["ci95"][0] > 0 and pair["p"] < .05

    if not gain("intermediate"):
        return "The primary group did not establish a gain."
    if not gain("odd"):
        return "The primary gain did not repeat in the second group."
    return "The candidate improved reception in both unfamiliar groups."
