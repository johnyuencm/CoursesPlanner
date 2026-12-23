#!/usr/bin/env bash
# Usage: docs/reviews/2026-12-23-issue180-mutants.sh <label> <mutation: none|slow|stall|quadratic|scan-from-start>
# Copies lib/ and tests/ to a new temp folder, applies one edit to the copy of lib/validation.ts, and runs the
# withoutFinalPeriod test on the copy (#180). It never writes to the repo, so an interrupt cannot leave a mutant (#316).
# Exit: 0 when the result is right (the test fails on quadratic and passes on the other mutations), 1 when it is wrong,
# 2 on a setup error, 130 on an interrupt. Logs go to $LOG (default: a new temp folder).
set -u
[ $# -eq 2 ] || { sed -n 2p "$0"; exit 2; }
trap 'echo "RESULT: INTERRUPTED (no result; the repo is not changed)"; exit 130' INT TERM
WT=$(git rev-parse --show-toplevel) || exit 2
LOG=${LOG:-$(mktemp -d)}
SRC=$(mktemp -d) || exit 2 # shortcut: the copy stays (about 1 MB a run), like $LOG; add a cleanup if runs pile up
cd "$WT" && cp -R lib tests package.json "$SRC/" || exit 2
F=lib/validation.ts
# Puts the line $2 before the line that holds $1 in the copy. Stops when $1 is not there exactly one time.
before() {
  python3 - "$SRC/$F" "$1" "$2" <<'PY' || exit 2
import sys; p, anchor, line = sys.argv[1:]; s = open(p).read(); n = s.count(anchor)
if n != 1: sys.exit(f"mutation not applied: {anchor!r} is in {p} {n} times, not 1")
open(p, "w").write(s.replace(anchor, f"{line}\n{anchor}"))
PY
}
want=pass
END='  let end = text.length;'
case "$2" in
  none) ;;
  slow) # every call is 600 ms slower: a slow runner for this O(1) input
    before "$END" '  for (const until = performance.now() + 600; performance.now() < until; );' ;;
  stall) # the first call on a long text pauses 600 ms: one scheduler or GC pause
    before 'export function withoutFinalPeriod(' 'let stalled = false;'
    before "$END" '  if (!stalled && text.length > 1000) { stalled = true; for (const until = performance.now() + 600; performance.now() < until; ); }' ;;
  quadratic) # the old regex that #175 removed: the test must catch it
    want=fail
    before "$END" '  return text.replace(/[.\s]+$/, "");' ;;
  scan-from-start) # a correct linear scan that reads the whole text
    before "$END" '  let last = 0;
  for (let i = 0; i < text.length; i += 1) if (!/[.\s]/.test(text[i]!)) last = i + 1;
  return text.slice(0, last);' ;;
  *) echo "unknown mutation $2"; exit 2;;
esac
echo "== $1 (mutation: $2, copy: $SRC)"; git diff --no-index --stat -- "$F" "$SRC/$F" | tail -1
start=$(date +%s.%N)
# Force TAP: the default reporter differs between Node versions (Node 24: spec), and the verdict reads the TAP count.
npx tsx --test --test-reporter=tap --test-name-pattern="withoutFinalPeriod" "$SRC/tests/validation.test.ts" > "$LOG/$1.log" 2>&1
rc=$?
end=$(date +%s.%N)
grep -E "^# (pass|fail)|not ok|withoutFinalPeriod is linear|ms for" "$LOG/$1.log" | head -6
printf 'exit=%s wall=%.1fs\n' "$rc" "$(echo "$end - $start" | bc)"
# A pass needs exit 0 and the 'ok N - withoutFinalPeriod' line. '# pass 1' is not enough: with 0 matching tests, the file
# itself counts as 1 passed test. A catch needs the timing assertion to fail, not a crash.
verdict=FAIL
if [ "$want" = pass ]; then
  [ "$rc" -eq 0 ] && grep -q '^ok [0-9]* - withoutFinalPeriod' "$LOG/$1.log" && verdict=PASS
else
  [ "$rc" -ne 0 ] && grep -q 'withoutFinalPeriod is linear' "$LOG/$1.log" && verdict=PASS
fi
echo "RESULT: $verdict (the test must $want on mutation $2; test exit=$rc; log: $LOG/$1.log)"
[ "$verdict" = PASS ]
