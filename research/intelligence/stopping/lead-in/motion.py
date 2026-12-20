"""Choose a pass start using only information available at the opening."""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from early import ensemble, predict
from forecast import features
from sight import fingerprint


def inputs(sights, step=.1):
    """Convert signed sightInput readings at -200, -100 and 0 ms to four sensors."""
    views = np.asarray(sights, dtype=float)
    if views.ndim != 3 or views.shape[1:] != (3, 6) or not np.isfinite(views).all():
        raise ValueError("Expected three six-feature sightings per opening")
    if step not in (0, .05, .1, .2):
        raise ValueError("Expected exact positions or a 5, 10 or 20 cm grid")

    # Quantize both axes in metres before taking differences. Ties go to even.
    positions = views[:, :, 2:4] * [20, 8]
    if step:
        cells_per_metre = 1 / step
        positions = np.rint(positions * cells_per_metre) / cells_per_metre
    early, recent, now = positions.transpose(1, 0, 2)
    measured = now / [20, 8] if step else views[:, 2, 2:4]
    side = np.where(now[:, 1] < 0, -1, 1)

    def encode(velocity):
        # Reflect once using the measured current side, preserving lane crossings.
        x = np.column_stack((views[:, 2, :2], measured, velocity))
        x[:, 3] *= side
        x[:, 5] *= side
        return np.column_stack((x, features(x)[:, 0, 6]))

    return {
        "position": encode(np.zeros_like(now)),
        "early": encode((now - early) / .2 / 6),
        "recent": encode((now - recent) / .1 / 6),
        "velocity": encode(views[:, 2, 4:]),
    }


def fit(sights, labels, step=.1):
    """Give each opening one vote over its five practiced defender responses."""
    x = inputs(sights, step)
    y = np.asarray(labels, dtype=float)
    if y.shape != (len(sights), 5, 11) or not np.isin(y, [0, 1]).all():
        raise ValueError("Expected five sets of eleven binary reception labels per opening")
    target = (y - y[:, :, :1]).mean(axis=1)
    models = {key: list(ensemble(values, target)) for key, values in x.items()}
    hashes = {key: {str(m.random_state): fingerprint(m) for m in group}
              for key, group in models.items()}
    return models, hashes


def choose(models, sights, step=.1):
    """Return the earliest maximizing slot, from immediate to one second."""
    return {key: predict(models[key], values).argmax(1).tolist()
            for key, values in inputs(sights, step).items()}
