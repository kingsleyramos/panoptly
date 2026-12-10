#!/usr/bin/env bash
# Stop hook: if code changed, don't let the agent finish until lint, typecheck and tests pass.
# Uses scripts/agency/run_checks.py when present, so parallel sessions don't run test suites at once.
# Commands come from agency.json. Empty commands are skipped.
set -uo pipefail
cd "${CLAUDE_PROJECT_DIR:-.}" || exit 0

# Avoid loops: Claude Code sets stop_hook_active when a Stop hook already blocked once.
input="$(cat)"
if printf '%s' "$input" | grep -q '"stop_hook_active": *true'; then exit 0; fi

# Only check when there are uncommitted changes outside docs.
changed="$(git status --porcelain 2>/dev/null | awk '{print $2}' | grep -v -E '^(docs/|.*\.md$)' || true)"
[ -z "$changed" ] && exit 0

[ -f agency.json ] || exit 0

# Prefer the shared runner: it runs heavy checks one at a time across all sessions on this machine.
py=python3; command -v python3 >/dev/null 2>&1 || py="py -3"
if [ -f scripts/agency/run_checks.py ]; then
  if ! out="$($py scripts/agency/run_checks.py lint typecheck test 2>&1)"; then
    printf 'Checks failed. Fix them before finishing.\n\n%s\n' "$(printf '%s' "$out" | tail -40)" >&2
    exit 2
  fi
  exit 0
fi

for key in lint typecheck test; do
  cmd="$(python3 -c "import json;print(json.load(open('agency.json'))['commands'].get('$key',''))" 2>/dev/null)"
  [ -z "$cmd" ] && continue
  if ! out="$(bash -c "$cmd" 2>&1)"; then
    printf '%s failed. Fix it before finishing.\n\n%s\n' "$key" "$(printf '%s' "$out" | tail -40)" >&2
    exit 2
  fi
done
exit 0
