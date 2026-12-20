"""Compare one earlier sighting at a common decision time. Run from the repository root."""
import argparse
import hashlib
import json
import subprocess
import sys
from pathlib import Path
from time import perf_counter

import numpy as np
from scipy.stats import binomtest

from early import compare
from forecast import ROOT
from sight import choose, fit

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "experiments"))
from protocol import digest, exclusive, save, seal
from run import ledger, record, worker

PANELS = ("intermediate", "odd", "familiar")
OUTPUT = ROOT / "early-transfer"
RESULTS = HERE / "results/early-transfer"
# The three panels reuse a single range. Reserve the geometry only once.
PLAN = dict(id="early-transfer", first=73000000, primary=10000, unfamiliar=0, panels=list(PANELS))


def paired(a, b):
    stats = compare(a[:, 1], b[:, 1])
    won, lost = stats["saved"], stats["lost"]
    p = binomtest(won, won + lost).pvalue if won + lost else 1.
    return dict(won=won, lost=lost, changed=int((a[:, 0] != b[:, 0]).sum()),
                delta=round(stats["mean"], 9), ci95=[round(x, 9) for x in stats["ci95"]], p=float(f"{p:.10g}"))


def summarize(first, rows):
    runs = np.array([r["run"] for r in rows])
    plays = {k: np.array([r[k] for r in rows], dtype=int) for k in rows[0] if k != "run"}
    early, current = plays["early"], plays["current"]
    scores = {}
    for key, trials in plays.items():
        diff = trials[:, 1] - plays["now"][:, 1]
        scores[key] = dict(received=int(trials[:, 1].sum()), clean=int(trials[:, 2].sum()),
                           delayed=int((trials[:, 0] > 2).sum()), won=int((diff > 0).sum()), lost=int((diff < 0).sum()))
    versus = {k: paired(early, v) for k, v in plays.items() if k != "early"}
    diff = early[:, 1] - current[:, 1]
    changed = early[:, 0] != current[:, 0]
    backcast = early[:, 0] != plays["backcast"][:, 0]
    remembered = early[:, 1] - plays["backcast"][:, 1]
    subsets = []
    for t in np.unique(runs):
        on = runs == t
        subsets.append(dict(ms=50 * int(t), n=int(on.sum()), changed=int(changed[on].sum()),
                            won=int((diff[on] > 0).sum()), lost=int((diff[on] < 0).sum()),
                            backcastChanged=int(backcast[on].sum()), backcastWon=int((remembered[on] > 0).sum()),
                            backcastLost=int((remembered[on] < 0).sum())))

    def example(direction):
        for i in np.flatnonzero(diff == direction):
            return dict(seed=first + int(i), runMs=50 * int(runs[i]), currentMs=100 * int(current[i, 0]),
                        earlyMs=100 * int(early[i, 0]))

    return dict(first=first, n=len(rows), outcomes=digest(rows), scores=scores, versus=versus, runs=subsets,
                examples=dict(won=example(1), lost=example(-1)))


def decision(groups):
    def gain(panel):
        pair = groups[panel]["versus"]["current"]
        return pair["ci95"][0] > 0 and pair["p"] < .05

    if not gain("intermediate"):
        return "An earlier view did not establish a gain in the primary test."
    if not gain("odd"):
        return "The gain in the primary test did not replicate in the second test."
    return "An earlier view improved reception in both unfamiliar groups."


def method():
    files = ["early-transfer.md", "early_transfer.py", "sight.py", "early.py", "forecast.py",
             "observation.ts", "comparison.ts", "results/policy.json", "../../../src/pass-forecast.ts"]
    physics = subprocess.check_output(["node", "--input-type=module", "-e",
        "import { physicsFingerprint } from './simulation-engine/batch.ts'; console.log(physicsFingerprint())"],
        text=True, timeout=15).strip()
    return digest(dict(plan=PLAN, physics=physics, source={f: sha(HERE / f) for f in files}))


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def practice():
    return {name: sha(ROOT / name) for name in ("matched.json", "pace.json")}


def trials(first, n, models, choices):
    groups = {}
    deadline = perf_counter() + 600
    for panel in PANELS:
        def simulate(phase, **extra):
            return worker("node", HERE / "observation.ts", OUTPUT, deadline=deadline, phase=phase,
                          panel=panel, first=first, n=n, **extra)

        if models is not None:
            choices[panel] = choose(models, simulate("views"))
        rows = simulate("score", choices=choices[panel])
        if len(rows) != n:
            raise ValueError("Incomplete panel")
        groups[panel] = summarize(first, rows)
    return groups


def evaluate(frozen, actual, *, models=None, choices=None, published=None):
    if actual != frozen:
        raise ValueError("The method, input data or trees differ from the frozen study")
    if (models is None) == (choices is None):
        raise ValueError("Supply either verified models or the published choices")
    if choices is not None and (not published or digest(choices) != published["choices"]):
        raise ValueError("Saved choices have changed")
    claim = seal(ledger(), PLAN, digest(frozen), method=frozen["method"],
                 published=[published["claim"]] if published else [])
    actions = {} if choices is None else choices
    groups = trials(PLAN["first"], PLAN["primary"], models, actions)
    result = dict(claim=claim, choices=digest(actions), groups=groups, decision=decision(groups))
    if method() != frozen["method"] or (models is not None and practice() != frozen["inputs"]):
        raise ValueError("Research inputs changed during scoring")
    if published and result != published:
        raise ValueError("Published outcomes or choices did not reproduce")
    record(OUTPUT / "choices.json", actions)
    record(OUTPUT / "summary.json", result)
    return result


def run(mode):
    start = perf_counter()
    signature = method()
    summary = RESULTS / "summary.json"
    if mode == "replay":
        frozen = json.loads((RESULTS / "frozen.json").read_bytes())
        return evaluate(frozen, dict(frozen, method=signature), choices=json.loads((RESULTS / "choices.json").read_bytes()),
                        published=json.loads(summary.read_bytes()))

    inputs = practice()
    models, trees = fit()
    actual = dict(method=signature, inputs=inputs, trees=trees)
    print(f"Fitted nine forests in {perf_counter() - start:.2f} seconds.", flush=True)
    if method() != signature or practice() != inputs:
        raise ValueError("Research inputs changed during fitting")
    if mode == "validate":
        record(OUTPUT / "frozen.json", actual)
        groups = trials(110000, 800, models, {})
        result = dict(groups=groups, decision="Development check only. Final groups remain closed.")
        record(OUTPUT / "validation.json", result)
        return result
    frozen = json.loads((RESULTS / "frozen.json").read_bytes())
    return evaluate(frozen, actual, models=models, published=json.loads(summary.read_bytes()) if summary.exists() else None)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("validate", "evaluate", "replay"))
    args = parser.parse_args()
    with exclusive(OUTPUT / ".lock"):
        start = perf_counter()
        result = run(args.mode)
        print(result["decision"])
        for panel, group in result["groups"].items():
            print(panel, group["n"], group["versus"]["current"])
        print(f"Completed in {perf_counter() - start:.2f} seconds.")
