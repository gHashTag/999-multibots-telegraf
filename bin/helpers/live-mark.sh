#!/bin/bash
# tri live: is this release live (scripts/live-mark.mjs, law: automation/live-mark.t27).
# It reads its law from .ts, which node can do from 22.13 on, while
# the rest of tri runs on 20: the newest fitting node is looked for here, as in crew.sh.
set -u
ROOT="$1"; shift
fits() { "$1" -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 13) ? 0 : 1)' 2>/dev/null; }
for node in "$(command -v node)" $(ls -d "$HOME"/.nvm/versions/node/v2[2-9]*/bin/node 2>/dev/null | sort -rV); do
  if [ -n "$node" ] && fits "$node"; then
    PATH="$(dirname "$node"):$PATH" exec "$node" --experimental-strip-types --disable-warning=ExperimentalWarning --disable-warning=MODULE_TYPELESS_PACKAGE_JSON "$ROOT/scripts/live-mark.mjs" "$@"
  fi
done
echo "tri live needs node 22.13 or newer: nvm install 22" >&2
exit 1
