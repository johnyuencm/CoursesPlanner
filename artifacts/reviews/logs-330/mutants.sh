#!/usr/bin/env bash
# Mutation checks for the #330 tests that pin behavior the base code already had, and for the new scroll.
# Each mutant changes one line of code. Its test must fail. The script then restores the file from HEAD.
# Run from the repository root with a clean tree: bash artifacts/reviews/logs-330/mutants.sh
set -u
cd "$(git rev-parse --show-toplevel)"
if [ -n "$(git status --porcelain -- components lib app)" ]; then echo "The tree has changes. Stop."; exit 2; fi

mutant() { # id, file, old text, new text, test file, test name pattern
  local id="$1" file="$2" old="$3" new="$4" tests="$5" pattern="$6"
  python3 - "$file" "$old" "$new" <<'EOF' || { echo "$id: could not apply"; return; }
import sys
path, old, new = sys.argv[1:4]
text = open(path).read()
assert text.count(old) == 1, f"{old!r} occurs {text.count(old)} times"
open(path, "w").write(text.replace(old, new))
EOF
  local out
  out=$(npx tsx --test --test-name-pattern="$pattern" "$tests" 2>&1)
  local pass fail
  pass=$(printf '%s\n' "$out" | sed -n 's/^# pass //p')
  fail=$(printf '%s\n' "$out" | sed -n 's/^# fail //p')
  git restore --source=HEAD --worktree -- "$file"
  if [ "${fail:-0}" -gt 0 ]; then echo "KILLED $id: $fail fail, $pass pass ($tests, pattern \"$pattern\")"; else echo "SURVIVED $id: $pass pass ($tests, pattern \"$pattern\")"; fi
}

mutant "TL326-1 drop the kind guard of nextStep" components/planner-board.tsx \
  'issue.severity === "warning" && (issue.kind === "prerequisite" || issue.kind === "corequisite")' \
  'issue.severity === "warning"' tests/planner-page.test.ts "TL326-1"
mutant "TL326-2 the inspector route reads the student plan on a roadmap" components/course-graph.tsx \
  'overrideActive ? emptyPlan() : plan).nodes' 'plan).nodes' tests/roadmaps-selector.test.ts "TL326-2"
mutant "TP335-1 rename one plan check name and not its label" lib/validation.ts \
  'credits: "credit values",' 'credits: "credit amounts",' tests/validation.test.ts "TP335-1"
mutant "TP335-2 a longer Audit description" "app/[universityId]/[programId]/planner/page.tsx" \
  '"It runs plan checks and a degree audit."' '"It runs the plan checks and a degree audit."' tests/planner-page.test.ts "TP335-2"
mutant "TP337-1 the focus scrolls the page" components/planner-board.tsx \
  'heading?.focus({ preventScroll: true });' 'heading?.focus();' tests/set-target-focus.test.ts "Review"
mutant "TP337-2 the base scroll: center the heading" components/planner-board.tsx \
  'count.scrollIntoView({ block: "start" });' 'heading?.scrollIntoView({ block: "center" });' tests/set-target-focus.test.ts "Review"
mutant "TP337-2 no gap below the top bar" components/planner-board.tsx \
  'getBoundingClientRect().bottom ?? 0) + 8}px' 'getBoundingClientRect().bottom ?? 0)}px' tests/set-target-focus.test.ts "Review"
mutant "UA337-3 no spoken count" components/planner-board.tsx \
  '<span className="sr-only">{` ${count}.`}</span>' '' tests/planner-page.test.ts "UA337-3"
git status --short -- components lib app
