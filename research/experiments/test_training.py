"""The light diagnostics must describe actual updates, including after a restart."""
import json
import math
import sys
import unittest
from contextlib import redirect_stdout
from io import StringIO
from pathlib import Path
from tempfile import TemporaryDirectory
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from intelligence.stopping.train import fit


class TrainingTest(unittest.TestCase):
    def test_epoch_norm_and_resumed_weights_match_full_trace(self):
        with TemporaryDirectory() as tmp, redirect_stdout(StringIO()):
            root = Path(tmp)
            rows = [dict(seed=i, x=[[i / 7] * 6] * 11, y=[(i+t) % 2 for t in range(11)])
                    for i in range(7)]
            data = root / "data.json"
            data.write_text(json.dumps(dict(train=rows[:5], validation=rows[5:])))
            args = SimpleNamespace(seed=17, mode="repeated", hidden=4, batch=2, lr=.01, data=data,
                                   resume=False, live=True, interval=0, out=root / "live", epochs=2)
            fit(args)
            full = json.loads((args.out / "steps.json").read_bytes())["snapshots"]
            batches = json.loads((args.out / "updates-1.json").read_bytes())["batches"]
            self.assertAlmostEqual(full[1]["gradient"],
                                   sum(math.hypot(*b["gradient"]) for b in batches) / len(batches))
            args.out, args.live, args.epochs = root / "light", False, 1
            fit(args)
            args.resume, args.epochs = True, 2
            fit(args)
            self.assertEqual(full, json.loads((args.out / "steps.json").read_bytes())["snapshots"])
            self.assertFalse(list(args.out.glob("updates-*")))
            data.write_bytes(data.read_bytes() + b"\n")
            with self.assertRaisesRegex(ValueError, "Different data"):
                fit(args)


if __name__ == "__main__":
    unittest.main()
