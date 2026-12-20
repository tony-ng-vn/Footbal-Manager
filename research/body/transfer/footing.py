"""Stress-test recovery on different ground without changing either controller."""
import argparse
import sys
from math import hypot, isclose
from pathlib import Path
from statistics import mean, median
from time import perf_counter, process_time

import mujoco as mj

# Existing lab scripts import one another from research/body.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import body
import evaluate
from recovery import Recovery


# One quiet start, then six new magnitudes with paired directions and onsets.
CASES = ((0, .374), *((sign * size, onset) for size, onset in (
    (9, .338), (22, .442), (27, .562), (30, .478), (34, .618), (39, .396)
) for sign in (-1, 1)))
GRIPS = (.85, .30)


def surface(grip):
    model = body.make_model()
    ground = model.geom("ground")
    # With equal priority the default soles would override the weaker grip.
    # Both conditions use ground priority and keep all body geoms unchanged.
    ground.priority[0] = 1 + model.geom_priority.max()
    ground.friction[0] = grip
    return model


def speeds(model, data):
    """Mean speed across each sole's floor contact points after mj_step1."""
    if model.opt.cone != mj.mjtCone.mjCONE_ELLIPTIC:
        raise ValueError("Expected elliptic contact constraints")
    ground = model.geom("ground").id
    points = {model.geom(f"{side}_sole").id: [] for side in ("left", "right")}
    for contact in data.contact:
        a, b = contact.geom
        if a == ground:
            a, b = b, a
        if b != ground or a not in points or contact.efc_address < 0:
            continue
        if contact.dim < 3:
            raise ValueError("Expected two tangential velocity rows")
        # The first row is normal velocity. Leave takeoff speed out of slip.
        start = contact.efc_address + 1
        points[a].append(hypot(*data.efc_vel[start:start + 2]))
    return [mean(v) if v else None for v in points.values()]


def measure(model, policy, impulse, onset):
    """Observe the first half-second without intervening in the five-second trial."""
    dt = model.opt.timestep
    travel = [0., 0.]
    air = 0

    def observe(m, data):
        nonlocal air
        if 0 <= round((data.time - onset) / dt) < round(.5 / dt):
            contacts = speeds(m, data)
            air += all(v is None for v in contacts)
            for foot, speed in enumerate(contacts):
                if speed is not None:
                    travel[foot] += speed * dt
        policy(m, data)

    result = evaluate.trial(model, observe, impulse, onset)
    return result, max(travel) * 100, air * dt * 1000


def compare(model):
    pairs = []
    print("push_Ns onset_s policy   result   step_cm torque_Nm slide_cm no_sole_ms")
    for impulse, onset in CASES:
        pair = []
        for label, policy in (("stance", body.control), ("recovery", Recovery(model).control)):
            r, slide, air = measure(model, policy, impulse, onset)
            print(f"{impulse:+7} {onset:7.3f} {label:8} {r.state:7} {100*r.step:7.1f}"
                  f" {r.torque:9.2f} {slide:8.2f} {air:6.0f}")
            pair.append((r.state == "stable", r.torque, slide, air))
        if impulse:
            pairs.append(pair)
    for name, results in zip(("stance", "recovery"), zip(*pairs)):
        stable, torque, slide, air = zip(*results)
        print(f"{name} stable {sum(stable)}/{len(pairs)}, mean RMS torque {mean(torque):.2f} Nm,"
              f" mean contact travel {mean(slide):.2f} cm, mean time without sole contact {mean(air):.1f} ms")
    print("Recovery gained", sum(not a[0] and b[0] for a, b in pairs),
          "and lost", sum(a[0] and not b[0] for a, b in pairs), "stable trials.")


def benchmark(model, recover):
    """Time active policies without the contact diagnostics or model creation."""
    dt = model.opt.timestep
    push_at = round(.4 / dt)
    costs = []
    for _ in range(4):
        players = [(body.reset(model), Recovery(model).control if recover else body.control,
                    30 if i % 2 else -30) for i in range(22)]
        cpu, wall = process_time(), perf_counter()
        for tick in range(round(1 / dt)):
            for data, policy, impulse in players:
                if tick == push_at:
                    body.push(model, data, impulse)
                mj.mj_step1(model, data)
                policy(model, data)
                mj.mj_step2(model, data)
        costs.append((process_time() - cpu, perf_counter() - wall))
        if not all(isclose(data.time, 1) for data, _, _ in players):
            raise RuntimeError("Simulation clock diverged")
    cpu, wall = map(median, zip(*costs[1:]))
    print("recovery" if recover else "stance", f"22 bodies in series, CPU {cpu:.3f} s, wall {wall:.3f} s")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--bench", action="store_true", help="Measure CPU cost separately")
    args = parser.parse_args()
    for grip in GRIPS:
        model = surface(grip)
        print(f"MuJoCo {mj.__version__}, ground friction {grip:.2f}")
        if args.bench:
            for recover in (False, True):
                benchmark(model, recover)
        else:
            compare(model)
