#!/usr/bin/env python3
"""Merge a fix up a stack of branches, in order, and push each one. No rebase, no force-push.

Usage:
    python3 scripts/agency/merge_up.py <fixed-branch> <next-branch> [<next-branch> ...]

Example: a fix landed on ticket/23; bring it up through ticket/24, ticket/25 and ticket/26:
    python3 scripts/agency/merge_up.py ticket/23 ticket/24 ticket/25 ticket/26

It works in its own worktree (.agency/merge-up), detached from the branch tips, so branches that
are checked out in other sessions' worktrees are fine. Each step merges the previous branch's new
tip into the next branch and pushes it as a normal fast-forward. On a conflict it stops and leaves
the worktree ready to resolve. Git is called directly, never through a shell, so Git Bash can't
rewrite ref:path arguments on Windows.
"""
import subprocess
import sys
from pathlib import Path


def git(*args: str, cwd: Path | None = None, check: bool = True) -> subprocess.CompletedProcess:
    result = subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True)
    if check and result.returncode != 0:
        sys.exit(f"git {' '.join(args)} failed:\n{result.stderr.strip()}")
    return result


def main() -> int:
    stack = sys.argv[1:]
    if len(stack) < 2:
        sys.exit(__doc__)
    root = Path(git("rev-parse", "--show-toplevel").stdout.strip())
    work = root / ".agency" / "merge-up"

    git("fetch", "origin", *stack)
    if work.exists():
        if git("status", "--porcelain", cwd=work).stdout.strip():
            sys.exit(f"{work} has unfinished changes from an earlier run. Resolve or remove them first.")
    else:
        work.parent.mkdir(exist_ok=True)
        git("worktree", "add", "--detach", str(work), f"origin/{stack[0]}")

    previous = f"origin/{stack[0]}"
    for branch in stack[1:]:
        git("checkout", "--detach", f"origin/{branch}", cwd=work)
        merge = git("merge", "--no-edit", previous, cwd=work, check=False)
        if merge.returncode != 0:
            print(f"Conflict merging {previous} into {branch}. Resolve it in {work}, then:")
            print(f"  git -C {work} commit --no-edit")
            print(f"  git -C {work} push origin HEAD:{branch}")
            rest = " ".join(stack[stack.index(branch):])
            print(f"  python3 scripts/agency/merge_up.py {rest}")
            return 1
        push = git("push", "origin", f"HEAD:{branch}", cwd=work, check=False)
        if push.returncode != 0:
            sys.exit(f"Push to {branch} was rejected (someone else pushed?). Nothing was forced.\n{push.stderr.strip()}")
        previous = git("rev-parse", "HEAD", cwd=work).stdout.strip()
        print(f"{branch}: merged and pushed ({previous[:7]})")

    git("worktree", "remove", str(work))
    print("Done. Sessions working on these branches should `git pull` before continuing.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
