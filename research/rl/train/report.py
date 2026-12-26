"""Shared helpers so every experiment reports in the same shape."""
from __future__ import annotations

import json
import subprocess
from pathlib import Path

from bridge import REPO

CLI = ["node", "--no-warnings", "research/rl/core/cli.ts"]


def cli(*args: str | int | float) -> None:
    """Run a core command from the repository root, e.g. cli("paired", "--candidate", path, ...)."""
    subprocess.run(CLI + [str(a) for a in args], cwd=REPO, check=True)


def write_json(path: Path | str, data) -> None:
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1) + "\n")


HELD_OUT = json.loads((REPO / "research/rl/core/heldout.json").read_text())


def saved_panel(path, candidate, baseline, openings):
    """Index a complete 60-second 3v3 panel for the off-ball and gaze audits."""
    report = json.loads(Path(path).read_text())
    saved = report.get("fixtures")
    if not saved:
        raise ValueError("Missing paired --fixtures evidence")
    ordered = report["seeds"]["ordered"]
    if (report["env"] != "3v3" or report["seconds"] != 60
            or len(set(ordered)) != len(ordered) or len(ordered) != report["seeds"]["count"]
            or not set(openings).issubset(ordered)
            or saved["candidate"] != candidate or saved["baseline"] != baseline or saved["opponents"] != HELD_OUT):
        raise ValueError("Paired evidence does not match the requested teams, openings or game settings")
    games = {}
    for row in saved["games"]:
        if row["panel"] == -1:
            continue
        key = row["panel"], row["seed"], row["side"], row["arm"]
        if key in games:
            raise ValueError(f"Duplicate paired fixture {key}")
        games[key] = row
    expected = {(o, seed, side, arm) for o in range(len(HELD_OUT)) for seed in ordered
                for side in (0, 1) for arm in (0, 1)}
    if games.keys() != expected:
        raise ValueError("Incomplete or unexpected paired fixtures")
    return games


def metric_verdict(paired: dict, measure: str) -> str:
    """Use the decision before display rounding. Older files only stored goal difference."""
    if "metricVerdicts" in paired:
        return paired["metricVerdicts"][measure]
    if measure == "gd" and "verdict" in paired:
        return paired["verdict"]
    row = (paired.get("pooled") or paired["headToHead"])[measure]
    if row["ci95"][0] > 0 and row["boot95"][0] > 0:
        return "win"
    if row["ci95"][1] < 0 and row["boot95"][1] < 0:
        return "loss"
    return "null"


def headline_from_paired(paired: dict, measure: str = "gd", unit: str = "goals per game") -> dict:
    """The pooled paired difference across opponents as a results.json headline."""
    pooled = paired["pooled"][measure] if paired.get("pooled") else paired["headToHead"][measure]
    panels = paired["panels"]
    games = sum(p["games"] for p in panels) / 2 or 1
    summed = measure not in ("possession", "territory", "finalThird")
    base = sum(p["baseline"][measure] for p in panels) / (games if summed else len(panels)) if panels else 0.
    learned = sum(p["candidate"][measure] for p in panels) / (games if summed else len(panels)) if panels else pooled["mean"]
    lo, hi = pooled["ci95"]
    return {"metric": measure, "baseline": round(base, 4), "learned": round(learned, 4), "delta": round(pooled["mean"], 4),
            "ci95": [round(lo, 4), round(hi, 4)], "n": pooled["n"], "unit": unit, "verdict": metric_verdict(paired, measure),
            "sign": {"gained": pooled["gained"], "equal": pooled["equal"], "lost": pooled["lost"], "p": round(pooled["signP"], 4)}}


def panels_from_paired(paired: dict, measure: str = "gd") -> list[dict]:
    return [{"opponent": p["opponent"], "games": p["games"], "baseline": p["baseline"][measure], "learned": p["candidate"][measure],
             "delta": round(p["diff"][measure]["mean"], 4), "ci95": [round(v, 4) for v in p["diff"][measure]["ci95"]],
             "flags": p["flags"]} for p in paired["panels"]]


def simulations(games: int, seconds: float, players: int, cpu_seconds: float) -> dict:
    """Totals for results.json. One decision is one player observation at 20 Hz."""
    return {"games": int(games), "simulatedMinutes": round(games * seconds / 60, 1),
            "decisions": int(games * seconds * 20 * players), "cpuHours": round(cpu_seconds / 3600, 3)}
