"""Check a fixed release policy on complete, matched 3v3 openings."""
import argparse
import hashlib
import json
import subprocess
import sys
from functools import cache
from pathlib import Path
from time import perf_counter

from analysis import check_gate, summarize

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(HERE.parents[2] / "experiments"))
from protocol import digest, encode, exclusive, reservation, save, seal
from run import ROOT, ledger, measure, record

RESULTS = HERE / "results"
OUTPUT = ROOT / "artifacts/stopping" / HERE.name
SPLITS = dict(development=(78401000, 32), validation=(78410000, 64), confirmation=(78420000, 1024))
PLAN = dict(id=HERE.name, first=SPLITS["confirmation"][0], primary=SPLITS["confirmation"][1], unfamiliar=0)


@cache
def runtime():
    return subprocess.check_output(["node", "-p", "[process.platform,process.arch,process.version].join('/')"],
                                   cwd=ROOT, text=True, timeout=15).strip()


def signature():
    # The two sides and two screens share an opening. Exclude the host from the
    # published method, but never reuse cached decisions from another runtime.
    files = [HERE / name for name in ("protocol.md", "pairs.ts", "sight.ts", "analysis.py", "runner.py",
                                      "../opening_study.py", "../../../experiments/protocol.py",
                                      "../../../experiments/run.py", "../../../small-match/evaluation/events.ts",
                                      "../../../small-match/release/policy.ts", "../../../small-match/release/trials.ts",
                                      "../../../small-match/release/selection.json")]
    files.extend(ROOT / "src" / f for f in ("possession.ts", "random.ts", "types.ts"))
    for directory in ("small-match", "physics"):
        files.extend((ROOT / "src" / directory).rglob("*.ts"))
    hashes = {str(p.resolve().relative_to(ROOT)): hashlib.sha256(p.read_bytes()).hexdigest() for p in files}
    return digest([PLAN, SPLITS, hashes]), runtime()


def worker(first, n, deadline):
    # Ask V8 to keep compilation and garbage collection on the same CPU too.
    remaining = deadline - perf_counter()
    if remaining <= 0:
        raise TimeoutError
    output = subprocess.check_output(["node", "--single-threaded", HERE / "pairs.ts"], cwd=ROOT,
                                     input=encode(dict(first=first, n=n)), timeout=remaining)
    return json.loads(output)


def block(first, n, inputs, deadline, *, cache):
    folder = OUTPUT / "blocks"
    path = folder / f"{first}-{n}.json"
    key = [inputs, first, n]
    if cache:
        folder.mkdir(parents=True, exist_ok=True)
        try:
            data = json.loads(path.read_bytes())
            rows = data["rows"]
            if len(rows) == n and data["hash"] == digest([key, rows]):
                return rows
        except (FileNotFoundError, KeyError, ValueError, TypeError):
            pass
    rows = worker(first, n, deadline)
    if [r["seed"] for r in rows] != list(range(first, first + n)) or signature() != inputs:
        raise ValueError("Missing or reordered openings, or inputs changed")
    if cache:
        save(path, dict(rows=rows, hash=digest([key, rows])))
    return rows


def score(stage, inputs, deadline, *, size=16, cache=False):
    first, count = SPLITS[stage]
    openings = []
    for offset in range(0, count, size):
        if perf_counter() >= deadline:
            raise TimeoutError
        openings.extend(block(first + offset, min(size, count - offset), inputs, deadline, cache=cache))
        if count >= 128:
            print(f"Checked {len(openings)} of {count} openings.", flush=True)
    result = dict(first=first, trace=digest(openings), **summarize(openings))
    if signature() != inputs or len(openings) != count:
        raise ValueError("Incomplete or inconsistent study")
    if perf_counter() >= deadline:
        raise TimeoutError
    return result


def published(stage):
    path = RESULTS / (stage + ".json")
    if not path.is_file():
        raise ValueError(f"Review and publish {stage} first")
    return json.loads(path.read_bytes())


def reserve(frozen, method):
    from opening_study import published_claims
    seal(ledger(), PLAN, digest(frozen), method=method, published=published_claims())


def run(phase, deadline):
    inputs = signature()
    method, _ = inputs
    if phase == "freeze":
        development = score("development", inputs, deadline)
        if development != score("development", inputs, deadline, size=9):
            raise ValueError("The batch boundaries changed the result")
        save(OUTPUT / "development.json", development)
        record(OUTPUT / "frozen.json", dict(method=method, development=development["trace"]))
        return development

    frozen = published("frozen")
    if frozen["method"] != method:
        raise ValueError("The scoring method changed. Use the study revision for replay.")
    if phase == "validate":
        result = dict(frozen=digest(frozen), **score("validation", inputs, deadline))
        # A negative coverage result must remain available for review.
        record(OUTPUT / "validation.json", result)
        check_gate(result)
        return result
    if phase not in ("evaluate", "replay"):
        raise ValueError("Unknown phase")

    validation = published("validation")
    expected = published("summary") if phase == "replay" or (RESULTS / "summary.json").exists() else None
    if validation != dict(frozen=digest(frozen), **score("validation", inputs, deadline)):
        raise ValueError("The reviewed validation did not reproduce")
    check_gate(validation)
    claim = reservation(PLAN, digest(frozen), method)
    if expected is not None and (expected["claim"] != claim or expected["validation"] != digest(validation)):
        raise ValueError("Published range or validation changed")
    if phase == "evaluate":
        reserve(frozen, method)
    confirmed = score("confirmation", inputs, deadline, cache=phase == "evaluate")
    result = dict(claim=claim, validation=digest(validation), frozen=digest(frozen), **confirmed)
    if expected is not None and expected != result:
        raise ValueError("The published results did not reproduce")
    record(OUTPUT / "summary.json", result)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase", choices=("freeze", "validate", "evaluate", "replay"))
    phase = parser.parse_args().phase
    with exclusive(OUTPUT / ".lock"):
        start = perf_counter()
        with measure(OUTPUT / (phase + "-usage.json"), start):
            result = run(phase, start + 7200)
        print(phase, result["openings"], "openings in", round(perf_counter() - start, 2), "seconds.")
        if phase in ("evaluate", "replay"):
            print("Both lower bounds positive for each screen:", result["passed"])
