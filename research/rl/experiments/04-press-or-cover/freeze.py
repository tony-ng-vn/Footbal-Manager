"""Freeze one checkpoint from the selection windows, by a rule fixed before the run.

Among checkpoints whose choice changes the outcome of at least 0.5% of the
selection windows, take the highest change in the registered reward with the
policy on for five seconds. If none acts that often, take the highest overall.
Ties go to the earlier round.

    python freeze.py selection.jsonl --arms r1,r2,r3,r4
"""
import argparse
import json
from pathlib import Path

from analyze import load, summarize

HERE = Path(__file__).resolve().parent
ap = argparse.ArgumentParser()
ap.add_argument("rows")
ap.add_argument("--arms", default="r1,r2,r3,r4")
ap.add_argument("--span", default="5")
ap.add_argument("--dry", action="store_true")
args = ap.parse_args()

rows = load([args.rows])
table = []
for name in args.arms.split(","):
    # Selection consumes point estimates and normal intervals only.
    s = summarize(rows, f"{name}@{args.span}", bootstrap=False)
    m = s["measures"]
    table.append({"checkpoint": name, "seeds": s["seeds"], "windows": s["windows"], "outcomeChanged": s["outcomeChanged"],
                  "reward": s["reward"]["delta"], "rewardCi95": s["reward"]["ci95"],
                  "recovery": m["recovery"]["delta"], "recoveryCi95": m["recovery"]["ci95"],
                  "recoveryGained": m["recovery"]["added"], "recoveryLost": m["recovery"]["removed"],
                  "anyDanger": m["exposed"]["delta"], "anyDangerCi95": m["exposed"]["ci95"]})
acting = [t for t in table if t["outcomeChanged"] >= 0.005 * t["windows"]]
best = max(acting or table, key=lambda t: t["reward"])
for t in table:
    print(f"{t['checkpoint']:6s} changed {t['outcomeChanged']:4d} of {t['windows']}  reward {t['reward']:+.2f} "
          f"[{t['rewardCi95'][0]:+.2f}, {t['rewardCi95'][1]:+.2f}]  recovery {t['recovery']:+.2f} pp  any danger {t['anyDanger']:+.2f} pp")
print("chosen", best["checkpoint"], "(acting)" if acting else "(nothing acts on 0.5% of windows)")
if not args.dry:
    source = HERE / "specs" / f"round-{best['checkpoint'][1:]}.json"
    spec = json.loads(source.read_text())
    spec["label"] = "Learned press"
    (HERE / "specs" / "final.json").write_text(json.dumps(spec) + "\n")
    (HERE / "logs").mkdir(exist_ok=True)
    (HERE / "logs" / "selection.json").write_text(json.dumps({"span": args.span, "table": table, "chosen": best["checkpoint"],
                                                               "frozenFrom": source.name}, indent=1) + "\n")
    print("froze", source.name, "as specs/final.json")
