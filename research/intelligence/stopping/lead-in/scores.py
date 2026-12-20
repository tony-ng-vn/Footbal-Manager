"""Compare pass timing outcomes within a response group, paired by opening."""
import numpy as np

from practice import digest
from early_transfer import paired

METHODS = ("position", "early", "recent", "velocity")


def summarize(first, rows):
    runs = np.array([r["ticks"] for r in rows])
    plays = {k: np.array([r[k] for r in rows], dtype=int)
             for k in (*METHODS, "immediate", "wait", "forecast")}
    early, position = plays["early"], plays["position"]
    scores = {}
    for key, trials in plays.items():
        diff = trials[:, 1] - plays["immediate"][:, 1]
        scores[key] = dict(received=int(trials[:, 1].sum()), clean=int(trials[:, 2].sum()),
                           quick=int(trials[:, 3].sum()), delayed=int((trials[:, 0] > 0).sum()),
                           won=int((diff > 0).sum()), lost=int((diff < 0).sum()))

    def compare(column):
        return {k: paired(early[:, [0, column]], v[:, [0, column]]) for k, v in plays.items() if k != "early"}

    changed = early[:, 0] != position[:, 0]
    received = early[:, 1] - position[:, 1]
    clean = early[:, 2] - position[:, 2]
    subsets = []
    for ticks in np.unique(runs):
        on = runs == ticks
        subsets.append(dict(ms=50 * int(ticks), n=int(on.sum()), changed=int(changed[on].sum()),
                            won=int((received[on] > 0).sum()), lost=int((received[on] < 0).sum()),
                            cleanWon=int((clean[on] > 0).sum()), cleanLost=int((clean[on] < 0).sum())))

    def example(mask):
        for i in np.flatnonzero(mask):
            return dict(seed=first + int(i), runMs=50 * int(runs[i]), positionMs=100 * int(position[i, 0]),
                        earlyMs=100 * int(early[i, 0]))

    return dict(first=first, n=len(rows), outcomes=digest(rows), scores=scores, runs=subsets,
                versus=compare(1), clean=compare(2), quick=compare(3),
                examples=dict(won=example(received > 0), lost=example(received < 0), cleanLost=example(clean < 0)))


def decision(groups):
    def gain(name):
        pair = groups[name]["versus"]["position"]
        return pair["ci95"][0] > 0 and pair["p"] < .05

    if not gain("intermediate"):
        return "The earlier position did not establish a gain in the primary group."
    if not gain("odd"):
        return "The primary gain did not repeat in the second group."
    return "The earlier position improved reception over current position alone in both unfamiliar groups."
