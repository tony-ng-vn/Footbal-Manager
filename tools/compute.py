"""Share a compute slot and a short-check slot across Football Manager checkouts."""
import argparse
from contextlib import ExitStack, contextmanager
import fcntl
import math
import os
from pathlib import Path
import signal
import sys
import time


# Keep compute.lock compatible with older worktrees. Exclusive jobs take
# both locks in this order so two exclusive requests cannot deadlock.
LANES = ("compute", "check")


def expired(*_):
    raise TimeoutError


def holder(slot):
    # Advisory only. Never use the PID or age to break a lock.
    slot.seek(0)
    pid = slot.read(32).strip() or "unknown"
    age = max(0, time.time() - os.fstat(slot.fileno()).st_mtime)
    return f"PID {pid}, about {age:.0f}s since admission"


def try_lock(slot):
    try:
        fcntl.flock(slot, fcntl.LOCK_EX | fcntl.LOCK_NB)
        return True
    except BlockingIOError:
        return False


@contextmanager
def waiting(folder, lane):
    # Publish only after locking. The kernel releases this marker even if
    # the waiting process is killed. No command lines or checkout paths.
    path = folder / f"{lane}.wait-{os.getpid()}"
    staging = folder / f".{path.name}"
    with staging.open("w") as marker:
        fcntl.flock(marker, fcntl.LOCK_EX)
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


def status(folder, lanes):
    lines = []
    busy = False
    for lane in lanes:
        with (folder / f"{lane}.lock").open("a+") as slot:
            state = "idle" if try_lock(slot) else f"busy ({holder(slot)})"
        queue = queue_info(folder, lane)
        busy |= state != "idle" or bool(queue)
        lines.append(f"{lane}: {state}{queue}")
    print("\n".join(lines) if busy else "idle")


def acquire(slot, lane, start, wait):
    if not try_lock(slot):
        if not wait:
            raise TimeoutError
        with waiting(Path(slot.name).parent, lane):
            print(f"compute: waiting for {lane} ({holder(slot)}, wait limit {wait:g}s)", file=sys.stderr, flush=True)
            remaining = wait - (time.monotonic() - start)
            if remaining <= 0:
                raise TimeoutError
            signal.signal(signal.SIGALRM, expired)
            try:
                signal.setitimer(signal.ITIMER_REAL, remaining)
                fcntl.flock(slot, fcntl.LOCK_EX)
            finally:
                signal.setitimer(signal.ITIMER_REAL, 0)
    slot.seek(0)
    slot.truncate()
    slot.write(str(os.getpid()))
    slot.flush()
    os.set_inheritable(slot.fileno(), True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--status", action="store_true", help="show slot availability")
    parser.add_argument("--lane", choices=(*LANES, "exclusive"), help="default compute, check for short tests, exclusive for both")
    parser.add_argument("--wait", type=float, help="maximum seconds in the queue (default FM_COMPUTE_WAIT or 60)")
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
    if args.status == bool(command):
        parser.error("choose --status or supply a command after --")
    if not args.status and os.environ.get("FM_COMPUTE_SLOT"):
        parser.error("already inside a scheduled job, run the inner command directly")

    folder = Path.home() / ".cache" / "football-match-lab"
    folder.mkdir(mode=0o700, parents=True, exist_ok=True)
    if args.status:
        status(folder, (args.lane,) if args.lane in LANES else LANES)
        return 0

    lane = "exclusive" if os.environ.get("FM_COMPUTE_SERIAL") == "1" else args.lane or "compute"
    start = time.monotonic()
    # Never unlink lock files. The kernel releases them on exit, including
    # after a crash. A failed second admission also releases the first lock.
    with ExitStack() as stack:
        for name in LANES if lane == "exclusive" else (lane,):
            slot = stack.enter_context((folder / f"{name}.lock").open("a+"))
            try:
                acquire(slot, name, start, args.wait)
            except TimeoutError:
                print(f"compute: not started after {time.monotonic() - start:.3f}s in queue "
                      f"({name}, wait limit {args.wait:g}s)", file=sys.stderr)
                return 75
        return launch(command, start, lane)


def launch(command, start, lane):
    os.environ["FM_COMPUTE_SLOT"] = "1"
    os.environ["FM_COMPUTE_LANE"] = lane
    for key in ("RL_WORKERS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "OPENBLAS_NUM_THREADS",
                "MKL_NUM_THREADS", "NUMEXPR_NUM_THREADS", "RAYON_NUM_THREADS", "GOMAXPROCS"):
        os.environ[key] = "1"
    print(f"compute: admitted after {time.monotonic() - start:.3f}s in queue ({lane})", file=sys.stderr, flush=True)
    try:
        os.execvp(command[0], command)
    except OSError as exc:
        print(f"compute: cannot start {command[0]} ({exc.strerror})", file=sys.stderr)
        return 127 if isinstance(exc, FileNotFoundError) else 126


if __name__ == "__main__":
    sys.exit(main())
