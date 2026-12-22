"""One free player, optional free ball. Run from repository root."""
import json
import sys
from math import cos, sin, radians, hypot, sqrt
from pathlib import Path
from time import process_time, perf_counter

import mujoco as mj
import numpy as np

lab = Path("research/body")
sys.path[:0] = [str(lab), str(lab / "transfer")]
import body
from recovery import _smooth
from footing import speeds

dt = .002
xml = (lab / "player.xml").read_text()
ball = '<body name="ball"><freejoint/><geom type="sphere" size=".11" mass=".43"/></body>'
model = mj.MjModel.from_xml_string(xml.replace("</worldbody>", ball + "</worldbody>"))
plain = body.make_model()
assert model.opt.timestep == dt and model.nu == plain.nu == 27
assert model.jnt_type[[0, -1]].tolist() == [0, 0]
assert model.body_mass[-1] == .43 and model.geom_size[-1, 0] == .11
assert np.array_equal(model.actuator_ctrlrange, plain.actuator_ctrlrange)
assert np.array_equal(model.actuator_trnid[:, 0], np.arange(1, 28))
assert np.all(model.actuator_gear[:, 0] == 1)
assert not model.dof_damping[-6:].any()

def run(v, angle, side, move, offset=0, setting=(.29, .095, .095)):
    m = model if v else plain
    d = mj.MjData(m)
    left = side == "L"
    leg = "left" if left else "right"
    foot = leg + "_foot"
    hip = m.joint(leg + "_hip_pitch").id - 1
    kp, kd = m.actuator_user.T
    path = np.array([-cos(radians(angle)), sin(radians(angle))])
    if v:
        d.qpos[-7:-4] = [.30, (.115 if left else -.115) + offset, .11]
        d.qpos[-7:-5] -= path * 1.6
        d.qvel[-6:-4] = path * v
        d.qvel[-3:-1] = [-path[1]*v/.11, path[0]*v/.11]
    trigger = hit = pre = out = sep = boot = gap = first = None
    impulses = {}
    slip = energy = air = bursts = active = 0
    low = upright = 1.
    last = -2
    force = np.zeros(6)
    jac = np.empty((3, m.nv))
    for i in range(751):
        mj.mj_step1(m, d)
        low = min(low, d.qpos[2])
        upright = min(upright, d.body("chest").xmat[8])
        if v:
            vel = d.qvel[-6:-3].copy()
            speed = np.linalg.norm(vel)
            pos = d.qpos[-7:-4]
            if hit is not None:
                if i == hit + 50:
                    out = speed
                if i == hit + 250:
                    sep = hypot(*(pos[:2] - d.qpos[:2]))
                    gap = np.linalg.norm(pos - d.geom(leg + "_sole").xpos)
            # Estimate arrival at the toe from current state only.
            x, y, _ = pos - d.geom(leg + "_sole").xpos
            if move and trigger is None and vel[0] < -.1:
                eta = (x - .245) / -vel[0]
                if 0 <= eta <= setting[2] and abs(y + eta*vel[1]) < .15:
                    trigger = i
        if i == 750:
            break
        plant = speeds(m, d)[int(left)]
        air += plant is None
        slip += (plant or 0)*dt
        target = m.qpos0[7:34].copy()
        if trigger is not None:
            t = (i-trigger)*dt
            u = _smooth(t/.14) - _smooth((t-.18)/.20)
            bend, back = setting[0]*u, setting[1]*u
            target[[hip, hip+1, hip+3]] += [back-bend/2, bend, -back-bend/2]
        torque = kp*(target-d.qpos[7:34]) - kd*d.qvel[6:33]
        np.clip(torque, *m.actuator_ctrlrange.T, out=d.ctrl)
        energy += d.ctrl @ d.ctrl
        before = d.qvel.copy()
        mj.mj_step2(m, d)
        if not v:
            continue
        total = np.zeros(3)
        for j, c in enumerate(d.contact):
            a, b = m.geom_bodyid[c.geom]
            if m.nbody-1 not in (a, b):
                continue
            mj.mj_contactForce(m, d, j, force)
            sign = 1 if b == m.nbody-1 else -1
            total += sign*dt*(force[:3] @ c.frame.reshape(3, 3))
            other = a if sign == 1 else b
            if not other or force[0] <= 0:
                continue
            name = m.body(other).name
            impulses[name] = impulses.get(name, 0.) + dt*force[0]
            if hit is None:
                hit, pre, first = i, speed, name
                mj.mj_jac(m, d, jac, None, c.pos, other)
                boot = path @ (jac[:2] @ before)
            bursts += i > last+1
            active += i != last
            last = i
        assert np.linalg.norm(.43*(d.qvel[-6:-3]-vel-dt*m.opt.gravity)-total) < 1e-6
    assert not d.warning.number.any() and np.isfinite(d.qpos).all()
    clean = list(impulses) == [foot] and bursts == 1 and active <= 30 and last < hit+50
    fall = bool(low < .65)
    ok = bool(clean and sep <= .85 and not fall and slip < .05)
    return dict(first=first, trap=bool(active > 30), last=None if not impulses else last,
                cue=trigger, hit=hit, pre=pre, out=out, pelvis=sep, sole=gap,
                point=boot, Ns=impulses, bursts=int(bursts), ticks=int(active),
                clean=clean, usable=ok, fall=fall, minZ=low, minCos=upright,
                slip=slip, air=air, rms=sqrt(energy/(750*27)),
                end=np.linalg.norm(d.qvel[-6:-3]) if v else None)

dev = [(3, 0, "L"), (5, 0, "L")]
fresh = [(v, a*s, side) for v, a in [(2.5, -7), (3.6, 12), (4.4, -18), (5.6, 23)]
         for side, s in [("L", 1), ("R", -1)]]

def pair(case):
    f, w = [run(*case, mode) for mode in (False, True)]
    delta = None
    if f["out"] is not None and w["out"] is not None:
        delta = f["out"] - w["out"]
    win = (f["clean"] and w["usable"] and w["point"] >= .2 and delta >= .3)
    loss = (f["usable"] and not w["usable"]) or (delta is not None and delta <= -.3)
    return [*case, delta, "win" if win else "loss" if loss else "-", f, w]

def summary(rows):
    counts = [sum(r[4] == k for r in rows) for k in ("win", "loss")]
    sides = {r[2] for r in rows if r[4] == "win"}
    def stats(i):
        group = [r[i] for r in rows]
        return {k: sum(x[k] for x in group) for k in ("clean", "usable", "trap", "fall")} | {
            k: sum(x[k] for x in group)/len(group)
            for k in ("out", "rms", "slip", "air") if all(x[k] is not None for x in group)}
    f, w = stats(5), stats(6)
    changes = [r[3] for r in rows if r[3] is not None]
    return dict(wins=counts[0], losses=counts[1], slower=sum(bool(x >= .3) for x in changes),
                faster=sum(bool(x <= -.3) for x in changes), fixed=f, withdraw=w,
                advance=counts[0] >= 5 and counts[0] > counts[1] and len(sides)==2 and not w["fall"])

def compact(x):
    if isinstance(x, dict):
        return {k: compact(v) for k, v in x.items()}
    if isinstance(x, list):
        return [compact(v) for v in x]
    return round(float(x), 6) if isinstance(x, float) else x

def main():
    start, cpu = perf_counter(), process_time()
    quiet = run(0, 0, "L", True)
    assert quiet == run(0, 0, "L", False) and not quiet["fall"]
    roll = run(5, 0, "L", True, 1)
    assert roll == run(5, 0, "L", False, 1)
    assert not roll["Ns"] and roll["cue"] is None and abs(roll["end"]-5) < .01
    wrong = run(3, 0, "L", True, -.23)
    assert wrong["first"] == "right_foot" and not wrong["clean"] and wrong["cue"] is None
    earlier = [[*s, [run(*c, True, setting=s) for c in dev]]
               for s in ((.46,.12,.085), (.24,.085,.085))]
    practice = list(map(pair, dev))
    data = dict(mujoco=mj.__version__, quiet=quiet, roll=roll, wrong=wrong,
                earlier=earlier, dev=practice)
    if "--dev" not in sys.argv:
        rows = list(map(pair, fresh))
        data.update(fresh=rows, summary=summary(rows))
    print(json.dumps(compact(data), separators=(",", ":")).replace("],[", "],\n["))
    print("wall %.3f cpu %.3f" % (perf_counter()-start, process_time()-cpu), file=sys.stderr)

if __name__ == "__main__":
    main()
