"""Evolution strategies with common random numbers. Needs only numpy.

`fitness(candidates, generation)` scores a list of parameter vectors and
must use the same match seeds for every candidate in that call, so that
differences come from the parameters and not from the openings. Candidate 0
is always the current centre.

Run state is saved after every generation. Calling `evolve` again with the
same `out` continues from the last finished generation.
"""
from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Callable, Sequence

import numpy as np


def centered_ranks(f: np.ndarray) -> np.ndarray:
    ranks = np.empty(len(f))
    ranks[np.argsort(f, kind="stable")] = np.arange(len(f))
    return ranks / (len(f) - 1) - .5 if len(f) > 1 else np.zeros(1)


def evolve(fitness: Callable[[list[np.ndarray], int], Sequence[float]], x0, *, out: str | Path, generations: int,
           sigma: float = .1, population: int = 16, lr: float = 1., method: str = "es", elite: float = .25,
           scale=None, bounds=None, sigma_decay: float = 1., seed: int = 0, log=print) -> dict:
    """Maximize `fitness`.

    method "es": antithetic OpenAI-style ES with centred ranks. The step is
    lr * sigma * mean over pairs of (u+ - u-) * eps.
    method "cem": move the centre to the mean of the best `elite` fraction.
    The spread stays fixed apart from `sigma_decay`, because refitting it to
    a handful of elites collapses the search early. `lr` is unused.
    `scale` multiplies sigma per dimension. `bounds` is (low, high) arrays.
    """
    if method not in ("es", "cem"):
        raise ValueError("method must be es or cem")
    if population < 2 or population % 2:
        raise ValueError("population must be an even number of at least 2")
    out = Path(out)
    out.mkdir(parents=True, exist_ok=True)
    state_file, log_file = out / "state.json", out / "training.jsonl"
    x = np.asarray(x0, dtype=float).copy()
    spread = np.ones_like(x) if scale is None else np.asarray(scale, dtype=float).copy()
    rng = np.random.default_rng(seed)
    generation, evaluations, best = 0, 0, None
    if state_file.exists():
        state = json.loads(state_file.read_text())
        if state["method"] != method or len(state["x"]) != len(x):
            raise ValueError(f"{state_file} belongs to a different run")
        x, spread, sigma = np.array(state["x"]), np.array(state["spread"]), state["sigma"]
        generation, evaluations, best = state["generation"], state["evaluations"], state["best"]
        rng.bit_generator.state = state["rng"]
        log(f"resuming {out} at generation {generation}")
    if log_file.exists():
        # A run stopped between writing a generation's row and saving its state
        # repeats that generation on resume. Keep only rows the state covers.
        rows = [line for line in log_file.read_text().splitlines() if line and json.loads(line)["generation"] < generation]
        log_file.write_text("".join(line + "\n" for line in rows))

    def clip(v):
        return v if bounds is None else np.clip(v, bounds[0], bounds[1])

    while generation < generations:
        started = time.monotonic()
        if method == "es":
            eps = rng.standard_normal((population // 2, len(x)))
            candidates = [x] + [clip(x + s * sigma * spread * e) for e in eps for s in (1, -1)]
        else:
            eps = rng.standard_normal((population, len(x)))
            candidates = [x] + [clip(x + sigma * spread * e) for e in eps]
        scores = np.asarray(fitness([c.copy() for c in candidates], generation), dtype=float)
        if scores.shape != (len(candidates),) or not np.isfinite(scores).all():
            raise ArithmeticError("fitness must return one finite score per candidate")
        centre, rest = scores[0], scores[1:]
        if best is None or centre > best["fitness"]:
            best = {"generation": generation, "fitness": float(centre), "x": x.tolist()}
        row = {"generation": generation, "centre": float(centre), "mean": float(rest.mean()), "max": float(rest.max()),
               "sigma": float(sigma), "x": x.tolist(), "evaluations": evaluations + len(candidates)}
        if method == "es":
            u = centered_ranks(rest).reshape(-1, 2)
            step = ((u[:, 0] - u[:, 1])[:, None] * eps).mean(0)
            x = clip(x + lr * sigma * spread * step)
        else:
            keep = np.argsort(-rest, kind="stable")[:max(2, round(elite * population))]
            chosen = np.stack([candidates[1 + i] for i in keep])
            x = clip(chosen.mean(0))
        sigma *= sigma_decay
        generation += 1
        evaluations += len(candidates)
        row["seconds"] = round(time.monotonic() - started, 2)
        with log_file.open("a") as f:
            f.write(json.dumps(row) + "\n")
        partial = state_file.with_suffix(".tmp")
        partial.write_text(json.dumps({"method": method, "x": x.tolist(), "spread": spread.tolist(), "sigma": sigma,
                                       "generation": generation, "evaluations": evaluations, "best": best,
                                       "rng": rng.bit_generator.state}))
        partial.replace(state_file)
        log(f"gen {generation}/{generations} centre {centre:+.3f} mean {rest.mean():+.3f} max {rest.max():+.3f} "
            f"sigma {sigma:.4f} {row['seconds']} s")
    return {"x": x, "generation": generation, "evaluations": evaluations, "best": best,
            "history": [json.loads(line) for line in log_file.read_text().splitlines()] if log_file.exists() else []}
