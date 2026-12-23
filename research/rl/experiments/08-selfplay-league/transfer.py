"""Transfer check: do the league's on-ball genes help on the full pitch?

Only `shoot`, `pass` and `direct` have an 11v11 counterpart: they correct the
squad's own option values. The frozen team's values for those three are put
on the default possession plan and meet the unchanged plan head to head, and
both meet the held-out low block on the same openings from both sides.

  python research/rl/experiments/08-selfplay-league/transfer.py --team specs/final.json
"""
from __future__ import annotations

import argparse
import subprocess

from common import *  # noqa: F403

ON_BALL = ["shoot", "pass", "direct"]


def paired(candidate, baseline, opponents, a, out, head_to_head):
    args = ["node", "--no-warnings", "research/rl/core/cli.ts", "paired", "--env", "11v11", "--seconds", str(a.seconds),
            "--candidate", str(candidate), "--baseline", str(baseline), "--opponents", opponents, "--experiment", EXPERIMENT,
            "--split", "final", "--count", str(a.count), "--offset", str(a.offset), "--out", str(out)]
    if head_to_head:
        args.append("--head-to-head")
    subprocess.run(args, cwd=REPO, check=True)
    result = read_json(out)
    ledger("transfer-11v11", result["games"], a.seconds, result["cpuSeconds"], tag=Path(out).stem)
    return result


def row(s):
    return {k: s[k] for k in ("n", "mean", "ci95", "boot95", "gained", "equal", "lost")}


def main():
    guard()
    p = argparse.ArgumentParser()
    p.add_argument("--team", required=True, help="frozen 3v3 spec, relative to this folder")
    p.add_argument("--count", type=int, default=12, help="openings, each from both sides")
    p.add_argument("--seconds", type=int, default=600)
    p.add_argument("--offset", type=int, default=3000)
    a = p.parse_args()
    dna = dna_of(read_json(HERE / a.team))
    on_ball = with_genes(**{g: dna[g] for g in ON_BALL})
    plain = {"label": "Possession plan", "plan": "possession"}
    candidate = {**plain, "label": "On-ball DNA", "modules": team("x", on_ball)["modules"]}
    write_json(SPECS / "transfer-11v11.json", candidate)
    write_json(SPECS / "plan-possession.json", plain)
    head = paired(SPECS / "transfer-11v11.json", SPECS / "plan-possession.json", "none", a, HERE / "evidence" / "transfer.head.json", True)
    panel = paired(SPECS / "transfer-11v11.json", SPECS / "plan-possession.json", "heldout", a, HERE / "evidence" / "transfer.panel.json", False)
    h = head["headToHead"]
    out = {"experiment": EXPERIMENT, "env": "11v11", "seconds": a.seconds, "genes": {g: dna[g] for g in ON_BALL},
           "seeds": {"split": "final", "offset": a.offset, "count": a.count},
           "headToHead": {"games": h["games"], "gd": row(h["gd"]), "wdl": [h["wins"], h["draws"], h["losses"]],
                          "verdict": verdict(h["gd"]), "flags": h["flags"],
                          "perGame": {"goals": round(h["candidate"]["goals"] / h["games"], 3),
                                      "goalsAgainst": round(h["candidate"]["conceded"] / h["games"], 3),
                                      "shots": round(h["candidate"]["shots"] / h["games"], 3),
                                      "shotsAgainst": round(h["candidate"]["shotsAgainst"] / h["games"], 3),
                                      "passes": round(h["candidate"]["passes"] / h["games"], 3)}},
           "heldOut": [{"opponent": r["opponent"], "games": r["games"], "gd": row(r["diff"]["gd"]),
                        **{k: row(r["diff"][k]) for k in ("shots", "possession", "territory") if k in r["diff"]},
                        "flags": r["flags"]} for r in panel["panels"]],
           "heldOutVerdict": panel["verdict"]}
    write_json(HERE / "transfer.json", out)
    print("head to head", out["headToHead"]["gd"], out["headToHead"]["verdict"], "W/D/L", out["headToHead"]["wdl"], flush=True)
    for r in out["heldOut"]:
        print(r["opponent"], r["gd"], "shots", r.get("shots", {}).get("mean"), flush=True)


if __name__ == "__main__":
    main()
