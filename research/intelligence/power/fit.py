"""Learn the change in completed passes from changing boot speed at commitment."""
import argparse
import hashlib
import json
from pathlib import Path

import numpy as np
from sklearn.ensemble import ExtraTreesRegressor, HistGradientBoostingRegressor
from threadpoolctl import threadpool_limits

threadpool_limits(limits=1)
ROOT = Path("artifacts/power")
LAB = Path(__file__).parent
PACE = np.array(json.loads((LAB.parent/"stopping/results/policy.json").read_bytes())["pace"])
SPEEDS = np.array([9, 7.5, 10.5])


def load(first, count, practice=False):
    rows = []
    for start in range(first, first+count, 1000 if practice else 2000):
        data = json.loads((ROOT/f"{start}.json").read_bytes())
        assert np.array_equal(data["speeds"], SPEEDS)
        rows.extend(data["rows"])
    ids = np.repeat(np.arange(first, first+count), 5 if practice else 1)
    assert np.array_equal(ids, [r["seed"] for r in rows])
    # Build the observation tensor separately from the physical outcomes.
    view = np.array([r["opening"] + r["view"] + [r["delay"]] for r in rows])
    return view, np.array([r["results"] for r in rows])


def design(view, projected):
    # First column is the comparison swing. Train on the two other swings.
    x = np.repeat(view, len(SPEEDS)-1, axis=0)
    swing = np.tile(SPEEDS[1:], len(view))
    if not projected:
        return np.column_stack((x, swing))
    length, d, along, across, vx, vy = (x[:, 6:12] * [20, 3, 20, 8, 6, 6]).T
    distance, time, speeds = PACE.T
    run = np.interp(d, distance, time)
    # Approximate a crossing by letting #3 coast. Central, still-ball impacts
    # scale with foot speed. This calculation never sees the actual kick.
    speed = speeds.mean()*swing/SPEEDS[0]
    depth = along*(1-.4/np.hypot(along, across)) + vx*run
    projected = across + vy*(run + depth/(speed-vx))
    normal = across + vy*(run + depth/(speeds.mean()-vx))
    return np.column_stack((x, swing, projected, normal, abs(projected), abs(normal), length/speed))


def fit(name, x, y):
    gains = y[:, 1:, 0] - y[:, :1, 0]
    if name == "forest":
        model = ExtraTreesRegressor(n_estimators=128, min_samples_leaf=8, random_state=17, n_jobs=1)
        model.fit(x, gains)
        return model.predict
    projected = name == "crossing"
    model = HistGradientBoostingRegressor(max_iter=100, max_leaf_nodes=15, min_samples_leaf=40,
        l2_regularization=3, early_stopping=False, random_state=17)
    model.fit(design(x, projected), gains.ravel())
    return lambda batch: model.predict(design(batch, projected)).reshape(len(batch), -1)


def choices(predictions):
    # If none of the alternatives looks better, keep the normal pass.
    return np.column_stack((np.zeros(len(predictions)), predictions)).argmax(1)


def compare(a, b):
    d = a-b
    radius = 1.96*d.std(ddof=1)/np.sqrt(len(d))
    return dict(saved=int((d > 0).sum()), lost=int((d < 0).sum()), delta=d.mean().item(),
                ci95=[float(d.mean()-radius), float(d.mean()+radius)])


def score(y, selection):
    chosen = y[np.arange(len(y)), selection]
    return dict(zip(("received", "clean", "defender", "retained", "loose"), chosen.sum(0).tolist()),
                vsNormal=compare(chosen[:, 0], y[:, 0, 0]),
                counts=np.bincount(selection, minlength=len(SPEEDS)).tolist())


def fixed(y):
    return [score(y, np.full(len(y), i)) for i in range(len(SPEEDS))]


def train():
    x, y = load(101000, 4000, True)
    xv, yv = load(110000, 800)
    constants = fixed(yv)
    def rank(row):
        return row["received"], -row["vsNormal"]["lost"]
    best = max(range(len(SPEEDS)), key=lambda i:rank(constants[i]))
    scores = {"fixed":constants[best]}
    for name in ("observations", "crossing", "forest"):
        pred = fit(name, x, y)(xv)
        select = choices(pred)
        scores[name] = dict(**score(yv, select), slot110010=int(select[10]))
    winner = max(scores, key=lambda name:rank(scores[name]))
    report = dict(speeds=SPEEDS.tolist(), fixed=constants, bestFixed=best, scores=scores, winner=winner,
                  trainRecoverable=int(((y[:, 0, 0]==0) & y[:, :, 0].any(1)).sum()),
                  fitSHA256=hashlib.sha256(Path(__file__).read_bytes()).hexdigest())
    (ROOT/"selection.json").write_text(json.dumps(report, indent=2)+"\n")
    print("Validation", [(key,r["received"],r.get("slot110010")) for key,r in scores.items()],winner)


def test():
    locked = json.loads((LAB/"results/selection.json").read_bytes())
    assert locked["fitSHA256"] == hashlib.sha256(Path(__file__).read_bytes()).hexdigest()
    name, best = locked["winner"], locked["bestFixed"]
    predict = fit(name, *load(101000, 4000, True)) if name != "fixed" else None
    def select(x):
        return choices(predict(x)) if predict else np.full(len(x),best)
    xv, yv = load(110000, 800)
    assert score(yv, select(xv))["counts"] == locked["scores"][name]["counts"]
    for group, start, count in [("primary",260000,8000), ("unseen",270000,2000), ("long",280000,2000)]:
        x, y = load(start,count)
        picked = select(x)
        hit = y[np.arange(len(y)), picked, 0]
        report = dict(first=start, n=count, fixed=fixed(y), selected=score(y,picked),
                      vsBestFixed=compare(hit,y[:,best,0]),
                      recoverable=int(((y[:,0,0]==0) & y[:,:,0].any(1)).sum()))
        (ROOT/f"{group}.json").write_text(json.dumps(report, indent=2)+"\n")
        print(group,report["fixed"][0]["received"],report["selected"]["received"],report["selected"]["vsNormal"])


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--test", action="store_true")
    test() if parser.parse_args().test else train()
