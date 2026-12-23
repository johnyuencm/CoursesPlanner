#!/usr/bin/env bash
# Usage: docs/reviews/2026-12-23-issue180-mutants.sh <label> <mutation: none|slow|stall|quadratic|scan-from-start>
# Applies one temporary edit to lib/validation.ts, runs the withoutFinalPeriod test, restores the file (#180).
# Run it from the repo root. Logs go to $LOG (default: a new temp folder). It needs a clean lib/validation.ts.
set -u
WT=$(git rev-parse --show-toplevel)
LOG=${LOG:-$(mktemp -d)}
cd "$WT" || exit 2
F=lib/validation.ts
git diff --quiet -- "$F" || { echo "$F has local changes: commit them first, because this script restores the file"; exit 2; }
case "$2" in
  none) ;;
  slow) # every call is 600 ms slower: a slow runner for this O(1) input
    python3 - "$F" <<'PY'
import sys; p=sys.argv[1]; s=open(p).read()
s=s.replace("  let end = text.length;\n","  for (const until = performance.now() + 600; performance.now() < until; );\n  let end = text.length;\n",1); open(p,"w").write(s)
PY
    ;;
  stall) # the first call on a long text pauses 600 ms: one scheduler or GC pause
    python3 - "$F" <<'PY'
import sys; p=sys.argv[1]; s=open(p).read()
s=s.replace("export function withoutFinalPeriod(","let stalled = false;\nexport function withoutFinalPeriod(",1)
s=s.replace("  let end = text.length;\n","  if (!stalled && text.length > 1000) { stalled = true; for (const until = performance.now() + 600; performance.now() < until; ); }\n  let end = text.length;\n",1); open(p,"w").write(s)
PY
    ;;
  quadratic) # the old regex that #175 removed
    python3 - "$F" <<'PY'
import sys; p=sys.argv[1]; s=open(p).read()
s=s.replace("  let end = text.length;\n","  return text.replace(/[.\\s]+$/, \"\");\n  let end = text.length;\n",1); open(p,"w").write(s)
PY
    ;;
  scan-from-start) # a correct linear scan that reads the whole text
    python3 - "$F" <<'PY'
import sys; p=sys.argv[1]; s=open(p).read()
s=s.replace("  let end = text.length;\n","  let last = 0;\n  for (let i = 0; i < text.length; i += 1) if (!/[.\\s]/.test(text[i]!)) last = i + 1;\n  return text.slice(0, last);\n  let end = text.length;\n",1); open(p,"w").write(s)
PY
    ;;
  *) echo "unknown mutation $2"; exit 2;;
esac
echo "== $1 (mutation: $2)"; git diff --stat -- "$F" | tail -1
start=$(date +%s.%N)
npx tsx --test --test-name-pattern="withoutFinalPeriod" tests/validation.test.ts > "$LOG/$1.log" 2>&1
rc=$?
end=$(date +%s.%N)
grep -E "^# (pass|fail)|not ok|withoutFinalPeriod is linear|ms for" "$LOG/$1.log" | head -6
printf 'exit=%s wall=%.1fs\n' "$rc" "$(echo "$end - $start" | bc)"
git checkout -- "$F"; git diff --quiet -- "$F" && echo "restored $F"
