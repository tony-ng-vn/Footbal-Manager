"""Independent Extra Trees diagnostic. Run with scikit-learn 1.8.0 and NumPy."""
from pathlib import Path
import json

import numpy as np
from sklearn.ensemble import ExtraTreesRegressor
from threadpoolctl import threadpool_limits

root = Path("artifacts/stopping")
threadpool_limits(limits=1)


def load(name):
    return json.loads((root / (name + ".json")).read_bytes())


def save(name, data):
    (root / (name + ".json")).write_text(json.dumps(data, separators=(",", ":")) + "\n")


def features(rows, projection):
    x = np.array([r["x"][0] for r in rows], dtype=np.float32)
    if not projection:
        return x
    d, t, speeds = np.asarray(load("pace")).T
    kick = np.interp(3*x[:, 1], d, t).astype(np.float32)
    vx = 6*x[:, 4]
    arrival = kick + np.maximum(0, 20*x[:, 2]+vx*kick) / (np.float32(speeds.mean()) - vx)
    offset = 8*x[:, 3] + arrival*6*x[:, 5]
    return np.column_stack([x, offset])


def measure(y, indices):
    now = y[:, :, 0]
    hit = y[np.arange(len(y)), :, indices]
    return dict(received=int(hit.sum()), gained=int((hit > now).sum()), lost=int((hit < now).sum()),
                delayed=int(np.count_nonzero(indices)))


single, matched = load("data"), load("matched")
assert single["validation"] == matched["validation"]
validation = single["validation"]
yv = np.array([r["y"] for r in validation])[:, None, :]
summary, frozen = [], {}
for projection in (False, True):
    x = features(single["train"], projection)
    xv = features(validation, projection)
    for mode, data, n in [("single", single, 1), ("matched", matched, 5)]:
        y = np.array([r["y"] for r in data["train"]]).reshape(-1, n, 11)
        # Average paired gains over opponents before fitting one opening plan.
        response = (y - y[:, :, :1]).mean(axis=1)
        for seed in [17, 41, 73]:
            model = ExtraTreesRegressor(n_estimators=128, min_samples_leaf=8, random_state=seed, n_jobs=1)
            model.fit(x, response)
            indices = model.predict(xv).argmax(1)
            summary.append(dict(projection=projection, mode=mode, seed=seed, slot110010=int(indices[10]),
                                train=measure(y, model.predict(x).argmax(1)), validation=measure(yv, indices)))
            if projection and mode == "matched":
                frozen["trees" if seed == 41 else f"trees{seed}"] = model
save("trees", summary)
# Only current, opening observations reach predict(). No selection on these groups.
for name in ["validation", "primary", "intermediate", "long", "matched"]:
    first_views = features(load("field/" + name), True)
    save("field/" + name + "-choices",
         {key: model.predict(first_views).argmax(1).tolist() for key, model in frozen.items()})
