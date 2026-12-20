"""Calibrate the change in controlled reception. Run with scikit-learn 1.8.0."""
import argparse
import json

import numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor
from threadpoolctl import threadpool_limits
from forecast import ROOT, SEEDS, features, read, training_data, intermediate

threadpool_limits(limits=1)


def decision_inputs(x, forecast, spread):
    # One row per (delay, possible response). Include predicted separation
    # both now and at the proposed delay. Zero always denotes the current
    # reference action, never a hardcoded outcome or a reward for acting fast.
    start = np.broadcast_to(forecast[:, :1], forecast.shape)
    repeat = lambda column: np.broadcast_to(column, forecast.shape)
    columns = [forecast, np.abs(forecast)]
    columns.extend(repeat(x[..., j, None]) for j in (0, 1, 2, 3, 4, 6, 9))
    columns.extend([start, abs(start), forecast-start, abs(forecast)-abs(start),
                    repeat(x[:, :1, 0:1]), spread])
    return np.stack(columns, axis=-1)[:, 1:].reshape(-1, len(columns))


def observed_changes(rows):
    v = np.array([r["x"] for r in rows])[..., 4:]
    speed = np.hypot(v[..., 0], v[..., 1])
    change = np.cumsum(np.abs(np.diff(speed, axis=1)), axis=1)
    return np.column_stack((np.zeros(len(v)), change))


def evidence(train, wide):
    # Estimate which response patterns are still plausible, using changes
    # in observed speed so far. Weight all paired continuations equally at
    # the start and smooth the empirical counts with one observation each.
    observed = observed_changes(train).reshape(-1, 5, 11)
    if wide:
        speeds = np.array([row["speeds"] for row in intermediate()])
        changes = np.cumsum(np.abs(np.diff(speeds, axis=2)), axis=2)
        combined = np.zeros((len(observed), 9, 11))
        combined[:, ::2] = observed
        combined[:, 1::2, 1:] = changes
        observed = combined
    tables = []
    for col in observed.transpose(2, 0, 1):
        cuts = np.unique(np.quantile(col, np.arange(1, 16) / 16))
        bins = np.searchsorted(cuts, col)
        count = np.stack([np.bincount(b, minlength=len(cuts)+1) for b in bins.T], axis=1) + 1
        tables.append((cuts, count/count.sum(1, keepdims=True)))
    return tables


def stops(deltas, changes, tables):
    first = np.full(len(deltas), 10)
    for i, (cuts, weights) in enumerate(tables):
        belief = weights[np.searchsorted(cuts, changes[:, i])]
        expected = np.einsum("nk,ntk->nt", belief, deltas[:, i:])
        first = np.where((expected.argmax(1) == 0) & (first > i), i, first)
    return first


def parameters(model):
    # Version-specific conversion is confined to this exporter. At runtime
    # TypeScript needs only numeric split tests and leaf contributions.
    trees = []
    for (tree,) in model._predictors:
        nodes = []
        for node in tree.nodes:
            assert not node["is_categorical"]
            nodes.append([float(node["value"])] if node["is_leaf"] else
                         [int(node["feature_idx"]), float(node["num_threshold"]),
                          int(node["left"]), int(node["right"])])
        trees.append(nodes)
    return dict(base=float(model._baseline_prediction.item()), trees=trees)


def forecasts(folder, prefix):
    a = np.stack([np.load(folder / f"{prefix}-{seed}.npy") for seed in SEEDS])
    return a.mean(0), a.std(0)


def fit(crossfit, wide):
    folder = ROOT / "wide" if wide else ROOT
    x, _, y = training_data(wide)
    rows = read("matched")
    for i, row in enumerate(rows["train"]):
        assert row["seed"] == 101000 + i//5 and row["runTicks"] == (i % 5)*4
        assert y[i//5, :, (i % 5)*(2 if wide else 1)].tolist() == row["y"]
    tables = evidence(rows["train"], wide)
    design = decision_inputs(x, *forecasts(folder, "oof" if crossfit else "d-train"))
    model = HistGradientBoostingRegressor(max_iter=100, max_leaf_nodes=15, min_samples_leaf=40,
        l2_regularization=3, early_stopping=False, random_state=17)
    model.fit(design, (y[:, 1:]-y[:, :1]).ravel())
    policy = dict(**parameters(model), pace=read("pace"), nets=[json.loads((folder/f"net-{s}.json").read_bytes()) for s in SEEDS],
                  evidence=[[cuts.tolist(), w.tolist()] for cuts, w in tables])
    suffix = "-crossfit" if crossfit else ""
    (folder / f"policy{suffix}.json").write_text(json.dumps(policy, separators=(",", ":"), allow_nan=False) + "\n")
    # Check the exported decisions against the original validation data.
    val = rows["validation"]
    xv = features(np.array([r["x"][0] for r in val]))
    z = model.predict(decision_inputs(xv, *forecasts(folder, "d-val"))).reshape(len(val), 10, -1)
    values = np.concatenate((np.zeros_like(z[:, :1]), z), axis=1)
    idx = stops(values, observed_changes(val), tables)
    received = sum(r["y"][i] for r, i in zip(val, idx))
    print("Validation", received, "waited", int((idx > 0).sum()), "110010", idx[10])
    info = dict(stops=idx.tolist(), plans=values.mean(2).argmax(1).tolist(), received=received)
    (folder / f"decisions{suffix}.json").write_text(json.dumps(info, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--crossfit", action="store_true")
    parser.add_argument("--wide", action="store_true")
    args = parser.parse_args()
    fit(args.crossfit, args.wide)
