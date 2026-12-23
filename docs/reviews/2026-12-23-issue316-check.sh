#!/usr/bin/env bash
# Usage: docs/reviews/2026-12-23-issue316-check.sh
# Self-check of docs/reviews/2026-12-23-issue180-mutants.sh (#316). It exports HEAD to a new temp folder, makes the export
# a git repo, and runs the checks there, so it never writes to this repo. It needs node_modules (npm ci) in this repo.
# Each check wants one exit code of the mutants script, and lib/validation.ts must not change. Exit 1 when a check fails.
set -u
WT=$(git rev-parse --show-toplevel) || exit 2
[ -x "$WT/node_modules/.bin/tsx" ] || { echo "no node_modules/.bin/tsx: run npm ci first"; exit 2; }
S=$(mktemp -d) || exit 2 # shortcut: the export and 8 copies stay in the temp folder (about 30 MB a run); add a cleanup if runs pile up
git -C "$WT" archive HEAD | tar -x -C "$S" && ln -s "$WT/node_modules" "$S/node_modules" && cd "$S" || exit 2
git init -q && git add -A && git -c user.name=check -c user.email=check@example.invalid commit -qm export || exit 2
M=docs/reviews/2026-12-23-issue180-mutants.sh
F=lib/validation.ts
export LOG=$S/logs
mkdir "$LOG" || exit 2
fails=0
check() { # <name> <wanted exit> <exit> <hash of $F before the run>
  if [ "$3" = "$2" ] && [ "$(git hash-object "$F")" = "$4" ]; then echo "CHECK ok: $1 (exit $3, $F unchanged)"
  else echo "CHECK FAIL: $1 (exit $3, want $2; $F unchanged: $([ "$(git hash-object "$F")" = "$4" ] && echo yes || echo no))"
    fails=$((fails + 1)); fi
}
h=$(git hash-object "$F")
for m in none slow stall quadratic scan-from-start; do bash "$M" "full-$m" "$m"; check "full run, $m" 0 $? "$h"; done
set -m # job control: the script gets its own process group, and it does not ignore SIGINT
bash "$M" int quadratic > "$LOG/int.out" 2>&1 & pid=$!
until [ -e "$LOG/int.log" ] || ! kill -0 "$pid" 2>/dev/null; do sleep 0.1; done
sleep 1; kill -INT -- "-$pid"; wait "$pid"; rc=$?; set +m; cat "$LOG/int.out"
grep -q '^RESULT: INTERRUPTED' "$LOG/int.out" || rc="$rc, no 'RESULT: INTERRUPTED' line"
check "SIGINT to the process group during the quadratic run" 130 "$rc" "$h"
sed -i 's/  let end = text.length;/  let end  = text.length;/' "$F"; h=$(git hash-object "$F")
out=$(bash "$M" anchor quadratic 2>&1); rc=$?; echo "$out"
grep -q '^mutation not applied' <<<"$out" || rc="$rc, no 'mutation not applied' line"
check "broken anchor: the line '  let end = text.length;' is not there" 2 "$rc" "$h"
git checkout -q -- "$F"; h=$(git hash-object "$F")
sed -i 's/small \* 30 + 1/small * 3000 + 5000/' tests/validation.test.ts
bash "$M" weak quadratic; check "weak test (limit small * 3000 + 5000) does not catch the quadratic mutant" 1 $? "$h"
git checkout -q -- tests/validation.test.ts
sed -i 's/^test("withoutFinalPeriod removes/test("final period removal/' tests/validation.test.ts
bash "$M" zero none; check "renamed test: 0 tests match the name, so no pass" 1 $? "$h"
echo "CHECKS: $fails failed (export: $S)"
[ "$fails" -eq 0 ]
