"""Shared helpers for experiment 01: team specs, cached match batches and the registered fitness.

Every match here is the game's own 11v11 engine through research/rl/core.
Finished matches are cached under the ignored artifacts folder, keyed by the
whole job and the simulator's sources, so a rerun of any script continues
where it stopped and a change to `src/` or `research/rl/core` starts afresh.
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
import time
from pathlib import Path

import numpy as np

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("VECLIB_MAXIMUM_THREADS", "1")

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from bridge import REPO, Bridge, job, seeds  # noqa: E402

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


def source_digest() -> str:
    """The simulator and the shared RL core, so a cached match is reused only with the code that played it."""
    h = hashlib.sha256()
    for folder in ("src", "research/rl/core", "research/small-match/evaluation"):
        for path in sorted((REPO / folder).rglob("*.ts")):
            if not path.name.endswith(".test.ts"):
                h.update(str(path.relative_to(REPO)).encode())
                h.update(path.read_bytes())
    return h.hexdigest()


SOURCE = source_digest()


def key(j: dict) -> str:
    return hashlib.sha256((SOURCE + json.dumps(j, sort_keys=True)).encode()).hexdigest()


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

    def run(self, jobs: list[dict]) -> list[dict]:
        out: list = [None] * len(jobs)
        todo = []
        for i, j in enumerate(jobs):
            path = CACHE / key(j)[:2] / (key(j) + ".json")
            if not j.get("frames") and path.exists():
                out[i] = json.loads(path.read_text())
                self.cached += 1
            else:
                todo.append((i, path))
        if todo:
            if not self.bridge:
                self.bridge = Bridge()
            # Chunk so an interrupted batch keeps what it finished.
            size = 4 * self.bridge.workers
            for at in range(0, len(todo), size):
                part = todo[at:at + size]
                results = self.bridge.run([jobs[i] for i, _ in part])
                LEDGER.parent.mkdir(parents=True, exist_ok=True)
                with LEDGER.open("a") as ledger:
                    for (i, path), result in zip(part, results):
                        out[i] = result
                        if not jobs[i].get("frames"):
                            path.parent.mkdir(parents=True, exist_ok=True)
                            tmp = path.with_suffix(f".{os.getpid()}.tmp")
                            tmp.write_text(json.dumps(result))
                            tmp.replace(path)
                        ledger.write(json.dumps({"phase": self.phase, "seconds": result["seconds"], "ms": round(result["ms"]),
                                                 "env": result["env"], "at": round(time.time())}) + "\n")
                self.fresh += len(part)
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
    jobs, index = [], []
    for c, cand in enumerate(candidates):
        for o, opponent in enumerate(opponents):
            for seed in seed_list:
                for side in (0, 1):
                    jobs.append(job("11v11", opponent if side else cand, cand if side else opponent, seed, seconds=seconds))
                    index.append((c, o, seed, side))
    return jobs, index


def versus(lab: Lab, candidates: list[dict], opponents: list[dict], seed_list: list[int], seconds: int = SECONDS):
    """rows[c][o][seed] = mean over the two sides of each measure for candidate c."""
    jobs, index = versus_jobs(candidates, opponents, seed_list, seconds)
    results = lab.run(jobs)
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


def summarize(diffs: list[float], resamples: int = 2000, seed: int = 0) -> dict:
    """Paired summary by opening: mean, normal and bootstrap 95% interval, gained/equal/lost."""
    d = np.asarray(diffs, dtype=float)
    n = len(d)
    m = float(d.mean())
    se = float(d.std(ddof=1) / np.sqrt(n)) if n > 1 else 0.
    rng = np.random.default_rng(seed)
    boots = np.sort(d[rng.integers(0, n, (resamples, n))].mean(1))
    return {"n": n, "mean": m, "se": se, "ci95": [m - 1.96 * se, m + 1.96 * se],
            "boot95": [float(boots[int(.025 * resamples)]), float(boots[int(np.ceil(.975 * resamples)) - 1])],
            "gained": int((d > 0).sum()), "equal": int((d == 0).sum()), "lost": int((d < 0).sum())}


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
