"""Experiment 001. Fit one reception logit per candidate action on CPU."""

import argparse
import hashlib
import json
import resource
import sys
from pathlib import Path
from time import perf_counter, process_time, time, sleep

import torch
from torch import nn


def tensors(rows):
    # Neither seeds nor replay metadata enter the model.
    x, y = (torch.tensor([row[key] for row in rows], dtype=torch.float32) for key in ("x", "y"))
    if x.ndim != 2 or y.ndim != 2 or not torch.isfinite(x).all() or not ((y == 0) | (y == 1)).all():
        raise ValueError("Expected finite feature vectors and a binary outcome per action")
    return x, y


def export(model):
    # Linear layers store one row per output unit. Match Lab applies tanh
    # between layers and selects the largest output (first on ties).
    return {key: param.detach().tolist() for key, param in
            zip(("w1", "b1", "w2", "b2"), model.parameters(), strict=True)}


@torch.no_grad()
def evaluate(model, valid, epoch):
    x, y = valid
    logits = model(x)
    # Each action can independently succeed or fail, including both or neither.
    bce = nn.functional.binary_cross_entropy_with_logits(logits, y)
    choice = logits.argmax(dim=1)
    received = y[torch.arange(len(x)), choice].mean()
    return dict(epoch=epoch, reception=received.item(), bce=bce.item(),
                actions=choice.bincount(minlength=y.size(1)).tolist())


def rank(metrics):
    return metrics["reception"], -metrics["bce"]


def fit(args, config, seed, train, valid):
    torch.manual_seed(seed)
    x, y = train
    model = nn.Sequential(nn.Linear(x.size(1), args.hidden), nn.Tanh(), nn.Linear(args.hidden, y.size(1)))
    optimizer = torch.optim.Adam(model.parameters(), lr=args.lr)
    path = args.out / f"seed-{seed}.pt"
    if args.resume and path.exists():
        state = torch.load(path, weights_only=True, map_location="cpu")
        if state["config"] != config or state["epoch"] > args.epochs:
            raise ValueError(f"Incompatible checkpoint {path}. Check data, parameters and target epochs.")
        model.load_state_dict(state["model"])
        optimizer.load_state_dict(state["optimizer"])
        torch.set_rng_state(state["rng"])
    else:
        state = dict(config=config, epoch=0, seconds=0., cpuSeconds=0.,
                     metrics={"untrained": evaluate(model, valid, 0)}, weights={"untrained": export(model)})

    metrics, weights = state["metrics"], state["weights"]
    snapshots = []
    batches = []
    if args.live:
        if __package__:
            from .stopping.train import StepWriter
        else:
            from stopping.train import StepWriter
        live = Path("artifacts/intelligence/live.json")
        steps = StepWriter(live.with_name("steps.json"), args.run_id)

    @torch.no_grad()
    def validation_state():
        x, y = valid
        choice = model(x).argmax(dim=1)
        received = y[torch.arange(len(x)), choice]
        if not torch.equal(received[::2], received[1::2]):
            raise ValueError("Expected paired symmetric validation starts")
        bits = lambda values: "".join(map(str, values[::2].int().tolist()))
        return dict(hits=bits(received), decisions=bits(choice), weights=export(model))

    @torch.no_grad()
    def record_batch(idx, loss):
        # Read the actual gradients and Adam buffers after the optimizer step.
        params = list(model.parameters())
        def flatten(tensors):
            return torch.cat([t.flatten() for t in tensors]).tolist()
        buffers = [optimizer.state[p] for p in params]
        batches.append(dict(**validation_state(), loss=loss.item(), indices=idx.tolist(),
                            step=int(buffers[0]["step"].item()),
                            gradient=flatten(p.grad for p in params),
                            m=flatten(b["exp_avg"] for b in buffers),
                            v=flatten(b["exp_avg_sq"] for b in buffers)))

    @torch.no_grad()
    def publish(score):
        if not args.live:
            return
        live.parent.mkdir(parents=True, exist_ok=True)
        tmp = live.with_suffix(f".{args.run_id}.tmp")
        rates = state.setdefault("rates", [])
        rates.append(score["reception"])
        snapshots.append(dict(**score, **validation_state()))
        if batches:
            write(tmp, dict(id=args.run_id, lr=args.lr, batches=batches))
            tmp.replace(live.with_name(f"updates-{score['epoch']}.json"))
            batches.clear()
        steps.publish(snapshots, tmp=tmp)
        write(tmp, dict(**score, weights=export(model), total=args.epochs,
                        rates=rates, id=args.run_id, time=int(time()*1000)))
        tmp.replace(live)
        if score["epoch"] < args.epochs:
            sleep(args.interval)  # Allow a full pass to play between checkpoints.

    if state["epoch"] == 0:
        publish(metrics["untrained"])
    for epoch in range(state["epoch"] + 1, args.epochs + 1):
        wall, cpu = perf_counter(), process_time()
        for idx in torch.randperm(len(x)).split(args.batch):
            # Both counterfactuals for each start stay in the same update.
            logits = model(x[idx])
            loss = nn.functional.binary_cross_entropy_with_logits(logits, y[idx])
            optimizer.zero_grad(set_to_none=True)
            loss.backward()
            optimizer.step()
            if args.live:
                record_batch(idx, loss)

        score = evaluate(model, valid, epoch)
        if epoch == 1:
            metrics["early"], weights["early"] = score, export(model)
        if "best" not in metrics or rank(score) > rank(metrics["best"]):
            metrics["best"], weights["best"] = score, export(model)
        metrics["last"] = score
        state["seconds"] += perf_counter() - wall
        state["cpuSeconds"] += process_time() - cpu
        state.update(epoch=epoch, model=model.state_dict(), optimizer=optimizer.state_dict(),
                     rng=torch.get_rng_state())
        publish(score)
        # Keep one complete epoch per seed even on interruption.
        tmp = path.with_suffix(".tmp")
        torch.save(state, tmp)
        tmp.replace(path)

    row = dict(seed=seed, **metrics, seconds=state["seconds"], cpuSeconds=state["cpuSeconds"])
    print(json.dumps(row), flush=True)
    return row, weights


def write(path, data):
    path.write_text(json.dumps(data, allow_nan=False, separators=(",", ":")) + "\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, required=True)
    parser.add_argument("--out", type=Path, required=True)
    parser.add_argument("--seeds", type=int, nargs="+", default=[17, 41, 73])
    parser.add_argument("--hidden", type=int, default=16)
    parser.add_argument("--batch", type=int, default=128)
    parser.add_argument("--lr", type=float, default=.01)
    parser.add_argument("--epochs", type=int, default=60)
    parser.add_argument("--resume", action="store_true", help="Continue to --epochs total, per seed")
    parser.add_argument("--live", action="store_true", help="Stream a single fresh symmetric fit to watch.html")
    parser.add_argument("--interval", type=float, default=3, help="Seconds per live checkpoint")
    args = parser.parse_args()
    if args.live:
        if args.interval < 0 or args.hidden != 16:
            parser.error("Live display requires 16 units and a nonnegative interval")
        if len(args.seeds) != 1 or args.resume:
            parser.error("Use one seed without resume for live training")
        args.run_id = str(time())
    if min(args.hidden, args.batch, args.epochs) < 1 or args.lr <= 0:
        parser.error("Hidden size, batch size, epochs and learning rate must be positive")
    if len(set(args.seeds)) != len(args.seeds):
        parser.error("Training seeds must be unique")

    torch.set_num_threads(1)
    torch.use_deterministic_algorithms(True)
    wall, cpu = perf_counter(), process_time()
    args.out.mkdir(parents=True, exist_ok=True)
    payload = args.data.read_bytes()
    if args.live and args.data.name != "symmetric.json":
        parser.error("The visualizer expects symmetric.json")
    data = json.loads(payload)
    train, valid = tensors(data["train"]), tensors(data["validation"])
    config = dict(torch=str(torch.__version__), dataSHA256=hashlib.sha256(payload).hexdigest(),
                  hidden=args.hidden, batch=args.batch, lr=args.lr)
    runs = []
    for seed in args.seeds:
        row, weights = fit(args, config, seed, train, valid)
        runs.append((row, weights))
        write(args.out / f"seed-{seed}.json", weights["best"])

    winner, selected = max(runs, key=lambda pair: rank(pair[0]["best"]))
    for stage, weights in selected.items():
        write(args.out / f"{stage}.json", weights)
    peak = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss / (2**20 if sys.platform == "darwin" else 1024)
    report = dict(config=config, epochs=args.epochs, train=len(train[0]), validation=len(valid[0]),
                  winner=winner["seed"], runs=[row for row, _ in runs], peakMiB=peak,
                  elapsedSeconds=perf_counter() - wall, cpuSeconds=process_time() - cpu)
    write(args.out / "metrics.json", report)
    print(f'Selected seed {report["winner"]}, epoch {winner["best"]["epoch"]}, peak {peak:.1f} MiB')


if __name__ == "__main__":
    main()
