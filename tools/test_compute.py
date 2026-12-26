import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

SCRIPT = Path(__file__).with_name("compute.py").resolve()


class Admission(unittest.TestCase):
    def setUp(self):
        home = tempfile.TemporaryDirectory()
        self.addCleanup(home.cleanup)
        self.env = dict(os.environ, HOME=home.name, RL_WORKERS="4", OMP_NUM_THREADS="8")
        self.env.pop("FM_COMPUTE_SLOT", None)
        self.env.pop("FM_COMPUTE_WAIT", None)
        self.a, self.b = (Path(home.name) / name for name in ("checkout-a", "checkout-b"))
        self.a.mkdir()
        self.b.mkdir()

    def run_slot(self, *args):
        return subprocess.run([sys.executable, SCRIPT, *args], cwd=self.b, env=self.env,
                              capture_output=True, text=True, timeout=5)

    def holder(self):
        code = "console.log('ready'); process.stdin.resume()"
        proc = subprocess.Popen([sys.executable, SCRIPT, "--", "node", "-e", code], cwd=self.a,
                                stdin=subprocess.PIPE, stdout=subprocess.PIPE, env=self.env, text=True)
        self.addCleanup(proc.__exit__, None, None, None)
        self.assertEqual(proc.stdout.readline().strip(), "ready")
        return proc

    def test_timeout_never_runs_and_killed_holder_releases_slot(self):
        owner = self.holder()
        self.assertIn(str(owner.pid), self.run_slot("--status").stdout)
        for wait in ("0", ".05"):
            result = self.run_slot("--wait", wait, "--", sys.executable, "-c", "open('ran', 'w').close()")
            self.assertEqual(result.returncode, 75)
            self.assertIn("not started", result.stderr)
            self.assertFalse((self.b / "ran").exists())
        owner.kill()
        owner.wait(timeout=5)
        self.assertEqual(self.run_slot("--status").stdout.strip(), "idle")

    def test_wait_then_preserve_arguments_limits_and_exit_code(self):
        owner = self.holder()
        code = "import os,sys;print(sys.argv[1],os.environ['RL_WORKERS'],os.environ['OMP_NUM_THREADS']);sys.exit(7)"
        with subprocess.Popen([sys.executable, SCRIPT, "--wait", "2", "--", sys.executable, "-c", code, "two words"],
                              cwd=self.b, env=self.env, stderr=subprocess.PIPE, stdout=subprocess.PIPE, text=True) as p:
            self.assertIn("waiting", p.stderr.readline())
            owner.stdin.close()
            output, err = p.communicate(timeout=5)
            self.assertEqual((p.returncode, output.strip()), (7, "two words 1 1"))
            self.assertIn("admitted", err)

    def test_wrapped_command_wait_and_explicit_override(self):
        owner = self.holder()
        self.env["FM_COMPUTE_WAIT"] = "0"
        skipped = self.run_slot("--", "true")
        self.assertEqual(skipped.returncode, 75)
        self.assertIn("wait limit 0s", skipped.stderr)
        self.assertIn("since admission", self.run_slot("--status").stdout)
        for invalid in ("bad", "inf", "-1", "86401"):
            self.env["FM_COMPUTE_WAIT"] = invalid
            self.assertEqual(self.run_slot("--", "true").returncode, 2)
        self.assertIn(str(owner.pid), self.run_slot("--status").stdout)
        owner.stdin.close()
        owner.wait(timeout=5)
        self.assertEqual(self.run_slot("--wait", "1", "--", "true").returncode, 0)

    def test_launch_failure_and_nested_invocation(self):
        self.assertEqual(self.run_slot("--", "missing-fm-program").returncode, 127)
        nested = self.run_slot("--", sys.executable, SCRIPT, "--", "true")
        self.assertEqual(nested.returncode, 2)
        self.assertIn("already inside", nested.stderr)
        self.assertEqual(self.run_slot("--wait", "nan", "--", "true").returncode, 2)
