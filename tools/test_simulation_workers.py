"""Exercise the two standalone research launchers without training or simulating."""
import json
import os
from pathlib import Path
import runpy
import shutil
import subprocess
import sys
import tempfile
import threading
import unittest
from unittest.mock import Mock, patch

ROOT = Path(__file__).resolve().parents[1]


@patch.dict(os.environ, FM_COMPUTE_SLOT="1", RL_WORKERS="4")
class SimulationWorkers(unittest.TestCase):
    def test_release_samples_missing_blocks_inline_once(self):
        with patch.dict(sys.modules, torch=Mock()):
            train = runpy.run_path(str(ROOT / "research/small-match/release/train.py"))
        seeds = train["ORDER"][:16]
        calls = []

        def run(cmd, *, stdout, check, input=None):
            self.assertIs(threading.current_thread(), threading.main_thread())
            self.assertTrue(check)
            if input is not None:
                return subprocess.CompletedProcess(cmd, 0, stdout=input)
            first, count = map(int, cmd[2:4])
            calls.append((first, count))
            for seed in range(first, first + count):
                stdout.write((json.dumps(dict(seed=seed, entries=[])) + "\n").encode())

        data = {}
        with tempfile.TemporaryDirectory() as tmp, patch.object(subprocess, "run", run):
            train["collect"](Path(tmp), data, seeds)
            train["collect"](Path(tmp), data, seeds)
        self.assertEqual(calls, [(80, 8), (224, 8)])
        self.assertEqual(list(data), sorted(seeds))

    def test_matched_expands_both_halves_on_the_main_thread(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            script = Path("research/intelligence/stopping/matched.ts")
            (root / script.parent).mkdir(parents=True)
            shutil.copyfile(ROOT / script, root / script)
            (root / "package.json").write_text('{"type":"module"}')
            (root / "src").mkdir()
            (root / "src/stopping.ts").write_text("export const trainingRuns = [0, 1], defenseFor = () => 0")
            (root / "src/timing-traces.ts").write_text("""
                import { isMainThread } from 'node:worker_threads'
                export function scanTimings(seed, ticks) {
                  if (!isMainThread) throw Error('Unexpected simulation worker')
                  return { x: [[seed]], y: [ticks] }
                }
            """)
            out = root / "artifacts/stopping"
            out.mkdir(parents=True)
            train = [dict(seed=i, runTicks=0, x=[[i]], y=[0]) for i in range(101000, 105000)]
            (out / "data.json").write_text(json.dumps(dict(train=train, validation=[None] * 800)))
            subprocess.run(["node", script], cwd=root, check=True)
            rows = json.loads((out / "matched.json").read_text())["train"]
            self.assertEqual(rows, [dict(row, runTicks=t, y=[t]) for row in train for t in (0, 1)])
