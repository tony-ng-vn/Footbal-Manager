"""One durable PPO iteration. Logs and policy exports can be rebuilt after a stop."""
import json
import tempfile
from contextlib import contextmanager
from pathlib import Path

import torch


@contextmanager
def atomic(path):
    with tempfile.NamedTemporaryFile(dir=path.parent, delete=False) as stream:
        pending = Path(stream.name)
    try:
        yield pending
        pending.replace(path)
    finally:
        pending.unlink(missing_ok=True)


class Checkpoint:
    def __init__(self, learner, directory, args, export, *, log=None, net=None):
        self.learner = learner
        self.model, self.key = (net, "net") if net is not None else (learner.actor, "actor")
        self.file = directory / "state.pt"
        self.log = log or directory / "training.jsonl"
        self.args = vars(args).copy()
        self.export = export
        self.history = []
        self.games, self.cpu = 0, 0.
        config = directory / "config.json"
        lines = self.log.read_text().splitlines() if self.log.exists() else []
        if not self.file.exists():
            if lines:
                raise ValueError(f"Found {self.log} without a checkpoint. Choose a new run name.")
            with atomic(config) as path:
                path.write_text(json.dumps(self.args, indent=1))
            self.publish(self.args)
            return

        state = torch.load(self.file, map_location="cpu", weights_only=True)
        # Older release and off-ball runs kept their settings in a separate file.
        saved = state["args"] if "args" in state else json.loads(config.read_text())
        limit = "iters" if "iters" in saved else "iterations"
        changed = saved.keys() ^ self.args.keys()
        changed.update(k for k in saved.keys() & self.args.keys() if saved[k] != self.args[k])
        if limit in self.args and self.args[limit] >= saved[limit] and saved.get("std_end") in (None, saved.get("std")):
            changed.discard(limit)
        if changed:
            raise ValueError(f"Resume settings changed: {', '.join(sorted(changed))}")

        rows = [json.loads(line) for line in lines]
        # A legacy checkpoint must have its original log. New ones can repair a missing suffix.
        self.history = state.get("history", rows)
        if (self.iteration != state["iteration"] or rows != self.history[:len(rows)]
                or any(row["iteration"] != i for i, row in enumerate(self.history, 1))):
            raise ValueError(f"Conflicting training log and checkpoint in {directory}")
        self.model.load_state_dict(state[self.key])
        learner.critic.load_state_dict(state["critic"])
        learner.opt.load_state_dict(state["opt"])
        learner.generator.set_state(state["generator"])
        self.games, self.cpu = state.get("games", 0), state.get("cpu", 0.)
        self.publish(saved)
        print(f"resuming {directory} at iteration {self.iteration}", flush=True)

    @property
    def iteration(self):
        return len(self.history)

    def publish(self, settings):
        output = self.export(self.iteration, settings)
        if output is not None:
            target, content = output
            with atomic(target) as path:
                path.write_text(content)
        if self.history:
            with atomic(self.log) as path:
                path.write_text("".join(json.dumps(row) + "\n" for row in self.history))

    def commit(self, row, **counters):
        if row["iteration"] != self.iteration + 1:
            raise ValueError("Expected the next training iteration")
        learner = self.learner
        history = [*self.history, row]
        with atomic(self.file) as path:
            torch.save({self.key: self.model.state_dict(), "critic": learner.critic.state_dict(),
                        "opt": learner.opt.state_dict(), "generator": learner.generator.get_state(),
                        "iteration": row["iteration"], "history": history, "args": self.args, **counters}, path)
        self.history = history
        self.publish(self.args)
