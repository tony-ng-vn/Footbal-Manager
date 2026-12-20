"""Recheck the actual strikes for every decision with a change of start."""
import argparse
import json
import subprocess

from analysis import PASSES, SCREENS, check
from runner import HERE, OUTPUT, ROOT, digest, encode, published, record, save


def changed_rows(summary):
    blocks = sorted((OUTPUT / "blocks").glob("*.json"))
    openings = [o for path in blocks for o in json.loads(path.read_bytes())["rows"]]
    if digest(openings) != summary["trace"]:
        raise ValueError("The cached openings do not match the full study")
    rows = {}
    for key in SCREENS:
        rows[key] = [dict(r, seed=o["seed"], team=team) for o in openings
                     for team, game in enumerate(o[key]) for r in game if r["remember"] != r["current"]]
        rows[key].sort(key=lambda r: (r["seed"], r["tick"], r["team"]))
    return rows


def requests(summary, rows):
    groups = {}
    for key in SCREENS:
        group, cases = summary["groups"][key], rows[key]
        examples = list(group["examples"].values()) or cases[:1]
        seen = set()
        groups[key] = []
        for row in cases:
            check(row)
            if not summary["first"] <= row["seed"] < summary["first"] + summary["openings"]:
                raise ValueError("Outside the study range")
            if row["team"] not in (0, 1) or row["remember"] == row["current"]:
                raise ValueError("Expected two different starts")
            seen.add((row["seed"], row["team"], row["tick"], row["player"]))
            groups[key].append(dict(row=row, sample=row in examples))
        if len(seen) != len(cases) or len(cases) != group["different"] or any(e not in cases for e in examples):
            raise ValueError("Incomplete or duplicate timing examples")
    return groups


def hit(row, result, name):
    # Only passes qualified by the existing sampler count. A later strike
    # from the same player can belong to an entirely different attack.
    if row[row[name]] not in PASSES:
        return None
    if not result[name]:
        raise ValueError("Missing first pass strike")
    return result[name]


def compare(groups, results):
    totals, clips = {}, []
    for key in SCREENS:
        stats = dict(neither=0, onlyRemember=0, onlyCurrent=0, earlier=0, later=0, same=0,
                     speedChanged=0, ballChanged=0)
        for case in groups[key]:
            row, result = case["row"], next(results)
            show = case["sample"] or result["different"]
            if result["screen"] != key or show != ("play" in result):
                raise ValueError("Mismatched replay")
            stats["ballChanged"] += result["different"]
            a, b = (hit(row, result, name) for name in ("remember", "current"))
            if show:
                clip = result["play"]
                clip["extra"] = not case["sample"]
                clip["remember"]["pass"], clip["current"]["pass"] = a, b
                clips.append(clip)
            if a and b:
                delta = a["time"] - b["time"]
                stats["earlier" if delta < 0 else "later" if delta > 0 else "same"] += 1
                stats["speedChanged"] += a["speed"] != b["speed"]
            else:
                stats["onlyRemember" if a else "onlyCurrent" if b else "neither"] += 1
        totals[key] = stats
    if next(results, None) is not None:
        raise ValueError("Extra replay")
    return totals, clips


def run(from_blocks):
    summary = published("summary")
    rows = changed_rows(summary) if from_blocks else published("timing")["rows"]
    groups = requests(summary, rows)
    raw = subprocess.check_output(["node", "--single-threaded", HERE / "plays.ts"], cwd=ROOT,
                                  input=encode(groups), timeout=600)
    counts, clips = compare(groups, iter(json.loads(raw)))
    report = dict(trace=summary["trace"], groups=counts, rows=rows)
    if not from_blocks and report != published("timing"):
        raise ValueError("Strike timing did not reproduce")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    record(OUTPUT / "timing.json", report)
    save(OUTPUT / "plays.json", dict(trace=summary["trace"], clips=clips))
    print(json.dumps(counts, indent=2))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--from-blocks", action="store_true", help="Extract changed starts after evaluation")
    run(parser.parse_args().from_blocks)
