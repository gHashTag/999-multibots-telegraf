#!/bin/bash
# tri crew: the desk that hands tasks to agents (packages/t27-crew, law: specs/crew-desk.t27).
# It keeps its tasks in the SQLite of node, which is there from 22.13 on, while
# the rest of tri runs on 20: the newest fitting node is looked for here.
set -u
ROOT="$1"; shift
fits() { "$1" -e 'const [a, b] = process.versions.node.split(".").map(Number); process.exit(a > 22 || (a === 22 && b >= 13) ? 0 : 1)' 2>/dev/null; }
for node in "$(command -v node)" $(ls -d "$HOME"/.nvm/versions/node/v2[2-9]*/bin/node 2>/dev/null | sort -rV); do
  if [ -n "$node" ] && fits "$node"; then
    PATH="$(dirname "$node"):$PATH" exec "$node" --disable-warning=ExperimentalWarning "$ROOT/packages/t27-crew/bin/tri-crew" "$@"
  fi
done
echo "tri crew needs node 22.13 or newer: nvm install 22" >&2
exit 1
