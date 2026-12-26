"""JSON-lines workers and usage accounting for the two finishing studies."""
import json
import subprocess
import time
from contextlib import ExitStack
from pathlib import Path

from bridge import REPO


class Worker:
    def __init__(self, entry: Path):
        self.proc = subprocess.Popen(["nice", "-n", "10", "node", "--no-warnings", str(entry)], cwd=REPO,
                                     stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True, bufsize=1)
        self.next = 0
        self.cpu = 0.0

    def call(self, op: str, **fields):
        self.next += 1
        self.proc.stdin.write(json.dumps({"id": self.next, "op": op, **fields}) + "\n")
        self.proc.stdin.flush()
        line = self.proc.stdout.readline()
        if not line:
            raise RuntimeError("drill worker exited")
        reply = json.loads(line)
        if reply["id"] != self.next:
            raise RuntimeError("Unexpected drill response ID")
        if "error" in reply:
            raise RuntimeError(reply["error"])
        self.cpu += reply["ms"] / 1000
        return reply["result"]

    def close(self):
        try:
            self.proc.stdin.close()
        except OSError:
            pass
        self.proc.terminate()
        try:
            self.proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            self.proc.kill()
            self.proc.wait()
        self.proc.stdout.close()


class Session:
    def __init__(self, label: str, entry: Path, budget: float, usage: Path, workers: int | None = None):
        self.usage = usage
        self.fields = {"label": label}
        if workers is not None:
            self.fields["workers"] = workers
        self.chances = self.decisions = 0
        self.seconds = 0.0
        self.workers = []
        with ExitStack() as stack:
            for _ in range(1 if workers is None else workers):
                worker = Worker(entry)
                stack.callback(worker.close)
                self.workers.append(worker)
            self.started = time.monotonic()
            self.spec = self.call("spec")
            if abs(self.spec["budget"] - budget) > 1e-9:
                raise RuntimeError("The leg budget in drill.ts changed")
            self.resources = stack.pop_all()

    def call(self, op: str, **fields):
        return self.workers[0].call(op, **fields)

    def count(self, rows):
        self.chances += len(rows)
        self.seconds += sum(r["seconds"] for r in rows)
        self.decisions += sum(r["decisions"] for r in rows)

    def close(self):
        with self.resources:
            self.usage.parent.mkdir(parents=True, exist_ok=True)
            with self.usage.open("a") as f:
                f.write(json.dumps({**self.fields, "chances": self.chances, "simulatedSeconds": round(self.seconds, 1),
                                    "decisions": self.decisions, "workerCpuSeconds": round(sum(w.cpu for w in self.workers), 1),
                                    "wallSeconds": round(time.monotonic() - self.started, 1)}) + "\n")

    def __enter__(self):
        return self

    def __exit__(self, *_):
        self.close()
