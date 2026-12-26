"""Talk to the match workers from Python.

Each worker is one `node research/rl/core/serve.ts` process started under
`nice`. Jobs go in as JSON lines and results come back in request order.
Nothing here imports torch, so evolution strategies need only numpy.
"""
from __future__ import annotations

import json
import os
import queue
import subprocess
import threading
from itertools import islice
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[3]
EXPERIMENTS = ["00-smoke", "01-coach-plan-es", "02-pass-choice-value", "03-release-timing-ppo", "04-press-or-cover",
               "05-offball-mappo", "06-learned-gaze", "07-finishing-vs-keeper", "08-selfplay-league"]
SPLITS = {"train": (0, 49_999_999), "selection": (50_000_000, 59_999_999), "validation": (60_000_000, 69_999_999),
          "final": (70_000_000, 79_999_999), "demo": (80_000_000, 89_999_999)}


def seeds(experiment: str, split: str, count: int, offset: int = 0) -> list[int]:
    """Consecutive seeds from one experiment's split. Mirrors core/seeds.ts."""
    k = EXPERIMENTS.index(experiment)
    base = 900_000_000 if k == 0 else k * 100_000_000
    lo, hi = SPLITS[split]
    if count < 1 or offset < 0 or lo + offset + count - 1 > hi:
        raise ValueError(f"{count} seeds at offset {offset} do not fit {experiment} {split}")
    return [base + lo + offset + i for i in range(count)]


def default_workers() -> int:
    n = int(os.environ.get("RL_WORKERS", "2"))
    if not 1 <= n <= 16:
        raise ValueError("RL_WORKERS must be 1..16")
    return n


class Bridge:
    """A pool of match workers. Use as a context manager."""

    def __init__(self, workers: int | None = None, node: str = "node"):
        self.workers = workers or default_workers()
        if self.workers < 1:
            raise ValueError("Expected a positive worker count")
        if os.environ.get("FM_COMPUTE_SLOT"):
            self.workers = 1
        self.cmd = ["nice", "-n", "10", node, "--no-warnings", "research/rl/core/serve.ts"]
        self.procs: list[subprocess.Popen] = []
        self.closed = False
        self.games = 0
        self.cpu_seconds = 0.0

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

    def close(self):
        self.closed = True
        for p in self.procs:
            try:
                p.stdin.close()
            except OSError:
                pass
            p.terminate()
        for p in self.procs:
            try:
                p.wait(timeout=5)
            except subprocess.TimeoutExpired:
                p.kill()
                p.wait()
            p.stdout.close()

    def run(self, jobs: list[dict]) -> list[dict]:
        """Run every job and return the results in the same order."""
        if self.closed:
            raise RuntimeError("Bridge is closed")
        active = min(len(jobs), self.workers)
        if not active:
            return []
        while len(self.procs) < active:
            self.procs.append(subprocess.Popen(self.cmd, cwd=REPO, stdin=subprocess.PIPE,
                                               stdout=subprocess.PIPE, text=True, bufsize=1))

        out: list = [None] * len(jobs)
        errors: list[str] = []

        def work(proc, items):
            for i, job in items:
                if errors:
                    return
                try:
                    proc.stdin.write(json.dumps({"id": i, "job": job}) + "\n")
                    proc.stdin.flush()
                    line = proc.stdout.readline()
                    if not line:
                        raise RuntimeError("worker exited")
                    reply = json.loads(line)
                    if "error" in reply:
                        raise RuntimeError(reply["error"])
                    if reply.get("id") != i:
                        raise RuntimeError("worker replied out of order")
                    out[i] = reply["result"]
                except Exception as error:  # noqa: BLE001 - report the first failure to the caller
                    errors.append(f"job {i}: {error}")

        if active == 1:
            work(self.procs[0], enumerate(jobs))
        else:
            todo = queue.SimpleQueue()
            for item in enumerate(jobs):
                todo.put(item)
            for _ in range(active):
                todo.put(None)
            threads = [threading.Thread(target=work, args=(p, iter(todo.get, None)), daemon=True)
                       for p in self.procs[:active]]
            for t in threads:
                t.start()
            for t in threads:
                t.join()
        if errors:
            raise RuntimeError(errors[0])
        self.games += len(jobs)
        self.cpu_seconds += sum(r["ms"] for r in out) / 1000
        return out


def job(env: str, home: dict, away: dict, seed: int, **options) -> dict:
    return {"env": env, "home": home, "away": away, "seed": int(seed), **options}


def _pairs(env, candidates, opponents, seed_list, options):
    for c, spec in enumerate(candidates):
        for o, opponent in enumerate(opponents):
            for seed in seed_list:
                for side in (0, 1):
                    yield job(env, opponent if side else spec, spec if side else opponent, seed, **options), (c, o, seed, side)


def indexed_jobs(env: str, candidates: list[dict], opponents: list[dict], seed_list: list[int], **options):
    """Return matches and (candidate index, opponent index, seed, side) in fixture order."""
    jobs, index = [], []
    for match, key in _pairs(env, candidates, opponents, seed_list, options):
        jobs.append(match)
        index.append(key)
    return jobs, index


def paired_jobs(env: str, candidates: list[dict], opponents: list[dict], seed_list: list[int], **options):
    jobs, index = indexed_jobs(env, candidates, opponents, seed_list, **options)
    return jobs, [(c, side) for c, _, _, side in index]


def goal_difference(result: dict, side: int) -> float:
    return result["score"][side] - result["score"][1 - side]


def paired_results(bridge: Bridge, env: str, candidates: list[dict], opponents: list[dict], seed_list: list[int], **options):
    """Yield candidate index, side and result in paired_jobs order, one bounded batch at a time."""
    pairs = _pairs(env, candidates, opponents, seed_list, options)
    while chunk := list(islice(pairs, 32 * bridge.workers)):
        jobs, index = zip(*chunk)
        for (c, _, _, side), result in zip(index, bridge.run(list(jobs)), strict=True):
            yield c, side, result


def paired_fitness(bridge: Bridge, env: str, candidates: list[dict], opponents: list[dict], seed_list: list[int],
                   score=goal_difference, **options) -> list[float]:
    """Mean score per candidate on common seeds. The default score is goal difference."""
    total = np.zeros(len(candidates))
    for c, side, result in paired_results(bridge, env, candidates, opponents, seed_list, **options):
        total[c] += score(result, side)
    return (total / (2 * len(opponents) * len(seed_list))).tolist()


# Weights travel as JSON in the layout core/mlp.ts reads: w[out][in], b[out].
def mlp_json(layers: list[tuple[np.ndarray, np.ndarray]], activation: str = "tanh") -> dict:
    return {"activation": activation, "layers": [{"w": np.asarray(w).tolist(), "b": np.asarray(b).tolist()} for w, b in layers]}


def mlp_shapes(sizes: list[int]) -> list[tuple[int, int]]:
    return [(sizes[i + 1], sizes[i]) for i in range(len(sizes) - 1)]


def mlp_from_vector(x: np.ndarray, sizes: list[int], activation: str = "tanh") -> dict:
    """Unpack a flat parameter vector (for evolution strategies)."""
    layers, at = [], 0
    for out, inp in mlp_shapes(sizes):
        w = x[at:at + out * inp].reshape(out, inp)
        at += out * inp
        b = x[at:at + out]
        at += out
        layers.append((w, b))
    if at != len(x):
        raise ValueError(f"Expected {at} parameters, got {len(x)}")
    return mlp_json(layers, activation)


def mlp_size(sizes: list[int]) -> int:
    return sum(out * inp + out for out, inp in mlp_shapes(sizes))
