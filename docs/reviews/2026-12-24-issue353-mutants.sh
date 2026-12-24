#!/usr/bin/env bash
# Usage: docs/reviews/2026-12-24-issue353-mutants.sh <PORT> <mutation: none|no-listener|late-listener|long-timeout>
# Copies the #77 live walk to a new temp folder, applies one change to the copy, and runs the copy against
# `npx vite preview --port <PORT> --strictPort` of a fresh `npm run build` (#353). It never writes to the repo.
# none: the walk as committed. no-listener: the walk before the #353 fix.
# late-listener: the listener moves from after newPage() to just before the Enter press.
# long-timeout: no listener, and step 2 waits 60 s (not 30 s) for the file chooser.
# Exit: the exit code of the walk (0 pass, 1 check failed, 2 could not run), or 3 when the mutation does not apply.
set -u
[ $# -eq 2 ] || { sed -n 2p "$0"; exit 3; }
WT=$(git rev-parse --show-toplevel) || exit 3
W=docs/reviews/2026-12-24-issue77-live-walk.cjs
T=$(mktemp -d) || exit 3 # shortcut: the copy stays in the temp folder (about 8 KB a run); add a cleanup if runs pile up
cp "$WT/$W" "$T/walk.cjs" || exit 3
LISTENER="  page.on('filechooser', () => {});"
EARLY="  // Keep file chooser interception on for the whole walk: a listener added with a fast key press can come too late (#353).
$LISTENER
"
PRESS="  const [chooser] = await Promise.all([page.waitForEvent('filechooser'), page.keyboard.press('Enter')]);"
LONG="  const [chooser] = await Promise.all([page.waitForEvent('filechooser', { timeout: 60000 }), page.keyboard.press('Enter')]);"
# Replaces the one copy of $1 in the copy of the walk with $2. Stops when $1 is not there exactly one time.
replace() {
  python3 -I - "$T/walk.cjs" "$1" "$2" <<'PY' || exit 3
import sys; p, old, new = sys.argv[1:]; s = open(p).read(); n = s.count(old)
if n != 1: sys.exit(f"mutation not applied: {old!r} is in {p} {n} times, not 1")
open(p, "w").write(s.replace(old, new))
PY
}
case "$2" in
  none) ;;
  no-listener) replace "$EARLY" "" ;;
  late-listener) replace "$EARLY" "" && replace "$PRESS" "$LISTENER
$PRESS" ;;
  long-timeout) replace "$EARLY" "" && replace "$PRESS" "$LONG" ;;
  *) echo "unknown mutation $2"; exit 3 ;;
esac
echo "== mutation: $2 (copy: $T/walk.cjs)"
git diff --no-index -U0 -- "$WT/$W" "$T/walk.cjs" | grep -E '^[-+] ' || echo "(no change)"
node "$T/walk.cjs" "$1"
rc=$?
echo "exit=$rc"
exit "$rc"
