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
        cmd = ["nice", "-n", "10", node, "--no-warnings", "research/rl/core/serve.ts"]
        self.procs = [subprocess.Popen(cmd, cwd=REPO, stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
                      for _ in range(self.workers)]
        self.games = 0
        self.cpu_seconds = 0.0

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()

    def close(self):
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

    def run(self, jobs: list[dict]) -> list[dict]:
        """Run every job and return the results in the same order."""
        todo: queue.Queue = queue.Queue()
        for item in enumerate(jobs):
            todo.put(item)
        out: list = [None] * len(jobs)
        errors: list[str] = []

        def work(proc):
            while not errors:
                try:
                    i, job = todo.get_nowait()
                except queue.Empty:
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

        threads = [threading.Thread(target=work, args=(p,), daemon=True) for p in self.procs]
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


def paired_jobs(env: str, candidates: list[dict], opponents: list[dict], seed_list: list[int], **options):
    """Every candidate meets every opponent on the same seeds from both sides."""
    jobs, index = [], []
    for c, spec in enumerate(candidates):
        for opponent in opponents:
            for seed in seed_list:
                for side in (0, 1):
                    jobs.append(job(env, opponent if side else spec, spec if side else opponent, seed, **options))
                    index.append((c, side))
    return jobs, index


def goal_difference(result: dict, side: int) -> float:
    return result["score"][side] - result["score"][1 - side]


def paired_fitness(bridge: Bridge, env: str, candidates: list[dict], opponents: list[dict], seed_list: list[int],
                   score=goal_difference, **options) -> list[float]:
    """Mean score per candidate on common seeds. The default score is goal difference."""
    jobs, index = paired_jobs(env, candidates, opponents, seed_list, **options)
    results = bridge.run(jobs)
    total = np.zeros(len(candidates))
    for (c, side), result in zip(index, results):
        total[c] += score(result, side)
    return (total / (len(jobs) / len(candidates))).tolist()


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
