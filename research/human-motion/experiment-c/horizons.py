"""Paired studies of MJPC lookahead, balance, correction duration and recovery."""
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


WINDOW_MS = (500, 1000, 2000, 5000)
WINDOW_FRESH = [(sign * mag, at, grip) for mag, at, grip in
                [(19, .184, .85), (12, .328, .65)] for sign in (1, -1)]


SEARCH_FRESH = [(sign * mag, at, grip) for mag, at, grip in
                [(21, .152, .75), (13, .226, .50)] for sign in (1, -1)]


def main():
    parser = argparse.ArgumentParser()
    selector = parser.add_mutually_exclusive_group()
    selector.add_argument("--balance", action="store_true")
    selector.add_argument("--windows", action="store_true")
    selector.add_argument("--search", action="store_true")
    args = parser.parse_args()
    extended = args.windows or args.search
    source = Path(__file__).with_name("mpc")
    if args.search:
        dest, source = OUT/"search", source/"balance"
        familiar, fresh = HELD + FRESH + BALANCE_FRESH + WINDOW_FRESH, SEARCH_FRESH
        settings = {i: dict(horizon_ms=120, balance_weight=0, window_ms=500, foot_search=i)
                    for i in (0, 1)}
    elif args.windows:
        dest, source = OUT/"windows", source/"balance"
        familiar, fresh = HELD + FRESH + BALANCE_FRESH, WINDOW_FRESH
        settings = {ms: dict(horizon_ms=120, balance_weight=0, window_ms=ms)
                    for ms in WINDOW_MS}
    elif args.balance:
        dest, source = OUT/"balance", source/"horizons"
        familiar, fresh = HELD + FRESH, BALANCE_FRESH
        settings = {w: dict(horizon_ms=120, balance_weight=w) for w in WEIGHTS}
    else:
        dest = DEST
        familiar, fresh = HELD, FRESH
        settings = {ms: dict(horizon_ms=ms) for ms in HORIZONS}
    dest.mkdir(exist_ok=True, parents=True)
    previous = json.loads((source/"metrics.json").read_text())
    baseline = {r["id"].removesuffix("/mpc10"): r for r in previous["rows"]
                if r["mode"] == "mpc10" and r.get("horizon_ms", 120) == 120
                and r.get("balance_weight", 0) == 0}
    first = next(iter(settings))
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
                for setting, params in settings.items():
                    row, frames = trial(ref, "mpc10", side, *case, record=True, follow_up=extended, **params)
                    if setting == first and key in baseline:
                        old = baseline[key]
                        for field, value in row.items():
                            if field in old and field not in ("plan_ms", "policy_us") and value != old[field]:
                                raise RuntimeError(f"Baseline changed at {key} {field}")
                    if index == 0:
                        clean[setting] = frames
                    elif case[2] == .85:
                        pre = [i for i, f in enumerate(frames) if f["t"] < .4+case[1]-1e-8]
                        assert all(clean[setting][i] == frames[i] for i in pre)
                    if setting == first:
                        requested = [f["requested"]["ankle"] for f in frames]
                    assert requested == [f["requested"]["ankle"] for f in frames]
                    if side == -1 and index == len(familiar)+1:
                        again = trial(ref, "mpc10", side, *case, record=True, follow_up=extended, **params)[1]
                        assert again == frames
                        repeats.append(f"{key}/{setting}")
                    if extended:
                        assert len(row["plan_ms"]) == params["window_ms"]//20
                    rows.append(dict(id=key, group=group, **params, **row))
                    name = f"{clip}_{side}_{index}_{setting}.json"
                    (dest/name).write_text(json.dumps(frames, separators=(",", ":"), allow_nan=False))
            print(clip, side, len(rows), "rows", flush=True)
    stats = dict(rows=rows, replay_equal=repeats, elapsed_s=perf_counter()-start,
                 simulated_s=(8.4 if extended else 5.4)*(len(rows)+len(repeats)),
                 peak_rss_KiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
    (dest/"metrics.json").write_text(json.dumps(stats, indent=2, allow_nan=False)+"\n")


if __name__ == "__main__":
    main()
