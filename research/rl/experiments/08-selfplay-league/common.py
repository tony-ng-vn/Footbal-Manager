"""Shared pieces for the self-play league: genes, specs, seeds, accounting."""
from __future__ import annotations

import json
import math
import os
import sys
import time
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "1")
os.environ.setdefault("VECLIB_MAXIMUM_THREADS", "1")

import numpy as np  # noqa: E402

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parents[1] / "train"))
from es import centered_ranks  # noqa: E402,F401
from resampling import bootstrap_sums  # noqa: E402
from report import write_json  # noqa: E402,F401
from bridge import REPO, Bridge, goal_difference as gd, job, paired_jobs, paired_results, seeds  # noqa: E402,F401

EXPERIMENT = "08-selfplay-league"
REL = str(HERE.relative_to(REPO))
MODULE = f"{REL}/dna.ts"
HOOKS = ["support", "value", "release", "contest", "attention"]
OUT = REPO / "artifacts/rl/08-selfplay-league"
SPECS = HERE / "specs"
LEDGER = HERE / "logs" / "simulations.jsonl"
BASELINE = {"label": "baseline"}

GENES = json.loads((HERE / "genes.json").read_text())["genes"]
NAMES = [g["name"] for g in GENES]
DEFAULT = np.array([g["default"] for g in GENES], dtype=float)
LOW = np.array([g["lo"] for g in GENES], dtype=float)
HIGH = np.array([g["hi"] for g in GENES], dtype=float)
SCALE = np.array([g["scale"] for g in GENES], dtype=float)


def guard() -> None:
    """Refuse to run unless started by the owner's shell.

    Temp scripts once shared a scratch folder with other sessions, and a
    foreign shell could have picked up this pipeline's commands. Every stage
    therefore needs the token in artifacts/rl/08-selfplay-league/chain.token.
    """
    token = OUT / "chain.token"
    if os.environ.get("RL08_SANDBOX") or not token.exists():
        return
    if os.environ.get("RL08_TOKEN") != token.read_text().strip():
        sys.exit("refused: start this stage from the owner shell with RL08_TOKEN set (see REPORT.md, Reproduce)")


def searched_genes() -> list[str]:
    """Genes a search may move: live in the one-lever test, and not a switch."""
    live = read_json(HERE / "levers.json")["verdicts"]
    return [g["name"] for g in GENES if g.get("search", True) and live[g["name"]]["live"]]


def gene_mask(names) -> np.ndarray:
    unknown = set(names) - set(NAMES)
    if unknown:
        raise KeyError(f"Unknown genes {unknown}")
    return np.array([1. if n in names else 0. for n in NAMES])


def to_dna(x) -> dict:
    """A gene vector as the rounded mapping the module reads."""
    x = np.clip(np.asarray(x, dtype=float), LOW, HIGH)
    return {name: round(float(v), 4) for name, v in zip(NAMES, x)}


def to_vector(dna: dict) -> np.ndarray:
    return np.array([dna.get(name, d) for name, d in zip(NAMES, DEFAULT)], dtype=float)


def with_genes(**changes) -> dict:
    dna = to_dna(DEFAULT)
    for name, value in changes.items():
        if name not in dna:
            raise KeyError(name)
        dna[name] = value
    return dna


def team(label: str, dna: dict) -> dict:
    """A fixed-style team. Default DNA is the hand-written team."""
    return {"label": label, "modules": [{"hook": HOOKS, "module": MODULE, "params": {"dna": dna}}]}


def switching(label: str, first: dict, second: dict, at: float = 60) -> dict:
    """A scripted opponent that plays `first` and changes to `second` at `at` seconds."""
    return {"label": label, "modules": [{"hook": HOOKS, "module": MODULE, "params": {"styles": [first, second], "switchAt": at}}]}


def coached(label: str, styles: list[dict], names: list[str], weights, **picker) -> dict:
    """An adaptive team: a touchline coach picks one of `styles` each second."""
    return {"label": label, "modules": [{"hook": HOOKS, "module": MODULE, "params": {
        "styles": styles, "names": names, "picker": {"weights": np.asarray(weights).round(4).tolist(), **picker}}}]}


def dna_of(spec: dict) -> dict | None:
    for m in spec.get("modules", []):
        if m["module"] == MODULE and "dna" in m.get("params", {}):
            return m["params"]["dna"]
    return None


def read_json(path):
    return json.loads(Path(path).read_text())


def ledger(phase: str, games: int, seconds: float, cpu_seconds: float, **extra) -> None:
    """Append one line of simulation accounting. results.json sums these."""
    if os.environ.get("RL08_SANDBOX"):
        return
    LEDGER.parent.mkdir(parents=True, exist_ok=True)
    with LEDGER.open("a") as f:
        f.write(json.dumps({"phase": phase, "games": int(games), "seconds": seconds, "cpuSeconds": round(cpu_seconds, 1),
                            "at": time.strftime("%Y-%m-%dT%H:%M:%S"), **extra}) + "\n")


class Meter:
    """Ledger entry for everything a Bridge ran inside a `with` block."""

    def __init__(self, bridge: Bridge, phase: str, seconds: float = 60, **extra):
        self.bridge, self.phase, self.seconds, self.extra = bridge, phase, seconds, extra

    def __enter__(self):
        self.games, self.cpu = self.bridge.games, self.bridge.cpu_seconds
        return self

    def __exit__(self, *_):
        games = self.bridge.games - self.games
        if games:
            ledger(self.phase, games, self.seconds, self.bridge.cpu_seconds - self.cpu, **self.extra)


def paired_differences(bridge, teams, opponents, seed_list, seconds, *, keep_results=False):
    """Keep just the goal differences during training. Evaluation can also request raw flags."""
    results = []

    def differences():
        for _, side, result in paired_results(bridge, "3v3", teams, opponents, seed_list, seconds=seconds):
            if keep_results:
                results.append(result)
            yield gd(result, side)

    return np.fromiter(differences(), dtype=float), results


def summarize(values) -> dict:
    """Mean with a normal 95% interval and gained / equal / lost counts. One value per opening."""
    v = np.asarray(values, dtype=float)
    n = len(v)
    se = float(v.std(ddof=1) / math.sqrt(n)) if n > 1 else 0.
    m = float(v.mean())
    rng = np.random.default_rng(n)
    boots = np.sort(bootstrap_sums(rng, 2000, v)[0] / n)
    return {"n": n, "mean": round(m, 4), "se": round(se, 4), "ci95": [round(m - 1.96 * se, 4), round(m + 1.96 * se, 4)],
            "boot95": [round(float(boots[50]), 4), round(float(boots[1949]), 4)],
            "gained": int((v > 0).sum()), "equal": int((v == 0).sum()), "lost": int((v < 0).sum())}


def verdict(s: dict) -> str:
    if s["ci95"][0] > 0 and s["boot95"][0] > 0:
        return "win"
    if s["ci95"][1] < 0 and s["boot95"][1] < 0:
        return "loss"
    return "null"


def flag_row(results: list[dict], sides: list[int]) -> dict:
    """Exploit flags of one team summed over games, per game where it is a count."""
    n = len(results) or 1
    return {"contactBursts": round(sum(r["flags"][s]["contactBursts"] for r, s in zip(results, sides)) / n, 3),
            "repeatStrikes": round(sum(r["flags"][s]["repeatStrikes"] for r, s in zip(results, sides)) / n, 3),
            "concentrated": round(sum(len(r["flags"][s]["concentrated"]) for r, s in zip(results, sides)) / n, 3),
            "outside": round(max((r["flags"][s]["outside"] for r, s in zip(results, sides)), default=0.), 3)}


def fixed_dna(module: dict) -> bool:
    """Only the fixed style produced by team(). dna.ts imports genes.json directly."""
    params = module.get("params")
    return (module.keys() == {"module", "hook", "params"} and module["module"] == MODULE and module["hook"] == HOOKS
            and isinstance(params, dict) and params.keys() == {"dna"} and isinstance(params["dna"], dict)
            and params["dna"].keys() == set(NAMES))


def versus(bridge: Bridge, us: dict, them: dict, seed_list: list[int], seconds: float = 60, *, reuse_fixed=False, **options) -> dict:
    """`us` against `them` on every seed from both sides. Per-seed mean goal difference and team metrics."""
    jobs, index = paired_jobs("3v3", [us], [them], seed_list, seconds=seconds, **options)
    results = bridge.run(jobs, cache_module=fixed_dna) if reuse_fixed else bridge.run(jobs)
    sides = [side for _, side in index]
    per_seed = [(gd(results[2 * i], 0) + gd(results[2 * i + 1], 1)) / 2 for i in range(len(seed_list))]
    keys = ["goals", "shots", "passes", "direct", "completed", "turnovers", "recoveries", "carries", "possession", "territory", "finalThird"]
    mine = {k: float(np.mean([r["metrics"][s][k] for r, s in zip(results, sides)])) for k in keys}
    theirs = {k: float(np.mean([r["metrics"][1 - s][k] for r, s in zip(results, sides)])) for k in keys}
    points = [gd(r, s) for r, s in zip(results, sides)]
    return {"gd": summarize(per_seed), "perSeed": per_seed, "games": len(jobs),
            "wins": sum(p > 0 for p in points), "draws": sum(p == 0 for p in points), "losses": sum(p < 0 for p in points),
            "mine": {k: round(v, 3) for k, v in mine.items()}, "theirs": {k: round(v, 3) for k, v in theirs.items()},
            "flags": {"us": flag_row(results, sides), "them": flag_row(results, [1 - s for s in sides])},
            "results": results, "sides": sides}
