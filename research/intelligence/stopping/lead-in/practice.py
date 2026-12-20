"""Generate the practice plays and measure speed errors on separate development plays."""
from time import perf_counter

import numpy as np

from motion import inputs
from study import study
from protocol import digest, exclusive, save


def errors(sights, step):
    x = inputs(sights, step)
    summary = {}
    for key in ("position", "early", "recent"):
        error = np.linalg.norm(6 * (x[key][:, 4:6] - x["velocity"][:, 4:6]), axis=1)
        summary[key] = {name: round(float(value), 9) for name, value in
                        (("mean", error.mean()), ("p95", np.quantile(error, .95)), ("max", error.max()))}
    return summary


def development(deadline):
    result = {}
    for name in ("coasting", "braking"):
        views = study.simulate("views", 74020000, 800, deadline, brake=name == "braking")
        if len(views) != 800:
            raise ValueError("Incomplete sensor checks")
        result[name] = {str(cm): errors(views, cm / 100) for cm in (0, 5, 10, 20)}
    if any(result["coasting"]["0"][key]["max"] for key in ("early", "recent")):
        raise ValueError("Exact sightings failed to recover coasting velocity")
    return result


if __name__ == "__main__":
    with exclusive(study.output / ".lock"):
        deadline = perf_counter() + 1800
        print("Practice hash", digest(study.training(deadline)))
        result = development(deadline)
        save(study.output / "sensors.json", result)
        for name, groups in result.items():
            for cm, data in groups.items():
                print(name, cm, "cm. Mean error in m/s", {k: v["mean"] for k, v in data.items()})
