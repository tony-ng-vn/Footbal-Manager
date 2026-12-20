"""Check every recorded training step using double-precision NumPy and forward search."""
import argparse
import hashlib
import json
import os
from pathlib import Path

os.environ["OPENBLAS_NUM_THREADS"] = "1"
import numpy as np

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--reference", type=Path, help="Require the same counters and checkpoint history")
args = parser.parse_args()
reference = json.loads(args.reference.read_bytes()) if args.reference else None
TOLERANCE = 1e-6
root = Path("artifacts/stopping")
folder = root / "repeated-17"


def load(name):
    return json.loads((folder / (name + ".json")).read_bytes())


def arrays(rows):
    x = np.array([r["x"] for r in rows])
    t = np.broadcast_to(np.arange(10, -1, -1) / 10, x.shape[:2])
    return np.concatenate((x, t[..., None]), axis=2), np.array([r["y"] for r in rows])


def flat(w):
    return np.concatenate([np.ravel(w[k]) for k in ("w1", "b1", "w2", "b2")])


def forward(x, w):
    h = np.tanh(x @ np.transpose(w["w1"]) + w["b1"])
    return h, h @ np.transpose(w["w2"]) + w["b2"]


def first(go):
    return np.argmax(np.column_stack((go, np.ones(len(go), bool))), axis=1)


def hits(y, index):
    return np.column_stack((y, np.zeros(len(y), int)))[np.arange(len(y)), index]


def decisions(x, w):
    z = forward(x, w)[1]
    return z[..., 0] >= z[..., 1]


def opportunities(y):
    return (y[:, 0] == 0) & y.any(1)


def score(y, stop):
    result = hits(y, stop)
    return dict(received=int(result.sum()), delayed=int((stop > 0).sum()),
                rescued=int((result > y[:, 0]).sum()), lost=int((result < y[:, 0]).sum()))


payload = (root / "data.json").read_bytes()
assert hashlib.sha256(payload).hexdigest() == load("metrics")["config"]["dataSHA256"]
data = json.loads(payload)
xt, yt = arrays(data["train"])
xv, yv = arrays(data["validation"])
trace = load("steps")
snapshots = trace["snapshots"]
weights = snapshots[0]["weights"]
m = v = np.zeros_like(flat(weights))
positive = np.zeros(len(xt), int)
step = 0
errors = {}
history = []


def check(key, a, b):
    difference = float(np.max(np.abs(np.asarray(a) - b)))
    assert difference < TOLERANCE, (key, step, difference)
    errors[key] = max(errors.get(key, 0), difference)


for epoch, snapshot in enumerate(snapshots):
    assert weights == snapshot["weights"]
    stop = first(decisions(xv, weights))
    assert stop.tolist() == snapshot["stops"]
    assert "".join(map(str, hits(yv, stop))) == snapshot["hits"]
    history.append(dict(epoch=epoch, **score(yv, stop)))
    if epoch == len(snapshots) - 1:
        break
    updates = load(f"updates-{epoch+1}")
    assert updates["id"] == trace["id"]
    assert sorted(i for batch in updates["batches"] for i in batch["indices"]) == list(range(len(xt)))
    # Independent calculation. Find the first later Go at each slot, with zero on expiry.
    go = decisions(xt, weights)
    wait = np.zeros_like(yt)
    for i in range(yt.shape[1] - 1):
        wait[:, i] = hits(yt, i + 1 + first(go[:, i+1:]))
    positive += wait[:, 0] > yt[:, 0]
    labels = np.stack((yt, wait), axis=-1)
    for batch in updates["batches"]:
        step += 1
        assert batch["step"] == step
        ids = batch["indices"]
        x = xt[ids].reshape(-1, 7)
        h, z = forward(x, weights)
        y = labels[ids].reshape(-1, 2)
        check("loss", np.mean(np.logaddexp(0, z) - z*y), batch["loss"])
        dz = (1/(1+np.exp(-z)) - y) / z.size
        dh = (dz @ weights["w2"]) * (1-h*h)
        g = flat(dict(w1=dh.T@x, b1=dh.sum(0), w2=dz.T@h, b2=dz.sum(0)))
        check("gradient", g, batch["gradient"])
        m1, v1 = .9*m + .1*g, .999*v + .001*g*g
        check("firstMoment", m1, batch["m"])
        check("secondMoment", v1, batch["v"])
        update = updates["lr"] * (m1 / (1-.9**step)) / (np.sqrt(v1 / (1-.999**step))+1e-8)
        check("weights", flat(weights) - update, flat(batch["weights"]))
        weights, m, v = batch["weights"], np.array(batch["m"]), np.array(batch["v"])
        assert "".join(map(str, hits(yv, first(decisions(xv, weights))))) == batch["hits"]

multi = opportunities(yt) & (yt[:, 1] == 0)
report = dict(batches=step, parameters=step*len(m), validationOutcomes=step*len(xv), errors=errors,
              rescuable=int(opportunities(yt).sum()), firstWaitRescues=int((yt[:, 1] > yt[:, 0]).sum()),
              firstWaitCosts=int((yt[:, 1] < yt[:, 0]).sum()), needMultiple=int(multi.sum()),
              everPositive=int((positive > 0).sum()), multiEverPositive=int((positive[multi] > 0).sum()),
              history=history)
(root / "audit.json").write_text(json.dumps(report, indent=2) + "\n")
if reference is not None:
    # Floating-point roundoff varies across CPU implementations. Compare the
    # recorded counts exactly and require both audits to satisfy the same bound.
    for audit in (reference, report):
        if audit["errors"].keys() != errors.keys() or not all(0 <= e < TOLERANCE for e in audit["errors"].values()):
            raise ValueError("Reference and run must pass the same numerical audit")
    if report != dict(reference, errors=errors):
        raise ValueError("The audit counts or checkpoint history differ from the reference")
print({k: v for k, v in report.items() if k != "history"})
