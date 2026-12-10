#!/usr/bin/env python3
"""Run the project's checks one at a time and record the results with the commit they ran on.

Usage (from the repo root or any worktree):
    python3 scripts/agency/run_checks.py                  # lint typecheck test build e2e
    python3 scripts/agency/run_checks.py test e2e         # only these agency.json commands

Heavy checks (test suites, builds, end-to-end runs) share one lock per machine, held in the
repository's common git directory, so parallel sessions and worktrees wait their turn instead of
running out of memory. Results go to .agency/checks.md for the PR, QA and the reviewer to reuse.
"""
import json
import os
import subprocess
import sys
import time
from pathlib import Path

DEFAULT = ["lint", "typecheck", "test", "build", "e2e"]
HEAVY = {"test", "build", "e2e"}
POLL_SECONDS = 10


def git(*args: str) -> str:
    return subprocess.run(["git", *args], check=True, capture_output=True, text=True).stdout.strip()


class MachineLock:
    """A lock file in the common git dir, shared by every worktree of this repository."""

    def __init__(self) -> None:
        self.path = Path(git("rev-parse", "--git-common-dir")).resolve() / "agency-heavy-checks.lock"

    def __enter__(self) -> "MachineLock":
        announced = False
        while True:
            try:
                fd = os.open(self.path, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
                os.write(fd, f"{os.getpid()} {os.getcwd()}\n".encode())
                os.close(fd)
                return self
            except FileExistsError:
                if time.time() - self.path.stat().st_mtime > 3 * 3600:
                    self.path.unlink(missing_ok=True)  # left behind by a crashed run
                    continue
                if not announced:
                    print(f"Waiting for another heavy check to finish ({self.path.read_text().strip()})")
                    announced = True
                time.sleep(POLL_SECONDS)

    def __exit__(self, *exc: object) -> None:
        self.path.unlink(missing_ok=True)


def main() -> int:
    keys = sys.argv[1:] or DEFAULT
    commands = json.loads(Path("agency.json").read_text())["commands"]
    sha = git("rev-parse", "--short", "HEAD")
    dirty = bool(git("status", "--porcelain", "--untracked-files=no"))
    rows, failed = [], False

    for key in keys:
        cmd = commands.get(key, "")
        if not cmd:
            rows.append((key, "not set", "", ""))
            continue
        print(f"== {key}: {cmd}", flush=True)
        start = time.time()
        if key in HEAVY:
            with MachineLock():
                result = subprocess.run(cmd, shell=True, capture_output=True, text=True)
        else:
            result = subprocess.run(cmd, shell=True, capture_output=True, text=True)
        took = f"{time.time() - start:.0f}s"
        output = (result.stdout + result.stderr).strip().splitlines()
        tail = "\n".join(output[-15:])
        status = "pass" if result.returncode == 0 else "FAIL"
        print(f"   {status} in {took}", flush=True)
        if result.returncode != 0:
            print(tail)
            failed = True
        rows.append((key, status, took, tail if result.returncode else ""))

    Path(".agency").mkdir(exist_ok=True)
    note = " (uncommitted changes present: commit and run again before relying on this)" if dirty else ""
    lines = [f"# Checks on {sha}{note}", "", "| Check | Result | Time |", "|---|---|---|"]
    lines += [f"| {k} | {s} | {t} |" for k, s, t, _ in rows]
    for k, s, _, tail in rows:
        if tail:
            lines += ["", f"## {k} output (last lines)", "", "```", tail, "```"]
    Path(".agency/checks.md").write_text("\n".join(lines) + "\n")
    print(f"Results for {sha} written to .agency/checks.md")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
