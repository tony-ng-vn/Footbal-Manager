"""Generate the practice plays and measure speed errors on separate development plays."""
import json
import subprocess
from pathlib import Path
from time import perf_counter

import numpy as np

from motion import inputs
from early_transfer import sha
from forecast import ROOT
from protocol import digest, exclusive, save
from run import worker

HERE = Path(__file__).resolve().parent
OUTPUT = ROOT / "lead-in"
SIMULATION = ("opening.ts", "panels.ts", "trials.ts", "../comparison.ts", "../results/policy.json",
              "../../../../src/pass-forecast.ts")


def source(local=False):
    # The physical inputs are portable. The local cache also checks Node, platform and CPU family.
    name = "simulationFingerprint" if local else "physicsFingerprint"
    runner = subprocess.check_output(["node", "--input-type=module", "-e",
        f"import {{ {name} }} from './simulation-engine/batch.ts'; console.log({name}())"],
        text=True, timeout=15).strip()
    return digest([runner, {p: sha(HERE / p) for p in SIMULATION}])


def simulate(phase, first, n, deadline, **extra):
    return worker("node", HERE / "trials.ts", OUTPUT, deadline=deadline, phase=phase,
                  first=first, n=n, **extra)


def cached(folder, signature, first, n, deadline):
    # These openings have a different release state from the original timing data.
    path = folder / f"{first}-{n}.json"
    key = [signature, first, n]
    try:
        block = json.loads(path.read_bytes())
        rows = block["rows"]
        if len(rows) == n and block["hash"] == digest([key, rows]):
            return rows, n
    except (FileNotFoundError, KeyError, ValueError, TypeError):
        pass
    rows = simulate("practice", first, n, deadline)
    if len(rows) != n:
        raise ValueError("Incomplete practice block")
    save(path, dict(hash=digest([key, rows]), rows=rows))
    return rows, 0


def training(deadline):
    folder = OUTPUT / "practice"
    folder.mkdir(parents=True, exist_ok=True)
    signature = source(local=True)
    rows, reused = [], 0
    start = perf_counter()
    for first in range(74010000, 74014000, 500):
        batch, hits = cached(folder, signature, first, 500, deadline)
        rows.extend(batch)
        reused += hits
    if source(local=True) != signature:
        raise ValueError("Simulation changed during practice")
    print(f"Practice took {perf_counter() - start:.2f}s. Reused {reused} of {len(rows)} openings.", flush=True)
    return rows


def errors(sights, step):
    x = inputs(sights, step)
    summary = {}
    for key in ("position", "early", "recent"):
        error = np.linalg.norm(6 * (x[key][:, 4:6] - x["velocity"][:, 4:6]), axis=1)
        summary[key] = {name: round(float(value), 9) for name, value in
                        (("mean", error.mean()), ("p95", np.quantile(error, .95)), ("max", error.max()))}
    return summary


def development(deadline):
    result = {}
    for name in ("coasting", "braking"):
        views = simulate("views", 74020000, 800, deadline, brake=name == "braking")
        if len(views) != 800:
            raise ValueError("Incomplete sensor checks")
        result[name] = {str(cm): errors(views, cm / 100) for cm in (0, 5, 10, 20)}
    if any(result["coasting"]["0"][key]["max"] for key in ("early", "recent")):
        raise ValueError("Exact sightings failed to recover coasting velocity")
    return result


if __name__ == "__main__":
    with exclusive(OUTPUT / ".lock"):
        deadline = perf_counter() + 1800
        print("Practice hash", digest(training(deadline)))
        result = development(deadline)
        save(OUTPUT / "sensors.json", result)
        for name, groups in result.items():
            for cm, data in groups.items():
                print(name, cm, "cm. Mean error in m/s", {k: v["mean"] for k, v in data.items()})
