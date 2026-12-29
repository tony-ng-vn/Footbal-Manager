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
from collections.abc import Callable
from itertools import islice
from pathlib import Path

import numpy as np

REPO = Path(__file__).resolve().parents[3]
REGISTRY = json.loads((REPO / "research/rl/core/seeds.json").read_text())
BASES = REGISTRY["bases"]
EXPERIMENTS = [name for name in BASES if name != "showcase"]
SPLITS = REGISTRY["splits"]


def seeds(experiment: str, split: str, count: int, offset: int = 0) -> list[int]:
    """Consecutive seeds from the shared RL registry."""
    if experiment not in BASES or split not in SPLITS:
        raise ValueError(f"Unknown seed range {experiment} {split}")
    base = BASES[experiment]
    lo, hi = SPLITS[split]
    if count < 1 or offset < 0 or lo + offset + count - 1 > hi:
        raise ValueError(f"{count} seeds at offset {offset} do not fit {experiment} {split}")
    return [base + lo + offset + i for i in range(count)]


def default_workers() -> int:
    n = int(os.environ.get("RL_WORKERS", "2"))
    if not 1 <= n <= 16:
        raise ValueError("RL_WORKERS must be 1..16")
    return n


def _reusable(j, cache_module, cache_plan):
    # Never drop request options to fit a cache key. Approval for one arena
    # must not implicitly enable the other, even for teams without modules.
    if j.keys() != {"env", "home", "away", "seed", "seconds"}:
        return False
    teams = (j["home"], j["away"])
    if j["env"] == "11v11":
        return (cache_plan is not None
                and all(isinstance(t, dict) and t.keys() <= {"label", "plan", "planValues", "roles", "abilities"}
                        for t in teams)
                and cache_plan(j))
    return (j["env"] == "3v3" and cache_module is not None
            and all(cache_module(m) for t in teams for m in t.get("modules") or []))


class Bridge:
    """A pool of match workers. Use as a context manager."""

    def __init__(self, workers: int | None = None, node: str = "node"):
        self.workers = workers or default_workers()
        if self.workers < 1:
            raise ValueError("Expected a positive worker count")
        if os.environ.get("FM_COMPUTE_SLOT"):
            self.workers = 1
        self.node = node
        self.cmd = ["nice", "-n", "10", node, "--no-warnings", "research/rl/core/serve.ts"]
        self.procs: list[subprocess.Popen] = []
        self._evaluator: subprocess.Popen | None = None
        self._cache_dir = None
        self.closed = False
        self.games = 0
        self.cpu_seconds = 0.0

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

    def close(self):
        self.closed = True
        self._stop_workers()

    def _stop_workers(self):
        # Send EOF to the evaluator so the pool can close its own workers.
        processes = self.procs if self._evaluator is None else [self._evaluator]
        for p in processes:
            try:
                p.stdin.close()
            except OSError:
                pass
            if p is not self._evaluator:
                p.terminate()
        for p in processes:
            try:
                p.wait(timeout=5)
            except subprocess.TimeoutExpired:
                p.kill()
                p.wait()
            p.stdout.close()
        self._evaluator = None
        self.procs.clear()

    def _evaluate(self, jobs, directory):
        request = json.dumps(jobs, allow_nan=False).encode() + b"\n"
        if self.procs or self._cache_dir != directory:
            self._stop_workers()
        if self._evaluator is None:
            cmd = [self.node, "--no-warnings", "research/rl/core/evaluate.ts", str(self.workers)]
            self._evaluator = subprocess.Popen(cmd, cwd=REPO, stdin=subprocess.PIPE, stdout=subprocess.PIPE)
            self._cache_dir = directory
        try:
            self._evaluator.stdin.write(request)
            self._evaluator.stdin.flush()
            reply = self._evaluator.stdout.readline()
            if not reply:
                raise RuntimeError("Evaluation process exited")
            out = json.loads(reply)
            if len(out) != len(jobs):
                raise RuntimeError("Incomplete evaluation batch")
            return out
        except BaseException:
            # An interrupted read must never become the next batch's reply.
            self._stop_workers()
            raise

    def run(self, jobs: list[dict], *, cache_module: Callable[[dict], bool] | None = None,
            cache_plan: Callable[[dict], bool] | None = None) -> list[dict]:
        """Keep request order. Opt in by approving each 3v3 module or each built-in 11v11 plan job."""
        if self.closed:
            raise RuntimeError("Bridge is closed")
        if not jobs:
            return []
        directory = os.environ.get("FM_RL_CACHE_DIR")
        if directory and (cache_module or cache_plan) and all(_reusable(j, cache_module, cache_plan) for j in jobs):
            # Bound each JSON line even when a study supplies a large seed list.
            out = []
            for start in range(0, len(jobs), 256):
                out.extend(self._evaluate(jobs[start:start + 256], directory))
        else:
            if self._evaluator is not None:
                self._stop_workers()
            out = self._fresh(jobs)
        self.games += len(jobs)
        self.cpu_seconds += sum(r["ms"] for r in out) / 1000
        return out

    def _fresh(self, jobs: list[dict]) -> list[dict]:
        active = min(len(jobs), self.workers)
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
