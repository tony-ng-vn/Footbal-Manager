"""Freeze one checkpoint as the policy to be scored: specs/final.json and weights/final.json.

  python research/rl/experiments/05-offball-mappo/freeze.py r3:16
"""
from __future__ import annotations

import json
import sys

from common import ARTIFACTS, HERE, write_json
from ladder import checkpoint


def main():
    run, it = sys.argv[1].split(":")
    team = checkpoint(run, int(it), "Learned movement")  # the scoreboard name in clips
    write_json(HERE / "specs" / "final.json", team)
    write_json(HERE / "weights" / "final.json", {
        "source": {"run": run, "update": int(it), "config": json.loads((ARTIFACTS / run / "config.json").read_text())},
        "net": team["modules"][0]["params"]["net"]})
    print("froze", run, it, "profile", team.get("profile"), flush=True)


if __name__ == "__main__":
    main()
