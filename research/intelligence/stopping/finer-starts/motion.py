"""Choose a single physical approach tick from the opening sighting."""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from early import ensemble, predict
from forecast import features
from sight import fingerprint


def inputs(sights):
    x = np.asarray(sights, dtype=float)
    if x.ndim != 2 or x.shape[1] != 6 or not np.isfinite(x).all():
        raise ValueError("Expected one reflected six-feature sighting per opening")
    return np.column_stack((x, features(x)[:, 0, 6]))


def fit(sights, labels):
    x = inputs(sights)
    y = np.asarray(labels, dtype=float)
    if y.shape != (len(x), 5, 21) or not np.isin(y, [0, 1]).all():
        raise ValueError("Expected five sets of 21 binary reception labels per opening")
    gains = (y - y[:, :, :1]).mean(axis=1)
    models = {"fine": list(ensemble(x, gains)), "coarse": list(ensemble(x, gains[:, ::2]))}
    hashes = {key: {str(m.random_state): fingerprint(m) for m in group}
              for key, group in models.items()}
    return models, hashes


def choose(models, sights):
    x = inputs(sights)
    scores = predict(models["fine"], x)
    # Restrict the very same predictions to even ticks. Argmax keeps the first tie.
    fine = scores.argmax(axis=1)
    masked = 2 * scores[:, ::2].argmax(axis=1)
    coarse = 2 * predict(models["coarse"], x).argmax(axis=1)
    return dict(fine=fine.tolist(), masked=masked.tolist(), coarse=coarse.tolist())
