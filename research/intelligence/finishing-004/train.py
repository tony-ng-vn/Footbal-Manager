"""CPU-only 1v0 study. Train on the match motor, export a plain JSON actor, retest it in Node."""
import argparse
import json
import os
from pathlib import Path
import subprocess
import time

for key in ("OPENBLAS_NUM_THREADS", "OMP_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[key] = "1"
import numpy as np
import torch
from torch import nn

HERE = Path(__file__).resolve().parent
STAGES = ("close", "approach", "roll", "wide")
SEEDS = (411, 412, 413)
FOLLOW_UP_SEEDS = (414, 415, 416)
BATCH, STEPS = 96, 160
KEYS = ("hidden", "bias", "output", "offset")
MIRROR = torch.tensor([1, -1, 1, -1, -1, 1, -1, 1, -1, 1, 1, -1, -1])
OUTPUT = torch.tensor([1, -1, -1, 1])


def openings(rng, count, level):
    # Goal distance, ball y, runner gap, lateral offset, heading, ball vx and vy.
    w, h, v = [(2, .12, 0), (3, .35, 0), (3, .4, .8), (4.5, .65, 1.45)][level]
    return rng.uniform([4, -w, 1.1, -h, -h, -.4*v, -v],
                       [8, w, 1.65 + level*.45, h, h, .4*v, v], (count, 7))


def actor(weights=None):
    # Small initial means. Exploration comes from Gaussian motor commands.
    net = nn.Sequential(nn.Linear(13, 16), nn.Tanh(), nn.Linear(16, 4))
    with torch.no_grad():
        net[2].weight.mul_(.12)
        net[2].bias.zero_()
        if weights is not None:
            for p, key in zip(net.parameters(), KEYS, strict=True):
                p.copy_(torch.tensor(weights[key]))
    return net


def policy(net, obs):
    return .5 * (net(obs) + net(obs * MIRROR) * OUTPUT)


def export(net):
    return dict(zip(KEYS, [p.detach().tolist() for p in net.parameters()], strict=True))


class Arena:
    # Preserve the original match build by default. Current-build probes
    # specify their full commit using FINISHING_REV before opening the worker.
    def __init__(self, entry="arena.ts", pinned=True):
        self.cmd = ["node"]
        if pinned:
            self.cmd.extend(["--import", str(HERE / "snapshot.mjs")])
        self.cmd.append(str(HERE / entry))

    def __enter__(self):
        self.proc = subprocess.Popen(self.cmd, text=True,
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE)
        return self

    def __exit__(self, exc, *_):
        self.proc.stdin.close()
        self.proc.stdout.close()
        if self.proc.wait() and exc is None:
            raise RuntimeError("Node simulator exited with an error")

    def send(self, **request):
        print(json.dumps(request, allow_nan=False, separators=(",", ":")),
              file=self.proc.stdin, flush=True)
        line = self.proc.stdout.readline()
        if not line:
            raise RuntimeError("Lost simulator")
        return json.loads(line)

    def score(self, starts, mode, weights=None, seconds=2.4):
        return np.array(self.send(starts=starts.tolist(), mode=mode, actor=weights, seconds=seconds))

    @torch.no_grad()
    def collect(self, starts, net, std=None):
        batch = self.send(starts=starts.tolist(), mode="training")
        history = []
        while True:
            flags = torch.tensor([row[1:] for row in batch])
            active = ~flags[:, 0].bool()
            if not active.any():
                return flags[:, 1:], history
            obs = torch.tensor([row[0] for row in batch], dtype=torch.float32)
            mean = policy(net, obs)
            raw = mean if std is None else mean + std * torch.randn_like(mean)
            history.append((obs, mean, raw, active))
            batch = self.send(actions=raw.tolist())


def update(net, critic, opt, scores, history, std):
    observations, means, samples, mask = map(torch.stack, zip(*history))
    # Only terminal goals give reward. With gamma=1 each live step gets its
    # episode's final result. Exclude padded steps of already finished runs.
    obs, old, raw = observations[mask], means[mask], samples[mask]
    returns = scores[:, 0].expand(len(history), -1)[mask].float()
    with torch.no_grad():
        advantage = returns - critic(obs).flatten()
        advantage = (advantage - advantage.mean()) / (advantage.std() + 1e-6)
    for _ in range(4):
        # PPO uses the log probability ratio of the sampled pre-tanh commands.
        # The actuator transform is deterministic and independent of the weights.
        log_ratio = .5 * (((raw - old) / std)**2 -
                          ((raw - policy(net, obs)) / std)**2).sum(1)
        ratio = log_ratio.clamp(-16, 16).exp()
        gain = torch.minimum(advantage * ratio, advantage * ratio.clamp(.8, 1.2))
        loss = -gain.mean() + (critic(obs).flatten() - returns).square().mean()
        if not torch.isfinite(loss):
            raise ArithmeticError("Non-finite loss")
        opt.zero_grad()
        loss.backward()
        opt.step()


def speed_practice(x, progress):
    # Transform a fixed fraction of the existing uniform draws. Both groups
    # see identical positions, approach speed, signs and numbers of trials.
    vy = x[:len(x)*2//3, 6]
    lo, hi = 1.15 + .45 * progress, 1.8 + .7 * progress
    vy[:] = np.copysign(lo + (hi - lo) * np.abs(vy) / 1.45, vy)


def fit(sim, seed, validation, start_actor=None, faster=False):
    start = time.monotonic()
    torch.manual_seed(seed)
    rng = np.random.default_rng(seed)
    net = actor(start_actor)
    critic = nn.Sequential(nn.Linear(13, 16), nn.Tanh(), nn.Linear(16, 1))
    opt = torch.optim.Adam([{"params": net.parameters()}, {"params": critic.parameters(), "lr": .009}])
    continuing = start_actor is not None
    level, streak, chosen = (3 if continuing else 0), 0, 0
    checkpoint = start_actor
    best = int(sim.score(validation, "net", checkpoint)[:, 0].sum()) if continuing else -1
    log = []
    for i in range(STEPS):
        remaining = 1 - i / STEPS
        scale = .55 if continuing else 1.
        opt.param_groups[0]["lr"] = scale * (.004 * remaining**1.2 + .00056)
        std = torch.tensor([1., .52, .45, 1.]) * (scale * (.34 * remaining**2 + .032))
        x = openings(rng, BATCH, level)
        if faster:
            speed_practice(x, min(1., i / 79))
        scores, history = sim.collect(x, net, std)
        update(net, critic, opt, scores, history, std)
        if (i + 1) % 10:
            continue
        model = export(net)
        counts = sim.score(validation, "net", model)[:, 0].reshape(-1, BATCH).sum(1).tolist()
        stage = "fast" if faster else STAGES[level]
        log.append([i + 1, stage, counts])
        print(seed, i + 1, stage, counts, flush=True)
        if sum(counts) > best:
            best, chosen, checkpoint = sum(counts), i + 1, model
        if continuing:
            continue
        if level < 3 and counts[level] >= 70:
            level += 1
        streak = streak + 1 if min(counts) >= 91 else 0
        if streak >= 3:
            break
    return {"seed": seed, "updates": i + 1, "selected": chosen, "validation": best,
            "seconds": round(time.monotonic()-start, 2), "history": log, "actor": checkpoint}


def twins(rng, n, low, high):
    x = np.repeat(openings(rng, n, 3), 2, axis=0)
    x[::2, 6] = rng.uniform(low, high, n)
    x[1::2, 6] = -x[::2, 6]
    return x


def test_panels(seed, extended=False):
    rng = np.random.default_rng(seed)
    for name, level in (("stationary", 1), ("rolling", 2), ("wide", 3)):
        yield name, openings(rng, 384, level)
    yield "fast_twins", twins(rng, 192, 1.6, 2.5)
    if extended:
        yield "faster_twins", twins(rng, 192, 2.55, 3.)


def paired(a, b, pair_size):
    diff = (a[:, 0] - b[:, 0]).reshape(-1, pair_size).mean(1)
    delta = 100 * diff.mean()
    half = 196 * diff.std(ddof=1) / np.sqrt(len(diff))
    return {"wins": int((a[:, 0] > b[:, 0]).sum()), "losses": int((a[:, 0] < b[:, 0]).sum()),
            "delta_pp": round(delta, 2), "interval_pp": [round(delta-half, 2), round(delta+half, 2)]}


def check_export(sim, weights):
    net = actor(weights)
    x = openings(np.random.default_rng(4077001), 32, 3)
    x[1::2] = x[::2]
    x[1::2, 6] *= -1
    trained, history = sim.collect(x, net)
    first = history[0][0]
    if not torch.equal(first[::2], first[1::2]):
        raise AssertionError("Opening view exposed unseen ball motion")
    replay = sim.score(x, "net", weights)
    if not np.array_equal(replay, sim.score(x, "net", weights)):
        raise AssertionError("Node replay mismatch")
    # Double and float32 arithmetic can diverge near grazing contacts.
    return int((trained.numpy() != replay).any(axis=1).sum())


def winner(fits):
    return max(fits, key=lambda row: row["validation"])


def evaluate(sim, record):
    fits = record["fits"]
    selected = winner(fits)
    control = winner(record["control"]) if "control" in record else None
    weights = selected["actor"]
    differences = check_export(sim, weights)
    print("Selected", selected["seed"], "step", selected["selected"],
          "| PyTorch vs exported action outcomes differing on", differences, "of 32 checks")
    torch.manual_seed(selected["seed"])
    initial = export(actor())
    results = {}
    for name, x in test_panels(record["test_seed"], control is not None):
        scores = {str(row["seed"]): sim.score(x, "net", row["actor"]) for row in fits}
        agent = scores[str(selected["seed"])]
        scores.update(initial=sim.score(x, "net", initial), straight=sim.score(x, "straight"),
                      once=sim.score(x, "once", weights), rule=sim.score(x, "rule"))
        group = 2 if name.endswith("_twins") else 1
        if control:
            scores["original"] = sim.score(x, "net", record["original"]["actor"])
            for run in record["control"]:
                scores["control_" + str(run["seed"])] = sim.score(x, "net", run["actor"])
        panel = {"n": len(x), "goals_contacts_strikes": {k: v.sum(0).tolist() for k, v in scores.items()},
                 "vs_rule": paired(agent, scores["rule"], group),
                 "vs_once": paired(agent, scores["once"], group)}
        if control:
            baseline = scores["control_" + str(control["seed"])]
            panel["vs_control"] = paired(agent, baseline, group)
            panel["vs_original"] = paired(agent, scores["original"], group)
        if group == 2:
            panel["both_goals"] = {k: int(v[:, 0].reshape(-1, 2).all(1).sum()) for k, v in scores.items()}
        print(name, "goals /", len(x), {k: int(v[:, 0].sum()) for k, v in scores.items()}, flush=True)
        results[name] = panel
    report = {"chosen_seed": selected["seed"], "export_outcome_differences": differences, "panels": results}
    if control:
        fast = results["fast_twins"]
        goals = fast["goals_contacts_strikes"]
        improved = sum(goals[str(f["seed"])][0] > goals["control_" + str(f["seed"])][0] for f in fits)
        passed = (fast["vs_control"]["interval_pp"][0] > 0 and improved >= 2
                  and results["wide"]["vs_original"]["delta_pp"] >= -2)
        report.update(control_seed=control["seed"], seeds_improved=improved, passed=bool(passed))
        print("Control", control["seed"], "| improved runs", improved, "| criteria met", passed)
    return report


def adapt(sim, source, test_seed):
    original = winner(source["fits"])
    rng = np.random.default_rng(4078000)
    validation = np.vstack([openings(rng, BATCH, 3), twins(rng, BATCH // 2, 1.6, 2.5)])
    record = {"test_seed": test_seed, "original": {k: original[k] for k in ("seed", "selected", "actor")}}
    for key in ("control", "fits"):
        record[key] = [fit(sim, seed, validation, original["actor"], faster=key == "fits")
                       for seed in FOLLOW_UP_SEEDS]
    return record


def timing(sim, record, seed):
    """Freeze the original controllers. Measure how many late goals follow a late first touch."""
    weights = winner(record["fits"])["actor"]
    print("Test seed", seed, "| goals by 2.4s, extra goals by 4.8s, extra with late first touch, total")
    for name, x in test_panels(seed, extended=True):
        if not name.endswith("_twins"):
            continue
        for mode, net in (("net", weights), ("rule", None)):
            early, late = (sim.score(x, mode, net, s) for s in (2.4, 4.8))
            if (early > late).any():
                raise AssertionError("An early outcome disappeared as the horizon increased")
            extra = late[:, 0] - early[:, 0]
            print(name, mode, early[:, 0].sum(), extra.sum(),
                  extra[early[:, 1] == 0].sum(), late[:, 0].sum(), "of", len(x))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["train", "adapt", "verify", "timing"])
    parser.add_argument("--file", type=Path, default=HERE / "results.json")
    parser.add_argument("--source", type=Path, default=HERE / "results.json", help="Base archive for adapt")
    parser.add_argument("--test-seed", type=int, help="Use a fresh seed for a new study")
    args = parser.parse_args()
    if hasattr(os, "nice"):
        os.nice(10)
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    with Arena() as sim:
        if args.mode == "timing":
            timing(sim, json.loads(args.file.read_text()), 4079219 if args.test_seed is None else args.test_seed)
            return
        if args.mode == "verify":
            record = json.loads(args.file.read_text())
            if evaluate(sim, record) != record["evaluation"]:
                raise SystemExit("Recorded results differ. Check engine, versions and actor.")
            print("Reproduced all evaluation counts.")
            return
        if args.file.exists():
            parser.error("Choose a new --file to preserve existing runs")
        if args.test_seed in (*SEEDS, *FOLLOW_UP_SEEDS, 4077000, 4077001, 4078000):
            parser.error("A test seed must differ from training and validation seeds")
        if args.mode == "adapt":
            source = json.loads(args.source.read_text())
            seed = 4078219 if args.test_seed is None else args.test_seed
            if seed == source["test_seed"] or "control" in source:
                parser.error("Use a base training archive and a different test seed")
            record = adapt(sim, source, seed)
        else:
            rng = np.random.default_rng(4077000)
            validation = np.vstack([openings(rng, BATCH, level) for level in range(4)])
            fits = [fit(sim, seed, validation) for seed in SEEDS]
            record = {"test_seed": 4077219 if args.test_seed is None else args.test_seed, "fits": fits}
        record["evaluation"] = evaluate(sim, record)
        payload = json.dumps(record, allow_nan=False, separators=(",", ":"))
        with args.file.open("x") as file:
            file.write(payload + "\n")


if __name__ == "__main__":
    main()
