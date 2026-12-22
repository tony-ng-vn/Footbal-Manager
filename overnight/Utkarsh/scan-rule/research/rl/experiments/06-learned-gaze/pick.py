"""Score checkpoints of a run on selection seeds against the familiar opponent.

Each checkpoint is frozen as specs/<run>-<iteration>.json (evaluation play:
the most likely choice every time) and compared with the baseline on the same
openings from both sides. Prints goal difference, direct receptions and
passes, and writes results/selection-<run>.json.

  python pick.py --run r1 --iterations 5 10 15 20 25 --count 96
"""
from __future__ import annotations

import argparse
import json

from common import ARTIFACTS, EXPERIMENT, HERE, REL, gaze_spec
from report import cli, write_json


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--run", required=True)
    ap.add_argument("--iterations", type=int, nargs="+", required=True)
    ap.add_argument("--count", type=int, default=96)
    ap.add_argument("--offset", type=int, default=0)
    ap.add_argument("--kind", default="ppo", choices=["ppo", "es"])
    args = ap.parse_args()
    rows = []
    history = [json.loads(line) for line in (ARTIFACTS / args.run / "training.jsonl").read_text().splitlines()] \
        if args.kind == "es" else None
    for it in args.iterations:
        name = f"{args.run}-{it:03d}"
        if args.kind == "es":
            x = history[it]["x"] if it < len(history) else json.loads((ARTIFACTS / args.run / "state.json").read_text())["x"]
            spec = gaze_spec(name, rule=[round(float(v), 5) for v in x])
        else:
            spec = gaze_spec(name, net=json.loads((ARTIFACTS / args.run / f"iter-{it:03d}.json").read_text()))
        write_json(HERE / "specs" / f"{name}.json", spec)
        out = ARTIFACTS / "selection" / f"{name}.json"
        cli("paired", "--candidate", f"{REL}/specs/{name}.json", "--baseline", f"{REL}/specs/baseline.json", "--opponents", "familiar",
            "--experiment", EXPERIMENT, "--split", "selection", "--count", args.count, "--offset", args.offset, "--seconds", 60,
            "--out", out)
        p = json.loads(out.read_text())["pooled"]
        row = {"checkpoint": name, "iteration": it, "n": p["gd"]["n"]}
        for k in ("gd", "direct", "passes", "turnovers", "possession"):
            row[k] = {"mean": round(p[k]["mean"], 4), "ci95": [round(v, 4) for v in p[k]["ci95"]],
                      "gained": p[k]["gained"], "lost": p[k]["lost"]}
        rows.append(row)
        print(f"{name}: gd {p['gd']['mean']:+.3f} [{p['gd']['ci95'][0]:+.3f},{p['gd']['ci95'][1]:+.3f}] "
              f"direct {p['direct']['mean']:+.3f} [{p['direct']['ci95'][0]:+.3f},{p['direct']['ci95'][1]:+.3f}] "
              f"passes {p['passes']['mean']:+.3f} [{p['passes']['ci95'][0]:+.3f},{p['passes']['ci95'][1]:+.3f}] "
              f"turnovers {p['turnovers']['mean']:+.3f}", flush=True)
    write_json(HERE / "results" / f"selection-{args.run}.json",
               {"run": args.run, "split": "selection", "count": args.count, "offset": args.offset, "opponent": "baseline", "rows": rows})


if __name__ == "__main__":
    main()
