#!/bin/bash
# Ship the two small services beside the render server: the agent of the chat on
# t27.ai (127.0.0.1:8093) and the digital passport with a person's agent keys
# (127.0.0.1:8094 or the next free port).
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

cp -R "$ROOT"/deploy/t27-services/* "$OUT/"
TOOLS="${T27_TOOLS:-$HOME/.cache/t27-tools}"
[ -x "$TOOLS/node_modules/.bin/esbuild" ] && [ -d "$TOOLS/node_modules/pg" ] \
  || npm install --prefix "$TOOLS" --no-audit --no-fund --silent esbuild@0.25 pg@8
# bot_walk and tg_api sign in with the person's own session, through the render's own library.
[ -d "$ROOT/apps/vibee-editor/render/node_modules/telegram" ] || [ -d "$TOOLS/node_modules/telegram" ] \
  || npm install --prefix "$TOOLS" --no-audit --no-fund --silent telegram@2.26.22
NODE_PATH="$TOOLS/node_modules" "$TOOLS/node_modules/.bin/esbuild" \
  "$ROOT/apps/vibee-editor/render/passport-server.ts" \
  --bundle --platform=node --format=cjs --target=node20 --log-level=error \
  --external:pg-native --external:pg-cloudflare --supported:dynamic-import=false \
  --outfile="$OUT/passport-server.cjs"
node --check "$OUT/passport-server.cjs"

cp "$(dirname "$0")/../../deploy/t27-services/AGENTS.md" "$OUT/"
# shellcheck disable=SC2016
tar -C "$OUT" -cf - install.sh caddy-add.py agent-gate.py crew-gate.py crew_workshop_gen.py gate.json AGENTS.md passport-server.cjs \
  | ssh "$DEST" 'D="$(mktemp -d /root/t27-install.XXXXXX)" && tar -xf - -C "$D" && bash "$D/install.sh"'
