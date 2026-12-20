"""At the same decision time, does remembering an earlier look help #8?"""
import json

import numpy as np
from sklearn.ensemble import ExtraTreesRegressor
from threadpoolctl import threadpool_limits
from forecast import ROOT, SEEDS, features, read

threadpool_limits(limits=1)


def inputs(sightings, remember):
    # The caller supplies only the two legal observations. Compute the rough
    # crossing at the current instant using the same unopposed kick calibration.
    previous, current = sightings.transpose(1, 0, 2)
    offset = features(current)[:, 0, 6:7]
    delta = current[:, 2:] - previous[:, 2:]
    return np.hstack((current, offset, delta if remember else np.zeros_like(delta)))


def samples(rows):
    x = np.array([r["x"] for r in rows])
    y = np.array([r["y"][2:] for r in rows])
    # The lane is fixed on the common holding path. The fourth reflected
    # feature is the absolute distance to the line, in units of eight metres.
    return x[:, [0, 2]], y, x[:, 6, 3]*800


def paired(diff):
    mean = diff.mean()
    radius = 1.96*diff.std(ddof=1)/np.sqrt(len(diff))
    return dict(mean=float(mean), ci95=[float(mean-radius), float(mean+radius)])


def compare(hits, base):
    delta = hits-base
    return dict(saved=int((delta > 0).sum()), lost=int((delta < 0).sum()), **paired(delta))


def ensemble(x, target):
    for seed in SEEDS:
        model = ExtraTreesRegressor(n_estimators=128, min_samples_leaf=8, random_state=seed, n_jobs=1)
        yield model.fit(x, target)


def predict(models, x):
    return np.mean([model.predict(x) for model in models], axis=0)


def main():
    train, y, distance = samples(read("matched")["train"])
    rows = read("early-test")
    assert [r["seed"] for r in rows] == list(range(250000, 258000))
    test, labels, truth = samples(rows)
    assert len(train) == 20000 and labels.shape == (8000, 9)
    now = labels[:, 0]
    recoverable = (now == 0) & labels.any(1)
    output = dict(n=len(rows), firstAvailable=int(now.sum()), recoverable=int(recoverable.sum()))
    results = []
    for name in ("oneLook", "twoLooks"):
        x = inputs(train, name == "twoLooks")
        xt = inputs(test, name == "twoLooks")

        # Neither the true later distance nor the separate diagnostic prediction
        # enters the decision. Evaluate after choosing the delay.
        starts = predict(ensemble(x, y-y[:, :1]), xt).argmax(1)
        errors = np.abs(predict(ensemble(x, distance), xt)-truth)
        received = labels[np.arange(len(labels)), starts]
        output[name] = dict(received=int(received.sum()), vsFirst=compare(received, now),
                            delayed=int((starts > 0).sum()), errorCm=float(errors.mean()))
        results.append((starts, received, errors))

    (one, a, e), (two, b, f) = results
    output.update(changed=int((one != two).sum()), twoVsOne=compare(b, a), errorChangeCm=paired(f-e))
    (ROOT/"early.json").write_text(json.dumps(output, indent=2)+"\n")
    print(json.dumps(output,indent=2))


if __name__ == "__main__":
    main()
