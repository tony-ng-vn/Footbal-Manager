"""Paired MJPC lookahead study, including new pushes unseen in the scale study."""
import json
import resource
from pathlib import Path
from time import perf_counter

from run import OUT, HELD, WINDOWS, body, cmu, trial

HORIZONS = (120, 200, 320, 480)
FRESH = [(sign * mag, at, grip) for mag, at, grip in
         [(16, .154, .85), (20, .296, .55)] for sign in (1, -1)]
DEST = OUT / "horizons"


def main():
    DEST.mkdir(exist_ok=True, parents=True)
    previous = json.loads(Path(__file__).with_name("mpc").joinpath("metrics.json").read_text())
    baseline = {r["id"]: r for r in previous["rows"] if r["mode"] == "mpc10"}
    model = body.make_model()
    rows, repeats = [], []
    start = perf_counter()
    for clip in WINDOWS:
        ref = cmu(model, clip)
        for side in (-1, 1):
            clean = {}
            for index, case in enumerate([(0, 0, .85), *HELD, *FRESH]):
                group = "clean" if index == 0 else "familiar" if index <= len(HELD) else "fresh"
                key = f"{clip}/{side}/{index}"
                for ms in HORIZONS:
                    row, frames = trial(ref, "mpc10", side, *case, record=True, horizon_ms=ms)
                    if ms == 120 and group != "fresh":
                        old = baseline[key+"/mpc10"]
                        for field, value in row.items():
                            if field not in ("plan_ms", "policy_us") and value != old[field]:
                                raise RuntimeError(f"Baseline changed at {key} {field}")
                    if index == 0:
                        clean[ms] = frames
                    elif case[2] == .85:
                        pre = [i for i, f in enumerate(frames) if f["t"] < .4+case[1]-1e-8]
                        assert all(clean[ms][i] == frames[i] for i in pre)
                    if ms == 120:
                        requested = [f["requested"]["ankle"] for f in frames]
                    assert requested == [f["requested"]["ankle"] for f in frames]
                    if side == -1 and index == len(HELD)+1:
                        again = trial(ref, "mpc10", side, *case, record=True, horizon_ms=ms)[1]
                        assert again == frames
                        repeats.append(f"{key}/{ms}")
                    rows.append(dict(id=key, group=group, horizon_ms=ms, **row))
                    name = f"{clip}_{side}_{index}_{ms}.json"
                    (DEST/name).write_text(json.dumps(frames, separators=(",", ":"), allow_nan=False))
            print(clip, side, len(rows), "rows", flush=True)
    stats = dict(rows=rows, replay_equal=repeats, elapsed_s=perf_counter()-start,
                 simulated_s=5.4*(len(rows)+len(repeats)),
                 peak_rss_KiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
    (DEST/"metrics.json").write_text(json.dumps(stats, indent=2, allow_nan=False)+"\n")


if __name__ == "__main__":
    main()
