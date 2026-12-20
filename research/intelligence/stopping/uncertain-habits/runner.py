"""Run the fixed-prior comparison with the signed ordinary-pass baselines."""
import argparse
import hashlib
import json
import sys
from pathlib import Path
from time import perf_counter

from comparison import check_gate, summarize

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "ordinary-passes"))
from study import ATTEMPTS, batches, signature as baseline_signature
from protocol import digest, encode, exclusive, reservation, save, seal
from run import ROOT, ledger, measure, record, worker

RESULTS = HERE / "results"
OUTPUT = ROOT / "artifacts/stopping" / HERE.name
SPLITS = dict(development=(78020000, 256), validation=(78030000, 512), confirmation=(78100000, 16000))
PLAN = dict(id=HERE.name, first=SPLITS["confirmation"][0],
            primary=ATTEMPTS * SPLITS["confirmation"][1], unfamiliar=0)


def signature():
    prior, machine = baseline_signature()
    files = ("protocol.md", "observer.ts", "series.ts", "comparison.py", "runner.py")
    inputs = {p: hashlib.sha256((HERE / p).read_bytes()).hexdigest() for p in files}
    return digest([PLAN, SPLITS, prior, inputs]), machine


def score(phase, inputs, deadline, *, cache=False, size=200):
    first, count = SPLITS[phase]
    trace = hashlib.sha256()
    examples = {"independent": {}, "persistent": {}}

    def play(start, n):
        rows = worker("node", HERE / "series.ts", OUTPUT, first=start, n=n, deadline=deadline)
        if signature() != inputs:
            raise ValueError("Inputs changed during a batch")
        return rows

    def episodes():
        folder = OUTPUT / "blocks" if cache else None
        for i, episode in enumerate(batches(first, count, size, play, inputs, folder)):
            if perf_counter() >= deadline:
                raise TimeoutError
            trace.update(encode(episode))
            # First differences in the primary group illustrate both directions.
            for setting, ref in (("independent", "before"), ("persistent", "neutral")):
                rows = episode["intermediate"][setting]
                for j, row in enumerate(rows):
                    diff = row["mixed"][1] - row[ref][1]
                    label = "rescue" if diff > 0 else "loss"
                    if diff and label not in examples[setting]:
                        examples[setting][label] = dict(first=first + i * ATTEMPTS, attempt=j + 1,
                                                        history=rows[:j + 1])
            yield episode

    stats = summarize(episodes())
    if stats["episodes"] != count or inputs != signature():
        raise ValueError("Incomplete run or changed inputs")
    return dict(first=first, trace=trace.hexdigest(), examples=examples, **stats)


def approved(stage):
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
        if development != score("development", inputs, deadline, size=128):
            raise ValueError("Changing batch boundaries changed the score")
        save(OUTPUT / "development.json", development)
        record(OUTPUT / "frozen.json", dict(method=method, development=development["trace"]))
        return development

    frozen = approved("frozen")
    if frozen["method"] != method:
        raise ValueError("The method changed after development")
    if phase == "validate":
        result = dict(frozen=digest(frozen), **score("validation", inputs, deadline))
        check_gate(result)
        record(OUTPUT / "validation.json", result)
        return result
    if phase not in ("evaluate", "replay"):
        raise ValueError("Unknown phase")

    validation = approved("validation")
    expected = approved("summary") if phase == "replay" or (RESULTS / "summary.json").exists() else None
    if validation != dict(frozen=digest(frozen), **score("validation", inputs, deadline)):
        raise ValueError("Reviewed validation did not reproduce")
    check_gate(validation)
    claim = reservation(PLAN, digest(frozen), method)
    if expected is not None and (expected["claim"] != claim or expected["validation"] != digest(validation)):
        raise ValueError("Published range or validation changed")
    if phase == "evaluate":
        reserve(frozen, method)
    confirmed = score("confirmation", inputs, deadline, cache=phase == "evaluate")
    result = dict(claim=claim, validation=digest(validation), frozen=digest(frozen), **confirmed)
    if expected is not None and expected != result:
        raise ValueError("Replay disagrees with the published decisions or results")
    record(OUTPUT / "summary.json", result)
    return result


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("phase", choices=("freeze", "validate", "evaluate", "replay"))
    phase = parser.parse_args().phase
    with exclusive(OUTPUT / ".lock"):
        start = perf_counter()
        with measure(OUTPUT / (phase + "-usage.json"), start):
            result = run(phase, start + 1800)
        print(phase, result["episodes"], "episodes in", round(perf_counter() - start, 2), "seconds.")
        if phase in ("evaluate", "replay"):
            print("All four bounds positive:", result["passed"])
