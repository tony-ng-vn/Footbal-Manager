"""The light diagnostics must describe actual updates, including after a restart."""
import json
import math
import sys
import unittest
from contextlib import chdir, redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace
from unittest.mock import patch

import torch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from intelligence import train as watch
from intelligence.stopping.train import evaluate, fit, opening_labels, tensors
from sweep import decision_counts


class TrainingTest(unittest.TestCase):
    def test_watch_encodes_each_snapshot_once_and_announces_complete_history(self):
        rows = watch.tensors([dict(x=[1] * 6, y=[0, 1])] * 2)
        args = SimpleNamespace(hidden=16, lr=.01, batch=2, epochs=2, live=True, interval=0,
                               resume=False, out=Path("."), run_id="watch.17")
        replace = Path.replace
        published = []

        def record(tmp, path):
            if path.suffix == ".json":
                self.assertEqual(tmp, path.with_name("live.watch.17.tmp"))
                published.append(path.name)
                if path.name == "live.json":
                    epoch = json.loads(tmp.read_bytes())["epoch"]
                    steps = json.loads(path.with_name("steps.json").read_bytes())
                    self.assertEqual(steps["id"], args.run_id)
                    self.assertEqual([s["epoch"] for s in steps["snapshots"]], list(range(epoch + 1)))
            return replace(tmp, path)

        with TemporaryDirectory() as root, chdir(root), redirect_stdout(StringIO()), \
                patch.object(Path, "replace", record), patch.object(json, "dumps", wraps=json.dumps) as encode:
            watch.fit(args, {}, 17, rows, rows)
        snapshots = [call.args[0] for call in encode.call_args_list if isinstance(call.args[0], dict)
                     and "decisions" in call.args[0]]
        self.assertEqual([s["epoch"] for s in snapshots], [0, 1, 2])
        self.assertEqual(published, ["steps.json", "live.json", "updates-1.json", "steps.json",
                                     "live.json", "updates-2.json", "steps.json", "live.json"])

    def test_opportunities_separate_a_late_attempt_from_an_expiry_and_a_rescue(self):
        rows = [dict(y=[0, 0, 1] + [0] * 8, teacher=2) for _ in range(4)]
        rows.append(dict(y=[1] + [0] * 10, teacher=0))
        self.assertEqual(decision_counts(rows, [0, 1, 2, 11, 2]),
                         dict(received=1, won=1, lost=1, delayed=3, expiry=1, tried=2, agreed=1))

    def test_imitation_teaches_an_opening_plan_even_when_the_pass_fails(self):
        rows = [dict(seed=i, x=[[1] * 6] * 11, y=[0] * 11, teacher=4) for i in range(8)]
        x, y = tensors(rows, "imitate")
        self.assertEqual(tuple(x.shape), (8, 6))
        self.assertEqual(int(y.sum()), 0)
        with TemporaryDirectory() as tmp, redirect_stdout(StringIO()):
            root = Path(tmp)
            data = root / "data.json"
            data.write_text(json.dumps(dict(train=rows[:6], validation=rows[6:])))
            args = SimpleNamespace(seed=17, mode="imitate", hidden=8, batch=6, lr=.1, data=data,
                                   resume=False, live=False, interval=0, out=root, epochs=10)
            fit(args)
            last = json.loads((root / "steps.json").read_bytes())["snapshots"][-1]
            self.assertEqual(last["stops"], [4, 4])
            self.assertEqual(last["hits"], "00")
            del rows[0]["teacher"]
            data.write_text(json.dumps(dict(train=rows[:6], validation=rows[6:])))
            with self.assertRaisesRegex(ValueError, "demonstration"):
                fit(args)

    def test_change_target_compares_with_now_but_counts_real_receptions(self):
        rows = [dict(x=[[1] * 6] + [[9] * 6] * 10, y=[a, b] + [0] * 9)
                for a, b in [(0, 1), (1, 0), (1, 1), (0, 0)]]
        x, y = tensors(rows, "change")
        self.assertTrue(torch.equal(x, torch.ones(4, 6)))
        model = torch.nn.Sequential(torch.nn.Linear(6, 2), torch.nn.Tanh(), torch.nn.Linear(2, 11))
        with torch.no_grad():
            model[2].weight.zero_()
            model[2].bias.zero_()
            model[2].bias[1] = 1
        labels = opening_labels("change", rows, y)
        self.assertEqual(labels[:, 0].tolist(), [.5] * 4)
        self.assertEqual(labels[:, 1].tolist(), [1, 0, .5, .5])
        result = evaluate(model, (x, y), 1, labels=labels)
        self.assertEqual(result["hits"], "1010")

    def tiny_fit(self):
        root = Path(self.enterContext(TemporaryDirectory()))
        self.enterContext(redirect_stdout(StringIO()))
        rows = [dict(seed=i, x=[[i / 7] * 6] * 11, y=[(i+t) % 2 for t in range(11)])
                for i in range(7)]
        data = root / "data.json"
        data.write_text(json.dumps(dict(train=rows[:5], validation=rows[5:])))
        return SimpleNamespace(seed=17, mode="repeated", hidden=4, batch=2, lr=.01, data=data,
                               resume=False, live=True, interval=0, out=root / "live", epochs=2)

    def test_steps_recover_from_checkpoint_after_interrupted_publication(self):
        args = self.tiny_fit()
        steps = args.out / "steps.json"
        replace = Path.replace
        versions = []

        def record(tmp, path):
            if path == steps:
                versions.append(tmp.read_bytes())
                if len(versions) == 2:
                    raise OSError("interrupted")
            return replace(tmp, path)

        with patch.object(Path, "replace", record):
            with self.assertRaisesRegex(OSError, "interrupted"):
                fit(args)
            self.assertEqual(steps.read_bytes(), versions[0])
            args.resume = True
            fit(args)
        state = torch.load(args.out / "state.pt", weights_only=True)
        expected = [dict(id=state["id"], snapshots=state["snapshots"][:n]) for n in (1, 2, 2, 3)]
        self.assertEqual(versions, [(json.dumps(v, allow_nan=False, separators=(",", ":")) + "\n").encode()
                                    for v in expected])
        self.assertEqual(steps.read_bytes(), versions[-1])

    def test_progress_sees_published_steps_and_can_edit_previous_snapshots(self):
        args = self.tiny_fit()
        seen = []

        def progress(snapshot):
            seen.append(snapshot)
            self.assertEqual(json.loads((args.out / "steps.json").read_bytes())["snapshots"], seen)
            seen[0]["note"] = snapshot["epoch"]

        fit(args, progress)
        self.assertEqual([s["epoch"] for s in seen], [0, 1, 2])

    def test_epoch_norm_and_resumed_weights_match_full_trace(self):
        args = self.tiny_fit()
        fit(args)
        full = json.loads((args.out / "steps.json").read_bytes())["snapshots"]
        batches = json.loads((args.out / "updates-1.json").read_bytes())["batches"]
        self.assertAlmostEqual(full[1]["gradient"],
                               sum(math.hypot(*b["gradient"]) for b in batches) / len(batches))
        args.out, args.live, args.epochs = args.out.parent / "light", False, 1
        fit(args)
        args.resume, args.epochs = True, 2
        fit(args)
        self.assertEqual(full, json.loads((args.out / "steps.json").read_bytes())["snapshots"])
        self.assertFalse(list(args.out.glob("updates-*")))
        args.data.write_bytes(args.data.read_bytes() + b"\n")
        with self.assertRaisesRegex(ValueError, "Different data"):
            fit(args)


if __name__ == "__main__":
    unittest.main()
