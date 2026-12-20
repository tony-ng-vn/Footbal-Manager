"""Replay one pinned full-pitch engine and keep all four minutes of an opening together."""
import argparse
import hashlib
import io
import json
import shutil
import subprocess
import sys
import tarfile
from functools import cache
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter

from analysis import check_gate, summarize

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
sys.path.insert(0, str(HERE.parents[2] / "experiments"))
from protocol import digest, exclusive, reservation, save, seal
from run import ROOT, ledger, measure, record

ENGINE = "8667a19e28fb907eed5966f78d9a73d415ee8819"
RESULTS = HERE / "results"
OUTPUT = ROOT / "artifacts/stopping" / HERE.name
SPLITS = dict(development=(78501000, 32), validation=(78510000, 64), confirmation=(78520000, 512))
PLAN = dict(id=HERE.name, first=SPLITS["confirmation"][0], primary=SPLITS["confirmation"][1], unfamiliar=0)
PROGRAM = ("forecast.ts", "window.ts", "observe.ts", "openings.ts", "../last-seen/sight.ts")


def archive(directory):
    # A pinned replay of this study can itself live below artifacts/.
    repo = subprocess.check_output(["git", "rev-parse", "--show-toplevel"], cwd=ROOT, text=True,
                                   timeout=15).strip()
    data = subprocess.check_output(["git", "archive", ENGINE, "--", "package.json", "src",
        "research/intelligence/outlet", "research/small-match/release", "research/small-match/evaluation"],
        cwd=repo, timeout=30)
    with tarfile.open(fileobj=io.BytesIO(data)) as files:
        files.extractall(directory, filter="data")
    for filename in PROGRAM:
        source = (HERE / filename).resolve()
        target = Path(directory) / source.relative_to(ROOT)
        target.parent.mkdir(exist_ok=True, parents=True)
        shutil.copyfile(source, target)
    return Path(directory) / HERE.relative_to(ROOT) / "openings.ts"


@cache
def runtime():
    return subprocess.check_output(["node", "-p", "[process.platform,process.arch,process.version].join('/')"],
                                   text=True, timeout=15).strip()


def signature():
    files = (*PROGRAM, "study.py", "analysis.py", "protocol.md", "forecast.md", "../opening_study.py",
             "../../../experiments/protocol.py", "../../../experiments/run.py")
    return digest({f: hashlib.sha256((HERE / f).read_bytes()).hexdigest() for f in files}), runtime()


def worker(script, first, count, verify, deadline):
    remaining = deadline - perf_counter()
    if remaining <= 0:
        raise TimeoutError
    args = ["node", "--single-threaded", script, str(first), str(count), "verify" if verify else "observe"]
    raw = subprocess.check_output(args, timeout=remaining, cwd=ROOT)
    return [json.loads(line) for line in raw.splitlines()]


def block(script, first, count, inputs, deadline, *, reuse=False, verify=False):
    key = [inputs, first, count, verify]
    path = OUTPUT / "blocks" / f"{first}-{count}.json"
    seeds = list(range(first, first + count))
    if reuse:
        path.parent.mkdir(parents=True, exist_ok=True)
        try:
            data = json.loads(path.read_bytes())
            rows = data["rows"]
            if [r["seed"] for r in rows] == seeds and data["hash"] == digest([key, rows]):
                return rows
        except (FileNotFoundError, KeyError, ValueError, TypeError):
            pass
    rows = worker(script, first, count, verify, deadline)
    if [r["seed"] for r in rows] != seeds:
        raise ValueError("Incomplete or reordered opening block")
    if reuse:
        save(path, dict(rows=rows, hash=digest([key, rows])))
    return rows


def score(stage, script, inputs, deadline, *, size=16, reuse=False):
    first, count = SPLITS[stage]
    rows = []
    for offset in range(0, count, size):
        if perf_counter() >= deadline:
            raise TimeoutError
        rows.extend(block(script, first + offset, min(size, count - offset), inputs, deadline,
                          reuse=reuse, verify=stage == "development"))
        print(f"Checked {len(rows)}/{count} {stage} openings.", flush=True)
    result = dict(first=first, trace=digest(rows), **summarize(rows))
    if signature() != inputs:
        raise ValueError("Inputs changed during scoring")
    if perf_counter() >= deadline:
        raise TimeoutError
    return result


def published(name):
    path = RESULTS / (name + ".json")
    if not path.exists():
        raise ValueError(f"Review and publish {name} first")
    return json.loads(path.read_bytes())


def reserve(frozen, method):
    from opening_study import published_claims
    seal(ledger(), PLAN, digest(frozen), method=method, published=published_claims())


def run(phase, script, deadline):
    inputs = signature()
    method, _ = inputs
    if phase == "freeze":
        development = score("development", script, inputs, deadline)
        if development != score("development", script, inputs, deadline, size=9):
            raise ValueError("Different batches changed the development trace")
        save(OUTPUT / "development.json", development)
        record(OUTPUT / "frozen.json", dict(method=method, development=development["trace"]))
        return development

    frozen = published("frozen")
    if frozen["method"] != method:
        raise ValueError("Return to the published source revision for this study")
    if phase == "validate":
        result = dict(frozen=digest(frozen), **score("validation", script, inputs, deadline))
        record(OUTPUT / "validation.json", result)
        check_gate(result)
        return result
    if phase not in ("evaluate", "replay"):
        raise ValueError("Unknown phase")
    validation = published("validation")
    expected = published("summary") if phase == "replay" or (RESULTS / "summary.json").exists() else None
    if validation != dict(frozen=digest(frozen), **score("validation", script, inputs, deadline)):
        raise ValueError("The published validation did not reproduce")
    check_gate(validation)
    claim = reservation(PLAN, digest(frozen), method)
    header = dict(claim=claim, validation=digest(validation), frozen=digest(frozen))
    if expected is not None and any(expected[k] != v for k, v in header.items()):
        raise ValueError("Published study claim changed")
    if phase == "evaluate":
        reserve(frozen, method)
    result = dict(**header, **score("confirmation", script, inputs, deadline, reuse=phase == "evaluate"))
    if expected is not None and result != expected:
        raise ValueError("The published result did not reproduce")
    record(OUTPUT / "summary.json", result)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase", choices=("freeze", "validate", "evaluate", "replay"))
    phase = parser.parse_args().phase
    with exclusive(OUTPUT / ".lock"), TemporaryDirectory(dir=OUTPUT) as path:
        start = perf_counter()
        with measure(OUTPUT / (phase + "-usage.json"), start):
            before = signature()
            program = archive(path)
            if signature() != before:
                raise ValueError("Inputs changed while preparing the simulation")
            result = run(phase, program, start + 7200)
        print(phase, result["openings"], "openings in", round(perf_counter() - start, 2), "seconds.")
        print("Forecast error relative to Short", result["verdict"])
