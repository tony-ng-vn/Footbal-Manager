"""Paired scoring of a frozen team through the shared `paired` command.

Candidate and hand-written team meet the same opponents on the same openings
from both sides. Two panels: the default held-out support profiles, and the
styles in styles.json that never entered the league. Also plays candidate
against hand-written head to head.

  python research/rl/experiments/08-selfplay-league/evaluate.py --candidate specs/final.json --split validation --count 64 --tag validation-r1
"""
from __future__ import annotations

import argparse
import subprocess

from common import *  # noqa: F403


def held_out_styles():
    paths = []
    for s in read_json(HERE / "styles.json")["heldOut"]:
        path = SPECS / f"{s['id']}.json"
        write_json(path, team(s["label"], with_genes(**s["genes"])))
        paths.append(str(path))
    return paths


def paired(candidate, opponents, split, count, offset, out, head_to_head):
    args = ["node", "--no-warnings", "research/rl/core/cli.ts", "paired", "--candidate", str(candidate),
            "--baseline", str(SPECS / "baseline.json"), "--opponents", opponents, "--experiment", EXPERIMENT,
            "--split", split, "--count", str(count), "--offset", str(offset), "--out", str(out)]
    if head_to_head:
        args.append("--head-to-head")
    subprocess.run(args, cwd=REPO, check=True)
    result = read_json(out)
    ledger(f"paired-{split}", result["games"], 60, result["cpuSeconds"], tag=Path(out).stem)
    return result


def line(name, s):
    return (f"{name:>22}: {s['mean']:+.3f} [{s['ci95'][0]:+.3f}, {s['ci95'][1]:+.3f}] boot [{s['boot95'][0]:+.3f}, {s['boot95'][1]:+.3f}] "
            f"gained {s['gained']} equal {s['equal']} lost {s['lost']}")


def main():
    guard()
    p = argparse.ArgumentParser()
    p.add_argument("--candidate", required=True)
    p.add_argument("--split", required=True, choices=["validation", "final"])
    p.add_argument("--count", type=int, default=64, help="openings for the head-to-head")
    p.add_argument("--panel-count", type=int, default=0, help="openings per held-out opponent, default the same")
    p.add_argument("--offset", type=int, default=0)
    p.add_argument("--tag", required=True)
    a = p.parse_args()
    candidate = HERE / a.candidate
    n = a.panel_count or a.count
    head = paired(candidate, "none", a.split, a.count, a.offset, HERE / "evidence" / f"{a.tag}.head.json", True)
    panel = paired(candidate, "heldout", a.split, n, a.offset, HERE / "evidence" / f"{a.tag}.panel.json", False)
    styles = paired(candidate, ",".join(held_out_styles()), a.split, n, a.offset, HERE / "evidence" / f"{a.tag}.styles.json", False)
    h = head["headToHead"]
    print(line("head to head", h["gd"]), f"W/D/L {h['wins']}/{h['draws']}/{h['losses']}")
    for name, result in (("held-out profiles", panel), ("held-out styles", styles)):
        print(line(name + " pooled", result["pooled"]["gd"]), result["verdict"])
        for row in result["panels"]:
            print(line(row["opponent"], row["diff"]["gd"]), f"flags {row['flags']['candidate']} vs {row['flags']['baseline']}")


if __name__ == "__main__":
    main()
