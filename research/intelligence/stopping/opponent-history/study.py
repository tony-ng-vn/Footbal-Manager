"""Can a passer learn an unfamiliar opponent's reactions from earlier plays?"""
import argparse
import hashlib
import json
import subprocess
import sys
from pathlib import Path
from time import perf_counter

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(HERE.parents[2] / "experiments"))
from protocol import digest, encode, exclusive, reservation, save, seal
from run import ROOT, ledger, measure, record, worker

RESULTS = HERE / "results"
OUTPUT = ROOT / "artifacts/stopping" / HERE.name
PLAN = dict(id=HERE.name, first=76100000, primary=192000, unfamiliar=0)
OPENINGS = 16


def signature():
    # Cache only on this runtime. A fresh replay must work across runtimes.
    engine, local = json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
        "import { physicsFingerprint, simulationFingerprint } from './simulation-engine/batch.ts';"
        "console.log(JSON.stringify([physicsFingerprint(), simulationFingerprint()]))"], cwd=ROOT, timeout=15))
    sources = ("protocol.md", "schedule.ts", "signal.ts", "belief.ts", "episodes.ts", "scores.py", "study.py",
               "../opening_trials.ts", "../results/policy.json", "../opening_study.py",
               "../../../experiments/protocol.py", "../../../experiments/run.py",
               "../../../../src/pass-forecast.ts", "../../../../simulation-engine/batch.ts")
    hashes = {f: hashlib.sha256((HERE / f).read_bytes()).hexdigest() for f in sources}
    return digest([PLAN, engine, hashes]), local


def block(first, n, frozen, runtime, deadline, cache):
    path = OUTPUT / "blocks" / f"{first}-{n}.json"
    key = [first, n, runtime, frozen]
    if cache and path.exists():
        try:
            data = json.loads(path.read_bytes())
            rows = data["rows"]
            if len(rows) == n and data["hash"] == digest([key, rows]):
                return rows
        except (KeyError, TypeError, ValueError):
            pass
    rows = worker("node", HERE / "episodes.ts", OUTPUT, phase="score", first=first, n=n,
                  counts=frozen["counts"], deadline=deadline)
    if len(rows) != n:
        raise ValueError("Incomplete opponent episodes")
    if cache:
        if signature() != (frozen["method"], runtime):
            raise ValueError("Inputs changed during scoring")
        path.parent.mkdir(parents=True, exist_ok=True)
        save(path, dict(rows=rows, hash=digest([key, rows])))
    return rows


def score(first, n, frozen, runtime, deadline, *, cache=False, size=200):
    from scores import summarize
    trace = hashlib.sha256()
    examples = {}

    def episodes():
        for offset in range(0, n, size):
            if perf_counter() >= deadline:
                raise TimeoutError
            start = first + offset * OPENINGS
            rows = block(start, min(size, n - offset), frozen, runtime, deadline, cache)
            for i, episode in enumerate(rows):
                trace.update(encode(episode))
                # The first rescue and loss are illustrations, never selection criteria.
                for j, row in enumerate(episode["intermediate"]["persistent"]):
                    delta = row["motion"][1] - row["neutral"][1]
                    key = "rescue" if delta > 0 else "loss"
                    if delta and key not in examples:
                        examples[key] = dict(first=start + i * OPENINGS, round=j + 1,
                                             history=episode["intermediate"]["persistent"][:j + 1])
                yield episode
            if n >= 1000:
                print(f"Scored {offset + len(rows)} of {n} paired episodes.", flush=True)

    stats = summarize(episodes())
    if stats["episodes"] != n or signature() != (frozen["method"], runtime):
        raise ValueError("Missing episodes or changed inputs")
    return dict(frozen=digest(frozen), first=first, trace=trace.hexdigest(), examples=examples, **stats)


def run(mode, deadline):
    published = RESULTS / "summary.json"
    expected = json.loads(published.read_bytes()) if published.is_file() else None
    if mode == "replay" and expected is None:
        raise ValueError("Replay requires a published result")
    method, runtime = signature()
    counts = worker("node", HERE / "episodes.ts", OUTPUT, phase="practice",
                    first=76010000, n=4000, deadline=deadline)
    frozen = dict(method=method, counts=counts)
    if signature() != (method, runtime):
        raise ValueError("Changed inputs during calibration")
    if mode == "freeze":
        dev = score(76020000, 256, frozen, runtime, deadline)
        if dev != score(76020000, 256, frozen, runtime, deadline, size=128):
            raise ValueError("Development replay disagreed across batch boundaries")
        save(OUTPUT / "development.json", dev)
        record(OUTPUT / "frozen.json", frozen)
        return dev
    if frozen != json.loads((RESULTS / "frozen.json").read_bytes()):
        raise ValueError("Calibration or source differs from the frozen study")
    reviewed = RESULTS / "validation.json"
    if mode != "validate" and not reviewed.is_file():
        raise ValueError("Review and record validation first")
    from scores import check_gate
    validation = score(76030000, 512, frozen, runtime, deadline)
    check_gate(validation)
    if mode == "validate":
        record(OUTPUT / "validation.json", validation)
        return validation
    if mode not in ("evaluate", "replay") or validation != json.loads(reviewed.read_bytes()):
        raise ValueError("Expected the reviewed validation result before scoring")
    claim = reservation(PLAN, digest(frozen), method)
    if expected is not None and (expected["claim"] != claim or expected["validation"] != digest(validation)):
        raise ValueError("Published reservation or validation changed")
    if mode == "evaluate":
        from opening_study import published_claims
        seal(ledger(), PLAN, digest(frozen), method=method, published=published_claims())
    final = score(PLAN["first"], PLAN["primary"] // OPENINGS, frozen, runtime, deadline, cache=mode == "evaluate")
    result = dict(claim=claim, validation=digest(validation), **final)
    if expected is not None and expected != result:
        raise ValueError("The published episode trace or scores did not reproduce")
    record(OUTPUT / "summary.json", result)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=("freeze", "validate", "evaluate", "replay"))
    mode = parser.parse_args().mode
    with exclusive(OUTPUT / ".lock"):
        start = perf_counter()
        with measure(OUTPUT / (mode + "-usage.json"), start):
            result = run(mode, start + 1800)
        print(mode, result["episodes"], "episodes.", f"Completed in {perf_counter() - start:.2f} seconds.")
        for name, stats in result["contrasts"].items():
            print(name, stats)
        if mode in ("evaluate", "replay"):
            print(result["decision"])
