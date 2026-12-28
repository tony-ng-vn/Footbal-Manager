"""Experiment 002. Fit an approach decision from paired paths on one CPU thread."""

import argparse
import hashlib
import json
import resource
import sys
from pathlib import Path
from time import perf_counter, process_time, sleep, time, time_ns

import torch
from torch import nn

SLOTS = 11  # 0.0, 0.1, ... 1.0 seconds. Index 11 records expiry.
LOSS = nn.BCEWithLogitsLoss()


def tensors(rows, mode, cue=None):
    # Keep an entire scene in one batch. No seeds or defender instructions.
    x, y = (torch.tensor([r[key] for r in rows], dtype=torch.float32) for key in ("x", "y"))
    if (x.shape != (len(rows), SLOTS, 6) or y.shape != (len(rows), SLOTS)
            or not torch.isfinite(x).all() or not ((y == 0) | (y == 1)).all()):
        raise ValueError("Expected 11 six-feature sightings and 11 binary outcomes per scene")
    if mode in ("direct", "change", "imitate"):
        opening = x[:, 0]
        if cue:
            distance = torch.tensor([r.get("cues", {}).get(cue, float("nan")) for r in rows], dtype=x.dtype)
            if not torch.isfinite(distance).all():
                raise ValueError("The selected opening distance is missing or invalid")
            opening = torch.column_stack((opening, distance))
        return opening, y  # commit to any one slot from the first sighting
    if cue:
        raise ValueError("Only opening models accept a distance cue")
    if mode == "snapshot":
        x = x[:, :1].expand_as(x)  # same architecture and clock, no new sightings
    remaining = torch.arange(SLOTS - 1, -1, -1) / (SLOTS - 1)
    return torch.cat((x, remaining.expand(len(rows), SLOTS).unsqueeze(2)), dim=2), y


def opening_labels(mode, rows, outcomes):
    if mode == "imitate":
        slots = [r.get("teacher") for r in rows]
        if any(type(i) is not int or not 0 <= i < SLOTS for i in slots):
            raise ValueError("Expected one legal opening demonstration per scene")
        return nn.functional.one_hot(torch.tensor(slots), num_classes=SLOTS).float()
    if mode == "change":
        # Keep every opening. A rescue scores 1, a tie 0.5 and a loss 0.
        return (1 + outcomes - outcomes[:, :1]) / 2
    return outcomes if mode == "direct" else None


def targets(logits, outcomes):
    """At t, waiting earns what the frozen policy actually gets from t+1."""
    if logits.ndim == 2:  # direct predictor
        return outcomes
    go = logits[:, :, 0] >= logits[:, :, 1]
    future = torch.zeros_like(outcomes[:, 0])  # waiting through the deadline loses
    wait = torch.empty_like(outcomes)
    for t in reversed(range(SLOTS)):
        wait[:, t] = future
        future = torch.where(go[:, t], outcomes[:, t], future)
    return torch.stack((outcomes, wait), dim=2)


def stops(logits):
    if logits.ndim == 2:
        return logits.argmax(1)
    # Each output sees only one observation. Later decisions cannot change
    # the first Go. A policy that never starts receives index SLOTS.
    go = logits[:, :, 0] >= logits[:, :, 1]
    return torch.where(go, torch.arange(SLOTS), SLOTS).amin(1)


def export(model):
    return {k: p.detach().tolist() for k, p in
            zip(("w1", "b1", "w2", "b2"), model.parameters(), strict=True)}


@torch.no_grad()
def evaluate(model, valid, epoch, *, labels=None):
    x, y = valid
    logits = model(x)
    chosen = stops(logits)
    # One actual validation outcome per scene. No labels enter action selection.
    received = nn.functional.pad(y, (0, 1))[torch.arange(len(x)), chosen]
    return dict(epoch=epoch, reception=received.mean().item(),
                bce=LOSS(logits, targets(logits, y) if labels is None else labels).item(),
                hits="".join(map(str, received.int().tolist())),
                stops=chosen.tolist(), weights=export(model))


def compact(data):
    return json.dumps(data, allow_nan=False, separators=(",", ":"))


def publish(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(compact(data) + "\n")
    tmp.replace(path)


class StepWriter:
    """Keep the open JSON array in memory. Only complete files become visible."""

    def __init__(self, path, run_id):
        self.path = path
        self.prefix = bytearray('{"id":' + compact(run_id) + ',"snapshots":[', "ascii")
        self.count = 0

    def publish(self, history, *, tmp=None):
        # The first announcement includes all snapshots restored from state.pt.
        while self.count < len(history):
            encoded = compact(history[self.count]).encode("ascii")
            if self.count:
                self.prefix.extend(b",")
            self.prefix.extend(encoded)
            self.count += 1
        if tmp is None:
            tmp = self.path.with_suffix(".tmp")
        with tmp.open("wb") as stream:
            stream.write(self.prefix)
            stream.write(b"]}\n")
        tmp.replace(self.path)


def fit(args, progress=None):
    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    torch.manual_seed(args.seed)
    payload = args.data.read_bytes()
    data = json.loads(payload)
    cue = getattr(args, "cue", None)
    x, y = tensors(data["train"], args.mode, cue)
    valid = tensors(data["validation"], args.mode, cue)
    if {r["seed"] for r in data["train"]} & {r["seed"] for r in data["validation"]}:
        raise ValueError("A scene seed appears in both training and validation")
    fixed = opening_labels(args.mode, data["train"], y)
    validation_labels = opening_labels(args.mode, data["validation"], valid[1])
    outputs = SLOTS if x.ndim == 2 else 2
    model = nn.Sequential(nn.Linear(x.size(-1), args.hidden), nn.Tanh(), nn.Linear(args.hidden, outputs))
    optimizer = torch.optim.Adam(model.parameters(), lr=args.lr)
    config = dict(mode=args.mode, seed=args.seed, hidden=args.hidden, batch=args.batch,
                  lr=args.lr, torch=str(torch.__version__), dataSHA256=hashlib.sha256(payload).hexdigest())
    if cue:
        config["cue"] = cue
    args.out.mkdir(parents=True, exist_ok=True)
    path = args.out / "state.pt"
    if args.resume:
        state = torch.load(path, weights_only=True, map_location="cpu")
        if state["config"] != config or len(state["snapshots"]) > args.epochs + 1:
            raise ValueError("Different data, settings or incompatible target epoch")
        model.load_state_dict(state["model"])
        optimizer.load_state_dict(state["optimizer"])
        torch.set_rng_state(state["rng"])
    else:
        state = dict(id=str(time_ns()), config=config, seconds=0., cpuSeconds=0.,
                     snapshots=[evaluate(model, valid, 0, labels=validation_labels)])

    history = state["snapshots"]
    run_id = state["id"]
    steps = args.out / "steps.json"
    # A callback can retain and mutate earlier snapshots. Only cache private history.
    writer = StepWriter(steps, run_id) if progress is None else None

    def announce():
        epoch = history[-1]["epoch"]
        if writer is None:
            publish(steps, dict(id=run_id, snapshots=history))
        else:
            writer.publish(history)
        if progress:
            progress(history[-1])
        if args.live:
            publish(args.out / "live.json", dict(id=run_id, epoch=epoch, total=args.epochs,
                    mode=args.mode, seed=args.seed, time=int(time() * 1000)))
            if epoch < args.epochs and args.interval:
                sleep(args.interval)

    announce()
    for epoch in range(len(history), args.epochs + 1):
        wall, cpu = perf_counter(), process_time()
        # One policy improvement step. Freeze all labels before shuffling.
        with torch.no_grad():
            labels = targets(model(x), y) if fixed is None else fixed
        batches, norms = [], []
        for idx in torch.randperm(len(x)).split(args.batch):
            loss = LOSS(model(x[idx]), labels[idx])
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            # Record one scalar per update without retaining the live Adam trace.
            norms.append(nn.utils.get_total_norm([p.grad for p in model.parameters()]).item())
            optimizer.step()
            if args.live:
                # Loss and gradient are pre-update. Weights and validation hits
                # describe the result of applying this Adam step.
                after = evaluate(model, valid, epoch, labels=validation_labels)
                def flatten(key):
                    values = (p.grad if key == "gradient" else optimizer.state[p][key]
                              for p in model.parameters())
                    return torch.cat([v.flatten() for v in values]).tolist()

                step = optimizer.state[model[0].weight]["step"].item()
                batches.append(dict(step=int(step), indices=idx.tolist(), loss=loss.item(),
                                    gradient=flatten("gradient"), m=flatten("exp_avg"),
                                    v=flatten("exp_avg_sq"), weights=after["weights"], hits=after["hits"]))

        history.append(dict(evaluate(model, valid, epoch, labels=validation_labels), gradient=sum(norms) / len(norms)))
        state["seconds"] += perf_counter() - wall
        state["cpuSeconds"] += process_time() - cpu
        state.update(rng=torch.get_rng_state(), model=model.state_dict(), optimizer=optimizer.state_dict())
        if args.live:
            publish(args.out / f"updates-{epoch}.json", dict(id=run_id, epoch=epoch, lr=args.lr, batches=batches))
        tmp = path.with_suffix(".tmp")
        torch.save(state, tmp)
        tmp.replace(path)
        announce()

    best = max(history[1:], key=lambda s: (s["reception"], -s["bce"]))
    for name, score in (("untrained", history[0]), ("early", history[1]), ("best", best)):
        publish(args.out / f"{name}.json", score["weights"])

    def summary(score):
        return dict(epoch=score["epoch"], reception=score["reception"], bce=score["bce"],
                    expiries=score["stops"].count(SLOTS))

    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / (2**20 if sys.platform == "darwin" else 1024)
    metrics = dict(config=config, epochs=args.epochs, train=len(x), validation=len(valid[0]),
                   untrained=summary(history[0]), early=summary(history[1]), best=summary(best),
                   last=summary(history[-1]), seconds=state["seconds"], cpuSeconds=state["cpuSeconds"],
                   peakMiB=peak)
    publish(args.out / "metrics.json", metrics)
    print(json.dumps(metrics), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--mode", choices=["repeated", "snapshot", "direct", "change", "imitate"], default="repeated")
    parser.add_argument("--cue", choices=["current", "projected"], help="Additional opening distance in metres")
    parser.add_argument("--seed", type=int, default=17)
    parser.add_argument("--hidden", type=int, default=16)
    parser.add_argument("--epochs", type=int, default=40)
    parser.add_argument("--batch", type=int, default=128)
    parser.add_argument("--lr", type=float, default=.01)
    parser.add_argument("--resume", action="store_true", help="Continue to --epochs total")
    parser.add_argument("--live", action="store_true", help="Publish live.json and per-update traces")
    parser.add_argument("--interval", type=float, default=0, help="Seconds per live epoch")
    args = parser.parse_args()
    if min(args.epochs, args.batch, args.hidden) < 1 or args.lr <= 0 or args.interval < 0:
        parser.error("Expected positive settings and a nonnegative display interval")
    fit(args)
