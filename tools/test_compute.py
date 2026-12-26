import fcntl
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

if __package__:
    from . import compute
else:
    import compute

SCRIPT = Path(__file__).with_name("compute.py").resolve()


class Capacity(unittest.TestCase):
    @patch.object(os, "process_cpu_count", return_value=8, create=True)
    @patch.object(os, "getloadavg", return_value=(1, 1, 1))
    def test_capacity_probes_fail_closed(self, load, cpus):
        with patch.object(sys, "platform", "darwin"), patch.object(subprocess, "check_output") as level:
            level.return_value = b"1\n"
            self.assertTrue(compute.headroom())
            load.return_value = (6, 1, 1)
            self.assertFalse(compute.headroom())
            load.return_value = (1, 1, 1)
            cpus.return_value = 3
            self.assertFalse(compute.headroom())
            cpus.return_value = 8
            level.return_value = b"2\n"
            self.assertFalse(compute.headroom())
            self.assertEqual(compute.memory_state(), "limited")
            level.return_value = b"4"
            self.assertEqual(compute.memory_state(), "critical")
            level.side_effect = OSError()
            self.assertFalse(compute.headroom())
        with patch.object(sys, "platform", "linux"), patch.object(Path, "exists", return_value=False), \
                patch.object(Path, "read_text") as info:
            info.return_value = "MemAvailable: 4194304 kB"
            self.assertTrue(compute.headroom())
            info.return_value = "MemAvailable: 1024 kB"
            self.assertFalse(compute.headroom())
            self.assertEqual(compute.memory_state(), "critical")
            with patch.object(Path, "exists", return_value=True):
                info.return_value = "200000 100000"
                self.assertFalse(compute.headroom())
                info.side_effect = ["MemAvailable: 8388608 kB", str(2**31), str(2**30 + 1)]
                self.assertEqual(compute.memory_state(), "critical")


class Admission(unittest.TestCase):
    def setUp(self):
        home = tempfile.TemporaryDirectory()
        self.addCleanup(home.cleanup)
        self.env = dict(os.environ, HOME=home.name, RL_WORKERS="4", OMP_NUM_THREADS="8",
                        RAYON_NUM_THREADS="8", GOMAXPROCS="8")
        self.env.pop("FM_COMPUTE_SLOT", None)
        self.env.pop("FM_COMPUTE_WAIT", None)
        self.env.pop("FM_COMPUTE_SERIAL", None)
        self.a, self.b = (Path(home.name) / name for name in ("checkout-a", "checkout-b"))
        self.a.mkdir()
        self.b.mkdir()
        self.capacity(True)

    def capacity(self, available, critical=False):
        # Exercise both branches independently of pressure on the test host.
        script = self.a / "probe.py"
        script.write_text(f"import sys; sys.path.insert(0, {str(SCRIPT.parent)!r})\n"
                          f"import compute; compute.headroom = lambda: {available!r}\n"
                          f"compute.memory_state = lambda: {'critical' if critical else 'normal'!r}\n"
                          "sys.exit(compute.main())")
        self.script = script

    def run_slot(self, *args):
        # Process startup on a loaded host is separate from the in-tool queue deadline.
        return subprocess.run([sys.executable, self.script, *args], cwd=self.b, env=self.env,
                              capture_output=True, text=True, timeout=20)

    def holder(self, *options):
        code = "console.log('ready'); process.stdin.resume()"
        proc = subprocess.Popen([sys.executable, self.script, *options, "--", "node", "-e", code], cwd=self.a,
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
            self.assertEqual(self.run_slot("--status").stdout.strip(), "idle")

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

    def test_checks_can_run_beside_compute_but_not_beside_another_check(self):
        compute = self.holder()
        check = self.holder("--lane", "check")
        status = self.run_slot("--status").stdout
        self.assertIn(f"compute: busy (PID {compute.pid}", status)
        self.assertIn(f"check: busy (PID {check.pid}", status)
        for lane in ("compute", "check", "exclusive"):
            self.assertEqual(self.run_slot("--lane", lane, "--wait", "0", "--", "true").returncode, 75)
        check.kill()
        check.wait(timeout=5)
        self.assertEqual(self.run_slot("--status", "--lane", "check").stdout.strip(), "idle")
        result = self.run_slot("--lane", "check", "--wait", "0", "--", sys.executable, "-c",
                               "import os; print(os.environ['FM_COMPUTE_LANE'], os.environ['RL_WORKERS'])")
        self.assertEqual(result.stdout.strip(), "check 1")
        self.env["FM_COMPUTE_SERIAL"] = "1"
        self.assertEqual(self.run_slot("--lane", "check", "--wait", "0", "--", "true").returncode, 75)

    def test_standalone_scripts_route_without_overriding_explicit_lanes(self):
        self.holder()
        tools = self.b / "tools"
        tools.mkdir()
        script = tools / "compute.py"
        script.write_text(SCRIPT.read_text())
        (tools / "test-related.mjs").write_text("console.log(process.env.FM_COMPUTE_LANE)")
        direct = ["node", "tools/test-related.mjs", "src/view.ts"]
        for options, expected in (([], 0), (["--lane", "compute"], 75), (["--lane", "exclusive"], 75)):
            result = subprocess.run([sys.executable, script, *options, "--wait", "0", "--", *direct],
                                    cwd=self.b, env=self.env, capture_output=True, text=True, timeout=15)
            self.assertEqual(result.returncode, expected, result.stderr)
            if expected == 0:
                self.assertEqual(result.stdout.strip(), "check")
        with patch.object(Path, "cwd", return_value=SCRIPT.parents[1]):
            for target in ("build", "build:incremental", "build:match", "check", "test"):
                self.assertEqual(compute.default_lane(["npm", "run", target]), "check")
            self.assertEqual(compute.default_lane(["npm", "test"]), "check")
            for args in (["npm", "run", "test:browser"], ["npm", "run", "build", "--", "--watch"],
                         ["sh", "-c", "npm test"], ["env", "npm", "test"]):
                self.assertEqual(compute.default_lane(args), "compute")
        with patch.object(Path, "cwd", return_value=self.b):
            self.assertEqual(compute.default_lane(["npm", "test"]), "compute")

    def test_worker_only_is_short_but_still_needs_compute(self):
        with patch.object(Path, "cwd", return_value=SCRIPT.parents[1]):
            prefix = ["npm", "run", "test:eleven", "--"]
            worker = [*prefix, "--seed=42", "--worker-only"]
            self.assertTrue(compute.short_job(worker))
            self.assertEqual(compute.default_lane(worker), "compute")
            self.assertTrue(compute.short_job(["node", "tests/eleven-browser.mjs", "--worker-only"]))
            self.assertTrue(compute.short_job(["npm", "run", "build:match"]))
            for command in (prefix, [*worker, "--full"], ["npm", "test"], ["sh", "-c", "npm run build"]):
                self.assertFalse(compute.short_job(command))

    def test_only_one_request_per_class_contends_for_the_real_slot(self):
        folder = Path(self.env["HOME"]) / ".cache" / "football-match-lab"
        for lane in ("check", "compute", "batch"):
            owner = self.holder("--lane", lane)
            command = [sys.executable, self.script, "--lane", lane, "--short", "--", "true"]
            with subprocess.Popen(command, cwd=self.b, env=self.env, stderr=subprocess.PIPE, text=True) as quick:
                try:
                    self.assertIn("waiting", quick.stderr.readline())
                    for turn in ("normal", "short"):
                        with (folder / f"{lane}-{turn}.lock").open("a+") as slot:
                            self.assertFalse(compute.try_lock(slot))
                    self.assertIn("1 waiting", self.run_slot("--status", "--lane", lane).stdout)
                finally:
                    owner.stdin.close()
                self.assertEqual(quick.wait(timeout=5), 0)
        self.assertEqual(self.run_slot("--status").stdout.strip(), "idle")

    def test_short_and_normal_use_the_same_slot_and_deadline(self):
        for lane in ("compute", "check", "batch"):
            with self.subTest(lane=lane):
                owner = self.holder("--lane", lane)
                for limit in ("0", ".05"):
                    result = self.run_slot("--lane", lane, "--short", "--wait", limit, "--", "true")
                    self.assertEqual(result.returncode, 75)
                owner.stdin.close()
                owner.wait(timeout=5)
                short = self.holder("--lane", lane, "--short")
                self.assertEqual(self.run_slot("--lane", lane, "--wait", "0", "--", "true").returncode, 75)
                short.kill()
                short.wait(timeout=5)
                self.assertEqual(self.run_slot("--lane", lane, "--short", "--wait", "0", "--", "true").returncode, 0)
        self.assertEqual(self.run_slot("--status").stdout.strip(), "idle")

    def test_spare_capacity_allows_one_batch_and_one_regular_job(self):
        self.capacity(True)
        batch = self.holder("--lane", "batch")
        regular = self.holder("--wait", "0")
        status = self.run_slot("--status").stdout
        self.assertIn(f"compute: busy (PID {regular.pid}", status)
        self.assertIn(f"batch: busy (PID {batch.pid}", status)
        for lane in ("batch", "compute", "exclusive"):
            self.assertEqual(self.run_slot("--lane", lane, "--wait", "0", "--", "true").returncode, 75)
        self.assertEqual(self.run_slot("--lane", "check", "--wait", "0", "--", "true").returncode, 0)
        batch.kill()
        batch.wait(timeout=5)
        self.assertEqual(self.run_slot("--lane", "batch", "--wait", "0", "--", "true").returncode, 0)
        self.capacity(False)
        self.assertEqual(self.run_slot("--lane", "batch", "--wait", ".05", "--", "true").returncode, 75)
        regular.stdin.close()
        regular.wait(timeout=5)
        self.assertEqual(self.run_slot("--status").stdout.strip(), "idle")

    def test_exclusive_waiter_blocks_new_heavy_arrivals(self):
        regular = self.holder()
        command = [sys.executable, self.script, "--lane", "exclusive", "--wait", "15", "--", "true"]
        with subprocess.Popen(command, cwd=self.b, env=self.env, stderr=subprocess.PIPE, text=True) as waiter:
            try:
                self.assertIn("waiting", waiter.stderr.readline())
                status = self.run_slot("--status").stdout
                self.assertIn("batch: blocked (heavy admission pending)", status)
                self.assertIn("check: idle", status)
                for limit in ("0", ".05"):
                    result = self.run_slot("--lane", "batch", "--wait", limit, "--", "true")
                    self.assertEqual(result.returncode, 75)
                # Checks are still independent until exclusive owns the heavy gate.
                self.assertEqual(self.run_slot("--lane", "check", "--wait", "0", "--", "true").returncode, 0)
            finally:
                regular.stdin.close()
            self.assertEqual(waiter.wait(timeout=5), 0)
        self.assertEqual(self.run_slot("--status").stdout.strip(), "idle")

    def test_backlogged_exclusive_jobs_leave_admission_for_other_lanes(self):
        owner = self.holder("--lane", "exclusive")
        command = [sys.executable, self.script, "--lane", "exclusive", "--wait", "15", "--", "true"]
        with subprocess.Popen(command, cwd=self.b, env=self.env, stderr=subprocess.PIPE, text=True) as second:
            try:
                self.assertIn("waiting", second.stderr.readline())
                folder = Path(self.env["HOME"]) / ".cache" / "football-match-lab"
                with (folder / "admission.lock").open("a+") as admission:
                    self.assertTrue(compute.try_lock(admission))
                self.assertIn("1 waiting", self.run_slot("--status").stdout)
                self.assertEqual(self.run_slot("--lane", "exclusive", "--wait", "0",
                                               "--", "true").returncode, 75)
            finally:
                owner.stdin.close()
            self.assertEqual(second.wait(timeout=5), 0)
        self.assertEqual(self.run_slot("--status").stdout.strip(), "idle")

    def test_killed_exclusive_waiter_releases_admission(self):
        self.holder()
        command = [sys.executable, self.script, "--lane", "exclusive", "--wait", "15", "--", "true"]
        with subprocess.Popen(command, cwd=self.b, env=self.env, stderr=subprocess.PIPE, text=True) as waiter:
            try:
                self.assertIn("waiting", waiter.stderr.readline())
            finally:
                waiter.kill()
        self.assertEqual(self.run_slot("--lane", "batch", "--wait", "0", "--", "true").returncode, 0)
        self.assertNotIn("waiting", self.run_slot("--status").stdout)

    def test_waiters_recheck_capacity_after_exclusive_job(self):
        # Two independent checkouts blocked on the old gate. Only a fresh
        # decision after the gate opens can safely let both start.
        for recovered in (True, False):
            with self.subTest(recovered=recovered):
                owner = self.holder("--lane", "exclusive")
                flag = self.a / "capacity"
                flag.write_text(str(int(not recovered)))
                script = self.a / "queued.py"
                script.write_text(f"import sys; sys.path.insert(0, {str(SCRIPT.parent)!r})\n"
                                  "import compute\n"
                                  f"compute.headroom = lambda: compute.Path({str(flag)!r}).read_text() == '1'\n"
                                  "compute.memory_state = lambda: 'normal'\n"
                                  "sys.exit(compute.main())")
                with subprocess.Popen([sys.executable, script, "--lane", "batch", "--wait", "15",
                                       "--", "node", "-e", "console.log('ready');process.stdin.resume()"],
                                      cwd=self.b, env=self.env, stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                      stderr=subprocess.PIPE, text=True) as waiter:
                    self.assertIn("waiting", waiter.stderr.readline())
                    flag.write_text(str(int(recovered)))
                    owner.stdin.close()
                    owner.wait(timeout=5)
                    self.assertEqual(waiter.stdout.readline().strip(), "ready")
                    self.assertEqual(self.run_slot("--wait", "0", "--", "true").returncode,
                                     0 if recovered else 75)
                self.assertEqual(self.run_slot("--status").stdout.strip(), "idle")

    def test_pressure_and_legacy_owners_prevent_overlap(self):
        self.capacity(False)
        batch = self.holder("--lane", "batch")
        self.capacity(True)
        self.assertEqual(self.run_slot("--wait", "0", "--", "true").returncode, 75)
        batch.stdin.close()
        batch.wait(timeout=5)
        gate = Path(self.env["HOME"]) / ".cache" / "football-match-lab" / "compute.lock"
        with gate.open("a+") as legacy:
            fcntl.flock(legacy, fcntl.LOCK_EX | fcntl.LOCK_NB)
            self.assertEqual(self.run_slot("--lane", "batch", "--wait", "0", "--", "true").returncode, 75)
        self.holder("--lane", "batch")
        with gate.open("a+") as legacy:
            with self.assertRaises(BlockingIOError):
                fcntl.flock(legacy, fcntl.LOCK_EX | fcntl.LOCK_NB)

    def test_critical_pressure_serializes_checks_and_heavy_jobs(self):
        owner = self.holder("--lane", "check")
        self.capacity(False, critical=True)
        for lane in ("compute", "batch"):
            skipped = self.run_slot("--lane", lane, "--wait", ".05", "--", sys.executable,
                                    "-c", "open('ran', 'w').close()")
            self.assertEqual(skipped.returncode, 75)
            self.assertIn("critical memory", skipped.stderr)
            self.assertFalse((self.b / "ran").exists())
        owner.stdin.close()
        owner.wait(timeout=5)
        critical = self.holder("--lane", "batch", "--wait", "0")
        self.capacity(True)
        self.assertEqual(self.run_slot("--lane", "check", "--wait", "0", "--", "true").returncode, 75)
        critical.stdin.close()
        critical.wait(timeout=5)
        regular = self.holder()
        self.capacity(False, critical=True)
        self.assertEqual(self.run_slot("--lane", "check", "--wait", "0", "--", "true").returncode, 75)
        self.capacity(True)
        self.assertEqual(self.run_slot("--lane", "check", "--wait", "0", "--", "true").returncode, 0)
        regular.stdin.close()
        regular.wait(timeout=5)
        self.assertEqual(self.run_slot("--status").stdout.strip(), "idle")

    def test_exclusive_blocks_both_and_releases_partial_reservations(self):
        check = self.holder("--lane", "check")
        blocked = self.run_slot("--lane", "exclusive", "--wait", ".05", "--", "true")
        self.assertEqual(blocked.returncode, 75)
        self.assertEqual(self.run_slot("--wait", "0", "--", "true").returncode, 0)
        check.stdin.close()
        check.wait(timeout=5)
        owner = self.holder("--lane", "exclusive")
        for lane in ("compute", "batch", "check"):
            self.assertEqual(self.run_slot("--lane", lane, "--wait", "0", "--", "true").returncode, 75)
        owner.kill()
        owner.wait(timeout=5)
        self.assertEqual(self.run_slot("--status").stdout.strip(), "idle")

    def test_wait_age_includes_previous_reservations(self):
        with patch.object(compute.time, "monotonic", return_value=125):
            with compute.waiting(self.a, "batch", 5):
                self.assertRegex(compute.queue_info(self.a, "batch"), r"1 waiting, oldest about 12\ds")

    def test_status_tracks_live_waiters_and_discards_abandoned_markers(self):
        self.holder("--lane", "check")
        command = [sys.executable, SCRIPT, "--lane", "check", "--wait", "45", "--", "true"]
        with subprocess.Popen(command, cwd=self.b, env=self.env, stderr=subprocess.PIPE, text=True) as waiter:
            try:
                self.assertIn("waiting for check", waiter.stderr.readline())
                output = self.run_slot("--status").stdout
                self.assertIn("compute: idle", output)
                self.assertIn("1 waiting, oldest about", output)
                self.assertEqual(self.run_slot("--status", "--lane", "compute").stdout.strip(), "idle")
            finally:
                waiter.kill()
        self.assertNotIn("waiting", self.run_slot("--status").stdout)
        folder = Path(self.env["HOME"]) / ".cache" / "football-match-lab"
        self.assertEqual(list(folder.glob("*.wait-*")), [])
        self.assertTrue((folder / "check.lock").exists())

    def test_each_releases_exclusive_between_independent_cases(self):
        code = ("import os,sys; print(sys.argv[1],os.environ['FM_COMPUTE_LANE'],flush=True); "
                "sys.stdin.read() if sys.argv[1]=='one' else None")
        command = [sys.executable, self.script, "--lane", "exclusive", "--each", "one",
                   "--each", "two words", "--", sys.executable, "-c", code]
        with subprocess.Popen(command, cwd=self.a, env=self.env, stdin=subprocess.PIPE,
                              stdout=subprocess.PIPE, text=True) as series:
            self.assertEqual(series.stdout.readline().strip(), "one exclusive")
            self.assertEqual(self.run_slot("--wait", "0", "--", "true").returncode, 75)
            # A heavy waiter owns admission while blocked by case one.
            # Case two cannot reacquire the gate until that waiter runs.
            job = [sys.executable, self.script, "--", "node", "-e",
                   "console.log('ready'); process.stdin.resume()"]
            with subprocess.Popen(job, cwd=self.b, env=self.env, stdin=subprocess.PIPE,
                                  stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True) as other:
                self.assertIn("waiting", other.stderr.readline())
                series.stdin.close()
                self.assertEqual(other.stdout.readline().strip(), "ready")
                self.assertIsNone(series.poll())
            self.assertEqual(series.stdout.readline().strip(), "two words exclusive")
            self.assertEqual(series.wait(timeout=5), 0)
        self.assertEqual(self.run_slot("--status").stdout.strip(), "idle")

    def test_each_stops_on_failure_and_preserves_literal_arguments(self):
        result = self.run_slot("--each=--seed=42", "--each", "bad", "--each", "skipped",
                               "--", sys.executable, "-c",
                               "import sys; print(sys.argv[1]); sys.exit(7 if sys.argv[1]=='bad' else 0)")
        self.assertEqual((result.returncode, result.stdout.splitlines()), (7, ["--seed=42", "bad"]))
        self.assertIn("case 2/3", result.stderr)
        self.assertNotIn("case 3/3", result.stderr)
        self.assertEqual(self.run_slot("--status", "--each", "one").returncode, 2)

    def test_native_build_thread_limits(self):
        code = "import os; print(os.environ['RAYON_NUM_THREADS'], os.environ['GOMAXPROCS'])"
        result = self.run_slot("--", sys.executable, "-c", code)
        self.assertEqual(result.stdout.strip(), "1 1")

    def test_launch_failure_and_nested_invocation(self):
        self.assertEqual(self.run_slot("--", "missing-fm-program").returncode, 127)
        nested = self.run_slot("--", sys.executable, SCRIPT, "--", "true")
        self.assertEqual(nested.returncode, 2)
        self.assertIn("already inside", nested.stderr)
        self.assertEqual(self.run_slot("--wait", "nan", "--", "true").returncode, 2)
