"""Fit small payoff models on training only. Keep all practice data out of inference."""
import json
import time
import warnings
from pathlib import Path

import numpy as np
from sklearn.exceptions import ConvergenceWarning
from sklearn.neural_network import MLPClassifier
from threadpoolctl import threadpool_limits

ROOT = Path("artifacts/experiment-003")
SEEDS = (17, 41, 73)


def export(model, mu, scale):
    # Fold normalization into the first layer for the existing game predictor.
    w1 = model.coefs_[0] / scale[:, None]
    params = dict(w1=w1.T, b1=model.intercepts_[0] - mu @ w1,
                  w2=model.coefs_[1].T, b2=model.intercepts_[1])
    return {k: np.round(v, 8).tolist() for k, v in params.items()}


def models(x, y):
    order = x[:, -1].argsort()
    groups = order.reshape(40, -1)
    edges = x[groups[:-1, -1], -1]
    assert np.all(edges < x[groups[1:, 0], -1])
    table = dict(cuts=edges.tolist(), values=y[groups].sum(axis=1).tolist())
    mu, scale = x.mean(axis=0), x.std(axis=0)
    z = (x - mu) / scale
    networks, checks = [], []
    for seed in SEEDS:
        model = MLPClassifier(hidden_layer_sizes=(48,), activation="tanh", solver="adam",
                              batch_size=128, learning_rate_init=.005, max_iter=80,
                              n_iter_no_change=81, random_state=seed)
        with warnings.catch_warnings():
            # Run exactly 80 epochs. No validation peeking or convergence stop.
            warnings.filterwarnings("ignore", category=ConvergenceWarning)
            model.fit(z, y)
        assert model.n_iter_ == 80 and model.out_activation_ == "logistic"
        networks.append(export(model, mu, scale))
        checks.append(model.predict_proba(z[:4]).tolist())
    return dict(constant=int(y.reshape(len(y), 5, 25).sum(axis=(0, 1)).argmax()),
                table=table, networks=networks, checks=checks)


def evidence(rows):
    # Every possible response has the same number of openings. Tabulate
    # observed changes, including no change, at each elapsed sighting.
    counts = []
    for item in rows:
        for r, response in enumerate(item["rows"]):
            for i, v in enumerate(response["evidence"]):
                if len(counts) <= i:
                    counts.append({})
                counts[i].setdefault(v, [1] * 5)[r] += 1
    return counts


def main():
    start = time.perf_counter()
    rows = json.loads((ROOT / "train.json").read_bytes())
    assert [e["seed"] for e in rows] == list(range(3510000, 3514000))
    x = np.asarray([e["x"] for e in rows])
    y = np.asarray([[r["y"] for r in e["rows"]] for e in rows])
    assert y.shape == (4000, 5, 25) and x.shape == (4000, 7)
    assert np.isfinite(x).all() and np.isin(y, [0, 1, 2]).all()
    answers = {"evidence": evidence(rows)}
    with threadpool_limits(limits=1):
        for name, threshold in [("received", 1), ("clean", 2)]:
            answers[name] = models(x, y.reshape(len(y), -1) >= threshold)
    payload = json.dumps(answers, separators=(",", ":"), allow_nan=False)
    (ROOT / "candidates.json").write_text(payload + "\n")
    print(f"Six fits in {time.perf_counter() - start:.2f} s")


if __name__ == "__main__":
    main()
