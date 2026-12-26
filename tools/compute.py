"""Schedule heavy work and short checks across Football Manager checkouts."""
import argparse
from contextlib import ExitStack, contextmanager
import fcntl
import math
import os
from pathlib import Path
import signal
import subprocess
import sys
import time


LANES = ("compute", "batch", "check")
BUILDS = (["npm", "run", "build"], ["npm", "run", "build:match"], ["npm", "run", "build:incremental"])


def memory_state():
    """Limit heavy overlap on warnings and all overlap at critical pressure."""
    try:
        if sys.platform == "darwin":
            level = subprocess.check_output(
                ["/usr/sbin/sysctl", "-n", "kern.memorystatus_vm_pressure_level"],
                stderr=subprocess.DEVNULL, timeout=1)
            return {b"1": "normal", b"2": "limited", b"4": "critical"}.get(level.strip(), "unknown")
        if sys.platform == "linux":
            available = next(int(line.split()[1]) * 1024 for line in Path("/proc/meminfo").read_text().splitlines()
                             if line.startswith("MemAvailable:"))
            group = Path("/sys/fs/cgroup")
            limit = group / "memory.max"
            maximum = limit.read_text().strip() if limit.exists() else "max"
            if maximum != "max":
                available = min(available, int(maximum) - int((group / "memory.current").read_text()))
            if available < 1024 ** 3:
                return "critical"
            if maximum != "max" or available < 4 * 1024 ** 3:
                return "limited"
            return "normal"
    except (OSError, ValueError, IndexError, StopIteration, subprocess.SubprocessError):
        pass
    return "unknown"


def headroom():
    try:
        cpus = getattr(os, "process_cpu_count", os.cpu_count)() or 1
        if cpus < 4 or os.getloadavg()[0] >= cpus - 2:
            return False
        if sys.platform == "linux":
            limit = Path("/sys/fs/cgroup/cpu.max")
            if limit.exists() and limit.read_text().split()[0] != "max":
                return False
        return memory_state() == "normal"
    except (OSError, IndexError):
        return False


def expired(*_):
    raise TimeoutError


def holder(slot):
    # Advisory only. Never use the PID or age to break a lock.
    slot.seek(0)
    pid = slot.read(32).strip() or "unknown"
    age = max(0, time.time() - os.fstat(slot.fileno()).st_mtime)
    return f"PID {pid}, about {age:.0f}s since admission"


def try_lock(slot, mode=fcntl.LOCK_EX):
    try:
        fcntl.flock(slot, mode | fcntl.LOCK_NB)
        return True
    except BlockingIOError:
        return False


@contextmanager
def waiting(folder, lane, start):
    # Publish only after locking. The kernel releases this marker even if
    # the waiting process is killed. No command lines or checkout paths.
    path = folder / f"{lane}.wait-{os.getpid()}"
    staging = folder / f".{path.name}"
    with staging.open("w") as marker:
        fcntl.flock(marker, fcntl.LOCK_EX)
        # Carry the original queue age across lane and gate handoffs.
        queued_at = time.time() - (time.monotonic() - start)
        os.utime(staging, (queued_at, queued_at))
        staging.replace(path)
        try:
            yield
        finally:
            path.unlink(missing_ok=True)


def queue_info(folder, lane):
    ages = []
    for path in folder.glob(f"{lane}.wait-*"):
        if not path.name.rsplit("-", 1)[-1].isdecimal() or path.is_symlink() or not path.is_file():
            continue
        try:
            with path.open() as marker:
                if try_lock(marker):
                    # Only abandoned markers are unlocked. Never remove a slot.
                    path.unlink(missing_ok=True)
                else:
                    ages.append(max(0, time.time() - os.fstat(marker.fileno()).st_mtime))
        except FileNotFoundError:
            pass  # the waiter just left the queue
    return f", {len(ages)} waiting, oldest about {max(ages):.0f}s" if ages else ""


def slot_path(folder, lane):
    # compute.lock remains the gate used by old checkouts and exclusive jobs.
    return folder / ("regular.lock" if lane == "compute" else f"{lane}.lock")


def status(folder, lanes):
    lines = []
    busy = False
    with (folder / "compute.lock").open("a+") as gate:
        blocker = None if try_lock(gate, fcntl.LOCK_SH) else holder(gate)
    with (folder / "admission.lock").open("a+") as admission:
        pending = not try_lock(admission, fcntl.LOCK_SH)
    for lane in lanes:
        with slot_path(folder, lane).open("a+") as slot:
            if lane != "check" and blocker:
                state = f"busy ({blocker}, shared capacity reserved)"
            elif not try_lock(slot):
                state = f"busy ({holder(slot)})"
            elif lane != "check" and pending:
                state = "blocked (heavy admission pending)"
            else:
                state = "idle"
        queue = queue_info(folder, lane)
        busy |= state != "idle" or bool(queue)
        lines.append(f"{lane}: {state}{queue}")
    print("\n".join(lines) if busy else "idle")


def lock_until(slot, lane, start, wait, mode):
    if not try_lock(slot, mode):
        if not wait:
            raise TimeoutError
        with waiting(Path(slot.name).parent, lane, start):
            # A shared gate can have multiple owners. Its last writer may be gone.
            owner = ("heavy capacity reserved" if Path(slot.name).name in ("compute.lock", "admission.lock")
                     else holder(slot))
            print(f"compute: waiting for {lane} ({owner}, wait limit {wait:g}s)", file=sys.stderr, flush=True)
            remaining = wait - (time.monotonic() - start)
            if remaining <= 0:
                raise TimeoutError
            signal.signal(signal.SIGALRM, expired)
            try:
                signal.setitimer(signal.ITIMER_REAL, remaining)
                fcntl.flock(slot, mode)
            finally:
                signal.setitimer(signal.ITIMER_REAL, 0)


def acquire(slot, lane, start, wait, share=False):
    if share:
        # Both heavy lanes can queue behind a legacy or exclusive holder.
        # Check capacity only once the gate opens, never before a long wait.
        lock_until(slot, lane, start, wait, fcntl.LOCK_SH)
        if headroom():
            os.set_inheritable(slot.fileno(), True)
            return
        # Release before upgrading so two contenders cannot deadlock.
        # The second wait still counts against the original deadline.
        fcntl.flock(slot, fcntl.LOCK_UN)
    lock_until(slot, lane, start, wait, fcntl.LOCK_EX)
    slot.seek(0)
    slot.truncate()
    slot.write(str(os.getpid()))
    slot.flush()
    os.set_inheritable(slot.fileno(), True)


def default_lane(command):
    # Match only stand-alone project scripts. Do not infer what a shell,
    # an environment wrapper or an arbitrary npm target will run.
    if Path.cwd() == Path(__file__).resolve().parents[1]:
        if command in BUILDS or command in (["npm", "test"], ["npm", "run", "test"], ["npm", "run", "check"]):
            return "check"
        if command[:2] == ["node", "tools/test-related.mjs"]:
            return "check"
    return "compute"


def short_job(command):
    # A worker-only parity check still needs a browser and the heavy slot.
    if Path.cwd() != Path(__file__).resolve().parents[1]:
        return False
    if command[:4] == ["npm", "run", "test:eleven", "--"]:
        options = command[4:]
    elif command[:2] == ["node", "tests/eleven-browser.mjs"]:
        options = command[2:]
    else:
        return command in BUILDS
    return "--worker-only" in options and all(
        arg == "--worker-only" or arg.startswith("--seed=") for arg in options)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--status", action="store_true", help="show slot availability")
    parser.add_argument("--lane", choices=(*LANES, "exclusive"),
                        help="compute for heavy jobs, batch for single-worker work, check for short tests, exclusive for all")
    parser.add_argument("--wait", type=float, help="maximum seconds in the queue (default FM_COMPUTE_WAIT or 60)")
    parser.add_argument("--short", action="store_true",
                        help="queue a brief command separately within the compute or check lane")
    parser.add_argument("--each", action="append", metavar="ARG",
                        help="repeat for independent cases, appending one argument per reservation")
    parser.add_argument("command", nargs=argparse.REMAINDER)
    args = parser.parse_args()
    command = args.command[1:] if args.command[:1] == ["--"] else args.command
    if args.wait is None:
        try:
            args.wait = 60 if args.status else float(os.environ.get("FM_COMPUTE_WAIT", "60"))
        except ValueError:
            parser.error("expected FM_COMPUTE_WAIT in seconds")
    if not math.isfinite(args.wait) or not 0 <= args.wait <= 86400:
        parser.error("expected --wait or FM_COMPUTE_WAIT between 0 and 86400 seconds")
    if args.status and args.each:
        parser.error("--each requires a command")
    if args.status == bool(command):
        parser.error("choose --status or supply a command after --")
    if not args.status and os.environ.get("FM_COMPUTE_SLOT"):
        parser.error("already inside a scheduled job, run the inner command directly")

    folder = Path.home() / ".cache" / "football-match-lab"
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    if args.status:
        if memory_state() == "critical":
            print("compute: critical memory pressure, new jobs require all slots", file=sys.stderr)
        status(folder, (args.lane,) if args.lane in LANES else LANES)
        return 0

    lane = args.lane or ("compute" if args.each else default_lane(command))
    if os.environ.get("FM_COMPUTE_SERIAL") == "1":
        lane = "exclusive"
    if not args.each:
        return schedule(folder, lane, command, time.monotonic(), args.wait,
                        short=args.short or short_job(command))

    # Only split cases the caller has marked independent. Leave stdout to
    # the measured command so its results can still be piped or archived.
    for index, value in enumerate(args.each, 1):
        print(f"compute: case {index}/{len(args.each)}", file=sys.stderr, flush=True)
        code = schedule(folder, lane, [*command, value], time.monotonic(), args.wait,
                        more=index < len(args.each), short=args.short)
        if code:
            return code
    return 0


def schedule(folder, lane, command, start, wait, more=False, short=False):
    # Take the lane first so its waiters never hold the gate. A legacy
    # compute job takes this gate exclusively, as does --lane exclusive.
    with ExitStack() as stack:
        gate = folder / "compute.lock"
        if lane == "exclusive":
            # Queue surplus exclusive jobs outside admission, just like
            # regular and batch jobs. While one runs, another heavy lane
            # can take its place at the gate for the next handoff.
            reservations = [("compute", slot_path(folder, "exclusive")),
                            ("compute", gate), ("check", slot_path(folder, "check"))]
        else:
            reservations = [(lane, slot_path(folder, lane))]
            if lane in ("compute", "check"):
                # Only the front job of each class competes for the real slot.
                # Hold its turn through execution so the other class can line
                # up next. The shared slot still excludes older schedulers.
                turn = "short" if short else "normal"
                reservations.insert(0, (lane, folder / f"{lane}-{turn}.lock"))
            if lane != "check":
                reservations.append((lane, gate))
        for name, path in reservations:
            slot = stack.enter_context(path.open("a+"))
            try:
                if path == gate:
                    # New readers must not jump past a job waiting for the whole
                    # gate. Release the admission lock before running any command.
                    with (folder / "admission.lock").open("a+") as admission:
                        lock_until(admission, name, start, wait, fcntl.LOCK_EX)
                        acquire(slot, name, start, wait, share=lane != "exclusive")
                else:
                    acquire(slot, name, start, wait)
            except TimeoutError:
                print(f"compute: not started after {time.monotonic() - start:.3f}s in queue "
                      f"({name}, wait limit {wait:g}s)", file=sys.stderr)
                return 75
        # Pressure may have changed during the wait. Never acquire the
        # compute gate while holding check: release first, keep the deadline.
        if lane == "exclusive" or memory_state() != "critical":
            return launch(command, start, lane, more)
    print("compute: critical memory pressure, reserving all slots", file=sys.stderr, flush=True)
    return schedule(folder, "exclusive", command, start, wait, more)


def launch(command, start, lane, more):
    env = os.environ.copy()
    env["FM_COMPUTE_SLOT"] = "1"
    env["FM_COMPUTE_LANE"] = lane
    for key in ("RL_WORKERS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "OPENBLAS_NUM_THREADS",
                "MKL_NUM_THREADS", "NUMEXPR_NUM_THREADS", "RAYON_NUM_THREADS", "GOMAXPROCS"):
        env[key] = "1"
    print(f"compute: admitted after {time.monotonic() - start:.3f}s in queue ({lane})", file=sys.stderr, flush=True)
    try:
        if more:
            # Inherit locks just as exec does, even if the driver is killed.
            # Exiting schedule closes our copies before the next admission.
            code = subprocess.run(command, env=env, close_fds=False).returncode
            return code if code >= 0 else 128 - code
        os.execvpe(command[0], command, env)
    except OSError as exc:
        print(f"compute: cannot start {command[0]} ({exc.strerror})", file=sys.stderr)
        return 127 if isinstance(exc, FileNotFoundError) else 126


if __name__ == "__main__":
    sys.exit(main())
