"""Learn pass starts from matched practice and choose from sightings alone."""
import hashlib

import numpy as np

from early import ensemble, inputs, predict
from forecast import read


def observations_only(views):
    views = np.asarray(views, dtype=float)
    if views.ndim != 3 or views.shape[1:] != (3, 6) or not np.isfinite(views).all():
        raise ValueError("Expected only the six observed features at 0, 100 and 200 ms")
    return views


def training(rows, openings):
    runs = (0, 4, 8, 12, 16)
    expected = ((seed, run) for seed in openings for run in runs)
    if len(rows) != len(openings) * len(runs) or any(
            (row["seed"], row["runTicks"]) != pair for row, pair in zip(rows, expected)):
        raise ValueError("Expected all five practiced commitments in order for each training seed")
    views = observations_only([row["x"][:3] for row in rows])
    first = views[:, 0].reshape(len(openings), len(runs), 6)
    if not np.all(first == first[:, :1]):
        raise ValueError("The five responses must start with the same observation")
    labels = np.asarray([row["y"] for row in rows])
    if labels.shape != (len(rows), 11) or not np.isin(labels, [0, 1]).all():
        raise ValueError("Expected eleven binary reception labels per training row")
    legal = labels[:, 2:].astype(int)
    return views, legal - legal[:, :1]


def policy_inputs(views):
    return {
        "current": inputs(views[:, [2, 2]], False),
        "early": inputs(views[:, [0, 2]], True),
        "recent": inputs(views[:, [1, 2]], True),
    }


def fingerprint(model):
    """Hash each fitted tree's numeric prediction parameters in estimator order."""
    digest = hashlib.sha256()
    for estimator in model.estimators_:
        tree = estimator.tree_
        digest.update(tree.node_count.to_bytes(8, "little"))
        for array in (tree.children_left, tree.children_right, tree.feature):
            digest.update(np.asarray(array, dtype="<i8").tobytes())
        for array in (tree.threshold, tree.value):
            digest.update(np.asarray(array, dtype="<f8").tobytes())
    return digest.hexdigest()


def fit():
    views, target = training(read("matched")["train"], range(101000, 105000))
    models = {key: list(ensemble(x, target)) for key, x in policy_inputs(views).items()}
    hashes = {key: {str(m.random_state): fingerprint(m) for m in group}
              for key, group in models.items()}
    return models, hashes


def choose(models, observations):
    views = observations_only(observations)
    x = policy_inputs(views)
    # Reuse the early model with a coasting rival inferred solely from the
    # 200 ms view. Velocities use 6 m/s and positions use 20 m and 8 m.
    now = views[:, 2]
    inferred = now.copy()
    inferred[:, 2:4] -= .2 * 6 * now[:, 4:] / [20, 8]
    x["backcast"] = inputs(np.stack((inferred, now), axis=1), True)
    return {key: (predict(models["early" if key == "backcast" else key], values).argmax(1) + 2).tolist()
            for key, values in x.items()}
