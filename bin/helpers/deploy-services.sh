#!/bin/bash
# Ship the two small services beside the render server: the agent of the chat on
# t27.ai (127.0.0.1:8093) and the digital passport (127.0.0.1:8094).
# deploy/t27-services/install.sh does the work on the VPS and says how to undo it.
#
#   VPS_SSH_DEST=root@HOST bash bin/helpers/deploy-services.sh
#
# agent-gate.py and gate.json are generated in gHashTag/t27-chat (server/); the
# passport is bundled here from apps/vibee-editor/render/passport-server.ts.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DEST="${VPS_SSH_DEST:-givel-vps}"
OUT="$(mktemp -d)"
trap 'rm -rf "$OUT"' EXIT

cp "$ROOT"/deploy/t27-services/* "$OUT/"
npm install --prefix "$OUT/tools" --no-audit --no-fund --silent esbuild@0.25 pg@8
NODE_PATH="$OUT/tools/node_modules" "$OUT/tools/node_modules/.bin/esbuild" \
  "$ROOT/apps/vibee-editor/render/passport-server.ts" \
  --bundle --platform=node --format=cjs --target=node20 --log-level=error \
  --external:pg-native --external:pg-cloudflare --supported:dynamic-import=false \
  --outfile="$OUT/passport-server.cjs"
node --check "$OUT/passport-server.cjs"

# shellcheck disable=SC2016
tar -C "$OUT" -cf - install.sh caddy-add.py agent-gate.py gate.json passport-server.cjs \
  | ssh "$DEST" 'D="$(mktemp -d /root/t27-install.XXXXXX)" && tar -xf - -C "$D" && bash "$D/install.sh"'
