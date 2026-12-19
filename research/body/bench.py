"""Run from the repository root with research/.venv/bin/python research/body/bench.py."""
import math
from statistics import median
from time import perf_counter, process_time

import mujoco

from body import control, make_model, push, reset

TIMED_SECONDS = 1.0
OBSERVED_SECONDS = 2.0
PUSH_AT = 0.4
GENTLE = 4.0
CHALLENGE = 36.0
REPEATS = 3


def run(model, count, impulse, observe=False):
    players = [reset(model) for _ in range(count)]
    dt = model.opt.timestep
    steps = round((OBSERVED_SECONDS if observe else TIMED_SECONDS) / dt)
    push_step = round(PUSH_AT / dt)
    lean = contact_steps = 0
    min_height = math.inf
    soles = {model.geom(side + "_sole").id for side in ("left", "right")}
    ground = model.geom("ground").id

    cpu, wall = process_time(), perf_counter()
    for step in range(steps):
        for data in players:
            if impulse and step == push_step:
                push(model, data, impulse)
            control(model, data)
            mujoco.mj_step(model, data)
        if observe:  # Untimed one-player pass. Refresh transforms after integration.
            mujoco.mj_forward(model, data)
            cosine = data.body("chest").xmat[8]
            lean = max(lean, math.degrees(math.acos(max(-1, min(1, cosine)))))
            min_height = min(min_height, data.body("pelvis").xpos[2])
            if any(ground in c.geom and (c.geom[0] in soles or c.geom[1] in soles)
                   and c.dist <= 0 for c in data.contact):
                contact_steps += 1
    elapsed = perf_counter() - wall
    used = process_time() - cpu
    if any(not math.isclose(d.time, steps * dt) for d in players):
        raise RuntimeError("Simulation clock diverged, check MuJoCo warnings")
    if observe:
        return f"peak lean {lean:.1f}°, lowest pelvis {min_height:.2f} m, ≥1 sole grounded {contact_steps / steps:.1%}"
    return used * 1000 / (steps * dt), elapsed * 1000 / (steps * dt)


def main():
    model = make_model()
    print(f"MuJoCo {mujoco.__version__}, dt {model.opt.timestep * 1000:g} ms, +Y shoulder impulse at {PUSH_AT:g} s")
    print(f"One player observed for {OBSERVED_SECONDS:g} s")
    for impulse in (0, GENTLE, CHALLENGE):
        print(f"  {impulse:2g} N·s  {run(model, 1, impulse, observe=True)}")
    print(f"Median of {REPEATS} × {TIMED_SECONDS:g} s episodes, CPU / wall ms per simulated second")
    print("Independent players in series. No match logic or player interactions.")
    for impulse in (0, GENTLE):
        for count in (1, 22):
            run(model, count, impulse)  # warm up outside timed trials
            trials = [run(model, count, impulse) for _ in range(REPEATS)]
            cpu, wall = map(median, zip(*trials))
            print(f"  {impulse:2g} N·s  n={count:2}   {cpu:7.1f} / {wall:7.1f}")


if __name__ == "__main__":
    main()
