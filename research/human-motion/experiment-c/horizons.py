"""Paired MJPC lookahead and terminal balance studies."""
import argparse
import json
import resource
from pathlib import Path
from time import perf_counter

from run import OUT, HELD, WINDOWS, body, cmu, trial

HORIZONS = (120, 200, 320, 480)
FRESH = [(sign * mag, at, grip) for mag, at, grip in
         [(16, .154, .85), (20, .296, .55)] for sign in (1, -1)]
DEST = OUT / "horizons"
WEIGHTS = (0, .1, 1, 10)
BALANCE_FRESH = [(sign * mag, at, grip) for mag, at, grip in
                 [(18, .124, .85), (14, .262, .45)] for sign in (1, -1)]


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--balance", action="store_true")
    balance = parser.parse_args().balance
    dest = OUT / "balance" if balance else DEST
    dest.mkdir(exist_ok=True, parents=True)
    source = Path(__file__).with_name("mpc")
    if balance:
        source = source / "horizons"
    previous = json.loads((source/"metrics.json").read_text())
    baseline = {r["id"].removesuffix("/mpc10"): r for r in previous["rows"]
                if r["mode"] == "mpc10" and r.get("horizon_ms", 120) == 120}
    familiar = HELD + FRESH if balance else HELD
    fresh = BALANCE_FRESH if balance else FRESH
    settings = WEIGHTS if balance else HORIZONS
    model = body.make_model()
    rows, repeats = [], []
    start = perf_counter()
    for clip in WINDOWS:
        ref = cmu(model, clip)
        for side in (-1, 1):
            clean = {}
            for index, case in enumerate([(0, 0, .85), *familiar, *fresh]):
                group = "clean" if index == 0 else "familiar" if index <= len(familiar) else "fresh"
                key = f"{clip}/{side}/{index}"
                for setting in settings:
                    params = dict(horizon_ms=120, balance_weight=setting) if balance else dict(horizon_ms=setting)
                    row, frames = trial(ref, "mpc10", side, *case, record=True, **params)
                    if setting == settings[0] and group != "fresh":
                        old = baseline[key]
                        for field, value in row.items():
                            if field not in ("plan_ms", "policy_us") and value != old[field]:
                                raise RuntimeError(f"Baseline changed at {key} {field}")
                    if index == 0:
                        clean[setting] = frames
                    elif case[2] == .85:
                        pre = [i for i, f in enumerate(frames) if f["t"] < .4+case[1]-1e-8]
                        assert all(clean[setting][i] == frames[i] for i in pre)
                    if setting == settings[0]:
                        requested = [f["requested"]["ankle"] for f in frames]
                    assert requested == [f["requested"]["ankle"] for f in frames]
                    if side == -1 and index == len(familiar)+1:
                        again = trial(ref, "mpc10", side, *case, record=True, **params)[1]
                        assert again == frames
                        repeats.append(f"{key}/{setting}")
                    rows.append(dict(id=key, group=group, **params, **row))
                    name = f"{clip}_{side}_{index}_{setting}.json"
                    (dest/name).write_text(json.dumps(frames, separators=(",", ":"), allow_nan=False))
            print(clip, side, len(rows), "rows", flush=True)
    stats = dict(rows=rows, replay_equal=repeats, elapsed_s=perf_counter()-start,
                 simulated_s=5.4*(len(rows)+len(repeats)),
                 peak_rss_KiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
    (dest/"metrics.json").write_text(json.dumps(stats, indent=2, allow_nan=False)+"\n")


if __name__ == "__main__":
    main()
