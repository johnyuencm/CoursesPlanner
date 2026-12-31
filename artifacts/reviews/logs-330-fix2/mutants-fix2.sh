#!/usr/bin/env bash
# Mutation checks for the #330 fix round 2 tests (UA330-1 and UA330-2).
# Each mutant changes one line of code. Its test must fail. The script then restores the file from HEAD.
# Run from the repository root with a clean tree: bash artifacts/reviews/logs-330-fix2/mutants-fix2.sh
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

CARD="unknown credits on the plan card"
RAIL="Map-tier planner shows plan checks|issue rail heading also gives|unverified prerequisite names a next step"
mutant "UA330-1 the plan card drops the credit word for a placeholder (the old code)" components/planner-board.tsx \
  '{`${course && !isPlaceholderCourse(course) ? item.credits ?? course.credits : "Unknown"} ${words.credits}`}' \
  '{course && !isPlaceholderCourse(course) ? `${item.credits ?? course.credits} ${words.credits}` : "Unknown"}' tests/planner-page.test.ts "$CARD"
mutant "UA330-1 the plan card shows the placeholder 0 credits" components/planner-board.tsx \
  'course && !isPlaceholderCourse(course) ? item.credits ?? course.credits : "Unknown"' 'course ? item.credits ?? course.credits : "Unknown"' tests/planner-page.test.ts "$CARD"
mutant "UA330-1 the plan card shows the lowest catalog credits of a variable course" components/planner-board.tsx \
  '? item.credits ?? course.credits : "Unknown"' '? course.credits : "Unknown"' tests/planner-page.test.ts "$CARD"
mutant "UA330-2 the mixed h2 keeps the old text" components/planner-board.tsx \
  'const title = mixed ? "Plan checks to resolve or review." : "Plan checks that need attention.";' 'const title = "Plan checks that need attention.";' tests/planner-page.test.ts "$RAIL"
mutant "UA330-2 every h2 names the two kinds of issue" components/planner-board.tsx \
  'const title = mixed ? "Plan checks to resolve or review." : "Plan checks that need attention.";' 'const title = "Plan checks to resolve or review.";' tests/planner-page.test.ts "$RAIL"
mutant "UA330-2 a review-only plan counts as mixed" components/planner-board.tsx \
  'const mixed = reviews > 0 && reviews < progress.issues.length;' 'const mixed = reviews > 0;' tests/planner-page.test.ts "$RAIL"
mutant "UA330-2 an unmet-only plan counts as mixed" components/planner-board.tsx \
  'const mixed = reviews > 0 && reviews < progress.issues.length;' 'const mixed = reviews < progress.issues.length;' tests/planner-page.test.ts "$RAIL"
mutant "UA330-1 the phone credit text goes back to the pill column" app/globals.css \
  '.plan-course-credits { grid-column: 2 / 4; justify-self: end; }' '.plan-course-credits { grid-column: 3; }' tests/planner-page.test.ts "credit text of a plan card does not make"
mutant "UA330-1 the phone credit text spans the two columns but sits at their start" app/globals.css \
  '.plan-course-credits { grid-column: 2 / 4; justify-self: end; }' '.plan-course-credits { grid-column: 2 / 4; }' tests/planner-page.test.ts "credit text of a plan card does not make"
git status --short -- components lib app
