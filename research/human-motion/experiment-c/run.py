"""Paired planned steps with unannounced shoulder impulses."""
import argparse
import copy
import json
import resource
from time import perf_counter

import mujoco as mj
import numpy as np

from reference import OUT, WINDOWS, DURATION, cmu, trajectory
import body
import evaluate
from recovery import Recovery
from transfer import footing

# Signed along the requested step. Times relative to step cue.
HELD = [(j, at, grip) for magnitude, at, grip in
        [(10, .092, .85), (10, .236, .85), (23, .092, .85), (10, .092, .30)]
        for j in (magnitude, -magnitude)]
CUE = .4


def trial(ref, mode, sign, impulse=0, at=0, grip=.85, record=False, truth=None,
          horizon_ms=120, balance_weight=0, window_ms=500, follow_up=False, foot_search=None):
    m = footing.surface(grip)
    dt = m.opt.timestep
    cue = round(CUE/dt)
    n = round(5/dt)
    swing = round(DURATION/dt)
    policy = Recovery(m)
    policy.sign = sign
    policy.lead, policy.trail = policy.hips[::sign]
    side = "left" if sign == 1 else "right"
    foot = m.body(side + "_foot").id
    sole = m.geom(side + "_sole")
    times = np.arange(n)*dt
    goal = np.tile(body.reset(m).xpos[foot, [1, 2, 0]], (n, 1))
    phase = times.copy()
    if ref:
        delta = trajectory(m, ref, times)
        if mode == "blend":
            progress = np.maximum.accumulate(np.clip(delta[:, 0]/.36, 0, 1))
            phase = (times + .37*progress)/2
        delta[:, 0] *= sign
        goal += delta

    planner = None
    if mode.startswith("mpc"):
        from mpc import Planner
        planner = Planner(m, policy, foot, goal, mode, horizon_ms, balance_weight, window_ms)

    scoring = goal
    if truth is not None:
        delta = trajectory(m, truth, times)
        delta[:, 0] *= sign
        scoring = body.reset(m).xpos[foot, [1, 2, 0]] + delta
    contact = np.zeros((n, 2), bool)
    slip = np.zeros((n, 2))
    actual = np.empty_like(goal)
    tracking = np.empty((n, m.nu))
    settled = np.zeros(n, bool)
    trace = np.empty((n, 6))
    frames = []
    control_s = 0.
    count = 0

    if foot_search:
        from foot_search import choose, apply
    action = search = last = None

    def tick(model, d):
        nonlocal control_s, count, last, action, search
        last = d
        k = round(d.time/dt) - cue
        if k == round(at/dt) and impulse:
            # Apply before measuring, then rebuild contact and velocity rows.
            body.push(model, d, sign*impulse)
            mj.mj_step1(model, d)
        start = perf_counter()
        if k < 0 or not ref:
            body.control(model, d)
        else:
            # Advance the existing policy's internal clock only.
            policy.start = d.time - phase[k]
            policy.control(model, d)
            if planner:
                planner.apply(d, k)
                if foot_search and k >= planner.active:
                    if k == planner.active:
                        action, search = choose(model, d, policy)
                    apply(model, d, policy, (k-planner.active)*dt, action)
        control_s += perf_counter()-start
        count += 1
        if k >= 0:
            speeds = footing.speeds(model, d)
            contact[k] = [v is not None for v in speeds]
            slip[k] = [dt*(v or 0.) for v in speeds]
            actual[k] = d.xpos[foot, [1, 2, 0]]
            tracking[k] = policy.target - d.qpos[7:]
            settled[k] = (d.qpos[2] >= .85 and np.linalg.norm(d.qvel[:3]) <= .2
                          and d.body("chest").xmat[8] >= np.cos(np.deg2rad(8)))
            trace[k, :3] = d.geom_xpos[sole.id]
            trace[k, 3:] = d.geom_xmat[sole.id, 6:]
        if record and k % 10 == 0:
            frames.append(dict(t=round(d.time, 4),
                               requested=dict(ankle=goal[max(k, 0)].round(6).tolist(),
                                              hinges=policy.target.round(6).tolist()),
                               torque=d.ctrl.round(5).tolist(),
                               simulated=dict(qpos=d.qpos.copy().tolist(),
                                              positions=d.xpos[1:, [1, 2, 0]].round(6).tolist())))

    try:
        result = evaluate.trial(m, tick, 0, CUE)
    finally:
        if planner:
            planner.close()
    stable = result.state == "stable"
    last_bad = np.flatnonzero(~settled)
    recovery = max(swing if ref else 0, last_bad[-1]+1 if len(last_bad) else 0)
    window = slice(0, swing+1)
    error = actual[window] - scoring[window]
    step = evaluate.longest_step(trace[:501], sole.size, dt)
    end_error = np.linalg.norm(actual[swing] - scoring[swing])
    completed = stable and (not ref or (step > 0 and end_error <= .12))
    metrics = dict(mode=mode, lead=side, push_Ns=sign*impulse, delay_s=at, grip=grip,
                   state=result.state, completed=bool(completed), peak_deg=result.peak,
                   settled_after_event_s=float(recovery*dt-at) if stable else None,
                   lead_flight_m=float(step), end_error_m=end_error,
                   ankle_rmse_m=np.sqrt(np.mean(np.sum(error**2, axis=1))),
                   lateral_rmse_m=np.sqrt(np.mean(error[:, 0]**2)),
                   joint_rmse_rad=np.sqrt(np.mean(tracking[window]**2)),
                   rms_Nm=result.torque, slip_m=slip[:250].sum(axis=0).tolist(),
                   support_s=(contact[:250].sum(axis=0)*dt).tolist(),
                   no_support_s=float((~contact[:250].any(axis=1)).sum()*dt),
                   policy_us=control_s*1e6/count)
    if planner:
        metrics.update(plan_ms=planner.latency, max_delta_Nm=planner.max_delta)
    if follow_up:
        if foot_search is not None:
            metrics.update(search=search, post_slip_m=slip[250:].sum(axis=0).tolist(),
                           post_air_s=float((~contact[250:].any(axis=1)).sum()*dt))
        # evaluate.trial leaves the same data just after its final mj_step1.
        # Continue the ordinary feedback without any more MJPC corrections.
        assert abs(last.time - (CUE + 5)) < 1e-7
        low = last.qpos[2]
        quiet = True
        for k in range(round(3/dt)):
            policy.control(m, last)
            mj.mj_step2(m, last)
            mj.mj_step1(m, last)
            low = min(low, last.qpos[2])
            if k >= round(2.5/dt)-1:
                quiet = quiet and (last.qpos[2] >= .85 and np.linalg.norm(last.qvel[:3]) <= .2
                                   and last.body("chest").xmat[8] >= np.cos(np.deg2rad(8)))
        assert abs(last.time - (CUE + 8)) < 1e-7
        fell = result.state == "fell" or low < evaluate.FALL_HEIGHT
        metrics.update(state_8s="fell" if fell else "stable" if quiet else "moving",
                       tail_min_height_m=float(low),
                       hold_rmse_m=np.sqrt(np.mean(np.sum((actual[swing+1:]-scoring[swing+1:])**2, axis=1))))
    return metrics, frames


def degrade(ref, kind):
    altered = copy.deepcopy(ref)
    rng = np.random.default_rng(42)
    key = ref["lead"] + "_foot"
    for i, f in enumerate(altered["frames"]):
        if kind == "missing" and .35 <= i/len(ref["frames"]) < .49:
            f["joints"][key] = None
        if kind == "noise":
            f["joints"][key] = (f["joints"][key]+rng.normal(0, .01, 3)).tolist()
    return altered


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--reference", help="calibrated cropped step JSON")
    parser.add_argument("--mpc", action="store_true", help="include all three MJPC scales")
    args = parser.parse_args()
    modes = ["hand", "blend"]
    if args.mpc:
        from mpc import SCALES
        modes.extend(SCALES)
    m = body.make_model()
    out = OUT / "external" if args.reference else OUT
    if args.mpc:
        out = out / "mpc"
    out.mkdir(exist_ok=True, parents=True)
    if args.reference:
        with open(args.reference) as f:
            refs = {"external": json.load(f)}
    else:
        refs = {clip: cmu(m, clip) for clip in WINDOWS}
    rows = []
    motion = dict(axes="left,up,forward", units="m,s", cue_s=CUE,
                  bodies=[m.body(i).name for i in range(1, m.nbody)],
                  hinges=[m.joint(i).name for i in range(1, m.njnt)], trials={})
    started = perf_counter()

    def run(name, *args, truth=None):
        row, frames = trial(*args, record=True, truth=truth)
        rows.append(dict(id=name, **row))
        motion["trials"][name] = frames

    run("stand", None, "stand", 1)
    for clip, ref in refs.items():
        (out/f"{clip}.json").write_text(json.dumps(ref, allow_nan=False))
        for sign in (-1, 1):
            for index, case in enumerate([(0, 0, .85), *HELD]):
                for mode in modes:
                    run(f"{clip}/{sign}/{index}/{mode}", ref, mode, sign, *case)
        for mode in modes[1:]:
            for kind in ("missing", "noise"):
                name = f"{clip}/{kind}" + (f"/{mode}" if args.mpc else "")
                run(name, degrade(ref, kind), mode, -1, truth=ref)
            repeat = trial(ref, mode, -1, *HELD[0], record=True)[1]
            if repeat != motion["trials"][f"{clip}/-1/1/{mode}"]:
                raise RuntimeError(f"Non-repeatable recording {clip} {mode}")
        print("Finished", clip, flush=True)
    elapsed = perf_counter()-started
    stats = dict(rows=rows, replay_equal=[f"{clip}/-1/1/{mode}" for clip in refs for mode in modes[1:]], elapsed_s=elapsed,
                 simulated_s=(len(rows)+len(refs)*(len(modes)-1))*5.4,
                 peak_rss_KiB=resource.getrusage(resource.RUSAGE_SELF).ru_maxrss)
    (out/"motion.json").write_text(json.dumps(motion, allow_nan=False, separators=(",", ":")))
    stats["peak_rss_KiB"] = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    (out/"metrics.json").write_text(json.dumps(stats, allow_nan=False, indent=2))
    print(out, len(rows), "trials plus repeats")


if __name__ == "__main__":
    main()
