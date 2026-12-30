#!/usr/bin/env bash
# Mutation checks for the #330 fix round 1 tests (TLPM330-3 and TLPM330-4).
# Each mutant changes one line of code. Its test must fail. The script then restores the file from HEAD.
# Run from the repository root with a clean tree: bash artifacts/reviews/logs-330-fix1/mutants-fix1.sh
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

mutant "M17 the Credits options keep the placeholder 0" lib/catalog-view.ts \
  'courses.filter((course) => !isPlaceholderCourse(course)).flatMap(' 'courses.flatMap(' tests/catalog-view.test.ts "TLPM330-4"
mutant "TLPM330-4 the Credits options drop the highest value of a variable course" lib/catalog-view.ts \
  '[course.credits, course.maxCredits ?? course.credits]' '[course.credits]' tests/catalog-view.test.ts "TLPM330-4"
mutant "TLPM330-4 the Credits options are not sorted" lib/catalog-view.ts \
  '.sort((a, b) => a - b)' '' tests/catalog-view.test.ts "TLPM330-4"
mutant "TLPM330-3 the picker drops the corequisite line" components/course-dialogs.tsx \
  '{corequisite && <p className="inline-warning"><Info size={15} /> {corequisite}</p>}' '' tests/planner-page.test.ts "TLPM330-3"
mutant "TLPM330-3 the corequisite line gets the warning icon" components/course-dialogs.tsx \
  '{corequisite && <p className="inline-warning"><Info size={15} />' '{corequisite && <p className="inline-warning"><TriangleAlert size={15} />' tests/planner-page.test.ts "TLPM330-3"
mutant "TLPM330-3 a single-course corequisite also gets the line" components/course-dialogs.tsx \
  'selectedCourse && !companion ? corequisiteNote(selectedCourse) : null' 'selectedCourse ? corequisiteNote(selectedCourse) : null' tests/planner-page.test.ts "TLPM330-3"
mutant "TLPM330-3 a placeholder also gets the line" lib/validation.ts \
  '  if (corequisites.type === "unknown" && prerequisites.type === "unknown" && corequisites.text === prerequisites.text) return null;' '' tests/planner-page.test.ts "TLPM330-3"
git status --short -- components lib app
