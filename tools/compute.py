"""Run one foreground job at a time across this user's Football Manager checkouts."""
import argparse
import fcntl
import math
import os
from pathlib import Path
import signal
import sys
import time


def expired(*_):
    raise TimeoutError


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--status", action="store_true", help="show whether the shared slot is busy")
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
    # Never unlink this inode. The kernel releases the lock on exit, including
    # after a crash. The PID is advisory and is never used to break a lock.
    with (folder / "compute.lock").open("a+") as slot:
        start = time.monotonic()
        try:
            fcntl.flock(slot, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except BlockingIOError:
            slot.seek(0)
            holder = slot.read(32).strip() or "unknown"
            # The owner rewrites the lock file at admission. Age is advisory
            # wall time only, including sleep. Never use it to break a lock.
            age = max(0, time.time() - os.fstat(slot.fileno()).st_mtime)
            if args.status:
                print(f"busy (PID {holder}, about {age:.0f}s since admission)")
                return 0
            print(f"compute: waiting for PID {holder} (about {age:.0f}s since admission, wait limit {args.wait:g}s)", file=sys.stderr, flush=True)
            if not args.wait:
                print("compute: not started (no wait requested)", file=sys.stderr)
                return 75
            signal.signal(signal.SIGALRM, expired)
            signal.setitimer(signal.ITIMER_REAL, args.wait)
            try:
                fcntl.flock(slot, fcntl.LOCK_EX)
            except TimeoutError:
                print(f"compute: not started after {time.monotonic() - start:.3f}s in queue", file=sys.stderr)
                return 75
            finally:
                signal.setitimer(signal.ITIMER_REAL, 0)
        if args.status:
            print("idle")
            return 0
        return launch(slot, command, start)


def launch(slot, command, start):
    slot.seek(0)
    slot.truncate()
    slot.write(str(os.getpid()))
    slot.flush()
    os.set_inheritable(slot.fileno(), True)
    os.environ["FM_COMPUTE_SLOT"] = "1"
    for key in ("RL_WORKERS", "OMP_NUM_THREADS", "VECLIB_MAXIMUM_THREADS", "OPENBLAS_NUM_THREADS",
                "MKL_NUM_THREADS", "NUMEXPR_NUM_THREADS"):
        os.environ[key] = "1"
    print(f"compute: admitted after {time.monotonic() - start:.3f}s in queue", file=sys.stderr, flush=True)
    try:
        os.execvp(command[0], command)
    except OSError as exc:
        print(f"compute: cannot start {command[0]} ({exc.strerror})", file=sys.stderr)
        return 127 if isinstance(exc, FileNotFoundError) else 126


if __name__ == "__main__":
    sys.exit(main())
