"""Shared helpers for experiment 01: team specs, cached match batches and the registered fitness.

Every match here is the game's own 11v11 engine through research/rl/core.
The default local cache keys on the whole job and assumes unchanged sources.
Opted-in comparisons use the verified pool instead when FM_RL_CACHE_DIR is set.
"""
from __future__ import annotations

import hashlib
import json
import math
import os
import sys
import time
from pathlib import Path

import numpy as np

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("VECLIB_MAXIMUM_THREADS", "1")

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from bridge import BASES, REPO, SPLITS, Bridge, indexed_jobs, job, seeds  # noqa: E402

EXPERIMENT = "01-coach-plan-es"
OUT = REPO / "artifacts/rl/01-coach-plan-es"
CACHE = OUT / "cache"
LEDGER = OUT / "ledger.jsonl"
REFERENCE = json.loads((HERE / "reference-plans.json").read_text())
NUMBERS = ["width", "line", "press", "direct", "support"]
SECONDS = 900  # one fifteen-minute opening
GOAL_WEIGHT = 2.0  # registered: fitness = shot difference + 2 x goal difference, per fifteen minutes

POSSESSION = {"label": "possession", "plan": "possession"}
INTENSITY = {"label": "intensity", "plan": "intensity"}
LOW_BLOCK = {"label": "low-block", "plan": "lowBlock"}


def numbers(plan: str) -> dict:
    return {k: REFERENCE[plan][k] for k in NUMBERS}


def roles(plan: str, fields: list[str], shirts: list[int] | None = None) -> dict:
    """Role changes copied from a reference plan, by shirt number."""
    return {str(r["number"]): {f: r[f] for f in fields} for r in REFERENCE[plan]["roles"]
            if shirts is None or r["number"] in shirts}


def spec(label: str, plan: str = "possession", values: dict | None = None, role_changes: dict | None = None,
         abilities: list | None = None) -> dict:
    out: dict = {"label": label, "plan": plan}
    if values:
        out["planValues"] = {k: round(float(v), 4) for k, v in values.items()}
    if role_changes:
        out["roles"] = role_changes
    if abilities:
        out["abilities"] = abilities
    return out


def key(j: dict) -> str:
    return hashlib.sha256(json.dumps(j, sort_keys=True).encode()).hexdigest()


def _plan_data(value) -> bool:
    # The pool parses and re-encodes the job before dispatch. JSON.stringify
    # loses the sign of zero and serializes non-finite numbers as null.
    if isinstance(value, dict):
        return all(isinstance(k, str) and _plan_data(v) for k, v in value.items())
    if isinstance(value, list):
        return all(_plan_data(v) for v in value)
    if type(value) is float:
        return math.isfinite(value) and (value != 0 or math.copysign(1, value) > 0)
    return isinstance(value, str) or (type(value) is int and abs(value) < 2**53)


def _development_plan(j: dict) -> bool:
    """Only the familiar plans on this study's fifteen-minute training openings."""
    lo, hi = SPLITS["train"]
    return (type(j["seed"]) is int and lo <= j["seed"] - BASES[EXPERIMENT] <= hi
            and j["seconds"] == SECONDS
            and all(t.get("plan") in ("possession", "intensity") and isinstance(t.get("label"), str) and _plan_data(t)
                    for t in (j["home"], j["away"])))


class Lab:
    """A worker pool with an on-disk result cache and a ledger of fresh games by phase."""

    def __init__(self, phase: str):
        self.phase = phase
        self.bridge: Bridge | None = None
        self.fresh = 0
        self.cached = 0

    def __enter__(self):
        return self

    def __exit__(self, *_):
        if self.bridge:
            self.bridge.close()

    def run(self, jobs: list[dict], *, reuse_plans: bool = False) -> list[dict]:
        # Local records have no engine fingerprint. Never read or populate
        # them on a shared comparison, even if a request must run fresh.
        shared = reuse_plans and bool(os.environ.get("FM_RL_CACHE_DIR"))
        out: list = [None] * len(jobs)
        todo = []
        for i, j in enumerate(jobs):
            path = None
            if not shared and not j.get("frames"):
                digest = key(j)
                path = CACHE / digest[:2] / (digest + ".json")
                if path.exists():
                    out[i] = json.loads(path.read_text())
                    self.cached += 1
                    continue
            todo.append((i, path))
        if not todo:
            return out
        if not self.bridge:
            self.bridge = Bridge()
        # The verified pool saves each match as it finishes. Account for one
        # wave of workers at a time so a restart keeps completed progress.
        size = self.bridge.workers if shared else 4 * self.bridge.workers
        for at in range(0, len(todo), size):
            part = todo[at:at + size]
            batch = [jobs[i] for i, _ in part]
            results = self.bridge.run(batch, cache_plan=_development_plan) if shared else self.bridge.run(batch)
            fresh = []
            for (i, path), result in zip(part, results, strict=True):
                out[i] = result
                if shared and result["ms"] == 0:
                    self.cached += 1
                else:
                    fresh.append((path, result))
            if not fresh:
                continue
            LEDGER.parent.mkdir(parents=True, exist_ok=True)
            with LEDGER.open("a") as ledger:
                for path, result in fresh:
                    if path is not None:
                        path.parent.mkdir(parents=True, exist_ok=True)
                        tmp = path.with_suffix(f".{os.getpid()}.tmp")
                        tmp.write_text(json.dumps(result))
                        tmp.replace(path)
                    ledger.write(json.dumps({"phase": self.phase, "seconds": result["seconds"], "ms": round(result["ms"]),
                                             "env": result["env"], "at": round(time.time())}) + "\n")
                    self.fresh += 1
        return out


def row(result: dict, side: int) -> dict:
    """One team's view of one match."""
    mine, theirs = result["metrics"][side], result["metrics"][1 - side]
    return {
        "shots": mine["shots"], "shotsAgainst": theirs["shots"], "goals": mine["goals"], "conceded": theirs["goals"],
        "shotDiff": mine["shots"] - theirs["shots"], "gd": mine["goals"] - theirs["goals"],
        "passes": mine["passes"], "direct": mine["direct"], "turnovers": mine["turnovers"], "recoveries": mine["recoveries"],
        "possession": mine["possession"], "territory": mine["territory"], "finalThird": mine["finalThird"],
        "offsides": mine["offsides"], "coach": result.get("coach", [0, 0])[side],
        "bursts": result["flags"][side]["contactBursts"], "repeat": result["flags"][side]["repeatStrikes"],
        "concentrated": len(result["flags"][side]["concentrated"]), "outside": result["flags"][side]["outside"],
    }


def fitness_of(r: dict) -> float:
    return r["shotDiff"] + GOAL_WEIGHT * r["gd"]


def versus_jobs(candidates: list[dict], opponents: list[dict], seed_list: list[int], seconds: int = SECONDS):
    """Every candidate meets every opponent on the same seeds from both sides."""
    return indexed_jobs("11v11", candidates, opponents, seed_list, seconds=seconds)


def versus(lab: Lab, candidates: list[dict], opponents: list[dict], seed_list: list[int], seconds: int = SECONDS,
           *, reuse_plans: bool = False):
    """rows[c][o][seed] = mean over the two sides of each measure for candidate c."""
    jobs, index = versus_jobs(candidates, opponents, seed_list, seconds)
    results = lab.run(jobs, reuse_plans=reuse_plans)
    rows = [[{} for _ in opponents] for _ in candidates]
    for (c, o, seed, side), result in zip(index, results):
        r = row(result, side)
        r["fitness"] = fitness_of(r)
        slot = rows[c][o].setdefault(seed, {k: 0. for k in r})
        for k, v in r.items():
            slot[k] += v / 2
    return rows


def mean_of(per_seed: dict, measure: str) -> float:
    return float(np.mean([r[measure] for r in per_seed.values()]))


def table(labels: list[str], rows: list[dict], measures: list[str]) -> str:
    head = "| Team | " + " | ".join(measures) + " |\n| --- | " + " | ".join("---:" for _ in measures) + " |\n"
    return head + "\n".join("| " + label + " | " + " | ".join(f"{mean_of(r, m):.2f}" if m not in ("possession", "territory", "finalThird")
                                                              else f"{mean_of(r, m):.3f}" for m in measures) + " |"
                            for label, r in zip(labels, rows))


def ledger_totals() -> dict:
    """Fresh games, simulated minutes and CPU hours by phase from the ledger."""
    totals: dict = {}
    if LEDGER.exists():
        for line in LEDGER.read_text().splitlines():
            e = json.loads(line)
            t = totals.setdefault(e["phase"], {"games": 0, "simulatedMinutes": 0., "cpuSeconds": 0.})
            t["games"] += 1
            t["simulatedMinutes"] += e["seconds"] / 60
            t["cpuSeconds"] += e["ms"] / 1000
    return totals
