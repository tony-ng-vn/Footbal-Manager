"""Measure pass timing when the only experience comes from scored attempts."""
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
from analysis import REFERENCE, check_gate, summarize
from protocol import digest, encode, exclusive, reservation, save, seal
from run import ROOT, ledger, measure, record, worker

RESULTS = HERE / "results"
OUTPUT = ROOT / "artifacts/stopping" / HERE.name
ATTEMPTS = 16
SPLITS = dict(development=(77020000, 256), validation=(77030000, 512), confirmation=(77100000, 12000))
PLAN = dict(id=HERE.name, first=SPLITS["confirmation"][0],
            primary=ATTEMPTS * SPLITS["confirmation"][1], unfamiliar=0)


def signature():
    # A clean replay can use a different host. Cached episodes cannot.
    engine, local = json.loads(subprocess.check_output(["node", "--input-type=module", "-e",
        "import { physicsFingerprint, simulationFingerprint } from './simulation-engine/batch.ts';"
        "console.log(JSON.stringify([physicsFingerprint(), simulationFingerprint()]))"], cwd=ROOT, timeout=15))
    sources = ("protocol.md", "study.py", "analysis.py", "series.ts", "attempt.ts",
               "../opponent-history/schedule.ts", "../opponent-history/belief.ts",
               "../opponent-history/scores.py", "../opponent-history/results/frozen.json",
               "../results/policy.json", "../opening_study.py", "../../../experiments/run.py",
               "../../../experiments/protocol.py", "../../../../src/pass-forecast.ts",
               "../../../../simulation-engine/batch.ts")
    hashes = {f: hashlib.sha256((HERE / f).read_bytes()).hexdigest() for f in sources}
    return digest([SPLITS, PLAN, engine, hashes]), local


def batches(first, n, size, play, key, folder):
    if folder is not None:
        folder.mkdir(parents=True, exist_ok=True)
    for offset in range(0, n, size):
        start, count = first + ATTEMPTS * offset, min(size, n - offset)
        path = folder / f"{start}-{count}.json" if folder is not None else None
        if path and path.is_file():
            try:
                data = json.loads(path.read_bytes())
                rows = data["rows"]
                if len(rows) == count and data["hash"] == digest([key, start, count, rows]):
                    yield from rows
                    continue
            except (KeyError, TypeError, ValueError):
                pass
        rows = play(start, count)
        if len(rows) != count:
            raise ValueError("Incomplete episode batch")
        if path:
            save(path, dict(rows=rows, hash=digest([key, start, count, rows])))
        yield from rows
        if n >= 1000:
            print(f"Scored {offset + count} of {n} paired episodes.", flush=True)


def score(stage, inputs, deadline, *, cache=False, size=200):
    first, n = SPLITS[stage]
    trace = hashlib.sha256()
    examples = {name: {} for name in REFERENCE}

    def play(start, count):
        rows = worker("node", HERE / "series.ts", OUTPUT, first=start, n=count, deadline=deadline)
        if signature() != inputs:
            raise ValueError("Inputs changed during scoring")
        return rows

    def episodes():
        folder = OUTPUT / "blocks" if cache else None
        for i, episode in enumerate(batches(first, n, size, play, inputs, folder)):
            if perf_counter() >= deadline:
                raise TimeoutError
            trace.update(encode(episode))
            # Always use the earliest rescue and loss. These do not select a policy.
            history = episode["intermediate"]["persistent"]
            for j, row in enumerate(history):
                for name, ref in REFERENCE.items():
                    delta = row[name][1] - row[ref][1]
                    key = "rescue" if delta > 0 else "loss"
                    if delta and key not in examples[name]:
                        examples[name][key] = dict(first=first + i * ATTEMPTS, attempt=j + 1,
                                                   history=history[:j + 1])
            yield episode

    stats = summarize(episodes())
    if stats["episodes"] != n or signature() != inputs:
        raise ValueError("Missing episodes or changed inputs")
    return dict(first=first, trace=trace.hexdigest(), examples=examples, **stats)


def reviewed(name):
    path = RESULTS / f"{name}.json"
    if not path.is_file():
        raise ValueError(f"Review and record {name} first")
    return json.loads(path.read_bytes())


def run(mode, deadline):
    inputs = signature()
    method, _ = inputs
    if mode == "freeze":
        dev = score("development", inputs, deadline)
        if dev != score("development", inputs, deadline, size=128):
            raise ValueError("Development replay disagreed across batch boundaries")
        save(OUTPUT / "development.json", dev)
        record(OUTPUT / "frozen.json", dict(method=method, development=dev["trace"]))
        return dev
    frozen = reviewed("frozen")
    if frozen.get("method") != method:
        raise ValueError("The method has changed since development")
    if mode == "validate":
        validation = dict(frozen=digest(frozen), **score("validation", inputs, deadline))
        check_gate(validation)
        record(OUTPUT / "validation.json", validation)
        return validation
    if mode not in ("evaluate", "replay"):
        raise ValueError("Unknown study phase")
    validation = reviewed("validation")
    expected = reviewed("summary") if mode == "replay" or (RESULTS / "summary.json").exists() else None
    if validation != dict(frozen=digest(frozen), **score("validation", inputs, deadline)):
        raise ValueError("Expected the reviewed validation result before scoring")
    check_gate(validation)
    claim = reservation(PLAN, digest(frozen), method)
    if expected is not None and (expected["claim"] != claim or expected["validation"] != digest(validation)):
        raise ValueError("Published reservation or validation changed")
    if mode == "evaluate":
        from opening_study import published_claims
        seal(ledger(), PLAN, digest(frozen), method=method, published=published_claims())
    final = score("confirmation", inputs, deadline, cache=mode == "evaluate")
    result = dict(claim=claim, frozen=digest(frozen), validation=digest(validation), **final)
    if expected is not None and expected != result:
        raise ValueError("The published actions or scores did not reproduce")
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
        if mode in ("evaluate", "replay"):
            print(result["decision"])
